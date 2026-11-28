package com.enterprise.resolvedesk.service;

import com.enterprise.resolvedesk.dto.KnowledgeDocumentResponse;
import com.enterprise.resolvedesk.exception.DocumentIngestionException;
import com.enterprise.resolvedesk.model.KnowledgeDocument;
import com.enterprise.resolvedesk.repository.KnowledgeDocumentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.reader.TextReader;
import org.springframework.ai.reader.pdf.PagePdfDocumentReader;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.SimpleVectorStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

@Service
public class KnowledgeBaseService {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeBaseService.class);

    private final SimpleVectorStore vectorStore;
    private final KnowledgeDocumentRepository documentRepository;
    private final String vectorStorePath;
    private final int chunkSize;
    private final int chunkOverlap;
    private final Object storeLock = new Object();

    public KnowledgeBaseService(
            SimpleVectorStore vectorStore,
            KnowledgeDocumentRepository documentRepository,
            @Value("${app.storage.vector-store-file:./data/vectorstore.json}") String vectorStorePath,
            @Value("${app.rag.chunk-size:400}") int chunkSize,
            @Value("${app.rag.chunk-overlap:100}") int chunkOverlap
    ) {
        this.vectorStore = vectorStore;
        this.documentRepository = documentRepository;
        this.vectorStorePath = vectorStorePath;
        this.chunkSize = chunkSize;
        this.chunkOverlap = chunkOverlap;
    }

    @Transactional
    public KnowledgeDocumentResponse ingestMultipartFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new DocumentIngestionException("Uploaded file must not be empty");
        }
        String originalName = file.getOriginalFilename();
        String filename = (originalName == null || originalName.isBlank()) ? "uploaded-sop.txt" : Path.of(originalName).getFileName().toString();
        String lower = filename.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".pdf") && !lower.endsWith(".txt") && !lower.endsWith(".md")) {
            throw new DocumentIngestionException("Unsupported file type. Only .pdf, .txt, and .md files are supported.");
        }

        Path tempFile = null;
        try {
            String suffix = lower.endsWith(".pdf") ? ".pdf" : (lower.endsWith(".md") ? ".md" : ".txt");
            tempFile = Files.createTempFile("resolvedesk-kb-", suffix);
            file.transferTo(tempFile);
            String contentType = file.getContentType() != null ? file.getContentType() : guessContentType(lower);
            return ingestResource(new FileSystemResource(tempFile), filename, contentType, file.getSize());
        } catch (IOException ex) {
            throw new DocumentIngestionException("Failed to read uploaded file: " + filename, ex);
        } finally {
            if (tempFile != null) {
                try {
                    Files.deleteIfExists(tempFile);
                } catch (IOException ignored) {
                }
            }
        }
    }

    @Transactional
    public KnowledgeDocumentResponse ingestFile(File file, String contentType) {
        if (file == null || !file.exists()) {
            throw new DocumentIngestionException("File does not exist: " + file);
        }
        String filename = file.getName();
        return ingestResource(
                new FileSystemResource(file),
                filename,
                contentType != null ? contentType : guessContentType(filename.toLowerCase(Locale.ROOT)),
                file.length()
        );
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocumentResponse> listDocuments() {
        return documentRepository.findAllByOrderByUploadDateDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    public List<String> searchRelevantSources(String query, int topK) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        try {
            List<Document> matches = vectorStore.similaritySearch(
                    SearchRequest.builder().query(query).topK(topK).build()
            );
            if (matches == null || matches.isEmpty()) {
                return List.of();
            }
            return matches.stream()
                    .map(doc -> doc.getMetadata().get("filename"))
                    .filter(Objects::nonNull)
                    .map(Object::toString)
                    .distinct()
                    .toList();
        } catch (Exception ex) {
            log.warn("Vector similarity search failed while collecting source badges: {}", ex.getMessage());
            return List.of();
        }
    }

    private KnowledgeDocumentResponse ingestResource(
            Resource resource,
            String filename,
            String contentType,
            long fileSize
    ) {
        String lower = filename.toLowerCase(Locale.ROOT);
        boolean isPdf = lower.endsWith(".pdf");

        List<Document> rawDocuments;
        try {
            if (isPdf) {
                PagePdfDocumentReader pdfReader = new PagePdfDocumentReader(resource);
                rawDocuments = pdfReader.get();
            } else {
                TextReader textReader = new TextReader(resource);
                rawDocuments = textReader.get();
            }
        } catch (Exception ex) {
            throw new DocumentIngestionException("Failed to extract text from document: " + filename, ex);
        }

        if (rawDocuments == null || rawDocuments.isEmpty()) {
            throw new DocumentIngestionException("No readable text found in document: " + filename);
        }

        for (Document doc : rawDocuments) {
            doc.getMetadata().put("filename", filename);
            doc.getMetadata().put("source", filename);
        }

        TokenTextSplitter splitter = TokenTextSplitter.builder()
                .withChunkSize(chunkSize)
                .withChunkOverlap(chunkOverlap)
                .withKeepSeparator(true)
                .build();

        List<Document> chunks = splitter.apply(rawDocuments);
        if (chunks.isEmpty()) {
            throw new DocumentIngestionException("Document produced zero chunks after splitting: " + filename);
        }

        for (int i = 0; i < chunks.size(); i++) {
            chunks.get(i).getMetadata().put("filename", filename);
            chunks.get(i).getMetadata().put("source", filename);
            chunks.get(i).getMetadata().put("chunk_index", i);
        }

        synchronized (storeLock) {
            vectorStore.add(chunks);
            File storeFile = new File(vectorStorePath);
            if (storeFile.getParentFile() != null) {
                storeFile.getParentFile().mkdirs();
            }
            vectorStore.save(storeFile);
        }

        KnowledgeDocument entity = new KnowledgeDocument();
        entity.setFilename(filename);
        entity.setContentType(contentType);
        entity.setFileSize(fileSize);
        entity.setChunkCount(chunks.size());
        entity.setSourceType(isPdf ? "PDF" : (lower.endsWith(".md") ? "MARKDOWN" : "TEXT"));
        KnowledgeDocument saved = documentRepository.save(entity);

        log.info("Ingested '{}' ({} chunks) into SimpleVectorStore and persisted to {}", filename, chunks.size(), vectorStorePath);
        return toResponse(saved);
    }

    private String guessContentType(String lowerFilename) {
        if (lowerFilename.endsWith(".pdf")) {
            return "application/pdf";
        }
        if (lowerFilename.endsWith(".md")) {
            return "text/markdown";
        }
        return "text/plain";
    }

    private KnowledgeDocumentResponse toResponse(KnowledgeDocument doc) {
        return new KnowledgeDocumentResponse(
                doc.getId(),
                doc.getFilename(),
                doc.getContentType(),
                doc.getFileSize(),
                doc.getChunkCount(),
                doc.getSourceType(),
                doc.getUploadDate()
        );
    }
}

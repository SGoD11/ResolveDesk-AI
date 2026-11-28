package com.enterprise.resolvedesk.controller;

import com.enterprise.resolvedesk.dto.KnowledgeDocumentResponse;
import com.enterprise.resolvedesk.service.KnowledgeBaseService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/kb")
public class KnowledgeBaseController {

    private final KnowledgeBaseService knowledgeBaseService;

    public KnowledgeBaseController(KnowledgeBaseService knowledgeBaseService) {
        this.knowledgeBaseService = knowledgeBaseService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<KnowledgeDocumentResponse> uploadDocument(@RequestParam("file") MultipartFile file) {
        KnowledgeDocumentResponse response = knowledgeBaseService.ingestMultipartFile(file);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/documents")
    public ResponseEntity<List<KnowledgeDocumentResponse>> listDocuments() {
        return ResponseEntity.ok(knowledgeBaseService.listDocuments());
    }
}

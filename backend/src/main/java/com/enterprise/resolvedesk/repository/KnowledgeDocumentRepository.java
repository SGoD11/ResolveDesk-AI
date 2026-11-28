package com.enterprise.resolvedesk.repository;

import com.enterprise.resolvedesk.model.KnowledgeDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, Long> {

    Optional<KnowledgeDocument> findByFilenameIgnoreCase(String filename);

    List<KnowledgeDocument> findAllByOrderByUploadDateDesc();
}

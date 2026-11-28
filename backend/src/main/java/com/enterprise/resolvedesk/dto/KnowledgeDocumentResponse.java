package com.enterprise.resolvedesk.dto;

import java.time.Instant;

public record KnowledgeDocumentResponse(
        Long id,
        String filename,
        String contentType,
        long fileSize,
        int chunkCount,
        String sourceType,
        Instant uploadDate
) {
}

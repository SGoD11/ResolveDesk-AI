package com.enterprise.resolvedesk.dto;

import java.time.Instant;

public record TicketCommentResponse(
        Long id,
        String author,
        String content,
        Instant createdAt
) {
}

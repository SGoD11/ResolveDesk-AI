package com.enterprise.resolvedesk.dto;

import com.enterprise.resolvedesk.model.TicketCategory;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;

import java.time.Instant;
import java.util.List;

public record TicketResponse(
        Long id,
        String ticketNumber,
        String title,
        String description,
        TicketCategory category,
        TicketPriority priority,
        TicketStatus status,
        String resolutionNotes,
        List<TicketCommentResponse> comments,
        Instant createdAt,
        Instant updatedAt
) {
}

package com.enterprise.resolvedesk.dto;

import com.enterprise.resolvedesk.model.TicketStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateTicketStatusRequest(
        @NotNull(message = "Status is required")
        TicketStatus status,
        String resolutionNotes
) {
}

package com.enterprise.resolvedesk.dto;

import com.enterprise.resolvedesk.model.TicketPriority;
import jakarta.validation.constraints.NotNull;

public record UpdateTicketPriorityRequest(
        @NotNull(message = "Priority is required")
        TicketPriority priority,
        String reason
) {
}

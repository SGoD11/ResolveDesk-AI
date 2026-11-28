package com.enterprise.resolvedesk.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(
        @NotBlank(message = "Ticket title is required")
        @Size(max = 200, message = "Title must not exceed 200 characters")
        String title,

        @NotBlank(message = "Ticket description is required")
        @Size(max = 4000, message = "Description must not exceed 4000 characters")
        String description,

        String category,
        String priority
) {
}

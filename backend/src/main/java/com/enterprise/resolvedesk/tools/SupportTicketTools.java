package com.enterprise.resolvedesk.tools;

import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.exception.ResourceNotFoundException;
import com.enterprise.resolvedesk.service.TicketService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

@Component
public class SupportTicketTools {

    private static final Logger log = LoggerFactory.getLogger(SupportTicketTools.class);

    private final TicketService ticketService;

    public SupportTicketTools(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @Tool(description = "Create a new IT support ticket and return the Ticket ID (e.g. INC-1002).")
    public String createSupportTicket(
            @ToolParam(description = "Short issue title") String title,
            @ToolParam(description = "Issue description") String description,
            @ToolParam(description = "NETWORK, HARDWARE, SOFTWARE, ACCESS, EMAIL, or OTHER") String category,
            @ToolParam(description = "LOW, MEDIUM, HIGH, or CRITICAL") String priority
    ) {
        String safeTitle = (title == null || title.isBlank()) ? "IT Support Request" : title;
        String safeDescription = (description == null || description.isBlank()) ? safeTitle : description;
        TicketResponse created = ticketService.createTicket(
                new CreateTicketRequest(safeTitle, safeDescription, category, priority)
        );
        log.info("Agentic tool created ticket {} [{} / {}]", created.ticketNumber(), created.category(), created.priority());
        return String.format(
                "Support ticket created successfully. Ticket ID: %s | Status: %s | Priority: %s | Category: %s | Title: %s",
                created.ticketNumber(),
                created.status(),
                created.priority(),
                created.category(),
                created.title()
        );
    }

    @Tool(description = "Get live status, priority, and notes for a ticket number (e.g. INC-1001).")
    public String checkTicketStatus(
            @ToolParam(description = "Ticket number, e.g. INC-1001") String ticketNumber
    ) {
        try {
            TicketResponse ticket = ticketService.getTicket(ticketNumber);
            String notes = (ticket.resolutionNotes() == null || ticket.resolutionNotes().isBlank())
                    ? "No resolution notes yet."
                    : ticket.resolutionNotes();
            return String.format(
                    "Ticket %s | Title: %s | Status: %s | Priority: %s | Category: %s | Notes: %s | Updated: %s",
                    ticket.ticketNumber(),
                    ticket.title(),
                    ticket.status(),
                    ticket.priority(),
                    ticket.category(),
                    notes,
                    ticket.updatedAt()
            );
        } catch (ResourceNotFoundException | IllegalArgumentException ex) {
            return "Ticket not found: " + ticketNumber + ". Please verify the ticket number (for example, INC-1001).";
        }
    }

    @Tool(description = "Escalate a ticket to CRITICAL priority with a reason.")
    public String escalateTicket(
            @ToolParam(description = "Ticket number, e.g. INC-1001") String ticketNumber,
            @ToolParam(description = "Escalation reason") String reason
    ) {
        try {
            TicketResponse updated = ticketService.escalateTicket(ticketNumber, reason);
            log.info("Agentic tool escalated ticket {} to {}", updated.ticketNumber(), updated.priority());
            return String.format(
                    "Ticket %s escalated successfully. New Priority: %s | Status: %s | Notes: %s",
                    updated.ticketNumber(),
                    updated.priority(),
                    updated.status(),
                    updated.resolutionNotes()
            );
        } catch (ResourceNotFoundException | IllegalArgumentException ex) {
            return "Cannot escalate ticket. Ticket not found: " + ticketNumber;
        }
    }
}

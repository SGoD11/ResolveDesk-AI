package com.enterprise.resolvedesk.service;

import com.enterprise.resolvedesk.dto.AddCommentRequest;
import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketCommentResponse;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.dto.UpdateTicketPriorityRequest;
import com.enterprise.resolvedesk.dto.UpdateTicketStatusRequest;
import com.enterprise.resolvedesk.exception.ResourceNotFoundException;
import com.enterprise.resolvedesk.model.SupportTicket;
import com.enterprise.resolvedesk.model.TicketCategory;
import com.enterprise.resolvedesk.model.TicketComment;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;
import com.enterprise.resolvedesk.repository.SupportTicketRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class TicketService {

    private static final long INITIAL_TICKET_SEQUENCE = 1000L;

    private final SupportTicketRepository ticketRepository;
    private final AtomicLong ticketSequence = new AtomicLong(INITIAL_TICKET_SEQUENCE);

    public TicketService(SupportTicketRepository ticketRepository) {
        this.ticketRepository = ticketRepository;
    }

    @PostConstruct
    public void initializeSequence() {
        long maxNumber = ticketRepository.findAll().stream()
                .map(SupportTicket::getTicketNumber)
                .mapToLong(this::parseNumericSuffix)
                .max()
                .orElse(INITIAL_TICKET_SEQUENCE);
        ticketSequence.set(Math.max(INITIAL_TICKET_SEQUENCE, maxNumber));
    }

    @Transactional
    public TicketResponse createTicket(CreateTicketRequest request) {
        SupportTicket ticket = new SupportTicket();
        ticket.setTicketNumber(nextTicketNumber());
        ticket.setTitle(request.title().trim());
        ticket.setDescription(request.description().trim());
        ticket.setCategory(parseCategory(request.category()));
        ticket.setPriority(parsePriority(request.priority()));
        ticket.setStatus(TicketStatus.OPEN);

        SupportTicket saved = ticketRepository.save(ticket);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listTickets(TicketStatus status, TicketPriority priority, String search) {
        String normalizedSearch = (search == null || search.isBlank()) ? null : search.trim();
        return ticketRepository.findFiltered(status, priority, normalizedSearch).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TicketResponse getTicket(String ticketNumber) {
        SupportTicket ticket = findByNumberOrThrow(ticketNumber);
        return toResponse(ticket);
    }

    @Transactional
    public TicketResponse updateStatus(String ticketNumber, UpdateTicketStatusRequest request) {
        SupportTicket ticket = findByNumberOrThrow(ticketNumber);
        ticket.setStatus(request.status());
        if (request.resolutionNotes() != null && !request.resolutionNotes().isBlank()) {
            ticket.setResolutionNotes(request.resolutionNotes().trim());
        }
        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse updatePriority(String ticketNumber, UpdateTicketPriorityRequest request) {
        SupportTicket ticket = findByNumberOrThrow(ticketNumber);
        ticket.setPriority(request.priority());
        if (request.reason() != null && !request.reason().isBlank()) {
            String note = "[Priority -> " + request.priority() + " @ " + Instant.now() + "] " + request.reason().trim();
            appendResolutionNote(ticket, note);
        }
        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse escalateTicket(String ticketNumber, String reason) {
        SupportTicket ticket = findByNumberOrThrow(ticketNumber);
        ticket.setPriority(TicketPriority.CRITICAL);
        String cleanReason = (reason == null || reason.isBlank())
                ? "Escalated to Tier-2/3 support via AI Support Assistant"
                : reason.trim();
        String escalationNote = "[ESCALATED TO CRITICAL @ " + Instant.now() + "] " + cleanReason;
        appendResolutionNote(ticket, escalationNote);

        TicketComment comment = new TicketComment();
        comment.setAuthor("ResolveDesk AI Escalation");
        comment.setContent("Priority escalated to CRITICAL. Reason: " + cleanReason);
        ticket.addComment(comment);

        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse addComment(String ticketNumber, AddCommentRequest request) {
        SupportTicket ticket = findByNumberOrThrow(ticketNumber);
        TicketComment comment = new TicketComment();
        comment.setAuthor((request.author() == null || request.author().isBlank())
                ? "IT Support Agent"
                : request.author().trim());
        comment.setContent(request.content().trim());
        ticket.addComment(comment);

        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional(readOnly = true)
    public long countTickets() {
        return ticketRepository.count();
    }

    private SupportTicket findByNumberOrThrow(String ticketNumber) {
        if (ticketNumber == null || ticketNumber.isBlank()) {
            throw new IllegalArgumentException("Ticket number must not be blank");
        }
        return ticketRepository.findByTicketNumberIgnoreCase(ticketNumber.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + ticketNumber));
    }

    private String nextTicketNumber() {
        long seq = ticketSequence.incrementAndGet();
        String candidate = "INC-" + seq;
        while (ticketRepository.findByTicketNumberIgnoreCase(candidate).isPresent()) {
            seq = ticketSequence.incrementAndGet();
            candidate = "INC-" + seq;
        }
        return candidate;
    }

    private long parseNumericSuffix(String ticketNumber) {
        if (ticketNumber == null) {
            return INITIAL_TICKET_SEQUENCE;
        }
        String digits = ticketNumber.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) {
            return INITIAL_TICKET_SEQUENCE;
        }
        try {
            return Long.parseLong(digits);
        } catch (NumberFormatException ex) {
            return INITIAL_TICKET_SEQUENCE;
        }
    }

    private void appendResolutionNote(SupportTicket ticket, String note) {
        if (ticket.getResolutionNotes() == null || ticket.getResolutionNotes().isBlank()) {
            ticket.setResolutionNotes(note);
        } else {
            ticket.setResolutionNotes(ticket.getResolutionNotes() + "\n" + note);
        }
    }

    private TicketCategory parseCategory(String raw) {
        if (raw == null || raw.isBlank()) {
            return TicketCategory.OTHER;
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if (normalized.contains("VPN") || normalized.contains("NET") || normalized.contains("WIFI")) {
            return TicketCategory.NETWORK;
        }
        if (normalized.contains("LAPTOP") || normalized.contains("HARD") || normalized.contains("PRINT") || normalized.contains("DEVICE")) {
            return TicketCategory.HARDWARE;
        }
        if (normalized.contains("OUTLOOK") || normalized.contains("MAIL")) {
            return TicketCategory.EMAIL;
        }
        if (normalized.contains("PASS") || normalized.contains("MFA") || normalized.contains("AUTH") || normalized.contains("ACCESS") || normalized.contains("LOGIN")) {
            return TicketCategory.ACCESS;
        }
        if (normalized.contains("SOFT") || normalized.contains("APP") || normalized.contains("OS")) {
            return TicketCategory.SOFTWARE;
        }
        try {
            return TicketCategory.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            return TicketCategory.OTHER;
        }
    }

    private TicketPriority parsePriority(String raw) {
        if (raw == null || raw.isBlank()) {
            return TicketPriority.MEDIUM;
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if (normalized.contains("CRIT") || normalized.contains("URGENT") || normalized.contains("SEV1") || normalized.contains("P1")) {
            return TicketPriority.CRITICAL;
        }
        if (normalized.contains("HIGH") || normalized.contains("P2")) {
            return TicketPriority.HIGH;
        }
        if (normalized.contains("LOW") || normalized.contains("P4")) {
            return TicketPriority.LOW;
        }
        try {
            return TicketPriority.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            return TicketPriority.MEDIUM;
        }
    }

    private TicketResponse toResponse(SupportTicket ticket) {
        List<TicketCommentResponse> commentResponses = ticket.getComments().stream()
                .map(c -> new TicketCommentResponse(c.getId(), c.getAuthor(), c.getContent(), c.getCreatedAt()))
                .toList();
        return new TicketResponse(
                ticket.getId(),
                ticket.getTicketNumber(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getCategory(),
                ticket.getPriority(),
                ticket.getStatus(),
                ticket.getResolutionNotes(),
                commentResponses,
                ticket.getCreatedAt(),
                ticket.getUpdatedAt()
        );
    }
}

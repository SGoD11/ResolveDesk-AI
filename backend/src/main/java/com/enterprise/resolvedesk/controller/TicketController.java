package com.enterprise.resolvedesk.controller;

import com.enterprise.resolvedesk.dto.AddCommentRequest;
import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.dto.UpdateTicketPriorityRequest;
import com.enterprise.resolvedesk.dto.UpdateTicketStatusRequest;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;
import com.enterprise.resolvedesk.service.TicketService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketService ticketService;

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @GetMapping
    public ResponseEntity<List<TicketResponse>> listTickets(
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) TicketPriority priority,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(ticketService.listTickets(status, priority, search));
    }

    @GetMapping("/{ticketNumber}")
    public ResponseEntity<TicketResponse> getTicket(@PathVariable String ticketNumber) {
        return ResponseEntity.ok(ticketService.getTicket(ticketNumber));
    }

    @PostMapping
    public ResponseEntity<TicketResponse> createTicket(@Valid @RequestBody CreateTicketRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ticketService.createTicket(request));
    }

    @PatchMapping("/{ticketNumber}/status")
    public ResponseEntity<TicketResponse> updateStatus(
            @PathVariable String ticketNumber,
            @Valid @RequestBody UpdateTicketStatusRequest request
    ) {
        return ResponseEntity.ok(ticketService.updateStatus(ticketNumber, request));
    }

    @PatchMapping("/{ticketNumber}/priority")
    public ResponseEntity<TicketResponse> updatePriority(
            @PathVariable String ticketNumber,
            @Valid @RequestBody UpdateTicketPriorityRequest request
    ) {
        return ResponseEntity.ok(ticketService.updatePriority(ticketNumber, request));
    }

    @PostMapping("/{ticketNumber}/comments")
    public ResponseEntity<TicketResponse> addComment(
            @PathVariable String ticketNumber,
            @Valid @RequestBody AddCommentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ticketService.addComment(ticketNumber, request));
    }
}

package com.enterprise.resolvedesk.controller;

import com.enterprise.resolvedesk.repository.KnowledgeDocumentRepository;
import com.enterprise.resolvedesk.service.TicketService;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final Environment environment;
    private final TicketService ticketService;
    private final KnowledgeDocumentRepository documentRepository;

    public HealthController(
            Environment environment,
            TicketService ticketService,
            KnowledgeDocumentRepository documentRepository
    ) {
        this.environment = environment;
        this.ticketService = ticketService;
        this.documentRepository = documentRepository;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "resolve-desk-ai",
                "activeProfiles", environment.getActiveProfiles(),
                "ticketCount", ticketService.countTickets(),
                "documentCount", documentRepository.count(),
                "timestamp", Instant.now().toString()
        ));
    }
}

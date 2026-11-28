package com.enterprise.resolvedesk.service;

import com.enterprise.resolvedesk.tools.SupportTicketTools;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

@Service
public class SupportChatService {

    private static final Logger log = LoggerFactory.getLogger(SupportChatService.class);

    private static final String SYSTEM_PROMPT = """
            You are ResolveDesk AI, an Enterprise IT Support Assistant.
            Rules:
            1. For troubleshooting questions, answer concisely from the retrieved SOP context first with numbered steps. Do NOT call `createSupportTicket` unless the user explicitly asks to create/raise/open a ticket OR reports that SOP steps failed.
            2. When creating a ticket, call `createSupportTicket` and state the returned Ticket ID (e.g. INC-1002).
            3. Use `checkTicketStatus` for ticket status queries and `escalateTicket` for escalations.
            4. Never invent ticket IDs; only state IDs returned by tools.
            """;

    private final ChatClient supportChatClient;
    private final SupportTicketTools supportTicketTools;
    private final KnowledgeBaseService knowledgeBaseService;
    private final ObjectMapper objectMapper;
    private final int topK;

    public SupportChatService(
            ChatClient supportChatClient,
            SupportTicketTools supportTicketTools,
            KnowledgeBaseService knowledgeBaseService,
            ObjectMapper objectMapper,
            @Value("${app.rag.top-k:3}") int topK
    ) {
        this.supportChatClient = supportChatClient;
        this.supportTicketTools = supportTicketTools;
        this.knowledgeBaseService = knowledgeBaseService;
        this.objectMapper = objectMapper;
        this.topK = topK;
    }

    public Flux<String> streamResponse(String userMessage, String conversationId) {
        String convId = (conversationId == null || conversationId.isBlank()) ? "default-session" : conversationId.trim();
        List<String> sources = knowledgeBaseService.searchRelevantSources(userMessage, topK);

        Flux<String> sourcesEvent = Flux.just(serializeEvent(Map.of(
                "type", "sources",
                "sources", sources,
                "conversationId", convId
        )));

        Flux<String> tokenEvents = supportChatClient
                .prompt()
                .system(SYSTEM_PROMPT)
                .user(userMessage)
                .advisors(spec -> spec.param(ChatMemory.CONVERSATION_ID, convId))
                .tools(supportTicketTools)
                .stream()
                .content()
                .filter(chunk -> chunk != null && !chunk.isEmpty())
                .map(chunk -> serializeEvent(Map.of("type", "token", "content", chunk)));

        Flux<String> doneEvent = Flux.just(serializeEvent(Map.of("type", "done")));

        return Flux.concat(sourcesEvent, tokenEvents, doneEvent)
                .onErrorResume(ex -> {
                    log.error("Error during AI streaming chat for conversation {}: {}", convId, ex.getMessage(), ex);
                    return Mono.just(serializeEvent(Map.of(
                            "type", "error",
                            "message", "Assistant encountered an error: " + ex.getMessage()
                    )));
                });
    }

    private String serializeEvent(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            return "{\"type\":\"error\",\"message\":\"Serialization failure\"}";
        }
    }
}

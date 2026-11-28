package com.enterprise.resolvedesk.controller;

import com.enterprise.resolvedesk.dto.ChatRequest;
import com.enterprise.resolvedesk.service.SupportChatService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final SupportChatService supportChatService;

    public ChatController(SupportChatService supportChatService) {
        this.supportChatService = supportChatService;
    }

    @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> streamPost(@Valid @RequestBody ChatRequest request) {
        return supportChatService.streamResponse(request.message(), request.conversationId());
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> streamGet(
            @RequestParam("message") String message,
            @RequestParam(value = "conversationId", defaultValue = "default-session") String conversationId
    ) {
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Query parameter 'message' must not be blank");
        }
        return supportChatService.streamResponse(message, conversationId);
    }
}

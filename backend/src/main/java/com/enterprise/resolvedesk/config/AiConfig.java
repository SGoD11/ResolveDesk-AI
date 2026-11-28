package com.enterprise.resolvedesk.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.memory.InMemoryChatMemoryRepository;
import org.springframework.ai.chat.memory.MessageWindowChatMemory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.SimpleVectorStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.File;

@Configuration
public class AiConfig {

    private static final Logger log = LoggerFactory.getLogger(AiConfig.class);

    @Bean
    public SimpleVectorStore simpleVectorStore(
            EmbeddingModel embeddingModel,
            @Value("${app.storage.vector-store-file:./data/vectorstore.json}") String vectorStorePath
    ) {
        SimpleVectorStore vectorStore = SimpleVectorStore.builder(embeddingModel).build();
        File storeFile = new File(vectorStorePath);
        File parentDir = storeFile.getParentFile();
        if (parentDir != null && !parentDir.exists()) {
            boolean created = parentDir.mkdirs();
            if (created) {
                log.info("Created vector store directory: {}", parentDir.getAbsolutePath());
            }
        }
        if (storeFile.exists() && storeFile.length() > 0) {
            try {
                vectorStore.load(storeFile);
                log.info("Loaded persisted SimpleVectorStore from {}", storeFile.getAbsolutePath());
            } catch (Exception ex) {
                log.warn("Could not load vector store from {}, starting fresh: {}", storeFile.getAbsolutePath(), ex.getMessage());
            }
        }
        return vectorStore;
    }

    @Bean
    public ChatMemory chatMemory(
            @Value("${app.rag.memory-window-size:6}") int memoryWindowSize
    ) {
        return MessageWindowChatMemory.builder()
                .chatMemoryRepository(new InMemoryChatMemoryRepository())
                .maxMessages(memoryWindowSize)
                .build();
    }

    @Bean
    public ChatClient supportChatClient(
            ChatClient.Builder chatClientBuilder,
            SimpleVectorStore vectorStore,
            ChatMemory chatMemory,
            @Value("${app.rag.top-k:3}") int topK
    ) {
        QuestionAnswerAdvisor qaAdvisor = QuestionAnswerAdvisor.builder(vectorStore)
                .searchRequest(SearchRequest.builder().topK(topK).build())
                .build();

        MessageChatMemoryAdvisor memoryAdvisor = MessageChatMemoryAdvisor.builder(chatMemory).build();

        return chatClientBuilder
                .defaultAdvisors(qaAdvisor, memoryAdvisor)
                .build();
    }
}

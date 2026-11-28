# ResolveDesk AI — Build, Execution & Operations Instructions

This document captures the phased engineering specification, hardware constraints, and step-by-step commands to build, run, verify, and operate **ResolveDesk AI** natively on Linux (Zorin OS / Ubuntu).

---

## 1. Hardware & Memory Constraints

- **Target Hardware:** AMD Ryzen 3 3250U (2 cores / 4 threads), 12GB RAM, Zorin OS
- **No Containers:** Do **not** use Docker, Docker Compose, Testcontainers, or external message brokers.
- **JVM Heap Cap:** Always cap Maven and Spring Boot to `-Xmx1024m`.
- **Lightweight Local Models Only:**
  - Chat / Tool Calling: `qwen2.5:3b` (`num-ctx=2048`, `num-predict=180`)
  - Embeddings: `nomic-embed-text` (`768`-d vectors)
  - Concurrency Guard: `OLLAMA_MAX_LOADED_MODELS=1`
- **Persistence:**
  - Vector Store: Spring AI `SimpleVectorStore` persisted to `./data/vectorstore.json`
  - Relational DB: Embedded file-backed H2 (`local` default profile) or native MySQL 8 (`mysql` profile)
- **Sequential Builds:** Never run `mvn` and `npm run build` concurrently on 12GB RAM.

---

## 2. Phased Architecture Summary

### Phase 1 — Environment & Dependencies
- Java 21 LTS (`java -version`) and Maven 3.9+ (`mvn -v`)
- Node.js 20+ / npm (`node -v`, `npm -v`)
- Ollama (`ollama -v`) running with `OLLAMA_MAX_LOADED_MODELS=1`, pulling `qwen2.5:3b` and `nomic-embed-text`
- Embedded H2 (`local` profile) or MySQL `resolve_desk_db` initialized via `backend/src/main/resources/db/mysql-init.sql`

### Phase 2 — Spring Boot + Spring AI Backend (`backend/`)
- Package: `com.enterprise.resolvedesk` (`controller`, `service`, `tools`, `repository`, `model`, `dto`, `config`, `exception`)
- **RAG Ingestion (`/api/kb/upload`, `/api/kb/documents`):**
  - `PagePdfDocumentReader` (PDF) / `TextReader` (TXT/MD) -> `TokenTextSplitter` (`chunkSize=400`, `chunkOverlap=100`) -> `SimpleVectorStore` (`./data/vectorstore.json`) + JPA `KnowledgeDocument`
  - Auto-seeds `IT_Support_SOP.pdf` and sample ticket `INC-1001` via `StartupDataSeeder`
- **Agentic Tool Calling (`SupportTicketTools`):**
  - `createSupportTicket(title, description, category, priority)` -> sequential `INC-1001+` IDs
  - `checkTicketStatus(ticketNumber)`
  - `escalateTicket(ticketNumber, reason)` -> upgrades priority to `CRITICAL` + audit log
- **Streaming Chat (`/api/chat/stream`):**
  - `QuestionAnswerAdvisor` (`topK=3`) + `MessageChatMemoryAdvisor` (`maxMessages=6`) + `SupportTicketTools`
  - Streams JSON SSE events (`sources`, `token`, `done`, `error`) via `Flux<String>`
- **Ticket REST API (`/api/tickets`):**
  - Listing, status/priority/keyword filtering, status & priority updates, agent comments, and `@RestControllerAdvice` (`GlobalExceptionHandler`)

### Phase 3 — React + TypeScript Frontend (`frontend/`)
- Split-screen enterprise UI built with React 18, TypeScript, Vite, and Tailwind CSS:
  - **Left Panel (`ChatPanel` + `KnowledgeBaseModal`):** SSE streaming markdown, SOP source badges, quick-prompt chips, retry/stop, and PDF/TXT/MD ingestion modal
  - **Right Panel (`TicketConsolePanel` + `TicketDetailDrawer`):** 5s auto-sync ticket console, search/filter controls, inline status selector, manual ticket creation, escalation, and comments thread

### Phase 4 — Automated Tests & Verification

```bash
# 1. Backend JUnit 5 + Mockito unit tests (12 tests)
cd backend
MAVEN_OPTS="-Xmx1024m" mvn -B test

# 2. Package backend JAR
MAVEN_OPTS="-Xmx1024m" mvn -B -DskipTests package

# 3. Frontend TypeScript check & production bundle
cd ../frontend
npm run build
```

### Phase 5 — One-Command Operations & Documentation

```bash
# Start Ollama + Spring Boot (-Xmx1024m) + React Vite (:5173)
./start.sh

# Stop all running services cleanly
./stop.sh
```

For full technical diagrams, file-by-file breakdowns, and presentation materials, see:
- [README.md](README.md)
- [docs/PROJECT_ARCHITECTURE_GUIDE.md](docs/PROJECT_ARCHITECTURE_GUIDE.md)
- [docs/ResolveDesk_AI_Documentation.docx](docs/ResolveDesk_AI_Documentation.docx)
- [docs/ResolveDesk_AI_Presentation.pptx](docs/ResolveDesk_AI_Presentation.pptx)

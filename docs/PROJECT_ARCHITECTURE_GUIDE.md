# ResolveDesk AI — Complete Project Architecture & Verbal Walkthrough Guide

This guide explains every layer, file, class, data flow, and architectural decision in **ResolveDesk AI** so you can present and defend the entire system clearly in technical interviews (such as a **Deloitte Full-Stack Developer** walkthrough).

---

## 1. Elevator Pitch (30-Second Summary)

> "**ResolveDesk AI** is an Enterprise IT Support & Autonomous Ticket Resolution platform built with **Java 21, Spring Boot 4.2, Spring AI 2.1, React 18 TypeScript, Tailwind CSS, and local Ollama (`qwen2.5:3b` + `nomic-embed-text`)**.
>
> Unlike a basic chatbot, it implements an **Agentic RAG** workflow: when an employee reports an issue (e.g., VPN Error 412 or Outlook sync failure), the assistant first retrieves relevant chunks from indexed enterprise SOP PDFs (`SimpleVectorStore`), streams step-by-step troubleshooting guidance via Server-Sent Events (`Flux<String>`), and—when unresolved or explicitly requested—autonomously invokes Spring AI `@Tool` functions to create sequential incident tickets (`INC-1001`, `INC-1002`), check live ticket status, or escalate incidents to `CRITICAL` in the database, updating the live React Ticket Console in real time. The entire stack is engineered to run natively without Docker inside a **12GB RAM / 2-core Ryzen 3 laptop**."

---

## 2. Complete Directory & File Structure

```text
resolve-desk-ai/
├── AGENTS.md                         # Hardware, memory, and engineering constraints
├── README.md                         # Recruiter-ready overview, Mermaid diagrams, API & setup docs
├── start.sh                          # Native Zorin OS startup script (Ollama -> Backend -> Frontend)
├── stop.sh                           # Graceful process cleanup script using .pids/
├── docs/
│   ├── PROJECT_ARCHITECTURE_GUIDE.md # This complete explanation & interview walkthrough
│   ├── ResolveDesk_AI_Documentation.docx # Formal Word architecture & workings document
│   └── ResolveDesk_AI_Presentation.pptx  # 12-slide deep-dive presentation deck
├── backend/
│   ├── pom.xml                       # Maven config: Java 21, Spring Boot 4.2.0, Spring AI 2.1.0
│   ├── data/                         # Runtime persistence (auto-created on boot)
│   │   ├── IT_Support_SOP.pdf        # Auto-generated multi-page sample IT runbook
│   │   ├── vectorstore.json          # Persisted SimpleVectorStore embeddings (768-d)
│   │   └── resolve_desk_db.mv.db     # H2 file-backed relational database (local profile)
│   └── src/
│       ├── main/
│       │   ├── java/com/enterprise/resolvedesk/
│       │   │   ├── ResolveDeskApplication.java
│       │   │   ├── config/
│       │   │   │   ├── AiConfig.java
│       │   │   │   ├── SecurityConfig.java
│       │   │   │   └── StartupDataSeeder.java
│       │   │   ├── controller/
│       │   │   │   ├── ChatController.java
│       │   │   │   ├── HealthController.java
│       │   │   │   ├── KnowledgeBaseController.java
│       │   │   │   └── TicketController.java
│       │   │   ├── dto/
│       │   │   │   ├── AddCommentRequest.java
│       │   │   │   ├── ApiErrorResponse.java
│       │   │   │   ├── ChatRequest.java
│       │   │   │   ├── CreateTicketRequest.java
│       │   │   │   ├── KnowledgeDocumentResponse.java
│       │   │   │   ├── TicketCommentResponse.java
│       │   │   │   ├── TicketResponse.java
│       │   │   │   ├── UpdateTicketPriorityRequest.java
│       │   │   │   └── UpdateTicketStatusRequest.java
│       │   │   ├── exception/
│       │   │   │   ├── DocumentIngestionException.java
│       │   │   │   ├── GlobalExceptionHandler.java
│       │   │   │   └── ResourceNotFoundException.java
│       │   │   ├── model/
│       │   │   │   ├── KnowledgeDocument.java
│       │   │   │   ├── SupportTicket.java
│       │   │   │   ├── TicketCategory.java
│       │   │   │   ├── TicketComment.java
│       │   │   │   ├── TicketPriority.java
│       │   │   │   └── TicketStatus.java
│       │   │   ├── repository/
│       │   │   │   ├── KnowledgeDocumentRepository.java
│       │   │   │   └── SupportTicketRepository.java
│       │   │   ├── service/
│       │   │   │   ├── KnowledgeBaseService.java
│       │   │   │   ├── SupportChatService.java
│       │   │   │   └── TicketService.java
│       │   │   └── tools/
│       │   │       └── SupportTicketTools.java
│       │   └── resources/
│       │       ├── application.yml
│       │       ├── application-local.yml
│       │       ├── application-mysql.yml
│       │       └── db/mysql-init.sql
│       └── test/java/com/enterprise/resolvedesk/
│           ├── service/TicketServiceTest.java
│           └── tools/SupportTicketToolsTest.java
└── frontend/
    ├── package.json                  # React 18, TypeScript, Vite 6, Tailwind 3, Axios, Lucide
    ├── vite.config.ts                # Dev/Preview proxy (/api -> http://localhost:8080)
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── main.tsx
        ├── index.css                 # Tailwind directives + markdown prose styles
        ├── vite-env.d.ts
        ├── App.tsx                   # Split-screen state orchestration & 5s auto-sync
        ├── types/index.ts            # TypeScript contracts matching backend DTOs
        ├── api/client.ts             # Centralized Axios client + Fetch SSE stream parser
        └── components/
            ├── HeaderBar.tsx
            ├── ChatPanel.tsx
            ├── KnowledgeBaseModal.tsx
            ├── TicketConsolePanel.tsx
            └── TicketDetailDrawer.tsx
```

---

## 3. How the System Works End-to-End

### A. Startup & Auto-Seeding (`StartupDataSeeder` + `AiConfig`)
1. When Spring Boot boots, `AiConfig` initializes:
   - `SimpleVectorStore` backed by `OllamaEmbeddingModel` (`nomic-embed-text`). If `./data/vectorstore.json` already exists on disk, it loads the persisted vectors into memory.
   - `MessageWindowChatMemory` with `InMemoryChatMemoryRepository` capped at `maxMessages = 6` to bound memory usage.
   - `ChatClient` wired with two default Spring AI advisors:
     - `QuestionAnswerAdvisor` (`topK = 3`)
     - `MessageChatMemoryAdvisor`
2. `TicketService.initializeSequence()` scans existing tickets in the DB and initializes an `AtomicLong` sequence (starting at `1000` so the first ticket is `INC-1001`).
3. `StartupDataSeeder` (`ApplicationRunner`) checks:
   - If ticket count is `0`, it seeds `INC-1001` (*"Cisco AnyConnect VPN disconnects every 10 minutes"*, `NETWORK`, `HIGH`, with an initial Tier-1 comment).
   - If `KnowledgeDocumentRepository` count is `0`, it uses Apache PDFBox to generate `./data/IT_Support_SOP.pdf` (covering VPN Error 412, Outlook sync/OST rebuild, AD password/MFA recovery, and Hardware SLA matrix) and ingests it through `KnowledgeBaseService`.

### B. RAG Document Ingestion (`/api/kb/upload`)
1. User uploads a `.pdf`, `.txt`, or `.md` file via the Knowledge Base modal or `curl`.
2. `KnowledgeBaseController` delegates the `MultipartFile` to `KnowledgeBaseService.ingestMultipartFile()`.
3. Extraction:
   - `.pdf` files are parsed page-by-page using Spring AI `PagePdfDocumentReader` (Apache PDFBox).
   - `.txt` and `.md` files are parsed using `TextReader`.
4. Metadata tagging (`filename`, `source`) is attached to every extracted `Document` so citations remain traceable.
5. Chunking: `TokenTextSplitter` (`withChunkSize(400)`, `withChunkOverlap(100)`) splits text into overlapping token windows.
6. Embedding & Persistence (thread-safe `synchronized (storeLock)`):
   - `vectorStore.add(chunks)` calls Ollama `nomic-embed-text` (`768`-dimension vectors).
   - `vectorStore.save(new File("./data/vectorstore.json"))` persists vectors locally.
   - `KnowledgeDocumentRepository.save(...)` stores filename, content type, file size, chunk count, source type, and upload timestamp in SQL.

### C. Streaming Agentic RAG Chat (`/api/chat/stream`)
1. The frontend sends `POST /api/chat/stream` with `{ "message": "...", "conversationId": "..." }`. (A `GET /api/chat/stream?message=...` endpoint is also exposed.)
2. `SupportChatService.streamResponse()` performs three stages:
   - **Stage 1 — Source Badges:** Queries `KnowledgeBaseService.searchRelevantSources(userMessage, 3)` and immediately emits an SSE JSON event:
     `{"type":"sources","sources":["IT_Support_SOP.pdf"],"conversationId":"..."}`.
   - **Stage 2 — Advisor + Tool-Enabled LLM Stream:** Invokes `supportChatClient.prompt().system(SYSTEM_PROMPT).user(userMessage).advisors(spec -> spec.param(ChatMemory.CONVERSATION_ID, convId)).tools(supportTicketTools).stream().content()`.
     - `QuestionAnswerAdvisor` injects the top-3 matching SOP chunks into the prompt.
     - `MessageChatMemoryAdvisor` loads/saves up to the last 6 messages for `conversationId`.
     - If `qwen2.5:3b` decides to call a tool (`createSupportTicket`, `checkTicketStatus`, or `escalateTicket`), Spring AI intercepts the tool call, executes the Java method on `SupportTicketTools`, feeds the structured result back to the LLM, and streams the final assistant tokens.
   - **Stage 3 — Completion & Error Safety:** Each token is serialized as `{"type":"token","content":"..."}` (preserving whitespace and newlines inside SSE), followed by `{"type":"done"}`. Any runtime error emits `{"type":"error","message":"..."}`.

### D. Agentic Tool Calling (`SupportTicketTools`)
Annotated with Spring AI `@Tool` and `@ToolParam`:
- **`createSupportTicket(title, description, category, priority)`**:
  - Normalizes natural-language categories (`"laptop"` -> `HARDWARE`, `"outlook"` -> `EMAIL`, `"vpn"` -> `NETWORK`, `"mfa"` -> `ACCESS`) and priorities (`"urgent"`/`"p1"` -> `CRITICAL`, `"p2"` -> `HIGH`, etc.).
  - Generates sequential `INC-xxxx` IDs via `AtomicLong` + DB uniqueness check, saves with status `OPEN`, and returns structured confirmation containing the Ticket ID.
- **`checkTicketStatus(ticketNumber)`**:
  - Queries `TicketService.getTicket()` and returns live status, priority, category, resolution notes, and last updated timestamp (or a friendly not-found message so the LLM never crashes on invalid IDs).
- **`escalateTicket(ticketNumber, reason)`**:
  - Upgrades priority to `CRITICAL`, appends a timestamped `[ESCALATED TO CRITICAL @ ...]` entry to `resolutionNotes`, and adds a `TicketComment` authored by `"ResolveDesk AI Escalation"`.

### E. Ticket Management REST API & Exception Handling
- `GET /api/tickets?status=&priority=&search=` — Dynamic JPQL filtering across status, priority, and case-insensitive keyword/ticket-number search.
- `GET /api/tickets/{ticketNumber}` — Returns full ticket + ordered comments list.
- `POST /api/tickets` — Manual ticket creation with Jakarta Bean Validation (`@NotBlank`, `@Size`).
- `PATCH /api/tickets/{ticketNumber}/status` — Updates `OPEN` / `IN_PROGRESS` / `RESOLVED` and optional `resolutionNotes`.
- `PATCH /api/tickets/{ticketNumber}/priority` — Updates priority with optional audit reason.
- `POST /api/tickets/{ticketNumber}/comments` — Appends agent comments.
- `GlobalExceptionHandler` (`@RestControllerAdvice`) — Maps `ResourceNotFoundException` (`404`), `DocumentIngestionException` (`400`), `MethodArgumentNotValidException` (`400` with `fieldErrors` map), `MaxUploadSizeExceededException` (`413`), `AsyncRequestTimeoutException` (`408`), and SSE-safe generic errors into uniform `ApiErrorResponse` JSON.

---

## 4. Frontend Architecture (`frontend/`)

1. **`src/api/client.ts`:**
   - **REST Calls:** Centralized Axios instance (`apiClient`) with `extractApiError()` helper normalizing Spring Boot `ApiErrorResponse` messages.
   - **SSE Streaming (`streamSupportChat`):** Uses native `fetch()` + `ReadableStream` (`response.body.getReader()` + `TextDecoder`) with `AbortController` support so users can stop or retry streams cleanly. Parses `sources`, `token`, `done`, and `error` SSE blocks.
2. **`src/App.tsx`:**
   - Coordinates split-screen state, polls `GET /api/tickets` and `GET /api/health` every 5 seconds, and immediately triggers a ticket refresh when `onDone` fires after an AI chat stream (so AI-created tickets appear instantly in the right panel).
3. **UI Components:**
   - `HeaderBar`: Shows live API health indicator, `ctx=2048` badge, live ticket counter, and Knowledge Base modal trigger.
   - `ChatPanel`: Quick-prompt chips (*"My VPN keeps disconnecting"*, *"Raise a high-priority laptop hardware ticket"*, *"Check status of INC-1001"*, *"Outlook is stuck on Updating Inbox"*), GFM Markdown rendering (`react-markdown` + `remark-gfm`), SOP citation badges, stop/retry/reset buttons.
   - `KnowledgeBaseModal`: Upload `.pdf`/`.txt`/`.md` runbooks and inspect indexed chunk counts & timestamps.
   - `TicketConsolePanel`: Live table with search, status/priority filters, inline status dropdown, inline manual "+ New Ticket" form, and priority pills.
   - `TicketDetailDrawer`: Slide-over panel showing full description, escalation/resolution log, one-click "Escalate to CRITICAL" button, and live agent comment composer.

---

## 5. Hardware & Memory Engineering (How It Fits in 12GB RAM)

1. **Zero Docker / Zero External Vector DB:** Uses native Ollama + embedded H2 file DB + `SimpleVectorStore` (`vectorstore.json`), saving 2–4 GB of container/broker RAM.
2. **Single Resident Model (`OLLAMA_MAX_LOADED_MODELS=1`):** Ollama automatically swaps `nomic-embed-text` (~300 MB) and `qwen2.5:3b` (~2.0 GB) instead of holding both in memory.
3. **Bounded Context & Generation (`num-ctx=2048`, `num-predict=180`):** Caps KV cache memory and prevents slow CPU token runaway on a 2-core Ryzen 3 3250U.
4. **Windowed Memory (`MessageWindowChatMemory`, `maxMessages=6`):** Retains conversational continuity without exceeding the 2048-token prompt budget.
5. **JVM Heap Cap (`-Xmx1024m`):** Prevents Maven/Spring Boot heap expansion from starving Ollama.
6. **Sequential Build Discipline:** Never executes `mvn` and `npm run build` simultaneously.

---

## 6. Interview Talking Points & Q&A

- **Why `SimpleVectorStore` instead of pgvector/Chroma?** Zero infrastructure footprint for single-node local deployment while coding against Spring AI's `VectorStore` abstraction—switching to `PgVectorStore` or `MilvusVectorStore` in production requires changing only the starter dependency and config, zero business-logic rewrites.
- **Why Fetch `ReadableStream` instead of browser `EventSource`?** Native `EventSource` only supports `GET` requests and lacks custom headers/request bodies (`POST` JSON payload + `AbortController` + Basic Auth headers). Using `fetch` with `ReadableStream` gives full `POST` SSE streaming and cancellation control.
- **How do you prevent a 3B model from hallucinating ticket IDs?** The system prompt explicitly forbids inventing IDs, and `SupportTicketTools` generates sequential `INC-xxxx` IDs deterministically in `TicketService` using an `AtomicLong` seeded from the DB max ID + database uniqueness verification.
- **How do you handle MySQL unavailability on developer machines?** Spring profile `local` (default) uses file-backed H2 (`./data/resolve_desk_db`), while `application-mysql.yml` + `mysql-init.sql` enable drop-in MySQL 8 + strict RBAC (`ROLE_USER`, `ROLE_AGENT`, `ROLE_ADMIN`) in production.

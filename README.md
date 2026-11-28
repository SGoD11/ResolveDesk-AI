# ResolveDesk AI — Enterprise IT Support & Agentic RAG Assistant

**ResolveDesk AI** is an industry-ready Enterprise IT Service Desk & Autonomous Ticket Resolution platform built with **Java 21**, **Spring Boot 4.2**, **Spring AI 2.1**, **Ollama (Local LLM + Embeddings)**, **React 18 + TypeScript + Tailwind CSS**, and **H2 / MySQL**.

Designed specifically to demonstrate enterprise full-stack + Agentic RAG engineering while operating reliably within constrained local hardware (**AMD Ryzen 3 3250U, 2 cores / 4 threads, 12GB RAM, Zorin OS, zero Docker**).

---

## Key Capabilities

1. **Agentic RAG Pipeline (`/api/kb/upload`, `/api/kb/documents`)**
   - Extracts text from uploaded `.pdf` runbooks (`PagePdfDocumentReader` via Apache PDFBox) and `.txt`/`.md` SOPs (`TextReader`).
   - Splits content using `TokenTextSplitter` (`chunkSize=400`, `chunkOverlap=100`).
   - Generates 768-d embeddings locally with `nomic-embed-text` and persists vectors to `./data/vectorstore.json` via `SimpleVectorStore`, while tracking document metadata in JPA.
   - Auto-generates and seeds a realistic `IT_Support_SOP.pdf` (covering VPN Error 412 drops, Outlook sync/OST issues, Active Directory password/MFA recovery, and hardware SLA rules) on first startup.

2. **Autonomous Tool Calling (`SupportTicketTools` with `@Tool`)**
   - `createSupportTicket(title, description, category, priority)`: Generates thread-safe sequential IDs (`INC-1001`, `INC-1002`, ...) and persists tickets to JPA.
   - `checkTicketStatus(ticketNumber)`: Retrieves live status, priority, category, and resolution notes.
   - `escalateTicket(ticketNumber, reason)`: Upgrades priority to `CRITICAL`, appends timestamped audit notes, and logs an escalation comment.

3. **Real-Time Streaming Chat (`/api/chat/stream`)**
   - Combines `QuestionAnswerAdvisor` (top-3 retrieval) + `MessageChatMemoryAdvisor` (`MessageWindowChatMemory` capped at 6 messages) + `SupportTicketTools`.
   - Streams Server-Sent Events (`Flux<String>`) with structured JSON payloads (`sources`, `token`, `done`, `error`) so the UI renders SOP source badges alongside streaming markdown.

4. **Enterprise Split-Screen Workspace (`frontend/`)**
   - **Left Panel (AI Support Assistant):** Streaming markdown chat, SOP source document badges, quick-prompt chips, retry/stop controls, and Knowledge Base PDF upload modal.
   - **Right Panel (Live Ticket Console):** Auto-refreshing ticket board (5s sync + instant refresh after AI tool calls), status/priority/keyword filtering, inline status updates, manual ticket creation, and a slide-over Ticket Detail Drawer with agent comments.

---

## Architecture

```mermaid
flowchart LR
    UI["React 18 + TypeScript + Tailwind UI<br/>(Split-Screen Chat & Ticket Console)"]
    API["Spring Boot 4.2 REST & SSE API<br/>(/api/chat/stream, /api/tickets, /api/kb)"]
    CHAT["SupportChatService<br/>(ChatClient + System Prompt)"]
    QA["QuestionAnswerAdvisor<br/>(top-3 similarity search)"]
    MEM["MessageChatMemoryAdvisor<br/>(window = 6 messages)"]
    TOOLS["SupportTicketTools<br/>(@Tool create / check / escalate)"]
    VS["SimpleVectorStore<br/>(./data/vectorstore.json)"]
    DB[("H2 File DB / MySQL 8<br/>(resolve_desk_db)")]
    OLLAMA["Local Ollama Runtime<br/>qwen2.5:3b (num-ctx=2048)<br/>nomic-embed-text (768-d)"]

    UI <-->|"SSE Flux<String> & REST JSON"| API
    API --> CHAT
    API --> DB
    CHAT --> QA
    CHAT --> MEM
    CHAT --> TOOLS
    QA --> VS
    TOOLS --> DB
    VS -->|"Embeddings"| OLLAMA
    CHAT -->|"Chat + Tool Calls"| OLLAMA
```

### Agentic RAG & Tool-Calling Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React Split-Screen UI
    participant Chat as SupportChatService
    participant VS as SimpleVectorStore (RAG)
    participant LLM as Ollama (qwen2.5:3b)
    participant Tool as SupportTicketTools
    participant DB as JPA Database

    User->>UI: "Raise a high-priority laptop hardware ticket"
    UI->>Chat: POST /api/chat/stream (SSE)
    Chat->>VS: Top-3 similarity search (nomic-embed-text)
    VS-->>Chat: Matched SOP chunks + source badges
    Chat-->>UI: SSE event {type: "sources", sources: [...]}
    Chat->>LLM: Prompt + SOP Context + 6-msg Window + @Tool schemas
    LLM-->>Chat: Tool Call: createSupportTicket(..., HARDWARE, HIGH)
    Chat->>Tool: Execute createSupportTicket()
    Tool->>DB: Save SupportTicket (INC-1002, OPEN)
    DB-->>Tool: Persisted Ticket
    Tool-->>LLM: "Ticket ID: INC-1002 | Status: OPEN..."
    LLM-->>Chat: Stream final confirmation tokens
    Chat-->>UI: SSE events {type: "token", content: "..."} + {type: "done"}
    UI->>API: Auto-refresh GET /api/tickets
```

---

## Hardware & Memory Optimization Notes (12GB RAM Target)

Running an Agentic RAG stack natively on a **2-core / 4-thread AMD Ryzen 3 3250U (12GB RAM)** without Docker requires strict memory governance:

| Component | Constraint / Optimization | Rationale |
|---|---|---|
| **JVM Heap** | `-Xmx1024m` on Maven & Spring Boot | Caps Java RSS footprint well under 1.2 GB |
| **Ollama Residency** | `OLLAMA_MAX_LOADED_MODELS=1` | Prevents `qwen2.5:3b` (~2.0 GB) and `nomic-embed-text` (~300 MB) from staying resident simultaneously |
| **Context Window** | `num-ctx: 2048`, `num-predict: 320` | Limits KV-cache RAM growth and keeps CPU response latency bounded |
| **Chat Memory** | `MessageWindowChatMemory` (`maxMessages=6`) | Preserves multi-turn context without blowing past the 2048-token budget |
| **Vector Store** | `SimpleVectorStore` (`./data/vectorstore.json`) | Zero external vector DB container overhead; instant in-memory cosine search |
| **Database** | Embedded H2 file DB (`local` profile) or native MySQL (`mysql` profile) | Zero Docker/Testcontainers dependency |

---

## Project Structure

```text
resolve-desk-ai/
├── AGENTS.md
├── start.sh
├── stop.sh
├── README.md
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/enterprise/resolvedesk/
│       │   │   ├── ResolveDeskApplication.java
│       │   │   ├── config/          # AiConfig, SecurityConfig, StartupDataSeeder
│       │   │   ├── controller/      # ChatController, KnowledgeBaseController, TicketController, HealthController
│       │   │   ├── dto/             # Request/Response Java records with Jakarta Validation
│       │   │   ├── exception/       # GlobalExceptionHandler (@RestControllerAdvice)
│       │   │   ├── model/           # SupportTicket, TicketComment, KnowledgeDocument, enums
│       │   │   ├── repository/      # Spring Data JPA repositories
│       │   │   ├── service/         # KnowledgeBaseService, SupportChatService, TicketService
│       │   │   └── tools/           # SupportTicketTools (@Tool methods)
│       │   └── resources/
│       │       ├── application.yml
│       │       ├── application-local.yml
│       │       ├── application-mysql.yml
│       │       └── db/mysql-init.sql
│       └── test/
│           └── java/com/enterprise/resolvedesk/
│               ├── service/TicketServiceTest.java
│               └── tools/SupportTicketToolsTest.java
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── api/client.ts            # Axios REST + Fetch SSE streaming client
        ├── types/index.ts
        ├── components/
        │   ├── HeaderBar.tsx
        │   ├── ChatPanel.tsx
        │   ├── KnowledgeBaseModal.tsx
        │   ├── TicketConsolePanel.tsx
        │   └── TicketDetailDrawer.tsx
        └── App.tsx
```

---

## REST & SSE API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health, active profile, ticket count, KB document count |
| `POST` | `/api/kb/upload` | Multipart upload (`.pdf`, `.txt`, `.md`) -> chunk, embed, persist |
| `GET` | `/api/kb/documents` | List ingested KB documents and chunk metadata |
| `POST` | `/api/chat/stream` | SSE stream (`Flux<String>`) with `{ "message", "conversationId" }` |
| `GET` | `/api/chat/stream` | SSE stream (`Flux<String>`) via `?message=...&conversationId=...` |
| `GET` | `/api/tickets` | List/filter tickets (`?status=OPEN&priority=HIGH&search=VPN`) |
| `GET` | `/api/tickets/{ticketNumber}` | Fetch ticket details and comment timeline (e.g., `INC-1001`) |
| `POST` | `/api/tickets` | Manually create a support ticket |
| `PATCH` | `/api/tickets/{ticketNumber}/status` | Update status (`OPEN`, `IN_PROGRESS`, `RESOLVED`) & resolution notes |
| `PATCH` | `/api/tickets/{ticketNumber}/priority` | Update priority (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) |
| `POST` | `/api/tickets/{ticketNumber}/comments` | Append an agent comment to the ticket |

### Example `curl` Verification Commands

```bash
# 1. Check health & indexed KB documents
curl -fsS http://localhost:8080/api/health
curl -fsS http://localhost:8080/api/kb/documents

# 2. Upload a custom SOP runbook
curl -fsS -F "file=@/path/to/My_SOP.pdf" http://localhost:8080/api/kb/upload

# 3. Stream RAG troubleshooting response
curl -N -X POST http://localhost:8080/api/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message":"My VPN keeps disconnecting with Error 412","conversationId":"demo-1"}'

# 4. Trigger autonomous ticket creation and inspect persisted tickets
curl -N -X POST http://localhost:8080/api/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message":"Create a HIGH priority HARDWARE ticket for a cracked laptop screen","conversationId":"demo-2"}'
curl -fsS http://localhost:8080/api/tickets
```

---

## Setup & Running Locally (Zorin OS / Ubuntu)

### Prerequisites
- Java 21 (`java -version`) & Maven 3.9+ (`mvn -v`)
- Node.js 20+ & npm (`node -v`)
- Ollama (`ollama -v`) with `qwen2.5:3b` and `nomic-embed-text`

### One-Command Launch

```bash
chmod +x start.sh stop.sh
./start.sh
```

- **Frontend UI:** http://localhost:5173
- **Backend API:** http://localhost:8080/api/health
- **H2 Console (`local` profile):** http://localhost:8080/h2-console

To stop all services cleanly:

```bash
./stop.sh
```

### Switching to Native MySQL (`mysql` profile)

By default, `application.yml` activates the `local` profile (file-backed H2 at `./data/resolve_desk_db`). To run with native MySQL 8:

```bash
mysql -u root -p < backend/src/main/resources/db/mysql-init.sql
SPRING_PROFILES_ACTIVE=mysql ./start.sh
```

In `mysql` profile, role-based HTTP Basic authentication is enabled (`employee/employee123` `ROLE_USER`, `agent/agent123` `ROLE_AGENT`, `admin/admin123` `ROLE_ADMIN`).

---

## Automated Tests

Run backend unit tests (JUnit 5 + Mockito) with capped heap:

```bash
cd backend
MAVEN_OPTS="-Xmx1024m" mvn -B test
```

Build and type-check the React TypeScript frontend:

```bash
cd frontend
npm run build
```

---

## Documentation & Deep-Dive Resources

- **Build & Execution Instructions:** [instruction.md](instruction.md)
- **Complete Architecture & Interview Walkthrough:** [docs/PROJECT_ARCHITECTURE_GUIDE.md](docs/PROJECT_ARCHITECTURE_GUIDE.md)
- **Technical Word Documentation:** [docs/ResolveDesk_AI_Documentation.docx](docs/ResolveDesk_AI_Documentation.docx)
- **12-Slide Overview & Deep-Dive Deck:** [docs/ResolveDesk_AI_Presentation.pptx](docs/ResolveDesk_AI_Presentation.pptx)

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addTicketComment,
  createTicket,
  extractApiError,
  fetchHealth,
  fetchKnowledgeDocuments,
  fetchTickets,
  streamSupportChat,
  updateTicketPriority,
  updateTicketStatus,
} from './api/client';
import { ChatPanel } from './components/ChatPanel';
import { HeaderBar } from './components/HeaderBar';
import { KnowledgeBaseModal } from './components/KnowledgeBaseModal';
import { TicketConsolePanel } from './components/TicketConsolePanel';
import { TicketDetailDrawer } from './components/TicketDetailDrawer';
import type {
  ChatMessage,
  CreateTicketPayload,
  HealthStatus,
  KnowledgeDocument,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from './types';

function createSessionId(): string {
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketNumber, setSelectedTicketNumber] = useState<string | null>(null);

  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [kbModalOpen, setKbModalOpen] = useState(false);

  const [conversationId, setConversationId] = useState<string>(() => createSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadHealth = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setHealth(data);
      setHealthError(null);
    } catch (err) {
      setHealthError(extractApiError(err));
    }
  }, []);

  const loadTickets = useCallback(async () => {
    try {
      const data = await fetchTickets({
        status: statusFilter,
        priority: priorityFilter,
        search: searchQuery,
      });
      setTickets(data);
      setTicketsError(null);
    } catch (err) {
      setTicketsError(extractApiError(err));
    } finally {
      setTicketsLoading(false);
    }
  }, [statusFilter, priorityFilter, searchQuery]);

  const loadDocuments = useCallback(async () => {
    setDocsLoading(true);
    try {
      const data = await fetchKnowledgeDocuments();
      setDocuments(data);
    } catch {
      // surfaced via health/modal if backend offline
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    void loadDocuments();
  }, [loadHealth, loadDocuments]);

  useEffect(() => {
    void loadTickets();
    const timer = window.setInterval(() => {
      void loadTickets();
      void loadHealth();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadTickets, loadHealth]);

  const handleSendMessage = async (text: string) => {
    if (isStreaming) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      sources: [],
      isStreaming: true,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamSupportChat(
        text,
        conversationId,
        {
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, sources } : m))
            );
          },
          onToken: (token) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + token } : m
              )
            );
          },
          onDone: () => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, isStreaming: false } : m))
            );
            void loadTickets();
            void loadHealth();
          },
          onError: (errMsg) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, isStreaming: false, error: errMsg } : m
              )
            );
          },
        },
        controller.signal
      );
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                isStreaming: false,
                error: isAbort ? 'Stream stopped by user.' : extractApiError(err),
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleClearChat = () => {
    setMessages([]);
    setConversationId(createSessionId());
  };

  const handleUpdateStatus = async (
    ticketNumber: string,
    status: TicketStatus,
    resolutionNotes?: string
  ) => {
    await updateTicketStatus(ticketNumber, status, resolutionNotes);
    await loadTickets();
  };

  const handleUpdatePriority = async (
    ticketNumber: string,
    priority: TicketPriority,
    reason?: string
  ) => {
    await updateTicketPriority(ticketNumber, priority, reason);
    await loadTickets();
  };

  const handleAddComment = async (ticketNumber: string, content: string, author?: string) => {
    await addTicketComment(ticketNumber, content, author);
    await loadTickets();
  };

  const handleCreateTicket = async (payload: CreateTicketPayload) => {
    await createTicket(payload);
    await loadTickets();
    await loadHealth();
  };

  const selectedTicket =
    tickets.find((t) => t.ticketNumber === selectedTicketNumber) ?? null;

  return (
    <div className="h-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      <HeaderBar
        health={health}
        healthError={healthError}
        ticketCount={health?.ticketCount ?? tickets.length}
        docCount={health?.documentCount ?? documents.length}
        onOpenKbModal={() => setKbModalOpen(true)}
      />

      <main className="flex-1 min-h-0 p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 min-h-0 h-full">
          <ChatPanel
            messages={messages}
            isStreaming={isStreaming}
            onSendMessage={(text) => void handleSendMessage(text)}
            onStopStreaming={handleStopStreaming}
            onRetryLast={(prompt) => void handleSendMessage(prompt)}
            onClearChat={handleClearChat}
            onOpenKbModal={() => setKbModalOpen(true)}
          />
        </div>

        <div className="lg:col-span-6 min-h-0 h-full">
          <TicketConsolePanel
            tickets={tickets}
            isLoading={ticketsLoading}
            error={ticketsError}
            statusFilter={statusFilter}
            priorityFilter={priorityFilter}
            searchQuery={searchQuery}
            onStatusFilterChange={setStatusFilter}
            onPriorityFilterChange={setPriorityFilter}
            onSearchChange={setSearchQuery}
            onRefresh={() => void loadTickets()}
            onUpdateStatus={handleUpdateStatus}
            onCreateTicket={handleCreateTicket}
            onSelectTicket={(t) => setSelectedTicketNumber(t.ticketNumber)}
          />
        </div>
      </main>

      <KnowledgeBaseModal
        isOpen={kbModalOpen}
        documents={documents}
        isLoading={docsLoading}
        onClose={() => setKbModalOpen(false)}
        onUploaded={async () => {
          await loadDocuments();
          await loadHealth();
        }}
      />

      <TicketDetailDrawer
        ticket={selectedTicket}
        onClose={() => setSelectedTicketNumber(null)}
        onUpdateStatus={handleUpdateStatus}
        onUpdatePriority={handleUpdatePriority}
        onAddComment={handleAddComment}
      />
    </div>
  );
}

import axios, { AxiosError } from 'axios';
import type {
  CreateTicketPayload,
  HealthStatus,
  KnowledgeDocument,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ message?: string; error?: string }>;
    if (axiosErr.response?.data?.message) {
      return axiosErr.response.data.message;
    }
    if (axiosErr.response?.data?.error) {
      return axiosErr.response.data.error;
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unexpected network or server error';
}

export async function fetchHealth(): Promise<HealthStatus> {
  const { data } = await apiClient.get<HealthStatus>('/api/health');
  return data;
}

export async function fetchTickets(params?: {
  status?: TicketStatus | '';
  priority?: TicketPriority | '';
  search?: string;
}): Promise<SupportTicket[]> {
  const query: Record<string, string> = {};
  if (params?.status) query.status = params.status;
  if (params?.priority) query.priority = params.priority;
  if (params?.search?.trim()) query.search = params.search.trim();

  const { data } = await apiClient.get<SupportTicket[]>('/api/tickets', { params: query });
  return data;
}

export async function createTicket(payload: CreateTicketPayload): Promise<SupportTicket> {
  const { data } = await apiClient.post<SupportTicket>('/api/tickets', payload);
  return data;
}

export async function updateTicketStatus(
  ticketNumber: string,
  status: TicketStatus,
  resolutionNotes?: string
): Promise<SupportTicket> {
  const { data } = await apiClient.patch<SupportTicket>(`/api/tickets/${encodeURIComponent(ticketNumber)}/status`, {
    status,
    resolutionNotes,
  });
  return data;
}

export async function updateTicketPriority(
  ticketNumber: string,
  priority: TicketPriority,
  reason?: string
): Promise<SupportTicket> {
  const { data } = await apiClient.patch<SupportTicket>(
    `/api/tickets/${encodeURIComponent(ticketNumber)}/priority`,
    { priority, reason }
  );
  return data;
}

export async function addTicketComment(
  ticketNumber: string,
  content: string,
  author = 'Tier-1 Support Engineer'
): Promise<SupportTicket> {
  const { data } = await apiClient.post<SupportTicket>(
    `/api/tickets/${encodeURIComponent(ticketNumber)}/comments`,
    { author, content }
  );
  return data;
}

export async function fetchKnowledgeDocuments(): Promise<KnowledgeDocument[]> {
  const { data } = await apiClient.get<KnowledgeDocument[]>('/api/kb/documents');
  return data;
}

export async function uploadKnowledgeDocument(file: File): Promise<KnowledgeDocument> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post<KnowledgeDocument>('/api/kb/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return data;
}

export interface StreamChatCallbacks {
  onSources: (sources: string[]) => void;
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export async function streamSupportChat(
  message: string,
  conversationId: string,
  callbacks: StreamChatCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ message, conversationId }),
    signal,
  });

  if (!response.ok) {
    let errorMsg = `HTTP ${response.status} ${response.statusText}`;
    try {
      const errJson = (await response.json()) as { message?: string };
      if (errJson.message) errorMsg = errJson.message;
    } catch {
      // ignore non-json error
    }
    throw new Error(errorMsg);
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let receivedDone = false;

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;

    const rawData = dataLines.join('\n');
    try {
      const parsed = JSON.parse(rawData) as {
        type?: string;
        sources?: string[];
        content?: string;
        message?: string;
      };
      if (parsed.type === 'sources' && Array.isArray(parsed.sources)) {
        callbacks.onSources(parsed.sources);
      } else if (parsed.type === 'token' && typeof parsed.content === 'string') {
        callbacks.onToken(parsed.content);
      } else if (parsed.type === 'done') {
        receivedDone = true;
        callbacks.onDone();
      } else if (parsed.type === 'error') {
        callbacks.onError(parsed.message || 'Unknown streaming error');
      }
    } catch {
      // Fallback if plain-text SSE chunk is ever sent
      if (rawData) {
        callbacks.onToken(rawData);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      if (part.trim()) {
        processEventBlock(part);
      }
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer);
  }
  if (!receivedDone) {
    callbacks.onDone();
  }
}

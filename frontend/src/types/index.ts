export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TicketCategory = 'NETWORK' | 'HARDWARE' | 'SOFTWARE' | 'ACCESS' | 'EMAIL' | 'OTHER';

export interface TicketComment {
  id: number;
  author: string;
  content: string;
  createdAt: string;
}

export interface SupportTicket {
  id: number;
  ticketNumber: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  resolutionNotes: string | null;
  comments: TicketComment[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocument {
  id: number;
  filename: string;
  contentType: string;
  fileSize: number;
  chunkCount: number;
  sourceType: string;
  uploadDate: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  activeProfiles: string[];
  ticketCount: number;
  documentCount: number;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  isStreaming?: boolean;
  error?: string;
  timestamp: string;
}

export interface CreateTicketPayload {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
}

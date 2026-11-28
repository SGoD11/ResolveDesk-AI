import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  Clock,
  Filter,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import type {
  CreateTicketPayload,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../types';

interface TicketConsolePanelProps {
  tickets: SupportTicket[];
  isLoading: boolean;
  error: string | null;
  statusFilter: TicketStatus | '';
  priorityFilter: TicketPriority | '';
  searchQuery: string;
  onStatusFilterChange: (value: TicketStatus | '') => void;
  onPriorityFilterChange: (value: TicketPriority | '') => void;
  onSearchChange: (value: string) => void;
  onRefresh: () => void;
  onUpdateStatus: (ticketNumber: string, status: TicketStatus) => Promise<void>;
  onCreateTicket: (payload: CreateTicketPayload) => Promise<void>;
  onSelectTicket: (ticket: SupportTicket) => void;
}

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-500/20',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  MEDIUM: 'bg-sky-50 text-sky-700 border-sky-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_STYLES: Record<TicketStatus, string> = {
  OPEN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function TicketConsolePanel({
  tickets,
  isLoading,
  error,
  statusFilter,
  priorityFilter,
  searchQuery,
  onStatusFilterChange,
  onPriorityFilterChange,
  onSearchChange,
  onRefresh,
  onUpdateStatus,
  onCreateTicket,
  onSelectTicket,
}: TicketConsolePanelProps) {
  const [updatingTicket, setUpdatingTicket] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState<TicketCategory>('NETWORK');
  const [newPriority, setNewPriority] = useState<TicketPriority>('MEDIUM');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const handleStatusChange = async (ticketNumber: string, nextStatus: TicketStatus) => {
    setUpdatingTicket(ticketNumber);
    try {
      await onUpdateStatus(ticketNumber, nextStatus);
    } finally {
      setUpdatingTicket(null);
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || isCreating) return;
    setIsCreating(true);
    setCreateError(null);
    try {
      await onCreateTicket({
        title: newTitle.trim(),
        description: newDescription.trim(),
        category: newCategory,
        priority: newPriority,
      });
      setNewTitle('');
      setNewDescription('');
      setShowCreateForm(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setIsCreating(false);
    }
  };

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const criticalCount = tickets.filter((t) => t.priority === 'CRITICAL').length;

  return (
    <section className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Live Ticket Console</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Auto-sync 5s
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {openCount} Open · {criticalCount} Critical · {tickets.length} Displayed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1.5 text-xs font-medium transition"
          >
            {showCreateForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{showCreateForm ? 'Cancel' : 'New Ticket'}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition"
            title="Refresh tickets"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Inline New Ticket Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-4 border-b border-slate-200 bg-indigo-50/40 space-y-3 shrink-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ticket summary title..."
              required
              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 outline-none"
            />
            <div className="flex gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as TicketCategory)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
              >
                <option value="NETWORK">NETWORK</option>
                <option value="HARDWARE">HARDWARE</option>
                <option value="SOFTWARE">SOFTWARE</option>
                <option value="ACCESS">ACCESS</option>
                <option value="EMAIL">EMAIL</option>
                <option value="OTHER">OTHER</option>
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 items-start">
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Describe the incident details..."
              rows={2}
              required
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 outline-none"
            />
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-3.5 py-2 text-xs font-medium text-white shrink-0"
            >
              {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Create
            </button>
          </div>
          {createError && <p className="text-xs text-rose-600">{createError}</p>}
        </form>
      )}

      {/* Search & Filters */}
      <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search INC-# or keywords..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as TicketStatus | '')}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => onPriorityFilterChange(e.target.value as TicketPriority | '')}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 outline-none"
          >
            <option value="">All Priorities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="mx-4 mt-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-700 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[11px] font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Ticket Table / Board */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && tickets.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 gap-2 p-8">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
            Loading support tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <Ticket className="h-8 w-8 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No matching tickets</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Ask the AI assistant to create a ticket or adjust your active filters.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 z-10">
              <tr>
                <th className="py-2.5 px-4">Ticket</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Category</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tickets.map((ticket) => (
                <tr
                  key={ticket.ticketNumber}
                  className="hover:bg-slate-50/90 transition group"
                >
                  <td
                    onClick={() => onSelectTicket(ticket)}
                    className="py-3 px-4 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-indigo-700">
                        {ticket.ticketNumber}
                      </span>
                      {ticket.comments.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                          <MessageSquare className="h-3 w-3" />
                          {ticket.comments.length}
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-slate-900 line-clamp-1 mt-0.5">
                      {ticket.title}
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" />
                      {new Date(ticket.updatedAt).toLocaleString()}
                    </p>
                  </td>

                  <td className="py-3 px-3 hidden sm:table-cell">
                    <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {ticket.category}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        PRIORITY_STYLES[ticket.priority]
                      }`}
                    >
                      {ticket.priority}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <select
                      value={ticket.status}
                      disabled={updatingTicket === ticket.ticketNumber}
                      onChange={(e) =>
                        handleStatusChange(ticket.ticketNumber, e.target.value as TicketStatus)
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold outline-none cursor-pointer ${
                        STATUS_STYLES[ticket.status]
                      }`}
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </td>

                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectTicket(ticket)}
                      className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                      title="Open ticket details"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

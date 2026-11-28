import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Loader2,
  MessageSquarePlus,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { SupportTicket, TicketPriority, TicketStatus } from '../types';

interface TicketDetailDrawerProps {
  ticket: SupportTicket | null;
  onClose: () => void;
  onUpdateStatus: (
    ticketNumber: string,
    status: TicketStatus,
    resolutionNotes?: string
  ) => Promise<void>;
  onUpdatePriority: (
    ticketNumber: string,
    priority: TicketPriority,
    reason?: string
  ) => Promise<void>;
  onAddComment: (ticketNumber: string, content: string, author?: string) => Promise<void>;
}

export function TicketDetailDrawer({
  ticket,
  onClose,
  onUpdateStatus,
  onUpdatePriority,
  onAddComment,
}: TicketDetailDrawerProps) {
  const [commentText, setCommentText] = useState('');
  const [authorName, setAuthorName] = useState('Tier-1 Support Engineer');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!ticket) return null;

  const handleStatusUpdate = async (nextStatus: TicketStatus) => {
    setIsUpdating(true);
    setActionError(null);
    try {
      await onUpdateStatus(ticket.ticketNumber, nextStatus);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEscalate = async () => {
    setIsUpdating(true);
    setActionError(null);
    try {
      await onUpdatePriority(
        ticket.ticketNumber,
        'CRITICAL',
        'Manually escalated from Ticket Console drawer'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Escalation failed');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || isSubmittingComment) return;
    setIsSubmittingComment(true);
    setActionError(null);
    try {
      await onAddComment(ticket.ticketNumber, commentText.trim(), authorName.trim() || undefined);
      setCommentText('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to post comment');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-indigo-700">
                {ticket.ticketNumber}
              </span>
              <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {ticket.category}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  ticket.priority === 'CRITICAL'
                    ? 'bg-rose-100 text-rose-700'
                    : ticket.priority === 'HIGH'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-sky-100 text-sky-700'
                }`}
              >
                {ticket.priority}
              </span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-1">{ticket.title}</h3>
            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
              <Clock className="h-3 w-3" />
              Created {new Date(ticket.createdAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {actionError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {actionError}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Status:</label>
              <select
                value={ticket.status}
                disabled={isUpdating}
                onChange={(e) => handleStatusUpdate(e.target.value as TicketStatus)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </div>

            {ticket.priority !== 'CRITICAL' && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleEscalate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-medium transition"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Escalate to CRITICAL
              </button>
            )}
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Incident Description
            </h4>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              {ticket.description}
            </div>
          </div>

          {/* Resolution / Escalation Notes */}
          {ticket.resolutionNotes && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-600 flex items-center gap-1 mb-1.5">
                <AlertTriangle className="h-3.5 w-3.5" />
                Resolution &amp; Escalation Log
              </h4>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-slate-800 whitespace-pre-wrap font-mono leading-relaxed">
                {ticket.resolutionNotes}
              </div>
            </div>
          )}

          {/* Comments Thread */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Agent Activity &amp; Comments ({ticket.comments.length})
            </h4>
            <div className="space-y-2.5">
              {ticket.comments.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No agent comments yet.</p>
              ) : (
                ticket.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-slate-900">
                        {comment.author}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {comment.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Add Comment Form */}
        <form
          onSubmit={handleCommentSubmit}
          className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5"
        >
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Agent name"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none"
          />
          <div className="flex gap-2">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add troubleshooting update or resolution note..."
              rows={2}
              required
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 outline-none"
            />
            <button
              type="submit"
              disabled={isSubmittingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white px-3.5 py-2 text-xs font-medium self-end"
            >
              {isSubmittingComment ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
              Post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

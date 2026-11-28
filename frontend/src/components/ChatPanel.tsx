import { FormEvent, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Bot,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import type { ChatMessage } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onRetryLast: (failedUserPrompt: string) => void;
  onClearChat: () => void;
  onOpenKbModal: () => void;
}

const QUICK_PROMPTS = [
  'My VPN keeps disconnecting',
  'Raise a high-priority laptop hardware ticket',
  'Check status of INC-1001',
  'Outlook is stuck on Updating Inbox',
];

export function ChatPanel({
  messages,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onRetryLast,
  onClearChat,
  onOpenKbModal,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleChipClick = (prompt: string) => {
    if (isStreaming) return;
    onSendMessage(prompt);
  };

  const findPrecedingUserPrompt = (assistantIndex: number): string | null => {
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        return messages[i].content;
      }
    }
    return null;
  };

  return (
    <section className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Panel Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center">
            <Bot className="h-4 w-4 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">AI Support Assistant</h2>
            <p className="text-[11px] text-slate-500">
              RAG SOP search + autonomous ticket creation &amp; escalation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenKbModal}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition"
            title="Upload SOP PDF/TXT to Knowledge Base"
          >
            <Upload className="h-3.5 w-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Upload SOP</span>
          </button>
          <button
            type="button"
            onClick={onClearChat}
            disabled={isStreaming || messages.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition"
            title="Start fresh conversation"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto shrink-0">
        <Sparkles className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isStreaming}
            onClick={() => handleChipClick(prompt)}
            className="shrink-0 rounded-full border border-indigo-200/80 bg-indigo-50/70 hover:bg-indigo-100/80 disabled:opacity-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 transition"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-8">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-3">
              <Bot className="h-6 w-6 text-indigo-600" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Enterprise IT Helpdesk Ready
            </h3>
            <p className="text-xs text-slate-500 max-w-md leading-relaxed">
              Ask any IT troubleshooting question (VPN, Outlook, Password/MFA, Hardware). I will
              consult your indexed SOP runbooks first and automatically raise or escalate support
              tickets when needed.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const retryPrompt = !isUser && msg.error ? findPrecedingUserPrompt(idx) : null;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="h-7 w-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm shadow-sm ${
                    isUser
                      ? 'bg-slate-900 text-white rounded-tr-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
                  }`}
                >
                  {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-2 pb-2 border-b border-slate-100">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        SOP Sources:
                      </span>
                      {msg.sources.map((src) => (
                        <span
                          key={src}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700"
                        >
                          <FileText className="h-3 w-3" />
                          {src}
                        </span>
                      ))}
                    </div>
                  )}

                  {isUser ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <div className="markdown-body text-[13px] leading-relaxed">
                      {msg.content ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      ) : msg.isStreaming ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-400 text-xs">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                          Searching SOP &amp; reasoning...
                        </span>
                      ) : null}

                      {msg.isStreaming && msg.content && (
                        <span className="inline-block w-1.5 h-4 ml-1 bg-indigo-500 animate-pulse align-middle rounded-sm" />
                      )}
                    </div>
                  )}

                  {msg.error && (
                    <div className="mt-2 rounded-lg bg-rose-50 border border-rose-200 p-2.5 flex items-center justify-between gap-2 text-xs text-rose-700">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{msg.error}</span>
                      </div>
                      {retryPrompt && (
                        <button
                          type="button"
                          onClick={() => onRetryLast(retryPrompt)}
                          className="inline-flex items-center gap-1 rounded bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 text-[11px] font-medium shrink-0"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="h-7 w-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe your IT issue, or ask to create/check a ticket (e.g., INC-1001)..."
          disabled={isStreaming}
          className="flex-1 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60 transition"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={onStopStreaming}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 text-sm font-medium transition shadow-sm"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white px-4 py-2.5 text-sm font-medium transition shadow-sm"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        )}
      </form>
    </section>
  );
}

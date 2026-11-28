import { BookOpen, Cpu, ShieldCheck, Ticket, Upload } from 'lucide-react';
import type { HealthStatus } from '../types';

interface HeaderBarProps {
  health: HealthStatus | null;
  healthError: string | null;
  ticketCount: number;
  docCount: number;
  onOpenKbModal: () => void;
}

export function HeaderBar({
  health,
  healthError,
  ticketCount,
  docCount,
  onOpenKbModal,
}: HeaderBarProps) {
  const isUp = health?.status === 'UP';

  return (
    <header className="border-b border-slate-200 bg-slate-950 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm ring-1 ring-indigo-400/40">
          <ShieldCheck className="h-5 w-5 text-white" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-white">ResolveDesk AI</h1>
            <span className="hidden sm:inline-flex items-center rounded-md bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
              Enterprise IT Agentic RAG
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Spring AI 2.1 · Ollama qwen2.5:3b · Autonomous Ticket Operations
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
            isUp
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
          }`}
          title={healthError ?? `Active profile: ${health?.activeProfiles?.join(', ') || 'local'}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${isUp ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`}
          />
          {isUp ? 'API Online' : 'API Offline'}
        </div>

        <div className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs text-slate-300">
          <Cpu className="h-3.5 w-3.5 text-indigo-400" />
          <span>ctx=2048</span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs text-slate-300">
          <Ticket className="h-3.5 w-3.5 text-amber-400" />
          <span>{ticketCount} Tickets</span>
        </div>

        <button
          type="button"
          onClick={onOpenKbModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition px-3 py-1.5 text-xs font-medium text-white shadow-sm"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>KB Runbooks</span>
          <span className="ml-0.5 rounded bg-indigo-800/80 px-1.5 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1">
            <BookOpen className="h-2.5 w-2.5" />
            {docCount}
          </span>
        </button>
      </div>
    </header>
  );
}

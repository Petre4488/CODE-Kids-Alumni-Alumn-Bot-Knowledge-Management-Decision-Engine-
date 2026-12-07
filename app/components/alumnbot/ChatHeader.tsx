'use client';

// Sub-header-ul chat-ului: istoric, departament, template-uri, costuri.

import type { ChatCore } from '../../hooks/useChatCore';
import type { ChatSessions } from '../../hooks/useChatSessions';
import type { DocExports } from '../../hooks/useDocExports';

interface ChatHeaderProps {
  compactDrawer: boolean;
  core: ChatCore;
  sessions: ChatSessions;
  docs: DocExports;
}

export function ChatHeader({ compactDrawer, core, sessions, docs }: ChatHeaderProps) {
  const {
    department,
    setDepartment,
    sessionStats,
    allTimeStats,
  } = core;
  const {
    setSidebarOpen,
  } = sessions;
  const {
    setTemplatesModalOpen,
    docTemplates,
  } = docs;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/50 px-4 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {!compactDrawer && (
          <button
            type="button"
            onClick={() => setSidebarOpen((p) => !p)}
            className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-300 hover:bg-zinc-700"
          >
            ☰ Istoric
          </button>
        )}
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
        >
          <option value="">Toate departamentele</option>
          <option value="Tehnic">Tehnic</option>
          <option value="Comunicare">Comunicare</option>
          <option value="Comunitati">Comunități</option>
          <option value="Coordonare Judeteana">Coordonare Județeană</option>
          <option value="Board">Board / Management</option>
        </select>

        <button
          type="button"
          onClick={() => setTemplatesModalOpen(true)}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/50 hover:text-sky-300"
        >
          📄 Template-uri ({docTemplates.length})
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
        <span className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-emerald-400">
          Sesiune: {sessionStats.totalTokens.toLocaleString()} tok ($
          {sessionStats.totalCostUsd.toFixed(4)})
        </span>
        <span className="rounded border border-amber-500/20 bg-amber-500/5 px-2.5 py-1 text-amber-400">
          Total: {allTimeStats.totalTokens.toLocaleString()} tok ($
          {allTimeStats.totalCostUsd.toFixed(4)})
        </span>
      </div>
    </div>
  );
}

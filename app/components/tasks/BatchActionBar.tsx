'use client';

import { useState } from 'react';
import { postPmp } from '../../lib/pmp-client';

interface BatchActionBarProps {
  selectedIdList: string[];
  setSelectedIds: (ids: Record<string, boolean>) => void;
  onRefresh: () => Promise<void>;
}

/** Rămâne montată și când nu e nimic selectat, ca să-și păstreze starea. */
export function BatchActionBar({ selectedIdList, setSelectedIds, onRefresh }: BatchActionBarProps) {
  const [groupingModalOpen, setGroupingModalOpen] = useState(false);
  const [groupProjectTitle, setGroupProjectTitle] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  async function runBatchOperation(
    operation: 'done' | 'today' | 'tomorrow' | 'pm_sync' | 'delete' | 'group_project',
    extra: Record<string, unknown> = {}
  ) {
    if (selectedIdList.length === 0 || batchBusy) return;
    setBatchBusy(true);
    try {
      const res = await postPmp('batch_update_tasks', { ids: selectedIdList, operation, ...extra });
      if (!res.ok) {
        // selecția rămâne, ca acțiunea să poată fi reîncercată
        const data: { error?: string } = await res.json().catch(() => ({}));
        alert(`Modificarea nu s-a salvat: ${data.error || 'eroare de server.'}`);
        return;
      }
      setSelectedIds({});
      setGroupingModalOpen(false);
      setGroupProjectTitle('');
      await onRefresh();
    } catch {
      alert('Modificarea nu s-a salvat: serverul nu răspunde.');
    } finally {
      setBatchBusy(false);
    }
  }

  if (selectedIdList.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-2xl border border-white/[0.14] bg-[#181A22] px-4 py-2.5 text-xs shadow-2xl">
      <span className="font-mono font-semibold text-emerald-400">
        {selectedIdList.length} selectate
      </span>
      <div className="h-4 w-px bg-white/[0.1]" />

      <button
        type="button"
        disabled={batchBusy}
        onClick={() => runBatchOperation('done')}
        className="rounded-lg bg-white/[0.08] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.15]"
      >
        ✓ Done
      </button>
      <button
        type="button"
        disabled={batchBusy}
        onClick={() => runBatchOperation('today')}
        className="rounded-lg bg-white/[0.08] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.15]"
      >
        Azi
      </button>
      <button
        type="button"
        disabled={batchBusy}
        onClick={() => runBatchOperation('tomorrow')}
        className="rounded-lg bg-white/[0.08] px-2.5 py-1 text-zinc-200 hover:bg-white/[0.15]"
      >
        Mâine
      </button>
      <button
        type="button"
        disabled={batchBusy}
        onClick={() => runBatchOperation('pm_sync')}
        className="rounded-lg bg-violet-500/20 px-2.5 py-1 text-violet-200 hover:bg-violet-500/30"
      >
        💬 Vlad PM
      </button>

      {!groupingModalOpen ? (
        <button
          type="button"
          onClick={() => setGroupingModalOpen(true)}
          className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-200 hover:bg-sky-500/30"
        >
          📁 Grupează în Proiect
        </button>
      ) : (
        <div className="flex items-center gap-1">
          <input
            type="text"
            autoFocus
            value={groupProjectTitle}
            onChange={(e) => setGroupProjectTitle(e.target.value)}
            placeholder="Nume proiect..."
            className="w-36 rounded-lg border border-white/[0.1] bg-[#0F1014] px-2 py-1 text-zinc-100"
          />
          <button
            type="button"
            disabled={!groupProjectTitle.trim() || batchBusy}
            onClick={() =>
              runBatchOperation('group_project', {
                projectTitle: groupProjectTitle.trim(),
              })
            }
            className="rounded-lg bg-zinc-100 px-2.5 py-1 font-medium text-zinc-900"
          >
            OK
          </button>
        </div>
      )}

      <button
        type="button"
        disabled={batchBusy}
        onClick={() => runBatchOperation('delete')}
        className="rounded-lg px-2 py-1 text-rose-400 hover:bg-rose-500/15"
      >
        Șterge
      </button>

      <button
        type="button"
        onClick={() => {
          setSelectedIds({});
          setGroupingModalOpen(false);
        }}
        className="px-1.5 text-zinc-500 hover:text-white"
      >
        ✕
      </button>
    </div>
  );
}

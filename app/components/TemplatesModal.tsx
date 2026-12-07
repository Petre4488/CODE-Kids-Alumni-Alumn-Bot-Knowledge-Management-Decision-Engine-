'use client';

import { useEffect, useRef, useState } from 'react';

export interface DocTemplateItem {
  id: string;
  name: string;
  file_type: 'docx' | 'xlsx';
  category: string;
  file_name: string;
  storage_path: string;
  updated_at: string;
}

interface TemplatesModalProps {
  onClose: () => void;
  onTemplatesChanged?: (templates: DocTemplateItem[]) => void;
}

export function TemplatesModal({ onClose, onTemplatesChanged }: TemplatesModalProps) {
  const [templates, setTemplates] = useState<DocTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Fundația Progress');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  async function fetchTemplates() {
    setLoading(true);
    try {
      const res = await fetch('/api/docs/templates');
      const data = await res.json();
      if (res.ok) {
        const list = data.templates || [];
        setTemplates(list);
        onTemplatesChanged?.(list);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUploadNew(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('name', name.trim() || selectedFile.name.replace(/\.(docx|xlsx)$/i, ''));
      fd.append('category', category.trim() || 'General');

      const res = await fetch('/api/docs/templates', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Eroare la încărcare.');
        return;
      }

      setName('');
      setSelectedFile(null);
      await fetchTemplates();
    } finally {
      setUploading(false);
    }
  }

  async function handleReplaceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetId) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('replaceId', replaceTargetId);

      const res = await fetch('/api/docs/templates', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Eroare la înlocuire.');
        return;
      }
      await fetchTemplates();
    } finally {
      setUploading(false);
      setReplaceTargetId(null);
      e.target.value = '';
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/docs/templates?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await fetchTemplates();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-[#14161D] text-xs text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              📄 Template-uri Word (.docx) &amp; Excel (.xlsx)
            </h3>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Păstrează intact antetul, logo-ul și footer-ul Fundația Progress · le poți înlocui oricând
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Ghid rapid tag-uri */}
          <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.06] p-3">
            <button
              type="button"
              onClick={() => setShowGuide((g) => !g)}
              className="flex w-full items-center justify-between font-medium text-sky-200"
            >
              <span>ℹ️ Ce tag-uri pun în fișierele Word / Excel?</span>
              <span>{showGuide ? '▾' : '▸'}</span>
            </button>

            {showGuide && (
              <div className="mt-3 grid gap-3 border-t border-sky-500/15 pt-3 text-[11px] sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="font-semibold text-zinc-100">Word (.docx) — Antet &amp; Footer intacți</div>
                  <p className="text-zinc-400">
                    Lipește direct în corpul documentului (ca text simplu, cu fontul tău):
                  </p>
                  <pre className="rounded-lg bg-black/40 p-2 font-mono text-[10px] text-emerald-300">
{`{titlu}
Data: {data} | {autor}

{introducere}

{#sectiuni}
{subtitlu}
{continut}
{/sectiuni}

{incheiere}`}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <div className="font-semibold text-zinc-100">Excel (.xlsx) — Tabele &amp; Deconturi</div>
                  <p className="text-zinc-400">
                    Pune <code className="text-amber-300">{'{titlu}'}</code>,{' '}
                    <code className="text-amber-300">{'{data}'}</code>,{' '}
                    <code className="text-amber-300">{'{autor}'}</code> unde vrei în antet, iar pe
                    primul rând stilizat al tabelului pune în prima coloană:
                  </p>
                  <pre className="rounded-lg bg-black/40 p-2 font-mono text-[10px] text-amber-300">
{`{#tabel}`}
                  </pre>
                  <p className="text-zinc-400">
                    Rândul se multiplică automat cu bordurile/fontul lui și împinge în jos semnăturile de dedesubt.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Formular Upload Template Nou */}
          <form
            onSubmit={handleUploadNew}
            className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4"
          >
            <div className="font-medium text-zinc-200">Încarcă un template nou</div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nume (ex: Antet Oficial Fundația Progress)"
                className="rounded-lg border border-white/[0.08] bg-[#0E1015] px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Categorie (ex: Rapoarte, Deconturi, Protocoale)"
                className="rounded-lg border border-white/[0.08] bg-[#0E1015] px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="file"
                accept=".docx,.xlsx"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="max-w-xs text-[11px] text-zinc-400 file:mr-2.5 file:rounded-lg file:border-0 file:bg-white/[0.08] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-zinc-200 hover:file:bg-white/[0.15]"
              />
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                {uploading ? 'Se încarcă...' : '+ Încarcă template'}
              </button>
            </div>

            {error && <p className="text-[11px] text-rose-400">⚠️ {error}</p>}
          </form>

          {/* Input ascuns pentru Înlocuire rapidă */}
          <input
            ref={replaceInputRef}
            type="file"
            accept=".docx,.xlsx"
            onChange={handleReplaceFile}
            className="hidden"
          />

          {/* Lista Template-urilor Salvate */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-400">
              Template-uri active ({templates.length})
            </div>

            {loading ? (
              <p className="py-6 text-center text-zinc-500">Se încarcă...</p>
            ) : templates.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/[0.08] py-8 text-center text-zinc-500">
                Niciun template încărcat încă. Urcă fișierul tău `.docx` sau `.xlsx` de mai sus.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0F1117]">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            tpl.file_type === 'docx'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {tpl.file_type}
                        </span>
                        <span className="truncate font-medium text-zinc-100">{tpl.name}</span>
                        <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-zinc-400">
                          {tpl.category}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">
                        {tpl.file_name} · actualizat{' '}
                        {new Date(tpl.updated_at).toLocaleDateString('ro-RO')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => {
                          setReplaceTargetId(tpl.id);
                          replaceInputRef.current?.click();
                        }}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                      >
                        ↻ Înlocuiește
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tpl.id)}
                        className="rounded-lg px-2 py-1 text-[11px] text-rose-400 hover:bg-rose-500/15"
                      >
                        Șterge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
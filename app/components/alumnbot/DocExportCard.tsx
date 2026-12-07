'use client';

// Cardul de export Word / Excel: preview, editare, alegerea template-ului, descărcare.

import type { AiDocExport } from '../../lib/ai-types';
import type { Message } from './types';
import type { DocExports } from '../../hooks/useDocExports';
import { DocxEditor } from './DocxEditor';
import { DocxPreview } from './DocxPreview';
import { XlsxPreview } from './XlsxPreview';

interface DocExportCardProps {
  msg: Message;
  exp: AiDocExport;
  docs: DocExports;
}

export function DocExportCard({ msg, exp, docs }: DocExportCardProps) {
  const {
    setTemplatesModalOpen,
    docTemplates,
    selectedExportTpl,
    setSelectedExportTpl,
    generatingDocMsgId,
    previewDocMsgId,
    setPreviewDocMsgId,
    editingDocMsgId,
    setEditingDocMsgId,
    handleDownloadDoc,
  } = docs;

  const isWord = exp.fileType === 'docx';
  const matching = docTemplates.filter(
    (t) => t.file_type === exp.fileType
  );
  const chosenId =
    selectedExportTpl[msg.id] ??
    exp.suggestedTemplateId ??
    matching[0]?.id ??
    '';
  const isPreviewOpen = previewDocMsgId === msg.id;
  const isEditingDoc = editingDocMsgId === msg.id;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-sky-500/30 bg-zinc-950 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-sky-500/10 px-3.5 py-2">
        <span className="font-semibold text-sky-300">
          {isWord
            ? '📄 Document Word (.docx)'
            : '📊 Fișier Excel (.xlsx)'}{' '}
          · {exp.fileName}.{exp.fileType}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-zinc-400">
            {isWord
              ? `${exp.docxData?.blocks?.length || exp.docxData?.sectiuni?.length || 0} blocuri`
              : `${exp.xlsxData?.rows?.length || 0} rânduri`}
          </span>
          <button
            type="button"
            onClick={() => {
              if (isPreviewOpen && !isEditingDoc) {
                setPreviewDocMsgId(null);
              } else {
                setPreviewDocMsgId(msg.id);
                setEditingDocMsgId(null);
              }
            }}
            className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
              isPreviewOpen && !isEditingDoc
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white'
            }`}
          >
            {isPreviewOpen && !isEditingDoc ? 'Ascunde' : '👁️ Preview'}
          </button>
          {isWord && exp.docxData && (
            <button
              type="button"
              onClick={() => {
                if (isEditingDoc) {
                  setEditingDocMsgId(null);
                } else {
                  setPreviewDocMsgId(msg.id);
                  setEditingDocMsgId(msg.id);
                }
              }}
              className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                isEditingDoc
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white'
              }`}
            >
              {isEditingDoc ? '✓ Gata' : '✏️ Editează'}
            </button>
          )}
        </div>
      </div>

      {/* ZONA PREVIEW / EDITARE */}
      {isPreviewOpen && (
        <div className="max-h-[420px] overflow-y-auto border-b border-zinc-800 bg-[#0D0F14] p-4">
          {isWord && exp.docxData ? (
            isEditingDoc ? (
              <DocxEditor
                msgId={msg.id}
                exp={exp}
                docs={docs}
              />
            ) : (
              /* PREVIEW STIL PAGINĂ WORD */
              <DocxPreview
                exp={exp}
                matching={matching}
                chosenId={chosenId}
              />
            )
          ) : exp.xlsxData ? (
            /* PREVIEW TABEL EXCEL */
            <XlsxPreview exp={exp} />
          ) : null}
        </div>
      )}

      <div className="space-y-2.5 px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400">
            Template folosit:
          </span>
          <div className="flex items-center gap-1.5">
            <select
              value={chosenId}
              onChange={(e) =>
                setSelectedExportTpl((prev) => ({
                  ...prev,
                  [msg.id]: e.target.value,
                }))
              }
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-200"
            >
              {!isWord && (
                <option value="">Template standard (fără fișier)</option>
              )}
              {matching.length === 0 && isWord && (
                <option value="">Niciun template .docx încărcat</option>
              )}
              {matching.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.category})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setTemplatesModalOpen(true)}
              className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
            >
              ⚙️
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5">
          <span className="truncate text-[11px] text-zinc-500">
            {isWord ? exp.docxData?.titlu : exp.xlsxData?.titlu}
          </span>

          {isWord && matching.length === 0 ? (
            <button
              type="button"
              onClick={() => setTemplatesModalOpen(true)}
              className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white hover:bg-sky-500"
            >
              + Încarcă template Word
            </button>
          ) : (
            <button
              type="button"
              disabled={generatingDocMsgId === msg.id}
              onClick={() => handleDownloadDoc(msg.id, exp)}
              className="rounded-lg bg-sky-600 px-3.5 py-1.5 font-medium text-white hover:bg-sky-500 disabled:opacity-40"
            >
              {generatingDocMsgId === msg.id
                ? 'Generez...'
                : isWord
                  ? '📥 Descarcă Word (.docx)'
                  : '📥 Descarcă Excel (.xlsx)'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

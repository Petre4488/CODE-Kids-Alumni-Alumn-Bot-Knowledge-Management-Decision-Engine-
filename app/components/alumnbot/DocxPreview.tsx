'use client';

// Preview-ul în stil pagină Word al unui export .docx.

import type { AiDocExport } from '../../lib/ai-types';
import type { DocTemplateItem } from '../TemplatesModal';

interface DocxPreviewProps {
  exp: AiDocExport;
  matching: DocTemplateItem[];
  chosenId: string;
}

export function DocxPreview({ exp, matching, chosenId }: DocxPreviewProps) {
  if (!exp.docxData) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-3 rounded-lg bg-white p-6 text-zinc-900 shadow-inner">
      <div className="border-b border-zinc-200 pb-2 text-center text-[10px] font-medium uppercase tracking-wider text-zinc-400">
        Antet Template:{' '}
        {matching.find((m) => m.id === chosenId)?.name ||
          'Fundația Progress'}
      </div>

      <h4 className="text-base font-bold text-zinc-900">
        {exp.docxData.titlu}
      </h4>
      <p className="border-y border-sky-200 py-1 text-center text-[11px] italic text-sky-700">
        Data: {exp.docxData.data} | Responsabil:{' '}
        {exp.docxData.autor}
      </p>

      {exp.docxData.introducere && (
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
          {exp.docxData.introducere}
        </p>
      )}

      <div className="space-y-3 pt-1">
        {exp.docxData.blocks && exp.docxData.blocks.length > 0
          ? exp.docxData.blocks.map((blk, idx) => {
              if (blk.type === 'heading') {
                return (
                  <div
                    key={idx}
                    className={
                      blk.level === 2
                        ? 'pt-1 text-xs font-bold text-teal-700'
                        : 'border-b border-zinc-200 pb-1 pt-2 text-sm font-bold text-[#1B365D]'
                    }
                  >
                    {blk.text}
                  </div>
                );
              }
              if (blk.type === 'paragraph') {
                return (
                  <p
                    key={idx}
                    className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700"
                  >
                    {blk.text?.replace(/\*\*/g, '')}
                  </p>
                );
              }
              if (blk.type === 'bullets' && blk.items) {
                return (
                  <ul key={idx} className="space-y-1 pl-4 text-xs text-zinc-700">
                    {blk.items.map((it, i) => (
                      <li key={i} className="list-disc leading-relaxed">
                        {it.replace(/\*\*/g, '')}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (blk.type === 'callout') {
                const toneCls =
                  blk.tone === 'warning'
                    ? 'border-amber-500 bg-amber-50 text-amber-950'
                    : blk.tone === 'success'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                      : 'border-[#1B365D] bg-slate-100 text-slate-900';
                return (
                  <div
                    key={idx}
                    className={`rounded-r-md border-l-4 p-3 text-xs ${toneCls}`}
                  >
                    {blk.title && (
                      <div className="mb-1 text-[11px] font-bold uppercase">
                        {blk.title}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap leading-relaxed">
                      {blk.text?.replace(/\*\*/g, '')}
                    </div>
                  </div>
                );
              }
              if (blk.type === 'table' && blk.rows) {
                return (
                  <div key={idx} className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[11px]">
                      {blk.headers && blk.headers.length > 0 && (
                        <thead>
                          <tr className="bg-[#1B365D] text-white">
                            {blk.headers.map((h, i) => (
                              <th key={i} className="px-2.5 py-1.5 font-semibold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {blk.rows.map((r, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx % 2 === 1
                                ? 'border-b border-zinc-200 bg-slate-50'
                                : 'border-b border-zinc-200 bg-white'
                            }
                          >
                            {r.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-2.5 py-1.5 ${
                                  cIdx === 0 ? 'font-semibold text-zinc-900' : 'text-zinc-700'
                                }`}
                              >
                                {String(cell ?? '').replace(/\*\*/g, '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              return null;
            })
          : (exp.docxData.sectiuni || []).map((sec, idx) => (
              <div key={idx} className="space-y-1">
                {sec.subtitlu && (
                  <div className="border-b border-zinc-200 pb-1 text-xs font-bold text-[#1B365D]">
                    {sec.subtitlu}
                  </div>
                )}
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                  {sec.continut}
                </div>
              </div>
            ))}
      </div>

      {exp.docxData.incheiere && (
        <p className="whitespace-pre-wrap border-t border-zinc-200 pt-2 text-xs leading-relaxed text-zinc-700">
          {exp.docxData.incheiere}
        </p>
      )}
    </div>
  );
}

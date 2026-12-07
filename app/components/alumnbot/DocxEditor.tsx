'use client';

// Editorul inline al unui export Word (titlu, blocuri, secțiuni).

import type { AiDocExport } from '../../lib/ai-types';
import type { DocExports } from '../../hooks/useDocExports';

interface DocxEditorProps {
  msgId: string;
  exp: AiDocExport;
  docs: DocExports;
}

export function DocxEditor({ msgId, exp, docs }: DocxEditorProps) {
  const {
    patchDocExport,
  } = docs;

  if (!exp.docxData) return null;

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">
            Nume fișier
          </label>
          <input
            type="text"
            value={exp.fileName}
            onChange={(e) =>
              patchDocExport(msgId, exp, (p) => ({
                ...p,
                fileName: e.target.value,
              }))
            }
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">
            Titlu document
          </label>
          <input
            type="text"
            value={exp.docxData.titlu}
            onChange={(e) =>
              patchDocExport(msgId, exp, (p) => ({
                ...p,
                docxData: p.docxData
                  ? { ...p.docxData, titlu: e.target.value }
                  : undefined,
              }))
            }
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-100"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[10px] text-zinc-500">
          Introducere
        </label>
        <textarea
          rows={3}
          value={exp.docxData.introducere || ''}
          onChange={(e) =>
            patchDocExport(msgId, exp, (p) => ({
              ...p,
              docxData: p.docxData
                ? { ...p.docxData, introducere: e.target.value }
                : undefined,
            }))
          }
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-100"
        />
      </div>

      {exp.docxData.blocks && exp.docxData.blocks.length > 0
        ? exp.docxData.blocks.map((blk, bIdx) => (
            <div
              key={bIdx}
              className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5"
            >
              <div className="text-[10px] font-semibold uppercase text-zinc-500">
                {blk.type}
              </div>

              {(blk.type === 'heading' ||
                blk.type === 'paragraph' ||
                blk.type === 'callout') && (
                <>
                  {blk.type === 'callout' && (
                    <input
                      type="text"
                      value={blk.title || ''}
                      placeholder="Titlu casetă..."
                      onChange={(e) =>
                        patchDocExport(msgId, exp, (p) => ({
                          ...p,
                          docxData: p.docxData
                            ? {
                                ...p.docxData,
                                blocks: (
                                  p.docxData.blocks || []
                                ).map((item, i) =>
                                  i === bIdx
                                    ? {
                                        ...item,
                                        title: e.target.value,
                                      }
                                    : item
                                ),
                              }
                            : undefined,
                        }))
                      }
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-medium text-zinc-100"
                    />
                  )}
                  <textarea
                    rows={blk.type === 'heading' ? 1 : 3}
                    value={blk.text || ''}
                    onChange={(e) =>
                      patchDocExport(msgId, exp, (p) => ({
                        ...p,
                        docxData: p.docxData
                          ? {
                              ...p.docxData,
                              blocks: (
                                p.docxData.blocks || []
                              ).map((item, i) =>
                                i === bIdx
                                  ? {
                                      ...item,
                                      text: e.target.value,
                                    }
                                  : item
                              ),
                            }
                          : undefined,
                      }))
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
                  />
                </>
              )}

              {blk.type === 'bullets' && (
                <textarea
                  rows={4}
                  value={(blk.items || []).join('\n')}
                  onChange={(e) =>
                    patchDocExport(msgId, exp, (p) => ({
                      ...p,
                      docxData: p.docxData
                        ? {
                            ...p.docxData,
                            blocks: (
                              p.docxData.blocks || []
                            ).map((item, i) =>
                              i === bIdx
                                ? {
                                    ...item,
                                    items:
                                      e.target.value.split('\n'),
                                  }
                                : item
                            ),
                          }
                        : undefined,
                    }))
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
                />
              )}

              {blk.type === 'table' && blk.rows && (
                <div className="space-y-1 overflow-x-auto">
                  {blk.rows.map((row, rIdx) => (
                    <div key={rIdx} className="flex gap-1">
                      {row.map((cell, cIdx) => (
                        <input
                          key={cIdx}
                          type="text"
                          value={String(cell ?? '')}
                          onChange={(e) =>
                            patchDocExport(msgId, exp, (p) => ({
                              ...p,
                              docxData: p.docxData
                                ? {
                                    ...p.docxData,
                                    blocks: (
                                      p.docxData.blocks || []
                                    ).map((item, i) =>
                                      i === bIdx
                                        ? {
                                            ...item,
                                            rows: (
                                              item.rows || []
                                            ).map((r, ri) =>
                                              ri === rIdx
                                                ? r.map(
                                                    (c, ci) =>
                                                      ci === cIdx
                                                        ? e.target
                                                            .value
                                                        : c
                                                  )
                                                : r
                                            ),
                                          }
                                        : item
                                    ),
                                  }
                                : undefined,
                            }))
                          }
                          className="min-w-[100px] flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                        />
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        : (exp.docxData.sectiuni || []).map((sec, sIdx) => (
            <div
              key={sIdx}
              className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5"
            >
              <input
                type="text"
                value={sec.subtitlu}
                onChange={(e) =>
                  patchDocExport(msgId, exp, (p) => ({
                    ...p,
                    docxData: p.docxData
                      ? {
                          ...p.docxData,
                          sectiuni: (
                            p.docxData.sectiuni || []
                          ).map((item, i) =>
                            i === sIdx
                              ? {
                                  ...item,
                                  subtitlu: e.target.value,
                                }
                              : item
                          ),
                        }
                      : undefined,
                  }))
                }
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-medium text-zinc-100"
              />
              <textarea
                rows={4}
                value={sec.continut}
                onChange={(e) =>
                  patchDocExport(msgId, exp, (p) => ({
                    ...p,
                    docxData: p.docxData
                      ? {
                          ...p.docxData,
                          sectiuni: (
                            p.docxData.sectiuni || []
                          ).map((item, i) =>
                            i === sIdx
                              ? {
                                  ...item,
                                  continut: e.target.value,
                                }
                              : item
                          ),
                        }
                      : undefined,
                  }))
                }
                className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
              />
            </div>
          ))}

      <div>
        <label className="mb-1 block text-[10px] text-zinc-500">
          Încheiere
        </label>
        <textarea
          rows={2}
          value={exp.docxData.incheiere || ''}
          onChange={(e) =>
            patchDocExport(msgId, exp, (p) => ({
              ...p,
              docxData: p.docxData
                ? { ...p.docxData, incheiere: e.target.value }
                : undefined,
            }))
          }
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-100"
        />
      </div>
    </div>
  );
}

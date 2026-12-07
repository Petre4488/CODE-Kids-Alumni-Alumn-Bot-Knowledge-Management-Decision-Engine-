'use client';

// Preview-ul tabelar al unui export .xlsx.

import type { AiDocExport } from '../../lib/ai-types';

interface XlsxPreviewProps {
  exp: AiDocExport;
}

export function XlsxPreview({ exp }: XlsxPreviewProps) {
  if (!exp.xlsxData) return null;

  return (
    <div className="space-y-2">
      <div className="font-semibold text-zinc-200">
        {exp.xlsxData.titlu} ({exp.xlsxData.data})
      </div>
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full text-left text-[11px]">
          {exp.xlsxData.headers.length > 0 && (
            <thead className="bg-zinc-900 text-zinc-300">
              <tr>
                {exp.xlsxData.headers.map((h, i) => (
                  <th
                    key={i}
                    className="border-b border-r border-zinc-800 px-2.5 py-1.5 font-medium last:border-r-0"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
            {exp.xlsxData.rows.map((r, rIdx) => (
              <tr key={rIdx} className="hover:bg-white/[0.02]">
                {r.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="border-r border-zinc-800/60 px-2.5 py-1.5 last:border-r-0"
                  >
                    {String(cell ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Zonă: client-only (modul gantt-export) — descărcare SVG și fereastra de print pentru PDF.

import { esc } from './text';
import type { ExportPalette } from './svg';

export function downloadSvgFile(svgMarkup: string, todayIso: string) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Timeline_CODEKids_${todayIso}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function openPrintWindow(svgMarkup: string, title: string, palette: ExportPalette) {
  // PDF vectorial prin fereastră de print dedicată (Save as PDF curat, fără bug-uri oklch)
  const printWin = window.open('', '_blank', 'width=1280,height=820');
  if (!printWin) {
    alert('Permite pop-up-urile în browser ca să se deschidă fereastra de export PDF.');
    return;
  }

  printWin.document.open();
  printWin.document.write(`<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)} — Timeline PDF</title>
  <style>
    @page { size: A3 landscape; margin: 8mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${palette.bg};
      color: ${palette.text};
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 18px;
      background: #111318;
      color: #f4f4f5;
      border-bottom: 1px solid #27272a;
      font-size: 13px;
    }
    .toolbar button {
      background: #10b981;
      color: #052e16;
      border: 0;
      border-radius: 8px;
      padding: 7px 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .sheet {
      padding: 16px;
      overflow-x: auto;
    }
    .sheet svg {
      display: block;
      width: 100%;
      height: auto;
      max-width: 100%;
    }
    @media print {
      .toolbar { display: none !important; }
      .sheet { padding: 0; overflow: visible; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>📄 <strong>${esc(title)}</strong> — Alege „Save as PDF” &amp; Landscape în dialogul de print</span>
    <button onclick="window.print()">🖨️ Salvează PDF</button>
  </div>
  <div class="sheet">${svgMarkup}</div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => window.print(), 250);
    });
  </script>
</body>
</html>`);
  printWin.document.close();
}

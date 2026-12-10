// Zonă: client-only (modul gantt-export) — SVG-uri → fișier PDF vectorial descărcat direct.

import { MAX_UPSCALE, PAGE_MARGIN, PAPER_PT } from './dimensions';
import type { GanttPageMode } from './types';

export interface PdfPage {
  markup: string;
  width: number;
  height: number;
}

// Acrobat nu deschide pagini mai mari de 14400 pt (200 inch)
const MAX_PAGE_PT = 14400;

const FONT_FILES = [
  { url: '/fonts/Inter-Regular.ttf', style: 'normal' },
  { url: '/fonts/Inter-Bold.ttf', style: 'bold' },
] as const;

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function loadFonts() {
  return Promise.all(
    FONT_FILES.map(async (font) => {
      const res = await fetch(font.url);
      if (!res.ok) throw new Error(`Nu am putut încărca fontul PDF (${font.url}).`);
      return { ...font, base64: toBase64(await res.arrayBuffer()) };
    })
  );
}

export async function savePdf({
  pages,
  mode,
  background,
  fileName,
}: {
  pages: PdfPage[];
  mode: GanttPageMode;
  background: string;
  fileName: string;
}): Promise<void> {
  // Bibliotecile se încarcă doar la export, nu la deschiderea aplicației
  const [{ jsPDF }, { svg2pdf }, fonts] = await Promise.all([
    import('jspdf'),
    import('svg2pdf.js'),
    loadFonts(),
  ]);

  let doc: InstanceType<typeof jsPDF> | null = null;

  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-100000px;top:0;pointer-events:none;';
  document.body.appendChild(host);

  try {
    for (const page of pages) {
      // `single`: pagina are mărimea desenului; altfel hârtie fixă, scalată la lățime
      const [paperW, paperH] =
        mode === 'single'
          ? (() => {
              const shrink = Math.min(1, MAX_PAGE_PT / Math.max(page.width, page.height));
              return [page.width * shrink, page.height * shrink];
            })()
          : PAPER_PT[mode];
      const margin = mode === 'single' ? 0 : PAGE_MARGIN;
      const scale =
        mode === 'single'
          ? paperW / page.width
          : Math.min(MAX_UPSCALE, (paperW - 2 * margin) / page.width);

      if (!doc) {
        doc = new jsPDF({
          unit: 'pt',
          format: [paperW, paperH],
          orientation: paperW >= paperH ? 'landscape' : 'portrait',
          compress: true,
        });
        for (const font of fonts) {
          const file = font.url.split('/').pop()!;
          doc.addFileToVFS(file, font.base64);
          doc.addFont(file, 'Inter', font.style);
        }
      } else {
        doc.addPage([paperW, paperH], paperW >= paperH ? 'landscape' : 'portrait');
      }

      doc.setFillColor(background);
      doc.rect(0, 0, paperW, paperH, 'F');

      host.innerHTML = page.markup;
      const svg = host.querySelector('svg');
      if (!svg) throw new Error('Desenul pentru PDF nu a putut fi construit.');
      await svg2pdf(svg, doc, {
        x: margin,
        y: margin,
        width: page.width * scale,
        height: page.height * scale,
      });
    }
    doc?.save(fileName);
  } finally {
    host.remove();
  }
}

// Zonă: client-only (modul gantt-export) — escape și trunchiere pentru text în SVG/HTML.

export function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

/**
 * Rupe textul pe linii de maxim `maxChars` caractere, la spații. Peste `maxLines` linii
 * ultima se închide cu „…”; un cuvânt mai lung decât linia se taie în bucăți.
 */
export function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  const flush = () => {
    if (line) lines.push(line);
    line = '';
  };

  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > maxChars) {
      flush();
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
    else {
      flush();
      line = word;
    }
  }
  flush();

  if (lines.length <= maxLines) return lines.length > 0 ? lines : [''];
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  return kept;
}

/**
 * Pregătește SVG-ul pentru PDF: fontul încorporat n-are ✦ ◎ ⚡ └ și există doar în greutățile
 * 400 și 700 (svg2pdf nu potrivește 500/600, ar cădea pe un font fără diacritice).
 */
export function pdfSafeSvg(svgMarkup: string): string {
  return svgMarkup
    .replace(/[✦◎⚡]\s?/g, '')
    .replace(/└/g, '–')
    .replace(/font-weight="(\d+)"/g, (_, weight) => `font-weight="${Number(weight) >= 600 ? 700 : 400}"`);
}

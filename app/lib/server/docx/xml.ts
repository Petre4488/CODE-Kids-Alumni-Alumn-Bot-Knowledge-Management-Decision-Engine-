// Zonă: server-only — primitive WordprocessingML (run-uri, culori, dimensiuni).

export const COLORS = {
  primary: '1B365D', // Bleumarin corporate / ONG
  accent: '0D9488', // Teal CODE Kids
  text: '1F2937',
  muted: '64748B',
  border: 'CBD5E1',
  zebra: 'F8FAFC',
  infoBg: 'F1F5F9',
  infoBorder: '1B365D',
  warnBg: 'FFFBEB',
  warnBorder: 'D97706',
  okBg: 'ECFDF5',
  okBorder: '059669',
};

const FONT = 'Calibri';
export const CONTENT_WIDTH_DXA = 9200; // ~16.2 cm, sigur pentru margini standard A4

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildRun(
  text: string,
  opts: { bold?: boolean; italic?: boolean; size?: number; color?: string } = {}
): string {
  const sz = opts.size ?? 21; // 10.5pt
  const color = opts.color ?? COLORS.text;
  return `<w:r>
    <w:rPr>
      <w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/>
      ${opts.bold ? '<w:b/>' : ''}
      ${opts.italic ? '<w:i/>' : ''}
      <w:color w:val="${color}"/>
      <w:sz w:val="${sz}"/>
      <w:szCs w:val="${sz}"/>
    </w:rPr>
    <w:t xml:space="preserve">${esc(text)}</w:t>
  </w:r>`;
}

/** Transformă **text bold** în run-uri Word reale */
export function buildRichRuns(
  text: string,
  opts: { size?: number; color?: string; italic?: boolean; forceBold?: boolean } = {}
): string {
  if (!text) return '';
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return buildRun(part.slice(2, -2), { ...opts, bold: true });
      }
      return buildRun(part, { ...opts, bold: Boolean(opts.forceBold) });
    })
    .join('');
}

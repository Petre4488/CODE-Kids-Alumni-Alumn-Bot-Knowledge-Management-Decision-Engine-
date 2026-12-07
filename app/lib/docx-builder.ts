import PizZip from 'pizzip';

export type RichDocBlock =
  | { type: 'heading'; level?: 1 | 2; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'callout'; tone?: 'info' | 'warning' | 'success'; title?: string; text: string }
  | { type: 'table'; headers: string[]; rows: (string | number)[][] }
  | {
      type: 'signature';
      leftRole: string;
      leftName: string;
      rightRole?: string;
      rightName?: string;
    };

export interface RichDocxInput {
  titlu: string;
  subtitlu?: string;
  data: string;
  autor: string;
  departament: string;
  introducere?: string;
  blocks?: RichDocBlock[];
  sectiuni?: { subtitlu: string; continut: string }[];
  incheiere?: string;
}

const COLORS = {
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
const CONTENT_WIDTH_DXA = 9200; // ~16.2 cm, sigur pentru margini standard A4

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildRun(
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
function buildRichRuns(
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

function buildHeading(text: string, level: 1 | 2 = 1): string {
  if (level === 1) {
    return `<w:p>
      <w:pPr>
        <w:keepNext/>
        <w:pBdr>
          <w:bottom w:val="single" w:sz="6" w:space="4" w:color="E2E8F0"/>
        </w:pBdr>
        <w:spacing w:before="280" w:after="120"/>
      </w:pPr>
      ${buildRun(text, { bold: true, size: 26, color: COLORS.primary })}
    </w:p>`;
  }

  return `<w:p>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="200" w:after="80"/>
    </w:pPr>
    ${buildRun(text, { bold: true, size: 22, color: COLORS.accent })}
  </w:p>`;
}

function buildParagraph(text: string, opts: { after?: number; italic?: boolean; color?: string } = {}): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines
    .map(
      (line) => `<w:p>
        <w:pPr>
          <w:spacing w:before="0" w:after="${opts.after ?? 110}" w:line="276" w:lineRule="auto"/>
          <w:jc w:val="left"/>
        </w:pPr>
        ${buildRichRuns(line.trim(), { size: 21, color: opts.color ?? COLORS.text, italic: opts.italic })}
      </w:p>`
    )
    .join('');
}

function buildBullets(items: string[]): string {
  return items
    .map((raw) => raw.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .map((item) => {
      // Dacă un item începe cu "Etichetă: descriere", îl facem automat bold pe etichetă
      const formatted =
        !item.includes('**') && /^([^:]{2,55}):\s+(.+)$/.test(item)
          ? item.replace(/^([^:]{2,55}):\s+/, '**$1:** ')
          : item;

      return `<w:p>
        <w:pPr>
          <w:spacing w:before="0" w:after="80" w:line="264" w:lineRule="auto"/>
          <w:ind w:left="420" w:hanging="220"/>
        </w:pPr>
        ${buildRun('▸  ', { bold: true, size: 20, color: COLORS.accent })}
        ${buildRichRuns(formatted, { size: 21, color: COLORS.text })}
      </w:p>`;
    })
    .join('');
}

function buildCallout(
  text: string,
  tone: 'info' | 'warning' | 'success' = 'info',
  title?: string
): string {
  const palette =
    tone === 'warning'
      ? { bg: COLORS.warnBg, border: COLORS.warnBorder, titleColor: '92400E' }
      : tone === 'success'
        ? { bg: COLORS.okBg, border: COLORS.okBorder, titleColor: '065F46' }
        : { bg: COLORS.infoBg, border: COLORS.infoBorder, titleColor: COLORS.primary };

  const bodyLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const paragraphsXml = [
    title
      ? `<w:p>
          <w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr>
          ${buildRun(title.toUpperCase(), { bold: true, size: 19, color: palette.titleColor })}
        </w:p>`
      : '',
    ...bodyLines.map(
      (line, i) => `<w:p>
        <w:pPr><w:spacing w:before="0" w:after="${i === bodyLines.length - 1 ? 0 : 60}" w:line="264" w:lineRule="auto"/></w:pPr>
        ${buildRichRuns(line, { size: 20, color: COLORS.text })}
      </w:p>`
    ),
  ].join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${CONTENT_WIDTH_DXA}" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:left w:val="single" w:sz="24" w:space="0" w:color="${palette.border}"/>
        <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
      </w:tblBorders>
      <w:tblLayout w:type="fixed"/>
    </w:tblPr>
    <w:tblGrid><w:gridCol w:w="${CONTENT_WIDTH_DXA}"/></w:tblGrid>
    <w:tr>
      <w:trPr><w:cantSplit/></w:trPr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${CONTENT_WIDTH_DXA}" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="${palette.bg}"/>
          <w:tcMar>
            <w:top w:w="140" w:type="dxa"/>
            <w:left w:w="220" w:type="dxa"/>
            <w:bottom w:w="140" w:type="dxa"/>
            <w:right w:w="180" w:type="dxa"/>
          </w:tcMar>
        </w:tcPr>
        ${paragraphsXml}
      </w:tc>
    </w:tr>
  </w:tbl>
  <w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>`;
}

function buildTable(headers: string[], rows: (string | number)[][]): string {
  const colCount = Math.max(headers.length, rows[0]?.length || 1);
  const colW = Math.floor(CONTENT_WIDTH_DXA / colCount);
  const gridCols = Array.from({ length: colCount }, () => `<w:gridCol w:w="${colW}"/>`).join('');

  const headerRow =
    headers.length > 0
      ? `<w:tr>
          <w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>
          ${headers
            .map(
              (h) => `<w:tc>
                <w:tcPr>
                  <w:tcW w:w="${colW}" w:type="dxa"/>
                  <w:shd w:val="clear" w:color="auto" w:fill="${COLORS.primary}"/>
                  <w:tcMar>
                    <w:top w:w="110" w:type="dxa"/>
                    <w:left w:w="130" w:type="dxa"/>
                    <w:bottom w:w="110" w:type="dxa"/>
                    <w:right w:w="130" w:type="dxa"/>
                  </w:tcMar>
                  <w:vAlign w:val="center"/>
                </w:tcPr>
                <w:p>
                  <w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>
                  ${buildRun(String(h), { bold: true, size: 19, color: 'FFFFFF' })}
                </w:p>
              </w:tc>`
            )
            .join('')}
        </w:tr>`
      : '';

  const dataRows = rows
    .map((r, rIdx) => {
      const fill = rIdx % 2 === 1 ? COLORS.zebra : 'FFFFFF';
      const cells = Array.from({ length: colCount }, (_, cIdx) => {
        const val = r[cIdx] ?? '';
        return `<w:tc>
          <w:tcPr>
            <w:tcW w:w="${colW}" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>
            <w:tcMar>
              <w:top w:w="95" w:type="dxa"/>
              <w:left w:w="130" w:type="dxa"/>
              <w:bottom w:w="95" w:type="dxa"/>
              <w:right w:w="130" w:type="dxa"/>
            </w:tcMar>
            <w:vAlign w:val="center"/>
          </w:tcPr>
          <w:p>
            <w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>
            ${buildRichRuns(String(val), { size: 19, color: COLORS.text, forceBold: cIdx === 0 })}
          </w:p>
        </w:tc>`;
      }).join('');

      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
    })
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${CONTENT_WIDTH_DXA}" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="${COLORS.primary}"/>
        <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:bottom w:val="single" w:sz="8" w:space="0" w:color="${COLORS.primary}"/>
        <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="${COLORS.border}"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
      <w:tblLayout w:type="fixed"/>
    </w:tblPr>
    <w:tblGrid>${gridCols}</w:tblGrid>
    ${headerRow}
    ${dataRows}
  </w:tbl>
  <w:p><w:pPr><w:spacing w:before="0" w:after="140"/></w:pPr></w:p>`;
}

function buildSignatureBlock(
  leftRole: string,
  leftName: string,
  rightRole?: string,
  rightName?: string
): string {
  const half = Math.floor(CONTENT_WIDTH_DXA / 2);
  return `<w:p><w:pPr><w:spacing w:before="240" w:after="60"/></w:pPr></w:p>
  <w:tbl>
    <w:tblPr>
      <w:tblW w:w="${CONTENT_WIDTH_DXA}" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="E2E8F0"/>
        <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>
      </w:tblBorders>
      <w:tblLayout w:type="fixed"/>
    </w:tblPr>
    <w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${half}"/></w:tblGrid>
    <w:tr>
      <w:trPr><w:cantSplit/></w:trPr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${half}" w:type="dxa"/>
          <w:tcMar><w:top w:w="140" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>
        </w:tcPr>
        <w:p><w:pPr><w:spacing w:before="0" w:after="40"/></w:pPr>${buildRun(leftRole, { size: 18, color: COLORS.muted })}</w:p>
        <w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>${buildRun(leftName, { bold: true, size: 21, color: COLORS.primary })}</w:p>
      </w:tc>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${half}" w:type="dxa"/>
          <w:tcMar><w:top w:w="140" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar>
        </w:tcPr>
        <w:p><w:pPr><w:spacing w:before="0" w:after="40"/><w:jc w:val="right"/></w:pPr>${buildRun(rightRole || '', { size: 18, color: COLORS.muted })}</w:p>
        <w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="right"/></w:pPr>${buildRun(rightName || '', { bold: true, size: 21, color: COLORS.primary })}</w:p>
      </w:tc>
    </w:tr>
  </w:tbl>`;
}

/** Convertește automat vechiul format `sectiuni[]` în blocuri bogate */
function convertLegacySectionsToBlocks(
  sectiuni: { subtitlu: string; continut: string }[]
): RichDocBlock[] {
  const blocks: RichDocBlock[] = [];

  for (const sec of sectiuni) {
    if (sec.subtitlu?.trim()) {
      blocks.push({ type: 'heading', level: 1, text: sec.subtitlu.trim() });
    }
    const lines = String(sec.continut || '').split(/\r?\n/);
    let bulletBuffer: string[] = [];

    const flushBullets = () => {
      if (bulletBuffer.length > 0) {
        blocks.push({ type: 'bullets', items: bulletBuffer });
        bulletBuffer = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushBullets();
        continue;
      }
      if (/^[-•*]\s+/.test(line)) {
        bulletBuffer.push(line.replace(/^[-•*]\s+/, ''));
      } else {
        flushBullets();
        blocks.push({ type: 'paragraph', text: line });
      }
    }
    flushBullets();
  }

  return blocks;
}

/**
 * Construiește un .docx stilizat executiv, păstrând 100% antetul, footer-ul,
 * marginile și logo-urile din template-ul încărcat în Supabase Storage.
 */
export function buildStyledDocxFromTemplate(
  templateBytes: Uint8Array,
  data: RichDocxInput
): Uint8Array {
  const zip = new PizZip(templateBytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Fișierul .docx template este invalid (lipsește word/document.xml).');
  }

  const docXml = docFile.asText();
  const bodyMatch = docXml.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/);
  if (!bodyMatch) {
    throw new Error('Structura word/document.xml nu a putut fi citită.');
  }

  const bodyInner = bodyMatch[1];
  // Păstrăm <w:sectPr> final care deține legăturile la Header, Footer, margini și dimensiune A4
  const sectPrMatch = bodyInner.match(/(<w:sectPr\b[\s\S]*?<\/w:sectPr>)\s*$/);
  const preservedSectPr = sectPrMatch ? sectPrMatch[1] : '';

  const chunks: string[] = [];

  // 1. Titlu & Subtitlu
  chunks.push(`<w:p>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="80" w:after="${data.subtitlu ? 60 : 120}"/>
    </w:pPr>
    ${buildRun(data.titlu || 'Document CODE Kids Alumni', {
      bold: true,
      size: 36,
      color: COLORS.primary,
    })}
  </w:p>`);

  if (data.subtitlu) {
    chunks.push(`<w:p>
      <w:pPr>
        <w:keepNext/>
        <w:spacing w:before="0" w:after="120"/>
      </w:pPr>
      ${buildRun(data.subtitlu, { size: 22, color: COLORS.muted, italic: true })}
    </w:p>`);
  }

  // 2. Bară metadate cu linie accent dedesubt
  const metaParts = [
    data.data ? `Data: ${data.data}` : null,
    data.autor ? `Responsabil: ${data.autor}` : null,
    data.departament ? `Departament: ${data.departament}` : null,
  ].filter(Boolean);

  if (metaParts.length > 0) {
    chunks.push(`<w:p>
      <w:pPr>
        <w:pBdr>
          <w:bottom w:val="single" w:sz="12" w:space="6" w:color="${COLORS.accent}"/>
        </w:pBdr>
        <w:spacing w:before="0" w:after="240"/>
      </w:pPr>
      ${buildRun(metaParts.join('   |   '), { size: 19, color: COLORS.muted })}
    </w:p>`);
  }

  // 3. Introducere ca Executive Summary box
  if (data.introducere?.trim()) {
    chunks.push(buildCallout(data.introducere.trim(), 'info', 'Context & Obiectiv'));
  }

  // 4. Blocuri bogate (sau fallback automat din `sectiuni[]`)
  const blocks: RichDocBlock[] =
    Array.isArray(data.blocks) && data.blocks.length > 0
      ? data.blocks
      : Array.isArray(data.sectiuni)
        ? convertLegacySectionsToBlocks(data.sectiuni)
        : [];

  let hasSignature = false;

  for (const blk of blocks) {
    if (blk.type === 'heading' && blk.text) {
      chunks.push(buildHeading(blk.text, blk.level === 2 ? 2 : 1));
    } else if (blk.type === 'paragraph' && blk.text) {
      chunks.push(buildParagraph(blk.text));
    } else if (blk.type === 'bullets' && Array.isArray(blk.items) && blk.items.length > 0) {
      chunks.push(buildBullets(blk.items));
    } else if (blk.type === 'callout' && blk.text) {
      chunks.push(buildCallout(blk.text, blk.tone || 'info', blk.title));
    } else if (blk.type === 'table' && Array.isArray(blk.rows) && blk.rows.length > 0) {
      chunks.push(buildTable(Array.isArray(blk.headers) ? blk.headers : [], blk.rows));
    } else if (blk.type === 'signature') {
      hasSignature = true;
      chunks.push(
        buildSignatureBlock(blk.leftRole, blk.leftName, blk.rightRole, blk.rightName)
      );
    }
  }

  // 5. Încheiere
  if (data.incheiere?.trim()) {
    chunks.push(buildCallout(data.incheiere.trim(), 'success', 'Concluzie & Pași următori'));
  }

  // 6. Semnătură implicită dacă AI-ul nu a inclus una explicită
  if (!hasSignature) {
    chunks.push(
      buildSignatureBlock(
        'Întocmit de',
        `${data.autor || 'Cîrceag Petre'} · CODE Kids Alumni`,
        'Data emiterii',
        data.data || new Date().toLocaleDateString('ro-RO')
      )
    );
  }

  const newBody = `<w:body>${chunks.join('')}${preservedSectPr}</w:body>`;
  const updatedXml = docXml.replace(/<w:body\b[^>]*>[\s\S]*?<\/w:body>/, () => newBody);

  zip.file('word/document.xml', updatedXml);

  return zip.generate({
    type: 'uint8array',
    compression: 'DEFLATE',
  });
}
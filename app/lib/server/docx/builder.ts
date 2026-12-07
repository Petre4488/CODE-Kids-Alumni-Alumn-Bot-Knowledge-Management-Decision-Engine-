// Zonă: server-only — asamblează documentul final peste template-ul din Supabase Storage.

import PizZip from 'pizzip';
import type { RichDocBlock, RichDocxInput } from './types';
import { COLORS, buildRun } from './xml';
import {
  buildBullets,
  buildCallout,
  buildHeading,
  buildParagraph,
  buildSignatureBlock,
  buildTable,
} from './blocks';
import { convertLegacySectionsToBlocks } from './legacy';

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
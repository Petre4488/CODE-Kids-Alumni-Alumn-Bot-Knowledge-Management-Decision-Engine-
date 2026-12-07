// Zonă: server-only — blocurile de conținut ale documentului (titluri, liste, tabele, semnături).

import { COLORS, CONTENT_WIDTH_DXA, buildRichRuns, buildRun } from './xml';

export function buildHeading(text: string, level: 1 | 2 = 1): string {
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

export function buildParagraph(text: string, opts: { after?: number; italic?: boolean; color?: string } = {}): string {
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

export function buildBullets(items: string[]): string {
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

export function buildCallout(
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

export function buildTable(headers: string[], rows: (string | number)[][]): string {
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

export function buildSignatureBlock(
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

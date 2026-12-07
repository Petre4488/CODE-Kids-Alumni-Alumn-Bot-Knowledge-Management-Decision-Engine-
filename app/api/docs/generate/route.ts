import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import ExcelJS from 'exceljs';
import { buildStyledDocxFromTemplate } from '../../../lib/server/docx/builder';

const BUCKET = 'doc-templates';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}

function sanitizeFileName(raw: string, ext: 'docx' | 'xlsx'): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._ -]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(new RegExp(`\\.${ext}$`, 'i'), '');
  return `${base || 'Document_CODEKids'}.${ext}`;
}

function replaceScalarsInString(text: string, scalars: Record<string, string>): string {
  let out = text;
  for (const [key, val] of Object.entries(scalars)) {
    const rx = new RegExp(`\\{${key}\\}`, 'gi');
    out = out.replace(rx, val);
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fileType: 'docx' | 'xlsx' = body.fileType === 'xlsx' ? 'xlsx' : 'docx';
    const templateId: string | null = body.templateId || null;
    const rawFileName: string = String(body.fileName || 'Document_Alumni');
    const todayRo = new Date().toLocaleDateString('ro-RO');

    const supabase = getSupabase();
    let templateArrayBuffer: ArrayBuffer | null = null;

    if (templateId) {
      const { data: tpl, error: tplErr } = await supabase
        .from('doc_templates')
        .select('*')
        .eq('id', templateId)
        .single();

      if (tplErr || !tpl) {
        return NextResponse.json(
          { error: 'Template-ul selectat nu a fost găsit.' },
          { status: 404 }
        );
      }

      const { data: fileBlob, error: dlErr } = await supabase.storage
        .from(BUCKET)
        .download(tpl.storage_path);

      if (dlErr || !fileBlob) {
        return NextResponse.json(
          { error: `Nu pot descărca fișierul template din Storage: ${dlErr?.message || ''}` },
          { status: 500 }
        );
      }

      templateArrayBuffer = await fileBlob.arrayBuffer();
    }

    // =========================================================================
    // 1. GENERARE WORD (.docx) — PĂSTREAZĂ 100% HEADER, FOOTER, LOGO & STILURI
    // =========================================================================
    if (fileType === 'docx') {
      if (!templateArrayBuffer) {
        return NextResponse.json(
          {
            error:
              'Încarcă mai întâi un template Word (.docx) cu antetul Fundația Progress din butonul „📄 Template-uri”.',
          },
          { status: 400 }
        );
      }

      const d = body.docxData || {};
      const outBytes = buildStyledDocxFromTemplate(new Uint8Array(templateArrayBuffer), {
        titlu: String(d.titlu || 'Document CODE Kids Alumni'),
        subtitlu: d.subtitlu ? String(d.subtitlu) : undefined,
        data: String(d.data || todayRo),
        autor: String(d.autor || 'Cîrceag Petre'),
        departament: String(d.departament || 'Board / Management'),
        introducere: d.introducere ? String(d.introducere) : undefined,
        blocks: Array.isArray(d.blocks) ? d.blocks : undefined,
        sectiuni: Array.isArray(d.sectiuni) ? d.sectiuni : undefined,
        incheiere: d.incheiere ? String(d.incheiere) : undefined,
      });

      const outName = sanitizeFileName(rawFileName, 'docx');
      return new NextResponse(Buffer.from(outBytes), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${outName}"`,
        },
      });
    }

    // =========================================================================
    // 2. GENERARE EXCEL (.xlsx) — PE TEMPLATE-UL TĂU SAU WORKBOOK CURAT
    // =========================================================================
    const x = body.xlsxData || {};
    const headers: string[] = Array.isArray(x.headers) ? x.headers.map(String) : [];
    const rows: unknown[][] = Array.isArray(x.rows) ? x.rows : [];

    const scalars: Record<string, string> = {
      titlu: String(x.titlu || 'Raport CODE Kids Alumni'),
      data: String(x.data || todayRo),
      autor: String(x.autor || 'Cîrceag Petre'),
      departament: String(x.departament || 'Board / Management'),
      observatii: String(x.observatii || ''),
      ...(x.campuri_extra && typeof x.campuri_extra === 'object' ? x.campuri_extra : {}),
    };

    const wb = new ExcelJS.Workbook();

    if (templateArrayBuffer) {
      const nodeBuf = Buffer.from(templateArrayBuffer);
      await wb.xlsx.load(nodeBuf as unknown as Parameters<typeof wb.xlsx.load>[0]);

      let insertedTableInTemplate = false;

      wb.eachSheet((ws) => {
        let markerRow = -1;
        let markerCol = 1;

        ws.eachRow((row, rowNumber) => {
          row.eachCell((cell, colNumber) => {
            if (typeof cell.value === 'string') {
              const trimmed = cell.value.trim();
              if (/^\{#?(tabel|randuri|rows)\}$/i.test(trimmed)) {
                markerRow = rowNumber;
                markerCol = colNumber;
              } else if (trimmed.includes('{')) {
                cell.value = replaceScalarsInString(cell.value, scalars);
              }
            }
          });
        });

        // Dacă template-ul are marker-ul {#tabel}, duplicăm rândul cu tot stilul lui
        // și împingem în jos orice footer / semnătură de sub tabel
        if (markerRow !== -1 && !insertedTableInTemplate) {
          insertedTableInTemplate = true;

          if (rows.length === 0) {
            ws.getCell(markerRow, markerCol).value = '';
          } else {
            if (rows.length > 1) {
              ws.duplicateRow(markerRow, rows.length - 1, true);
            }
            rows.forEach((rVals, rIdx) => {
              const targetRow = ws.getRow(markerRow + rIdx);
              if (Array.isArray(rVals)) {
                rVals.forEach((val, cIdx) => {
                  targetRow.getCell(markerCol + cIdx).value =
                    val === null || val === undefined
                      ? ''
                      : typeof val === 'number'
                        ? val
                        : String(val);
                });
              }
              targetRow.commit();
            });
          }
        }
      });

      // Dacă template-ul nu conține marker {#tabel}, adăugăm tabelul sub zona existentă
      if (!insertedTableInTemplate && (headers.length > 0 || rows.length > 0)) {
        const firstSheet = wb.worksheets[0] || wb.addWorksheet('Date');
        const startRow = Math.max(2, (firstSheet.lastRow?.number || 0) + 2);

        if (headers.length > 0) {
          const hRow = firstSheet.getRow(startRow);
          headers.forEach((h, i) => {
            const c = hRow.getCell(i + 1);
            c.value = h;
            c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            c.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FF1F2937' },
            };
          });
          hRow.commit();
        }

        const dataStart = headers.length > 0 ? startRow + 1 : startRow;
        rows.forEach((rVals, rIdx) => {
          const r = firstSheet.getRow(dataStart + rIdx);
          if (Array.isArray(rVals)) {
            rVals.forEach((val, cIdx) => {
              r.getCell(cIdx + 1).value =
                val === null || val === undefined
                  ? ''
                  : typeof val === 'number'
                    ? val
                    : String(val);
            });
          }
          r.commit();
        });
      }
    } else {
      // Fallback curat dacă nu ai selectat încă un template Excel
      const ws = wb.addWorksheet('Raport');
      ws.addRow([scalars.titlu]);
      ws.getRow(1).font = { bold: true, size: 14 };
      ws.addRow([`Data: ${scalars.data}`, `Autor: ${scalars.autor}`, `Dept: ${scalars.departament}`]);
      ws.addRow([]);

      if (headers.length > 0) {
        const hRow = ws.addRow(headers);
        hRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF18181B' },
          };
        });
      }

      rows.forEach((rVals) => {
        if (Array.isArray(rVals)) {
          ws.addRow(rVals);
        }
      });

      ws.columns.forEach((col) => {
        col.width = 22;
      });
    }

    const outBuffer = await wb.xlsx.writeBuffer();
    const outBytes = new Uint8Array(outBuffer as ArrayBuffer);
    const outName = sanitizeFileName(rawFileName, 'xlsx');

    return new NextResponse(outBytes, {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${outName}"`,
      },
    });
  } catch (err: unknown) {
    console.error('API /api/docs/generate error:', err);
    const message =
      err instanceof Error
        ? err.message
        : 'Eroare la generarea fișierului. Verifică tag-urile {…} din template.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
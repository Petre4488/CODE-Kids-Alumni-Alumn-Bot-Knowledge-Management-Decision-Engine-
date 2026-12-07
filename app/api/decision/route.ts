import { NextRequest, NextResponse } from 'next/server';
import { AzureOpenAI } from 'openai';
import { createClient } from '@supabase/supabase-js';
import { ALUMNI_PM_SYSTEM_PROMPT } from '../../lib/system-prompt';
import { buildLiveCrmContext } from '../../lib/live-crm-context';
import {
  ThinkingMode,
  resolveModelConfig,
  stripThinkingBlock,
} from '../../lib/model-router';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}

function getAzureClient() {
  return new AzureOpenAI({
    endpoint: process.env.AZURE_OPENAI_ENDPOINT!,
    apiKey: process.env.AZURE_OPENAI_API_KEY!,
    apiVersion: '2025-04-01-preview',
  });
}

interface MatchedChunk {
  id: string;
  document_title: string;
  department: string | null;
  content: string;
  similarity: number;
}

interface MatchedNote {
  id: string;
  content: string;
  created_at: string;
  similarity: number;
}

interface WebResult {
  title: string;
  url: string;
  content: string;
}

export interface ResearchCache {
  docContext: string;
  notesContext: string;
  webContext: string;
  sources: { title: string; department: string | null; similarity: number }[];
  notesUsed: { content: string; date: string }[];
  webSources: { title: string; url: string }[];
  foundInKb: boolean;
}

interface IterationHistoryItem {
  step: number;
  aiOutput: string;
  userFeedback?: string;
}

async function getAllTimeUsage() {
  const supabase = getSupabase();
  const { data } = await supabase
    .from('chat_logs')
    .select('total_tokens, estimated_cost_usd');

  if (!data) return { totalTokens: 0, totalCostUsd: 0, totalPrompts: 0 };

  return data.reduce(
    (acc, row) => ({
      totalTokens: acc.totalTokens + (row.total_tokens || 0),
      totalCostUsd: acc.totalCostUsd + Number(row.estimated_cost_usd || 0),
      totalPrompts: acc.totalPrompts + 1,
    }),
    { totalTokens: 0, totalCostUsd: 0, totalPrompts: 0 }
  );
}

async function searchWeb(query: string): Promise<WebResult[]> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    throw new Error('Lipsește TAVILY_API_KEY în .env.local pentru căutarea online.');
  }

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'advanced',
      max_results: 6,
    }),
  });

  if (!res.ok) {
    throw new Error(`Eroare la căutarea web (${res.status}).`);
  }

  const data = await res.json();
  return (data.results || []).map((r: { title: string; url: string; content: string }) => ({
    title: r.title,
    url: r.url,
    content: r.content,
  }));
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabase();
    const azure = getAzureClient();

    const body = await req.json();
    const topic: string = body.topic?.trim() || '';
    const step: number = Number(body.step ?? 0);
    const maxIterations: number = Math.min(Math.max(Number(body.maxIterations ?? 3), 1), 6);
    const department: string | null = body.department || null;
    const webSearch: boolean = Boolean(body.webSearch);
    const thinkingMode: ThinkingMode = body.thinkingMode || 'deep';
    const allowNoKbFallback: boolean = Boolean(body.allowNoKbFallback);
    const history: IterationHistoryItem[] = Array.isArray(body.history) ? body.history : [];
    let researchCache: ResearchCache | null = body.researchCache || null;

    if (!topic) {
      return NextResponse.json({ error: 'Subiectul deciziei nu poate fi gol.' }, { status: 400 });
    }

    const modelConfig = resolveModelConfig(thinkingMode);
    let embeddingTokens = 0;

    // PASUL 0: Research-ul se face o singură dată și se ține în sesiunea locală
    if (!researchCache) {
      const embRes = await azure.embeddings.create({
        model: process.env.AZURE_EMBEDDING_DEPLOYMENT!,
        input: topic,
      });
      embeddingTokens = embRes.usage?.total_tokens ?? 0;
      const queryEmbedding = embRes.data[0].embedding;

      const [docsRes, notesRes] = await Promise.all([
        supabase.rpc('match_documents', {
          query_embedding: queryEmbedding,
          query_text: topic,
          match_count: 7,
          filter_department: department,
        }),
        supabase.rpc('match_memory_notes', {
          query_embedding: queryEmbedding,
          match_count: 4,
        }),
      ]);

      if (docsRes.error) {
        return NextResponse.json({ error: 'Eroare la căutarea în baza de date.' }, { status: 500 });
      }

      const matched = ((docsRes.data as MatchedChunk[]) || []).filter((c) => c.similarity >= 0.35);
      const matchedNotes = ((notesRes.data as MatchedNote[]) || []).filter((n) => n.similarity >= 0.38);
      const foundInKb = matched.length > 0 || matchedNotes.length > 0;

      if (!foundInKb && !webSearch && !allowNoKbFallback) {
        const cost = (embeddingTokens / 1_000_000) * 0.02;
        await supabase.from('chat_logs').insert({
          question: `[DECIZIE - CHECK KB] ${topic}`,
          used_web: false,
          embedding_tokens: embeddingTokens,
          total_tokens: embeddingTokens,
          estimated_cost_usd: cost,
        });
        const allTime = await getAllTimeUsage();

        return NextResponse.json({
          needsWebPermission: true,
          message:
            'Nu am găsit nimic relevant în documentele interne sau în Notes despre acest subiect. Vrei să caut online cele mai bune modele/surse și să pornesc de acolo?',
          usage: {
            embeddingTokens,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: embeddingTokens,
            estimatedCostUsd: cost,
          },
          allTime,
        });
      }

      let webResults: WebResult[] = [];
      if (webSearch) {
        webResults = await searchWeb(topic);
      }

      const uniqueSources = Array.from(
        matched
          .reduce((map, item) => {
            const existing = map.get(item.document_title);
            if (!existing || item.similarity > existing.similarity) {
              map.set(item.document_title, {
                title: item.document_title,
                department: item.department,
                similarity: item.similarity,
              });
            }
            return map;
          }, new Map<string, { title: string; department: string | null; similarity: number }>())
          .values()
      );

      researchCache = {
        foundInKb,
        docContext: matched.length
          ? matched
              .map(
                (c) =>
                  `--- DOCUMENT INTERN: ${c.document_title} (relevanță: ${(c.similarity * 100).toFixed(0)}%) ---\n${c.content}`
              )
              .join('\n\n')
          : 'Nu s-au găsit proceduri sau date despre acest subiect în documentele interne.',
        notesContext: matchedNotes.length
          ? matchedNotes
              .map(
                (n) =>
                  `--- NOTIȚĂ CONFIRMATĂ PETRE (${new Date(n.created_at).toLocaleDateString('ro-RO')}) ---\n${n.content}`
              )
              .join('\n\n')
          : '',
        webContext: webResults.length
          ? webResults
              .map((w) => `--- SURSA WEB: ${w.title} (${w.url}) ---\n${w.content}`)
              .join('\n\n')
          : '',
        sources: uniqueSources,
        notesUsed: matchedNotes.map((n) => ({
          content: n.content,
          date: new Date(n.created_at).toLocaleDateString('ro-RO'),
        })),
        webSources: webResults.map((w) => ({ title: w.title, url: w.url })),
      };
    }

    // Reguli stricte anti-derapaj (Ancoră pe subiect + pe input-ul lui Petre)
    const antiDriftRules = `
# REGULI STRICTE DE ANCORARE (ANTI-DERAPAJ)
1. Rămâi lipit 100% de SUBIECTUL DECIZIEI: „${topic}”. NU divaga în alte subiecte, departamente sau proceduri necerute.
2. Tot ce a scris Petre la „CONSTRÂNGERI & DIRECȚII CONFIRMATE DE PETRE” are PRIORITATE ABSOLUTĂ peste orice draft anterior al AI-ului:
   - Ce a decis sau respins Petre este BĂTUT ÎN CUIE (nu mai readuce opțiuni deja respinse și nu pune din nou întrebări la care a răspuns deja).
   - Dacă Petre a ales o direcție concretă, rafinează și testează DOAR acea direcție și sub-detaliile ei operaționale.
3. Fii concis și chirurgical: fără introduceri generice, fără repetiții din pasul anterior și fără UUID-uri brute în text. Citează sursele scurt între paranteze pătrate (ex: [Ghid 2027], [CRM Live]).`;

    let stageInstruction = '';

    if (step === 0) {
      stageInstruction = `
MOD LUCRU: DECISION ENGINE — PASUL 0 (ALINIERE ÎNAINTE DE ITERAȚIA 1 din ${maxIterations}).
${
  !researchCache.foundInKb && webSearch
    ? 'Menționează în 1 propoziție că nu există date în documentele interne și folosești sursele online atașate.'
    : researchCache.foundInKb
      ? 'Menționează în 2 rânduri scurte ce apare deja în documentele interne / Notes ca punct de plecare.'
      : 'Menționează scurt că pornești fără documente interne și fără căutare online.'
}

SARCINA TA ACUM:
Nu genera încă soluții finale. Pune exact **3–4 întrebări scurte, concrete și tăioase** STRICT despre „${topic}” ca să blochezi direcția din start:
- Ce problemă exactă rezolvă și care e rezultatul dorit.
- Ce constrângeri reale nu sunt negociabile (timp, oameni, reguli actuale).
- Semnalează 1–2 capcane reale din documentele existente (doar dacă țin direct de subiect).
Fără umplutură.`;
    } else if (step < maxIterations) {
      stageInstruction = `
MOD LUCRU: DECISION ENGINE — ITERAȚIA ${step} DIN ${maxIterations}.
SARCINA TA ACUM:
1. Începe cu **„Ancoră curentă (ce e deja bătut în cuie):”** — 2–3 bullet-uri scurte care reflectă exact răspunsul/constrângerile lui Petre (ca dovadă că nu pierzi firul).
2. Pe baza feedback-ului lui Petre, propune **${
        step === 1
          ? '2–3 opțiuni concrete și distincte (strict în cadrul constrângerilor date de el)'
          : '1–2 variante rafinate care rezolvă exact blocajele din pasul anterior'
      }**.
3. Pentru fiecare variantă fă un **Stress-Test scurt**:
   - **De ce merge:** concret pe realitatea CODE Kids Alumni.
   - **Unde poate crăpa:** 1–2 riscuri reale, necosmetizate.
   - **Ajustare recomandată:** cum repari riscul.
4. Sub **„Întrebări pentru Iterația ${step + 1}:”**, pune exact **2 întrebări scurte** doar despre ce a rămas nerezolvat (NU repeta nimic din pașii anteriori).
Nu lua decizia finală în locul lui Petre.`;
    } else {
      stageInstruction = `
MOD LUCRU: DECISION ENGINE — ITERAȚIA ${maxIterations} DIN ${maxIterations} (PROPUNERE FINALĂ).
SARCINA TA ACUM:
Sintetizează toate deciziile bătute în cuie de Petre și stress-testele într-o **Propunere Finală de Decizie** clară și direct executabilă:
1. **Modelul / Decizia recomandată:** reguli exacte, cifre, praguri și responsabilități (respectând 100% feedback-ul lui Petre).
2. **De ce câștigă față de alternativele testate:** 2–3 argumente concrete.
3. **Riscuri rămase & Măsuri de blocare:** 2–3 măsuri concrete.
4. **Pași de implementare & Documente de actualizat:** ordine clară de execuție.
5. La final, adaugă un bloc multi-linie detaliat (5–8 linii cu „- ”, fără markdown "**") pentru salvarea în Notes dacă Petre aprobă:
\`\`\`final_decision_summary
Titlu decizie: ${topic}
- Decizie principală: ...
- Reguli, cifre și praguri exacte: ...
- Responsabili și roluri: ...
- Riscuri controlate / excepții: ...
- Pași următori: ...
\`\`\`
Menționează clar că decizia finală îi aparține lui Petre.`;
    }

    // Extragem SEPARAT toate deciziile / feedback-urile lui Petre ca ancoră prioritară
    const petreConstraints = history
      .filter((h) => h.userFeedback && h.userFeedback.trim())
      .map(
        (h) =>
          `- [După ${h.step === 0 ? 'Pas 0' : `Iterația ${h.step}`}]: ${h.userFeedback!.trim()}`
      )
      .join('\n');

    // Comprimăm draft-urile AI mai vechi (păstrăm integral doar ultimul pas AI, ca să nu se înece în propriul text)
    const historyBlock = history.length
      ? `\n\n=== EVOLUȚIA ITERAȚIILOR ANTERIOARE ===\n` +
        history
          .map((h, idx) => {
            const isLatest = idx === history.length - 1;
            const trimmedAi =
              isLatest || h.aiOutput.length <= 900
                ? h.aiOutput
                : `${h.aiOutput.slice(0, 900)}... [rezumat truncat pentru focus]`;
            return `--- ${h.step === 0 ? 'PAS 0' : `ITERAȚIA ${h.step}`} ---\nAI:\n${trimmedAi}${
              h.userFeedback
                ? `\n>>> RĂSPUNS PETRE: ${h.userFeedback}`
                : '\n>>> (Fără input suplimentar de la Petre)'
            }`;
          })
          .join('\n\n')
      : '';

    const petreAnchorBlock = petreConstraints
      ? `\n\n=== CONSTRÂNGERI & DIRECȚII CONFIRMATE DE PETRE (PRIORITATE MAXIMĂ — NU DEVIA!) ===\n${petreConstraints}`
      : '';

    const liveCrmContext = await buildLiveCrmContext(department);

    const completion = await azure.chat.completions.create({
      model: modelConfig.deployment,
      ...(modelConfig.reasoningEffort ? { reasoning_effort: modelConfig.reasoningEffort } : {}),
      messages: [
        {
          role: 'system',
          content: `${ALUMNI_PM_SYSTEM_PROMPT}${modelConfig.thinkingPromptInjection}\n\n${antiDriftRules}\n\n${stageInstruction}`,
        },
        {
          role: 'user',
          content: `SUBIECT DECIZIE: ${topic}
PAS CURENT: ${step === 0 ? 'Pas 0 (Aliniere)' : `Iterația ${step} din ${maxIterations}`}

=== CONTEXT DOCUMENTE INTERNE ===
${researchCache.docContext}
${researchCache.notesContext ? `\n=== NOTES CONFIRMATE PETRE ===\n${researchCache.notesContext}` : ''}
${liveCrmContext}
${researchCache.webContext ? `\n=== SURSE RESEARCH ONLINE ===\n${researchCache.webContext}` : ''}${historyBlock}${petreAnchorBlock}`,
        },
      ],
    });

    const promptTokens = completion.usage?.prompt_tokens ?? 0;
    const completionTokens = completion.usage?.completion_tokens ?? 0;
    const totalTokens = embeddingTokens + promptTokens + completionTokens;
    const cleanOutput = stripThinkingBlock(completion.choices[0].message.content || 'Fără răspuns.');

    const estimatedCostUsd =
      (embeddingTokens / 1_000_000) * 0.02 +
      (promptTokens / 1_000_000) * modelConfig.inputRatePerMillion +
      (completionTokens / 1_000_000) * modelConfig.outputRatePerMillion;

    await supabase.from('chat_logs').insert({
      question: `[DECIZIE ${modelConfig.effectiveMode.toUpperCase()} Pas ${step}/${maxIterations}] ${topic}`,
      used_web: webSearch,
      embedding_tokens: embeddingTokens,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCostUsd,
    });

    const allTime = await getAllTimeUsage();

    return NextResponse.json({
      output: cleanOutput,
      researchCache,
      usage: {
        embeddingTokens,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd,
      },
      allTime,
    });
  } catch (err: unknown) {
    console.error('API /decision error:', err);
    const message = err instanceof Error ? err.message : 'Eroare internă de server.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
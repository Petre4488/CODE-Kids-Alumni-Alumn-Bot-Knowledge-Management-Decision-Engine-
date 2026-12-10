import { NextRequest, NextResponse } from 'next/server';
import { extractAndNormalizeActionPlan, extractDocExport } from '../../lib/ai-output-parsers';
import {
  ThinkingMode,
  resolveModelConfig,
  shouldAutoEscalateToAnalytic,
} from '../../lib/model-router';
import { detectOutlookIntent } from '../../lib/chat-intent';
import { extractMailProposal } from '../../lib/mail-proposal';
import { extractMeetingProposal } from '../../lib/meeting-proposal';
import { buildAskContext } from '../../lib/server/ask-context';
import {
  anchorFollowUp,
  buildHistory,
  callWithEscalation,
  retrieveContext,
} from '../../lib/server/ask-pipeline';
import { getAzureClient, getSupabase } from '../../lib/server/clients';
import { embedText, toUniqueSources } from '../../lib/server/rag';
import { estimateCostUsd, getAllTimeUsage, logChatUsage } from '../../lib/server/usage';
import { searchWeb, type WebResult } from '../../lib/server/web-search';

export async function GET() {
  const allTime = await getAllTimeUsage();
  return NextResponse.json({ allTime });
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabase();
    const azure = getAzureClient();
    const body = await req.json();
    const rawQuestion: string = body.question?.trim() || '';
    const department: string | null = body.department || null;
    const requestedMode: ThinkingMode = body.thinkingMode || 'rapid';
    const autoEscalate: boolean = body.autoEscalate !== false;

    if (!rawQuestion) {
      return NextResponse.json({ error: 'Întrebarea nu poate fi goală.' }, { status: 400 });
    }

    const usedWeb = /^\/web\b/i.test(rawQuestion) || Boolean(body.webSearch);
    const question = rawQuestion.replace(/^\/web\b\s*/i, '').trim() || rawQuestion;

    const history = buildHistory(body.history);
    const ragQuery = anchorFollowUp(question, history);

    // 1. Embeddings
    const { embedding, tokens: embeddingTokens } = await embedText(azure, ragQuery);

    // 2. Retrieval
    const {
      docsError,
      matched,
      matchedNotes,
      liveCrmContext,
      calendarEvents,
      mailRefs,
      projectsList,
      peopleList,
      templatesList,
    } = await retrieveContext(supabase, {
      embedding,
      queryText: ragQuery,
      department,
      outlook: detectOutlookIntent(question, history),
    });

    if (docsError) {
      console.error('Supabase RPC error:', docsError);
      return NextResponse.json({ error: 'Eroare la căutarea în baza de date.' }, { status: 500 });
    }

    // 3. Căutare web (STRICT doar cu /web activat)
    let webResults: WebResult[] = [];
    if (usedWeb) {
      webResults = await searchWeb(question, {
        searchDepth: 'basic',
        maxResults: 5,
        missingKeyMessage: 'Lipsește TAVILY_API_KEY în .env.local pentru căutarea /web.',
      });
    }

    const uniqueSources = toUniqueSources(matched);

    // 4. Pre-routare deterministă (0 tokenuri extra)
    const preUpgradeReason =
      autoEscalate && requestedMode === 'rapid'
        ? shouldAutoEscalateToAnalytic(question, uniqueSources.length)
        : null;

    const todayIso = new Date().toISOString().slice(0, 10);
    const context = buildAskContext({
      matched,
      matchedNotes,
      webResults,
      liveCrmContext,
      projectsList,
      peopleList,
      templatesList,
      todayIso,
    });

    // 5. Apelul modelului (cu auto-escaladare la [ESCALATE])
    const { rawAnswer, modelConfig, promptTokens, completionTokens } = await callWithEscalation(
      azure,
      {
        modelConfig: resolveModelConfig(requestedMode, preUpgradeReason),
        autoEscalate,
        history,
        userContent: `CONTEXT DOCUMENTE:\n${context}\n\nÎNTREBARE UTILIZATOR (${usedWeb ? 'CU /web ACTIVAT' : 'FĂRĂ /web'}): ${question}`,
        todayIso,
      }
    );

    const { cleanAnswer: answerNoPlan, actionPlan } = extractAndNormalizeActionPlan(
      rawAnswer,
      projectsList,
      peopleList,
      department
    );
    const { cleanAnswer: answerNoMeeting, meetingProposal } = extractMeetingProposal(
      answerNoPlan,
      calendarEvents
    );
    const { cleanAnswer: answerNoMail, mailProposal } = extractMailProposal(
      answerNoMeeting,
      mailRefs
    );
    const { cleanAnswer, docExport } = extractDocExport(answerNoMail, templatesList);

    const totalTokens = embeddingTokens + promptTokens + completionTokens;
    const estimatedCostUsd = estimateCostUsd({
      embeddingTokens,
      promptTokens,
      completionTokens,
      inputRatePerMillion: modelConfig.inputRatePerMillion,
      outputRatePerMillion: modelConfig.outputRatePerMillion,
    });

    await logChatUsage({
      question: `[${modelConfig.effectiveMode.toUpperCase()}] ${rawQuestion}`,
      used_web: usedWeb,
      embedding_tokens: embeddingTokens,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCostUsd,
    });

    const allTime = await getAllTimeUsage();

    return NextResponse.json({
      answer: cleanAnswer || 'Fără răspuns.',
      actionPlan,
      meetingProposal,
      mailProposal,
      docExport,
      sources: uniqueSources,
      notesUsed: matchedNotes.map((n) => ({
        content: n.content,
        date: new Date(n.created_at).toLocaleDateString('ro-RO'),
      })),
      webSources: webResults.map((w) => ({ title: w.title, url: w.url })),
      modelInfo: {
        mode: modelConfig.effectiveMode,
        deployment: modelConfig.deployment,
        escalatedReason: modelConfig.escalatedReason,
      },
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
    console.error('API /ask error:', err);
    const message = err instanceof Error ? err.message : 'Eroare internă de server.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

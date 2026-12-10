import { NextRequest, NextResponse } from 'next/server';
import type { IterationHistoryItem, ResearchCache } from '../../lib/decision-types';
import { buildLiveCrmContext } from '../../lib/live-crm-context';
import { loadCalendarSnapshot, SKIPPED_CALENDAR } from '../../lib/server/calendar-context';
import { detectOutlookIntent } from '../../lib/chat-intent';
import { ThinkingMode, resolveModelConfig, stripThinkingBlock } from '../../lib/model-router';
import { getAzureClient, getSupabase } from '../../lib/server/clients';
import { buildDecisionMessages } from '../../lib/server/decision-prompt';
import { buildResearchCache } from '../../lib/server/decision-research';
import { embedText, searchKnowledge } from '../../lib/server/rag';
import { estimateCostUsd, getAllTimeUsage, logChatUsage } from '../../lib/server/usage';
import { searchWeb, type WebResult } from '../../lib/server/web-search';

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
      const { embedding, tokens } = await embedText(azure, topic);
      embeddingTokens = tokens;

      const { docsError, matched, matchedNotes } = await searchKnowledge(supabase, {
        embedding,
        queryText: topic,
        department,
        docCount: 7,
        noteCount: 4,
      });

      if (docsError) {
        return NextResponse.json({ error: 'Eroare la căutarea în baza de date.' }, { status: 500 });
      }

      const foundInKb = matched.length > 0 || matchedNotes.length > 0;

      if (!foundInKb && !webSearch && !allowNoKbFallback) {
        const cost = estimateCostUsd({ embeddingTokens });
        await logChatUsage({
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
        webResults = await searchWeb(topic, {
          searchDepth: 'advanced',
          maxResults: 6,
          missingKeyMessage: 'Lipsește TAVILY_API_KEY în .env.local pentru căutarea online.',
        });
      }

      researchCache = buildResearchCache(matched, matchedNotes, webResults);
    }

    const [crmContext, calendar] = await Promise.all([
      buildLiveCrmContext(department),
      detectOutlookIntent(String(topic)).calendar ? loadCalendarSnapshot() : SKIPPED_CALENDAR,
    ]);
    const liveCrmContext = crmContext + calendar.block;

    const completion = await azure.chat.completions.create({
      model: modelConfig.deployment,
      ...(modelConfig.reasoningEffort ? { reasoning_effort: modelConfig.reasoningEffort } : {}),
      messages: buildDecisionMessages({
        topic,
        step,
        maxIterations,
        webSearch,
        history,
        researchCache,
        liveCrmContext,
        thinkingPromptInjection: modelConfig.thinkingPromptInjection,
      }),
    });

    const promptTokens = completion.usage?.prompt_tokens ?? 0;
    const completionTokens = completion.usage?.completion_tokens ?? 0;
    const totalTokens = embeddingTokens + promptTokens + completionTokens;
    const cleanOutput = stripThinkingBlock(completion.choices[0].message.content || 'Fără răspuns.');

    const estimatedCostUsd = estimateCostUsd({
      embeddingTokens,
      promptTokens,
      completionTokens,
      inputRatePerMillion: modelConfig.inputRatePerMillion,
      outputRatePerMillion: modelConfig.outputRatePerMillion,
    });

    await logChatUsage({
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

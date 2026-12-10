// Zonă: server-only — etapele chat-ului RAG: istoric, ancorare, retrieval, apel model cu escaladare.

import type { AzureOpenAI } from 'openai';
import { buildLiveCrmContext } from '../live-crm-context';
import { resolveModelConfig, stripThinkingBlock, type ResolvedModelConfig } from '../model-router';
import type { PersonRef, ProjectRef, TemplateRef } from './ask-context';
import { loadCalendarSnapshot, SKIPPED_CALENDAR } from './calendar-context';
import { loadMailSnapshot, SKIPPED_MAIL } from './outlook-mail';
import { buildSystemPrompt, ESCALATION_GUARD_INSTRUCTION } from './ask-prompt';
import type { getSupabase } from './clients';
import { searchKnowledge } from './rag';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Memorie extinsă: ultimele 20 mesaje (10 schimburi); mesajele vechi ale bot-ului > 1400 char se scurtează ușor. */
export function buildHistory(bodyHistory: unknown): ChatMessage[] {
  const rawHistory: ChatMessage[] = Array.isArray(bodyHistory) ? bodyHistory.slice(-20) : [];
  return rawHistory.map((m, idx) => {
    const isRecent = idx >= rawHistory.length - 6;
    if (!isRecent && m.role === 'assistant' && m.content.length > 1400) {
      return {
        role: m.role,
        content: `${m.content.slice(0, 1400)}... [rezumat anterior]`,
      };
    }
    return m;
  });
}

/** Ancorare RAG pe subiectul anterior dacă follow-up-ul e scurt (ex: "fă un word din astea"). */
export function anchorFollowUp(question: string, history: ChatMessage[]): string {
  const lastUserFromHistory = [...history]
    .reverse()
    .find((m) => m.role === 'user')?.content;

  return question.length < 110 && lastUserFromHistory
    ? `${lastUserFromHistory.slice(0, 260)} — ${question}`
    : question;
}

/** Hybrid search în documente + Notes + Live CRM + ID-uri + șabloane, în paralel. */
export async function retrieveContext(
  supabase: ReturnType<typeof getSupabase>,
  params: {
    embedding: number[];
    queryText: string;
    department: string | null;
    outlook: { calendar: boolean; mail: boolean };
  }
) {
  const [knowledge, crmContext, calendar, inbox, projectsRes, peopleRes, templatesRes] = await Promise.all([
    searchKnowledge(supabase, { ...params, docCount: 6, noteCount: 3 }),
    buildLiveCrmContext(params.department),
    params.outlook.calendar ? loadCalendarSnapshot() : SKIPPED_CALENDAR,
    params.outlook.mail ? loadMailSnapshot() : SKIPPED_MAIL,
    supabase.from('projects').select('id, title, department, is_core_team'),
    supabase.from('people').select('id, full_name, role, department'),
    supabase.from('doc_templates').select('id, name, file_type, category'),
  ]);

  return {
    ...knowledge,
    liveCrmContext: crmContext + calendar.block + inbox.block,
    mailRefs: inbox.mails,
    calendarEvents: calendar.events,
    projectsList: (projectsRes.data || []) as ProjectRef[],
    peopleList: (peopleRes.data || []) as PersonRef[],
    templatesList: (templatesRes.data || []) as TemplateRef[],
  };
}

/** Apelează modelul; dacă Rapid răspunde [ESCALATE], urcă o singură dată la Analitic (plafon). */
export async function callWithEscalation(
  azure: AzureOpenAI,
  params: {
    modelConfig: ResolvedModelConfig;
    autoEscalate: boolean;
    history: ChatMessage[];
    userContent: string;
    todayIso: string;
  }
) {
  const { autoEscalate, history, userContent, todayIso } = params;
  let modelConfig = params.modelConfig;

  const escalationGuard =
    autoEscalate && modelConfig.effectiveMode === 'rapid' ? ESCALATION_GUARD_INSTRUCTION : '';

  const conversation = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: userContent },
  ];

  const complete = (systemPrompt: string) =>
    azure.chat.completions.create({
      model: modelConfig.deployment,
      ...(modelConfig.reasoningEffort ? { reasoning_effort: modelConfig.reasoningEffort } : {}),
      messages: [{ role: 'system' as const, content: systemPrompt }, ...conversation],
    });

  let completion = await complete(
    buildSystemPrompt(modelConfig.thinkingPromptInjection, todayIso) + escalationGuard
  );

  let promptTokens = completion.usage?.prompt_tokens ?? 0;
  let completionTokens = completion.usage?.completion_tokens ?? 0;
  let rawAnswer = stripThinkingBlock(completion.choices[0].message.content || '');

  if (
    autoEscalate &&
    modelConfig.effectiveMode === 'rapid' &&
    rawAnswer.trim().startsWith('[ESCALATE]')
  ) {
    modelConfig = resolveModelConfig(
      'rapid',
      'Auto-escaladat la Analitic (neconcordanță / context complex detectat)'
    );
    completion = await complete(buildSystemPrompt(modelConfig.thinkingPromptInjection, todayIso));
    promptTokens += completion.usage?.prompt_tokens ?? 0;
    completionTokens += completion.usage?.completion_tokens ?? 0;
    rawAnswer = stripThinkingBlock(completion.choices[0].message.content || '');
  }

  return { rawAnswer, modelConfig, promptTokens, completionTokens };
}

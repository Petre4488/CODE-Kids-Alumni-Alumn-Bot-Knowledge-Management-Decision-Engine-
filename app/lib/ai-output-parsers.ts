// Zonă: shared — parsarea blocurilor structurate din răspunsul modelului (pmp_plan, doc_export).

import type { AiActionPlan, AiDocExport, AiProposedTask } from './ai-types';
import { normalizeDepartment, PriorityKey } from './pmp-types';

export function extractBalancedJson(
  text: string,
  startIdx: number
): { jsonStr: string; endIdx: number } | null {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          return { jsonStr: text.slice(startIdx, i + 1), endIdx: i + 1 };
        }
      }
    }
  }
  return null;
}

export function extractAndNormalizeActionPlan(
  rawText: string,
  projectsList: { id: string; title: string; department: string; is_core_team: boolean }[],
  peopleList: { id: string; full_name: string; role: string; department: string }[],
  fallbackDept: string | null
): { cleanAnswer: string; actionPlan: AiActionPlan | null } {
  const regex = /```pmp_plan\s*([\s\S]*?)```/i;
  const match = rawText.match(regex);
  if (!match) {
    return { cleanAnswer: rawText, actionPlan: null };
  }

  const cleanAnswer = rawText.replace(regex, '').trim();
  const todayIso = new Date().toISOString().slice(0, 10);

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!parsed || !Array.isArray(parsed.tasks) || parsed.tasks.length === 0) {
      return { cleanAnswer, actionPlan: null };
    }

    const validProjectIds = new Set(projectsList.map((p) => p.id));
    const validPersonIds = new Set(peopleList.map((p) => p.id));
    const rawProj = parsed.project || {};

    const rawMode = String(rawProj.mode || 'none');
    const existingId =
      rawMode === 'existing' && validProjectIds.has(String(rawProj.existing_project_id))
        ? String(rawProj.existing_project_id)
        : null;

    const mode: 'none' | 'existing' | 'new' =
      rawMode === 'existing' && existingId
        ? 'existing'
        : rawMode === 'new' && String(rawProj.title || '').trim()
          ? 'new'
          : 'none';

    const matchedExisting = existingId
      ? projectsList.find((p) => p.id === existingId)
      : null;

    const projDept = matchedExisting
      ? normalizeDepartment(matchedExisting.department)
      : normalizeDepartment(String(rawProj.department || fallbackDept || 'Board'));

    const projOwnerId = validPersonIds.has(String(rawProj.owner_id))
      ? String(rawProj.owner_id)
      : null;

    const tasks: AiProposedTask[] = parsed.tasks.map(
      (t: Record<string, unknown>, idx: number) => {
        const assigneeId = validPersonIds.has(String(t.assignee_id))
          ? String(t.assignee_id)
          : null;
        const assigneePerson = assigneeId
          ? peopleList.find((p) => p.id === assigneeId)
          : null;

        const rawPrio = String(t.priority || 'medium') as PriorityKey;
        const priority: PriorityKey = ['low', 'medium', 'high', 'urgent'].includes(rawPrio)
          ? rawPrio
          : 'medium';

        return {
          id: `ai-task-${Date.now()}-${idx}`,
          selected: true,
          title: String(t.title || `Task ${idx + 1}`).trim(),
          description: t.description ? String(t.description).trim() : null,
          type: t.type === 'milestone' ? 'milestone' : 'task',
          department: normalizeDepartment(String(t.department || projDept)),
          assignee_id: assigneeId,
          assignee_name:
            assigneePerson?.full_name || (t.assignee_name ? String(t.assignee_name) : null),
          priority,
          estimated_hours: Math.max(0.5, Number(t.estimated_hours ?? 2)),
          start_date: t.start_date ? String(t.start_date).slice(0, 10) : todayIso,
          deadline: t.deadline ? String(t.deadline).slice(0, 10) : todayIso,
          is_my_task: Boolean(t.is_my_task),
          needs_pm_sync: Boolean(t.needs_pm_sync),
        };
      }
    );

    const actionPlan: AiActionPlan = {
      summary: String(parsed.summary || 'Plan propus spre aprobare'),
      project: {
        mode,
        existing_project_id: existingId,
        title: matchedExisting
          ? matchedExisting.title
          : String(rawProj.title || '').trim(),
        description: rawProj.description ? String(rawProj.description).trim() : null,
        department: projDept,
        owner_id: projOwnerId,
        owner_name: projOwnerId
          ? peopleList.find((p) => p.id === projOwnerId)?.full_name || null
          : null,
        is_core_team: Boolean(rawProj.is_core_team),
        needs_pm_sync: Boolean(rawProj.needs_pm_sync),
        start_date: rawProj.start_date ? String(rawProj.start_date).slice(0, 10) : todayIso,
        deadline: rawProj.deadline ? String(rawProj.deadline).slice(0, 10) : null,
      },
      tasks,
    };

    return { cleanAnswer, actionPlan };
  } catch {
    return { cleanAnswer, actionPlan: null };
  }
}

export function extractDocExport(
  rawText: string,
  templates: { id: string; file_type: string }[]
): { cleanAnswer: string; docExport: AiDocExport | null } {
  let jsonCandidate: string | null = null;
  let stripStart = -1;
  let stripEnd = -1;

  // 1. Varianta cu backtick-uri: ```doc_export ... ``` sau ```json ... ```
  const fencedRegex = /```(?:doc_export|json)?\s*([\s\S]*?)```/gi;
  let m: RegExpExecArray | null;
  while ((m = fencedRegex.exec(rawText)) !== null) {
    const body = m[1].trim();
    if (body.startsWith('{') && /"fileType"\s*:\s*"(docx|xlsx)"/i.test(body)) {
      jsonCandidate = body;
      stripStart = m.index;
      stripEnd = fencedRegex.lastIndex;
      break;
    }
  }

  // 2. Fallback fără backtick-uri: doc_export\n{...}
  if (!jsonCandidate) {
    const bareMatch = rawText.match(/(?:\*\*|__)?\bdoc_export\b(?:\*\*|__)?\s*:?\s*\{/i);
    if (bareMatch && bareMatch.index !== undefined) {
      const braceIdx = bareMatch.index + bareMatch[0].length - 1;
      const balanced = extractBalancedJson(rawText, braceIdx);
      if (balanced) {
        jsonCandidate = balanced.jsonStr;
        stripStart = bareMatch.index;
        stripEnd = balanced.endIdx;
      }
    }
  }

  if (!jsonCandidate || stripStart === -1) {
    return { cleanAnswer: rawText, docExport: null };
  }

  try {
    const parsed = JSON.parse(jsonCandidate);
    if (!parsed || (!parsed.docxData && !parsed.xlsxData)) {
      return { cleanAnswer: rawText, docExport: null };
    }

    const fileType: 'docx' | 'xlsx' = parsed.fileType === 'xlsx' ? 'xlsx' : 'docx';
    const validIds = new Set(
      templates.filter((t) => t.file_type === fileType).map((t) => t.id)
    );
    const suggestedTemplateId =
      parsed.suggestedTemplateId && validIds.has(String(parsed.suggestedTemplateId))
        ? String(parsed.suggestedTemplateId)
        : templates.find((t) => t.file_type === fileType)?.id || null;

    const cleanAnswer = (
      rawText.slice(0, stripStart) + rawText.slice(stripEnd)
    ).trim();

    return {
      cleanAnswer,
      docExport: {
        fileType,
        suggestedTemplateId,
        fileName: String(
          parsed.fileName || `Document_Alumni_${new Date().toISOString().slice(0, 10)}`
        ),
        docxData: parsed.docxData || undefined,
        xlsxData: parsed.xlsxData || undefined,
      },
    };
  } catch {
    return { cleanAnswer: rawText, docExport: null };
  }
}

// ---------------------------------------------------------------------------
// Parsere folosite de chat (client). `extractClientDocExport` e intenționat mai
// tolerant decât `extractDocExport` de pe server: recuperează blocuri doc_export
// rămase în mesaje vechi sau scrise fără fence.
// ---------------------------------------------------------------------------

function extractTag(rawContent: string, tagName: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const regex = new RegExp(`\\[${tagName}:\\s*([\\s\\S]*?)\\]`);
  const match = rawContent.match(regex);
  if (!match) {
    return { cleanContent: rawContent, extracted: null };
  }
  const cleanContent = rawContent.replace(regex, '').trim();
  return { cleanContent, extracted: match[1].trim() };
}

export function extractNoteProposal(rawContent: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const blockRegex = /```\s*note_proposal\s*([\s\S]*?)```/i;
  const blockMatch = rawContent.match(blockRegex);
  if (blockMatch) {
    const cleanContent = rawContent.replace(blockRegex, '').trim();
    const cleanedNote = blockMatch[1].replace(/\*\*/g, '').trim();
    return { cleanContent, extracted: cleanedNote || null };
  }

  const legacy = extractTag(rawContent, 'NOTE_PROPOSAL');
  return {
    cleanContent: legacy.cleanContent,
    extracted: legacy.extracted ? legacy.extracted.replace(/\*\*/g, '').trim() : null,
  };
}

export function extractFinalDecisionSummary(rawContent: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const blockRegex = /```\s*final_decision_summary\s*([\s\S]*?)```/i;
  const blockMatch = rawContent.match(blockRegex);
  if (blockMatch) {
    const cleanContent = rawContent.replace(blockRegex, '').trim();
    const cleaned = blockMatch[1].replace(/\*\*/g, '').trim();
    return { cleanContent, extracted: cleaned || null };
  }
  return extractTag(rawContent, 'FINAL_DECISION_SUMMARY');
}

export function extractClientDocExport(rawContent: string): {
  cleanContent: string;
  docExport: AiDocExport | null;
} {
  const bareMatch = rawContent.match(
    /(?:```\s*doc_export\s*|(?:\*\*|__)?\bdoc_export\b(?:\*\*|__)?\s*:?\s*)\{/i
  );
  if (!bareMatch || bareMatch.index === undefined) {
    return { cleanContent: rawContent, docExport: null };
  }

  const braceStart = bareMatch.index + bareMatch[0].length - 1;
  const balanced = extractBalancedJson(rawContent, braceStart);
  if (!balanced) return { cleanContent: rawContent, docExport: null };
  const { jsonStr, endIdx } = balanced;

  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || (!parsed.docxData && !parsed.xlsxData)) {
      return { cleanContent: rawContent, docExport: null };
    }
    const trailingFence = rawContent.slice(endIdx).match(/^\s*```/);
    const finalEnd = endIdx + (trailingFence ? trailingFence[0].length : 0);
    const cleanContent = (
      rawContent.slice(0, bareMatch.index) + rawContent.slice(finalEnd)
    ).trim();

    return {
      cleanContent,
      docExport: {
        fileType: parsed.fileType === 'xlsx' ? 'xlsx' : 'docx',
        suggestedTemplateId: parsed.suggestedTemplateId || null,
        fileName: String(parsed.fileName || 'Document_Alumni'),
        docxData: parsed.docxData || undefined,
        xlsxData: parsed.xlsxData || undefined,
      },
    };
  } catch {
    return { cleanContent: rawContent, docExport: null };
  }
}

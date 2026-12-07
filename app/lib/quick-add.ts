// Zonă: shared — token-urile din bara de adăugare rapidă (!urgent, !high, @Petre, @Vlad, azi, mâine).

import type { Person, PriorityKey } from './pmp-types';

// „maine”, „mâine” sau „măine”. Limitele de cuvânt folosesc \p{L}, pentru că \b nu vede diacriticele ca litere.
const TOMORROW_TOKEN = /(?<!\p{L})m[a\u00e2\u0103]ine(?!\p{L})/iu;

export function parseQuickTask(
  title: string,
  defaults: {
    priority: PriorityKey;
    start: string | null;
    end: string | null;
    assigneeId: string | null;
    pmSync: boolean;
  },
  { people, todayIso, tomorrowIso }: { people: Person[]; todayIso: string; tomorrowIso: string }
) {
  let parsedTitle = title.trim();
  let finalPriority = defaults.priority;
  let finalStart = defaults.start;
  let finalEnd = defaults.end;
  let finalAssignee = defaults.assigneeId;
  let finalPmSync = defaults.pmSync;

  if (/\s?!urgent\b/i.test(parsedTitle)) {
    finalPriority = 'urgent';
    parsedTitle = parsedTitle.replace(/\s?!urgent\b/gi, '').trim();
  } else if (/\s?!high\b/i.test(parsedTitle)) {
    finalPriority = 'high';
    parsedTitle = parsedTitle.replace(/\s?!high\b/gi, '').trim();
  }

  if (/\bazi\b/i.test(parsedTitle) && !finalEnd && todayIso) {
    finalStart = todayIso;
    finalEnd = todayIso;
    parsedTitle = parsedTitle.replace(/\bazi\b/gi, '').trim();
  } else if (TOMORROW_TOKEN.test(parsedTitle) && !finalEnd && tomorrowIso) {
    finalStart = tomorrowIso;
    finalEnd = tomorrowIso;
    parsedTitle = parsedTitle.replace(new RegExp(TOMORROW_TOKEN, 'giu'), '').trim();
  }

  if (/@vlad\b/i.test(parsedTitle)) {
    const vlad = people.find((p) => p.full_name.toLowerCase().includes('vlad'));
    if (vlad && !finalAssignee) finalAssignee = vlad.id;
    finalPmSync = true;
    parsedTitle = parsedTitle.replace(/@vlad\b/gi, '').trim();
  } else if (/@petre\b/i.test(parsedTitle)) {
    const petre = people.find((p) => p.full_name.toLowerCase().includes('petre'));
    if (petre && !finalAssignee) finalAssignee = petre.id;
    parsedTitle = parsedTitle.replace(/@petre\b/gi, '').trim();
  }

  return {
    title: parsedTitle || title.trim(),
    priority: finalPriority,
    start: finalStart,
    end: finalEnd,
    assigneeId: finalAssignee,
    pmSync: finalPmSync,
  };
}

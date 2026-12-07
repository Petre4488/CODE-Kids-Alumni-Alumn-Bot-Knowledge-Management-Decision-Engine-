// Zonă: server-only — promptul unui pas din Decision Engine (reguli anti-derapaj, ancoră, istoric).

import type { IterationHistoryItem, ResearchCache } from '../decision-types';
import { ALUMNI_PM_SYSTEM_PROMPT } from '../system-prompt';

export function buildDecisionMessages({
  topic,
  step,
  maxIterations,
  webSearch,
  history,
  researchCache,
  liveCrmContext,
  thinkingPromptInjection,
}: {
  topic: string;
  step: number;
  maxIterations: number;
  webSearch: boolean;
  history: IterationHistoryItem[];
  researchCache: ResearchCache;
  liveCrmContext: string;
  thinkingPromptInjection: string;
}) {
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

  return [
    {
      role: 'system' as const,
      content: `${ALUMNI_PM_SYSTEM_PROMPT}${thinkingPromptInjection}\n\n${antiDriftRules}\n\n${stageInstruction}`,
    },
    {
      role: 'user' as const,
      content: `SUBIECT DECIZIE: ${topic}
PAS CURENT: ${step === 0 ? 'Pas 0 (Aliniere)' : `Iterația ${step} din ${maxIterations}`}

=== CONTEXT DOCUMENTE INTERNE ===
${researchCache.docContext}
${researchCache.notesContext ? `\n=== NOTES CONFIRMATE PETRE ===\n${researchCache.notesContext}` : ''}
${liveCrmContext}
${researchCache.webContext ? `\n=== SURSE RESEARCH ONLINE ===\n${researchCache.webContext}` : ''}${historyBlock}${petreAnchorBlock}`,
    },
  ];
}

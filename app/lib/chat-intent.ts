// Zonă: shared — ce surse Outlook cere mesajul (determinist, 0 tokenuri).

const CALENDAR =
  /calendar|outlook|\bmeet|sedint|intalnir|eveniment|\bliber|ocupat|agend|invit|reprogram|programeaz|programul (meu|de)|\banuleaz|cand (sunt|am|pot|putem)|ce am (azi|maine|poimaine|saptamana|in|pe|luni|marti|miercuri|joi|vineri|sambata|duminica)/;
const MAIL = /mail|inbox|\bposta\b|corespondent|mesaje(le)? (noi|primite|necitite)|cine mi-?a scris/;

const normalize = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Se uită și la ultimele 2 mesaje ale utilizatorului, ca „șterge-l” sau „răspunde-i” să meargă. */
export function detectOutlookIntent(
  question: string,
  history: { role: string; content: string }[] = []
): { calendar: boolean; mail: boolean } {
  const previous = history.filter((m) => m.role === 'user').slice(-2);
  const text = normalize([...previous.map((m) => m.content), question].join('\n'));
  // O adresă de email scrisă într-o invitație nu înseamnă că vrea inbox-ul
  const withoutAddresses = text.replace(/\S+@\S+/g, '');
  return { calendar: CALENDAR.test(text), mail: MAIL.test(withoutAddresses) };
}

// Zonă: shared — calculul intervalelor libere dintr-o zi (determinist, ca modelul să nu facă aritmetică).

export const DAY_START = '08:00';
export const DAY_END = '22:00';
const MIN_SLOT_MINUTES = 30;

export interface BusyInterval {
  /** Ora României, format YYYY-MM-DDTHH:mm */
  start: string;
  end: string;
}

const minutesBetween = (a: string, b: string) =>
  (Date.parse(`${b}:00Z`) - Date.parse(`${a}:00Z`)) / 60000;

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);
}

/** Intervalele libere „HH:mm-HH:mm” din ziua dată, începând cu `notBefore` (pentru ziua curentă). */
export function freeSlotsForDay(day: string, busy: BusyInterval[], notBefore?: string): string[] {
  const dayStart = `${day}T${DAY_START}`;
  const dayEnd = `${day}T${DAY_END}`;
  let cursor = notBefore && notBefore > dayStart ? notBefore : dayStart;
  const slots: string[] = [];

  const addSlot = (until: string) => {
    if (until > cursor && minutesBetween(cursor, until) >= MIN_SLOT_MINUTES) {
      slots.push(`${cursor.slice(11)}-${until.slice(11)}`);
    }
  };

  const overlapping = busy
    .filter((b) => b.end > dayStart && b.start < dayEnd)
    .sort((a, b) => a.start.localeCompare(b.start));

  for (const interval of overlapping) {
    addSlot(interval.start < dayEnd ? interval.start : dayEnd);
    if (interval.end > cursor) cursor = interval.end;
  }
  addSlot(dayEnd);
  return slots;
}

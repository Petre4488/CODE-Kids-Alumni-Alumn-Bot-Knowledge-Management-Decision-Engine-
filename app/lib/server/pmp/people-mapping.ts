// Zonă: server-only — maparea rândurilor din Excel / Google Sheets la câmpurile din CRM.

import { normalizeDepartment } from '../../pmp-types';

export function normKey(key: string): string {
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickCol(row: Record<string, unknown>, patterns: string[]): string {
  const entries = Object.entries(row);
  for (const pattern of patterns) {
    const pNorm = normKey(pattern);
    const found = entries.find(([k]) => {
      const kNorm = normKey(k);
      return kNorm === pNorm || kNorm.startsWith(pNorm) || kNorm.includes(pNorm);
    });
    if (found && String(found[1] ?? '').trim() !== '') {
      return String(found[1]).trim();
    }
  }
  return '';
}

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 9 && digits.startsWith('7')) {
    return `0${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('407')) {
    return `0${digits.slice(2)}`;
  }
  return raw.trim();
}

function formatExcelDate(raw: string): string {
  if (!raw) return '';
  const num = Number(raw);
  if (Number.isFinite(num) && num > 20000 && num < 60000) {
    const utcDays = Math.floor(num - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }
  return raw.trim();
}

export function mapPeopleRows(rows: Record<string, unknown>[]) {
  return rows
    .map((r) => {
      const name = pickCol(r, [
        'nume si prenume',
        'nume complet',
        'full_name',
        'nume',
        'name',
      ]);
      if (!name) return null;

      const email = pickCol(r, ['email address', 'email', 'e-mail']) || null;
      const rawPhone = pickCol(r, ['numar de telefon', 'telefon', 'phone']);
      const phone = normalizePhone(rawPhone);

      const rawAge = Number(pickCol(r, ['varsta ta', 'varsta', 'age']));
      const age = Number.isFinite(rawAge) && rawAge > 0 ? rawAge : null;

      const judet = pickCol(r, ['judetul din care', 'judet']);
      const localitate = pickCol(r, ['localitatea din care', 'localitate', 'oras']);
      let location: string | null = null;
      if (localitate && judet) {
        location =
          normKey(localitate) === normKey(judet) ? localitate : `${localitate}, ${judet}`;
      } else {
        location = localitate || judet || null;
      }

      const rawDept = pickCol(r, [
        'din ce departament',
        'departament',
        'department',
      ]);
      const department = normalizeDepartment(rawDept);

      const rawRole = pickCol(r, ['rol ierarhic', 'rol', 'role']);
      const role = rawRole || 'Membru Activ';

      const rawSkills = pickCol(r, ['skill-uri', 'skills', 'abilitati']);
      const skills = rawSkills
        ? rawSkills
            .split(/[,;|]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const rawExperience = pickCol(r, ['de cat timp esti alumn', 'experienta', 'vechime']);
      const experience =
        normKey(rawExperience) === 'nocive' ? 'Novice' : rawExperience;

      const birthDate = formatExcelDate(pickCol(r, ['data nasterii', 'birth']));
      const fullAddress = pickCol(r, ['adresa completa', 'adresa', 'address']);
      const extraObs = pickCol(r, ['observatii', 'notes', 'note']);

      const noteParts = [
        experience ? `Status: ${experience}` : null,
        birthDate ? `Data nașterii: ${birthDate}` : null,
        fullAddress ? `Adresă: ${fullAddress}` : null,
        extraObs || null,
      ].filter(Boolean);

      return {
        full_name: name,
        role,
        department,
        age,
        email,
        phone,
        location,
        skills,
        availability: pickCol(r, ['disponibilitate', 'availability']) || 'Disponibil',
        notes: noteParts.length > 0 ? noteParts.join(' | ') : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

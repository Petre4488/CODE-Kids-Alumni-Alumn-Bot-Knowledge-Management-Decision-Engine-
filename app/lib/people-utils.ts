import { Person } from './pmp-types';

export function normText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isCorePetre(p: Person): boolean {
  const n = normText(p.full_name);
  return (
    (n.includes('circeag') && n.includes('petre')) ||
    (n.includes('petre') && (p.role === 'Manager' || p.department === 'Board'))
  );
}

export function isCoreVlad(p: Person): boolean {
  const n = normText(p.full_name);
  return (
    (n.includes('brinzan') && n.includes('vlad')) ||
    (n.includes('vlad') && (p.role === 'Monitorizare' || p.department === 'Board'))
  );
}

/** Inițialele primelor două cuvinte din nume (pentru avatare). */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

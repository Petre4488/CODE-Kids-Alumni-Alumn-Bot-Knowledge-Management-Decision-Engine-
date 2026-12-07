// Zonă: server-only — anularea pașilor deja făcuți când o acțiune eșuează la jumătate.

import type { Db } from './types';

/**
 * Șterge proiectul abia creat doar dacă niciun task nu trimite la el: o eroare de rețea
 * poate apărea și după ce mutarea s-a salvat, iar ștergerea ar putea lua task-urile cu ea.
 */
export async function deleteProjectIfEmpty(supabase: Db, projectId: string) {
  const { data, error } = await supabase.from('tasks').select('id').eq('project_id', projectId);
  if (error || !data || data.length > 0) return;
  await supabase.from('projects').delete().eq('id', projectId);
}

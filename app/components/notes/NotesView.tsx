'use client';

import type { NotesFilter, NotesHub } from '../../hooks/useNotesHub';
import type { GeneralNote, PostItNote, Project, ProjectNote } from '../../lib/pmp-types';
import { GeneralNoteCard } from './GeneralNoteCard';
import { NoteComposer } from './NoteComposer';
import { PostItNoteCard } from './PostItNoteCard';
import { ProjectNoteCard } from './ProjectNoteCard';

interface NotesViewProps {
  projects: Project[];
  postItNotes: PostItNote[];
  projectNotes: ProjectNote[];
  generalNotes: GeneralNote[];
  totalAllNotes: number;
  hub: NotesHub;
}

export function NotesView({
  projects,
  postItNotes,
  projectNotes,
  generalNotes,
  totalAllNotes,
  hub,
}: NotesViewProps) {
  const { notesFilter, setNotesFilter } = hub;
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3 text-xs">
        <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-0.5">
          {[
            { id: 'all', label: `Toate (${totalAllNotes})` },
            { id: 'postit', label: `📌 Post-it (${postItNotes.length})` },
            { id: 'project', label: `📁 Proiecte (${projectNotes.length})` },
            { id: 'general', label: `📝 Ședințe (${generalNotes.length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setNotesFilter(f.id as NotesFilter)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                notesFilter === f.id
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <NoteComposer projects={projects} hub={hub} />

      <div className="grid gap-3 sm:grid-cols-2">
        {(notesFilter === 'all' || notesFilter === 'postit') &&
          postItNotes.map((pi) => <PostItNoteCard key={`pi-${pi.id}`} note={pi} hub={hub} />)}

        {(notesFilter === 'all' || notesFilter === 'project') &&
          projectNotes.map((pn) => (
            <ProjectNoteCard
              key={`pn-${pn.id}`}
              note={pn}
              parentProj={projectMap.get(pn.project_id)}
              hub={hub}
            />
          ))}

        {(notesFilter === 'all' || notesFilter === 'general') &&
          generalNotes.map((n) => <GeneralNoteCard key={n.id} note={n} hub={hub} />)}
      </div>
    </div>
  );
}

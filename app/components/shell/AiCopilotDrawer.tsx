'use client';

import type { Person, Project } from '../../lib/pmp-types';
import type { MainTab } from '../../lib/ui-types';
import { AlumnBotView } from '../AlumnBotView';

interface AiCopilotDrawerProps {
  initialPrompt: string | null;
  onInitialPromptConsumed: () => void;
  people: Person[];
  projects: Project[];
  onDataMutated: () => Promise<void>;
  onNavigateTab: (tab: MainTab) => void;
  onClose: () => void;
}

export function AiCopilotDrawer({
  initialPrompt,
  onInitialPromptConsumed,
  people,
  projects,
  onDataMutated,
  onNavigateTab,
  onClose,
}: AiCopilotDrawerProps) {
  return (
    <div className="fixed inset-y-3 right-3 z-40 flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#13151A] shadow-2xl">
      <div className="flex h-11 items-center justify-between border-b border-white/[0.06] px-4">
        <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
          <span className="text-emerald-400">✦</span>
          <span>Alumn-Bot</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:text-zinc-200"
        >
          ✕
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <AlumnBotView
          compactDrawer
          initialPrompt={initialPrompt}
          onInitialPromptConsumed={onInitialPromptConsumed}
          people={people}
          projects={projects}
          onDataMutated={onDataMutated}
          onNavigateTab={onNavigateTab}
        />
      </div>
    </div>
  );
}

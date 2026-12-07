// Zonă: server-only — compatibilitate cu vechiul format `sectiuni[]`.

import type { RichDocBlock } from './types';

/** Convertește automat vechiul format `sectiuni[]` în blocuri bogate */
export function convertLegacySectionsToBlocks(
  sectiuni: { subtitlu: string; continut: string }[]
): RichDocBlock[] {
  const blocks: RichDocBlock[] = [];

  for (const sec of sectiuni) {
    if (sec.subtitlu?.trim()) {
      blocks.push({ type: 'heading', level: 1, text: sec.subtitlu.trim() });
    }
    const lines = String(sec.continut || '').split(/\r?\n/);
    let bulletBuffer: string[] = [];

    const flushBullets = () => {
      if (bulletBuffer.length > 0) {
        blocks.push({ type: 'bullets', items: bulletBuffer });
        bulletBuffer = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushBullets();
        continue;
      }
      if (/^[-•*]\s+/.test(line)) {
        bulletBuffer.push(line.replace(/^[-•*]\s+/, ''));
      } else {
        flushBullets();
        blocks.push({ type: 'paragraph', text: line });
      }
    }
    flushBullets();
  }

  return blocks;
}

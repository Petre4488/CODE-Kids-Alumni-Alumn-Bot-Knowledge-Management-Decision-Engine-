'use client';

// Randarea textului unui mesaj: markdown simplu, citări, blocuri ```mermaid și ```chart.

import dynamic from 'next/dynamic';
import type { WebSource } from '../../lib/decision-types';
import { StatsChart } from '../StatsChart';

const ExcalidrawDiagram = dynamic(
  () => import('../ExcalidrawDiagram').then((mod) => mod.ExcalidrawDiagram),
  {
    ssr: false,
    loading: () => (
      <div className="my-3 flex h-[320px] animate-pulse items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
        Încarc tabla Excalidraw...
      </div>
    ),
  }
);

function renderInlineFormatted(text: string, webSources?: WebSource[]) {
  const tokenRegex =
    /(\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|\[([^\]\n]{3,140})\]|(https?:\/\/[^\s)]+))/g;

  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }

    const key = `inl-${match.index}`;

    if (match[2] && match[3]) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-0.5 inline-flex max-w-[260px] items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 align-baseline text-[11px] font-medium text-sky-300 no-underline transition hover:bg-sky-500/20"
        >
          <span className="shrink-0">🔗</span>
          <span className="truncate">{match[2]}</span>
        </a>
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={key} className="font-semibold text-zinc-50">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-emerald-300"
        >
          {match[5]}
        </code>
      );
    } else if (match[6]) {
      const refText = match[6].trim();
      const matchedWeb = webSources?.find(
        (w) =>
          w.title.toLowerCase().includes(refText.toLowerCase()) ||
          refText.toLowerCase().includes(w.title.toLowerCase().slice(0, 18))
      );

      if (matchedWeb) {
        nodes.push(
          <a
            key={key}
            href={matchedWeb.url}
            target="_blank"
            rel="noopener noreferrer"
            title={matchedWeb.title}
            className="mx-0.5 inline-flex max-w-[220px] items-center gap-1 rounded-md border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.2 align-baseline text-[10px] font-normal text-sky-300 no-underline hover:bg-sky-500/20"
          >
            <span>🌐</span>
            <span className="truncate">{refText}</span>
          </a>
        );
      } else {
        const isCrm = /crm|pmp|baza de date|snapshot/i.test(refText);
        const isNote = /confirmare|noti[tț]|notes|chat/i.test(refText);
        nodes.push(
          <span
            key={key}
            title={refText}
            className={`mx-0.5 inline-flex max-w-[240px] items-center gap-1 rounded-md border px-1.5 py-0.2 align-baseline text-[10px] font-normal leading-tight ${
              isCrm
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300/85'
                : isNote
                  ? 'border-violet-500/20 bg-violet-500/[0.08] text-violet-300/85'
                  : 'border-white/[0.08] bg-white/[0.04] text-zinc-400'
            }`}
          >
            <span className="shrink-0 opacity-75">
              {isCrm ? '⚡' : isNote ? '📌' : '📄'}
            </span>
            <span className="truncate">{refText}</span>
          </span>
        );
      }
    } else if (match[7]) {
      nodes.push(
        <a
          key={key}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-300 underline decoration-sky-500/40 hover:text-sky-200"
        >
          {match[7]}
        </a>
      );
    }

    last = tokenRegex.lastIndex;
  }

  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

function renderFormattedTextBlock(text: string, keyPrefix: string, webSources?: WebSource[]) {
  const lines = text.split('\n');
  return (
    <div key={keyPrefix} className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`${keyPrefix}-sp-${idx}`} className="h-1" />;

        const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
        if (headingMatch) {
          return (
            <div
              key={`${keyPrefix}-h-${idx}`}
              className="pt-1.5 text-sm font-semibold text-zinc-50"
            >
              {renderInlineFormatted(headingMatch[2], webSources)}
            </div>
          );
        }

        if (/^(surse|surs[aă]|referin[tț]e)/i.test(trimmed)) {
          return (
            <div
              key={`${keyPrefix}-src-${idx}`}
              className="pt-1 text-[11px] leading-relaxed text-zinc-400"
            >
              {renderInlineFormatted(trimmed, webSources)}
            </div>
          );
        }

        const bulletMatch = line.match(/^(\s*)[-*•]\s+(.*)$/);
        if (bulletMatch) {
          const isSub = bulletMatch[1].length >= 2;
          return (
            <div
              key={`${keyPrefix}-li-${idx}`}
              className={`flex gap-2 leading-relaxed ${isSub ? 'pl-5 text-zinc-300' : 'pl-1'}`}
            >
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-500" />
              <div className="min-w-0 flex-1">
                {renderInlineFormatted(bulletMatch[2], webSources)}
              </div>
            </div>
          );
        }

        return (
          <div key={`${keyPrefix}-p-${idx}`} className="leading-relaxed">
            {renderInlineFormatted(line, webSources)}
          </div>
        );
      })}
    </div>
  );
}

export function renderMessageContent(content: string, webSources?: WebSource[]) {
  const sanitized = content.replace(/```(mermaid|chart)\s*```/gi, '`$1`');
  const regex = /```(mermaid|chart)\r?\n([\s\S]*?)```/gi;
  const elements: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sanitized)) !== null) {
    const textBefore = sanitized.slice(lastIndex, match.index);
    if (textBefore.trim()) {
      elements.push(renderFormattedTextBlock(textBefore, `txt-${lastIndex}`, webSources));
    }

    const blockType = match[1].toLowerCase();
    const blockBody = match[2].trim();

    if (blockType === 'mermaid' && blockBody) {
      elements.push(<ExcalidrawDiagram key={`exc-${match.index}`} chart={blockBody} />);
    } else if (blockType === 'chart' && blockBody) {
      elements.push(<StatsChart key={`cht-${match.index}`} rawJson={blockBody} />);
    }

    lastIndex = regex.lastIndex;
  }

  const remaining = sanitized.slice(lastIndex);
  if (remaining.trim()) {
    elements.push(renderFormattedTextBlock(remaining, `txt-${lastIndex}`, webSources));
  }

  return elements;
}

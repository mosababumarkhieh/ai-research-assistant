"use client";

import { useState } from "react";

export interface Citation {
  n: number;
  paperId: string;
  paperTitle: string;
  chunkId: string;
  page: number | null;
  sectionTitle: string | null;
  snippet: string;
}

/**
 * Renders assistant text, turning [n] markers into superscript citation
 * chips that expand the exact source passage — the citation apparatus of a
 * paper, made tappable.
 */
export function CitedText({
  text,
  citations,
}: {
  text: string;
  citations: Citation[];
}) {
  const [open, setOpen] = useState<number | null>(null);
  const byN = new Map(citations.map((c) => [c.n, c]));
  const parts = text.split(/(\[\d+\])/g);
  const openCitation = open !== null ? byN.get(open) : undefined;

  return (
    <div>
      <p className="whitespace-pre-wrap leading-relaxed">
        {parts.map((part, i) => {
          const m = part.match(/^\[(\d+)\]$/);
          if (!m) return <span key={i}>{part}</span>;
          const n = Number(m[1]);
          const cite = byN.get(n);
          if (!cite) return <span key={i}>{part}</span>;
          return (
            <button
              key={i}
              onClick={() => setOpen(open === n ? null : n)}
              aria-expanded={open === n}
              aria-label={`Source ${n}: ${cite.paperTitle}`}
              className={`mx-0.5 -translate-y-1 rounded px-1 align-baseline font-mono text-[11px] font-medium ${
                open === n
                  ? "bg-cite text-white"
                  : "bg-cite-soft text-cite hover:bg-cite hover:text-white"
              }`}
            >
              {n}
            </button>
          );
        })}
      </p>

      {openCitation && (
        <aside className="mt-3 rounded-md border-l-2 border-cite bg-cite-soft/60 p-3 text-sm">
          <p className="font-mono text-xs text-cite">
            [{openCitation.n}] {openCitation.paperTitle}
            {openCitation.sectionTitle && ` · § ${openCitation.sectionTitle}`}
            {openCitation.page && ` · p. ${openCitation.page}`}
          </p>
          <p className="mt-1 italic text-ink-soft">
            “{openCitation.snippet}…”
          </p>
        </aside>
      )}
    </div>
  );
}

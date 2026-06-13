"use client";

import { useState } from "react";

export interface Card {
  front: string;
  back: string;
  topic: string;
}

export function Flashcards({ cards }: { cards: Card[] }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (cards.length === 0) return null;
  const card = cards[i];

  return (
    <div className="mx-auto max-w-xl">
      <p className="mb-2 text-center font-mono text-xs text-ink-soft">
        {i + 1} / {cards.length} · {card.topic}
      </p>
      <button
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? "Show question" : "Show answer"}
        className="flex min-h-[200px] w-full items-center justify-center rounded-lg border border-rule bg-sheet p-8 text-center shadow-sheet transition-transform hover:-translate-y-0.5"
      >
        <span className={flipped ? "text-sm leading-relaxed" : "font-display text-lg font-semibold"}>
          {flipped ? card.back : card.front}
        </span>
      </button>
      <p className="mt-2 text-center font-mono text-xs text-ink-soft">
        tap card to {flipped ? "see question" : "reveal answer"}
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <button
          onClick={() => {
            setI((v) => Math.max(0, v - 1));
            setFlipped(false);
          }}
          disabled={i === 0}
          className="rounded-md border border-rule bg-sheet px-4 py-2 text-sm disabled:opacity-40"
        >
          ← Previous
        </button>
        <button
          onClick={() => {
            setI((v) => Math.min(cards.length - 1, v + 1));
            setFlipped(false);
          }}
          disabled={i === cards.length - 1}
          className="rounded-md border border-rule bg-sheet px-4 py-2 text-sm disabled:opacity-40"
        >
          Next →
        </button>
      </div>
    </div>
  );
}

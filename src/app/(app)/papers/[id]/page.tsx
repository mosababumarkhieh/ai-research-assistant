"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Flashcards, type Card } from "@/components/Flashcards";
import { Quiz, type QuizQuestion } from "@/components/Quiz";
import { StudyGuide, type StudyGuideContent } from "@/components/StudyGuide";

interface SectionRow {
  id: string;
  title: string;
  summary: string | null;
  order: number;
}
interface FigureRow {
  id: string;
  label: string;
  caption: string;
  explanation: string | null;
  page: number | null;
}
interface PaperDetail {
  id: string;
  title: string;
  abstract: string | null;
  pageCount: number;
  status: string;
  sections: SectionRow[];
  figures: FigureRow[];
  artifacts: { type: string; content: unknown }[];
}

const TABS = ["Summary", "Figures", "Study guide", "Flashcards", "Quiz"] as const;
type Tab = (typeof TABS)[number];

export default function PaperPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [paper, setPaper] = useState<PaperDetail | null>(null);
  const [tab, setTab] = useState<Tab>("Summary");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [guide, setGuide] = useState<StudyGuideContent | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/papers/${id}`);
    if (res.status === 404) {
      router.push("/dashboard");
      return;
    }
    const { paper } = await res.json();
    setPaper(paper);
    for (const a of paper.artifacts as { type: string; content: any }[]) {
      if (a.type === "STUDY_GUIDE") setGuide(a.content);
      if (a.type === "FLASHCARDS") setCards(a.content.cards);
      if (a.type === "QUIZ") setQuiz(a.content.questions);
    }
  }, [id, router]);

  useEffect(() => {
    load();
  }, [load]);

  async function generate(
    kind: "study-guide" | "flashcards" | "quiz" | "figures",
    regenerate = false
  ) {
    setBusy(kind);
    setError(null);
    const res = await fetch(`/api/papers/${id}/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerate }),
    });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Generation failed.");
      return;
    }
    const body = await res.json();
    if (kind === "study-guide") setGuide(body.content);
    if (kind === "flashcards") setCards(body.content.cards);
    if (kind === "quiz") setQuiz(body.content.questions);
    if (kind === "figures" && paper)
      setPaper({ ...paper, figures: body.figures });
  }

  if (!paper)
    return <p className="font-mono text-xs text-ink-soft">loading…</p>;

  return (
    <div>
      <Link href="/dashboard" className="font-mono text-xs text-ink-soft hover:text-cite">
        ← Library
      </Link>
      <h1 className="mt-2 font-display text-2xl font-semibold leading-snug">
        {paper.title}
      </h1>
      <p className="mt-1 font-mono text-xs text-ink-soft">
        {paper.pageCount} pp. · {paper.sections.length} sections ·{" "}
        {paper.figures.length} figures
      </p>
      {paper.abstract && (
        <p className="mt-3 max-w-3xl border-l-2 border-rule pl-4 text-sm leading-relaxed text-ink-soft">
          {paper.abstract}
        </p>
      )}

      <div
        role="tablist"
        className="mt-6 flex gap-1 overflow-x-auto border-b border-rule"
      >
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`whitespace-nowrap px-3 py-2 text-sm ${
              tab === t
                ? "border-b-2 border-cite font-medium text-cite"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-bad">{error}</p>}

      <div className="mt-6">
        {tab === "Summary" && (
          <div className="space-y-6">
            {paper.sections.map((s) => (
              <section key={s.id}>
                <h3 className="font-display font-semibold">{s.title}</h3>
                {s.summary ? (
                  <p className="mt-1 max-w-3xl text-sm leading-relaxed">
                    {s.summary}
                  </p>
                ) : (
                  <p className="mt-1 font-mono text-xs text-ink-soft">
                    no summary for this section
                  </p>
                )}
              </section>
            ))}
          </div>
        )}

        {tab === "Figures" &&
          (paper.figures.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No figure or table captions were detected in this paper.
            </p>
          ) : (
            <div className="space-y-4">
              {!paper.figures.every((f) => f.explanation) && (
                <button
                  onClick={() => generate("figures")}
                  disabled={busy === "figures"}
                  className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50"
                >
                  {busy === "figures" ? "Explaining figures…" : "Explain all figures"}
                </button>
              )}
              {paper.figures.map((f) => (
                <article
                  key={f.id}
                  className="rounded-lg border border-rule bg-sheet p-4 shadow-sheet"
                >
                  <p className="font-mono text-xs text-cite">
                    {f.label}
                    {f.page ? ` · p. ${f.page}` : ""}
                  </p>
                  <p className="mt-1 text-sm font-medium">{f.caption}</p>
                  {f.explanation && (
                    <p className="mt-2 border-t border-rule pt-2 text-sm leading-relaxed text-ink-soft">
                      {f.explanation}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ))}

        {tab === "Study guide" &&
          (guide ? (
            <div>
              <RegenButton
                onClick={() => generate("study-guide", true)}
                busy={busy === "study-guide"}
              />
              <StudyGuide guide={guide} />
            </div>
          ) : (
            <GenerateCta
              label="Generate study guide"
              busy={busy === "study-guide"}
              onClick={() => generate("study-guide")}
            />
          ))}

        {tab === "Flashcards" &&
          (cards ? (
            <div>
              <RegenButton
                onClick={() => generate("flashcards", true)}
                busy={busy === "flashcards"}
              />
              <Flashcards cards={cards} />
            </div>
          ) : (
            <GenerateCta
              label="Generate flashcards"
              busy={busy === "flashcards"}
              onClick={() => generate("flashcards")}
            />
          ))}

        {tab === "Quiz" &&
          (quiz ? (
            <div>
              <RegenButton
                onClick={() => generate("quiz", true)}
                busy={busy === "quiz"}
              />
              <Quiz questions={quiz} />
            </div>
          ) : (
            <GenerateCta
              label="Generate quiz"
              busy={busy === "quiz"}
              onClick={() => generate("quiz")}
            />
          ))}
      </div>
    </div>
  );
}

function GenerateCta(props: {
  label: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-rule p-8 text-center">
      <button
        onClick={props.onClick}
        disabled={props.busy}
        className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50"
      >
        {props.busy ? "Generating…" : props.label}
      </button>
      <p className="mt-2 font-mono text-xs text-ink-soft">
        usually takes 15–30 seconds
      </p>
    </div>
  );
}

function RegenButton(props: { onClick: () => void; busy: boolean }) {
  return (
    <div className="mb-4 text-right">
      <button
        onClick={props.onClick}
        disabled={props.busy}
        className="font-mono text-xs text-ink-soft underline hover:text-cite disabled:opacity-50"
      >
        {props.busy ? "regenerating…" : "regenerate"}
      </button>
    </div>
  );
}

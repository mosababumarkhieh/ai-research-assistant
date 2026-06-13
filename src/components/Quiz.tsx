"use client";

import { useState } from "react";

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<(number | null)[]>(
    questions.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);

  const score = answers.filter((a, i) => a === questions[i].answerIndex).length;
  const allAnswered = answers.every((a) => a !== null);

  return (
    <div className="space-y-6">
      {submitted && (
        <div className="rounded-lg border border-rule bg-sheet p-4 text-center shadow-sheet">
          <p className="font-display text-xl font-semibold">
            {score} / {questions.length} correct
          </p>
          <button
            onClick={() => {
              setAnswers(questions.map(() => null));
              setSubmitted(false);
            }}
            className="mt-2 text-sm text-cite underline"
          >
            Retake quiz
          </button>
        </div>
      )}
      {questions.map((q, qi) => (
        <fieldset
          key={qi}
          className="rounded-lg border border-rule bg-sheet p-4 shadow-sheet"
        >
          <legend className="sr-only">Question {qi + 1}</legend>
          <p className="font-medium">
            <span className="mr-2 font-mono text-xs text-ink-soft">
              Q{qi + 1}
            </span>
            {q.question}
          </p>
          <div className="mt-3 space-y-2">
            {q.options.map((opt, oi) => {
              const chosen = answers[qi] === oi;
              const correct = submitted && oi === q.answerIndex;
              const wrong = submitted && chosen && oi !== q.answerIndex;
              return (
                <label
                  key={oi}
                  className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                    correct
                      ? "border-good bg-good/5"
                      : wrong
                        ? "border-bad bg-bad/5"
                        : chosen
                          ? "border-cite bg-cite-soft"
                          : "border-rule hover:border-ink-soft"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${qi}`}
                    checked={chosen}
                    disabled={submitted}
                    onChange={() =>
                      setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))
                    }
                    className="mt-0.5"
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
          </div>
          {submitted && (
            <p className="mt-3 border-t border-rule pt-3 text-sm text-ink-soft">
              <span className="font-medium text-ink">Why: </span>
              {q.explanation}
            </p>
          )}
        </fieldset>
      ))}
      {!submitted && (
        <button
          onClick={() => setSubmitted(true)}
          disabled={!allAnswered}
          className="w-full rounded-md bg-ink py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50 sm:w-auto sm:px-8"
        >
          {allAnswered ? "Check answers" : "Answer every question to check"}
        </button>
      )}
    </div>
  );
}

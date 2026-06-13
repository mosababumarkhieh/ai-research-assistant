export interface StudyGuideContent {
  overview: string;
  keyTerms: { term: string; definition: string }[];
  coreIdeas: { heading: string; explanation: string }[];
  methodology: string;
  findings: string[];
  limitations: string[];
  discussionQuestions: string[];
}

export function StudyGuide({ guide }: { guide: StudyGuideContent }) {
  return (
    <div className="space-y-8">
      <section>
        <h3 className="font-display text-lg font-semibold">Overview</h3>
        <p className="mt-2 leading-relaxed">{guide.overview}</p>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">Key terms</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {guide.keyTerms?.map((t, i) => (
            <div key={i} className="rounded-md border border-rule bg-sheet p-3">
              <dt className="font-medium">{t.term}</dt>
              <dd className="mt-1 text-sm text-ink-soft">{t.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">Core ideas</h3>
        <div className="mt-3 space-y-4">
          {guide.coreIdeas?.map((c, i) => (
            <div key={i}>
              <h4 className="font-medium">{c.heading}</h4>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {c.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">Methodology</h3>
        <p className="mt-2 leading-relaxed">{guide.methodology}</p>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">Findings</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {guide.findings?.map((f, i) => <li key={i}>{f}</li>)}
        </ul>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">Limitations</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {guide.limitations?.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold">
          Discussion questions
        </h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
          {guide.discussionQuestions?.map((q, i) => <li key={i}>{q}</li>)}
        </ol>
      </section>
    </div>
  );
}

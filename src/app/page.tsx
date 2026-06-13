import Link from "next/link";

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-cite">
        Margins
      </p>
      <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
        Read papers the way you wish
        <br className="hidden sm:block" /> someone had explained them.
      </h1>
      <p className="mt-6 max-w-xl leading-relaxed text-ink-soft">
        Upload a PDF and Margins extracts the text, summarizes each section,
        explains the figures, and builds study guides, flashcards, and quizzes.
        Ask questions across multiple papers and every answer carries a
        citation back to the exact passage<sup className="font-mono text-cite"> [1]</sup>.
      </p>
      <div className="mt-10 flex gap-3">
        <Link
          href="/register"
          className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
        >
          Create account
        </Link>
        <Link
          href="/login"
          className="rounded-md border border-rule bg-sheet px-5 py-2.5 text-sm font-medium hover:border-ink-soft"
        >
          Sign in
        </Link>
      </div>
      <p className="mt-16 border-t border-rule pt-4 font-mono text-xs text-ink-soft">
        Retrieval-augmented · Multi-document · Cited answers
      </p>
    </main>
  );
}

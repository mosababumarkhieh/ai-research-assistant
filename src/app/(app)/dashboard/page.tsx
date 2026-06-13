"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";

interface PaperRow {
  id: string;
  title: string;
  filename: string;
  status: "PROCESSING" | "READY" | "FAILED";
  error: string | null;
  pageCount: number;
  abstract: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const [papers, setPapers] = useState<PaperRow[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/papers");
    if (res.ok) setPapers((await res.json()).papers);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while anything is processing
  useEffect(() => {
    if (!papers?.some((p) => p.status === "PROCESSING")) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [papers, load]);

  async function upload(file: File) {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are supported.");
      return;
    }
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/papers", { method: "POST", body: form });
    setUploading(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Upload failed.");
      return;
    }
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this paper and everything generated from it?")) return;
    await fetch(`/api/papers/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Library</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Upload a paper to extract, summarize, and study it.
          </p>
        </div>
        <Link
          href="/chat"
          className="rounded-md border border-rule bg-sheet px-4 py-2 text-sm font-medium hover:border-ink-soft"
        >
          Ask questions →
        </Link>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) upload(f);
        }}
        className={`mt-6 rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
          dragOver ? "border-cite bg-cite-soft" : "border-rule bg-sheet"
        }`}
      >
        <p className="text-sm text-ink-soft">
          Drag a PDF here, or{" "}
          <button
            onClick={() => fileInput.current?.click()}
            className="font-medium text-cite underline"
          >
            choose a file
          </button>
          {uploading && <span className="ml-2 font-mono text-xs">uploading…</span>}
        </p>
        <p className="mt-1 font-mono text-xs text-ink-soft">PDF · up to 25 MB</p>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-3 text-sm text-bad">{error}</p>}

      <section className="mt-8">
        {papers === null ? (
          <p className="font-mono text-xs text-ink-soft">loading…</p>
        ) : papers.length === 0 ? (
          <p className="text-sm text-ink-soft">
            Your library is empty. Upload your first paper above.
          </p>
        ) : (
          <ul className="divide-y divide-rule rounded-lg border border-rule bg-sheet shadow-sheet">
            {papers.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.status === "READY" ? (
                      <Link
                        href={`/papers/${p.id}`}
                        className="font-display font-semibold hover:text-cite"
                      >
                        {p.title}
                      </Link>
                    ) : (
                      <span className="font-display font-semibold text-ink-soft">
                        {p.title}
                      </span>
                    )}
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-soft">
                    {p.filename}
                    {p.pageCount > 0 && ` · ${p.pageCount} pp.`}
                  </p>
                  {p.status === "FAILED" && p.error && (
                    <p className="mt-1 text-xs text-bad">{p.error}</p>
                  )}
                  {p.abstract && (
                    <p className="mt-2 line-clamp-2 text-sm text-ink-soft">
                      {p.abstract}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => remove(p.id)}
                  className="rounded px-2 py-1 font-mono text-xs text-ink-soft hover:bg-bad/5 hover:text-bad"
                >
                  delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

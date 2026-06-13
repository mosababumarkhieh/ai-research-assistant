"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface ConvRow {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
  papers: { id: string; title: string }[];
}
interface PaperOpt {
  id: string;
  title: string;
  status: string;
}

export default function ChatListPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConvRow[] | null>(null);
  const [papers, setPapers] = useState<PaperOpt[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/conversations")
      .then((r) => r.json())
      .then((d) => setConversations(d.conversations));
    fetch("/api/papers")
      .then((r) => r.json())
      .then((d) =>
        setPapers(d.papers.filter((p: PaperOpt) => p.status === "READY"))
      );
  }, []);

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function create() {
    setCreating(true);
    setError(null);
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paperIds: [...selected] }),
    });
    setCreating(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not start the conversation.");
      return;
    }
    const { conversation } = await res.json();
    router.push(`/chat/${conversation.id}`);
  }

  async function remove(id: string) {
    if (!confirm("Delete this conversation?")) return;
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    setConversations((c) => c?.filter((x) => x.id !== id) ?? null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section>
        <h1 className="font-display text-2xl font-semibold">Conversations</h1>
        {conversations === null ? (
          <p className="mt-4 font-mono text-xs text-ink-soft">loading…</p>
        ) : conversations.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">
            No conversations yet. Pick papers on the right to start one.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-rule rounded-lg border border-rule bg-sheet shadow-sheet">
            {conversations.map((c) => (
              <li key={c.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/chat/${c.id}`}
                    className="font-display font-semibold hover:text-cite"
                  >
                    {c.title}
                  </Link>
                  <p className="mt-1 font-mono text-xs text-ink-soft">
                    {c.papers.length}{" "}
                    {c.papers.length === 1 ? "paper" : "papers"} ·{" "}
                    {c.messageCount} messages
                  </p>
                </div>
                <button
                  onClick={() => remove(c.id)}
                  className="rounded px-2 py-1 font-mono text-xs text-ink-soft hover:bg-bad/5 hover:text-bad"
                >
                  delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="lg:border-l lg:border-rule lg:pl-8">
        <h2 className="font-display text-lg font-semibold">New conversation</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Choose up to 10 papers to ask questions across.
        </p>
        {papers.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">
            No ready papers yet —{" "}
            <Link href="/dashboard" className="text-cite underline">
              upload one
            </Link>
            .
          </p>
        ) : (
          <>
            <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">
              {papers.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-start gap-2 rounded-md border border-rule bg-sheet px-3 py-2 text-sm hover:border-ink-soft">
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggle(p.id)}
                      className="mt-0.5"
                    />
                    <span className="line-clamp-2">{p.title}</span>
                  </label>
                </li>
              ))}
            </ul>
            {error && <p className="mt-2 text-sm text-bad">{error}</p>}
            <button
              onClick={create}
              disabled={selected.size === 0 || creating}
              className="mt-3 w-full rounded-md bg-ink py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50"
            >
              {creating
                ? "Starting…"
                : `Start with ${selected.size} ${selected.size === 1 ? "paper" : "papers"}`}
            </button>
          </>
        )}
      </aside>
    </div>
  );
}

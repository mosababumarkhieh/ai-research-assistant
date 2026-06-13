"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CitedText, type Citation } from "@/components/CitedText";

interface Msg {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[] | null;
}

export default function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const [title, setTitle] = useState("");
  const [papers, setPapers] = useState<{ id: string; title: string }[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/conversations/${conversationId}`)
      .then((r) => r.json())
      .then((d) => {
        setTitle(d.conversation.title);
        setPapers(d.conversation.papers);
        setMessages(
          d.conversation.messages.map((m: any) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            citations: m.citations ?? null,
          }))
        );
      });
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    setError(null);
    setStreaming(true);

    setMessages((m) => [
      ...m,
      { id: `u-${Date.now()}`, role: "user", content: text, citations: null },
      { id: "pending", role: "assistant", content: "", citations: [] },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text }),
      });
      if (!res.ok || !res.body) throw new Error("Request failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let citations: Citation[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith("data: ")) continue;
          const data = JSON.parse(line.slice(6));

          if (data.type === "sources") {
            citations = data.citations;
          } else if (data.type === "token") {
            setMessages((m) =>
              m.map((msg) =>
                msg.id === "pending"
                  ? { ...msg, content: msg.content + data.value, citations }
                  : msg
              )
            );
          } else if (data.type === "done") {
            setMessages((m) =>
              m.map((msg) =>
                msg.id === "pending" ? { ...msg, id: data.messageId } : msg
              )
            );
          } else if (data.type === "error") {
            setError(data.error);
          }
        }
      }
    } catch {
      setError("The answer could not be generated. Try again.");
      setMessages((m) => m.filter((msg) => msg.id !== "pending" || msg.content));
    } finally {
      setStreaming(false);
    }
  }, [input, streaming, conversationId]);

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col">
      <div>
        <Link href="/chat" className="font-mono text-xs text-ink-soft hover:text-cite">
          ← Conversations
        </Link>
        <h1 className="mt-1 font-display text-xl font-semibold leading-snug">
          {title || "…"}
        </h1>
        <p className="mt-1 font-mono text-xs text-ink-soft">
          Scope:{" "}
          {papers.map((p, i) => (
            <span key={p.id}>
              {i > 0 && " · "}
              <Link href={`/papers/${p.id}`} className="hover:text-cite">
                {p.title.slice(0, 50)}
                {p.title.length > 50 ? "…" : ""}
              </Link>
            </span>
          ))}
        </p>
      </div>

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pb-4 pr-1">
        {messages.length === 0 && (
          <p className="text-sm text-ink-soft">
            Ask anything about{" "}
            {papers.length === 1 ? "this paper" : "these papers"} — methods,
            results, comparisons. Answers cite the passages they come from.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
            {m.role === "user" ? (
              <div className="max-w-[85%] rounded-lg bg-ink px-4 py-2.5 text-sm leading-relaxed text-paper">
                {m.content}
              </div>
            ) : (
              <div className="max-w-[95%] rounded-lg border border-rule bg-sheet px-4 py-3 text-sm shadow-sheet">
                {m.content ? (
                  <CitedText text={m.content} citations={m.citations ?? []} />
                ) : (
                  <span className="font-mono text-xs text-ink-soft">
                    retrieving passages…
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        {error && <p className="text-sm text-bad">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-rule pt-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder="Ask about the papers…"
            className="flex-1 resize-none rounded-md border border-rule bg-sheet px-3 py-2 text-sm"
          />
          <button
            onClick={send}
            disabled={streaming || !input.trim()}
            className="self-end rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50"
          >
            {streaming ? "…" : "Send"}
          </button>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-ink-soft">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}

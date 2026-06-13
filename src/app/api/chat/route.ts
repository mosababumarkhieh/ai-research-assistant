import { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";
import { openai, CHAT_MODEL } from "@/lib/openai";
import { retrieveChunks, buildContext } from "@/lib/retrieval";
import { CHAT_SYSTEM } from "@/lib/prompts";

export const maxDuration = 120;

const schema = z.object({
  conversationId: z.string(),
  message: z.string().min(1).max(4000),
});

/**
 * POST /api/chat — RAG question-answering over a conversation's papers.
 *
 * Server-sent events stream:
 *   data: {"type":"sources","citations":[...]}      (once, before tokens)
 *   data: {"type":"token","value":"..."}            (many)
 *   data: {"type":"done","messageId":"..."}         (once)
 *   data: {"type":"error","error":"..."}            (on failure)
 */
export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch (res) {
    return res as Response;
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const { conversationId, message } = parsed.data;

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: {
      papers: { select: { paperId: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 12 },
    },
  });
  if (!conversation) {
    return Response.json({ error: "Conversation not found." }, { status: 404 });
  }
  const paperIds = conversation.papers.map((p) => p.paperId);

  // Persist user message first so history survives stream failures.
  await prisma.message.create({
    data: { conversationId, role: "user", content: message },
  });

  // Retrieval: condition the query on recent turns for follow-up questions.
  const recentTurns = conversation.messages
    .slice(0, 4)
    .reverse()
    .map((m) => `${m.role}: ${m.content.slice(0, 300)}`)
    .join("\n");
  const retrievalQuery = recentTurns
    ? `${recentTurns}\nuser: ${message}`
    : message;

  const chunks = await retrieveChunks({
    query: retrievalQuery,
    paperIds,
    userId,
    topK: 8,
  });
  const { contextBlock, citations } = buildContext(chunks);

  const history = conversation.messages
    .reverse()
    .map((m) =>
      m.role === "user"
        ? { role: "user" as const, content: m.content }
        : { role: "assistant" as const, content: m.content }
    );

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        send({ type: "sources", citations });

        const completion = await openai.chat.completions.create({
          model: CHAT_MODEL,
          stream: true,
          temperature: 0.2,
          max_tokens: 1500,
          messages: [
            { role: "system", content: CHAT_SYSTEM },
            ...history,
            {
              role: "user",
              content:
                chunks.length > 0
                  ? `Context passages:\n\n${contextBlock}\n\n---\n\nQuestion: ${message}`
                  : `No relevant passages were retrieved from the selected papers. Tell the user the papers don't appear to cover this, and suggest rephrasing.\n\nQuestion: ${message}`,
            },
          ],
        });

        let full = "";
        for await (const part of completion) {
          const token = part.choices[0]?.delta?.content;
          if (token) {
            full += token;
            send({ type: "token", value: token });
          }
        }

        // Keep only citations the model actually used.
        const used = citations.filter((c) => full.includes(`[${c.n}]`));

        const saved = await prisma.message.create({
          data: {
            conversationId,
            role: "assistant",
            content: full,
            citations:
              used.length > 0
                ? (used as unknown as Prisma.InputJsonValue)
                : undefined,
          },
        });
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        });

        send({ type: "done", messageId: saved.id });
      } catch (err) {
        console.error("Chat stream error:", err);
        send({ type: "error", error: "Something went wrong generating the answer." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

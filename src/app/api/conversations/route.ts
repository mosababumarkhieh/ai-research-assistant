import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";

/** GET /api/conversations — list, newest first. */
export async function GET() {
  try {
    const userId = await requireUserId();
    const conversations = await prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      include: {
        papers: { include: { paper: { select: { id: true, title: true } } } },
        _count: { select: { messages: true } },
      },
    });
    return NextResponse.json({
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        updatedAt: c.updatedAt,
        messageCount: c._count.messages,
        papers: c.papers.map((p) => p.paper),
      })),
    });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

const createSchema = z.object({
  paperIds: z.array(z.string()).min(1).max(10),
});

/** POST /api/conversations — create a conversation scoped to papers. */
export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select between 1 and 10 papers." },
        { status: 400 }
      );
    }

    // Verify ownership of every requested paper.
    const owned = await prisma.paper.findMany({
      where: { id: { in: parsed.data.paperIds }, userId, status: "READY" },
      select: { id: true, title: true },
    });
    if (owned.length !== parsed.data.paperIds.length) {
      return NextResponse.json(
        { error: "One or more papers were not found or are still processing." },
        { status: 400 }
      );
    }

    const conversation = await prisma.conversation.create({
      data: {
        userId,
        title:
          owned.length === 1
            ? owned[0].title.slice(0, 80)
            : `${owned.length} papers · ${owned[0].title.slice(0, 50)}…`,
        papers: { create: owned.map((p) => ({ paperId: p.id })) },
      },
    });
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";

/** GET /api/conversations/:id — messages + paper scope. */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const conversation = await prisma.conversation.findFirst({
      where: { id: params.id, userId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        papers: { include: { paper: { select: { id: true, title: true } } } },
      },
    });
    if (!conversation)
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        papers: conversation.papers.map((p) => p.paper),
        messages: conversation.messages,
      },
    });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

/** DELETE /api/conversations/:id */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const deleted = await prisma.conversation.deleteMany({
      where: { id: params.id, userId },
    });
    if (deleted.count === 0)
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

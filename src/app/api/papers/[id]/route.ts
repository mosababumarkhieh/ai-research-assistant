import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";

/** GET /api/papers/:id — full paper detail with sections + figures. */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const paper = await prisma.paper.findFirst({
      where: { id: params.id, userId },
      include: {
        sections: {
          orderBy: { order: "asc" },
          select: { id: true, title: true, summary: true, order: true },
        },
        figures: {
          orderBy: { page: "asc" },
          select: { id: true, label: true, caption: true, explanation: true, page: true },
        },
        artifacts: { select: { type: true, content: true, createdAt: true } },
      },
    });
    if (!paper) return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({ paper });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

/** DELETE /api/papers/:id */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const deleted = await prisma.paper.deleteMany({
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

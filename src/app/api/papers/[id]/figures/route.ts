import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";
import { textCompletion } from "@/lib/openai";
import { FIGURE_SYSTEM } from "@/lib/prompts";

export const maxDuration = 120;

/** POST /api/papers/:id/figures — generate explanations for all figures. */
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const paper = await prisma.paper.findFirst({
      where: { id: params.id, userId },
      include: { figures: true },
    });
    if (!paper) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const pending = paper.figures.filter((f) => !f.explanation);
    for (const fig of pending) {
      const explanation = await textCompletion({
        system: FIGURE_SYSTEM,
        user: `Paper: ${paper.title}\n\n${fig.label}\nCaption: ${fig.caption}\n\nSurrounding text:\n${fig.context}`,
        maxTokens: 350,
      });
      await prisma.figure.update({
        where: { id: fig.id },
        data: { explanation },
      });
    }

    const figures = await prisma.figure.findMany({
      where: { paperId: paper.id },
      orderBy: { page: "asc" },
    });
    return NextResponse.json({ figures });
  } catch (res) {
    if (res instanceof Response) return res;
    console.error(res);
    return NextResponse.json({ error: "Figure explanation failed." }, { status: 500 });
  }
}

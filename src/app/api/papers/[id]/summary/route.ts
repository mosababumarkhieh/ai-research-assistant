import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";
import { textCompletion } from "@/lib/openai";
import { SUMMARY_MODEL } from "@/lib/limits";
import { SECTION_SUMMARY_SYSTEM } from "@/lib/prompts";

export const maxDuration = 120;

/** POST /api/papers/:id/summary — fill in any missing section summaries. */
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await requireUserId();
    const paper = await prisma.paper.findFirst({
      where: { id: params.id, userId },
      include: { sections: { orderBy: { order: "asc" } } },
    });
    if (!paper) return NextResponse.json({ error: "Not found." }, { status: 404 });

    for (const s of paper.sections.filter((s) => !s.summary && s.content.length >= 300)) {
      const summary = await textCompletion({
        system: SECTION_SUMMARY_SYSTEM,
        user: `Section: ${s.title}\n\n${s.content.slice(0, 24_000)}`,
        maxTokens: 400,
        model: SUMMARY_MODEL,
      });
      await prisma.section.update({ where: { id: s.id }, data: { summary } });
    }

    const sections = await prisma.section.findMany({
      where: { paperId: paper.id },
      orderBy: { order: "asc" },
      select: { id: true, title: true, summary: true, order: true },
    });
    return NextResponse.json({ sections });
  } catch (res) {
    if (res instanceof Response) return res;
    console.error(res);
    return NextResponse.json({ error: "Summary generation failed." }, { status: 500 });
  }
}

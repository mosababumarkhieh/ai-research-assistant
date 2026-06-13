import { NextResponse } from "next/server";
import { ArtifactType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";
import { jsonCompletion } from "@/lib/openai";
import { clampForPrompt } from "@/lib/prompts";

/**
 * Shared handler for cached, regenerable study artifacts.
 * GET-like behavior with POST + { regenerate } to bust the cache.
 */
export async function generateArtifact(opts: {
  paperId: string;
  type: ArtifactType;
  system: string;
  regenerate: boolean;
}) {
  try {
    const userId = await requireUserId();
    const paper = await prisma.paper.findFirst({
      where: { id: opts.paperId, userId },
      include: { sections: { orderBy: { order: "asc" } } },
    });
    if (!paper) return NextResponse.json({ error: "Not found." }, { status: 404 });
    if (paper.status !== "READY") {
      return NextResponse.json(
        { error: "Paper is still processing." },
        { status: 409 }
      );
    }

    if (!opts.regenerate) {
      const cached = await prisma.artifact.findUnique({
        where: { paperId_type: { paperId: paper.id, type: opts.type } },
      });
      if (cached) return NextResponse.json({ content: cached.content, cached: true });
    }

    const fullText = paper.sections
      .map((s) => `## ${s.title}\n${s.content}`)
      .join("\n\n");

    const content = await jsonCompletion<object>({
      system: opts.system,
      user: `Paper title: ${paper.title}\n\n${clampForPrompt(fullText)}`,
      maxTokens: 4000,
    });

    await prisma.artifact.upsert({
      where: { paperId_type: { paperId: paper.id, type: opts.type } },
      create: { paperId: paper.id, type: opts.type, content },
      update: { content, createdAt: new Date() },
    });

    return NextResponse.json({ content, cached: false });
  } catch (res) {
    if (res instanceof Response) return res;
    console.error(res);
    return NextResponse.json({ error: "Generation failed." }, { status: 500 });
  }
}

export async function readRegenerateFlag(req: Request): Promise<boolean> {
  try {
    const body = await req.json();
    return body?.regenerate === true;
  } catch {
    return false;
  }
}

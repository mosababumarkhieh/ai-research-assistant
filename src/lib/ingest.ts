import { prisma } from "@/lib/prisma";
import { parsePdf, detectSections, detectFigures } from "@/lib/pdf";
import { chunkText } from "@/lib/chunking";
import { embedTexts, toVectorLiteral } from "@/lib/embeddings";
import { textCompletion } from "@/lib/openai";
import { MAX_PDF_PAGES, SUMMARY_MODEL } from "@/lib/limits";
import {
  ABSTRACT_SYSTEM,
  TITLE_SYSTEM,
  SECTION_SUMMARY_SYSTEM,
} from "@/lib/prompts";

/**
 * Full ingestion pipeline for an uploaded PDF.
 *
 * Runs as a fire-and-forget task after upload; Paper.status tracks progress.
 * For heavier production load, move this body into a queue worker
 * (BullMQ / Inngest / SQS) — it is deliberately self-contained so the only
 * change needed is where it is invoked from.
 */
export async function ingestPaper(
  paperId: string,
  buffer: Buffer,
  parsedInput?: Awaited<ReturnType<typeof parsePdf>>
) {
  try {
    // 1. Parse PDF text
    const parsed = parsedInput ?? (await parsePdf(buffer));
    if (parsed.pageCount > MAX_PDF_PAGES) {
      throw new Error(`PDF exceeds the ${MAX_PDF_PAGES} page limit.`);
    }
    if (parsed.fullText.length < 200) {
      throw new Error(
        "Could not extract text — the PDF may be a scanned image. OCR is not enabled."
      );
    }

    // 2. Title + abstract from the first pages
    const firstPages = parsed.pages.slice(0, 2).join("\n\n").slice(0, 8000);
    const [title, abstract] = await Promise.all([
      textCompletion({ system: TITLE_SYSTEM, user: firstPages, maxTokens: 100 }),
      textCompletion({ system: ABSTRACT_SYSTEM, user: firstPages, maxTokens: 250 }),
    ]);

    // 3. Sections
    const detected = detectSections(parsed.pages);
    const sections = await prisma.$transaction(
      detected.map((s, i) =>
        prisma.section.create({
          data: {
            paperId,
            order: i,
            title: s.title.slice(0, 200),
            content: s.content,
          },
        })
      )
    );

    // 4. Chunk + embed per section
    const allChunks: {
      sectionId: string;
      content: string;
      index: number;
      page: number;
    }[] = [];
    detected.forEach((s, si) => {
      for (const c of chunkText(s.content)) {
        allChunks.push({
          sectionId: sections[si].id,
          content: c.content,
          index: allChunks.length,
          page: s.startPage,
        });
      }
    });

    const embeddings = await embedTexts(allChunks.map((c) => c.content));

    // pgvector columns require raw SQL inserts (Unsupported type in Prisma)
    for (let i = 0; i < allChunks.length; i++) {
      const c = allChunks[i];
      const vec = toVectorLiteral(embeddings[i]);
      await prisma.$executeRaw`
        INSERT INTO "Chunk" ("id", "paperId", "sectionId", "index", "page", "content", "embedding")
        VALUES (${cuidLike()}, ${paperId}, ${c.sectionId}, ${c.index}, ${c.page}, ${c.content}, ${vec}::vector)
      `;
    }

    // 5. Figures & tables (captions + referencing context)
    const figures = detectFigures(parsed.pages);
    if (figures.length > 0) {
      await prisma.figure.createMany({
        data: figures.map((f) => ({
          paperId,
          label: f.label,
          caption: f.caption,
          context: f.context,
          page: f.page,
        })),
      });
    }

    // 6. Section summaries (bounded concurrency)
    await mapWithConcurrency(sections, 1, async (section) => {
      if (section.content.length < 300) return;
      const summary = await textCompletion({
        system: SECTION_SUMMARY_SYSTEM,
        user: `Section: ${section.title}\n\n${section.content.slice(0, 24_000)}`,
        maxTokens: 400,
        model: SUMMARY_MODEL,
      });
      await prisma.section.update({
        where: { id: section.id },
        data: { summary },
      });
    });

    await prisma.paper.update({
      where: { id: paperId },
      data: {
        status: "READY",
        title: title.trim().slice(0, 300) || "Untitled paper",
        abstract: abstract.trim(),
        pageCount: parsed.pageCount,
      },
    });
  } catch (err) {
    console.error(`Ingestion failed for paper ${paperId}:`, err);
    await prisma.paper
      .update({
        where: { id: paperId },
        data: {
          status: "FAILED",
          error: err instanceof Error ? err.message.slice(0, 500) : "Unknown error",
        },
      })
      .catch(() => {});
  }
}

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (item) await fn(item);
    }
  });
  await Promise.all(workers);
}

/** Collision-safe id matching Prisma's cuid shape closely enough for PKs. */
function cuidLike(): string {
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `c${Date.now().toString(36)}${rand()}${rand()}`.slice(0, 25);
}

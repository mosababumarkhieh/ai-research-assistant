import { prisma } from "@/lib/prisma";
import { embedQuery, toVectorLiteral } from "@/lib/embeddings";

export interface RetrievedChunk {
  id: string;
  paperId: string;
  paperTitle: string;
  sectionTitle: string | null;
  page: number | null;
  content: string;
  similarity: number;
}

/**
 * Cosine-similarity retrieval over pgvector, scoped to the given papers.
 * Uses `<=>` (cosine distance); similarity = 1 - distance.
 */
export async function retrieveChunks(opts: {
  query: string;
  paperIds: string[];
  userId: string;
  topK?: number;
  minSimilarity?: number;
}): Promise<RetrievedChunk[]> {
  const { query, paperIds, userId, topK = 8, minSimilarity = 0.15 } = opts;
  if (paperIds.length === 0) return [];

  const vector = toVectorLiteral(await embedQuery(query));

  // userId join guards against retrieving another user's documents even if
  // paper ids leak; paperIds are additionally validated by callers.
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      paperId: string;
      paperTitle: string;
      sectionTitle: string | null;
      page: number | null;
      content: string;
      similarity: number;
    }>
  >`
    SELECT
      c."id",
      c."paperId",
      p."title"   AS "paperTitle",
      s."title"   AS "sectionTitle",
      c."page",
      c."content",
      1 - (c."embedding" <=> ${vector}::vector) AS "similarity"
    FROM "Chunk" c
    JOIN "Paper" p ON p."id" = c."paperId"
    LEFT JOIN "Section" s ON s."id" = c."sectionId"
    WHERE c."paperId" = ANY(${paperIds})
      AND p."userId" = ${userId}
      AND c."embedding" IS NOT NULL
    ORDER BY c."embedding" <=> ${vector}::vector
    LIMIT ${topK}
  `;

  return rows.filter((r) => r.similarity >= minSimilarity);
}

export interface Citation {
  n: number;
  paperId: string;
  paperTitle: string;
  chunkId: string;
  page: number | null;
  sectionTitle: string | null;
  snippet: string;
}

/** Number retrieved chunks [1..n] and build the context block + citation map. */
export function buildContext(chunks: RetrievedChunk[]): {
  contextBlock: string;
  citations: Citation[];
} {
  const citations: Citation[] = chunks.map((c, i) => ({
    n: i + 1,
    paperId: c.paperId,
    paperTitle: c.paperTitle,
    chunkId: c.id,
    page: c.page,
    sectionTitle: c.sectionTitle,
    snippet: c.content.slice(0, 240),
  }));

  const contextBlock = chunks
    .map((c, i) => {
      const where = [
        c.paperTitle,
        c.sectionTitle ? `§ ${c.sectionTitle}` : null,
        c.page ? `p. ${c.page}` : null,
      ]
        .filter(Boolean)
        .join(", ");
      return `[${i + 1}] (${where})\n${c.content}`;
    })
    .join("\n\n---\n\n");

  return { contextBlock, citations };
}

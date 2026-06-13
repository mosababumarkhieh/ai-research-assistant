/**
 * Token-approximate chunking with overlap, sentence-boundary aware.
 * ~4 chars per token; targets 500-token chunks with 80-token overlap,
 * a well-tested balance for scientific-paper RAG.
 */
export interface TextChunk {
  content: string;
  index: number;
}

const TARGET_CHARS = 2000;
const OVERLAP_CHARS = 320;
const MIN_CHARS = 200;

export function chunkText(text: string): TextChunk[] {
  const sentences = splitSentences(text);
  const chunks: TextChunk[] = [];
  let buf = "";

  const flush = () => {
    const trimmed = buf.trim();
    if (trimmed.length >= MIN_CHARS) {
      chunks.push({ content: trimmed, index: chunks.length });
    } else if (trimmed.length > 0 && chunks.length > 0) {
      chunks[chunks.length - 1].content += "\n" + trimmed;
    } else if (trimmed.length > 0) {
      chunks.push({ content: trimmed, index: 0 });
    }
  };

  for (const s of sentences) {
    if (buf.length + s.length > TARGET_CHARS && buf.length > 0) {
      flush();
      buf = buf.slice(Math.max(0, buf.length - OVERLAP_CHARS));
    }
    buf += (buf ? " " : "") + s;
  }
  flush();
  return chunks;
}

function splitSentences(text: string): string[] {
  // Protect common scientific abbreviations from naive splitting.
  const protectedText = text.replace(
    /\b(e\.g|i\.e|et al|cf|vs|Fig|Eq|approx|resp)\./g,
    "$1<DOT>"
  );
  return protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z(])/)
    .map((s) => s.replace(/<DOT>/g, ".").trim())
    .filter(Boolean);
}

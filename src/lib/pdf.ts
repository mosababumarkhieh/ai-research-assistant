import { extractText, getDocumentProxy } from "unpdf";

export interface ParsedPdf {
  pageCount: number;
  /** Full text per page, in order. */
  pages: string[];
  fullText: string;
}

export async function parsePdf(buffer: Buffer): Promise<ParsedPdf> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const pages = (text as string[]).map(normalizeWhitespace);
  return {
    pageCount: totalPages,
    pages,
    fullText: pages.join("\n\n"),
  };
}

function normalizeWhitespace(s: string): string {
  return s
    .replace(/\u0000/g, "")
    .replace(/-\n(?=[a-z])/g, "") // de-hyphenate line-broken words
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------- Section detection ----------

export interface DetectedSection {
  title: string;
  content: string;
  startPage: number;
}

const SECTION_PATTERNS: RegExp[] = [
  // "1. Introduction", "2 Related Work", "3.1 Method"
  /^(\d+(?:\.\d+)*)\s*\.?\s+([A-Z][A-Za-z][^\n]{1,80})$/,
  // ALL-CAPS or Title Case standard headings
  /^(ABSTRACT|INTRODUCTION|BACKGROUND|RELATED WORK|METHODS?|METHODOLOGY|MATERIALS AND METHODS|EXPERIMENTS?|RESULTS(?: AND DISCUSSION)?|DISCUSSION|EVALUATION|CONCLUSIONS?|ACKNOWLEDGE?MENTS?|REFERENCES|APPENDIX(?:\s+[A-Z])?|LIMITATIONS|FUTURE WORK)$/i,
];

/**
 * Heuristic section splitter for scientific papers.
 * Works on line boundaries across all pages; falls back to a single
 * "Full text" section when no headings are found.
 */
export function detectSections(pages: string[]): DetectedSection[] {
  type Mark = { title: string; page: number; lineStart: number };
  const lines: { text: string; page: number }[] = [];
  pages.forEach((p, pi) =>
    p.split("\n").forEach((l) => lines.push({ text: l.trim(), page: pi + 1 }))
  );

  const marks: Mark[] = [];
  lines.forEach((l, i) => {
    if (l.text.length === 0 || l.text.length > 90) return;
    for (const re of SECTION_PATTERNS) {
      const m = l.text.match(re);
      if (m) {
        const title =
          m.length >= 3 ? `${m[1]} ${m[2]}`.trim() : titleCase(m[0]);
        // Avoid false positives like inline "1. We show that..." sentences
        if (/[.,;]$/.test(l.text)) return;
        marks.push({ title, page: l.page, lineStart: i });
        return;
      }
    }
  });

  if (marks.length < 2) {
    return [
      {
        title: "Full text",
        content: lines.map((l) => l.text).join("\n"),
        startPage: 1,
      },
    ];
  }

  const sections: DetectedSection[] = [];
  // Preamble before the first heading (title page / abstract block)
  if (marks[0].lineStart > 3) {
    sections.push({
      title: "Front matter",
      content: joinLines(lines, 0, marks[0].lineStart),
      startPage: 1,
    });
  }
  marks.forEach((mark, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].lineStart : lines.length;
    const content = joinLines(lines, mark.lineStart + 1, end);
    if (content.length > 40) {
      sections.push({ title: mark.title, content, startPage: mark.page });
    }
  });
  return sections;
}

function joinLines(
  lines: { text: string }[],
  start: number,
  end: number
): string {
  return lines
    .slice(start, end)
    .map((l) => l.text)
    .join("\n")
    .trim();
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bAnd\b/g, "and");
}

// ---------- Figure / table caption extraction ----------

export interface DetectedFigure {
  label: string;
  caption: string;
  context: string;
  page: number;
}

const CAPTION_RE =
  /\b((?:Figure|Fig\.?|Table)\s+(\d+[a-z]?))\s*[:.]?\s+([A-Z][^\n]{10,400})/g;

export function detectFigures(pages: string[]): DetectedFigure[] {
  const seen = new Set<string>();
  const figures: DetectedFigure[] = [];

  pages.forEach((pageText, pi) => {
    for (const m of pageText.matchAll(CAPTION_RE)) {
      const label = m[1].replace(/^Fig\.?\s/, "Figure ").trim();
      const key = label.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key)) continue; // first occurrence ≈ the caption itself
      seen.add(key);

      const idx = m.index ?? 0;
      const context = pageText
        .slice(Math.max(0, idx - 600), Math.min(pageText.length, idx + 900))
        .trim();

      figures.push({
        label,
        caption: m[3].split("\n")[0].trim(),
        context,
        page: pi + 1,
      });
    }
  });

  return figures.slice(0, 40);
}

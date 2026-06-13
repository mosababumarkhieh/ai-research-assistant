import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth";
import { ingestPaper } from "@/lib/ingest";
import { parsePdf } from "@/lib/pdf";
import { MAX_UPLOAD_MB, MAX_PDF_PAGES } from "@/lib/limits";

export const maxDuration = 300; // ingestion can take a few minutes on long papers

/** GET /api/papers — list the current user's papers. */
export async function GET() {
  try {
    const userId = await requireUserId();
    const papers = await prisma.paper.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        filename: true,
        status: true,
        error: true,
        pageCount: true,
        abstract: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ papers });
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }
}

/** POST /api/papers — multipart upload of one PDF. */
export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();

    const maxBytes = MAX_UPLOAD_MB * 1024 * 1024;
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "Only PDF files are supported." }, { status: 415 });
    }
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File exceeds the ${MAX_UPLOAD_MB} MB limit.` },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parsePdf(buffer);
    if (parsed.pageCount > MAX_PDF_PAGES) {
      return NextResponse.json(
        { error: `File exceeds the ${MAX_PDF_PAGES} page limit.` },
        { status: 413 }
      );
    }

    const paper = await prisma.paper.create({
      data: {
        userId,
        title: file.name.replace(/\.pdf$/i, ""),
        filename: file.name,
        status: "PROCESSING",
      },
    });

    // Fire-and-forget ingestion. Status is polled by the client.
    // Swap for a queue worker under heavy load — see lib/ingest.ts.
    void ingestPaper(paper.id, buffer, parsed);

    return NextResponse.json({ paper }, { status: 202 });
  } catch (res) {
    if (res instanceof Response) return res;
    console.error(res);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

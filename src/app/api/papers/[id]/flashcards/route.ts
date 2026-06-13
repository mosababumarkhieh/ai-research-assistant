import { NextRequest } from "next/server";
import { FLASHCARDS_SYSTEM } from "@/lib/prompts";
import { generateArtifact, readRegenerateFlag } from "../_generate";

export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return generateArtifact({
    paperId: params.id,
    type: "FLASHCARDS",
    system: FLASHCARDS_SYSTEM,
    regenerate: await readRegenerateFlag(req),
  });
}

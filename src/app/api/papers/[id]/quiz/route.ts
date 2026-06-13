import { NextRequest } from "next/server";
import { QUIZ_SYSTEM } from "@/lib/prompts";
import { generateArtifact, readRegenerateFlag } from "../_generate";

export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return generateArtifact({
    paperId: params.id,
    type: "QUIZ",
    system: QUIZ_SYSTEM,
    regenerate: await readRegenerateFlag(req),
  });
}

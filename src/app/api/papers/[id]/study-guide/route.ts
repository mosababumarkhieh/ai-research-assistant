import { NextRequest } from "next/server";
import { STUDY_GUIDE_SYSTEM } from "@/lib/prompts";
import { generateArtifact, readRegenerateFlag } from "../_generate";

export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return generateArtifact({
    paperId: params.id,
    type: "STUDY_GUIDE",
    system: STUDY_GUIDE_SYSTEM,
    regenerate: await readRegenerateFlag(req),
  });
}

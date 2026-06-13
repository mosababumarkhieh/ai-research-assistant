export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 15);
export const MAX_PDF_PAGES = Number(process.env.MAX_PDF_PAGES ?? 40);
export const SUMMARY_MODEL = process.env.OPENAI_SUMMARY_MODEL ?? "gpt-4o-mini";
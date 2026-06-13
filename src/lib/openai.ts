import OpenAI from "openai";

export const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o";
export const EMBEDDING_MODEL =
  process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
export const EMBEDDING_DIM = 1536;

/** Chat completion that must return JSON matching a caller-validated shape. */
export async function jsonCompletion<T>(opts: {
  system: string;
  user: string;
  maxTokens?: number;
  model?: string;
}): Promise<T> {
  const res = await openai.chat.completions.create({
    model: opts.model ?? CHAT_MODEL,
    response_format: { type: "json_object" },
    max_tokens: opts.maxTokens ?? 3000,
    temperature: 0.3,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });
  const text = res.choices[0]?.message?.content ?? "{}";
  return JSON.parse(text) as T;
}

export async function textCompletion(opts: {
  system: string;
  user: string;
  maxTokens?: number;
  model?: string;
}): Promise<string> {
  const res = await openai.chat.completions.create({
    model: opts.model ?? CHAT_MODEL,
    max_tokens: opts.maxTokens ?? 1500,
    temperature: 0.3,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });
  return res.choices[0]?.message?.content ?? "";
}

# Margins — AI Research Assistant

Full-stack RAG application for studying scientific papers. Upload PDFs and get:

- **Text extraction** with section detection tuned for paper structure
- **Section-by-section summaries**
- **Figure & table explanations** (caption + referencing-context grounded)
- **Study guides, flashcards, and quizzes** (cached, regenerable)
- **Cited question-answering** across one or many papers, with conversation history

**Stack:** Next.js 14 (App Router) · TypeScript · PostgreSQL + pgvector · Prisma · OpenAI API · Auth.js (NextAuth v5) · Tailwind CSS

---

## Quick start (local)

Requirements: Node 20+, Docker (for Postgres), an OpenAI API key.

```bash
# 1. Start PostgreSQL with pgvector
docker compose up -d db

# 2. Configure environment
cp .env.example .env        # then fill in OPENAI_API_KEY and AUTH_SECRET
# generate a secret: openssl rand -base64 32

# 3. Install and migrate
npm install
npx prisma migrate dev      # applies pgvector extension + schema

# 4. Run
npm run dev                 # http://localhost:3000
```

Create an account at `/register`, upload a PDF on the dashboard, and the
ingestion pipeline runs automatically (status badge flips from *processing*
to *ready*).

## Run everything in Docker

```bash
OPENAI_API_KEY=sk-... AUTH_SECRET=$(openssl rand -base64 32) docker compose up --build
# then, once: docker compose exec app npx prisma migrate deploy
```

---

## Architecture

### Ingestion pipeline (`src/lib/ingest.ts`)

```
PDF upload ──▶ unpdf text extraction (per page)
           ──▶ heuristic section detection (numbered + standard headings)
           ──▶ sentence-aware chunking (~500 tokens, 80-token overlap)
           ──▶ OpenAI embeddings (text-embedding-3-small, 1536-d)
           ──▶ pgvector storage (raw SQL inserts)
           ──▶ figure/table caption extraction + referencing context
           ──▶ per-section summaries (bounded concurrency)
           ──▶ Paper.status = READY
```

Runs fire-and-forget after upload; the client polls `Paper.status`. The
pipeline is a single self-contained function so moving it to a queue worker
(BullMQ, Inngest, SQS) under heavier load only changes the call site.

### Retrieval-augmented chat (`src/app/api/chat/route.ts`)

1. The retrieval query is conditioned on the last few conversation turns so
   follow-ups ("what about its limitations?") retrieve correctly.
2. Top-8 chunks by cosine similarity (`<=>` operator) scoped to the
   conversation's papers **and** the authenticated user.
3. Chunks are numbered `[1]..[n]` in the prompt; the model is instructed to
   cite every claim. The stream is SSE:
   `sources` → `token`* → `done`.
4. Only citations the model actually used are persisted with the message;
   the UI renders them as expandable superscript chips showing the exact
   source passage, section, and page.

### Vector search

pgvector lives inside the same PostgreSQL instance Prisma manages — no
second datastore to operate. The `Chunk.embedding` column is
`vector(1536)` (Prisma `Unsupported` type) and queried via `$queryRaw`.
Exact scan is fast below ~50k chunks; beyond that, create the ANN index:

```sql
CREATE INDEX chunk_embedding_idx ON "Chunk" USING hnsw (embedding vector_cosine_ops);
```

### Data model (Prisma)

`User → Paper → Section → Chunk(embedding)` plus `Figure`, cached
`Artifact` (study guide / flashcards / quiz, unique per paper+type), and
`Conversation ↔ Paper` (many-to-many) with `Message.citations` JSON.

### Auth

Auth.js v5 credentials provider, bcrypt (cost 12), JWT sessions. The
middleware uses an Edge-safe config split (`lib/auth.config.ts`) so Prisma
never enters the Edge bundle. Every API route resolves the session and
scopes queries by `userId`; the vector search additionally joins on
`Paper.userId` as defense in depth.

---

## Production deployment

**Vercel + Neon Postgres + pgvector:**

1. Push the project to GitHub.
   `git add . && git commit -m "Prepare Vercel deployment" && git push -u origin main`
2. Create a Neon database, copy the connection string, and set it as `DATABASE_URL`.
3. In Neon, run:

   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

4. In Vercel, import the GitHub repository.
5. Set the build command to `npm run vercel-build` so Prisma migrations run during deployment.
6. Add these Vercel environment variables:
   - `DATABASE_URL`
   - `OPENAI_API_KEY`
   - `AUTH_SECRET`
   - `AUTH_TRUST_HOST=true`
   - `NEXT_PUBLIC_APP_URL=https://<your-vercel-domain>`
   - `MAX_UPLOAD_MB=15`
   - `MAX_PDF_PAGES=40`
   - `OPENAI_SUMMARY_MODEL=gpt-4o-mini`
7. After the first deployment, run production migrations any time the schema changes:

   ```bash
   npx prisma migrate deploy
   ```

8. If you want to keep ingestion lightweight for a demo, leave the default limits in place: 15 MB uploads, 40-page PDFs, and single-worker summary generation.

The app also keeps the long-running ingestion route isolated from the Edge bundle,
which is important for Prisma on Vercel.

**Any container host (Fly.io, Railway, ECS, k8s):** the included
`Dockerfile` builds a standalone Next.js image; run
`npx prisma migrate deploy` as a release command.

### Hardening checklist before launch

- [ ] Move ingestion + artifact generation to a background queue
- [ ] Add rate limiting on `/api/chat` and `/api/papers` (e.g. Upstash Ratelimit)
- [ ] Store original PDFs in object storage (S3/R2) if re-processing or
      download is needed — currently only extracted text is kept
- [ ] Create the HNSW index once chunk volume grows
- [ ] Set up error monitoring (Sentry) and OpenAI usage alerts
- [ ] Add OCR (e.g. Tesseract or a vision-model pass) for scanned PDFs —
      the pipeline currently rejects image-only PDFs with a clear error

## Project layout

```
prisma/schema.prisma          data model (+ pgvector migration)
src/lib/                      pdf parsing, chunking, embeddings, retrieval,
                              ingestion pipeline, prompts, auth, OpenAI client
src/app/api/                  REST + SSE endpoints (papers, artifacts,
                              conversations, chat, auth)
src/app/(auth)/               login / register
src/app/(app)/                dashboard, paper detail (tabs), chat
src/components/               CitedText, Flashcards, Quiz, StudyGuide, badges
```

-- Enable pgvector (requires the extension to be installed on the server,
-- e.g. the pgvector/pgvector Docker image, Neon, Supabase, or RDS w/ pgvector)
CREATE EXTENSION IF NOT EXISTS vector;

-- Prisma manages the rest of the schema via `prisma migrate dev`.
-- After tables exist, create an ANN index for fast similarity search:
--   (run once chunk count grows; exact scan is fine below ~50k chunks)
-- CREATE INDEX chunk_embedding_idx ON "Chunk"
--   USING hnsw (embedding vector_cosine_ops);

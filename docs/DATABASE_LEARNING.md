# MANN — PostgreSQL Learning & Future Database Guide

> **Milestone 0.1 Status:** PostgreSQL is **not** installed, configured, or connected yet.
> This guide documents the database concepts and design patterns MANN will adopt when persistence is introduced in upcoming milestones.

---

## 1. Why PostgreSQL for MANN?

MANN combines structured metadata (music tags, document revisions, vault notes), relationships (playlists containing tracks, notes linked to tags), and search. **PostgreSQL** is a strong long-term fit because it provides:

- **ACID Transactions:** Related writes succeed or fail together (for example, creating a note and attaching its tags).
- **Rich Data Types:** Native `UUID`, `TIMESTAMPTZ`, `JSONB` (for flexible module preferences), and arrays.
- **Built-in Full-Text Search:** `tsvector` and `GIN` indexes let Knowledge Vault and MANN Write search fast without running a separate search engine.
- **Strict Constraints:** Foreign keys, `NOT NULL`, and `CHECK` constraints prevent orphaned or malformed records at the database layer.

---

## 2. Core Database Concepts Applied to MANN

### A. Primary Keys (`UUID` vs `BIGINT`)
Every table row needs a unique identifier:
- `UUID` (`gen_random_uuid()`) works well when IDs are generated safely without revealing item counts.
- `BIGINT GENERATED ALWAYS AS IDENTITY` offers compact sequential integer keys.
In MANN, using `UUID` for user-facing items (`tracks`, `documents`, `notes`) gives clean, collision-free URLs like `/write/550e8400-...`.

### B. Storing Files on Disk vs Metadata in PostgreSQL
**Rule of thumb:** Do **not** store large binary files (MP3/FLAC songs, PDFs, high-res images) directly inside PostgreSQL `BYTEA` columns.
Instead:
1. Store the binary file inside `data/uploads/<module>/` with a safe generated filename.
2. Store a lightweight metadata row in PostgreSQL containing:
   - `storage_path` (relative path under `data/uploads/`)
   - `original_filename`, `mime_type`, `byte_size`
   - `sha256_hash` (for deduplication or integrity checks)
   - Module-specific attributes (e.g., `duration_seconds` for audio, `page_count` for PDFs, `width` / `height` for images).

This keeps database backups fast and avoids bloating memory buffers while still allowing instant SQL filtering and sorting.

### C. Relationships & Join Tables (Normalization)
Consider **MANN Music** playlists or **Knowledge Vault** tags:
- One note can have many tags, and one tag can belong to many notes (**many-to-many**).
- Instead of storing comma-separated strings like `"react,sql"`, relational databases use a **join table**:
  - `notes (id, title, body, created_at)`
  - `tags (id, name UNIQUE)`
  - `note_tags (note_id REFERENCES notes(id) ON DELETE CASCADE, tag_id REFERENCES tags(id) ON DELETE CASCADE, PRIMARY KEY (note_id, tag_id))`
- If a note is deleted, `ON DELETE CASCADE` automatically cleans up its rows in `note_tags`.

### D. Indexes
Without an index, PostgreSQL scans an entire table row-by-row (`Sequential Scan`). Indexes speed up common queries:
- **B-Tree Index (Default):** Great for exact lookups, sorting (`ORDER BY updated_at DESC`), and foreign keys (`CREATE INDEX idx_tracks_album ON tracks(album);`).
- **GIN Index:** Ideal for `JSONB` columns and full-text search vectors (`tsvector`) inside Knowledge Vault.

### E. Transactions
When an operation performs multiple steps—such as saving a document update and recording a revision snapshot—wrap them in a SQL transaction (`BEGIN` ... `COMMIT`, or `ROLLBACK` on error) so partial updates never corrupt state.

### F. Connection Pooling (`pg.Pool`)
Opening a brand-new TCP + TLS + authentication connection to PostgreSQL on every HTTP request is slow. In Node.js, `backend/src/database/` will maintain a single shared **connection pool** (`pg.Pool`) that reuses open database connections across concurrent API requests and closes cleanly during `SIGINT`/`SIGTERM` shutdown.

### G. Migrations (Evolving Schema Safely)
Never edit database tables ad-hoc without tracking changes. Each schema change should be a numbered, forward-only SQL migration file stored in `backend/src/database/migrations/`:

```text
001_initial_workspace_metadata.sql
002_music_library_tables.sql
003_knowledge_vault_notes_and_tags.sql
```

A small `schema_migrations` table records which files have already run so any machine starts up identically.

---

## 3. Conceptual Future Schema Sketches

*(Illustrative SQL for learning only — not executed in Milestone 0.1.)*

```sql
-- Future MANN Music metadata
CREATE TABLE tracks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  artist          TEXT NOT NULL DEFAULT 'Unknown Artist',
  album           TEXT,
  duration_ms     INTEGER CHECK (duration_ms >= 0),
  storage_path    TEXT NOT NULL UNIQUE,
  mime_type       TEXT NOT NULL,
  byte_size       BIGINT NOT NULL CHECK (byte_size > 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Future Knowledge Vault notes
CREATE TABLE vault_notes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  content_md      TEXT NOT NULL DEFAULT '',
  search_vector   TSVECTOR GENERATED ALWAYS AS (
                    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content_md, ''))
                  ) STORED,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vault_notes_search ON vault_notes USING GIN (search_vector);

-- Future MANN Write documents
CREATE TABLE write_documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  body            TEXT NOT NULL DEFAULT '',
  word_count      INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 4. Planned Backend Integration Pattern

When PostgreSQL is introduced later:

1. `backend/src/config/env.ts` adds `DATABASE_URL` validation.
2. `backend/src/database/index.ts` creates and exports the `Pool` instance plus a `checkDatabaseHealth()` query (`SELECT 1`).
3. `/api/health` updates `database.configured` to `true` and verifies connectivity.
4. Each feature module under `backend/src/modules/<feature>/` keeps SQL inside `<feature>.repository.ts`, leaving controllers and HTTP routes clean and testable.

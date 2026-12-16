# Backend Feature Modules

This directory is reserved for MANN's feature-based backend modules inside the modular monolith.

No domain APIs are implemented in **Milestone 0.1** (only `/api/health` is active).

## Planned Module Directories

When a feature milestone begins, add a self-contained folder here:

- `music/` — track metadata, library indexing, playlists, stream serving
- `pdf-studio/` — PDF inspection, split/merge/extract operations
- `image-studio/` — image optimization, conversions, metadata inspection
- `knowledge-vault/` — structured notes, tags, backlinks, search
- `mann-write/` — document storage, revisions, export
- `utilities/` — lightweight personal developer and productivity tools

## Internal Pattern Per Module

Each module should keep its boundaries clear:

```text
modules/<feature>/
  <feature>.routes.ts       # Express Router definitions
  <feature>.controller.ts   # HTTP request validation & response mapping
  <feature>.service.ts      # Business logic & file-system orchestration
  <feature>.repository.ts   # PostgreSQL queries (introduced when DB is added)
  <feature>.types.ts        # Shared TypeScript interfaces / DTOs
```

Routers exported by each module are mounted centrally in `backend/src/routes/index.ts`.

# MANN — System Architecture

This document explains how MANN is structured in Milestone 0.1 and how future modules plug into the codebase without refactoring the foundation.

---

## 1. Architectural Style: Modular Monolith

MANN separates **frontend** and **backend** into two independent TypeScript applications inside a single repository (`npm` workspaces):

- **Single repository, clear boundaries:** Frontend UI and backend API are decoupled over HTTP/JSON, yet versioned and started together from the root `package.json`.
- **Feature-based modules:** Each productivity domain (`music`, `pdf-studio`, `image-studio`, `knowledge-vault`, `mann-write`, `utilities`) owns its own module folder rather than scattering code across generic `pages/` or `controllers/` catch-all directories.
- **Why not microservices?** For a single-user personal productivity system, microservices add network overhead, duplicated build tooling, and complex deployment without benefit. A modular monolith keeps strict internal boundaries while staying fast to develop and easy to reason about.

---

## 2. Directory Responsibilities

### Frontend (`frontend/src/`)

| Folder / File | Purpose |
| --- | --- |
| `app/App.tsx` | Top-level composition: `AppProviders` wrapping `BrowserRouter` and `AppRoutes` |
| `app/providers/` | Global React contexts (including `AudioPlayerContext` prepared for persistent playback) |
| `app/routes/` | Declarative React Router table (`AppRoutes.tsx`) and `NotFoundPage.tsx` |
| `components/common/` | Reusable domain-agnostic primitives (`MannLogo`, `Card`, `Badge`, `PageHeader`, `ModuleWorkspace`) |
| `components/layout/` | Persistent shell components (`AppShell`, `GlobalHeader`, `Sidebar`, `GlobalFooter`, `AudioDockSlot`) |
| `lib/` | Shared utilities (`api.ts` fetch wrapper, `navigation.ts` module metadata registry) |
| `modules/` | Feature workspaces (`dashboard`, `music`, `pdf-studio`, `image-studio`, `knowledge-vault`, `mann-write`, `utilities`, `settings`) |
| `styles/` | Tailwind CSS v4 entry (`index.css`) and design token definitions (`tokens.css`) |

### Backend (`backend/src/`)

| Folder / File | Purpose |
| --- | --- |
| `config/env.ts` | Loads `.env` safely and exports a frozen, validated `env` object (`HOST`, `PORT`, `CORS_ORIGIN`) |
| `middleware/` | Cross-cutting HTTP middleware: `requestLogger`, `notFoundHandler`, `errorHandler` (`AppError`) |
| `routes/` | Central REST API router (`index.ts`) mounting `/api/health` (`health.routes.ts`) |
| `modules/` | Reserved root for future feature modules (`routes`, `controller`, `service`, `repository`, `types`) |
| `database/` | Placeholder for future PostgreSQL pool, migrations, and query helpers |
| `app.ts` | Builds and configures the Express 5 `Express` instance without opening a port |
| `server.ts` | Binds the HTTP server to `127.0.0.1:3001` and handles `SIGINT`/`SIGTERM` shutdown |

### Data (`data/uploads/`)

Local disk storage directories (`music/`, `images/`, `documents/`) reserved for future file processing modules. `.gitignore` keeps the empty directory placeholders (`.gitkeep`) while excluding all actual uploaded media and documents from Git.

---

## 3. Application Shell & Persistent Music Player Readiness

A key architectural constraint in MANN is **cross-route audio persistence**: when a user starts a track in `MANN Music` (`/music`) and navigates to `MANN Write` (`/write`), playback must continue uninterrupted.

Milestone 0.1 prepares two clean structural seams so this requires **zero layout refactoring** later:

1. **Provider Above Router (`frontend/src/app/App.tsx`):**
   `AppProviders` wraps `BrowserRouter` and holds `AudioPlayerProvider`. Because `AudioPlayerProvider` never unmounts during route transitions, future HTML5 `<audio>` state, queue state, and playback controls remain alive across every page.
2. **Layout Dock Slot (`frontend/src/components/layout/AudioDockSlot.tsx`):**
   `AppShell` mounts `<AudioDockSlot />` at the bottom of the viewport flex column outside `<main>` and `<GlobalFooter />`. In Milestone 0.1, `AudioDockSlot` returns `null` (rendering no fake player bar). Once `AudioPlayerProvider` exposes an active track, `AudioDockSlot` renders the compact player dock without overlapping footer content or changing any module page.

---

## 4. Frontend / Backend Communication

```text
Browser (http://127.0.0.1:5173)
  │
  │  fetch('/api/health')
  ▼
Vite Dev Server (127.0.0.1:5173)
  │  Proxy rule: '/api' -> 'http://127.0.0.1:3001'
  ▼
Express 5 Backend (127.0.0.1:3001)
  │
  ├─► cors() + express.json() + requestLogger
  ├─► apiRouter ('/api') -> healthRouter ('/health') -> 200 JSON
  └─► notFoundHandler -> errorHandler (centralised JSON errors)
```

### Why Proxy `/api` in Development?

1. Frontend code calls relative paths like `/api/health` via `frontend/src/lib/api.ts`, avoiding hardcoded ports inside React components.
2. Requests stay same-origin from the browser's perspective during local development, simplifying future cookies or headers.
3. Express also configures `cors()` using `CORS_ORIGIN` so direct cross-origin requests from `http://127.0.0.1:5173` or `http://localhost:5173` succeed cleanly when needed.

### Express 5 Centralised Error Handling

- Operational errors throw or forward `new AppError(statusCode, code, message, details)`.
- Unmatched routes pass through `notFoundHandler`, which creates a `404 ROUTE_NOT_FOUND` `AppError`.
- **Express 5 advantage:** Rejected Promises returned by `async` route handlers automatically flow into `errorHandler` without needing manual `try/catch` boilerplate in every route.
- Every error returns a uniform JSON envelope:

```json
{
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Endpoint not found: GET /api/unknown",
    "statusCode": 404
  },
  "path": "/api/unknown",
  "timestamp": "2026-12-15T14:32:48.434Z"
}
```

---

## 5. How Future Modules Plug In

To implement a module (for example, `MANN Write`) in a future milestone:

1. **Backend (`backend/src/modules/mann-write/`):**
   - Create `mann-write.types.ts`, `mann-write.service.ts`, `mann-write.controller.ts`, and `mann-write.routes.ts`.
   - Mount `mannWriteRouter` inside `backend/src/routes/index.ts` under `/write`.
2. **Frontend (`frontend/src/modules/mann-write/`):**
   - Add API calls inside the module (or shared `lib/` helpers) using `/api/write/...`.
   - Replace the placeholder `<ModuleWorkspace />` inside `MannWritePage.tsx` with the module's workspace UI, keeping `PageHeader` and `AppShell` navigation untouched.
3. **Database (`backend/src/database/` + `<module>.repository.ts`):**
   - Add versioned SQL migrations for the module's tables and keep SQL isolated inside `<module>.repository.ts`.

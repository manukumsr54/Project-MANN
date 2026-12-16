# MANN — Personal Digital Workspace

**Milestone:** `0.1` — Foundation & Application Shell

MANN is a long-term personal productivity workspace designed as a clean modular monolith. It starts as a cohesive shell housing six independent utility workspaces—and will grow incrementally into an integrated personal workspace with persistent storage, rich media tooling, and future intelligence capabilities.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router (declarative routing), Lucide React
- **Backend:** Node.js, Express 5, TypeScript, CORS, dotenv
- **Database (Planned):** PostgreSQL *(intentionally not installed or connected in Milestone 0.1)*
- **Package Management:** npm workspaces (`frontend` + `backend`)

---

## Prerequisites

- **Node.js** `22+` (verified with `v24.19.0`)
- **npm** `10+` (verified with `11.17.0`)

---

## Quickstart

Install all workspace dependencies from the repository root:

```bash
npm install
```

Optional: copy the backend environment template if you want custom local overrides:

```bash
cp backend/.env.example backend/.env
```

Start both backend and frontend concurrently:

```bash
npm run dev
```

Or run each application individually in separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

---

## Local Endpoints

| Surface | URL | Purpose |
| --- | --- | --- |
| Frontend App | `http://127.0.0.1:5173` | React application shell |
| Backend API | `http://127.0.0.1:3001` | Express 5 REST API |
| Health Check | `http://127.0.0.1:3001/api/health` | Backend readiness & metadata |
| Vite `/api` Proxy | `http://127.0.0.1:5173/api/health` | Proxied API access from frontend |

---

## Available Root Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts backend (`3001`) and frontend (`5173`) together |
| `npm run dev:backend` | Starts Express backend in watch mode (`tsx watch`) |
| `npm run dev:frontend` | Starts Vite dev server |
| `npm run typecheck` | Runs `tsc --noEmit` across both workspaces |
| `npm run build` | Compiles backend TypeScript and builds frontend production bundle |
| `npm run start:backend` | Runs compiled backend (`backend/dist/server.js`) |

---

## Project Structure

```text
Project-MANN/
  frontend/                 # React + TypeScript + Vite + Tailwind CSS v4 application
    src/
      app/                  # Root App, AppProviders (incl. AudioPlayerContext), AppRoutes
      components/           # Common UI primitives and shared AppShell layout components
      lib/                  # REST client helper and central module navigation registry
      modules/              # Dedicated workspace pages per feature module
      styles/               # Tailwind v4 setup and MANN design tokens
  backend/                  # Express 5 + TypeScript REST API foundation
    src/
      config/               # Typed environment configuration
      database/             # Future PostgreSQL integration placeholder
      middleware/           # Request logger, 404 handler, centralised error handler
      modules/              # Reserved directory for feature-based backend modules
      routes/               # Central API router and /api/health endpoint
      app.ts                # Express application assembly
      server.ts             # HTTP server binding (127.0.0.1:3001) & graceful shutdown
  data/
    uploads/                # Local gitignored storage directories (music, images, documents)
  docs/
    PROJECT_OVERVIEW.md     # Product vision, milestones, and module roadmap
    ARCHITECTURE.md         # System design, layout boundaries, and API communication
    DATABASE_LEARNING.md    # Conceptual PostgreSQL guide tailored to MANN
  package.json              # Root workspace scripts
```

---

## Documentation

- [Project Overview](docs/PROJECT_OVERVIEW.md) — Vision, module scope, and visual design principles
- [System Architecture](docs/ARCHITECTURE.md) — Modular monolith layout, routing, and frontend/backend flow
- [Database Learning Guide](docs/DATABASE_LEARNING.md) — Planned PostgreSQL concepts and schema design notes

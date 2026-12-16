# MANN — Project Overview

## 1. Product Vision

**MANN** is a personal digital workspace built to replace scattered single-purpose tabs, desktop utilities, and disconnected notes with one cohesive environment.

Rather than starting as an overwhelming all-in-one suite, MANN grows deliberately in milestones:

1. **Foundation & Application Shell (Milestone 0.1 — Current):**
   Establish the visual identity, navigation architecture, frontend workspace structure, Express 5 REST foundation, and documentation.
2. **Core Utility Modules (Upcoming Milestones):**
   Implement each independent utility cleanly inside its dedicated workspace.
3. **Persistence & Cross-Module Integration:**
   Introduce PostgreSQL for metadata, search, user preferences, and relational links across modules.
4. **Personal Intelligence Layer (Long-Term Vision):**
   Evolve toward memory, personal growth tracking, and context-aware assistant workflows built on top of clean structured user data.

---

## 2. Initial Utility Modules

| Module | Route | Planned Role |
| --- | --- | --- |
| **MANN Music** | `/music` | Local audio library browser, playlists, and a persistent mini-player across all routes |
| **PDF Studio** | `/pdf-studio` | Document inspection, splitting, merging, and page extraction |
| **Image Studio** | `/image-studio` | Resizing, format conversion, compression, and metadata cleanup |
| **Knowledge Vault** | `/knowledge-vault` | Structured personal notes, tags, references, and searchable memory |
| **MANN Write** | `/write` | Focused document editor for long-form writing and drafts |
| **Utility Shelf** | `/utilities` | Lightweight everyday helpers (converters, timers, formatters) |

Supporting routes:
- `/` — **Home Dashboard** summarizing MANN and linking directly to every workspace.
- `/settings` — **Settings & Diagnostics** displaying real backend `/api/health` connectivity and design tokens.

---

## 3. Milestone 0.1 Scope & Boundaries

Milestone 0.1 focuses strictly on **maintainable structure**, not premature feature demos:

- **Included:**
  - Consistent dark-first application shell (Header, Collapsible Sidebar, Main Content, Footer, reserved Audio Dock Slot).
  - Real declarative routing across every module workspace.
  - Honest empty workspace states without fake controls, dummy charts, or simulated playback.
  - Express 5 TypeScript backend with environment config, CORS, centralized error handling, and `GET /api/health`.
  - Vite `/api` proxy connecting frontend and backend cleanly in development.
- **Intentionally Deferred:**
  - PostgreSQL installation, connection pools, and database queries.
  - Audio playback logic, file uploads, PDF/image processing, note CRUD, authentication, and AI features.

---

## 4. Visual Identity Principles

MANN uses a calm, night-mode visual system combining deep forest greens, layered ocean-teal accents, and midnight neutrals:

- **Calm Night Canvas (`#0F1F17` & `#0F172A`):** Deep forest-black main canvas paired with midnight-slate top navigation keeps prolonged daily use comfortable.
- **Layered Surfaces (`#1E3A2E`, `#3D4337` & `#062C30`):** Separates primary interactive workspace cards from secondary panels and deep icon wells.
- **Restrained Teal Accents (`#0FA3A8`, `#0B6B6E`, `#2ED4C7`, `#82ECE4`):** Signals active navigation routes, focus states, and primary actions without excessive glow or unrelated colours.
- **Crisp Borders (`#3E5A3F`) & High-Contrast Type (`#D9FAF6` / `#C7CBB8`):** Preserves clear hierarchy across hero imagery and module workspaces.

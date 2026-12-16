# MANN Visual Design System

This document defines the centralised visual language, CSS architecture, and interaction rules for **MANN**.

---

## 1. Approved Colour Palette

All UI elements derive strictly from the official MANN palette (using CSS `color-mix()` for subtle translucent shades):

| Group | Hex | Role |
| --- | --- | --- |
| **Forest** | `#0F1F17` | Primary application canvas, sidebar background, primary button ink |
| **Forest** | `#1E3A2E` | Primary card surface, secondary button base, hover surface |
| **Forest** | `#3D4337` | Secondary/olive surface blend for tonal card variation |
| **Forest** | `#3E5A3F` | Subtle hairline borders and structural dividers |
| **Forest** | `#6B7F67` | Muted metadata, placeholders, footer copyright ink |
| **Forest** | `#C7CBB8` | Supporting body text and secondary icons |
| **Teal** | `#062C30` | Deep section wells, icon frames, subtle hero atmosphere |
| **Teal** | `#0B6B6E` | Muted active navigation background and secondary hover blend |
| **Teal** | `#0FA3A8` | Primary button action fill |
| **Teal** | `#2ED4C7` | Active dots, focus rings, button hover peak, interactive border accents |
| **Teal** | `#82ECE4` | Selective emphasis labels, cursor glow, icon illumination |
| **Teal** | `#D9FAF6` | Primary headings and high-contrast foreground text |
| **Midnight** | `#0F172A` | Header surface, input backgrounds, deep card blend |
| **Midnight** | `#22D3EE` | Occasional crisp active indicator detail |
| **Midnight** | `#EDE9FE` | Soft highlight accent for particles and hero display edge |

*(Muted red is permitted strictly for operational error alerts such as unreachable API health checks.)*

---

## 2. Typography Scale

Fluid typography uses `clamp()` in `frontend/src/styles/tokens.css` across `Inter` / system sans and `JetBrains Mono` / system mono:

| Role | Token / Class | Size Range | Weight |
| --- | --- | --- | --- |
| Hero Heading | `--text-hero` / `.mann-hero-title` | `34px–44px` (`clamp`) | `600` (`700` on MANN accent) |
| Section Heading | `--text-section` / `.mann-section-title` | `20px–24px` (`clamp`) | `600` |
| Card Heading | `--text-card` / `.mann-card-title` | `16px–18px` (`clamp`) | `600` |
| Body Copy | `--text-body` | `14px–15.2px` (`clamp`) | `400` |
| Supporting Labels | `--text-label` / `.mann-label-text` | `12px–13px` (`clamp`) | `500` |

---

## 3. Spacing System

| Scale Token | Value | Usage |
| --- | --- | --- |
| `--space-2xs` | `8px` | Tight inline icon-to-label gaps, compact shortcut chips |
| `--space-xs` | `12px` | Compact card/list padding, grid/flex gaps |
| `--space-sm` | `16px` | Standard card internal padding, module grid gap |
| `--space-md` | `24px` | Component group spacing, page padding |
| `--space-lg` | `32px` | Major vertical section separation on Dashboard |
| `--space-xl` | `40px` | Hero horizontal/vertical breathing room on wide viewports |

---

## 4. Component Surfaces, Borders & Shadows

- **Floating Smoked-Glass Header (`60px` desktop, `52px` mobile):** Sticky floating capsule (`.mann-header-glass` inside `.mann-header-frame`) using translucent dark midnight/teal smoked tint with `backdrop-filter: blur(16px) saturate(145%)` at rest, transitioning over `240ms` on scroll (`data-scrolled="true"`) to `blur(22px) saturate(165%)` with deeper smoked contrast, sharper specular border (`--border-glass-scrolled`), and ambient shadow so text remains legible over both Hero imagery and scrolled cards. Includes solid dark fallback when `backdrop-filter` is unsupported.
- **Refined Left Sidebar (`244px` desktop, `68px` collapsed):** Translucent floating charcoal-forest panel (`.mann-sidebar-panel`) with soft top-left deep-teal radial illumination, subtle `1px` specular top highlight, restrained hover lighting, and exclusive active-item emphasis (dark-teal gradient, thin glowing accent border, `2px` `#2ED4C7` edge bar, and subtle `#82ECE4` dot).
- **Cards:** Four intentional dark variations (`.mann-surface-primary`, `.mann-surface-midnight`, `.mann-surface-deep`, `.mann-surface-secondary`) with `color-mix()` hairline borders, subtle `::before` top sheen, and `@container` internal layout adaptation.
- **Background Imagery Hierarchy:**
  1. **Dashboard Hero:** `forest-canopy.jpg` aligned to the right (`68% 42%`), blended smoothly into `#0F1F17` via CSS `mask-image` + directional dark scrim while preserving natural forest greens.
  2. **Dashboard Lower Texture:** `forest-trail.jpg` heavily veiled beneath a 92–94% dark scrim (`.mann-subtle-backdrop`).
  3. **Utility Modules:** Predominantly solid dark `#0F1F17` / `#1E3A2E` working surfaces so tools remain distraction-free.

---

## 5. Hover, Motion & Signature Effects

- **Transitions:** `180–240ms` using `cubic-bezier(0.22, 1, 0.36, 1)` on `transform`, `opacity`, `border-color`, and `background-color` (avoiding continuous heavy shadow/blur animations).
- **Buttons:** Primary `#0B6B6E -> #0FA3A8 -> #2ED4C7` gradient shifts gently on hover with `-1.5px` lift; Secondary uses dark `#1E3A2E` fill shifting to muted `#0B6B6E` with teal border illumination; click applies subtle `scale(0.98)` feedback.
- **Cards:** `-2px` hover lift, subtle `#2ED4C7` border illumination, `::before` top sheen fade-in, and `.mann-icon-well` gentle `scale(1.04)`.
- **View Transitions:** Progressive enhancement (`document.startViewTransition` via `MannLink` when supported, cleanly scoped to `view-transition-name: mann-workspace`) with instant fallback.
- **Signature Effects:**
  - `AmbientParticles`: Low-density, subtle white/mint/aqua falling particles on a single Canvas (`z-[1]`), pausing automatically on hidden tab or `prefers-reduced-motion`.
  - `CustomCursor`: Crisp `8px` glowing teal pointer dot (`22px` halo) enabled strictly for fine desktop pointers, restoring native text cursor on inputs/selects and hiding on touch devices.
  - `ClickRippleOverlay`: Non-blocking `420ms` green/black circular ripple at click coordinates.

---

## 6. Responsive Rules

- **Wide Desktop (`1536x864`+):** `64px` sticky header, `248px` expanded sidebar, Hero + compact horizontal Quick Access + 3-column Workspaces grid visible seamlessly above/across the primary fold.
- **Laptop (`1280x800`):** Same balanced 3-column grid (or collapsible 64px rail), compact vertical proportions so Workspaces remain prominent.
- **Tablet (`md`):** 2-column Workspaces grid; adaptive navigation drawer below `lg` (`1024px`).
- **Mobile (`390x844`):** Single-column stacked grid, horizontal-wrapping compact Quick Access pills, adaptive slide-over drawer with `Escape` and auto-close on route change.

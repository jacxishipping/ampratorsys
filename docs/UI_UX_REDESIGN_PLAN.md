# UI/UX Fix — Complete Phased Plan

Goal: **fix the UI/UX of Amprator Shipping** to production-grade, WCAG 2.2 AA, responsive,
consistent quality **without changing business logic, APIs, Prisma, or auth** and **without
rebranding**. Built on the incumbent system (`PRODUCT.md`, `DESIGN.md`, `TEAM_DESIGN_SYSTEM_RULES.txt`).

## Skills applied

- **frontend-design** — distinctive but disciplined enterprise craft; restraint; real content.
- **ui-ux-pro-max** — design-system generation + 141 UX rules + stack guidance (searched; incumbent
  tokens win over generic suggestions). Priority order: Accessibility → Touch → Performance →
  Style → Layout → Typography → Animation → Forms → Navigation → Charts.
- **impeccable** — craft floor (contrast, depth, spacing, type, motion, states, browser surfaces,
  copy), operate-mode restraint, anti-pattern bans; verify rendered output; run `detect` once at end.
- **web-design-guidelines** — Vercel Web Interface Guidelines; terse `file:line` review on changed files.

## Principles

1. **Refine, don't redesign/rebrand.** Keep `#D4AF37` + light enterprise tokens + Inter/Urbanist.
2. **Tokens, not raw hex.** Fix contrast at the token + usage layer.
3. **One shared component.** Reuse `src/components/design-system/*`; remove page-level drift.
4. **A11y is not optional.** WCAG 2.2 AA everywhere; verify, don't assume.
5. **Verify rendered output.** Typecheck + lint + build + screenshot/detector per phase.
6. **Commit + push after every phase.** Each phase is independently shippable and revertible.

## Phase 0 — Discovery & plan (this doc)

- Audit existing `ui-ux-audit-report.md`, `agent-fix-prompt.md`, `TEAM_DESIGN_SYSTEM_RULES.txt`,
  `docs/DESIGN_SYSTEM.txt`, `src/app/globals.css`, `src/components/design-system/*`.
- Establish product truth (`PRODUCT.md`) + design system (`DESIGN.md`).
- Confirm baseline `tsc`, `eslint`, build. **Commit + push.**

## Phase 1 — Global tokens & CSS foundation

File: `src/app/globals.css`.
- Keep/confirm `--background`, `--panel`, `--border`, `--text-primary`, `--text-secondary`,
  `--accent-gold`, `--accent-gold-text`, semantic, density, radius tokens; dark-theme parity.
- Focus-visible ring; skip link; reduced-motion; mobile safeguards; **theme browser surfaces**
  (selection, caret, scrollbars, underline offset, `tabular-nums`, `scroll-margin-top`).
- Remove/neutralize leftover **dark-theme artifacts** on light surfaces; consistent easing/durations.
- Verify no raw `outline:none` without replacement. **Commit + push.**

## Phase 2 — Shared component library polish

`src/components/design-system/*` (+ `dashboard/DashboardSurface`).
- A11y: `aria-label`s, `aria-*`, `role`, keyboard, focus, `aria-live`, disabled/loading.
- Touch ≥44px; visible focus; no `outline-none` without replacement; `cursor-pointer`.
- Consistent variants/sizes; empty/loading/error states; `min-w-0`/truncation; `tabular-nums`.
- `PageHeader`, `StatsCard`, `StatusBadge`, `Table`, `Modal`, `Drawer`, `FormField`, `Button`,
  `JacxiButton`, `EmptyState`, `Skeleton`, `Toast`, `Tooltip`, `Breadcrumbs`. **Commit + push.**

## Phase 3 — Public / marketing surfaces

`src/components/sections/*`, `src/app/page.tsx`, `/services`, `/tracking`, `/auth/signin`.
- Header/Footer; hero; sections; forms. 
- Contrast: `#D4AF37` text → `--accent-gold-text`; `text-black/40` → `/60`+; fix `text-[#D4AF37]`.
- Heading order h1→h2→h3; `aria-label`s; touch targets; broken links; reduced motion; no overflow.
- Apply prior audit findings UI-001..UI-007. **Commit + push.**

## Phase 4 — Dashboard shell + key pages

`src/app/dashboard/*`, `src/components/dashboard/*`.
- `DashboardSurface`/`DashboardPanel`, dashboard `Header`/`Sidebar`, main `/dashboard`.
- Shipments / containers lists; `StatsCard`; tables; empty/loading; consistent toolbars; mobile.
- Keep Copilot/keyboard/RBAC intact. **Commit + push.**

## Phase 5 — WCAG 2.2 AA accessibility sweep

- Contrast audit on changed + key surfaces; gold-text token; labelled controls; `aria-live`;
  icon `aria-label`; `aria-hidden` decorative; `role`s; `scroll-margin-top`; focus order.
- `npm run lint` + review. **Commit + push.**

## Phase 6 — Responsive & mobile sweep

- 375/768/1024/1440; no horizontal scroll; safe-area; mobile drawer/bottom nav; responsive tables;
  44px targets; 16px inputs (no iOS zoom). **Commit + push.**

## Phase 7 — Verification

- `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- impeccable `detect --json --changed` (once, at end); web-design-guidelines review on changed files;
  ui-ux-pro-max pre-delivery checklist; reduced-motion + keyboard sanity; screenshot if tooling allows.
- Update `docs/DESIGN_SYSTEM.txt` + `ui-ux-audit-report.md` status. **Commit + push.**

## Out of scope

Business logic, API routes, Prisma schema/migrations, auth, copy facts, Copilot behavior, print styles,
and any rebrand (palette/type change). A11y/contrast fixes on copy are fine; factual copy is not changed.

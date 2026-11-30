# Design

## Direction

Clean enterprise light theme, precise, calm, operationally dense where needed.
**Refinement preserves** the incumbent system; this is not a rebrand. Spend precision in
scanability, contrast, spacing, and consistency, not in a new visual identity.

## Source of truth

1. `src/app/globals.css` — token + global layer (`:root`, `[data-theme="dark"]`, `.dark`)
2. `src/components/design-system/*` — canonical reusable components
3. `src/components/dashboard/DashboardSurface.tsx` + dashboard panels
4. `TEAM_DESIGN_SYSTEM_RULES.txt` + `docs/DESIGN_SYSTEM.txt` — team rules
5. `@jacxishippingorg/jx-ui-react` — underlying JXUI kit, wrapped by `Jacxi*` components

## Color tokens

- Background `#F9FAFB`; panel/card `#FFFFFF`; border `#E5E7EB`
- Text primary `#1C1C1E`; text secondary `#5F6368`
- **Accent gold `#D4AF37`** for primary actions, key highlights, focus, borders, icons.
  - **Gold TEXT on light uses `--accent-gold-text` `#6B5C17`** (≥4.5:1). Never `#D4AF37` as small text on light.
  - Gold ramp `--jx-accent-50..950`, `--jx-accent-*`.
- Success `#10B981` / `#D1FAE5` / `#047857`; Warning `#F59E0B` / `#FEF3C7` / `#B45309`;
  Error `#EF4444` / `#FEE2E2` / `#B91C1C`; Info `#3B82F6` / `#DBEAFE` / `#1D4ED8`
- A dark theme exists (`[data-theme="dark"]`, `.dark`); keep tokens in sync, don't hardcode light hexes.

Use tokens, not raw hex, in components. **No leftover dark-theme artifacts** on the light theme.

## Typography

- **Inter** (`--font-inter`) body; **Urbanist** (`--font-urbanist`) headings/display. `display: swap`.
- 16px base; body line-height ~1.5; readable measure ≤ ~75ch; `text-wrap: balance` on headings.
- Semibold page titles, clear separation from body. Sentence case. Uppercase micro-labels allowed
  for metadata/stat labels per team rules. `font-variant-numeric: tabular-nums` for data columns.
- No gradient text; emphasis via weight/size.

## Shape, spacing, elevation

- 4px spacing scale; 8/12/16/24/32/48 section rhythm; 16–24px standard padding; 8/12/16/24 gaps.
- Radii 12–16px panels/controls; pills only for small controls; card radius 12–16px.
- One elevation cue: border OR soft shadow (offset + blur), not both heavy. Soft shadows for hierarchy.
- Hover may lift slightly; resting states calm; no hard offset shadows.

## Interaction & states

- Every control has hover / `:focus-visible` / disabled / loading. Visible focus ring gold, 2px offset.
- Never `outline-none` without a focus replacement. `:focus-visible` over `:focus`.
- Min target 24×24px; 44×44px on mobile primary. `cursor-pointer`. Keyboard operable.
- Buttons `<button>`, navigation `<a>/<Link>`; no `div onClick`. `aria-label` on icon-only.
- States: empty, loading (skeleton/`Loading…`), error inline, async `aria-live="polite"`.
- `prefers-reduced-motion` disables/reduces animation. Animate transform/opacity only; no `transition: all`.
- Theme browser surfaces: selection, caret, scrollbars, focus ring, underline offset, tabular numerals.

## Components

Prefer shared `src/components/design-system/*` (`Button`, `JacxiButton`, `FormField`, `PageHeader`,
`StatsCard`, `StatusBadge`, `Table`, `Modal`, `Drawer`, `EmptyState`, `Skeleton`, `Toast`,
`Tooltip`, `Breadcrumbs`, `PageSkeletons`, `LoadingState`, `KeyboardShortcutHelp`, ...) and
`DashboardSurface` / `DashboardPanel`. No page-specific reimplementation of primitives.

# Product

## What it is

**Amprator Shipping** (formerly JACXI Shipping) is a vehicle-shipping logistics platform.
It sells and operates **vehicle transport from anywhere in the USA and Canada to Afghanistan**,
via the **Mersin route** or the **UAE route**, with customs clearance, insurance, tracking,
and delivery to all Afghan provinces. It also exposes shipping-only vs purchase-and-shipping
service types, container/freight operations, partner portals, and financial/ledger tooling.

Brand voice in copy is concrete, operational, and domain-accurate (corridors, terminals,
customs, container/VIN/tracking terminology); avoid generic SaaS filler.

## Audiences

1. **Shippers / customers** (individuals and dealers) booking vehicle shipments and tracking them.
2. **Shipping-company staff / admins** running operations in the **Dashboard** (containers,
   shipments, dispatches, documents, invoices, ledgers, partner portals).
3. **Partners** using partner portals with scoped access.
4. **Public visitors** evaluating service on marketing pages and using public **tracking**.

## Modes (surfaces)

- **Public / marketing** (`/`, `/services`, `/tracking`, `/auth`, ...): **Persuade** mode —
  convert, inform, let users track. Clean enterprise light theme, gold emphasis.
- **Dashboard / operations** (`/dashboard`, `/portal`, ...): **Operate** mode — scanability,
  density, speed, keyboard access, consistent patterns over expression.
- Primary reading device is desktop, but every surface must work on mobile (field use).

## Hard constraints

- **Do not change business logic**, API route handlers, Prisma queries, or auth flows for a
  design change. UI/UX changes must preserve function and data.
- **WCAG 2.2 AA**: ≥4.5:1 text contrast, ≥24×24px targets (≥44×44px primary on mobile),
  visible keyboard focus, semantic HTML, labelled controls, hierarchical headings.
- **Responsive**: no horizontal scroll; works at 375 / 768 / 1024 / 1440 px.
- **Reduced motion** respected.
- Keep the established brand tokens (see `DESIGN.md`); refine, don't rebrand.

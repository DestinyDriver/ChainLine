# 🛣️ ChainLine — Highway RFI & Progress Platform

> A role-based highway construction **Request for Inspection (RFI)** and **layer-wise progress monitoring** platform where **every kilometre on the dashboard traces back to an engineer's approval** — backed by PostgreSQL advisory locks, optimistic concurrency, and an immutable audit trail.

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15.5-black?logo=next.js" alt="Next.js 15.5" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/Tailwind-4-38BDF8?logo=tailwindcss" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma" alt="Prisma 6.19" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Recharts-3-22B5BF" alt="Recharts 3" />
  <img src="https://img.shields.io/badge/Vitest-57_Tests-6E9F18?logo=vitest&logoColor=white" alt="Vitest" />
</p>

---

## Table of Contents

- [Why This Project Stands Out](#-why-this-project-stands-out)
- [Features at a Glance](#-features-at-a-glance)
- [Tech Stack](#-tech-stack)
- [Quick Start](#-quick-start)
  - [Option 1: Docker Compose (Recommended)](#option-1-docker-compose-recommended)
  - [Option 2: Local Development](#option-2-local-development)
  - [Demo Accounts](#demo-accounts)
- [Architecture Deep-Dive](#-architecture-deep-dive)
  - [RFI State Machine & Role Guards](#rfi-state-machine--role-guards)
  - [Layer Precedence & Overlap Prevention](#layer-precedence--overlap-prevention)
  - [Concurrency, Advisory Locks & Immutable Audits](#concurrency-advisory-locks--immutable-audits)
- [Features in Detail](#-features-in-detail)
  - [Progress Dashboard](#1-progress-dashboard)
  - [Interactive Chainage Strip View](#2-interactive-chainage-strip-view)
  - [RFI Workflow, Partial Approval & Revisions](#3-rfi-workflow-partial-approval--revisions)
  - [Monthly Plan CSV Import](#4-monthly-plan-csv-import)
  - [Admin Console](#5-admin-console)
- [Chainage & Progress Math](#-chainage--progress-math)
- [Technical Challenges & Solutions](#-technical-challenges--solutions)
- [Edge Cases Handled](#-edge-cases-handled)
- [Design System & Typography](#-design-system--typography)
- [Project Structure](#-project-structure)
- [Testing](#-testing)
- [License](#-license)

---

## 🏆 Why This Project Stands Out

| Dimension                     | What Was Built                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Approved-Only Progress**    | Progress km are calculated exclusively from `APPROVED` and `PARTLY_APPROVED` stretches using merged half-open intervals `[from, to)` — overlaps count once |
| **Enforced Layer Precedence** | You cannot submit a layer RFI (e.g., `WMM`) over any metre where the layer directly below (`GSB`) is not yet approved; exact gaps are surfaced visually  |
| **Race-Free Concurrency**     | Combines `pg_advisory_xact_lock(packageId, layerId)` for overlap safety with row-level `version` optimistic locking on RFI transitions                   |
| **Partial Approval Splitting**| Engineers can approve a sub-stretch via a 10 m-snapping dual-range slider; rejected remainders automatically become `DRAFT` revisions (`/R1`, `/R2`, …)  |
| **Append-Only Audit Trail**   | PostgreSQL `BEFORE UPDATE OR DELETE` trigger (`audit_log_immutable`) blocks audit tampering at the database layer                                        |
| **Pure, Testable Domain Core**| Chainage arithmetic, RFI state transitions, layer/overlap rules, and progress math live in pure JS modules covered by 57 Vitest unit tests               |

---

## ✨ Features at a Glance

| Feature                    | Description                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Progress Dashboard**     | Per-layer KPI cards, Planned vs Actual Recharts curve, days-behind-plan metric, >30d stuck stretches, >48h inspection queue |
| **Chainage Strip View**    | Interactive multi-layer SVG road schematic with priority coloring, draggable overview brush, zoom presets, and RFI drawer |
| **Raise RFI + Live Check** | `km+m` chainage parsing with debounced server validation and inline `RangeBar` highlighting missing lower-layer stretches |
| **RFI Lifecycle & Actions**| `DRAFT → SUBMITTED → SCHEDULED → INSPECTED → APPROVED / REJECTED / PARTLY_APPROVED` plus revision resubmission            |
| **RFI Search & Filters**   | Animated status tabs with counts, chainage/layer/RFI-number filters, "waiting on you" bell badge, and topbar search      |
| **Monthly Plan Upload**    | CSV drag-and-drop with `PapaParse` preview, per-line error reporting, package-length cap check, and CSV export           |
| **Admin Console**          | Package CRUD with chainage bounds guard, drag-to-reorder layer precedence (`motion/react` `Reorder`), and user/RBAC admin |
| **One-Command Docker**     | `docker compose up --build` starts PostgreSQL 16, applies migrations, seeds first-run sample data, and boots Next.js     |

---

## 🛠 Tech Stack

| Layer            | Technology                               | Why                                                                       |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| Framework        | **Next.js 15.5** (App Router)            | Server Components for scoped data fetching + Route Handlers for mutations |
| UI Library       | **React 19**                             | Server/client composition with clean transition states                    |
| Styling          | **Tailwind CSS v4** (`@theme` tokens)    | Design-token-driven engineering palette with `.hatched` & `.grid-paper`   |
| Database & ORM   | **PostgreSQL 16** + **Prisma 6.19**      | Relational integrity, advisory transaction locks, and DB triggers         |
| Auth & Security  | **jose** (HS256 JWT) + **bcryptjs**      | HTTP-only `cl_session` cookie (12h), edge middleware + DB re-verification |
| Charts           | **Recharts 3**                           | Multi-layer Planned (dashed) vs Actual (solid) cumulative progress chart  |
| Animation        | **Motion 14** (`motion/react`)           | Tab indicator (`layoutId`), collapsible sidebar, drawer, and layer reorder|
| CSV & Validation | **PapaParse** + **Zod**                  | Client CSV preview + strict server-side schema & `km+m` chainage parsing  |
| Testing          | **Vitest 3.2**                           | Fast unit tests for chainage math, RFI rules, and progress calculations   |

---

## Quick Start

### Prerequisites

- **Docker** & **Docker Compose** (for containerized setup), **or**
- **Node.js** ≥ 22.x (or ≥ 18.x), **npm**, and a running **PostgreSQL 16** instance.

### Option 1: Docker Compose (Recommended)

```bash
# From the project/ directory
cd project
docker compose up --build
```

This starts:
- `db` (`postgres:16-alpine` exposed on host port `5434`)
- `app` (runs `prisma migrate deploy`, seeds sample data on an empty database via `scripts/seed-if-empty.mjs`, and launches Next.js on port `3000`)

Open [http://localhost:3000](http://localhost:3000) and click any demo account on `/login`.

### Option 2: Local Development

```bash
cd project

# 1. Install dependencies (also runs prisma generate via postinstall)
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit DATABASE_URL and AUTH_SECRET if needed

# 3. Start PostgreSQL (e.g., only the db service via Docker on port 5434)
docker compose up -d db

# 4. Run database migrations and seed realistic 8-month sample data
npm run db:migrate
npm run db:seed

# 5. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Demo Accounts

All seeded accounts use the password **`password123`** and can be signed in with one click on `/login`:

| Role               | Name            | Email                   | Assigned Packages        | Default Landing |
| ------------------ | --------------- | ----------------------- | ------------------------ | --------------- |
| **Contractor**     | Vikram Patil    | `shree@chainline.in`    | `PKG-1`                  | `/rfis`         |
| **Contractor**     | Rohit Jain      | `vardhman@chainline.in` | `PKG-2`                  | `/rfis`         |
| **Contractor**     | Meena Reddy     | `kaveri@chainline.in`   | `PKG-3`                  | `/rfis`         |
| **Engineer**       | Er. R. Sharma   | `r.sharma@chainline.in` | `PKG-1`, `PKG-2`         | `/rfis`         |
| **Engineer**       | Er. A. Mehta    | `a.mehta@chainline.in`  | `PKG-1`, `PKG-3`         | `/rfis`         |
| **Engineer**       | Er. S. Iyer     | `s.iyer@chainline.in`   | `PKG-2`, `PKG-3`         | `/rfis`         |
| **Project Manager**| Anjali Rao      | `pm@chainline.in`       | All (`PKG-1`, `2`, `3`)  | `/dashboard`    |
| **Admin**          | Kavita Nair     | `admin@chainline.in`    | All (`PKG-1`, `2`, `3`)  | `/dashboard`    |

---

## Architecture Deep-Dive

### RFI State Machine & Role Guards

Every status transition is validated both by pure domain logic ([`src/lib/domain/rfi-rules.js`](src/lib/domain/rfi-rules.js)) and inside a Prisma transaction ([`src/lib/rfi-service.js`](src/lib/rfi-service.js)).

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Contractor creates draft
    [*] --> SUBMITTED: Contractor creates & submits
    DRAFT --> SUBMITTED: submit (Contractor)
    SUBMITTED --> SCHEDULED: schedule (Engineer, assigns self)
    SCHEDULED --> INSPECTED: inspect (Assigned Engineer)
    INSPECTED --> APPROVED: approve (Assigned Engineer)
    INSPECTED --> REJECTED: reject + note (Assigned Engineer)
    INSPECTED --> PARTLY_APPROVED: partial + cut + note (Assigned Engineer)
    REJECTED --> REJECTED: resubmit (Contractor spawns /Rn as SUBMITTED)
    PARTLY_APPROVED --> [*]
    APPROVED --> [*]
```

- **Strict ownership**: Contractors can only edit/submit/resubmit RFIs they raised. Once an Engineer schedules an RFI (`engineerId` is set), only that engineer can inspect and decide it.
- **Immutable history**: Resubmitting a `REJECTED` RFI leaves the rejected record untouched and creates a new revision (`PKG-1/GSB/0042/R1`) linked via `parentId` and sharing `baseNumber`.

### Layer Precedence & Overlap Prevention

Highway pavement layers are ordered bottom-to-top (`1. EMB → 2. SG → 3. GSB → 4. WMM → 5. DBM → 6. BC`).

```mermaid
flowchart LR
    Req["Submit / Resubmit RFI<br/>(package, layer, [fromM, toM))"] --> Bounds["Check package bounds<br/>startM <= fromM < toM <= endM"]
    Bounds --> Lock["pg_advisory_xact_lock<br/>(packageId, layerId)"]
    Lock --> LayerRule["checkLayerRule()<br/>Subtract lower-layer approved<br/>stretches from [fromM, toM)"]
    LayerRule -->|"missing.length > 0"| Block422["422 Unprocessable Entity<br/>Return exact missing gaps"]
    LayerRule -->|"missing = []"| OverlapRule["checkOverlap()<br/>Compare against same-layer<br/>open or approved RFIs"]
    OverlapRule -->|"clashes.length > 0"| BlockOverlap["422 Unprocessable Entity<br/>Return clashing RFI numbers"]
    OverlapRule -->|"ok"| Persist["Create / Submit RFI<br/>+ Write AuditLog"]
```

- **Touching ends allowed**: Ranges are half-open `[from, to)`, so `10+000 to 10+500` and `10+500 to 11+000` share zero metres and do not clash.
- **Partial approvals**: Only the `approvedFromM..approvedToM` slice counts as approved for the layer above and blocks same-layer overlaps; the rejected slice becomes a new `DRAFT` revision.

### Concurrency, Advisory Locks & Immutable Audits

1. **Advisory Transaction Locks (`lockLayer`)**: Submitting or resubmitting acquires `SELECT pg_advisory_xact_lock(packageId::int, layerId::int)` inside the Prisma transaction, serializing concurrent submissions on the same package and layer so two overlapping RFIs cannot both pass validation.
2. **Optimistic Locking (`version`)**: Every RFI carries an integer `version` field. Transitions perform `updateMany({ where: { id, version: rfi.version }, data: { ..., version: { increment: 1 } } })`. If two engineers act on the same RFI concurrently, the second receives HTTP `409` with a human-readable message naming *who* acted and *when*.
3. **Database-Level Audit Immutability**: A PostgreSQL trigger in `prisma/migrations/20261202161710_init/migration.sql` blocks any `UPDATE` or `DELETE` on `"AuditLog"`:
   ```sql
   CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON "AuditLog"
     FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
   ```

---

## Features in Detail

### 1. Progress Dashboard

Located at `/dashboard` ([`src/app/(app)/dashboard/page.js`](src/app/(app)/dashboard/page.js)):

- **6 Layer KPI Tiles**: Displays approved km (`0.00 / 20 km`), completion percentage, a progress bar with a black marker for today's planned km, and `▲ N days behind plan` or `On or ahead of plan`.
- **Planned vs Actual Chart**: Interactive Recharts line chart with per-layer toggle pills, dashed planned curves vs solid actual curves, and a custom multi-layer tooltip.
- **Stuck Stretches Table**: Surfaces stretches approved `> 30` days ago where the next layer up has no open or approved RFI, sorted by idle days and linking directly to the zoomed Chainage Strip View.
- **Waiting for Inspection > 48h**: Highlights `SUBMITTED` and `SCHEDULED` RFIs waiting longer than 48 hours.

### 2. Interactive Chainage Strip View

Located at `/strip` ([`src/app/(app)/strip/strip-view.js`](src/app/(app)/strip/strip-view.js)):

- Renders all layers top-down (`BC` on top, `Embankment` at bottom) across any chainage window.
- Each metre resolves to the strongest status covering it: `Approved > Under inspection > Rejected > Not started` (hatched pattern).
- **Overview Range Brush**: Displays `Embankment` and `BC` across the full 20 km package; drag to select a zoom window, drag the window to pan, or double-click to reset.
- **Hover Tooltip & Click Drawer**: Moving over any segment shows chainage, length, status, and RFI numbers; clicking opens a slide-over drawer listing all overlapping RFIs.

### 3. RFI Workflow, Partial Approval & Revisions

- **List (`/rfis`)**: Paginated (25/page), filterable by status tabs (with live counts), layer, chainage window (`from`–`to`), RFI number search, and `mine=1` ("waiting on you" queue).
- **Raise RFI (`/rfis/new`)**: Debounced (300 ms) live server check via `POST /api/rfis/validate` shows green confirmation or red conflict details with a visual `RangeBar` pinpointing unapproved stretches in the layer below.
- **RFI Detail (`/rfis/[id]`)**: Displays a 5-step progress bar, lower-layer comparison strip, engineer remarks, revision family links, scroll-animated `AuditTimeline`, and role-appropriate action modals — including the **Approve partially** modal with a 10 m-snapping dual-range slider and live preview of resulting `/Rn` revisions.

### 4. Monthly Plan CSV Import

Located at `/plan` (`PM` and `ADMIN` roles):

- Upload a CSV with columns `month` (`YYYY-MM`), `layer` (code or name), and `planned_km` (`0`–`20` km, non-cumulative).
- Client-side `PapaParse` preview validates every row with line numbers and checks that cumulative planned km per layer does not exceed the package length (`checkPlanTotals`).
- Confirming runs a multi-step progress modal and atomically replaces the package's `PlanEntry` rows inside a transaction + logs an `AuditLog` entry. Also supports downloading the current plan as CSV.

### 5. Admin Console

Located at `/admin` (`ADMIN` role only):

- **Packages**: Create or edit highway packages (`code`, `name`, `contractor`, `start`, `end` chainages). Editing bounds is blocked if existing RFIs would fall outside the new limits.
- **Layer Order**: Drag-and-drop reorder list (`Reorder.Group`) that updates `Layer.order` safely inside a transaction (shifting `+1000` first to avoid unique index collisions) and records the old → new chain in `AuditLog`.
- **Users & RBAC**: Create/edit users, assign roles (`CONTRACTOR`, `ENGINEER`, `PM`, `ADMIN`), toggle package assignments, activate/deactivate accounts, and reset passwords (min 8 chars, hashed with `bcryptjs`).

---

## Chainage & Progress Math

### Chainage Representation

Chainages are formatted as `km+mmm` (e.g., `12+300`) and stored in PostgreSQL as integer metres (`fromM`, `toM`) with half-open interval semantics `[from, to)`.

```
kmDone(rfis, asOf) = coveredLength(mergeRanges(approvedRanges(rfis, asOf))) / 1000
```

- Overlapping approvals are merged (`mergeRanges`) before summing lengths so no metre is ever double-counted.
- `PARTLY_APPROVED` RFIs contribute only `[approvedFromM, approvedToM)`.

### Planned Accrual & Days Behind

Each `PlanEntry` stores non-cumulative `plannedKm` for a UTC calendar month. Within a month `[monthStart, monthEnd]`:

```
plannedKmAt(plan, t) = Σ (full months elapsed) + (current month plannedKm × elapsed_ms / month_duration_ms)
```

- **Days behind (`daysBehind`)**: Finds the exact timestamp `planReachedAt(plan, actualKm)` when the plan expected today's `actualKm`, and computes `floor((now - reachedAt) / 86_400_000)`. Returns `0` when on or ahead of plan.

---

## Technical Challenges & Solutions

### 1. Concurrent RFI Submissions & Overlapping Stretches

**Problem:** Two contractors (or double-clicked submissions) targeting the same package and layer could both pass `checkOverlap` before either commits.

**Solution:** [`src/lib/rfi-service.js`](src/lib/rfi-service.js) calls `SELECT pg_advisory_xact_lock(packageId::int, layerId::int)` inside `prisma.$transaction` before running `validateRange` on `create` (with `submit`), `submit`, and `resubmit`. Submissions on the same package + layer serialize cleanly while other packages/layers run unblocked.

### 2. Two Engineers Acting on the Same RFI Simultaneously

**Problem:** If Engineer A approves an RFI while Engineer B has the same detail page open and clicks Reject, Engineer B shouldn't silently overwrite or receive a cryptic database error.

**Solution:** Optimistic locking via `Rfi.version` (`updateMany` where `{ id, version }`). On `count === 0` (or a transition clash within 120 s), `conflictError()` queries the latest `AuditLog` entry and returns HTTP `409` explaining *"This RFI was approved by Er. R. Sharma 12 seconds ago. Your action was not applied."*

### 3. Reordering Unique `Layer.order` Without Constraint Collisions

**Problem:** `Layer.order` has a `@unique` constraint (`1..6`), so updating rows sequentially from one order to another throws a PostgreSQL unique violation mid-transaction.

**Solution:** [`src/app/api/admin/layers/route.js`](src/app/api/admin/layers/route.js) shifts all `Layer.order` values by `+1000` inside the transaction before writing the new `1..N` sequence.

### 4. Session Cookies Dropped on Plain-HTTP Hosts

**Problem:** Setting `secure: true` unconditionally on the session cookie causes browsers to silently discard login cookies when running locally or over a plain-HTTP LAN IP.

**Solution:** [`src/app/api/auth/login/route.js`](src/app/api/auth/login/route.js) inspects `x-forwarded-proto` and `req.nextUrl.protocol` (`isHttps(req)`) so `Secure` is set only when actually served over HTTPS.

---

## Edge Cases Handled

| Edge Case                          | Handling                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `fromM >= toM`                     | Rejected in Zod (`validators.js`), domain helpers, and PostgreSQL `CHECK ("fromM" < "toM")`  |
| Chainage outside package bounds    | Rejected on RFI creation and draft edits (`checkBounds`)                                      |
| Shrinking package bounds in Admin  | Blocked with `409` if any existing RFI lies outside the new `[startM, endM]`                  |
| Partial approval covering 100%     | Refused in `splitForPartialApproval` ("That is the whole range — use Approve instead")        |
| Middle-slice partial approval      | Splits into **two** rejected remainder pieces, creating `/R1` and `/R2` drafts automatically  |
| Double resubmission of rejected RFI| Blocked (`supersededBy` check returns `409`: `Already resubmitted as ...`)                    |
| Overlapping approved RFIs          | Merged via `mergeRanges` so dashboard `kmDone` counts each metre only once                    |
| Admin self-lockout                 | API prevents the logged-in admin from deactivating themselves or removing their `ADMIN` role   |
| Plan CSV total > package length    | Blocked in both client preview and `/api/plans` via `checkPlanTotals`                         |
| Empty database on container boot   | `scripts/seed-if-empty.mjs` seeds automatically only when `User` count is `0`                 |

---

## Design System & Typography

Built with Tailwind CSS v4 `@theme` tokens in [`src/app/globals.css`](src/app/globals.css):

- **Palette**: Warm drafting-paper background (`#f7f7f5`), crisp white card surfaces (`#ffffff`), engineering navy primary (`#1f3a5f`), and semantic status colors (`Approved`, `Inspection`, `Rejected`, `Partly approved`, `Idle`).
- **Utilities**: `.hatched` diagonal pattern for unstarted chainage stretches, `.grid-paper` subtle engineering grid on `/login`, and `.mono` (`JetBrains Mono` with `tabular-nums`) for every chainage, RFI number, and kilometre figure alongside `Inter` for UI copy.

---

## Project Structure

```
project/
├── prisma/
│   ├── schema.prisma                 # User, Package, Layer, Rfi, PlanEntry, AuditLog
│   ├── seed.mjs                      # 8-month realistic dataset (3 packages, 6 layers)
│   └── migrations/                   # SQL migrations + AuditLog immutability trigger
├── scripts/
│   ├── seed-if-empty.mjs             # Idempotent Docker entrypoint seed check
│   └── start.sh                      # Migrate -> seed if empty -> next start
├── src/
│   ├── middleware.js                 # Edge auth redirect (/login <-> app)
│   ├── app/
│   │   ├── globals.css               # Theme tokens, .mono, .hatched, .grid-paper
│   │   ├── layout.js                 # Root layout + Inter & JetBrains Mono fonts
│   │   ├── page.js                   # Redirects / -> /dashboard
│   │   ├── login/page.js             # Sign-in + 1-click demo accounts
│   │   ├── (app)/
│   │   │   ├── layout.js             # App shell (Sidebar, Topbar, MobileNav, Toast)
│   │   │   ├── dashboard/            # KPIs, Recharts Planned vs Actual, Stuck, >48h
│   │   │   ├── strip/                # Interactive SVG chainage strip + Overview brush
│   │   │   ├── rfis/                 # RFI list, Raise RFI form, Detail & Actions
│   │   │   ├── plan/                 # Monthly plan CSV upload + preview + export
│   │   │   └── admin/                # Packages, draggable Layer order, Users
│   │   └── api/
│   │       ├── auth/                 # login, logout
│   │       ├── rfis/                 # list/create, validate, [id], [id]/actions
│   │       ├── plans/                # transactional monthly plan replacement
│   │       ├── admin/                # packages, layers, users
│   │       └── meta/                 # scoped packages & layers
│   ├── components/
│   │   ├── logo.js
│   │   ├── rfi/                      # RangeBar, AuditTimeline
│   │   ├── shell/                    # Sidebar, MobileNav, Topbar, SearchInput
│   │   ├── fx/                       # FileUpload, MultiStepLoader, Spotlight
│   │   └── ui/                       # AnimatedTabs, Button, Modal, PageHeader, StatusPill, Toast
│   └── lib/
│       ├── domain/                   # Pure, DB-free rules (chainage, rfi-rules, progress, plan)
│       ├── api.js                    # Route wrapper, ApiError, Zod error formatting
│       ├── auth.js                   # Session user lookup, packageScope, requireUser
│       ├── session.js                # jose HS256 JWT sign/verify
│       ├── db.js                     # Prisma client singleton
│       ├── package-context.js        # Active package cookie & pending bell count
│       ├── rfi-service.js            # Transactional RFI CRUD, locks, transitions, audits
│       ├── progress-service.js       # Dashboard aggregation
│       ├── validators.js             # Zod schemas + km+m chainage transform
│       └── format.js                 # Date, age, length formatting
├── tests/
│   ├── chainage.test.js              # 11 tests: parsing, merging, overlaps, gaps
│   ├── rfi-rules.test.js             # 30 tests: state machine, layer/overlap rules, splits
│   └── progress.test.js              # 16 tests: kmDone, strip segments, plan math, stuck
├── Dockerfile
├── docker-compose.yml
└── package.json
```

---

## Testing

Unit tests cover the pure domain layer (`src/lib/domain/*`) using **Vitest**:

```bash
cd project
npm test
```

Verified test suite:
- `tests/chainage.test.js` — 11 tests (chainage parsing/formatting, range merging, overlap deduplication, gap subtraction, intersections)
- `tests/rfi-rules.test.js` — 30 tests (state transitions, RBAC guards, layer precedence, overlap prevention, partial approval splits, revision numbering)
- `tests/progress.test.js` — 16 tests (`kmDone` from approvals, strip segment priority, monthly accrual, `daysBehind`, stuck stretches, 48h queue, CSV plan validation)

Total: **3 test files, 57 passing tests**.

---

## 📄 License

This project is for educational and assignment demonstration purposes.

# AGENTS.md — AGOS working agreement

## 1. Read this first

Anyone changing this repository, human developer or AI coding agent, reads this file before starting work, and records every change, however small, in the [Change Log](#5-change-log) in the same pull request. This file is the single source of truth for how we work, what the system currently is, and what still needs fixing (the [Improvement Backlog](#4-improvement-backlog)). If something here is out of date, fixing it is part of your change.

## 2. Rules for every change

- **Branches.** Work on a branch named `feature/<topic>`, `fix/<topic>`, `docs/<topic>` or `chore/<topic>`, never directly on `main`.
- **Pull requests.** Every change goes through a pull request approved by a teammate. Nobody merges their own PR without that approval.
- **Change Log.** Add a Change Log entry (section 5) in the same PR, including typo fixes and CSS tweaks.
- **Backlog.** When a change resolves or affects a backlog item, update that item's Status in section 4 and cite its ID (e.g. `C2`) in the Change Log entry and the PR description.
- **Commit messages.** Start with an imperative verb, then say what changed, e.g. `Add seat-capacity check to reservation RPC`.
- **Secrets.** Never commit secrets, `.env` files, keystores or `node_modules`. The Supabase *publishable* key in `js/supabase.js` is meant to be public: the browser needs it, and security comes from Row Level Security and the RPCs. Secret (`sb_secret_…`) keys live only in environment variables (see `dev-tools/.env.example`).
- **CDN scripts.** Pin an exact version for every CDN script and stylesheet, and add `integrity` and `crossorigin="anonymous"` attributes.

## 3. Project snapshot

*Written from the code on `main` as of 2026-12-12. Update it when the code changes.*

### Stack

- **Frontend:** static HTML pages, one CSS file per page in `css/` (plus `css/global.css`), and vanilla JavaScript in `js/`. There is no package manager, bundler or build step for the web app: the pages load scripts directly with `<script>` tags.
- **Backend:** Supabase (Auth, Postgres with RPC functions, Storage and Realtime), reached from the browser with `supabase-js` v2 loaded from the jsDelivr CDN.
- **Browser libraries (CDN):** `@supabase/supabase-js@2` (not pinned to an exact version), Lucide icons (`lucide@latest` on 15 pages, `lucide@0.468.0` on 3), Leaflet `1.9.4` (maps), and qrcodejs `1.0.0` (ticket QR codes).
- **Dev tooling:** Node.js scripts in `dev-tools/` using `@supabase/supabase-js` 2.119.2 (from `package-lock.json`), for seeding test passengers and running login and concurrent-reservation tests against the DEV project.
- **Mobile prototype:** a Flutter app (`agos_flutter/`) exists only on the unmerged `agosAPK` branch. It runs on local demo data (`demo_store.dart`) and has no Supabase dependency.

### Roles and entry points

| Role (`user_roles.role`) | Sign-in page | Landing page | State |
|---|---|---|---|
| Passenger (`passenger`) | `login.html` / `register.html` | `Passenger/dashboard.html` (after `complete-profile.html` on first login) | Working: schedules, booking, bookings and QR tickets, e-ticket, live tracking, announcements, account and personal info |
| Central Admin (`central_admin`) | `staff-login.html` | `CentralAdmin/dashboard.html` | Working: deployments, schedules and trips, manifests, announcements, staff assignments, ferry status, live tracking |
| Coast Guard (`coast_guard`) | `staff-login.html` | `CoastGuard/dashboard.html` | Working: assigned-trip dashboard, start and end trip, GPS location updates |
| Station Admin (`station_admin`) | `staff-login.html` | `StationAdmin/dashboard.html` | **Stub**: only verifies the station assignment; the scanner, trips, walk-in, manifest and monitoring sections are placeholders (backlog A1) |

`index.html` links to Register, Log in and Staff Login. Each protected page loads a guard script (`auth-guard.js`, `central-admin-guard.js`, `coast-guard-guard.js`, `station-admin-guard.js`) that checks the session and role and redirects otherwise. **These guards are user-experience only**: real access control must live in RLS and the RPCs (backlog C5/A2).

### Folder map

```
/                      index, login, register, forgot/reset password, complete-profile, staff-login (HTML)
Passenger/             passenger pages (dashboard, schedules, booking-confirmation, bookings, e-ticket,
                       tracking, announcements, account, personal-info) + 4 empty placeholder pages
CentralAdmin/          Central Admin dashboard (single page)
CoastGuard/            Coast Guard dashboard (single page)
StationAdmin/          Station Admin dashboard (stub)
js/                    page scripts, role guards, logout.js, supabase.js (client config)
css/                   global.css + one stylesheet per page/role
assets/                images and logo
dev-tools/             Node scripts for DEV test data and concurrency tests (.env.example lists the variables)
```

### How the frontend talks to Supabase

- **Client:** `js/supabase.js` creates the single global `supabaseClient` with the publishable key, the **implicit** auth flow, and a custom storage adapter ("remember me" uses `localStorage`; otherwise `sessionStorage`; staff sessions always use `sessionStorage`).
- **All writes go through RPCs.** The browser never inserts, updates or deletes table rows directly. About 51 RPC functions are called: 13 Passenger (e.g. `get_passenger_trip_availability`, `create_passenger_reservation`, `cancel_passenger_reservation`, `get_passenger_ticket`), 5 Coast Guard and Station Admin (`get_coast_guard_dashboard`, `start_ferry_trip`, `end_ferry_trip`, `update_ferry_location`, `get_station_admin_context`), and 33 Central Admin (deployments, trips, schedules, announcements, assignments, manifests, live tracking).
- **Four tables are accessed directly from the browser:**
  - `user_roles`: select own `role` (login and every guard)
  - `profiles`: select own row (guards, dashboard, profile checks)
  - `stations`: select active stations (passenger tracking and Central Admin live map)
  - `ferry_locations`: **Realtime** subscription to INSERT and UPDATE (`js/tracking.js`)
- **Storage:** the `signatures` bucket. Passengers upload their e-signature PNG (`complete-profile.html` via `js/profile.js`, `js/personal-info.js`), and it is downloaded in personal info and booking confirmation.
- **Business rules live in SQL.** Seat capacity, the one-reservation rule, the booking cutoff and `check_in_deadline` (30 minutes before departure) are computed and enforced by the RPCs. The client only displays them and disables buttons.

### Known gaps

- The database schema, RLS policies and RPC source code are **not in the repo** (R3), so security and concurrency cannot be reviewed from code (C5/A2, A3, A4, A5).
- Station Admin check-in, boarding and walk-in are not built, so no reservation can currently be checked in (A1).
- No automated web tests, linting or build (C1, C8, C9). CDN scripts are not pinned and have no SRI (C2/A8).
- Dead and empty files: `js/booking.js` (an unused copy of `js/bookings.js`), `js/passenger.js`, and `Passenger/{assistance,reservation,reservation-status,trackings}.html` (A11).
- The Flutter app and the `mardex` CSS rework are on unmerged branches (R5, A10, C10).

## 4. Improvement Backlog

Status values: `Open`, `In progress`, `Done (<PR #>)`, `Won't fix (<reason>)`. IDs are permanent: never renumber or reuse them. Combined IDs (e.g. `C2/A8`) are one item raised in two reviews.

### Paper (Chapters 1–3)

| ID | Area | Issue | Recommendation | Severity | Status |
|---|---|---|---|---|---|
| P1 | Paper | Three different system titles (cover, p.7, p.9) | Pick one title and use it everywhere | Medium | Open |
| P2 | Paper | Title says "Web and Mobile-Based", but the Limitations say "no mobile app" | Align them: drop "Mobile" or bring the Flutter app into scope | High | Open |
| P3 | Paper | Weather alerts are promised (p.7, Objective 2) but excluded (p.16) | Decide one way and update both places | Medium | Open |
| P4 | Paper | Four different evaluation-criteria lists | Use one cited ISO/IEC 25010 edition everywhere | Medium | Open |
| P5 | Paper | Cost is ₱5,100 in the table but ₱6,300 in the text | Correct whichever is wrong | Medium | Open |
| P6 | Paper | Front matter incomplete: truncated List of Tables, no page numbers, unnumbered figure | Complete the lists, number pages and figures | Low | Open |
| P7 | Paper | Footer shows "xiv" on every page | Fix the section breaks and page-number fields | Low | Open |
| P8 | Paper | Typos and sentence fragments; mixed "we" and "the researchers" | Proofread; use one voice throughout | Low | Open |
| P9 | Paper | Agile named without a method | Name Scrum or Kanban, the sprint length, and the GitHub workflow | Low | Open |
| P10 | Paper | Coast Guard assumed to be the GPS source | Confirm the real role with PRFS | Medium | Open |

### Repository

| ID | Area | Issue | Recommendation | Severity | Status |
|---|---|---|---|---|---|
| R1 | Repository | README is a one-line UTF-16 file | Rewrite it in UTF-8 with setup, roles and contributing rules | Low | Done (this PR) |
| R2 | Repository | No .gitignore; `dev-tools/node_modules` is committed | Add .gitignore, untrack node_modules, add `dev-tools/.env.example` | Medium | Done (this PR) |
| R3 | Repository | No database schema or migrations in the repo | Pull them into `supabase/migrations/` (`supabase db pull`) | High | Open |
| R4 | Repository | Branches named after people; `Leo` and `harvey` are stale | Delete them; use topic branches (section 2) | Low | Open |
| R5 | Repository | `mardex` and `agosAPK` are unmerged | Open a PR for each | Medium | Open |
| R6 | Repository | Only 1 PR ever | Protect `main` and require reviews | Medium | Open |
| R7 | Repository | The `agosAPK` author `julianmagrata11` is not a listed author | Confirm who it is | Low | Open |
| R9 | Repository | Mixed folder naming (`Passenger/`, `CentralAdmin/` vs `dev-tools/`, `css/`) | Standardise on one convention | Low | Open |

### Code

| ID | Area | Issue | Recommendation | Severity | Status |
|---|---|---|---|---|---|
| C1 | Code | No package manager or build step | Add npm + Vite | Low | Open |
| C2/A8 | Code | `supabase-js@2` unpinned on 18 pages, `lucide@latest` on 15; no SRI anywhere | Pin exact versions and add `integrity` + `crossorigin` | High | Open |
| C3 | Code | Files over 2,000 lines (`js/schedules.js`, `js/tracking.js`) | Split them into modules | Low | Open |
| C4/A9 | Code | About 1,400 duplicated lines (passenger nav on 6 pages, 3 near-identical role guards, repeated helpers) | Extract shared modules | Medium | Open |
| C5/A2 | Code | Client-side role guards are UX only | Verify RLS, and check the role in SQL inside every SECURITY DEFINER RPC | High | Open |
| C6 | Code | `console.log` and `alert()` left in | Gate logs behind a dev flag; show errors inline | Low | Open |
| C7 | Code | Implicit auth flow (`flowType: "implicit"`) | Evaluate PKCE | Low | Open |
| C8 | Code | No ESLint, Prettier or TypeScript | Add linting and formatting (types optional) | Low | Open |
| C9 | Code | No automated web tests | Add Playwright | Medium | Open |
| C10 | Code | The Flutter app runs on demo data | Connect it to Supabase if mobile stays in scope (see P2) | Medium | Open |

### Internal audit

| ID | Area | Issue | Recommendation | Severity | Status |
|---|---|---|---|---|---|
| A1 | Station Admin | Check-in, boarding and walk-in are not built; the scanner is disabled | Build the RPCs with a station-assignment check | High | Open |
| A3 | Storage | `signatures` bucket access is not verified | Lock the bucket to per-user paths | High | Open |
| A4 | Reservations | Race safety of `create_passenger_reservation` is unproven | Use a row lock or atomic update, plus `unique(trip_id, passenger_id)`; re-point the concurrency test at a live trip and record the results | High | Open |
| A5 | Reservations | No evidence that expired seats are released | Confirm a computed status or a pg_cron job | High | Open |
| A6 | Reservations | One-reservation rule scope is unclear (per trip or per day) | Decide, then enforce with a unique index | Medium | Open |
| A7 | Tracking | `update_ferry_location` accepts a client-supplied timestamp | Use server `now()` and check the trip assignment | Medium | Open |
| A10 | Repository | The `mardex` commit changes only CSS (`personal-info.css` −1,100 lines) | Review it visually before merging | Medium | Open |
| A11 | Code | Five empty files plus the dead `js/booking.js` | Delete them or implement them | Low | Open |

## 5. Change Log

Newest entry first. **Append-only:** add a new entry at the top for every PR; never edit or delete past entries (if one is wrong, add a correcting entry).

Entry format:

```
### YYYY-MM-DD — <short title>
- Branch / PR: <branch> / #<n>
- Author: <name>
- Changed: <what changed, 1–3 bullets>
- Files: <paths>
- Backlog: <IDs resolved or affected, or "none">
```

### 2026-12-12 — Add AGENTS.md, .gitignore and rewritten README
- Branch / PR: chore/agents-readme-gitignore / #TBD
- Author: Savy-lee (with Claude Code)
- Changed:
  - Added AGENTS.md (working rules, project snapshot, improvement backlog, change log) and CLAUDE.md, which imports it.
  - Added .gitignore, stopped tracking `dev-tools/node_modules` (578 files), and added `dev-tools/.env.example`.
  - Rewrote README.md (UTF-8) and added a pull request template.
- Files: AGENTS.md, CLAUDE.md, .gitignore, dev-tools/.env.example, dev-tools/node_modules/ (untracked), README.md, .github/pull_request_template.md
- Backlog: R1 (done), R2 (done)

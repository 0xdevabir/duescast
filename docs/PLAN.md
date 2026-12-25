# Duescast: build plan

Read `docs/PRD.md` first, above all section 5 (maths), 6.1 (dated rules) and 7 (wording). Port 3103.

## Architecture
- **Stack:** Next.js App Router, TypeScript strict, Tailwind, SQLite (`better-sqlite3`) with Drizzle, Zod, Vitest, pnpm. No Prisma, chart library or external service. Playwright is optional for F14.
- **Engine:** `src/lib/engine/`, pure functions with no database, React, date or environment access. The same code runs in the browser (slider) and on the server (proposal, versions, CSV). Export `ENGINE_VERSION`.
- **Changes:** server actions. Each one: get session -> parse with Zod -> load the record **through its owner** -> write. Put ownership in one helper, `requireAssociation(userId, id)`.
- **Auth:** email and password with `crypto.scrypt` and a random salt. Session token of 32 random bytes in an httpOnly, SameSite=Lax cookie (Secure in production); store only its SHA-256 hash; 30-day expiry. Do not rely on Next middleware/proxy alone for access checks.
- **Fonts:** `@fontsource` packages, so builds work offline.
- **Start:** `pnpm dev` runs migrations and the demo seed, then `next dev -p 3103`. `pnpm start` runs migrations only and uses 3103 too.
- **Env, all optional:** `DATABASE_PATH` (default `./data/duescast.db`), `APP_URL` (default `http://localhost:3103`).

```
config/lending-rules.json  config/state-notices.json  config/component-templates.json
src/lib/engine/{money,cycles,project,solve,lending,perUnit,types}.ts
src/lib/{db,auth,validation,rules}/   src/content/notices.ts
src/components/curve/   src/app/...   scripts/{setup,reset-password}.ts
docs/reference/   (given; do not edit)
```

## Data model
Money is integer cents, rates integer basis points, ids random UUIDs, times UTC. Every table has `created_at`. Turn foreign keys on; children cascade on delete.

| Table | Columns |
|---|---|
| users | id, email (lowercase, unique), password_hash |
| sessions | id_hash, user_id, expires_at |
| login_attempts | email_hash, attempted_at |
| associations | id, user_id, name, state, unit_count, in_larger_development (bool), start_fy, opening_balance, operating_assessments, reserve_contribution, excludable_income, inflation_bps, interest_bps, goal_json, is_demo |
| unit_groups | id, association_id, label, count, weight |
| components | id, association_id, name, category, quantity_milli, unit_cost, useful_life, next_due_fy, repeats, cost_source, is_example, note, sort |
| completed_projects | id, association_id, component_id, fiscal_year, actual_cost, note |
| scenarios | id, association_id, name, kind, first_year, increase_bps, ramp_years, thereafter_bps, special_json, shifts_json, is_proposal |
| lending_overrides | association_id, agency, min_bps, effective_from |
| proposals | id, association_id, token (unique), title, message, snapshot_json, published_at, revoked_at |
| plan_versions | id, association_id, adopted_on, note, snapshot_json |

- Store `next_due_fy`, not remaining life. `RUL = max(0, next_due_fy - start_fy)`. "Start next year" then needs no change to parts that were not replaced. If `next_due_fy < start_fy`, show "overdue"; it is planned for year 1.
- A project completed **in** `start_fy` keeps `next_due_fy` as it is. The engine gets `shift = -RUL` and `actual = real cost`. Otherwise that year's spending would vanish from the forecast. On "Start next year", set `next_due_fy = fiscal_year + useful_life`.
- A project completed **before** `start_fy` sets `next_due_fy = fiscal_year + useful_life` straight away; its cost is already in the opening balance.
- A finished one-off part leaves the forecast after "Start next year" (or at once if completed before `start_fy`), but keeps its history.
- A scenario delay must not apply to an occurrence that is already recorded as done.
- `snapshot_json` holds engine inputs, results, unit groups, state, notice text, rules used and `ENGINE_VERSION`. Validate it on read. Never recalculate an old snapshot.

## Limits (Zod, on the server)
Name 80 characters; note 500; proposal message 3,000. Units 1-2,000. Useful life 1-100. Money 0 to $100,000,000 per field, and per component after quantity. Quantity up to 1,000,000 with 3 decimals. Inflation and interest 0-15%; yearly increase 0-25%. Ramp 0-29 years. Up to 10 one-off charges. Delay 0-10 years. Start year 2000-2100. Component ids in `shifts_json` must belong to the same association.

## Routes
| Route | Purpose | Access |
|---|---|---|
| `/` | Landing | public |
| `/check` | Lending line check, stores nothing | public |
| `/demo` | Demo forecast, no saving | public |
| `/how-it-works` | The maths in plain words, sources, limits | public |
| `/signup`, `/login` | Account | public |
| `/app` | Associations list | user |
| `/app/new` | Set up: building, budget, assumptions | user |
| `/app/[id]` | Forecast: curve, slider, find the smallest amount | owner |
| `/app/[id]/components` | Inventory and templates | owner |
| `/app/[id]/scenarios` | Edit and compare | owner |
| `/app/[id]/lending` | Lending line for this budget and the proposal | owner |
| `/app/[id]/proposal` | Write, preview, publish, turn off | owner |
| `/app/[id]/history` | Actuals, start next year, adopted versions | owner |
| `/app/[id]/settings` | Budget, assumptions, unit groups, lending overrides, delete | owner |
| `/app/[id]/export.csv` | 30-year table | owner |
| `/p/[token]` | Owner proposal, `noindex`, printable | link |

"Owner" here means the user who created the association.

## Design direction
**Idea: a building drawing, above and below ground.** The $0 line is a thick "ground line". Money stands above it; a shortfall is hatched below it. This is the product's signature and is used on the landing page, workspace and proposal.
- **Main screen:** the curve spans the page. The dues slider sits directly under it with a large "about $653.40 per unit, per month". Above it, one sentence says the result. Everything else is secondary.
- **Curve:** hand-made SVG. Year labels are fiscal years. Projects are small labelled ticks at their year; the largest three are named, the rest on hover or focus. Today's plan is a dashed line, the proposal solid. Straight lines between year-ends, never smoothed curves, which would invent values.
- **Colour:** cool paper `#F3F6F7`, slate ink `#22303A`, verdigris `#1F6F6B` (balance and actions), copper `#A8481F` (shortfall only), pale steel `#D5DEE2` (rules). Check contrast at 4.5:1. Light theme only.
- **Type:** Archivo for headings and figures, Source Sans 3 for text. Tabular figures everywhere. Body 18px; targets at least 44px.
- **Layout:** like a drawing sheet: thin rules, square corners, wide margins, tables with aligned decimals. Avoid grids of rounded cards, gradients, stock photos and emoji.
- **Tone:** a calm treasurer talking to neighbours. "The roof is due in 2033. On today's dues the fund is $145,068 short that year." No blame, no alarm words, no jargon without a short explanation.
- **Phone:** the sentence and slider stay visible with the curve; the year table becomes a list. Respect reduced motion.
- **Chart access:** text summary, a real table, a slider with `aria-valuetext`, and patterns as well as colour.

## Features
Each is one commit and push, with typecheck, lint and tests passing.

- [x] **F1 Base.** App, Tailwind tokens and fonts, SQLite and Drizzle with migrations, `setup` script, Vitest, layout shell, 404 and error pages. `pnpm install && pnpm dev` works from a clean clone.
- [x] **F2 Forecast engine.** `money`, `cycles`, `project`. Tests read `docs/reference/forecast_examples.json` and match A, B, C, D and E for every year, and the `halfUp` and `grow` cases in G. Property tests: closing equals opening plus its parts; zero rates; useful life 1; RUL 0.
- [x] **F3 Solver and per-unit amounts.** Contribution, one-off charge, percent target, "no solution". Match the solved amounts in A and D and the per-unit cases in G; check that $1 less fails. Solve under 100 ms with 60 components.
- [x] **F4 Lending check.** Settings files, rule choice by date, three results, both gaps, `notices.ts`, public `/check`. Match F; test 3 and 4 January 2027, overrides, an out-of-date check date, and 4, 5, 10 and 11 units. Add the wording test from PRD section 7.
- [x] **F5 Accounts.** Sign up, log in, log out, sessions, attempt limit, `requireAssociation`, `pnpm reset-password <email>`.
- [x] **F6 Association setup.** List, set up, settings, unit groups, live total, state notice, delete. Test that a second user gets 404.
- [x] **F7 Components.** Inventory, templates marked as examples, edit, duplicate, delete, limits.
- [x] **F8 Forecast workspace.** Curve, slider, result sentence, year table, percent funded, timing warning, example-cost notice, empty state. Saves the slider to the proposal scenario.
- [x] **F9 Smallest amount.** Three goals, optional lending percentage, which limit decided it, baseline label, association lending page.
- [x] **F10 Scenarios.** Four starting points, editor, solve a one-off charge, overlay and comparison table, mark as proposal.
- [x] **F11 Owner proposal.** Draft, preview, publish a snapshot, turn off, `/p/[token]`, print layout, honest "If we vote no".
- [x] **F12 Actuals and history.** Record a project, new quote, start next year, adopt a version, overlay, CSV. Test the completed-this-year and "Start next year" rules above.
- [x] **F13 Landing, demo and guide.** Landing page with the live demo curve, `/demo`, `/how-it-works`, metadata. Fictional data labelled as demo.
- [x] **F14 Finish.** Empty, loading and error states; phone at 360px; keyboard and contrast pass; print check; security headers; README. Clean install, build, tests, then the whole workflow in a browser or over HTTP.

## Demo data
Use example D from the JSON: "Maple Court (demo)", 24 units, start year 2027, state Ohio. The seed runs only in development and only if absent: `demo@duescast.test` / `maple-court-demo`, shown in the README. Component costs are made up; mark them as examples. Do not present templates as market prices.

## Watch out for
1. `/check` asks for assessments **including** reserves; association setup asks for operating assessments **without** them. Convert once: T = operating + reserve.
2. Do not work out pass or fail from a rounded percentage.
3. Convert BigInt before sending data to the browser or JSON.
4. pnpm may block native build scripts by default. Allow `better-sqlite3` in the project's pnpm settings and test from a clean clone; the setting's name differs between pnpm versions (11.1.2 is installed here, with Node 24).
5. Delaying a project can make the lowest balance worse. Do not present delay as a saving.
6. Under "keep today's amount" the later years add up unpaid work and look extreme (-$1,015,650.84 in year 27 of the demo). Lead with the first shortfall, not the largest number.
7. In the demo, 15% needs $26,683 in reserves, but the forecast needs $36,977 to stay above $25,000. Reaching the lending line does not mean the building is funded; say so on the lending page.
8. The lending date is days away and could still move. Change `config/lending-rules.json`, not code.

## Changes from plan
- **Reference check:** every year of examples A to E, and the cases in F and G, matched the engine to the cent. No result disagreed, so neither side was changed.
- **Repository:** public instead of private, at the owner's request.
- **Versions:** TypeScript 6 and ESLint 9 are pinned, because the Next.js lint rules do not support the next major versions. pnpm 11 reads `allowBuilds` in `pnpm-workspace.yaml` for `better-sqlite3`.
- **Scripts:** the setup command is `pnpm db:setup`.
- **Unit shares** are stored in thousandths, so a share of 1.25 is exact.
- **Database:** a few columns were added, among them the saved goal and the kind of scenario.
- **Default goal** for a new building is a balance of at least $10,000, not $0, because a $0 goal is the baseline plan that lenders do not accept.
- **Lending line for a forecast year:** the highest line listed up to the end of that calendar year.
- **First forecast year** can no longer be edited once a building has history. "Start next year" moves it on.
- **Start next year** also moves scenarios on. One-off charges in the past are dropped, and a delay of work that is already overdue loses a year.
- **Finished one-off parts** are found by their due year and leave the forecast after that year.
- **Owner proposal:** the preview is its own page. A link that was turned off cannot be turned on again; the board publishes a new one.
- **Adopted plans** cannot be deleted one by one. They go when the building is deleted.
- **Added `/demo/proposal`,** so that visitors can read an owner page without an account.
- **Loading states:** buttons and page links show that they are working. There are no `loading.tsx` files, because a page that has started to stream can no longer answer 404 for a record that belongs to someone else.
- **Source for the 15% start date:** the Orrick article says only "early 2027", so the Fannie Mae row now cites Mortgage Professional America, which gives January 4, 2027. Scotsman Guide gives the same date. The lender letter is still unread.
- **Browser tests:** Playwright and axe were added as development tools, run with `pnpm test:e2e`.

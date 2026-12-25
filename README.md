# Duescast

A 30-year reserve forecast for small US condo associations. List the shared parts of the building, see the year the money runs out, move one slider until it holds, and give owners one plain page to vote on.

Duescast makes a planning forecast. **It is not a reserve study**, it was not checked by a reserve professional, and it does not decide whether a lender accepts a building.

## Run it

You need Node 22 or newer and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open http://localhost:3103. The first start creates a SQLite file in `data/` and adds a made-up building.

Demo login (development only): `demo@duescast.test` with password `maple-court-demo`.

`/demo` shows the same building without an account.

For a production build:

```sh
pnpm build
pnpm start
```

`pnpm start` prepares the database but never adds the demo account, because its password is public.

| Setting | Default | Use |
|---|---|---|
| `DATABASE_PATH` | `./data/duescast.db` | Where the SQLite file lives |
| `APP_URL` | `http://localhost:3103` | Your public address. With `https://` the login cookie is sent only over HTTPS |

Behind a proxy, serve it over HTTPS and set `APP_URL`. Back up the database file. Someone who forgets a password needs you to run `pnpm reset-password <email>`, because the app sends no email.

## What it does

- Components with cost, useful life and remaining life, with example figures to start from that stay marked as examples
- A 30-year forecast: year-end balances, first shortfall, percent funded, a full year table and a CSV file
- The smallest contribution that keeps to a goal, with the dues per unit for equal or unequal shares
- Scenarios side by side: higher dues, step-ups, one-off charges, delayed work
- An owner page on a private link, with "If we vote no", that prints on Letter paper and can be turned off
- What each project really cost, the next fiscal year, and a fixed copy of every plan the board adopts
- A check of the share of assessments going to reserves against the Fannie Mae and Freddie Mac lines, also at `/check` without an account

## Checks

```sh
pnpm check       # types, lint and unit tests
pnpm exec playwright install chromium   # once
pnpm test:e2e    # production build, then the whole workflow in a browser on port 3103
```

The engine is tested to the cent against `docs/reference/forecast_examples.json`, which comes from a separate Python script beside it. The browser tests use their own database, `data/e2e.db`. They also run the axe accessibility rules on every main screen and check that nothing scrolls sideways at 360 pixels.

## Lending rules can change

Percentages, dates, sources and status live only in `config/lending-rules.json`. If a date moves, change that file and restart. An association can also set its own percentage and start date in Settings. The state notices are in `config/state-notices.json`.

### Not confirmed

These points were open when the rules were last checked, on December 25, 2026.

1. **The text of the 15% change.** Fannie Mae's lender letter LL-2026-03 and Freddie Mac's Bulletin 2026-C are PDFs that we could not read. The 15% line and its start date, January 4, 2027, come from articles: [Scotsman Guide, November 19, 2026](https://www.scotsmanguide.com/news/industry-groups-ask-fhfa-to-delay-condo-reserve-increase/), [Mortgage Professional America, December 23, 2026](https://www.mpamag.com/us/specialty/wholesale/the-big-interview-namb-pushes-fhfa-to-delay-condo-changes-as-jan-4-start-nears/601918) and [Reserve Study Group](https://www.reservestudygroup.com/post/fannie-mae-condo-reserve-requirements). The Selling Guide page we read still gave 10%.
2. **Whether the date will move.** Five industry groups asked on November 19, 2026 for a one-year delay. We found no decision.
3. **Whether a plan that stays only a little above $0 satisfies a lender.** The app never says that it does.
4. **Whether an insurance pass-through can be left out of the assessments.** It is not offered as an exclusion. Any amount a person types in can only lead to "lender decides".
5. **The wording of the CAI Reserve Study Standards.** We could not read them. The app does not quote them or claim to follow them.
6. **A second fully funded balance formula** that adds interest and inflation. It is not used.
7. **"Under 30% weak, over 70% strong."** This is one company's convention, so it is not shown.
8. **State rules apart from Washington.** For other states the app says that it has not confirmed the rules.

Sources for the confirmed rules are in `docs/PRD.md`, sections 6 and 9, and on the `/how-it-works` page.

## Limits

- No loans, no cash flow inside a year, and one rate of price rises for all components
- One account per building. Boards cannot share a building between logins yet
- The operating budget is not forecast, so later dues are only the reserve side
- Login attempts are limited, but there is no email, so no address checks and no self-service password reset
- The content security policy allows inline scripts, which Next.js needs without a nonce on every request

## How it is built

Next.js, TypeScript, Tailwind, SQLite with Drizzle, Zod. The engine in `src/lib/engine` is pure code that uses BigInt cents, and the same code runs in the browser and on the server. Plan and requirements: `docs/PLAN.md`, `docs/PRD.md`.

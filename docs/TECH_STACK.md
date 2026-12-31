# Tech Stack

**Recommendation:** one Next.js app in TypeScript, with a PostgreSQL database on Neon, hosted on Vercel. One language, one repository and one deployment keeps the build fast.

This is the stack suggested in the project brief, with the open choices settled.

## 1. The choices

| Part | Choice | Why |
|---|---|---|
| App | **Next.js** (App Router) + React | Pages and server code in one project. Pages are rendered on the server, which suits screen readers and slow phones. |
| Language | **TypeScript**, strict mode | Catches mistakes early, which matters when code is written quickly |
| Database | **PostgreSQL on Neon** | Our data is relational, and the rules need transactions. The free plan is enough for a demo. |
| Database access | **Drizzle ORM** + `pg` | Light, typed, and runs the same against Neon, local Postgres and the test database |
| Login | **bcryptjs** + **jose** signed cookie | Fixed demo accounts need no sign-up service |
| Input checks | **Zod** | One definition validates every form on the server |
| Styling | **Tailwind CSS** and plain HTML controls | Native controls already work with keyboards and screen readers |
| Rule tests | **Vitest** + **PGlite** | PGlite is Postgres inside the test process, so tests need no database setup |
| Browser tests | **Playwright** + **axe** | Runs the demo story and finds common accessibility faults |
| Hosting | **Vercel** | Every push deploys itself, with HTTPS |

## 2. Versions

Exact versions will be pinned in `package.json` and `package-lock.json`.

| Package | Version | Licence |
|---|---|---|
| next, eslint-config-next | 16.5.3 | MIT |
| react, react-dom | 19.3.1 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| drizzle-orm | 0.45.4 | Apache-2.0 |
| drizzle-kit | 0.31.11 | MIT |
| pg | 8.23.1 | MIT |
| zod | 4.6.7 | MIT |
| jose | 6.3.1 | MIT |
| bcryptjs | 3.0.3 | BSD-3-Clause |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | MIT |
| vitest | 5.1.2 | MIT |
| @electric-sql/pglite | 0.6.4 | Apache-2.0 |
| @electric-sql/pglite-socket (only for `npm run dev:local`) | 0.3.5 | Apache-2.0 |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @axe-core/playwright | 4.14.1 | MPL-2.0 |
| eslint | 9.39.5 | MIT |
| tsx | 4.23.18 | MIT |

The font is **Hind Siliguri** (SIL Open Font License 1.1), downloaded at build time and served from our own site.

**Checked on 31 December 2026:** we installed these together in an empty throwaway project on Node 22. A small page built, a database migration and transaction test passed, and the linter ran. Login and browser tests have since passed on a local Postgres database. The Vercel deployment has not been tried yet.

Things to know:

- **TypeScript stays on 6.0.** Version 7 is out, but Next.js's lint package only accepts versions below 6.1.
- **ESLint stays on 9.** That is the version we tested. npm marks it as no longer supported, but it is a development tool and is not part of the live app.
- **`npm audit` found no known problems in the packages the live app uses.** It reports 4 moderate warnings in `drizzle-kit`, a development tool that is not part of the live app.

## 3. How it fits together

```mermaid
flowchart LR
  U[Browser: student, scribe, officer, coordinator, admin] -->|HTTPS| N[Next.js on Vercel]
  N --> A[Session and role check]
  A --> S[Services: load, check ownership, save]
  S --> R[Pure business rules]
  S --> D[(PostgreSQL on Neon)]
  T[Vitest] --> R
  T --> S
```

The business rules are plain functions that receive data and return a result. They do not touch the database, the clock or the screen. That makes them quick to test and easy to explain.

```text
src/
  app/            pages, one folder per route
  components/     form fields, status label, notices
  domain/         pure rules: clash, check, status, journey, eligibility
  server/         session, access checks, services
  db/             schema, connection, seed
  i18n/           all visible text, so Bangla can be added later
drizzle/          database migrations
scripts/          database setup
tests/            access and browser tests (rule tests sit beside the rules)
docs/             these documents
```

## 4. Working in the cloud

| Need | How |
|---|---|
| Write and test code in the cloud | The cloud machine has Node, Postgres and a browser. Tests use PGlite, so they do not need Neon. |
| Deploy | Push to `main`, and Vercel builds and publishes |
| Update the live database | Migrations run as part of the Vercel build |
| Your own copy | `git pull` in `D:\PorikkhaShetu` |

To link that folder to GitHub the first time, open a terminal in it and run the lines below. The last one replaces the files there with the GitHub version.

```text
git init -b main
git remote add origin https://github.com/iffat1187/PorikkhaShetu.git
git fetch origin
git reset --hard origin/main
git branch --set-upstream-to=origin/main
```

### One-time setup

1. Import this repository into Vercel.
2. In that Vercel project, open **Storage**, add **Neon**, and choose the free plan. Pick Singapore if it is offered, since it is close to Bangladesh, and run the Vercel functions in the same region. This sets `DATABASE_URL`.
3. Add the three secrets below to the project's environment variables.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Database connection, set by Neon |
| `SESSION_SECRET` | Signs the login cookie, at least 32 random characters |
| `DATA_ENCRYPTION_KEY` | Encrypts personal data, exactly 64 characters, 0-9 and a-f |
| `CRON_SECRET` | Protects the nightly demo reset |

Real values go only in Vercel or a local `.env` file. The repository will hold an `.env.example` with dummy values.

## 5. Free plan limits that matter

- Neon's free plan puts the database to sleep after 5 minutes without use, so the first visit after a quiet period is slower. It also allows 100 compute hours and 5 GB of transfer per project each month. ([Neon, updated 7 December 2026](https://neon.com/faqs/free-plan-limits-and-quotas))
- The home page, calculator and `/docs` will not need the database, so they stay fast while it wakes.
- The nightly reset runs once a day. Vercel's free plan does not allow hourly cron jobs. ([Vercel](https://vercel.com/docs/schedules/migrate-from-cron-jobs))

## 6. What we considered and did not choose

| Option | Why not |
|---|---|
| Separate React app and API server | Two deployments and more setup for no gain here |
| Supabase | Good, but we would use only its database. Our access rules are enforced in the server code. |
| Firebase | Our data is relational, and the rules need SQL-style constraints |
| Prisma | Also fine. Drizzle is lighter and works directly with PGlite in tests. |
| Auth.js or Clerk | Built for sign-up and social login, which we do not have |
| Component library | More to learn and disclose. Native controls are the safer choice for accessibility. |
| Mobile app | Judges need a link that opens anywhere |

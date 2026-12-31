# PorikkhaSetu (পরীক্ষাসেতু)

**A bridge to every exam.** PorikkhaSetu is a web app that helps blind and visually impaired students in Bangladesh get an approved exam scribe, and a standby, before exam day. It also tells any student whether they can realistically travel between two exams.

> **Status:** all 14 must-have features are built. Not yet done: a test with a real screen reader.
>
> Working now: login for every role, access checks, the student timetable, nominations with class and clash warnings, paper status, the scribe page with busy times and invitations, notifications, officer review, the two-sided check, absence and standby takeover, the coordinator roster with arrivals, the "Can I make it?" calculator, the admin page with demo reset, a nightly reset, the `/docs` page, and the business rules with tests.
>
> Extras: Bangla interface, budget planner and backup ideas, room and time check with pictures, seven-day list, scribe suggestions, urgent cases, history, saved agreement, printable summary, simulated arrival message and an impact page.

| | |
|---|---|
| Event | SEU CS Spark 2026 Hackathon, Round 1 |
| Domain | B: SDG 10, Reduced Inequalities |
| UN target | 10.2: inclusion of all, irrespective of disability or economic status |
| Live app | https://porikkhashetu.vercel.app |
| Demo video | Not recorded yet |

## The problem

On 10 April 2025, seven visually impaired students in Chattogram handed in blank SSC Bangla First Paper answer sheets, and all seven failed. They had arranged scribes, but the scribes were disqualified under the board's rules (not above Class 8, and under 18), and the families were told just before the exam. ([TBS Graduates, 11 July 2025](https://tbsgraduates.net/?p=17114))

A national scribe policy published in December 2025 lets a student have two approved scribes, so that one can step in for the other. ([BSS, 27 December 2025](https://www.bssnews.net/bangla/national/267425)) Someone still has to manage that arrangement for every paper: who is eligible, who is approved, who is free at that hour, and whether everyone has the same time and room in mind.

## The solution

1. **Main and standby scribe for every paper.** Eligibility and timetable problems are flagged early, and an exam officer makes the decision.
2. **The two-sided check.** The student and the scribe answer the same questions about the plan on their own screens. Neither sees the other's answers until both have submitted. Any difference is named, and nothing is confirmed until every item matches.
3. **A clear status in words.** Each paper reads *Ready*, *At risk* or *No scribe*, with the next step and who must take it.
4. **Exam-day takeover.** If the main scribe drops out, the student activates the approved standby, who must pass the same check.
5. **"Can I make it?"** A public calculator labels the gap between two exams *Safe*, *Tight*, *Risky* or *Not possible*.

## Who uses it

| Role | What they do |
|---|---|
| Student | Adds papers, nominates scribes, answers the check, activates the standby |
| Scribe | Sets busy times, accepts or declines invitations, answers the check, reports absence |
| Exam officer | Approves or rejects nominations with a reason |
| Centre coordinator | Sees today's roster, records identity check and arrival |
| Admin | Manages users and centres, resets the demo |

## Demo logins

All accounts are made up. No sign-up is needed. The login page also has a one-click button for each.

| Role | Email | Password |
|---|---|---|
| Student | `student@demo.test` | `Student#2026` |
| Scribe (main) | `scribe1@demo.test` | `Scribe#2026` |
| Scribe (standby) | `scribe2@demo.test` | `Scribe#2026` |
| Exam officer | `officer@demo.test` | `Officer#2026` |
| Centre coordinator | `coordinator@demo.test` | `Coord#2026` |
| Admin | `admin@demo.test` | `Admin#2026` |

## Tech stack

Next.js, TypeScript, PostgreSQL (Neon), Drizzle ORM and Tailwind CSS, hosted on Vercel and tested with Vitest and Playwright. The reasons and exact versions are in [docs/TECH_STACK.md](docs/TECH_STACK.md).

## Run it on your computer

You need Node.js 22 or newer.

```text
git clone https://github.com/iffat1187/PorikkhaShetu.git
cd PorikkhaShetu
npm ci
```

**Quickest way, with no database to set up.** This keeps a demo database in the `.localdb` folder and opens the app at http://localhost:3000. It needs no `.env` file.

```text
npm run dev:local
npm run dev:local -- --reset     starts again with fresh demo data
```

**With your own PostgreSQL database** (a local one, or a free one from Neon). Copy `.env.example` to `.env` and fill in the values. Then:

```text
npm run db:setup     creates the tables and adds demo data
npm run dev          opens the app at http://localhost:3000
```

`npm run db:reset` replaces all data with fresh demo data.

## Run the tests

```text
npm test                          rule and access tests, no database needed
npm run lint
npm run typecheck
```

The browser tests need a built app and a database:

```text
npx playwright install chromium
npm run db:reset
npm run build
npx playwright test
```

## Documents

| Document | What it answers |
|---|---|
| [Product requirements (PRD)](docs/PRD.md) | Who is this for, what are we building and why |
| [Software requirements (SRS)](docs/SRS.md) | Exactly how it must behave: rules, data, access, tests |
| [Tech stack](docs/TECH_STACK.md) | What we build with and why |
| [Database](docs/DATABASE.md) | Tables, rules the database enforces, demo data |
| [Security](docs/SECURITY.md) | What we protect, how, and what is not covered |
| [Design](docs/DESIGN.md) | Colours, type, wording and accessibility rules |
| [Implementation plan](docs/IMPLEMENTATION_PLAN.md) | What gets built when, and what to cut if time runs short |
| [CLAUDE.md](CLAUDE.md) | Working rules for the AI assistant that helps write the code |

## Simulated parts

- Every student, scribe, centre, exam and travel time in the demo is made up.
- Notifications appear only inside the app. Nothing is sent by SMS, phone or email. The arrival message is labelled "simulated".
- The demo data is replaced every night.
- The app has no connection to any exam board.

## Known limits

- The app cannot guarantee that a scribe attends, and it does not replace official approval.
- Travel times are the user's own estimates.
- The policy details come from news reports. We have not seen the official schedule of scribe qualifications.
- The idea has not been tested with blind or deaf users, and no authority has endorsed it.

## AI and third-party disclosure

| Tool | What it contributed so far |
|---|---|
| Claude (Anthropic) | Helped develop the idea and the project brief, and drafted this README and the planning documents from that brief. It also wrote most of the application code and tests, following the team's instructions. The team is responsible for reviewing them. |
| ChatGPT (OpenAI) | One of the two AI tools in the team's build budget. The team will record here what it is used for. |

The libraries we use, with versions and licences, are listed in [docs/TECH_STACK.md](docs/TECH_STACK.md).

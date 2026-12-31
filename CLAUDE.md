# Working rules for AI assistants

These rules are for Claude or any other AI assistant that helps the team write code in this repository.

## Read first

- [docs/SRS.md](docs/SRS.md) decides how the app behaves. If the code and the SRS disagree, say so and do not guess.
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) decides the order of work.
- [docs/DESIGN.md](docs/DESIGN.md), [docs/DATABASE.md](docs/DATABASE.md) and [docs/SECURITY.md](docs/SECURITY.md) cover those subjects.

## Scope

- Finish every must-have feature (M1 to M14) before any extra (A1 to A13). Do not build roadmap items.
- No commits after 4:30 PM on 31 December 2026, Bangladesh time. The hard limit is 6:00 PM.

## Code

- Business rules go in `src/domain` as pure functions, with tests beside them. No database, clock or page code there.
- Database reads and writes go in `src/server`. Each function checks role and ownership itself.
- Visible text goes in `src/i18n`, not in pages.
- Pin exact package versions. Ask before adding a package, and add it to the tech stack document.

## Commands

| Command | Use |
|---|---|
| `npm run dev` | Run the app locally, with the database in `.env` |
| `npm run dev:local` | Run the app locally with a demo database in `.localdb`. Add `-- --reset` for fresh data. |
| `npm test` | Rule and access tests |
| `npm run lint` and `npm run typecheck` | Code checks |
| `npm run db:generate` | Create a migration after a schema change |
| `npm run db:setup` | Apply migrations, and add demo data if the database is empty |

Lint, type check, tests and build must pass before a push to `main`.

## Honesty

- Use made-up data only. Never commit secrets.
- Label simulated parts in the app, in `/docs` and in the video.
- Do not claim testing with blind users or approval by any authority.
- Record AI help and every library in the README and `/docs`.
- Keep the README true: describe only what works in the current commit.

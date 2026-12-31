# Database

PostgreSQL on Neon, accessed through Drizzle ORM. The full field list is in the [SRS data model](SRS.md#6-data-model). This page covers what you need to know to work on the database.

## Tables

| Table | Holds |
|---|---|
| `app_user` | Every account, its role, and the centre a coordinator works at |
| `student_profile`, `scribe_profile` | Details that only that role has |
| `busy_block` | Times a scribe is not free |
| `centre` | Exam centres and their fixed list of meeting points |
| `paper` | One exam sitting for one student |
| `nomination` | A scribe proposed for a paper, their reply, and the officer's decision |
| `plan_check` | One version of the two-sided check for a nomination |
| `check_answer`, `confirmation` | What each side answered, and whether they confirmed |
| `arrival` | Identity check and arrival time on exam day |
| `notification` | In-app messages |
| `setting` | SSC class limit and reporting minutes |
| `room_check` | The short check of room, start time and extra time |
| `audit_event` | Who did what to a paper. Rows are only added. |
| `urgent_case` | Papers whose two scribes both dropped out |
| `journey_count` | How often the calculator gave each result |
| `ended_session` | Logged-out sessions, kept until they would have expired |
| `login_attempt` | Recent failed logins, used to slow down guessing |

## Rules the database enforces

These hold even if the application code has a mistake.

| Rule | How |
|---|---|
| One live main and one live standby per paper | Partial unique index on `nomination` |
| The same scribe cannot hold both places on a paper | Partial unique index on `nomination` |
| Only one open version of a check per nomination | Partial unique index on `plan_check` |
| One answer per side and item, one confirmation per side | Primary keys |
| An officer's decision always has a reason | Check constraint |
| An end time is always after its start time | Check constraints on `paper` and `busy_block` |
| Extra time is between 0 and 180 minutes | Check constraint |
| Emails are unique | Unique keyed hash of the email |
| Only the owner role sees any rows | Row level security on every table |

A nomination is *live* when the scribe is invited or has accepted, and the officer has not rejected it. Old nominations and closed checks are kept as history.

## Conventions

- **IDs** are random UUIDs, so a record's address cannot be guessed. Demo accounts have fixed ids, so a reset does not log people out.
- **Times** are stored with a time zone and shown in Bangladesh time (UTC+6).
- **Passwords** are stored only as bcrypt hashes.
- **Personal data** uses `secretText` columns, which are encrypted before saving. The database cannot search or sort them, so do that in code. See [Security](SECURITY.md#the-encryption-key).
- **Paper status is never stored.** It is worked out from the nominations and checks each time, so it cannot go out of date.
- **Changes to a check** happen inside a transaction that locks the check first, so two people acting together cannot corrupt it.

## Changing the database

1. Edit `src/db/schema.ts`.
2. Run `npm run db:generate` to create a migration in `drizzle/`.
3. Commit both. Never edit a migration that has already been deployed.

Migrations run automatically during each Vercel build. The demo data is added only when the database is empty.

## Demo data

All of it is made up, and all dates are relative to today, so the coordinator's roster always has papers for "today". It covers one paper that is Ready, one At risk and one with No scribe, a scribe above the class limit, and a class that clashes with extra time.

A reset replaces **all** data. The admin can run it, and it also runs every night.

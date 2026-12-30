# PorikkhaSetu: work split for 3 developers

Based on the repository at commit `42d7495` (31 December 2026, about 1:30 AM Bangladesh time).

How to use this file: everyone reads **Part A**. Then each developer works only from their own section (**Developer 1, 2 or 3**) and pastes that section's starter prompt into their own Claude account.

---

# Part A: For everyone

## 1. What is already built

| Area | Files |
|---|---|
| All database tables and the first migration | `src/db/schema.ts`, `drizzle/` |
| Demo data and 6 demo logins | `src/db/seed.ts`, `src/db/demo-accounts.ts` |
| Login, session, login limit, role checks | `src/server/auth.ts`, `session.ts`, `token.ts` |
| Every business rule, as tested functions | `src/domain/` |
| Home, login, header, form fields, error summary | `src/app/(public)/`, `src/components/` |
| An empty page for each role | `src/app/(app)/` |
| Tests | 48 pass, along with lint and type check |

**Not built:** every feature page, the public calculator, `/docs`, notifications, the admin tools and the live site. Do not rewrite the rules in `src/domain`. Your job is to connect them to pages and the database.

## 2. Who does what

| | Developer 1: Student | Developer 2: Scribe and check | Developer 3: Staff, public pages, live site |
|---|---|---|---|
| Features | M2, M3, M6, M11, standby activation (M8) | M4, M5, absence (M8) | M7, M9, M10, M13, M14, deployment |
| Pages | `/student`, `/student/papers/...`, `/notifications` | `/scribe`, `/check/[id]` | `/officer`, `/coordinator`, `/admin`, `/journey`, `/docs`, `/` |
| Tests | T6, T10 (papers), T13 | T3, T4, T5, T16 | T14, T15, final security pass |
| Extras, if time | A3 Bangla | A5 saved agreement, then A2 picture mode | A4 seven-day list, A6 audit history, A1 budget |

M1 (login) is done. M12 (accessibility, T17) belongs to everyone, for their own pages.

T1, T2, T7, T8, T9, T11 and T12 already pass as rule tests.

## 3. File ownership

Only the owner edits a file. If you need a change in someone else's file, message them.

| Owner | Files |
|---|---|
| Dev 1 | `src/app/(app)/student/**`, `src/app/(app)/notifications/**`, `src/app/(app)/layout.tsx`, `src/server/papers.ts`, `nominations.ts`, `notify.ts`, `paper-status.ts`, `src/components/**`, `src/app/globals.css`, `src/i18n/en.ts`, `index.ts`, `format.ts`, `student.ts`, `src/db/schema.ts`, `drizzle/**` |
| Dev 2 | `src/app/(app)/scribe/**`, `src/app/(app)/check/**`, `src/server/scribe.ts`, `checks.ts`, `flags.ts`, `src/i18n/scribe.ts`, `src/domain/**`, `tests/e2e/story.spec.ts` |
| Dev 3 | `src/app/(app)/officer/**`, `coordinator/**`, `admin/**`, `src/app/(public)/**`, `src/app/api/**`, `src/server/officer.ts`, `coordinator.ts`, `admin.ts`, `settings.ts`, `src/i18n/staff.ts`, `src/db/seed.ts`, `scripts/**`, `README.md`, `docs/**`, `CLAUDE.md`, `package.json`, `package-lock.json`, `vercel.json`, `next.config.ts`, `.github/**` |

New test files: `tests/<your-area>.test.ts`, owned by whoever creates them.

**Database changes:** none should be needed. If one is, only Dev 1 changes the schema and generates the migration, after telling the others.

## 4. Shared functions: build these FIRST

These are the points where the three parts meet. Each owner pushes theirs before starting on pages. All of them take `db: Db`, and a transaction can be passed as `db`.

| Owner | Function | What it does | Used by |
|---|---|---|---|
| Dev 1 | `notify(db, items: { userId, text, link? }[])` in `src/server/notify.ts` | Inserts one notification per item | All |
| Dev 1 | `getPaperStatuses(db, paperIds): Promise<Map<string, StatusResult>>` in `src/server/paper-status.ts` | Loads nominations and each one's latest check, then calls `paperStatus()` | 1, 3 |
| Dev 1 | `<StatusLabel result={...} />` in `src/components/status-label.tsx` | Status in words, the "no further backup" note, next step and who must take it | 1, 3 |
| Dev 1 | Shared page parts (section 9) in `src/components/` | Fields, cards, notices and confirmations that look the same everywhere | All |
| Dev 1 | `formatDate`, `formatTime`, `formatWindow` in `src/i18n/format.ts` | Full dates in Bangladesh time, such as "Friday 15 January 2027, 10:00 am" | All |
| Dev 1 | Split the text file: `en.ts` imports `student.ts`, `scribe.ts` and `staff.ts` | Each developer edits only their own text | All |
| Dev 2 | `openCheck(db, nominationId)` in `src/server/checks.ts` | New Open check with the next version number | 2 |
| Dev 2 | `restartChecks(db, paperId)` in `src/server/checks.ts` | Closes every live check on the paper, opens a new empty version of each, returns the affected scribe ids | 1 |
| Dev 2 | `closeChecks(db, nominationId)` in `src/server/checks.ts` | Closes the live check without opening another | 2, 3 |
| Dev 2 | `getFlags(db, { scribeId, studentId, times, ignorePaperId? })` in `src/server/flags.ts` | Returns the class flag and whether there is a clash, using `classFlag`, `attendanceWindow` and `findClashes` | All |
| Dev 3 | `getSettings(db): Promise<{ sscClassLimit: number; reportingMinutes: number }>` in `src/server/settings.ts` | Reads the settings table, falling back to the defaults | 2, 3 |

`getFlags` must not return the label or details of the scribe's other commitment. The student may only learn that a clash exists.

## 5. Cut-off times (31 December)

| By | What must be true |
|---|---|
| 2:30 AM | Shared functions in section 4 are on `main` |
| 4:00 AM | Live site works, and all 6 logins work on it |
| 10:30 AM | Every developer's own pages work, and the team does the design check |
| 12:00 noon | The full exam-morning story runs on the live site |
| 1:30 PM | All 14 must-have features work live. If not, no extras. |
| 3:00 PM | Feature freeze. Unfinished extras are removed. |
| 3:30 PM | Record the video |
| **4:30 PM** | **Last commit.** Note the full commit ID. |
| 5:00 PM | Submit on the portal |
| **6:00 PM** | **Hard limit. Any later commit disqualifies the team.** |

Take turns sleeping. If you fall behind, use the cut list in `docs/IMPLEMENTATION_PLAN.md`.

## 6. Git rules

1. Claude writes files. **The developer commits and pushes** in GitHub Desktop, under their own name.
2. Before each work session: **Fetch origin**, then **Pull origin**.
3. Everyone works on `main`, in small commits, one per finished piece.
4. Before each push: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass.
5. Never force-push or rewrite history. The rules ask for a clear, progressive commit history.
6. Read what you commit. Organisers may ask for a live walkthrough of the code.

AI help must still be disclosed in the README and `/docs`. Tell Dev 3 which AI tools you used and for what.

## 7. Code rules

- `src/domain`: pure rules only, with no database, clock or page code.
- `src/server`: every read and write. Each function takes `db` and the logged-in user, and checks role **and ownership** itself. If the user may not see a record, behave as if it does not exist (`notFound()`).
- Pages and actions: call `requireRole("...")` first. Validate every form with Zod on the server.
- All visible text goes in your own `src/i18n` file.
- Convert dates only with `fromDhaka`, `dhakaDate` and `dhakaTime`. The server runs on UTC.
- Use the existing `Field` and `ErrorSummary` components. Add no new packages without asking Dev 3.
- Keep each role page's current main heading, because the browser tests check it.
- Changes that touch more than one table go in one transaction.
- Service tests use `createTestDb()` from `tests/test-db.ts`. No database setup is needed.

**Accessibility, on every page:** works by keyboard alone, visible labels, errors tied to their field, focus moves to the error summary, status in words, works at 360 px wide, one main heading, page title set, no serious faults in the axe scan.

**Honesty:** made-up data only, no secrets in the repo, "simulated" labels where needed, and no claims of testing with blind users.

## 8. Running it locally

You need Node.js 22 or newer and **your own** Postgres database: a separate free Neon project or branch, or a local install.

```text
npm ci
copy .env.example .env      (then fill in DATABASE_URL and SESSION_SECRET)
npm run db:setup
npm run dev
```

**Never put the live site's database link in your local `.env`.** `npm run db:reset` deletes all data in whichever database it points to. Never paste database links or secrets into any chat.

## 9. Frontend: how three people build one design

Each developer builds the **frontend and backend of their own pages**. Nobody owns "all the frontend". The site looks like one product because everyone uses the same parts, and **Dev 1 owns those parts**.

**Already there:** colours, fonts, headings, focus style, `.button`, `.button-secondary` and `.input` in `src/app/globals.css`; `Field` and `ErrorSummary` in `src/components/form.tsx`; the header and footer in `site-frame.tsx`. Colours and wording rules are in `docs/DESIGN.md`.

**Dev 1 adds these to `src/components/` by 2:30 AM:**

| Part | For |
|---|---|
| `SelectField`, `TextAreaField` | Lists (centre, scribe, meeting point) and long text (officer's reason), with the same label, hint and error style as `Field` |
| `SubmitButton` | Shows that a form is being sent and prevents double clicks |
| `Card` | One paper, invitation, nomination or roster entry, with a heading |
| `Notice` | Success, information and warning messages, announced to screen readers |
| `ConfirmAction` | Asks before deleting, withdrawing or resetting, and says what will be lost |
| `EmptyState` | A message and next step when a list is empty |
| `StatusLabel` | Paper status in words |

`Field` uses its name as its HTML id. Pages with several forms, such as the officer's list, would repeat ids and break labels. Dev 1 adds an optional `id` to every field part, and `ErrorSummary` gets a unique heading id.

**Rules for every page**

1. Use the shared parts first. If one is missing, ask Dev 1. Do not make your own version.
2. Use only the colour names in `globals.css`, such as `text-ink` and `bg-surface`. No new colours, fonts or CSS files.
3. Same page order everywhere: main heading, notice or error summary, the most important action, then the details.
4. One column on phones. Lists are cards, so nobody scrolls sideways.
5. One main button (`.button`) per form or card. Other actions use `.button-secondary`.
6. Only Dev 1 changes `src/components/**`, `globals.css` and the logged-in header.

**Design check at 10:30 AM:** open all pages side by side at 360 px and on a laptop. Each developer fixes their own pages, and Dev 1 fixes shared parts.

---

# Developer 1: Student

**You own:** the student's timetable, nominations, paper status, standby activation and notifications, plus the shared page parts everyone uses.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. I am Developer 1 of 3. Read CLAUDE.md, docs/SRS.md, docs/DESIGN.md and docs/DATABASE.md, then the code in src/. Below are Part A (shared rules) and my section of our work split. Build only my section and edit only files I own. Start with my shared functions. Build both the frontend and backend of my pages, using the shared parts in src/components. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with the SRS, ask me.
>
> [paste Part A and the Developer 1 section here]

## Step 1: Shared functions (by 2:30 AM)

Build the Dev 1 rows of Part A, section 4. Push in this order: the text split, the shared page parts (section 9), then the rest. The others need the first two before they can build pages.

## Step 2: Timetable (M2)

Pages: `/student`, `/student/papers/new`, `/student/papers/[id]/edit`. Service: `src/server/papers.ts`.

- [ ] Add, edit and delete papers: subject, date, start, end, centre, room, extra minutes (FR-2.1)
- [ ] End is after start. Extra minutes are a whole number from 0 to 180. (FR-2.2)
- [ ] Extra minutes fill in from `defaultExtraMinutes()` and stay editable (FR-2.3)
- [ ] Changing date, start, end, centre or room calls `restartChecks()` and notifies the student and affected scribes, all in one transaction (FR-2.4)
- [ ] Changing only extra minutes does not restart checks, but clash flags are worked out again (FR-2.5)
- [ ] Warn when two of the student's own papers overlap, using `attendanceWindow` and `overlaps` (FR-2.6)
- [ ] Deleting asks for confirmation and notifies the paper's scribes (FR-2.7)

**Done when:** three papers can be added using only the keyboard.

## Step 3: One paper and nominations (M3, M6)

Page: `/student/papers/[id]`. Service: `src/server/nominations.ts`.

- [ ] Show the paper, its status and next step (`StatusLabel`), both scribes, officer decision with reason, name and time, and arrival if recorded (FR-6.1, FR-6.2, FR-7.3, FR-9.5)
- [ ] Nominate one main and one standby, or leave a place as "not found yet" (FR-3.1)
- [ ] The same scribe cannot hold both places (FR-3.2)
- [ ] Show class and clash flags **before** submitting. The student may still continue. (FR-3.3)
- [ ] Say only that a clash exists, never what it is (FR-3.4)
- [ ] After a decline, withdrawal or rejection, the place reopens and the old record is kept (FR-3.5)
- [ ] Link to `/check/[id]` for each live check
- [ ] Notify the scribe when invited

For HSC and university, show "No class limit is set for this level. The officer will check." Never say the scribe is eligible.

**Done when:** both scribes see their invitations, and an SSC student choosing the Class 9 scribe (Shuvo Sample) is warned.

## Step 4: Standby activation (M8, your half)

- [ ] Offer activation only when `canActivateStandby()` is true (FR-8.3)
- [ ] Activating sets `activatedAt`, and notifies the standby and the centre's coordinator
- [ ] The paper stays At risk until the standby's check is confirmed, then reads Ready with "Standby in use. No further backup." (FR-8.4)
- [ ] While an activated standby is in place, do not offer new nominations. The database would allow them, but the status rule ignores them.

## Step 5: Notifications (M11)

- [ ] `/notifications` lists the user's own notices, newest first, with links and "mark as read"
- [ ] Header link with the unread count, for every role
- [ ] Any SMS preview is labelled "Simulated SMS"

You send: invitation sent, paper edited, paper deleted, standby activated.

## Your tests

- [ ] T10: a student opening another student's paper gets "not found" (try `SEED.otherPaperToday`)
- [ ] T13: SSC student and Class 9 scribe gives a warning, but can continue
- [ ] T6: activation is refused without acceptance and approval, and the paper is not Ready without a confirmed check
- [ ] T17: accessibility scan of your pages
- [ ] Manual: keyboard and screen reader only, log in, add three papers, nominate, and find the paper still At risk

## Extra, only after 1:30 PM and if all must-haves work live

**A3 Bangla interface:** Bangla and English switch, with Bangla numerals. A fluent Bangla speaker must check the wording.

---

# Developer 2: Scribe and two-sided check

**You own:** the project's main idea, the two-sided check, plus everything the scribe does.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. I am Developer 2 of 3. Read CLAUDE.md, docs/SRS.md, docs/DESIGN.md, docs/DATABASE.md and docs/SECURITY.md, then the code in src/, especially src/domain/check.ts. Below are Part A (shared rules) and my section of our work split. Build only my section and edit only files I own. Start with my shared functions. Build both the frontend and backend of my pages, using the shared parts in src/components. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with the SRS, ask me.
>
> [paste Part A and the Developer 2 section here]

## Step 1: Shared functions (by 2:30 AM)

Build `openCheck`, `restartChecks`, `closeChecks` and `getFlags` with tests. The other two are waiting for them. Until Dev 3 pushes `getSettings`, use `DEFAULT_SSC_CLASS_LIMIT` and `DEFAULT_REPORTING_MINUTES`.

A clash is any overlap with the scribe's busy blocks **or** the window of another paper they have accepted.

## Step 2: The two-sided check (M5)

Page: `/check/[id]`. Service: `src/server/checks.ts`. The rules exist already: `editableFields`, `submitAnswers`, `confirmPlan`, `compareAnswers`. You load the check, call the rule and save the result.

- [ ] Only that nomination's student and scribe can open it. Everyone else gets "not found".
- [ ] Each side answers date, start time, centre, room and meeting point (FR-5.1)
- [ ] Centre and meeting point are chosen from lists (FR-5.2)
- [ ] **The other side's answers never reach the browser**, not in props, hidden fields or errors. After a mismatch, name the item but not the other person's value. (FR-5.3)
- [ ] After one side submits, show "Waiting for the other person"
- [ ] A mismatch names each item for both sides, and only those reopen (FR-5.4)
- [ ] If both agree but differ from the saved paper, say "You both differ from the saved timetable"
- [ ] When everything matches, each side confirms separately (FR-5.5)
- [ ] A change after a match or confirmation clears both confirmations (FR-5.6)
- [ ] The form does not show saved timetable values beside the questions (FR-5.7)
- [ ] Each submit and confirm locks the check row in a transaction (`for update`)

**Saved formats:** date `YYYY-MM-DD`, start time `HH:mm`, centre is the centre's id, meeting point is its id. When the state becomes Mismatch, set both `submittedAt` columns to null and fill `reopenedFields`.

You send: mismatch found, confirmations cleared.

**Done when:** in two browsers, the student enters 10:00 and the scribe 14:00, both see "Start time differs", fix it, confirm, and the check is confirmed.

## Step 3: Scribe page (M4)

Page: `/scribe`. Service: `src/server/scribe.ts`.

- [ ] Add and remove busy blocks with start, end and label (FR-4.1)
- [ ] Each invitation shows subject, date, centre, main or standby, and the full attendance window (FR-4.2)
- [ ] A clash is shown before accepting (FR-4.3)
- [ ] Accept or decline. Accepting calls `openCheck()` in the same transaction. (FR-4.4)
- [ ] Accepted papers link to their check
- [ ] Notify the student when the scribe accepts or declines

**Done when:** a paper ending at 12:00 with 30 extra minutes flags a 12:15 class. The seed has this case on the Mathematics paper's day for Rafi, but it shows only once he is nominated for that paper.

## Step 4: Report absence (M8, your half)

- [ ] One button and one confirmation withdraws the scribe from **that paper only** (FR-8.1)
- [ ] Sets the response to Withdrawn and calls `closeChecks()`, in one transaction
- [ ] Notifies the student and that centre's coordinator, and tells the student a standby is needed (FR-8.2)
- [ ] Works for the main scribe and for an activated standby

## Your tests

- [ ] T3: the raw response contains none of the other side's answers before both submit, or after a mismatch
- [ ] T4: a change after one side confirms clears both confirmations, saved in the database
- [ ] T5: `restartChecks` closes the check and opens a new version with empty answers
- [ ] An outsider cannot open or submit to a check
- [ ] T17: accessibility scan of your pages
- [ ] **T16, by noon:** browser test of the whole exam-morning story in `tests/e2e/story.spec.ts`: absence, activation, 14:00 against 10:00, fix, confirm, Ready, arrival. It needs Dev 1's and Dev 3's parts.

## Extras, only after 1:30 PM and if all must-haves work live

**A5 saved agreement:** a dated, readable record of the confirmed plan. Then **A2 picture and number mode**.

---

# Developer 3: Staff pages, public pages and live site

**You own:** the live site, the officer, coordinator and admin pages, the calculator, and all documentation. This suits the repository owner, because connecting Vercel may need the owner's access.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. I am Developer 3 of 3. Read CLAUDE.md and everything in docs/, then the code in src/. Below are Part A (shared rules) and my section of our work split. Build only my section and edit only files I own. Start with step 1. Build both the frontend and backend of my pages, using the shared parts in src/components. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with the SRS, ask me.
>
> [paste Part A and the Developer 3 section here]

## Step 1: Settings and live site (settings by 2:30 AM, live by 4:00 AM)

- [ ] Build and push `getSettings()`
- [ ] You, not Claude: import the repo into Vercel, add **Neon** under Storage on the free plan, and pick Singapore if offered
- [ ] You, not Claude: add `SESSION_SECRET` (32 or more random characters) and `CRON_SECRET` (16 or more) in Vercel's environment variables
- [ ] Check all 6 logins on the live site, and that a scribe opening `/officer` is refused
- [ ] Check that the site opens in a private window without a Vercel login
- [ ] Send the live link to the team

Migrations and first-time demo data run automatically in the Vercel build (`vercel-build`).

## Step 2: "Can I make it?" (M10)

Page: `/journey`, public. Uses `assessJourney()`. It needs no database.

- [ ] Inputs: first exam's end, second exam's start, travel, delay allowance, rest and reporting time. Hours are zero or more. (FR-10.2)
- [ ] Shows the result in words, available and needed hours, and hours spare or short (FR-10.3)
- [ ] Says travel times are the user's own estimates (FR-10.4)

With travel 10 h, delay 3 h, rest 7 h and reporting 1 h:

| First exam ends | Second starts | Available | Result |
|---|---|---|---|
| Fri 12:00 | Sat 10:00 | 21 h | Tight, 1 h to spare |
| Fri 16:30 | Sat 10:00 | 16.5 h | Risky, 3.5 h short |
| Fri 12:00 | Fri 11:00 | -2 h | Not possible |
| Fri 12:00 | Sat 14:00 | 25 h | Safe, 5 h to spare |

## Step 3: Officer page (M7)

Page: `/officer`. Service: `src/server/officer.ts`.

- [ ] List nominations with approval Pending that are invited or accepted, with flags from `getFlags()`. Flagged ones first. (FR-7.1)
- [ ] Approve or reject, with a required reason for **both** (FR-7.2)
- [ ] Save the reason, officer and time (FR-7.3)
- [ ] Flags never block a decision (FR-7.4)
- [ ] Rejecting calls `closeChecks()` in the same transaction
- [ ] Notify the student and the scribe

## Step 4: Coordinator page (M9)

Page: `/coordinator`. Service: `src/server/coordinator.ts`.

- [ ] Only papers at the coordinator's own centre (FR-9.1)
- [ ] Opens on today in Dhaka, with a choice of another date (FR-9.2)
- [ ] Shows student, room, start time, active scribe (`activeNomination()`) and confirmation status. No scribe first, then unconfirmed. (FR-9.3)
- [ ] Record identity checked and arrival time, only for the active, approved scribe (FR-9.4, FR-9.5)

## Step 5: Admin, reset and nightly reset (M14)

- [ ] View users, and add or edit centres and the SSC class limit (FR-14.4)
- [ ] "Reset demo" with a confirmation step, calling `seedDemo()` (FR-14.3)
- [ ] `/api/cron/reset`, refused unless the `Authorization` header is `Bearer` plus `CRON_SECRET`, with a once-a-day entry in `vercel.json`

## Step 6: `/docs`, README and home page (M13)

- [ ] `/docs`, public: overview, Domain B and target 10.2, setup, all demo logins, how to run tests, simulated parts, libraries with versions, AI tools and what each contributed, what the team built, limits (FR-13.1)
- [ ] The README matches what works in the final commit
- [ ] The home page links to the calculator and `/docs`, and no longer says "being built"
- [ ] Update "Who does what" in `docs/IMPLEMENTATION_PLAN.md`, since developers now commit, not Claude
- [ ] Tick off finished items in the plan as developers report them

## Your tests

- [ ] T14: an officer cannot decide without a reason
- [ ] T15: a coordinator cannot see or record arrival for another centre's paper (try `SEED.otherPaperDoyel`)
- [ ] The reset address refuses requests without the secret
- [ ] T17: accessibility scan of your pages
- [ ] Final pass: security headers and cookie on the live site, `npm audit --omit=dev`, no secrets in the history

## Before submitting

- [ ] Repo is public and was created after 30 December, 6:00 PM
- [ ] Live link, video and every login work in a private window
- [ ] Video is 3:00 or shorter, public, with simulated parts labelled on screen
- [ ] The commit ID on the form matches the deployed version
- [ ] Domain B, target 10.2 selected. It cannot be changed later.
- [ ] No commits after submission

## Extras, only after 1:30 PM and if all must-haves work live

**A4 seven-day readiness list**, then **A6 audit history**, then **A1 budget planner**.

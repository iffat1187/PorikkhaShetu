# PorikkhaSetu: relay plan for 3 developers

We work **one after another**, not at the same time.

| Turn | Developer | Share | Job |
|---|---|---|---|
| 1 | **Nusrat** | 40% | Shared page parts, student timetable, nominations, paper status, scribe page, notifications |
| 2 | **Mahin** | 40% | Officer review, two-sided check, absence and standby, coordinator page |
| 3 | **Iffat** | 20%, plus full testing | Calculator, admin and reset, `/docs` and README, then debug **100% of the website** |

Each developer also debugs their own section before handing over.

**There are no time limits between turns. Work as fast as you can, and hand over as soon as you finish.** Only the final deadlines are fixed (31 December 2026, Bangladesh time):

- **4:30 PM:** our last commit
- **5:00 PM:** submit
- **6:00 PM:** hard limit. Any later commit disqualifies the team.

Iffat needs enough time before 4:30 PM to finish her part and test everything, so the first two turns should not use up the day.

This plan replaces the phase order, times and "Who does what" table in `docs/IMPLEMENTATION_PLAN.md`. The behaviour rules in `docs/SRS.md` still apply.

How to use this file: everyone reads **Part A**. On your turn, open your own section and paste its starter prompt into your Claude account.

---

# Part A: For everyone

## 1. Relay rules

1. **Only the developer whose turn it is pushes code.** This avoids merge conflicts.
2. **Hand over as soon as your section is done and debugged.** If you get stuck on something small, list it in the handover note and hand over anyway.
3. If you must stop or sleep before finishing, push what works and send the handover note, so the next person can continue.
4. Before you start, **Fetch origin** and **Pull origin** in GitHub Desktop.
5. Debug first, then build. Do not add features on top of broken ones.
6. If you find a bug in earlier work, you may fix it in any file. Tell the person who wrote it, so they can still explain the code.

**While waiting for your turn,** do not push code. You can sleep, try the live site as each role and send bugs to the current developer, set up your own test database, or work on the video script.

## 2. Handover checklist

The developer finishing their turn does all of this:

- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass
- [ ] Everything is committed and pushed, and the live site shows the latest version
- [ ] You have debugged your own section, using its "Debug your own section" step
- [ ] You have tried your features on the live site, as each role that uses them
- [ ] The README describes only what works now
- [ ] You have sent this note in the team chat:

```text
HANDOVER from [name], commit [id], live link [link]
Finished:
Not finished:
Known bugs:
Anything surprising in the code:
AI tools I used, and for what:
```

- [ ] The next developer has replied that they have pulled the code and started

## 3. What was already built (at commit `42d7495`)

- All database tables, the first migration, demo data and 6 demo logins
- Login, sessions, login limit and role checks
- Every business rule, as tested functions in `src/domain`
- Home and login pages, header, text fields, error summary, and an empty page for each role
- 48 passing tests

Do not rewrite the rules in `src/domain`. Connect them to pages and the database. If you find a real bug there, add a test that shows it, then fix it.

Iffat has set up Vercel and Neon. Nusrat confirms that the live site works in her step 1.

## 4. Git rules

1. Claude writes files. **You commit and push** in GitHub Desktop, under your own name.
2. Make one small commit per finished piece. The rules ask for a clear, progressive history.
3. If a GitHub issue covers the work, add its number, such as `Add settings function (closes #4)`.
4. Never force-push or rewrite history.
5. Read what you commit. Organisers may ask any of us for a live walkthrough of the code.

AI help must still be disclosed in the README and `/docs`.

## 5. Code rules

- `src/domain`: pure rules only, with no database, clock or page code.
- `src/server`: every read and write. Each function takes `db` and the logged-in user, and checks role **and ownership** itself. If the user may not see a record, show "not found".
- Pages and actions call `requireRole("...")` first, or `requireUser()` plus an ownership check when a page serves more than one role. Every form is validated with Zod on the server.
- All visible text goes in `src/i18n/en.ts`.
- Convert dates only with `fromDhaka`, `dhakaDate` and `dhakaTime`. The server runs on UTC.
- Changes that touch more than one table go in one transaction.
- Service tests use `createTestDb()` from `tests/test-db.ts`.
- Keep each role page's current main heading, because browser tests check it.
- Ask the team before adding a package or changing the database schema.

## 6. Frontend rules

Each developer builds the frontend and backend of their own features. Nusrat builds the shared parts first, and everyone after her uses them, so the website looks like one product.

1. Use the shared parts in `src/components`. If one is missing, add it there for everyone.
2. Use only the colour names in `src/app/globals.css`. No new colours, fonts or CSS files.
3. Same page order everywhere: main heading, notice or error summary, main action, details.
4. One column on phones. Lists are cards, so nobody scrolls sideways.
5. One main button (`.button`) per form or card. Other actions use `.button-secondary`.

**Accessibility (M12), on every page:** works by keyboard alone, visible labels, errors tied to their field, focus moves to the error summary, status in words, works at 360 px wide, one main heading, page title set, no serious faults in the axe scan (T17).

**Honesty:** made-up data only, no secrets in the repo, "simulated" labels where needed, and no claims of testing with blind users.

## 7. Running it locally

You need Node.js 22 or newer and **your own** Postgres database, such as a separate free Neon project.

```text
npm ci
copy .env.example .env      (then fill in DATABASE_URL and SESSION_SECRET)
npm run db:setup
npm run dev
```

**Never put the live site's database link in your local `.env`.** `npm run db:reset` deletes all data in whichever database it points to. Never paste database links or secrets into any chat.

---

# Developer 1: Nusrat (40%)

**Goal:** the website stands. Logins work on the live site, and students and scribes can use their main features.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. Three developers work one after another, and I am first. Read CLAUDE.md, docs/TEAM_SPLIT.md and everything else in docs/, then the code in src/. If docs/TEAM_SPLIT.md is missing, ask me to paste it. Build only the "Developer 1: Nusrat" section, in order. Build both the frontend and backend. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with docs/SRS.md, ask me.

## Step 1: Check the live site

Iffat has created Vercel and Neon. Nusrat checks this herself:

- [ ] The site opens in a private window without a Vercel login
- [ ] All 6 logins work, and a scribe opening `/officer` is refused
- [ ] A push to `main` updates the live site

If logins fail, the likely causes are a missing `SESSION_SECRET`, a missing database connection, or no redeploy after adding them. Only Iffat can fix those in Vercel. Tell her, and keep building on your own computer meanwhile.

## Step 2: Shared page parts

In `src/components/`:

| Part | For |
|---|---|
| `SelectField`, `TextAreaField` | Lists and long text, in the same style as `Field` |
| `SubmitButton` | Shows a form is being sent and prevents double clicks |
| `Card` | One paper, invitation, nomination or roster entry |
| `Notice` | Success, information and warning messages, announced to screen readers |
| `ConfirmAction` | Asks before deleting, withdrawing or resetting, and says what will be lost |
| `EmptyState` | A message and next step when a list is empty |
| `StatusLabel` | Paper status in words, next step, who must take it, and the "no further backup" note |

`Field` uses its name as its HTML id, so a page with several forms would repeat ids and break labels. Add an optional `id` to every field part, and give `ErrorSummary` a unique heading id.

## Step 3: Shared server functions

Mahin and Iffat need these too.

| Function | What it does |
|---|---|
| `getSettings(db)` in `settings.ts` | SSC class limit and reporting minutes, falling back to the defaults |
| `notify(db, items)` in `notify.ts` | Saves one notification per person |
| `getFlags(db, ...)` in `flags.ts` | Class flag, and whether a clash exists with a busy block or another accepted paper. It must not return what the clash is. |
| `getPaperStatuses(db, paperIds)` in `paper-status.ts` | Loads nominations and latest checks, then calls `paperStatus()` |
| `openCheck`, `restartChecks`, `closeChecks` in `checks.ts` | Open a check for a nomination, restart every live check on a paper with empty answers, or close one |
| `formatDate`, `formatTime`, `formatWindow` in `src/i18n/format.ts` | Full dates in Bangladesh time |

## Step 4: Student timetable (M2)

Pages: `/student`, `/student/papers/new`, `/student/papers/[id]/edit`.

- [ ] Add, edit and delete papers: subject, date, start, end, centre, room, extra minutes (FR-2.1)
- [ ] End is after start. Extra minutes are a whole number from 0 to 180. (FR-2.2)
- [ ] Extra minutes fill in from `defaultExtraMinutes()` and stay editable (FR-2.3)
- [ ] Changing date, start, end, centre or room calls `restartChecks()` and notifies the student and affected scribes (FR-2.4)
- [ ] Changing only extra minutes does not restart checks, but clash flags are worked out again (FR-2.5)
- [ ] Warn when two of the student's own papers overlap (FR-2.6)
- [ ] Deleting asks for confirmation and notifies the paper's scribes (FR-2.7)

## Step 5: Nominations and paper status (M3, M6)

Page: `/student/papers/[id]`.

- [ ] Status and next step on every paper (FR-6.1, FR-6.2)
- [ ] Nominate one main and one standby, or leave a place as "not found yet" (FR-3.1)
- [ ] The same scribe cannot hold both places (FR-3.2)
- [ ] Class and clash flags show **before** submitting. The student may still continue. (FR-3.3)
- [ ] Say only that a clash exists, never what it is (FR-3.4)
- [ ] After a decline, withdrawal or rejection, the place reopens and the old record is kept (FR-3.5)
- [ ] Notify the scribe when invited

For HSC and university, show "No class limit is set for this level. The officer will check."

## Step 6: Scribe page (M4)

Page: `/scribe`.

- [ ] Add and remove busy blocks (FR-4.1)
- [ ] Each invitation shows subject, date, centre, main or standby, and the full attendance window (FR-4.2)
- [ ] A clash is shown before accepting (FR-4.3)
- [ ] Accept or decline. Accepting calls `openCheck()` in the same transaction. (FR-4.4)
- [ ] Notify the student either way

## Step 7: Notifications page (M11)

- [ ] `/notifications` lists the user's own notices, newest first, with links and "mark as read"
- [ ] Header link with the unread count, for every role
- [ ] Any SMS preview is labelled "Simulated SMS"

## Step 8: Debug your own section

- [ ] Go through every checkbox in your section on the live site, as each role that uses it
- [ ] Try bad input: empty fields, wrong values, a double click on submit
- [ ] Try to break access: change the id in the address, open another role's page
- [ ] Try it at phone width and with the keyboard only
- [ ] Run the accessibility scan (T17) on your pages
- [ ] Fix crashes and access problems first, then wrong results, then looks. Add a test for each wrong result you fix.

## Tests

- [ ] T5: editing the paper's time closes the check and opens a new version
- [ ] T10: a student cannot open another student's paper (try `SEED.otherPaperToday`)
- [ ] T13: an SSC student choosing the Class 9 scribe is warned and can continue

## Ready to hand over when

- [ ] Three papers can be added on the live site using only the keyboard
- [ ] Both scribes see their invitations and can accept
- [ ] The 12:15 class is flagged: nominate Rafi for the seeded Mathematics paper
- [ ] The [handover checklist](#2-handover-checklist) is done

---

# Developer 2: Mahin (40%)

**Goal:** fix what is broken, then build the main idea of the project, so the full exam-morning story works, from absence to arrival.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. Three developers work one after another, and I am second. Read CLAUDE.md, docs/TEAM_SPLIT.md and everything else in docs/, then the code in src/, especially src/domain/check.ts. The first developer's handover note is below. Follow the "Developer 2: Mahin" section in order. Start with step 1: find and fix bugs in the existing work before adding anything. Build both the frontend and backend, using the shared parts in src/components. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with docs/SRS.md, ask me.
>
> [paste Nusrat's handover note here]

## Step 1: Check Nusrat's work

- [ ] Pull, then run lint, type check, tests and build
- [ ] Go through every checkbox in Nusrat's steps 4 to 7 on the live site, as student and as both scribes
- [ ] Try bad input: end before start, 200 extra minutes, empty fields, a double click on submit
- [ ] Try to break access: change the paper id in the address, open another role's page
- [ ] Try it at phone width and with the keyboard only
- [ ] Fix in this order: crashes, access problems, wrong results, then looks. Add a test for each wrong result you fix.
- [ ] Finish anything Nusrat listed as unfinished

Do not get stuck on small bugs. Write them down for Iffat's full test and move on.

## Step 2: Officer review (M7)

Page: `/officer`.

- [ ] List pending nominations that are invited or accepted, with their flags. Flagged ones first. (FR-7.1)
- [ ] Approve or reject, with a required reason for **both** (FR-7.2)
- [ ] Save the reason, officer and time, and show them to the student (FR-7.3)
- [ ] Flags never block a decision (FR-7.4)
- [ ] Rejecting calls `closeChecks()`
- [ ] Notify the student and the scribe

## Step 3: Two-sided check (M5), the most important feature

Page: `/check/[id]`. The rules exist: `editableFields`, `submitAnswers`, `confirmPlan`.

- [ ] Only that nomination's student and scribe can open it
- [ ] Each side answers date, start time, centre, room and meeting point (FR-5.1). Centre and meeting point are lists. (FR-5.2)
- [ ] **The other side's answers never reach the browser**, not in props, hidden fields or errors. After a mismatch, name the item but not the other person's value. (FR-5.3)
- [ ] After one side submits, show "Waiting for the other person"
- [ ] Each mismatch is named for both sides, and only those items reopen (FR-5.4)
- [ ] If both agree but differ from the saved paper, say "You both differ from the saved timetable"
- [ ] When everything matches, each side confirms separately (FR-5.5)
- [ ] A change after a match or confirmation clears both confirmations (FR-5.6)
- [ ] The form does not show saved timetable values beside the questions (FR-5.7)
- [ ] Each submit and confirm locks the check row in a transaction (`for update`)
- [ ] Notify both sides of a mismatch, and when confirmations are cleared
- [ ] The student's paper page and the scribe's page link to the check

**Saved formats:** date `YYYY-MM-DD`, start time `HH:mm`, centre and meeting point as their ids. On a mismatch, set both `submittedAt` columns to null and fill `reopenedFields`.

## Step 4: Absence and standby (M8)

- [ ] A scribe withdraws from **one paper only**, with one button and one confirmation (FR-8.1). This calls `closeChecks()`.
- [ ] The student and that centre's coordinator are notified, and the student is told a standby is needed (FR-8.2)
- [ ] The student can activate the standby only when `canActivateStandby()` is true (FR-8.3)
- [ ] Activating sets `activatedAt`, and notifies the standby and the coordinator
- [ ] The paper stays At risk until the standby's check is confirmed, then reads Ready with "Standby in use. No further backup." (FR-8.4)
- [ ] While an activated standby is in place, offer no new nominations

## Step 5: Coordinator page (M9)

Page: `/coordinator`.

- [ ] Only papers at the coordinator's own centre (FR-9.1)
- [ ] Opens on today in Dhaka, with a choice of another date (FR-9.2)
- [ ] Shows student, room, start time, active scribe and confirmation status. No scribe first, then unconfirmed. (FR-9.3)
- [ ] Record identity checked and arrival time, only for the active, approved scribe. It appears on the student's paper. (FR-9.4, FR-9.5)

## Step 6: Debug your own section

- [ ] Go through every checkbox in your section on the live site, as each role that uses it
- [ ] Try bad input: empty fields, wrong values, a double click on submit
- [ ] Try to break access: change the id in the address, open another role's page
- [ ] Try it at phone width and with the keyboard only
- [ ] Run the accessibility scan (T17) on your pages
- [ ] Look for the other side's answers in the check page's raw response (browser developer tools, Network tab)
- [ ] Try two people submitting at the same moment, and an old browser tab
- [ ] Fix crashes and access problems first, then wrong results, then looks. Add a test for each wrong result you fix.

## Tests

- [ ] T3: the raw response contains none of the other side's answers
- [ ] T4: a change after one side confirms clears both confirmations, saved in the database
- [ ] T6: no takeover without approval and a confirmed check
- [ ] T14: an officer cannot decide without a reason
- [ ] T15: a coordinator cannot see or change another centre's paper (try `SEED.otherPaperDoyel`)
- [ ] T16: a browser test of the whole story: absence, activation, 14:00 against 10:00, fix, confirm, Ready, arrival

## Ready to hand over when

- [ ] In two browsers on the live site, a student and scribe disagree on the time, fix it and confirm, and the paper reads Ready
- [ ] The main scribe withdraws and the standby takes over, ending in Ready
- [ ] The coordinator records the arrival, and it shows on the student's paper
- [ ] The [handover checklist](#2-handover-checklist) is done

---

# Developer 3: Iffat (20%, plus testing everything)

**Goal:** finish the last features, then make the whole website reliable and ready to submit.

## Starter prompt

> You are helping me build PorikkhaSetu, a hackathon project. Three developers work one after another, and I am third and last. Read CLAUDE.md, docs/TEAM_SPLIT.md and everything else in docs/, then the code in src/. The second developer's handover note is below. Follow the "Developer 3: Iffat" section in order. Start with step 1: find and fix bugs in the existing work before adding anything. Build both the frontend and backend, using the shared parts in src/components. Do not commit, push or open pull requests: I do that myself in GitHub Desktop. After each step, tell me what changed, how to test it, and a suggested commit message. If something is unclear or conflicts with docs/SRS.md, ask me.
>
> [paste Mahin's handover note here]

## Step 1: Check Mahin's work

- [ ] Pull, then run lint, type check, tests and build
- [ ] Run the full story on the live site in two browsers: nominate, accept, approve, mismatch, fix, confirm, Ready, absence, standby, Ready, arrival
- [ ] Look for the other side's answers in the check page's raw response (browser developer tools, Network tab)
- [ ] Try two people submitting at the same moment, a double click, and an old browser tab
- [ ] Fix crashes and access problems first, then finish anything listed as unfinished

## Step 2: "Can I make it?" (M10)

Page: `/journey`, public, no database. Uses `assessJourney()`.

- [ ] Inputs: first exam's end, second exam's start, travel, delay, rest and reporting time. Hours are zero or more. (FR-10.2)
- [ ] Result in words, available and needed hours, and hours spare or short (FR-10.3)
- [ ] Says travel times are the user's own estimates (FR-10.4)

With travel 10 h, delay 3 h, rest 7 h and reporting 1 h:

| First exam ends | Second starts | Result |
|---|---|---|
| Fri 12:00 | Sat 10:00 | Tight, 1 h to spare |
| Fri 16:30 | Sat 10:00 | Risky, 3.5 h short |
| Fri 12:00 | Fri 11:00 | Not possible |
| Fri 12:00 | Sat 14:00 | Safe, 5 h to spare |

## Step 3: Admin and reset (M14)

- [ ] "Reset demo" with a confirmation step, calling `seedDemo()` (FR-14.3)
- [ ] `/api/cron/reset`, refused unless the `Authorization` header is `Bearer` plus `CRON_SECRET`, with a once-a-day entry in `vercel.json`
- [ ] View users, and add or edit centres and the SSC class limit (FR-14.4)

## Step 4: `/docs`, README and home page (M13)

- [ ] `/docs`, public: overview, Domain B and target 10.2, setup, all demo logins, how to run tests, simulated parts, libraries with versions, AI tools and what each contributed, what the team built, limits (FR-13.1)
- [ ] The README matches what works in the final commit
- [ ] The home page links to the calculator and `/docs`, and no longer says "being built"
- [ ] Update `docs/IMPLEMENTATION_PLAN.md` to match this relay plan and what was finished

## Step 5: Debug your own section

- [ ] The four calculator cases above give the right results, and bad input shows clear errors
- [ ] Only the admin can reset, and the reset address refuses requests without the secret
- [ ] Every link and login on `/docs` works

## Step 6: Debug 100% of the website

Test everything, including parts that Nusrat and Mahin already tested. Send big problems to the person who wrote that part, and fix small ones yourself.

- [ ] Every checkbox in all three sections works on the live site
- [ ] All automated tests, including the browser tests, pass in one final run

- [ ] Every role, every page, on the live site, on a phone and a laptop
- [ ] Keyboard and screen reader only: log in as the student, add three papers, nominate scribes, find the paper still At risk
- [ ] All pages look like one website
- [ ] T17: accessibility scan of every page
- [ ] Security headers and session cookie on the live site, `npm audit --omit=dev`, no secrets in the history
- [ ] Reset the demo and check that the story works again from the start

**If time runs short,** cut in this order: editing users and centres (keep the reset button), then choosing another roster date. Never cut the full test. Remove anything cut from the README, `/docs` and video.

---

# Everyone: finish and submit

In this order, after Iffat's full test:

1. No new features. Bug fixes only.
2. Reset the demo. Each person tests two roles on the live site and sends bugs to Iffat.
3. Record the video, using the script in `docs/IMPLEMENTATION_PLAN.md`.
4. **By 4:30 PM: last commit.** Record the full commit ID and check that the live site runs it.
5. Upload the video and open it in a private window.
6. **By 5:00 PM:** the Team Leader submits on the official portal.

**Before submitting**

- [ ] The repo is public and was created after 30 December, 6:00 PM
- [ ] The live link, video and every login work in a private window
- [ ] The video is 3:00 or shorter, public, with simulated parts labelled on screen
- [ ] The commit ID on the form matches the live site
- [ ] Domain B, target 10.2 selected. It cannot be changed later.
- [ ] All libraries and AI tools are disclosed in the README and `/docs`
- [ ] No commits after submission. The repo, site and video stay public until the results.

**Extras (A1 to A6):** only if every must-have works live and the full test is finished. Start with A4, the seven-day readiness list. Remove anything unfinished before the last commit.

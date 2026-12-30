# Implementation Plan

**Deadline: 31 December 2026, 6:00 PM Bangladesh time.** Any commit after that disqualifies the entry, so our own last commit is at **4:30 PM**.

The times below are cut-offs, not estimates. If a phase is not finished by its cut-off, we use the [cut list](#if-we-fall-behind) and do not borrow time from testing or the video.

## Overview

| Phase | What we get | Finish by | Features |
|---|---|---|---|
| 0 | Plan agreed, accounts connected | 2:00 AM | Documents |
| 1 | Live site with working logins | 4:00 AM | M1, first part of M14 |
| 2 | All business rules, tested | 5:30 AM | Rules for M4, M5, M6, M10 |
| 3 | Student and scribe flow | 8:00 AM | M2, M3, M4 |
| 4 | Officer, two-sided check and status | 10:30 AM | M5, M6, M7, M11 |
| 5 | Exam-day story from start to finish | 12:00 noon | M8, M9 |
| 6 | Calculator, `/docs`, accessibility, security | 1:30 PM | M10, M12, M13, rest of M14 |
| 7 | Extras, only if phase 6 is complete | 3:00 PM | A4, A3, A5, A6, A1, A2 |
| 8 | Final test, video, submission | 5:00 PM | Submission |

Every phase ends the same way: tests pass, the change is on `main`, and the new part has been tried on the **live** site.

## Phase 0: Plan and accounts

- [x] Read the brief and booklet, and settle the gaps
- [x] Test that the chosen package versions work together
- [x] Write the README, PRD, SRS, tech stack and this plan
- [ ] **Team:** read the six [added rules](SRS.md#10-rules-we-added-to-the-brief) and object to any you disagree with
- [ ] **Team:** connect the repository to Vercel and add the Neon database ([steps](TECH_STACK.md#one-time-setup))

## Phase 1: Live site with logins

- [x] Create the Next.js project with pinned versions, strict TypeScript and lint
- [x] Page layout: skip link, header, visible focus, form fields, error summary
- [ ] Status label (built with the first page that needs it, in phase 3)
- [x] Keep all visible text in one file, ready for Bangla
- [x] All tables and the first migration
- [x] Seed script with demo accounts, centres and papers dated relative to today
- [x] Login, logout, session, login limit and role checks (ownership checks come with each feature)
- [x] An empty home page for each role
- [ ] Automatic deployment (waiting for Vercel and Neon)

**Done when:** all six demo accounts log in on the live site, and a scribe who opens `/officer` is refused.

## Phase 2: Business rules

No pages in this phase. Each rule is a small function with tests written alongside it.

- [x] Attendance window and clash (T7)
- [x] Two-sided check: compare, reopen, confirm, clear (T1, T2, T4, T12)
- [x] Paper status with next steps (T9, T11)
- [x] Journey result (T8)
- [x] Eligibility flag and default extra time (T13)

**Done when:** every rule test passes with one command.

## Phase 3: Student and scribe flow

- [ ] Student timetable: add, edit, delete
- [ ] Nominate main and standby, with warnings before submitting
- [ ] Scribe busy blocks
- [ ] Invitations with the full attendance window and clash warning
- [ ] Accept and decline

**Done when:** three papers can be added with the keyboard alone, both scribes see their invitations, and the 12:15 class is flagged.

## Phase 4: Agreement and approval

- [ ] Officer page: flags, approve, reject, required reason (T14)
- [ ] Check page: hidden answers, named mismatch, reopened items, confirmation (T3)
- [ ] Restart the check when the paper changes (T5)
- [ ] Status and next step on every paper
- [ ] Notifications for every event so far

**Done when:** in two browsers, a student and scribe disagree on the time, fix it and confirm, and the paper reads Ready.

## Phase 5: Exam day

- [ ] Report absence for one paper
- [ ] Activate the standby, who must pass the check (T6)
- [ ] Coordinator roster, problems first, own centre only (T15)
- [ ] Record identity check and arrival
- [ ] Browser test of the whole exam-morning story (T16)

**Done when:** the full story runs on the live site without touching the database by hand.

## Phase 6: Finish the must-haves

- [ ] "Can I make it?" page
- [ ] `/docs` page, `.env.example` and final README
- [ ] Admin page: users, centres, class limit, reset, nightly reset
- [ ] Automated accessibility scan (T17), then a keyboard and screen reader pass
- [ ] Security pass: headers, access tests (T10), secrets, `npm audit`
- [ ] Check at phone width and measure page speed

**Gate at 1:30 PM:** all 14 must-have features work on the live site. If not, phase 7 is skipped.

## Phase 7: Extras

One at a time, in this order: seven-day list (A4), Bangla interface (A3), saved agreement (A5), audit history (A6), budget planner (A1), picture mode (A2). An extra that is unfinished at 3:00 PM is removed, not hidden.

## Phase 8: Final test and submission

| By | Task |
|---|---|
| 3:00 PM | No new features. Reset the demo and test every role on the live site. |
| 3:30 PM | Record the video |
| 4:30 PM | **Last commit.** Record the full commit ID and check that the live site runs it. |
| 4:45 PM | Upload the video, and open it in a private window to prove it is public |
| 5:00 PM | Submit on the official portal |

### Video, 3:00 or shorter

| Time | On screen |
|---|---|
| 0:00 | The problem in Chattogram. Domain B, target 10.2. |
| 0:25 | The student nominates a scribe above Class 8 and is warned, then picks two suitable scribes. The officer approves. |
| 1:05 | The two-sided check: 10:00 against 14:00, named, fixed, confirmed. The paper reads Ready. |
| 1:45 | Exam morning: absence, standby, check, arrival |
| 2:20 | "Can I make it?" returns Tight |
| 2:40 | Tests, who could adopt it, and what is simulated |

Simulated parts must be labelled on screen.

### Submission checklist

- [ ] Repository is public, and was created after 30 December, 6:00 PM
- [ ] Live HTTPS link opens in a private window
- [ ] Every demo login works, and is listed on the form and `/docs`
- [ ] Video is public and no longer than 3:00
- [ ] README and `/docs` match the submitted commit
- [ ] All libraries and AI tools are disclosed, with what each contributed
- [ ] No real personal data and no secrets
- [ ] Domain B and target 10.2 selected, since the domain cannot be changed later
- [ ] No commits, merges or edits after submission. The repository, site and video stay public until the results.

## If we fall behind

Cut in this order:

1. All of phase 7
2. Admin editing of users and centres (keep the reset button)
3. Notifications for less important events (keep absence, mismatch and approval)
4. Choosing another date on the roster (keep today)

Never cut: access control, the two-sided check, the standby story, keyboard use, `/docs`, or the tests for these. Anything cut is also removed from the README, `/docs` and the video.

## Who does what

| Claude | Team |
|---|---|
| Writes code and tests in the cloud, pushes small commits | Connects Vercel and Neon |
| Deploys and checks each phase | Tries each phase on the live site, as each role |
| Keeps `/docs` and the README accurate | Reads the code. The organisers may ask for a live walkthrough. |
| Drafts the video script and form answers | Records the video and submits the form |

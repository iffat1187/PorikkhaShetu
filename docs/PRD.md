# Product Requirements Document (PRD)

**Product:** PorikkhaSetu (পরীক্ষাসেতু) · **Domain:** B, SDG 10, UN target 10.2 · **Date:** 31 December 2026

This document says what we are building, for whom, and why. The exact behaviour is in the [SRS](SRS.md). Feature numbers (M1 to M14, A1 to A13) match the project brief.

## 1. Summary

A blind student can lose a whole year because a scribe turned out to be ineligible, unapproved, absent or simply expecting a different time. PorikkhaSetu makes those problems visible days earlier, while they can still be fixed. Every paper gets a main scribe and an approved standby, and the student and scribe must independently agree on the plan before it counts as confirmed.

## 2. The problem

| What goes wrong | Evidence | Our response |
|---|---|---|
| The scribe is ineligible and the family finds out too late | Seven students in Chattogram submitted blank papers on 10 April 2025. Their scribes were disqualified under a "not above Class 8, under 18" rule, and this was conveyed just before the exam. [[1]](#sources) | Eligibility warning at nomination (M3), again at officer review (M7) |
| The policy allows a backup, but someone has to organise it | The 2025 policy lets the authority approve two scribes so one can stand in, with formalities finished seven days before the exam. [[2]](#sources) | Main and standby for each paper (M3), paper status (M6), takeover (M8) |
| Small misunderstandings are as harmful as absence | Our own reasoning: a scribe who expects 2:00 pm for a 10:00 am exam is as bad as no scribe | Two-sided check (M5) |
| Exams that cannot be reached | Universities have set tests on the same day, and journeys have taken far longer than planned. (Reported in the project brief; we have not re-checked these articles.) | "Can I make it?" calculator (M10) |

## 3. Users

| User | Situation | What success looks like |
|---|---|---|
| **Student** (main user) | Blind or visually impaired, uses a screen reader or keyboard, sits several papers | Knows, for every paper, whether the scribe is sorted and what to do next |
| **Scribe** | Often a school student, has classes of their own | Knows exactly when and where to be, and can withdraw early without confusion |
| **Exam officer** | Handles many applications against a deadline | Sees the risky nominations first and records a reason for each decision |
| **Centre coordinator** | Runs one centre on the morning of the exam | Sees at a glance which student has no confirmed scribe |
| **Admin** | Runs the demo or the system | Can manage accounts and restore clean demo data |
| **Any student** | Has two exams in different cities | Gets an honest answer about the journey without logging in |

## 4. Goals

1. A student can see the status of every paper in words, with one next step.
2. A mismatch about date, time, centre, room or meeting point is caught before exam day.
3. An approved standby can take over on exam morning without phone calls.
4. Everything can be done with a keyboard and a screen reader.
5. Judges can log in to every role at once, and see the whole story in three minutes.

**We are not trying to:** replace official approval, find scribes automatically, connect to exam boards, send real messages, or claim impact we have not measured.

## 5. What makes it different

**The two-sided check.** Most planning tools let one person type a plan and the other tap "OK". People tap "OK" without reading. Here both people answer the same five questions without seeing each other's answers, so agreement means something. A standby must pass the same check before taking over.

Scribe-matching apps already exist elsewhere. In quick searches we did not find one with this check, so we describe it as our main idea and do not claim to be the first.

## 6. Scope

### Must have

All of these must work on the live site before anything in the next table is started.

| # | Feature | User value |
|---|---|---|
| M1 | Logins and role-based access | Each person sees only their own tools and data |
| M2 | Student timetable | All papers in one place, including extra time |
| M3 | Nominations | A main and a standby for each paper, with an early eligibility warning |
| M4 | Scribe invitations and availability | The scribe sees the full time commitment before accepting |
| M5 | Two-sided check | Both sides truly agree on the plan |
| M6 | Paper status | Ready, At risk or No scribe, with the next step |
| M7 | Officer review | Decisions with a recorded reason |
| M8 | Report absence and standby activation | A dropped scribe does not mean a lost exam |
| M9 | Coordinator roster | Problems at the centre appear first |
| M10 | "Can I make it?" calculator | An honest answer about travel between two exams |
| M11 | In-app notifications | People learn about changes that affect them |
| M12 | Accessibility basics | The main user can actually use the app |
| M13 | `/docs` page and README | Judges can verify what is real |
| M14 | Seed data, reset and tests | The demo is repeatable |

### If time allows, in this order

| Order | Feature | Why here |
|---|---|---|
| 1 | A4 Seven-day readiness list | Small, and matches the policy's seven-day deadline |
| 2 | A3 Bangla interface | The real users read Bangla |
| 3 | A5 Saved agreement | Small, reuses data we already have |
| 4 | A6 Audit history | Shows accountability |
| 5 | A1 Budget planner | Extends the calculator page |
| 6 | A2 Picture and number mode | Valuable, but needs new screens |

A7 needs no separate work for saved papers: editing a paper already reopens its checks and notifies both sides (M2, M5, M11). A8 to A13 follow only if all of the above are done.

### Roadmap only, not built in this round

Real SMS or calls, voice commands, timetable import from photos, sign-language video, offline mode, exam board integration, shared travel groups, verified stays.

## 7. Main user journeys

**Before the exam.** The student adds a paper and nominates two scribes. If a scribe's class is above the limit, the student is warned at once and can choose someone else. Both scribes see the full attendance window and accept. The officer approves with a reason. The student and each scribe complete the check. The paper reads *Ready*.

**Exam morning.** The main scribe reports an absence. The student and the coordinator are alerted and the paper reads *No scribe*. The student activates the approved standby. The standby enters 2:00 pm where the student entered 10:00 am. Both see "Start time differs". It is corrected, both confirm, and the paper reads *Ready*. The coordinator checks identity and records arrival.

**Travel.** A student enters an exam in Khulna ending at 12:00 on Friday and one in Chattogram at 10:00 on Saturday. The page answers *Tight, 1 hour to spare* and shows the sum.

## 8. How we will judge success

These can be measured in this round:

| Measure | Target |
|---|---|
| Must-have features working on the live site | 14 of 14 |
| Listed business-rule tests passing (SRS section 9) | All |
| Student test completed with keyboard only | Yes |
| Roles a judge can enter without registering | All 5 |

These would need a real pilot, so we report no numbers for them: share of papers Ready seven days ahead, mismatches caught before exam day, and exams missed for lack of a scribe.

## 9. Who could adopt it

Schools for blind students are the most natural first users, because one teacher often coordinates several candidates. Exam boards and disability organisations could follow. None has been approached yet. The app uses ordinary web hosting and a small database, so running costs for a pilot should be low.

## 10. Risks

| Risk | What we do about it |
|---|---|
| Too many features, unfinished app | Fixed build order, with cut-off times in the [plan](IMPLEMENTATION_PLAN.md) |
| The class limit is wrong or changes | It is a setting, not fixed in code. It is a warning, never a block. |
| Judges change demo data for each other | Reset button and automatic nightly reset |
| Judges open the app days later and "today" is empty | Demo dates are set relative to the current day |
| Accessibility claims we cannot support | We state what we tested and that no blind user has tested it |
| A commit after 6:00 PM disqualifies us | Commits stop at 4:30 PM |

## 11. Open questions

1. What exactly does the policy's schedule of scribe qualifications say for SSC, HSC and university? The news reports we read do not reproduce it.
2. Does the policy give deaf candidates extra time? The reports we read mention only visual impairment and people who cannot write by hand. This matters for A2 only.

## Sources

1. [TBS Graduates, 11 July 2025](https://tbsgraduates.net/?p=17114): why the seven students had no scribe.
2. [BSS, 27 December 2025](https://www.bssnews.net/bangla/national/267425): summary of the 2025 scribe policy (in Bangla).
3. [Jugantor, 21 April 2026](https://www.jugantor.com/country-news/1091946): a Class 8 scribe approved for an SSC candidate under the 2025 policy (in Bangla).

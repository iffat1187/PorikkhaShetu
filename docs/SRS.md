# Software Requirements Specification (SRS)

**Product:** PorikkhaSetu · **Version:** 1.0, 31 December 2026 · **Status:** built

This document says exactly how the app must behave. The reasons are in the [PRD](PRD.md). "Must" marks a requirement for this round. Where the project brief left a gap, the rule we added is marked **[Added]** and explained in [section 10](#10-rules-we-added-to-the-brief).

## 1. Terms

| Term | Meaning |
|---|---|
| Paper | One exam sitting for one student |
| Main, standby | The two scribes nominated for a paper |
| Attendance window | From reporting time until the end of the student's extra time |
| Check | The two-sided check for one nomination |
| Active scribe | The main scribe, or the standby once the student has activated them |

## 2. General rules

- All times are Bangladesh time (UTC+6). "Today" means today in Dhaka, even though the server runs on UTC.
- All data in this round is made up.
- Pages do not update live. A user refreshes to see changes.
- Supported: current Chrome, Edge, Firefox and Safari, from 360 px wide upwards.

## 3. Functional requirements

### M1 Login and access

| ID | Requirement |
|---|---|
| FR-1.1 | A user must log in with email and password. There is no sign-up. |
| FR-1.2 | Passwords must be stored as bcrypt hashes. The session must be a signed, HTTP-only, secure, SameSite=Lax cookie that expires after 8 hours. Logging out must end the session on the server. |
| FR-1.3 | After login each role must land on its own page. |
| FR-1.4 | Every page and every action must check the role and the ownership of the data on the server. |
| FR-1.5 | A request for a record the user may not see must return "not found", whether or not it exists. |
| FR-1.6 | After 5 failed logins for one email from one address within 10 minutes, further tries must wait. After 30 failed logins from one address for any emails, that address must wait too. The message must not reveal whether the email exists. |
| FR-1.7 | The login page must list the demo accounts. |

### M2 Timetable

| ID | Requirement |
|---|---|
| FR-2.1 | A student must be able to add, edit and delete papers with subject, date, start time, end time, centre, room and extra minutes. |
| FR-2.2 | The end must be after the start. Extra minutes must be a whole number from 0 to 180. |
| FR-2.3 | **[Added]** Extra minutes must be filled in automatically as 15 minutes per hour, with a minimum of 10, and stay editable. |
| FR-2.4 | Editing the date, start, end, centre or room must close each open check on the paper and start a new version (section 5.3). |
| FR-2.5 | Any time change, including extra minutes, must run the clash rule again and show new clashes to the student, scribe and officer. **[Added]** A new date, time, extra time or centre also sets an approved scribe back to waiting for the officer. A new room does not. |
| FR-2.6 | Two papers of the same student with overlapping attendance windows must show a warning. |
| FR-2.7 | Deleting a paper must ask for confirmation and notify its scribes. |

### M3 Nominations

| ID | Requirement |
|---|---|
| FR-3.1 | For each paper a student must be able to nominate one main scribe and one standby, or leave a place as "not found yet". |
| FR-3.2 | The same scribe cannot be both main and standby for one paper. |
| FR-3.3 | **[Added]** Before the student submits, the form must show the eligibility and clash flags for the chosen scribe. The student may still continue. |
| FR-3.4 | The student must see only that a clash exists, not what the scribe's other commitment is. |
| FR-3.5 | **[Added]** If a scribe declines or withdraws, or an officer rejects them, the student must be able to nominate someone else. The old record is kept. |

### M4 Scribe availability and invitations

| ID | Requirement |
|---|---|
| FR-4.1 | A scribe must be able to add and remove busy blocks with a start, end and label. |
| FR-4.2 | Each invitation must show subject, date, centre, main or standby, and the full attendance window. |
| FR-4.3 | A clash must be shown before the scribe accepts. |
| FR-4.4 | The scribe must be able to accept or decline. Accepting creates a check for that nomination. |

### M5 Two-sided check

| ID | Requirement |
|---|---|
| FR-5.1 | The student and the scribe must each answer five items: date, start time, centre, room and meeting point. |
| FR-5.2 | Centre and meeting point must be chosen from lists, so spelling never causes a mismatch. |
| FR-5.3 | The other side's answers must not be sent to the browser in any form until both sides have submitted. **[Added]** After a mismatch the item is named, but the other person's value is still not shown, so people check their exam papers and do not simply copy each other. |
| FR-5.4 | Each differing item must be named in text for both sides, and only those items reopen. **[Added]** If the centre reopens, the meeting point reopens too, because each centre has its own list. |
| FR-5.5 | When every item matches, each side must confirm separately. |
| FR-5.6 | A change after a match or confirmation must clear both confirmations. |
| FR-5.7 | The answer form must not show the saved timetable values next to the questions. |

### M6 Paper status

| ID | Requirement |
|---|---|
| FR-6.1 | Each paper must read "Ready", "At risk" or "No scribe" in words, following section 5.4. |
| FR-6.2 | Unless a paper is Ready, the next step and the person who must take it must be shown. |

### M7 Officer review

| ID | Requirement |
|---|---|
| FR-7.1 | The officer must see pending nominations with their flags. |
| FR-7.2 | The officer must be able to approve or reject. A reason is required for both. |
| FR-7.3 | The decision must be saved with the officer's name and the time, and shown to the student. |
| FR-7.4 | A flag must never block a decision. |

### M8 Absence and standby

| ID | Requirement |
|---|---|
| FR-8.1 | A scribe must be able to withdraw from one paper with one button and one confirmation. Other papers must not change. |
| FR-8.2 | The student and the centre's coordinator must be notified. |
| FR-8.3 | The student must be able to activate a standby only if the standby has accepted and is approved, and the main scribe is no longer available. |
| FR-8.4 | After activation, the paper must not read Ready until the standby's check is confirmed. |

### M9 Coordinator roster

| ID | Requirement |
|---|---|
| FR-9.1 | A coordinator must see only papers at their own centre. |
| FR-9.2 | The roster must open on today and allow another date to be chosen. |
| FR-9.3 | It must show student, room, start time, active scribe and confirmation status. Papers without a scribe come first, then unconfirmed ones. |
| FR-9.4 | The coordinator must be able to record that identity was checked and the arrival time. |
| FR-9.5 | Arrival can be recorded only for the active, approved scribe. It must appear on the student's paper. |

### M10 "Can I make it?"

| ID | Requirement |
|---|---|
| FR-10.1 | The page must work without login. |
| FR-10.2 | It must accept the first exam's end, the second exam's start, travel hours, delay allowance, rest hours and reporting time. |
| FR-10.3 | It must show the result in words, the available and needed hours, and the hours spare or short. |
| FR-10.4 | It must say that travel times are the user's own estimates. |

### M11 Notifications

Each event must create one notification for each person listed.

| Event | Who is notified |
|---|---|
| Invitation sent | Scribe |
| Invitation accepted or declined | Student |
| Mismatch found | Student and scribe |
| Confirmations cleared | Student and scribe |
| Paper edited, check restarted | Student and affected scribes |
| Approval decision | Student and scribe |
| Absence reported | Student and coordinator |
| Standby needed | Student |
| Standby activated | Standby scribe and coordinator |

Any SMS preview must be labelled "simulated".

### M12 Accessibility

| ID | Requirement |
|---|---|
| FR-12.1 | Every function must work with the keyboard alone, with a visible focus. |
| FR-12.2 | Every field must have a visible label. Errors must be tied to their field and announced. |
| FR-12.3 | After a failed submit, focus must move to an error summary. |
| FR-12.4 | Meaning must never depend on colour alone. |
| FR-12.5 | Text contrast must be at least 4.5 to 1. Pages must work at 200% zoom. |
| FR-12.6 | Each page must have one main heading, a page title, landmarks and a "skip to content" link. |

The target is WCAG 2.2 level AA. We will describe it as a target, not as certified.

### M13 and M14 Documentation, data and tests

| ID | Requirement |
|---|---|
| FR-13.1 | `/docs` must be public and cover the overview, domain and target, setup, demo logins, tests, simulated parts, library and AI disclosure, and limits. |
| FR-14.1 | A seed script must create all demo accounts, centres, papers and nominations. |
| FR-14.2 | **[Added]** Demo dates must be set relative to the current day, so the roster always has papers for "today". |
| FR-14.3 | The admin must be able to reset the demo after confirming. **[Added]** The same reset must run once every night. |
| FR-14.4 | The admin must be able to view users, and add or edit centres and the SSC class limit. |
| FR-14.5 | All automated tests must run with one command. |

### Extras

| ID | Requirement |
|---|---|
| A1, A11 | The calculator adds up costs against a budget. When a journey is not possible or over budget, it suggests a later start, a nearer centre or the exam to give up. |
| A2 | A student and the room supervisor (the coordinator in this demo) each enter room, start time and extra time without seeing the other's answers. Only items that differ reopen. A change to the paper clears it. |
| A3 | English and Bangla, with Bangla numerals. Saved notices appear in the reader's language. |
| A4 | Officers see exams in the next seven days that are not Ready. |
| A5 | A confirmed check shows when each side confirmed. |
| A6 | Each change to a paper is recorded with the person and time, for its student and officers. |
| A8 | For papers with nobody nominated, officers see up to three free scribes within the class limit. Those who know the subject come first, then those in the centre's city. |
| A9 | When a main scribe and a standby have both dropped out, a case opens. An officer takes it and gives the time of the next update. It closes when a scribe accepts. |
| A10 | One page per paper to print, with the office contact. |
| A12 | From the exam day, a student can record their arrival and see a simulated message to a chosen person. Phone numbers are not asked for. |
| A13 | Papers Ready seven days ahead, mismatches caught before exam day, and journeys rated Risky or Not possible. |

## 4. Who can do what

| Action | Student | Scribe | Officer | Coordinator | Admin |
|---|---|---|---|---|---|
| View a paper | Own | Invited to | All | Own centre | No |
| Add, edit, delete a paper | Own | No | No | No | No |
| Nominate, activate standby | Own | No | No | No | No |
| Manage busy blocks | No | Own | No | No | No |
| Accept, decline, withdraw | No | Own | No | No | No |
| Answer and confirm a check | Own | Own | No | No | No |
| Approve or reject | No | No | Yes | No | No |
| Record arrival | No | No | No | Own centre | No |
| Manage centres, settings, reset | No | No | No | No | Yes |

The calculator, `/docs` and the login page are open to everyone.

## 5. Business rules

These must be pure functions with tests.

### 5.1 Attendance window and clash

```text
window_start = start - reporting_minutes      (default 30)
window_end   = end + extra_minutes
clash if [window_start, window_end) overlaps a busy block of the scribe
      or the window of another paper the scribe has accepted
```

A commitment that begins exactly when the window ends is not a clash.

**Example.** A paper ends at 12:00 with 30 extra minutes. The window ends at 12:30, so a class at 12:15 is a clash.

### 5.2 Eligibility flag

- If the student is at SSC level and the scribe's class is above the limit, show a warning. The limit is a setting and starts at Class 8.
- For HSC and university there is no limit configured. The app must say "No class limit is set for this level. The officer will check." It must not say the scribe is eligible.
- Flags never block anyone.

### 5.3 Two-sided check

```mermaid
stateDiagram-v2
  [*] --> Open: scribe accepts
  Open --> Mismatch: both submitted, an item differs
  Open --> Matched: both submitted, all items match
  Mismatch --> Mismatch: both resubmit, an item still differs
  Mismatch --> Matched: both resubmit, all items match
  Matched --> Confirmed: both sides confirm
  Matched --> Mismatch: an answer is changed
  Confirmed --> Mismatch: an answer is changed
  Open --> Closed: paper edited or scribe leaves
  Mismatch --> Closed: paper edited or scribe leaves
  Matched --> Closed: paper edited or scribe leaves
  Confirmed --> Closed: paper edited or scribe leaves
```

1. One side submitting leaves the check Open. That side sees "Waiting for the other person".
2. Values are compared in one standard form: ISO date, 24-hour time, centre and meeting point by id, and the room trimmed and in lower case.
3. In a mismatch, each side may edit only the named items. Both must resubmit, and the new answers stay hidden until they do.
4. **[Added]** Each item is also compared with the saved paper. If both sides agree on a value that differs from the timetable, the item is reported as "You both differ from the saved timetable". Meeting point is not part of the paper, so it is compared only between the two sides.
5. Any changed answer after Matched or Confirmed clears both confirmations, and the items are compared again.
6. If the paper's date, time, centre or room changes, the check closes and a new version opens with empty answers. If the scribe leaves or is rejected, it closes and no new version opens.
7. Two people acting at the same moment must not produce a wrong state. Each submit or confirm must lock the check inside a database transaction.

### 5.4 Paper status

Take the first rule that applies.

| Order | Condition | Status |
|---|---|---|
| 1 | No active scribe who has accepted | **No scribe** |
| 2 | The active scribe is not approved | **At risk** |
| 3 | The active scribe's check is not confirmed | **At risk** |
| 4 | **[Added]** The active scribe is an activated standby | **Ready**, with the note "Standby in use. No further backup." |
| 5 | The standby has not accepted, or is not approved | **At risk** |
| 6 | Otherwise | **Ready** |

"At risk" must name every missing step, for example "Standby not approved". After the main scribe withdraws, the paper reads "No scribe" until the student activates the standby.

### 5.5 "Can I make it?"

```text
available = (next_exam_start - reporting) - previous_exam_end
needed    = travel + delay_allowance + rest

Not possible : available <= 0, or available < travel + delay_allowance
Risky        : available < needed
Tight        : available - needed < 2 hours
Safe         : otherwise
```

Travel, delay, rest and reporting must be zero or more.

| Case (made up) | Travel, delay, rest, report | Available | Needed | Result |
|---|---|---|---|---|
| Khulna, ends Fri 12:00. Chattogram, starts Sat 10:00 | 10, 3, 7, 1 h | 21 h | 20 h | **Tight**, 1 h to spare |
| Khulna, ends Fri 16:30. Chattogram, starts Sat 10:00 | 10, 3, 7, 1 h | 16.5 h | 20 h | **Risky**, 3.5 h less rest |
| Khulna, ends Fri 12:00. Chattogram, starts Fri 11:00 | 10, 3, 7, 1 h | -2 h | 20 h | **Not possible** |
| Khulna, ends Fri 12:00. Chattogram, starts Sat 14:00 | 10, 3, 7, 1 h | 25 h | 20 h | **Safe**, 5 h to spare |

Exactly 2 hours to spare is Safe. Exactly 0 to spare is Tight.

## 6. Data model

```mermaid
erDiagram
  USER ||--o| STUDENT_PROFILE : has
  USER ||--o| SCRIBE_PROFILE : has
  USER ||--o{ BUSY_BLOCK : sets
  USER ||--o{ PAPER : sits
  CENTRE ||--o{ PAPER : hosts
  PAPER ||--o{ NOMINATION : has
  USER ||--o{ NOMINATION : "is nominated in"
  NOMINATION ||--o{ CHECK : has
  CHECK ||--o{ CHECK_ANSWER : collects
  CHECK ||--o{ CONFIRMATION : collects
  NOMINATION ||--o| ARRIVAL : records
  USER ||--o{ NOTIFICATION : receives
```

| Table | Fields |
|---|---|
| User | id, role, name, email (unique), passwordHash, centreId (coordinators only) |
| StudentProfile | userId, level (SSC, HSC, UNIVERSITY), institution |
| ScribeProfile | userId, currentClass (number), languages, subjects |
| BusyBlock | id, scribeId, startsAt, endsAt, label |
| Centre | id, name, city, meetingPoints (id and name) |
| Paper | id, studentId, subject, startsAt, endsAt, extraMinutes, centreId, room |
| Nomination | id, paperId, scribeId, kind (MAIN, STANDBY), response (INVITED, ACCEPTED, DECLINED, WITHDRAWN), approval (PENDING, APPROVED, REJECTED), reason, decidedById, decidedAt, activatedAt |
| Check | id, nominationId, version, state (OPEN, MISMATCH, MATCHED, CONFIRMED, CLOSED), reopenedFields, studentSubmittedAt, scribeSubmittedAt |
| CheckAnswer | checkId, side (STUDENT, SCRIBE), field, value, submittedAt |
| Confirmation | checkId, side, confirmedAt |
| Arrival | id, nominationId, coordinatorId, idChecked, arrivedAt |
| Notification | id, userId, text, link, createdAt, readAt |
| Setting | key, value (SSC class limit, reporting minutes) |
| LoginAttempt | id, email, addressHash, createdAt |

The database itself must enforce these rules:

- One live main and one live standby per paper. A live nomination is invited or accepted, not rejected, and not yet activated.
- One answer per check, side and field, and one confirmation per check and side.
- One check per nomination and version, with at most one not closed.
- A paper's end and a busy block's end come after their start.

## 7. Pages

| Route | Who | Purpose |
|---|---|---|
| `/` | Public | What the app does, with links to login and the calculator |
| `/login` | Public | Login, with demo accounts listed |
| `/student` | Student | Timetable and status |
| `/student/papers/[id]` | Student | One paper: status, nominations, standby activation |
| `/scribe` | Scribe | Availability, invitations, absence |
| `/check/[id]` | That student and scribe | The two-sided check |
| `/officer` | Officer | Nominations with flags |
| `/coordinator` | Coordinator | Roster and arrivals |
| `/notifications` | Logged in | Notification list |
| `/journey` | Public | "Can I make it?" |
| `/room/[id]` | That student, coordinator of that centre | Room and time check with pictures |
| `/papers/[id]/history` | That student, officers | Who did what |
| `/student/papers/[id]/print` | That student | Summary to print |
| `/impact` | Officer, admin | Numbers counted from the demo data |
| `/admin` | Admin | Users, centres, settings, reset |
| `/docs` | Public | Required documentation |

## 8. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-1 | Security | Every form is validated on the server. Database queries are parameterised. |
| NFR-2 | Security | No secrets in the repository. `.env.example` holds dummy values only. |
| NFR-3 | Security | Responses carry a content security policy, `nosniff`, a frame-blocking header and a referrer policy. |
| NFR-10 | Security | Names, emails, schools, busy-time labels, reasons and notices are encrypted before they are saved. Remote databases are reached only over TLS with a checked certificate. |
| NFR-4 | Privacy | No real names, ID numbers or phone numbers anywhere, including tests and screenshots. |
| NFR-5 | Performance | Target: the main content of public pages appears within 2.5 seconds on a mobile test in Lighthouse. We will report the measured figure. |
| NFR-6 | Reliability | If the database is waking up, the user sees a clear message and can try again. |
| NFR-7 | Quality | Strict TypeScript, no lint errors, and the build and tests pass before each release. |
| NFR-8 | Language | All visible text is kept in one place so Bangla can be added without changing pages. |
| NFR-9 | Honesty | Simulated parts are labelled in the app, `/docs` and the video. |

## 9. Acceptance tests

| # | Test | Covers |
|---|---|---|
| T1 | All five items match: confirmation is allowed | M5 |
| T2 | One item differs: confirmation is blocked and the item is named | M5 |
| T3 | A side cannot read the other's answers before both submit, on the page or in the raw response | M5 |
| T4 | A change after one side confirms clears both confirmations | M5 |
| T5 | Editing the paper's time closes the check and opens a new version | M2, M5 |
| T6 | A standby cannot take over without approval and a confirmed check | M8 |
| T7 | Extra time moves the end to 12:30, so a 12:15 class is a clash | M4 |
| T8 | The four calculator cases in 5.5, plus exactly 2 hours and exactly 0 hours to spare | M10 |
| T9 | One paper goes through No scribe, At risk and Ready in turn | M6 |
| T10 | A student cannot open another student's paper, and a scribe cannot open the officer page | M1 |
| T11 | **[Added]** After takeover the paper reaches Ready with the "no further backup" note | M6, M8 |
| T12 | **[Added]** Both sides enter the same wrong time: confirmation is blocked | M5 |
| T13 | **[Added]** An SSC student nominating a Class 9 scribe sees a warning and can still continue | M3 |
| T14 | An officer cannot decide without a reason | M7 |
| T15 | A coordinator cannot see another centre's papers | M9 |
| T16 | The exam-morning story in the PRD runs from start to finish in a browser | M8, M9, M11 |
| T17 | Each page has no serious or critical faults in an automated axe scan | M12 |

**Manual test.** Using only a keyboard and a screen reader, log in as the student, add three papers, nominate scribes, and find the paper still marked At risk.

## 10. Rules we added to the brief

| Gap in the brief | Rule we chose |
|---|---|
| Ready needs a main and a standby. After a takeover there is no standby, so the paper could never be Ready again, although the demo story needs it. | An activated standby with a confirmed check counts as Ready, with a clear "no further backup" note (5.4). |
| If both people enter the same wrong time, their answers match and the plan is confirmed. | Items are also compared with the saved paper (5.3). |
| The class-limit warning appears only to the officer. In Chattogram the families learned of the problem too late. | The student sees it while nominating (FR-3.3). |
| Extra time is typed by hand. | It is filled in at 15 minutes per hour, minimum 10, as [reported for the 2025 policy](https://www.bssnews.net/bangla/national/267425), and stays editable (FR-2.3). |
| The brief does not say what happens after a rejection, a decline or a withdrawal. | The place reopens for a new nomination and the old record is kept (FR-3.5). |
| The brief does not say whether an approval survives a change of plan. The officer approved the scribe for the old time and centre. | The officer is asked again after a new date, time, extra time or centre (FR-2.5). |
| Both people may choose the wrong centre and one of its meeting points. | The meeting point reopens with the centre (FR-5.4). |
| Judges may open the app days after the deadline, when "today's roster" would be empty. | Demo dates follow the current day and reset every night (FR-14.2, FR-14.3). |

## 11. Points to verify

- **Class limit.** The "not above Class 8, under 18" rule comes from [a 2025 news report](https://tbsgraduates.net/?p=17114) about board guidelines that applied before the new policy. The new policy puts scribe qualifications in an attached schedule that we have not seen. A [Class 8 scribe was approved](https://www.jugantor.com/country-news/1091946) for an SSC candidate in 2026, which fits a Class 8 limit but does not prove it. The under-18 part is not checked by the app.
- **Seven days.** The policy, as reported, wants formalities finished seven days before the exam. The app does not enforce this. Feature A4 would list papers that are late.

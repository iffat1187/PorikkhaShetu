# Security

What we protect, how, and what we have not covered. The requirements are in [SRS section 8](SRS.md#8-non-functional-requirements). The checklist at the end shows what has been verified.

## What matters most

| Risk | Protection |
|---|---|
| A student opens another student's paper by changing the address | Every page and action checks role and ownership on the server. A record you may not see returns "not found". |
| A scribe sees the student's answers before submitting | The other side's answers are never sent to the browser. A mismatch names the item, not the other person's value. |
| Someone guesses a password | After 5 failures in 10 minutes, that email is blocked from that network address for a while. After 30 failures for any emails, the address is blocked too. The message never says whether the email exists. |
| A stolen or forged session | Signed cookie that scripts cannot read, sent only over HTTPS, only from this exact site, valid for 8 hours. The account is looked up on every request. Logging out ends the session on the server, so a copied cookie stops working too. |
| Harmful input | Every form is validated on the server with Zod. Drizzle sends values separately from the SQL. React escapes text on the page. |
| Another site submitting our forms | SameSite cookie, and Next.js rejects server actions that come from another origin |
| A harmful script on a page | Every page view has its own random code, and the browser runs only scripts that carry it (`src/proxy.ts`) |
| The app being framed or loaded by another site | Content security policy and related headers on every response |
| One account filling the database | At most 50 papers for a student and 200 busy times for a scribe |
| A copy of the database, or a leaked backup | Names, emails, schools, busy-time labels, officers' reasons and notices are encrypted by the app (AES-256-GCM) before they are saved. The key is only in the server's environment. Passwords are bcrypt hashes. |
| Someone listening on, or pretending to be, the database | Any database on another computer is reached only over TLS with a checked certificate, whatever the link says |
| Another database role reading the tables | Row level security is on for every table, with no policies, so only the owner sees rows |
| Someone triggering the nightly reset | The reset address requires a secret |

## Rules for contributors

- Keep secrets in Vercel or a local `.env` file. The repository holds only `.env.example`, with dummy values.
- Check access in the server function that reads or changes the data. Hiding a button is not access control.
- Never put real names, ID numbers, phone numbers or exam records anywhere, including tests and screenshots.
- Do not log passwords, cookies or form contents.

The demo passwords are public on purpose, so judges can log in. They protect only made-up data. If a real secret is ever committed, replace it at once: deleting it from the latest version is not enough.

## The encryption key

- `DATA_ENCRYPTION_KEY` is 64 characters, 0-9 and a-f. Make one with `openssl rand -hex 32`, and use a different one for each database.
- Keep a safe copy. **Without it the encrypted data cannot be read.** For demo data, set a new key and run `npm run db:reset`.
- Emails cannot be searched while encrypted, so logins look for a keyed hash of the email.
- The site and the database setup both stop with a clear error when the key is missing.

## Known limits

- The server must read the data to show it, so someone who controls the server, or has both the key and the database, can read everything.
- Dates, subjects, rooms, scribe classes, check answers and who is linked to whom are not encrypted by the app. Neon encrypts its storage, but anyone who can log in to the database sees them.
- The app connects as the database owner. A real pilot should use a role with fewer rights.
- There is no tool for changing the key of a database that holds real data.

- Pages are made fresh for each view, because each needs its own script code. That is slightly slower than ready-made pages.
- There is no password reset, two-step login or sign-up in this round.
- A real pilot would hold disability and exam records. It would need a legal and privacy review, consent, retention rules and an independent security test first.

## Checks before submission

- [ ] Access tests pass: another student's paper, the wrong role's page, another centre's roster (T10, T15)
- [ ] Raw responses from the check page contain no answers from the other side (T3)
- [ ] Security headers present on the live site
- [ ] Session cookie is HTTP-only, secure and SameSite on the live site
- [ ] Login limit works on the live site
- [ ] `npm audit --omit=dev` reviewed
- [ ] Repository history searched for secrets

# Security

> This describes the plan. The app is still being built.

What we protect, how, and what we have not covered. The requirements are in [SRS section 8](SRS.md#8-non-functional-requirements). The checklist at the end shows what has been verified.

## What matters most

| Risk | Protection |
|---|---|
| A student opens another student's paper by changing the address | Every page and action checks role and ownership on the server. A record you may not see returns "not found". |
| A scribe sees the student's answers before submitting | The other side's answers are never sent to the browser. A mismatch names the item, not the other person's value. |
| Someone guesses a password | After 5 failures in 10 minutes, that email is blocked from that network address for a while. The message never says whether the email exists. |
| A stolen or forged session | Signed cookie that scripts cannot read, sent only over HTTPS, valid for 8 hours. The account is looked up on every request. |
| Harmful input | Every form is validated on the server with Zod. Drizzle sends values separately from the SQL. React escapes text on the page. |
| Another site submitting our forms | SameSite cookie, and Next.js rejects server actions that come from another origin |
| The app being framed or loading outside scripts | Content security policy and related headers on every response |
| Someone triggering the nightly reset | The reset address requires a secret |

## Rules for contributors

- Keep secrets in Vercel or a local `.env` file. The repository holds only `.env.example`, with dummy values.
- Check access in the server function that reads or changes the data. Hiding a button is not access control.
- Never put real names, ID numbers, phone numbers or exam records anywhere, including tests and screenshots.
- Do not log passwords, cookies or form contents.

The demo passwords are public on purpose, so judges can log in. They protect only made-up data. If a real secret is ever committed, replace it at once: deleting it from the latest version is not enough.

## Known limits

- The content security policy allows inline scripts, because Next.js places small ones in each page. A stricter version would use a nonce per request.
- Logging out removes the cookie from that browser. A copied cookie would keep working until it expires.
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

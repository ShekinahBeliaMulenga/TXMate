# How TXMate is organised

This is the guide to where code goes, so the project stays easy to change as it grows. It describes how the code is already laid out and the habits to keep.

## The three layers

1. **Rules** (`lib/*-rules.ts`, `lib/chat/*`, `lib/admin/*-rules.ts`): plain functions with no database, no React and no network. Examples: `lib/message-edit-rules.ts`, `lib/session-lifecycle-rules.ts`, `lib/chat/message-list.ts`. They are cheap to test, so every new rule gets a test in `tests/`.
2. **Services** (`lib/*-service.ts`, `lib/admin/*.ts`, `lib/notify.ts`): the code that talks to Prisma, R2, email or push. A service applies the rules and does the saving.
3. **Screens and routes**: `app/**/page.tsx` for what people see, `app/api/**/route.ts` for what the browser calls. They should do little: check who is asking, validate the input, call a service, and shape the reply.

If a page or route is growing, move the pure parts down into rules, not sideways into another page.

## Where things go

| Need | Put it in |
|---|---|
| A business rule (who may do what, when) | `lib/<topic>-rules.ts` plus `tests/<topic>.test.ts` |
| Date and time helpers for screens | `lib/chat/time.ts` (Zambian time by default) |
| Calling the app's own API from a screen | `lib/client/api.ts` (`requestJson`, `ApiError`) |
| Reading a JSON body safely in a screen | `lib/client/read-json.ts` |
| Sending an admin to sign-in when their session ended | `redirectToAdminSignIn()` in `components/admin/api-client.ts` |
| Admin forms that post or fetch JSON | `sendJson` and `getJson` in `components/admin/api-client.ts` |
| Security headers and the Content-Security-Policy | `lib/security-headers.ts` (applied by `next.config.ts` and `proxy.ts`) |
| Limiting how often something can be called | `takeRateLimit` in `lib/rate-limit.ts` |
| Proving a downloaded attendance report came from TXMate | `lib/attendance-certificate.ts` (code rules), `lib/attendance-certificate-service.ts` (issue and look up), public pages in `app/verify/`. Every PDF and CSV from `/api/student/reports/attendance` is issued a code; anonymising an account withdraws its codes |
| Changing a student's status (Student → Awaiting graduation → Graduate) | `lib/status-change-rules.ts` (rules), `app/api/student/status-request/route.ts` (request with proof), `app/api/admin/status-requests/` (review, approve, reject), `components/student/settings/status-section.tsx` (Settings → Student status), `components/student/status-request-notice.tsx` (profile pointer), `components/admin/status-requests-queue.tsx`. The status changes only on admin approval; documents are deleted 14 days after a decision by `scripts/purge-verification-evidence.ts` |
| Group chats (Academic Mate starts one for a group; announcements; read-only once sessions end) | `lib/group-chat-rules.ts`, `lib/group-chat-service.ts`, `lib/group-chat-membership.ts`, `app/api/student/group-chats/`; see the Group chats section of `docs/STUDENT_APP.md` |
| Editing a sent message (15-minute window, shared by one-to-one and group chats) | `lib/message-edit-rules.ts`, `lib/chat/use-message-edit.ts`, `components/chat/message-edit-form.tsx` |
| Explaining why an email failed in the server log | `explainMailFailure` in `lib/email/mail-failure.ts` |
| Reading an upload or request body with a size cap | `lib/read-limited-body.ts` |
| A new screen shared by students and Academic Mates | `components/student/` |
| A new admin screen | `components/admin/` and `lib/admin/` |

## Habits to keep

- **One helper, one home.** Before writing a fetch wrapper, a date formatter or a redirect, check the table above. If it exists, use it. If you need a variation, change the shared one and its tests, instead of copying it.
- **Check on the server.** A screen hiding a button is a convenience. The route must enforce the rule again (see `app/api/student/conversations/[conversationId]/messages/[messageId]/route.ts`).
- **Small, atomic writes.** Use a transaction, and put the conditions in the write itself (`updateMany` with `where`) so two quick requests cannot both succeed.
- **Plain-language errors.** Routes return `{ error: "..." }` in words a person can act on.
- **Tests with every rule**, run with `npm test`. Before pushing, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.

## Known gaps (worth tidying when you are next in that area)

- A few screens still define their own small fetch helper: `components/student/settings/settings-api.ts` and `components/onboarding/student-onboarding-form.tsx`. They behave slightly differently, so move them one at a time onto `lib/client/api.ts` and check each screen. (The three local `readJson` copies are now the variants in `lib/client/read-json.ts`.)
- A few pages are very large (for example the admin Academic Mate page, the onboarding form and the offerings page). Split them the way `app/student/sessions/[sessionId]/conversation/page.tsx` was split: pure helpers first, then sub-components.

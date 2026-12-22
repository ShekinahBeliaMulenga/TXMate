# TXMate

TXMate connects university students with verified Academic Mates, fellow students who have already taken a course, so that help is one request away. Students find a mate, request help, agree a time and place, hold the session and keep a record of it. Mates build a reviewed, verified profile. Administrators verify mates and run the platform from a separate portal.

TXMate is built first for Zambian universities (the University of Zambia and the Copperbelt University), and times are shown in Zambian time (Africa/Lusaka).

> Status: in active development. Payments are not live yet.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Commands](#commands)
- [Project layout](#project-layout)
- [Scheduled work](#scheduled-work)
- [Admin accounts and scripts](#admin-accounts-and-scripts)
- [Deployment](#deployment)
- [Security and privacy notes](#security-and-privacy-notes)
- [Documentation](#documentation)
- [Continuous integration](#continuous-integration)

## Features

**For students**
- Sign up with email and password or Google, then complete onboarding: university, school, department, programme, year, student ID and phone number. Graduates, and people who have finished and are waiting to graduate, can sign up too.
- Find Academic Mates by course, read their profiles and reviews, and send a request.
- Agree a time and a venue, one-off or as a weekly arrangement. Propose a new time, or accept or decline one.
- Confirm attendance and completion after each session. Both sides answer, and a disagreement goes to review.
- Message mates in real time, edit a message for 15 minutes after sending it, get in-app, push and email notifications, and leave reviews.
- Join a group chat when an Academic Mate starts one for a group session, read their announcements and talk with the others in the group.
- Preview and download an attendance report as a PDF, or download it as a spreadsheet (CSV). Each file carries a verification code that anyone can check at `/verify`.
- Ask Sheks, the built-in help assistant, how a feature works, or have it list Academic Mates for a course the student takes. It runs on fixed rules, not an AI service, and reads only the signed-in student's own data.
- Install TXMate as an app on a phone or computer.

**For Academic Mates**
- Build a profile with qualifications, experience, availability and what they offer (courses, topics, price).
- Apply for verification by uploading identity and proof-of-study documents.
- Run one-on-one and group sessions, with a shared attendance register for groups, and move a whole group to a new time.
- Start a group chat for a group session (TXMate suggests it, the Academic Mate decides), post announcements, and choose whether students can write or only read.

**For administrators**
- A separate admin portal with roles (platform admin, university admin, moderator, support), two-step sign-in and an audit log of every sensitive action.
- Review and verify Academic Mates, and accept or reject each uploaded document.
- Manage universities, schools, departments, programmes and courses, with bulk import.
- Handle support cases and disputes, moderate reviews, and see analytics and platform health.

## Technology

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Authentication | better-auth (email and password, Google sign-in) |
| Real time | Socket.IO, attached to a custom Node server (`server.ts`) |
| File storage | Cloudflare R2 (S3-compatible) |
| Push notifications | Firebase Cloud Messaging (web push) |
| Email | SMTP through Nodemailer |
| Reports | `pdf-lib` and `@pdf-lib/fontkit` for PDFs |
| Tests | Bun's test runner |

## Installation

**Requirements:** Node.js 24 (the version CI uses; `package.json` requires 24.12 or newer), a PostgreSQL database, and [Bun](https://bun.sh) for the tests.

```bash
# 1. Install dependencies (this also runs `prisma generate`)
npm install

# 2. Create a .env file in the project root: copy .env.example and fill it in
#    (see the Environment variables section)

# 3. Create the database tables
npx prisma migrate deploy

# 4. Start the development server
npm run dev
```

Open <http://localhost:3000>.

The app runs through a custom server (`server.ts`), not `next dev`, because it also serves the real-time messaging socket. The project therefore starts with `npm run dev` and `npm start`; `next dev` and `next start` do not start the socket server.

For a production build:

```bash
npm run build
npm start
```

If TypeScript complains about `LayoutProps` after deleting `.next`, run `npx next typegen` (or a build) to regenerate Next's route types.

### Academic structure data

Students pick their school, department and programme when they sign up, so the database needs them first. The admin portal (Universities, then Schools, departments and programmes) imports them from a CSV file.

## Environment variables

These are read from a `.env` file in the project root. The file is git-ignored, and real values are never committed.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign sessions. A long random value |
| `BETTER_AUTH_URL` | Yes in production | Public address of the app, for example `https://txmate.example.com` |
| `NEXT_PUBLIC_APP_URL` | Optional | Used if `BETTER_AUTH_URL` is not set |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google sign-in | OAuth credentials |
| `SMTP_HOST`, `SMTP_FROM` | For email | Mail server and sender, for example `TXMate <no-reply@example.com>` |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | For email | Port (default 587), TLS setting and login |
| `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | For uploads | Cloudflare R2 storage for profile photos and verification documents |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._STORAGE_BUCKET`, `..._MESSAGING_SENDER_ID`, `..._APP_ID`, `..._VAPID_KEY` | For push | Firebase web configuration and the web push key |
| `GOOGLE_APPLICATION_CREDENTIALS` | For push | Path to a Firebase service-account file, used by the server to send push messages |
| `CRON_SECRET` | For scheduled jobs | Bearer token that protects the scheduler endpoint |
| `ADMIN_MFA_ENCRYPTION_KEY` | Recommended in production | 32 random bytes, base64. Encrypts admins' authenticator secrets. If it is not set, a key is derived from `BETTER_AUTH_SECRET` |
| `PORT`, `HOST` | Optional | Server port (default 3000) and host (default 0.0.0.0) |

To check that email works, run `npx tsx scripts/check-email.ts you@example.com`. It sends a real message and reports exactly what failed. The server log gives the same plain explanation when a reset, verification or invitation email fails. Common causes:

- `535 BadCredentials`: Gmail refused the login. `SMTP_USER` must be the full address and `SMTP_PASS` a 16-character App Password for that account (2-Step Verification must be on). The normal Google password is rejected.
- `525 5.7.1 Unauthorized IP address` (Brevo): the login is accepted, but the account only allows listed IP addresses. In Brevo, Security, Authorised IPs, deactivate the restriction for SMTP keys. Hosts such as Render do not have a fixed address, so a fixed list does not work there.
- `ETIMEDOUT` or `ECONNECTION`: the computer cannot reach the mail server. Many networks block port 587, so `SMTP_PORT=465` with `SMTP_SECURE=true` can be used instead, and a VPN, firewall or antivirus may also be blocking it. Google sign-in timeouts (`oauth2.googleapis.com`) have the same cause. Some hosts, Render's free plan among them, block ports 25, 465 and 587 and need an alternative such as port 2525.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm test` | Run the test suite (Bun) |
| `npx prisma migrate deploy` | Apply database migrations |
| `npx prisma generate` | Regenerate the Prisma client after a schema change |

A change is expected to pass `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` before it is committed.

## Project layout

```
app/                  Next.js routes
  student/            Student and Academic Mate screens
  admin/              Admin portal
  api/                API routes (student, admin, auth, cron, push, ...)
components/           React components (student, admin, onboarding, ui)
lib/                  Business rules and services, mostly plain testable functions
  admin/              Admin permissions, guards, audit log, two-step sign-in
  email/              SMTP, templates and token handling
  realtime/           Socket.IO server
  pdf-fonts/          Fonts and logo embedded in generated PDFs
prisma/               schema.prisma, migrations and seed
scripts/              One-off and maintenance scripts
docs/                 Design notes and operating guides (start with ARCHITECTURE.md)
tests/                Unit tests
functions/            Firebase Functions project (currently a starter, no functions yet)
public/               Icons, offline page and the push service worker
```

Business rules live in `lib/` as small functions with tests in `tests/`, and the routes call them. That keeps the rules easy to test without a database.

## Scheduled work

Reminders, attendance prompts, expiry of unanswered reschedule proposals, recurring-session generation and clean-up of stale unverified accounts all run from `lib/scheduled-jobs.ts`. They are triggered by:

- `GET /api/cron/session-reminders` with the header `Authorization: Bearer <CRON_SECRET>`. Point an external scheduler (a cron job, Cloud Scheduler or similar) at it every minute. Each action is claimed in the database, so a retry is safe.
- The session lifecycle code, which also runs the jobs after ordinary requests while the application is in use. It does not run when the application is idle, so the scheduler is still required.

Identity documents must also be deleted on schedule. Run `npx tsx scripts/purge-verification-evidence.ts` once a day (add `--dry-run` to preview). Until it is scheduled, nothing is deleted automatically.

## Admin accounts and scripts

Nobody can become an admin from the public sign-up page. An admin is an existing user who has been granted a role from the command line:

```bash
ADMIN_EMAIL=person@example.com npx tsx scripts/create-admin.ts
ADMIN_EMAIL=person@example.com ADMIN_ROLE=MODERATOR npx tsx scripts/create-admin.ts
```

`ADMIN_ROLE` is `PLATFORM_ADMIN` (the default), `UNIVERSITY_ADMIN`, `MODERATOR` or `SUPPORT`. University admins are limited to the universities named in `ADMIN_UNIVERSITY_CODES`. Admins sign in at `/admin/login` and use two-step verification. At the first sign-in the setup page (`/admin/two-step`) shows a QR code; scan that code with an authenticator app (see [`ADMIN_PORTAL.md`](docs/ADMIN_PORTAL.md#two-step-setup-qr-code)).

Other scripts in `scripts/`:

| Script | Purpose |
| --- | --- |
| `check-email.ts` | Send a test email and report what failed |
| `reset-admin-two-step.ts` | Emergency reset of an admin's two-step sign-in |
| `purge-verification-evidence.ts` | Delete identity documents past their keep date |
| `normalize-phone-numbers.ts` | Convert old phone formats to E.164 (preview first, then `--apply`) |
| `backfill-conversation-reads.ts` | Backfill message read markers |

Each script's header comment describes its options and should be read before the script is run against real data.

## Security and privacy notes

- Identity documents are stored in a private R2 bucket under random keys. The bucket has no public domain and no public access. Admins open documents through links that expire after 60 seconds, and each access is written to the audit log.
- Uploaded files are identified by their contents, never by name or declared type.
- Phone numbers are stored in E.164 format and must be unique.
- Admin actions are audited, and an admin cannot review their own application.
- Security headers: `next.config.ts` sets HSTS (one year, without `includeSubDomains` or `preload`, which are hard to undo), `Permissions-Policy` (camera, microphone, location and similar are off), `Cross-Origin-Opener-Policy`, `nosniff`, `X-Frame-Options` and `Referrer-Policy`. `proxy.ts` adds a Content-Security-Policy to every page. The directives that cannot break a page (`frame-ancestors`, `base-uri`, `object-src 'none'`) are enforced. The full policy, with a per-response nonce so only this site's own scripts run, is `Content-Security-Policy-Report-Only`: browsers send reports to `/api/csp-report` (logged as `[csp-report]`) and block nothing. Once a full pass through the app (Firebase notifications, the document preview and sign-in) leaves the log clean, the same policy can be sent as `Content-Security-Policy`. The policy lives in `lib/security-headers.ts`. The attendance report page additionally permits `blob:` documents in `object-src`, which the PDF preview needs.
- Student ID cards and results are personal data. The privacy notices, keep periods and obligations under Zambia's Data Protection Act should be reviewed before launch.

## Deployment

TXMate runs as one Node process (`server.ts`) with a PostgreSQL database, an R2 bucket and an SMTP provider. `render.yaml` describes the web service for Render. Migrations are applied separately with `npx prisma migrate deploy`, never with `migrate dev` or `migrate reset`, and the app runs as a single instance because the real-time layer keeps its connections in memory.

- [`DEPLOY_STEP_BY_STEP.md`](docs/DEPLOY_STEP_BY_STEP.md): first deployment on free plans (Render, Neon, Cloudflare R2, Brevo), from GitHub to a working site
- [`DEPLOY_RENDER_FREE.md`](docs/DEPLOY_RENDER_FREE.md): the same setup in reference form, with the limits of the free plans

## Documentation

More detail is in [`docs/`](docs/):

- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): how the parts fit together
- [`STUDENT_APP.md`](docs/STUDENT_APP.md): notifications, installing the app
- [`ADMIN_PORTAL.md`](docs/ADMIN_PORTAL.md): admin roles, permissions and guards
- [`ACADEMIC_MATE_VERIFICATION.md`](docs/ACADEMIC_MATE_VERIFICATION.md): documents, review and clean-up
- [`EMAIL_VERIFICATION.md`](docs/EMAIL_VERIFICATION.md): email verification
- [`SESSION_WORKFLOW_REFINEMENT.md`](docs/SESSION_WORKFLOW_REFINEMENT.md): the session, attendance and completion workflow
- [`academic-data/`](docs/academic-data/README.md): the University of Zambia programme import file

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs the tests, type check, lint and Prisma checks on every push to `main` and every pull request.

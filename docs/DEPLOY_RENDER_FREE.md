# Deploying TXMate on free plans (Render + Neon)

This is the cheapest way to put TXMate online. It costs nothing, but a free setup has real limits. Read "What the free plans cannot do" before relying on it for real users.

| Piece | Service | Free plan |
| --- | --- | --- |
| App (pages, API, live chat) | Render web service | 750 instance hours a month, sleeps after 15 idle minutes |
| Database | Neon Postgres | 1 GB, 100 compute hours a month, sleeps after 5 idle minutes |
| Files | Cloudflare R2 | Private bucket |
| Email | Brevo SMTP | 300 emails a day |
| Address | `https://<name>.onrender.com` | HTTPS included, no domain needed |

Plan details were checked on 19 December 2026 and can change. Confirm them on each provider's pricing page before you sign up.

## What the free plans cannot do
- **The app sleeps.** After 15 minutes with no visits, Render stops it. The next visit waits about a minute. Open chat connections count as activity only while messages are flowing.
- **Reminders only run while the app is awake.** TXMate sends session reminders from a timer inside the running app. While it sleeps, no reminder is sent. Step 7 describes a free way to keep it awake during the day.
- **Neon hours are limited.** 100 compute hours is roughly 13 hours of database time a day. A scheduler that calls the app all day and night uses them up in about two weeks. Step 7 uses a daytime window for this reason.
- **No persistent disk.** TXMate stores nothing on disk (files go to R2), so this does not affect it.
- **Render's free database is not used.** It is deleted after 30 days.
- **One instance only.** This is what TXMate needs anyway (see docs/DEPLOYMENT.md).
- **Building may run out of memory.** The free instance is small. If the build stops with an out-of-memory error, build once on another machine or move to the cheapest paid plan.

## 1. Neon database
1. Create a Neon project in the AWS Frankfurt region.
2. In Connect, copy two connection strings: the **direct** one, and the **pooled** one (its host contains `-pooler`).
3. Apply the migrations from your own computer, using the **direct** string. In PowerShell:
   ```
   $env:DATABASE_URL = "<direct connection string>"
   npx prisma migrate deploy
   ```
   Do this again whenever a release adds a migration, before deploying it. Never use `prisma migrate dev` or `reset` here.
4. Create the first admin with `scripts/create-admin.ts`, as described in the README.

The app itself uses the **pooled** string.

## 2. Cloudflare R2
Create a bucket and keep it **private**. Create an API token with read and write access to that bucket only. You need the endpoint, bucket name, access key ID and secret.

## 3. Brevo email
1. Create a Brevo account and verify a sender address.
2. Under SMTP and API, create an SMTP key. Your login is shown on the same page.
3. The settings are already in `render.yaml`: host `smtp-relay.brevo.com`, port `2525`. Render blocks ports 25, 465 and 587 on free services, and Brevo offers 2525 for hosts that block 587.

Without a domain of your own you cannot add SPF and DKIM records, so some verification emails may land in spam. Tell new users to check their spam folder.

## 4. Google sign-in
Create the OAuth client in Google Cloud Console. Add this authorised redirect URI once you know your Render address:
`https://<name>.onrender.com/api/auth/callback/google`

## 5. Render
1. Put the project in a GitHub repository (never commit `.env`).
2. In Render choose New, then Blueprint, and select the repository. It reads `render.yaml`.
3. Fill in the values it asks for:
   - `DATABASE_URL`: the Neon **pooled** string.
   - `BETTER_AUTH_URL`: `https://<name>.onrender.com`, no trailing slash. If you are unsure of the name, deploy once, then set this and redeploy.
   - `ADMIN_MFA_ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Save a copy somewhere safe.
   - Google, Brevo (`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) and R2 values.
4. `BETTER_AUTH_SECRET` and `CRON_SECRET` are generated for you. Copy `CRON_SECRET` from the dashboard for step 7.
5. Firebase push values (`NEXT_PUBLIC_FIREBASE_*`) are optional. They are baked into the build, so add them before the first build if you want push.

## 6. Check it
1. Open the address and wait for the first load.
2. Register with a real email and confirm the verification email arrives.
3. Sign in with Google.
4. Upload a profile photo.
5. Open a session chat in two browsers and send a message.

## 7. Keep it awake during the day
Create a free job on a scheduler such as cron-job.org that calls this address every 5 minutes, only between about 07:00 and 20:00 Central Africa Time:

```
GET https://<name>.onrender.com/api/cron/session-reminders
Authorization: Bearer <CRON_SECRET>
```

This runs the reminders and keeps the app and database awake during the day. Outside that window the app sleeps and no reminders are sent. Check Render's current terms on automated pings before you rely on this.

## When to leave the free plans
Move to paid plans when you have real users who depend on reminders: the app and database then stay awake, and the daytime window is no longer needed.

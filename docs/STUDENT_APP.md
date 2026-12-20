# Notifications page and installing TXMate (round 18)

## Notifications page (`/student/notifications`)
- Reachable from the bell ("See all notifications") and from the navigation under Account.
- Layout matches the Messages page: type pills (All, Sessions, Requests, Messages, Reviews, Updates) with unread counts, a "Latest first / Oldest first" sort, compact rows grouped Today, Yesterday, Earlier, and a small trash button on each row.
- The header has "Search" (opens a slim search box), "Mark all as read" and a trash button that deletes everything after asking first.
- There is no Payments tab because TXMate has no payments yet; payment-type notifications would appear under Updates.
- The API still accepts `unread=1`, `from` and `to`; the page no longer shows controls for them.
- Loads 20 at a time with a "Load more" button (cursor paging, so new notifications arriving meanwhile never cause repeats or gaps).
- API: `GET /api/student/notifications?q=&type=&unread=1&from=&to=&cursor=&limit=`. Every query is scoped to the signed-in user in `lib/notifications-query.ts`. The bell's existing request (`?limit=20`) behaves as before.
- Opening the bell still marks everything read, as before. The page does not; it marks read when an item is opened or when asked.

## Installing the app
- `app/manifest.ts` makes TXMate installable (name, colours, icons, shortcuts to Find a Mate, Sessions and Notifications). It opens on the student dashboard; signed-out people are sent to sign in as usual.
- Icons are in `public/icons/` (192, 512, and a maskable 512). `app/apple-icon.png` now has a white background, because iPhones paint transparent icons black. The push worker already referred to `/icons/icon-192x192.png`; that file now exists.
- `components/install-app-prompt.tsx` shows a small card with an "Install app" button when the browser allows installing (Chrome, Edge, Android). On iPhone Safari it shows the Share, then Add to Home Screen steps. It never shows in the installed app, and "Not now" hides it for 30 days.
- There is deliberately no offline mode for signed-in pages: caching them is a privacy risk. The push worker (`firebase-messaging-sw.js`) is the only service worker. It also stores one static page, `public/offline.html`, with the logo and the Instrument Serif font (`public/fonts/`), and shows it when a page cannot load. Nothing about a signed-in person is stored. Changing those files means raising `OFFLINE_CACHE` in the worker so devices pick up the new copy.
- Needs HTTPS in production (localhost works for testing). Installing is not possible on plain http.
- Dark mode was not attempted: colours are hard-coded throughout.


## Group chats
- **Who starts one.** Only the Academic Mate, from the group's details (Start group chat). TXMate only suggests it, when the group has at least 2 students and its sessions are still ahead. Students are notified when it opens.
- **Who is in it.** The Academic Mate, and every student with a session in that group that is not cancelled. Members see each other's names, never emails or student numbers. A student whose session is cancelled can no longer open it.
- **Announcements and the write switch.** The Academic Mate can mark a message as an announcement (highlighted). The "Students can write" switch lets students reply and talk to each other, or limits them to reading.
- **When it closes.** It is open while any session in the group is scheduled or in progress, then becomes read-only. This is worked out from the sessions, so nothing needs to run to close it.
- **One chat per time slot.** A weekly arrangement gets a new chat for each week's group.
- **Editing.** A sender can edit their own message for 15 minutes, with the same rules as one-to-one chats. Editing follows sending: if nobody can write, nobody can edit. The earlier text is kept in `GroupMessageEdit`.
- **Notifications.** One notice per person for each stretch of unread messages (`groupChatNoticeKey`), so a busy chat does not fill the bell. Group chats count toward the unread badge on Messages.
- **Code.** Rules: `lib/group-chat-rules.ts` (tests in `tests/group-chat-rules.test.ts`). Access and the Academic Mate's summary: `lib/group-chat-service.ts`, `lib/group-chat-membership.ts`. API: `app/api/student/group-chats/` and `app/api/student/academic-mate/session-groups/[groupId]/chat`. Screens: `app/student/group-chats/[chatId]/page.tsx`, `app/student/messages/group-chat-list.tsx`, `components/student/group-chat-panel.tsx`. Live updates use the `group-chat:` rooms in `lib/realtime/socket-server.ts`; a student cancelled mid-chat keeps receiving live messages until they reload.
- **Shared with one-to-one chats.** `lib/message-edit-rules.ts` (the edit window and who may edit), plus `lib/chat/use-message-edit.ts` and `components/chat/message-edit-form.tsx` for the edit box. The one-to-one chat screen still has its own copy of the edit box code.

## Type
TXMate is Instrument Serif wherever it is spelled out as a name or in a title (`font-display`, regular weight, since the font has no bold). Every `h1` and larger `h2` and `h3` already get it from `app/globals.css`. Anything that is not a heading, such as a wordmark in a `<p>` or `<span>`, needs `font-display font-normal` added by hand. The offline page loads the font itself.

## Tests
`tests/notifications-query.test.ts`, `tests/group-chat-rules.test.ts`, `tests/mail-failure.test.ts`. Run `bun test tests`.

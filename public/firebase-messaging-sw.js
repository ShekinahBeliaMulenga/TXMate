/* global importScripts, firebase, self */

/**
 * Where a clicked notification should go. A notification the app showed itself keeps its address in
 * data.url. One that Firebase showed automatically keeps the whole message under data.FCM_MSG, so the
 * address is in FCM_MSG.data.url. Reading only data.url sent those clicks to the home page.
 * Only addresses on this site are followed; anything else falls back to the dashboard.
 */
function targetUrlOf(notification) {
  const data = notification.data || {};
  const message = data.FCM_MSG || {};
  const raw = data.url || (message.data && message.data.url) || (message.fcmOptions && message.fcmOptions.link) || (message.notification && message.notification.click_action) || "/student/dashboard";
  try {
    const url = new URL(raw, self.location.origin);
    if (url.origin === self.location.origin) return url.href;
  } catch {
    // An unreadable address falls through to the dashboard below.
  }
  return new URL("/student/dashboard", self.location.origin).href;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = targetUrlOf(event.notification);
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client && client.url !== target) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

/*
 * Offline page. The only thing this worker stores is this one static page and its logo, so nothing about a
 * signed-in person is ever kept on the device. When a page cannot be loaded because there is no connection,
 * the person sees this instead of the browser's error. Every other request goes to the network untouched.
 */
const OFFLINE_CACHE = "txmate-offline-v2";
const OFFLINE_URL = "/offline.html";
const OFFLINE_FILES = [OFFLINE_URL, "/icons/logo-mark.png", "/fonts/InstrumentSerif-Regular.ttf"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      self.skipWaiting(),
      // A failure here must never stop the worker installing, because push notifications depend on it.
      caches.open(OFFLINE_CACHE).then((cache) => cache.addAll(OFFLINE_FILES)).catch(() => undefined),
    ])
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // Remove the stored offline page from older versions, so only the current one can be shown.
      caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith("txmate-offline-") && name !== OFFLINE_CACHE).map((name) => caches.delete(name)))).catch(() => undefined),
    ])
  );
});

self.addEventListener("fetch", (event) => {
  // The offline page's own logo and font load from the stored copy when there is no connection.
  const url = new URL(event.request.url);
  if (event.request.method === "GET" && url.origin === self.location.origin && OFFLINE_FILES.includes(url.pathname) && url.pathname !== OFFLINE_URL) {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(url.pathname)) || Response.error()));
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error())
  );
});

try {
importScripts("https://www.gstatic.com/firebasejs/13.1.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.1.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBQvkgThXmRjpQ6KVSMkhREGHutV5kaIcU",
  authDomain: "txmate-x1122.firebaseapp.com",
  projectId: "txmate-x1122",
  storageBucket: "txmate-x1122.firebasestorage.app",
  messagingSenderId: "400428780721",
  appId: "1:400428780721:web:8d38fec9cef9c3657ce690"
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  // FCM displays notification payloads automatically when no page is visible.
  // Only create our own notification for data-only messages to avoid duplicates.
  if (payload.notification) return;
  const title = payload.data?.title || "TXMate";
  const options = {
    body: payload.data?.body || payload.notification?.body || "You have a new notification.",
    icon: "/icons/icon-192x192.png",
    data: { url: payload.data?.url || "/student/dashboard" }
  };
  return self.registration.showNotification(title, options);
});
} catch (error) {
  // If Firebase cannot be loaded (for example, offline), the worker still installs so the app stays installable.
  console.error("[sw] Firebase messaging is unavailable:", error);
}

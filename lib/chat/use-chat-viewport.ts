import { useEffect, useState, type CSSProperties, type RefObject } from "react";

/** Matches Tailwind's `sm` breakpoint (640px). Below this we use the full-screen "app" layout. */
const DESKTOP_QUERY = "(min-width: 640px)";

/**
 * Layout strategy (how WhatsApp / iMessage / Slack web handle this):
 * MOBILE  – the conversation is a full-screen `position: fixed` view above the site navbar. Its height follows
 *           `window.visualViewport`, which shrinks when the keyboard opens, so the composer stays glued to it.
 * DESKTOP – a normal in-flow card under the navbar, sized to fill the rest of the viewport (no double scrollbar).
 */
export type ChatViewport = { height: number; offsetTop: number; chatTop: number };

export function useChatViewport(rootRef: RefObject<HTMLElement | null>) {
  const [viewport, setViewport] = useState<ChatViewport | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const desktopMql = window.matchMedia(DESKTOP_QUERY);
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const isDesktop = desktopMql.matches;
        const root = rootRef.current;
        // On desktop: distance from the top of the document to where the chat begins (i.e. navbar height).
        const chatTop = isDesktop && root ? Math.max(0, root.getBoundingClientRect().top + window.scrollY) : 0;
        const next: ChatViewport = { height: Math.round(vv?.height ?? window.innerHeight), offsetTop: Math.round(vv?.offsetTop ?? 0), chatTop: Math.round(chatTop) };
        // Skip the re-render when nothing changed (visualViewport fires many identical events).
        setViewport((prev) => (prev && prev.height === next.height && prev.offsetTop === next.offsetTop && prev.chatTop === next.chatTop ? prev : next));
        // iOS Safari scrolls the layout viewport when the keyboard opens; undo that on mobile.
        if (!isDesktop && window.scrollY !== 0) window.scrollTo(0, 0);
      });
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    // Lock background page scroll on mobile so the chat feels like a native screen.
    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.overflow, body: body.style.overflow, overscroll: body.style.overscrollBehavior };
    const applyLock = () => {
      const lock = !desktopMql.matches;
      html.style.overflow = lock ? "hidden" : prev.html;
      body.style.overflow = lock ? "hidden" : prev.body;
      body.style.overscrollBehavior = lock ? "none" : prev.overscroll;
    };
    applyLock();
    desktopMql.addEventListener("change", applyLock);
    desktopMql.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      desktopMql.removeEventListener("change", applyLock);
      desktopMql.removeEventListener("change", update);
      html.style.overflow = prev.html;
      body.style.overflow = prev.body;
      body.style.overscrollBehavior = prev.overscroll;
    };
  }, [rootRef]);
  return viewport;
}

/** CSS variables the chat layout classes read: the visible height on phones and the navbar offset on desktop. */
export function chatRootStyle(viewport: ChatViewport | null): CSSProperties {
  return { "--chat-vh": viewport ? `${viewport.height}px` : "100dvh", "--chat-vt": viewport ? `${viewport.offsetTop}px` : "0px", "--chat-top": viewport ? `${viewport.chatTop}px` : "4rem" } as CSSProperties;
}

/** The outer layer of a chat screen: full screen on phones, a centred card under the navbar on desktop. */
export const CHAT_ROOT_CLASS = [
  "fixed inset-x-0 top-[var(--chat-vt)] z-50 h-[var(--chat-vh)] bg-white",
  "sm:static sm:z-auto sm:flex sm:h-[calc(100dvh-var(--chat-top))] sm:items-stretch sm:justify-center sm:bg-[#f7f3ef] sm:p-4 lg:p-6",
  "text-stone-900",
].join(" ");

/** The card inside the root layer. */
export const CHAT_CARD_CLASS = "flex h-full min-h-0 w-full flex-col overflow-hidden bg-white sm:max-w-4xl sm:rounded-2xl sm:border sm:border-[#eadfd9] sm:shadow-[0_24px_80px_-32px_rgba(74,30,30,0.28)]";

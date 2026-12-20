"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { usePathname } from "next/navigation";
import Sheet from "@/components/student/sheet";
import { clampPoint, isDrag, placementFromPoint, pointFromPlacement, readPlacement, writePlacement, type Placement, type Point, type Viewport } from "@/lib/help/launcher-position";
import { canNudge, markSheksOpened, muteNudges, recordNudgeShown } from "@/lib/help/nudge-state";
import HelpAssistant from "./help-assistant";
import SheksMark from "./sheks-mark";

/** Pages where the floating button would sit on top of something: the Help page already has the assistant, and chats have a message box at the bottom. */
function hidesLauncher(pathname: string): boolean {
  return pathname === "/student/help"
    || pathname.startsWith("/student/group-chats/")
    || /^\/student\/sessions\/[^/]+\/conversation/.test(pathname);
}

/** The bubble waits this long on a page before appearing, and stays this long. The rules for whether it appears at all are in lib/help/nudge-state.ts. */
const NUDGE_DELAY_MS = 25_000;
const NUDGE_VISIBLE_MS = 10_000;

/** The button is 3.5rem wide. The bottom margin on phones clears the navigation bar. */
const SIZE = 56;
/** Where the bubble flips below the button, so it is never cut off at the top of the screen. */
const BUBBLE_FLIP_Y = 150;

function currentViewport(): Viewport {
  return { width: window.innerWidth, height: window.innerHeight };
}
function currentInsets() {
  return { top: 64, bottom: window.innerWidth >= 1024 ? 24 : 80, side: window.innerWidth >= 1024 ? 24 : 16 };
}

function storages(): { local: Storage | null; visit: Storage | null } {
  try { return { local: window.localStorage, visit: window.sessionStorage }; } catch { return { local: null, visit: null }; }
}

/**
 * Sheks's button in the corner of student pages. It bobs gently. Once in a while, at most a few times in total, a small
 * "Need help?" bubble appears beside it, with a way to say "Don't ask again". Tapping the button opens Sheks in a pop-up.
 */
export default function HelpAssistantLauncher() {
  const pathname = usePathname();
  const hidden = hidesLauncher(pathname);
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  // Where the person has put the button. Nothing is set until they move it, and then it stays put between visits.
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [live, setLive] = useState<Point | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  const liveRef = useRef<Point | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPlacement(readPlacement(storages().local));
      setViewport(currentViewport());
    });
    const onResize = () => setViewport(currentViewport());
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(() => {
    if (hidden || open) return;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const waitTimer = setTimeout(() => {
      const { local, visit } = storages();
      if (!canNudge(local, visit)) return;
      recordNudgeShown(local, visit);
      setNudge(true);
      hideTimer = setTimeout(() => setNudge(false), NUDGE_VISIBLE_MS);
    }, NUDGE_DELAY_MS);
    return () => {
      clearTimeout(waitTimer);
      if (hideTimer) clearTimeout(hideTimer);
      setNudge(false);
    };
  }, [hidden, open]);

  if (hidden) return null;

  function openAssistant() {
    markSheksOpened(storages().local);
    setNudge(false);
    setOpen(true);
  }

  function dontAskAgain() {
    muteNudges(storages().local);
    setNudge(false);
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, originX: rect.left, originY: rect.top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && !isDrag(dx, dy)) return;
    if (!drag.moved) setNudge(false);
    drag.moved = true;
    const point = clampPoint({ x: drag.originX + dx, y: drag.originY + dy }, currentViewport(), SIZE, currentInsets());
    liveRef.current = point;
    setLive(point);
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, save: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!drag.moved) return;
    // The click that follows a drag must not open the assistant.
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 100);
    const point = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (!save || !point) return;
    const next = placementFromPoint(point, currentViewport(), SIZE, currentInsets());
    setPlacement(next);
    setViewport(currentViewport());
    writePlacement(storages().local, next);
  }

  function onButtonClick() {
    if (suppressClick.current) { suppressClick.current = false; return; }
    openAssistant();
  }

  const dragging = live !== null;
  const resting = placement && viewport ? pointFromPlacement(placement, viewport, SIZE, currentInsets()) : null;
  const position = live ?? resting;
  const side: Placement["side"] = position && viewport ? (position.x + SIZE / 2 < viewport.width / 2 ? "left" : "right") : "right";
  const bubbleBelow = position !== null && position.y < BUBBLE_FLIP_Y;

  return (
    <>
      <div
        ref={wrapperRef}
        style={position ? { left: position.x, top: position.y, width: SIZE, height: SIZE } : undefined}
        className={`fixed z-30 ${position ? `${dragging ? "" : "transition-[left,top] duration-200 ease-out"}` : "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 h-14 w-14 lg:bottom-6 lg:right-6"}`}
      >
        {nudge && !dragging && (
          <div role="status" className={`tx-sheks-bubble absolute w-max max-w-[15.5rem] bg-white px-3.5 py-2.5 shadow-lg ring-1 ring-[#e8dcd6] ${side === "left" ? "left-0 rounded-2xl rounded-bl-md" : "right-0 rounded-2xl rounded-br-md"} ${bubbleBelow ? "top-full mt-2" : "bottom-full mb-2"}`}>
            <button type="button" onClick={openAssistant} className="block text-left text-[13px] leading-5 text-[#3f3734] focus:outline-none focus-visible:underline">
              Need help? <span className="font-semibold text-[#7d1f2a]">Ask Sheks</span>
            </button>
            <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#8a7d74]">
              <button type="button" onClick={() => setNudge(false)} className="rounded hover:text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Not now</button>
              <button type="button" onClick={dontAskAgain} className="rounded hover:text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Don&apos;t ask again</button>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onButtonClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => endDrag(event, true)}
          onPointerCancel={(event) => endDrag(event, false)}
          aria-label="Ask Sheks for help"
          title="Ask Sheks for help. Drag to move."
          className={`flex h-14 w-14 touch-none select-none items-center justify-center rounded-full bg-white shadow-lg shadow-[#7d1f2a]/20 ring-2 ring-[#7d1f2a] transition-transform duration-200 hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#7d1f2a]/40 ${dragging ? "scale-110 cursor-grabbing" : "cursor-grab active:scale-95"} ${nudge || dragging ? "" : "tx-sheks-float"}`}
        >
          <SheksMark className="h-9 w-9" />
        </button>
      </div>
      {open && (
        <Sheet label="Sheks, your TXMate help" onClose={() => setOpen(false)}>
          <HelpAssistant className="h-[min(30rem,calc(100dvh-9rem))]" onNavigate={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

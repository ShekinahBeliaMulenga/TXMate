"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";

/** How far the row follows the finger, and how far it must be pulled for the swipe to count. */
const MAX_PULL = 72;
const TRIGGER_PULL = 56;
/** A drag has to move this far before it is judged to be sideways or up and down. */
const DECIDE_AFTER = 8;

const ReplyGlyph = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="m9 17-5-5 5-5" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></svg>
);

/**
 * A message row that can be pulled sideways, in either direction, to reply to it. Only touch and pen start the swipe, and only when
 * the first movement is clearly sideways, so scrolling the list is never affected. Mouse users get a Reply button instead.
 */
export default function SwipeReplyRow({ id, className, rowClassName, disabled, onReply, children }: {
  id?: string;
  /** Spacing and anything else about where the row sits in the list. */
  className?: string;
  /** The row's own layout (alignment of the bubble). */
  rowClassName?: string;
  disabled?: boolean;
  onReply: () => void;
  children: ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const buzzed = useRef(false);

  function reset() {
    start.current = null;
    axis.current = null;
    buzzed.current = false;
    setDragging(false);
    setOffset(0);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.pointerType === "mouse") return;
    start.current = { x: event.clientX, y: event.clientY };
    axis.current = null;
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const origin = start.current;
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (axis.current === null) {
      if (Math.abs(dx) < DECIDE_AFTER && Math.abs(dy) < DECIDE_AFTER) return;
      axis.current = Math.abs(dx) > Math.abs(dy) * 1.5 ? "x" : "y";
      if (axis.current === "y") { start.current = null; return; }
      setDragging(true);
    }
    if (axis.current !== "x") return;
    const pulled = Math.max(-MAX_PULL, Math.min(MAX_PULL, dx));
    if (Math.abs(pulled) >= TRIGGER_PULL && !buzzed.current) {
      buzzed.current = true;
      try { navigator.vibrate?.(8); } catch { /* Not every device can vibrate. */ }
    }
    setOffset(pulled);
  }

  function onPointerEnd() {
    const triggered = axis.current === "x" && Math.abs(offset) >= TRIGGER_PULL;
    reset();
    if (triggered) onReply();
  }

  const progress = Math.min(1, Math.abs(offset) / TRIGGER_PULL);
  return (
    <div id={id} className={`group/row relative ${className ?? ""}`}>
      {offset !== 0 && (
        <span aria-hidden="true" style={{ opacity: progress, transform: `scale(${0.7 + progress * 0.3})` }} className={`pointer-events-none absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#f4eceb] text-[#7d1f2a] ${offset > 0 ? "left-2" : "right-2"}`}>
          <ReplyGlyph />
        </span>
      )}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={reset}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined, transition: dragging ? "none" : "transform 160ms ease-out", touchAction: "pan-y" }}
        className={rowClassName}
      >
        {children}
      </div>
    </div>
  );
}

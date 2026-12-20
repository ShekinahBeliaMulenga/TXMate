"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

const REVEAL_PX = 96; // width of the red Delete panel
const START_PX = 8; // movement before we decide whether it is a swipe or a scroll

/**
 * Touch swipe-to-delete with a confirmation step: swiping a row to the left slides it open and shows a red
 * Delete button. Nothing is deleted until that button is tapped. Swiping back, or tapping the row, closes it.
 * Only touch and pen react, so mouse users and the desktop layout are unaffected, and vertical scrolling still works.
 */
export default function SwipeToDelete({ open, onOpenChange, onDelete, disabled, exiting = false, label, surfaceClass, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  disabled?: boolean;
  /** True while the row is being deleted: it slides off to the left (over the red panel), then the gap closes. */
  exiting?: boolean;
  label: string;
  /** Opaque background of the row, so the red panel stays hidden until the row slides away. */
  surfaceClass: string;
  children: ReactNode;
}) {
  const [drag, setDrag] = useState<number | null>(null); // live offset while a finger is down
  const gesture = useRef<{ x: number; y: number; from: number; horizontal: boolean | null; moved: boolean; offset: number } | null>(null);
  const offset = exiting ? 0 : (drag ?? (open ? -REVEAL_PX : 0));

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    // Phones and small tablets only: from md up the row has hover buttons instead.
    if (disabled || exiting || event.pointerType === "mouse" || window.matchMedia("(min-width: 768px)").matches) return;
    gesture.current = { x: event.clientX, y: event.clientY, from: open ? -REVEAL_PX : 0, horizontal: null, moved: false, offset: open ? -REVEAL_PX : 0 };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (g.horizontal === null) {
      if (Math.abs(dx) < START_PX && Math.abs(dy) < START_PX) return;
      g.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!g.horizontal) { gesture.current = null; return; } // a vertical scroll: leave it alone
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    g.moved = true;
    g.offset = Math.max(-REVEAL_PX, Math.min(0, g.from + dx)); // also kept in the ref: state can lag behind the next pointer event
    setDrag(g.offset);
  }

  function finish() {
    const g = gesture.current;
    if (g?.horizontal) onOpenChange(g.offset < -REVEAL_PX / 2);
    setDrag(null);
    // Keep the "moved" flag for the click that follows a drag, then clear it.
    if (g) window.setTimeout(() => { gesture.current = null; }, 0);
  }

  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    // A drag must not open the notification, and tapping an open row only closes it.
    if (gesture.current?.moved) { event.preventDefault(); event.stopPropagation(); return; }
    if (open) { event.preventDefault(); event.stopPropagation(); onOpenChange(false); }
  }

  return (
    // The outer grid animates its row from 1fr to 0fr, which closes the gap smoothly without measuring the height.
    <div
      className={`grid motion-reduce:transition-none ${exiting ? "grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-[240ms] ease-in-out delay-[200ms]" : "grid-rows-[1fr]"}`}
      aria-hidden={exiting || undefined}
    >
      <div className="relative min-h-0 overflow-hidden">
        <div className="absolute inset-y-0 right-0 flex items-stretch md:hidden" style={{ width: REVEAL_PX }} aria-hidden={!open}>
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            disabled={disabled || exiting}
            onClick={onDelete}
            aria-label={label}
            className="flex w-full flex-col items-center justify-center gap-1 bg-[#b42318] text-xs font-semibold text-white active:bg-[#912018] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          >
            <Icon name="trash" className="h-4 w-4" />
            Delete
          </button>
        </div>
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finish}
          onPointerCancel={finish}
          onClickCapture={onClickCapture}
          style={{ transform: exiting ? "translateX(-100%)" : `translateX(${offset}px)`, touchAction: "pan-y" }}
          className={`relative flex items-start ${surfaceClass} ${exiting ? "pointer-events-none transition-transform duration-[260ms] ease-in motion-reduce:transition-none" : drag === null ? "transition-transform duration-200 ease-out motion-reduce:transition-none" : ""}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

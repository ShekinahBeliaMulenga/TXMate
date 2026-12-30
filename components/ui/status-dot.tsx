import { STATUS_TONE_CLASS, STATUS_TONE_LABEL, STATUS_TONE_RING, type StatusTone } from "@/lib/status-dot";

const SIZES = { xs: "h-2 w-2", sm: "h-2.5 w-2.5", md: "h-3 w-3", lg: "h-4 w-4" } as const;

/**
 * A person's status as a coloured dot. With `ring` it is meant to sit on the edge of an avatar (give it `absolute`
 * and a position through `className`). The colour comes from the theme tokens, never from the caller.
 */
export function StatusDot({ tone, size = "sm", ring = false, label, decorative = false, className = "" }: { tone: StatusTone; size?: keyof typeof SIZES; ring?: boolean; label?: string; /** Set when the status is already written next to the dot, so screen readers skip it. */ decorative?: boolean; className?: string }) {
  const shape = `block shrink-0 rounded-full ${SIZES[size]} ${STATUS_TONE_CLASS[tone]} ${ring ? "ring-2 ring-white" : ""} ${className}`;
  if (decorative) return <span aria-hidden="true" className={shape} />;
  const text = label ?? STATUS_TONE_LABEL[tone];
  return <span role="img" aria-label={text} title={text} className={shape} />;
}

/** Where the dot sits on a photo, shared by the real dot and its loading placeholder so the two never drift apart. */
const AVATAR_DOT_PLACE = "absolute block aspect-square w-[15%] max-w-[18px] translate-x-1/2 translate-y-1/2 rounded-full";
// 14.64% of the photo's width is where a point on its circle at 45 degrees (lower right) sits from the right and bottom edges.
const AVATAR_DOT_INSET = "14.64%";

/**
 * The status dot as it sits on a round photo, used the same way everywhere. Put it inside a `relative` wrapper that is exactly
 * as big as the photo. The photo's circle passes through the dot's centre, at the lower right, and the dot scales with the photo
 * (about 15% of its width, never below 10px or above 18px), so a small avatar and a large one look alike.
 *
 * A white ring around the photo does not change this: it is the photo's own edge that the dot is centred on.
 *
 * It also draws a ring on the photo's edge in the person's status colour. In a chat the dot turns red while messaging is paused,
 * but the ring keeps showing who the person actually is: pass their real status as `ringTone` there. Without `ringTone` the ring
 * matches the dot. `ring={false}` is for a photo that already has its own coloured frame.
 *
 * `compact` is for small photos (about 56px or less): an 8px dot and a thinner ring, so they do not crowd the photo.
 */
export function AvatarStatusDot({ tone, ringTone, ring = true, label, compact = false, className = "" }: { tone: StatusTone; ringTone?: StatusTone; ring?: boolean; label?: string; compact?: boolean; className?: string }) {
  const text = label ?? STATUS_TONE_LABEL[tone];
  return (
    <>
      {ring ? <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-full ring-inset ${compact ? "ring-2" : "ring-[3px]"} ${STATUS_TONE_RING[ringTone ?? tone]}`} /> : null}
      <span
        role="img"
        aria-label={text}
        title={text}
        style={{ right: AVATAR_DOT_INSET, bottom: AVATAR_DOT_INSET }}
        className={`${AVATAR_DOT_PLACE} ${compact ? "min-w-2 ring-[1.5px]" : "min-w-2.5 ring-2"} ring-white ${STATUS_TONE_CLASS[tone]} ${className}`}
      />
    </>
  );
}

/** The loading placeholder for the dot: the same size and place as `AvatarStatusDot`, so a skeleton matches the finished page. */
export function AvatarStatusDotSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-full ring-inset ${compact ? "ring-2" : "ring-[3px]"} ring-[#d9cfc7]`} />
      <span aria-hidden="true" style={{ right: AVATAR_DOT_INSET, bottom: AVATAR_DOT_INSET }} className={`${AVATAR_DOT_PLACE} animate-pulse bg-[#d9cfc7] ${compact ? "min-w-2 ring-[1.5px]" : "min-w-2.5 ring-2"} ring-white`} />
    </>
  );
}

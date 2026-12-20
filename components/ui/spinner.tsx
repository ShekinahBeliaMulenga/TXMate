type SpinnerProps = {
  /** Diameter in pixels. */
  size?: number;
  /** Colour of the moving arc. Defaults to the TXMate maroon; pass "currentColor" on a coloured button. */
  color?: string;
  className?: string;
};

/** A small spinning ring: a faint track with a moving arc. Stops turning for people who prefer reduced motion. */
export function Spinner({ size = 20, color = "#7d1f2a", className = "" }: SpinnerProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" className={`shrink-0 animate-spin motion-reduce:animate-none ${className}`} style={{ animationDuration: "0.75s" }}>
      <circle cx="12" cy="12" r="9" stroke={color} strokeOpacity="0.18" strokeWidth="2.75" />
      <path d="M12 3a9 9 0 0 1 9 9" stroke={color} strokeWidth="2.75" strokeLinecap="round" />
    </svg>
  );
}

/** Centred spinner with a short caption, for a page or panel that is still loading. */
export function LoadingState({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 py-12 text-center ${className}`}>
      <Spinner size={30} />
      <span className="text-xs font-medium text-[#8a7f78]">{label}</span>
    </div>
  );
}

export default Spinner;

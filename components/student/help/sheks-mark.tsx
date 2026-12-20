/**
 * Sheks's picture: a maroon graduation cap with a gold cord and tassel. Drawn in SVG so it stays sharp at any size and
 * needs no image file.
 */
export default function SheksMark({ className = "h-full w-full" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {/* The cap that sits on the head, under the board. */}
      <path d="M17 30v9.5c0 4.2 6.7 7.5 15 7.5s15-3.3 15-7.5V30l-15 7z" fill="#5a1520" />
      <path d="M17 30l15 7 15-7" fill="none" stroke="#3c0e15" strokeWidth="1" strokeLinejoin="round" />
      {/* The flat board. */}
      <path d="M32 11 61 24.5 32 38 3 24.5z" fill="#7d1f2a" stroke="#4d1019" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 11 61 24.5H32z" fill="#ffffff" fillOpacity="0.12" />
      {/* Gold cord from the button, hanging off the right corner. */}
      <path d="M32 24.5c9 1.2 17 1.6 24 .4V41" fill="none" stroke="#e0a82e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="24.5" r="2.6" fill="#e0a82e" stroke="#b98614" strokeWidth="0.8" />
      {/* Tassel. */}
      <path d="M52.8 40.5h6.4l1.4 9.5h-9.2z" fill="#e0a82e" stroke="#b98614" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M54.7 44v5.6M57.3 44v5.6" stroke="#b98614" strokeWidth="0.7" strokeLinecap="round" />
    </svg>
  );
}

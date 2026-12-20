import type { ReactNode } from "react";

/** One grey bar or shape of a loading placeholder. Size and shape come from `className`. */
export function Bone({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-[#eee7df] motion-reduce:animate-none ${className}`} />;
}

/**
 * The wrapper for a loading placeholder: announced once to screen readers as "busy", with the shapes themselves hidden.
 * Build the shapes to match what is about to appear, so nothing jumps when the real content arrives.
 */
export function SkeletonRegion({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

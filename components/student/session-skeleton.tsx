import { Bone, SkeletonRegion } from "@/components/ui/skeleton";

/** Placeholder shaped like `SessionCard`: date block and three lines, then a chip row ending in the chat button. */
export function SessionCardSkeleton() {
  return (
    <div aria-hidden="true" className="rounded-xl border border-[#e8e0d9] bg-white shadow-[0_1px_2px_rgba(40,35,33,0.04)]">
      <div className="flex items-start gap-2.5 p-3 pb-2">
        <Bone className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <Bone className="h-3.5 w-44 max-w-[75%]" />
          <Bone className="mt-1.5 h-3 w-52 max-w-[85%]" />
          <Bone className="mt-1.5 h-3 w-40 max-w-[70%]" />
        </div>
      </div>
      <div className="flex items-center gap-1.5 px-3 pb-3">
        <Bone className="h-4 w-16 rounded-full" />
        <Bone className="h-4 w-20 rounded-full" />
        <Bone className="ml-auto h-8 w-8 rounded-full" />
      </div>
    </div>
  );
}

/** Three session cards in the list's own spacing. */
export function SessionListSkeleton() {
  return (
    <SkeletonRegion label="Loading your sessions…" className="space-y-2">
      {[0, 1, 2].map((key) => <SessionCardSkeleton key={key} />)}
    </SkeletonRegion>
  );
}

/** The whole Sessions screen while the page itself is still being prepared: same heading, search, tabs and filter. */
export function SessionsPageSkeleton() {
  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-8 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[#282321] sm:text-2xl">Sessions</h1>
            <p className="mt-1 text-sm text-[#756a63]">Your tutoring sessions, and anything waiting on your answer.</p>
          </div>
          <Bone className="mt-0.5 h-10 w-10 shrink-0 rounded-xl" />
        </header>
        <Bone className="mt-3 h-11 w-full rounded-xl" />
        <Bone className="mt-3 h-9 w-full rounded-lg" />
        <Bone className="mt-2 h-8 w-48 rounded-full" />
        <div className="mt-4"><SessionListSkeleton /></div>
      </div>
    </main>
  );
}

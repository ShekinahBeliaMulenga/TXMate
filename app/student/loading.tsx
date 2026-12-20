import { LoadingState } from "@/components/ui/spinner";

/** Shown at once while the next student page is being prepared, so a tap on a link always gets a response. */
export default function StudentLoading() {
  return <LoadingState label="Loading" className="min-h-[50dvh]" />;
}

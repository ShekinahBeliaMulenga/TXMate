import { HelpScreen } from "@/components/student/help/help-screen";
import { isHelpTabId } from "@/lib/help-tabs";

/** Help. A link can open a tab directly, for example `/student/help?tab=report` from a conversation. */
export default async function HelpPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  const requested = Array.isArray(tab) ? tab[0] : tab;
  return <HelpScreen initialTab={isHelpTabId(requested) ? requested : "answers"} />;
}

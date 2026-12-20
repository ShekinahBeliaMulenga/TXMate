import type { IconName } from "@/components/ui/icon";

/** The Help page's tabs. Plain data with no client code, so both the server page and the client screen can use it. */
export const HELP_TABS = [
  { id: "answers", label: "Answers", icon: "info" },
  { id: "report", label: "Report", icon: "alert" },
  { id: "reports", label: "My reports", icon: "messages" },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export type HelpTabId = (typeof HELP_TABS)[number]["id"];

export const isHelpTabId = (value: unknown): value is HelpTabId => HELP_TABS.some((item) => item.id === value);

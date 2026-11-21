import { redirect } from "next/navigation";

/** Reschedules now live at one page for students and Academic Mates; this keeps old links and bookmarks working. */
export default function LegacyReschedulesRedirect(): never {
  redirect("/student/reschedules");
}

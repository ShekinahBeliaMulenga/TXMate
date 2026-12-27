import type { Metadata } from "next";
import { SessionsView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "Sessions | TXMate",
  description: "Find an approved Academic Mate for your course, send a request, agree a session and keep an attendance record.",
};

export default function Page() {
  return <SessionsView />;
}

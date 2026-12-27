import type { Metadata } from "next";
import { AboutView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "About | TXMate",
  description: "Why class group chats fail students, and how TXMate connects you with verified Academic Mates who have completed your course.",
};

export default function Page() {
  return <AboutView />;
}

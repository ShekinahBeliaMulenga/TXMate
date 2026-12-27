import type { Metadata } from "next";
import { BecomeView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "Become an Academic Mate | TXMate",
  description: "Completed a course? Join TXMate as an Academic Mate, list the courses you can help with and earn from your sessions.",
};

export default function Page() {
  return <BecomeView />;
}

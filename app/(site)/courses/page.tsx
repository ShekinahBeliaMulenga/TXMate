import type { Metadata } from "next";
import { CoursesView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "Courses | TXMate",
  description: "The kind of academic support you can find on TXMate, from programming and statistics to accounting and computer networks.",
};

export default function Page() {
  return <CoursesView />;
}

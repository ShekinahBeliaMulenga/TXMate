import type { Metadata } from "next";
import { TermsView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "Terms of use | TXMate",
  description: "The rules for using TXMate, in plain language.",
};

export default function Page() {
  return <TermsView />;
}

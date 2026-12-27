import type { Metadata } from "next";
import { ContactView } from "@/components/home/views";

export const metadata: Metadata = {
  title: "Contact | TXMate",
  description: "Contact the developer of TXMate by email, WhatsApp or LinkedIn.",
};

export default function Page() {
  return <ContactView />;
}

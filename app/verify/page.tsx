import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatCertificateCode, parseCertificateCode } from "@/lib/attendance-certificate";
import { VerifyForm, VerifyShell } from "./verify-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Check a TXMate record", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const typed = Array.isArray(code) ? code[0] : code;
  let error: string | undefined;
  if (typed !== undefined && typed.trim() !== "") {
    const parsed = parseCertificateCode(typed);
    if (parsed) redirect(`/verify/${formatCertificateCode(parsed)}`);
    error = "That is not a TXMate code. Codes look like TXM-ABCD-EFGH-JKMN.";
  }
  return (
    <VerifyShell title="Check a TXMate record">
      <p className="mb-5 text-sm leading-6 text-[#6d6260]">Attendance records downloaded from TXMate carry a verification code. Enter it to confirm that TXMate issued the record and to see the figures it recorded.</p>
      <VerifyForm initial={typeof typed === "string" ? typed.slice(0, 40) : ""} error={error} />
    </VerifyShell>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { certificateTitle } from "@/lib/attendance-certificate";
import { lookupAttendanceCertificate, type CertificateFigures } from "@/lib/attendance-certificate-service";
import { verifyLookupAllowed } from "@/lib/attendance-certificate-guard";
import { formatReportDay } from "@/lib/attendance-report-period";
import { prisma } from "@/lib/prisma";
import { VerifyShell } from "../verify-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TXMate record check", robots: { index: false, follow: false }, referrer: "no-referrer" };

function figureRows(figures: CertificateFigures): { label: string; value: string }[] {
  return [
    { label: "Sessions", value: String(figures.total) },
    { label: "Completed", value: String(figures.completed) },
    { label: "No-shows", value: String(figures.noShow) },
    { label: "Cancelled", value: String(figures.cancelled) },
    { label: "Attendance", value: figures.attendanceRate === null ? "Not yet recorded" : `${figures.attendanceRate}%` },
    { label: "Hours completed", value: String(figures.hoursCompleted) },
  ];
}

function Notice({ tone, title, children }: { tone: "neutral" | "warning"; title: string; children: string }) {
  const style = tone === "warning" ? "border-amber-200 bg-amber-50" : "border-[#e4dbd3] bg-white";
  return (
    <div role="status" className={`rounded-2xl border p-5 ${style}`}>
      <h2 className="text-base font-semibold text-[#282321]">{title}</h2>
      <p className="mt-1.5 text-sm leading-6 text-[#6d6260]">{children}</p>
    </div>
  );
}

export default async function VerifyCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const result = verifyLookupAllowed(await headers()) ? await lookupAttendanceCertificate(prisma, code) : "limited";

  return (
    <VerifyShell title="TXMate record check">
      {result === "limited" ? (
        <Notice tone="warning" title="Too many checks">Please wait a few minutes and try again.</Notice>
      ) : result === null ? (
        <Notice tone="warning" title="No record found">We could not find a TXMate record with that code. Check the code against the document and try again.</Notice>
      ) : result.status === "WITHDRAWN" ? (
        <Notice tone="warning" title="This code is no longer valid">TXMate withdrew this record, so it should not be relied on. Ask the person for a new download.</Notice>
      ) : (
        <article className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-semibold text-emerald-700">Issued by TXMate</p>
          <h2 className="mt-1 font-heading font-semibold text-xl text-[#282321]">{result.holderName}</h2>
          <p className="mt-0.5 text-sm text-[#6d6260]">{certificateTitle(result.role)}</p>
          <dl className="mt-4 divide-y divide-[#efe8e1] border-y border-[#efe8e1] text-sm">
            <div className="flex justify-between gap-4 py-2"><dt className="text-[#8a7f7a]">Period</dt><dd className="text-right text-[#282321]">{result.periodLabel}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-[#8a7f7a]">Downloaded</dt><dd className="text-right text-[#282321]">{formatReportDay(result.issuedAt)} ({result.format})</dd></div>
            {result.figures ? figureRows(result.figures).map((row) => (
              <div key={row.label} className="flex justify-between gap-4 py-2"><dt className="text-[#8a7f7a]">{row.label}</dt><dd className="text-right tabular-nums text-[#282321]">{row.value}</dd></div>
            )) : null}
          </dl>
          <p className="mt-4 text-xs leading-5 text-[#6d6260]">These are the figures TXMate recorded when the record was downloaded. Compare them with the document you were given. If they differ, the document has been changed.</p>
        </article>
      )}
      <p className="mt-6 text-sm"><Link href="/verify" className="font-medium text-[#7d1f2a] underline-offset-2 hover:underline">Check another code</Link></p>
    </VerifyShell>
  );
}

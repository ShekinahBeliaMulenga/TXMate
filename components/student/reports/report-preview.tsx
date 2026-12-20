"use client";

import Sheet from "@/components/student/sheet";
import { Icon } from "@/components/ui/icon";

export type PreviewFile = { url: string; filename: string };

/**
 * Shows the PDF that will be downloaded: the very same file, with its verification code. Downloading from here saves
 * this file and does not make a second one. Some phone browsers cannot show a PDF inside a page, so the same file can
 * also be opened on its own.
 */
export default function ReportPreview({ file, onDownload, onClose }: { file: PreviewFile; onDownload: () => void; onClose: () => void }) {
  return (
    <Sheet
      label="Report preview"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onDownload} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#7d1f2a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 sm:flex-none">
            <Icon name="download" className="h-4 w-4" />Download this PDF
          </button>
          <a href={file.url} target="_blank" rel="noopener" className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[#e1d8d0] bg-white px-4 text-[13px] font-semibold text-[#625954] transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 sm:flex-none">Open in a new tab</a>
        </div>
      }
    >
      <div className="px-3 pb-3 pt-12">
        <iframe title="Attendance report preview" src={file.url} className="h-[60dvh] w-full rounded-lg border border-[#e2d9d0] bg-white" />
        <p className="mt-2 px-1 text-[11px] leading-4 text-[#8a7d74]">This is the document you will receive, including its verification code. If the preview stays blank on your phone, use Open in a new tab.</p>
      </div>
    </Sheet>
  );
}

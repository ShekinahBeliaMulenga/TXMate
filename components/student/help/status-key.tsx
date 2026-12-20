import { StatusDot } from "@/components/ui/status-dot";
import { STATUS_TONES, STATUS_TONE_LABEL, STATUS_TONE_MEANING } from "@/lib/status-dot";

/** The colours of the status dot and what each one means. Built from the table the dots use, so it always matches. */
export function StatusKey({ className = "" }: { className?: string }) {
  return (
    <ul className={`space-y-2 ${className}`}>
      {STATUS_TONES.map((tone) => (
        <li key={tone} className="flex items-start gap-2.5 text-[13px] leading-5 text-[#625954]">
          <StatusDot tone={tone} size="sm" decorative className="mt-1.5" />
          <span><span className="font-semibold text-[#282321]">{STATUS_TONE_LABEL[tone]}.</span> {STATUS_TONE_MEANING[tone]}</span>
        </li>
      ))}
    </ul>
  );
}

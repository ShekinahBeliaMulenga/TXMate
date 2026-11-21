import { PASSWORD_RULES } from "@/lib/password-policy";

/** Short wording for the compact list; the full wording is in the rules themselves. */
const SHORT_LABEL: Record<string, string> = { lower: "Lowercase", upper: "Uppercase", number: "Number", symbol: "Symbol" };

/**
 * Requirements under a new-password field, as one small wrapping row. Each rule shows a green tick once the
 * typed password meets it and a cross until then (grey while the field is still empty, red once typing starts).
 */
export default function PasswordRules({ value }: { value: string }) {
  const typing = value.length > 0;
  return (
    <ul aria-label="Password requirements" className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        const tone = met ? "text-[#28633b]" : typing ? "text-red-700" : "text-gray-500";
        return (
          <li key={rule.id} className={`flex items-center gap-1 ${tone}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              {met ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M6 6l12 12M18 6 6 18" />}
            </svg>
            <span>{SHORT_LABEL[rule.id] ?? rule.label}<span className="sr-only">{met ? " (met)" : " (not met yet)"}</span></span>
          </li>
        );
      })}
    </ul>
  );
}

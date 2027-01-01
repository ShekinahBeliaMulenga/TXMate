// Types and small pieces shared by the offerings list and the offering form pages.

export type RateType =
  | "PER_SESSION"
  | "PER_HOUR"
  | "PER_WEEK"
  | "PER_MONTH"
  | "PER_COURSE"
  | "CUSTOM"
  | "FREE";

export type Course = {
  id: string;
  code: string;
  name: string;
  isCurrentCurriculum: boolean;
};

export type Offering = {
  id: string;
  course: {
    id: string;
    code: string;
    name: string;
  };
  title: string | null;
  description: string | null;
  rate: string;
  currency: string;
  sessionDurationMinutes: number;
  rateType: RateType;
  rateDetails: string | null;
  sessionFormat: "ONE_ON_ONE" | "GROUP" | "BOTH";
  groupCapacity: number | null;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
  isOutsideCurrentCurriculum: boolean;
};

export type RateOption = {
  value: RateType;
  label: string;
  description: string;
};

export const rateOptions: RateOption[] = [
  {
    value: "FREE",
    label: "Free",
    description: "No charge. Students can request this tutorial without paying.",
  },
  {
    value: "PER_SESSION",
    label: "Per session",
    description: "A fixed amount for each tutoring session.",
  },
  {
    value: "PER_HOUR",
    label: "Per hour",
    description: "A fixed hourly tutoring rate.",
  },
  {
    value: "PER_WEEK",
    label: "Per week",
    description: "A recurring weekly arrangement.",
  },
  {
    value: "PER_MONTH",
    label: "Per month",
    description: "A recurring monthly arrangement.",
  },
  {
    value: "PER_COURSE",
    label: "Per course",
    description: "One price for supporting the course as a whole.",
  },
  {
    value: "CUSTOM",
    label: "Custom",
    description: "Use this when your pricing arrangement needs explanation.",
  },
];

export const MAX_VISIBLE_COURSES = 50;

export const inputClass =
  "w-full rounded-xl border border-[#d8cec5] bg-white px-4 py-2.5 text-sm text-[#302a26] shadow-xs outline-none transition placeholder:text-[#9a918a] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/15";

export const textareaClass =
  "w-full resize-y rounded-xl border border-[#d8cec5] bg-white px-4 py-2.5 text-sm text-[#302a26] shadow-xs outline-none transition placeholder:text-[#9a918a] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/15";


export function Field({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-semibold text-[#302a26]">
        {label}
      </label>
      <p className="text-xs text-[#746b65]">{description}</p>
      <div className="pt-1">{children}</div>
    </div>
  );
}

export function CharacterCount({ value, max }: { value: string; max: number }) {
  const remaining = max - value.length;
  const isNearLimit = remaining <= max * 0.1;

  return (
    <p
      className={`mt-1 text-right text-[11px] font-medium tracking-tight ${
        isNearLimit ? "text-amber-600" : "text-[#8a817a]"
      }`}
    >
      {value.length}/{max}
    </p>
  );
}

export function RateIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 6v12m5-9H9.5a2.5 2.5 0 100 5h5a2.5 2.5 0 110 5H7"
      />
    </svg>
  );
}

export function BookIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M5 4.5h11a3 3 0 013 3V20H8a3 3 0 01-3-3V4.5z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M8 20a3 3 0 013-3h8"
      />
    </svg>
  );
}


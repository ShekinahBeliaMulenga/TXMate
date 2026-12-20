const ic = { "aria-hidden": true, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The send icon used by every chat composer. */
export const PaperJetIcon = () => <svg {...ic} className="-mr-0.5 h-5 w-5"><path d="M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.843 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904l-18-8.5Z" /><path d="M6 12h15" /></svg>;

export const MoreIcon = () => <svg {...ic} className="h-5 w-5"><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>;
export const PlusIcon = () => <svg {...ic} className="h-5 w-5"><path d="M12 5v14M5 12h14" /></svg>;

export const CalendarIcon = () => <svg {...ic} className="h-3.5 w-3.5 shrink-0"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>;

export const PinIcon = () => <svg {...ic} className="h-4 w-4"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>;

/** A group of people, used as the group chat's picture. */
export const GroupIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg {...ic} strokeWidth={1.8} className={className}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.6" /><path d="M16.5 14.2c2.6.2 4.5 2.4 4.5 5.3" /></svg>
);

/** One tick when sent, two when seen. */
export const Ticks = ({ seen }: { seen: boolean }) =>
  seen ? (
    <svg aria-hidden="true" viewBox="0 0 16 12" fill="none" className="h-3 w-4"><path d="M1 6.5 4.2 9.5 10 2.5M6 6.5 9.2 9.5 15 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" className="h-3 w-3"><path d="m2 6.5 2.5 2.5L10 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );

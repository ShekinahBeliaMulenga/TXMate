"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AvatarStatusDot } from "@/components/ui/status-dot";
import { VerificationBadge } from "@/components/ui/verification-badge";
import SheksMark from "@/components/student/help/sheks-mark";

/* ---------- hooks ---------- */

export function useInView() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

export function useTyper(text: string, speed = 45, hold = 2600) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(text.length); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    let t: ReturnType<typeof setTimeout>;
    const tick = (i: number) => {
      setN(i);
      t = setTimeout(() => tick(i < text.length ? i + 1 : 0), i < text.length ? speed : hold);
    };
    t = setTimeout(() => tick(0), 400);
    return () => clearTimeout(t);
  }, [text, speed, hold]);
  return text.slice(0, n);
}

/* ---------- small building blocks ---------- */

export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView();
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`rv ${seen ? "in" : ""} ${className}`}>
      {children}
    </div>
  );
}

export function Count({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
  const [ref, seen] = useInView();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min((now - start) / 1600, 1);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, to]);
  return (
    <span ref={ref}>
      {prefix}
      {v.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

export const KEYWORDS = /^(def|while|return|print|SELECT|FROM|WHERE|AVG|if|else)$/;
export function Code({ code }: { code: string }) {
  const parts = code.split(/(\b(?:def|while|return|print|SELECT|FROM|WHERE|AVG|if|else)\b|#.*$|\d+)/gm);
  return (
    <>
      {parts.map((p, i) =>
        KEYWORDS.test(p) ? <span key={i} className="text-[#f5b324]">{p}</span>
        : p.startsWith("#") ? <span key={i} className="text-[#8a7f7a]">{p}</span>
        : /^\d+$/.test(p) ? <span key={i} className="text-[#ff8f9c]">{p}</span>
        : <span key={i}>{p}</span>
      )}
    </>
  );
}

export function CodeWindow({ code, output, className = "" }: { code: string; output?: string; className?: string }) {
  const typed = useTyper(code);
  return (
    <div className={`overflow-hidden rounded-xl bg-[#282321] font-mono text-[11px] leading-5 text-[#e9e2dc] shadow-xl ring-1 ring-black/10 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
        <i className="h-2 w-2 rounded-full bg-[#ff5f57]" /><i className="h-2 w-2 rounded-full bg-[#febc2e]" /><i className="h-2 w-2 rounded-full bg-[#28c840]" />
        <span className="ml-2 text-[10px] text-[#8a7f7a]">session.py</span>
      </div>
      <pre className="min-h-[7.5rem] overflow-x-auto px-3 py-2.5">
        <Code code={typed} />
        <span className="caret" />
      </pre>
      {/* The output row is always there, so the answer appearing never moves the page. A longer answer grows this row only. */}
      <div className="min-h-9 border-t border-white/10 px-3 py-2 text-emerald-400" aria-live="polite">
        {output && typed.length === code.length && <span className="block break-words">▶ {output}</span>}
      </div>
    </div>
  );
}

export const pdf = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
export const cdf = (z: number) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = pdf(z) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
};
export const NX = (z: number) => 120 + z * 28;
export const NY = (z: number) => 100 - pdf(z) * 220;
export const ZS = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1);

export function NormalCurve() {
  const [ref, seen] = useInView();
  const [z, setZ] = useState(1);
  useEffect(() => {
    if (!seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      setZ(2.7 * Math.sin((now - t0) / 1500));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen]);
  const pt = (p: number) => `${NX(p).toFixed(1)} ${NY(p).toFixed(1)}`;
  const curve = ZS.map((p, i) => `${i ? "L" : "M"}${pt(p)}`).join(" ");
  const area = `M${NX(-4)} 100 ${ZS.filter((p) => p <= z).map((p) => `L${pt(p)}`).join(" ")} L${pt(z)} L${NX(z).toFixed(1)} 100Z`;
  return (
    <div ref={ref}>
      <svg viewBox="0 0 240 122" className="h-40 w-full" fill="none">
        <path d={area} fill="#7d1f2a" opacity=".22" />
        <path d={curve} stroke="#7d1f2a" strokeWidth="2" strokeLinecap="round" />
        <line x1="4" x2="236" y1="100" y2="100" stroke="#d8cec5" />
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <g key={k}>
            <line x1={NX(k)} x2={NX(k)} y1="100" y2="103" stroke="#b9aea6" />
            <text x={NX(k)} y="113" textAnchor="middle" fontSize="8" fill="#8a7f7a">{k}</text>
          </g>
        ))}
        <line x1={NX(z)} x2={NX(z)} y1={NY(z)} y2="100" stroke="#7d1f2a" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx={NX(z)} cy={NY(z)} r="4.5" fill="#7d1f2a" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#4b423e] sm:text-xs">
        <span className="inline-block min-w-[9ch]">z = {z.toFixed(2)}</span>
        <span className="inline-block min-w-[17ch]">P(Z ≤ z) = <b className="text-[#7d1f2a]">{cdf(z).toFixed(3)}</b></span>
        <span className="text-[#8a7f7a]">μ = 0 · σ = 1</span>
      </div>
    </div>
  );
}

export const CY = [30, 75, 120] as const;
export const FWD = (y: number) => `M36 ${y} L112 75 L188 75 L262 75 L338 75`;
export const BACK = (y: number) => `M338 75 L262 75 L188 75 L112 75 L36 ${y}`;
export function Packet({ path, begin, color }: { path: string; begin: number; color: string }) {
  return (
    <rect x="-4" y="-2.5" width="8" height="5" rx="1.5" fill={color} opacity="0">
      <animateMotion dur="3.6s" begin={`${begin}s`} repeatCount="indefinite" path={path} />
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.92;1" dur="3.6s" begin={`${begin}s`} repeatCount="indefinite" />
    </rect>
  );
}
export function Led({ x, y, d = 0 }: { x: number; y: number; d?: number }) {
  return <circle cx={x} cy={y} r="1.3" fill="#28c840" className="led" style={{ animationDelay: `${d}s` }} />;
}
export function Network({ className = "" }: { className?: string }) {
  const st = { fill: "#fff", stroke: "#7d1f2a", strokeWidth: 1.4 } as const;
  const links = [...CY.map((y) => `M36 ${y} L112 75`), "M112 75 L188 75", "M188 75 L262 75", "M262 75 L338 75"];
  return (
    <div>
      <svg viewBox="0 0 360 150" className={className} fill="none">
        {links.map((d) => <path key={d} d={d} stroke="#d8cec5" strokeWidth="1.6" strokeDasharray="3 3" className="dash" />)}
        {CY.map((y, i) => (
          <g key={y}>
            <rect x="26" y={y - 7} width="20" height="13" rx="2" {...st} />
            <rect x="22" y={y + 7} width="28" height="2.5" rx="1" fill="#7d1f2a" />
            <Led x={36} y={y - 1} d={i * 0.4} />
          </g>
        ))}
        <rect x="96" y="68" width="32" height="14" rx="3" {...st} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={101 + i * 6.5} y="74" width="4" height="4" rx=".6" fill="#f3ece7" stroke="#7d1f2a" strokeWidth=".6" />)}
        {[0, 1, 2, 3].map((i) => <Led key={i} x={103 + i * 6.5} y={71} d={i * 0.3} />)}
        <rect x="174" y="69" width="28" height="12" rx="3" {...st} />
        <path d="M180 69 L177 59 M196 69 L199 59" stroke="#7d1f2a" strokeWidth="1.4" strokeLinecap="round" />
        <Led x={181} y={75} /><Led x={186} y={75} d={0.5} />
        <path d="M248 83h28a9 9 0 0 0 1-18 11 11 0 0 0-21-3 9.5 9.5 0 0 0-8 21z" fill="#f3ece7" stroke="#7d1f2a" strokeWidth="1.4" />
        {[60, 70, 80].map((y) => (
          <g key={y}>
            <rect x="326" y={y - 3} width="24" height="8" rx="1.8" {...st} />
            <Led x={331} y={y + 1} d={y / 100} />
          </g>
        ))}
        {CY.map((y, i) => (
          <g key={y}>
            <Packet path={FWD(y)} begin={i * 1.2} color="#5b6b7c" />
            <Packet path={BACK(y)} begin={i * 1.2 + 1.8} color="#7d1f2a" />
          </g>
        ))}
        <g fontSize="8" fill="#8a7f7a" textAnchor="middle">
          <text x="36" y="144">Clients</text><text x="112" y="100">Switch</text><text x="188" y="100">Router</text>
          <text x="262" y="100">Internet</text><text x="338" y="100">Server</text>
        </g>
      </svg>
      <div className="mt-1 flex justify-center gap-5 text-[11px] text-[#6d6260]">
        <span className="flex items-center gap-1.5"><i className="h-2 w-3 rounded-sm bg-[#5b6b7c]" />Request</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-3 rounded-sm bg-[#7d1f2a]" />Response</span>
      </div>
    </div>
  );
}

export function Ledger() {
  const rows: [string, string, string][] = [["Cash", "4,500", ""], ["Service revenue", "", "4,500"], ["Equipment", "1,200", ""], ["Accounts payable", "", "1,200"]];
  return (
    <div className="text-xs">
      <div className="grid grid-cols-[1fr_4.5rem_4.5rem] border-b border-[#efe8e1] pb-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#8a7f7a]">
        <span>Account</span><span className="text-right">Debit</span><span className="text-right">Credit</span>
      </div>
      {rows.map(([a, d, c], i) => (
        <div key={a} className="row grid grid-cols-[1fr_4.5rem_4.5rem] border-b border-[#f3ece7] py-1.5 tabular-nums" style={{ transitionDelay: `${i * 140}ms` }}>
          <span>{a}</span><span className="text-right">{d}</span><span className="text-right">{c}</span>
        </div>
      ))}
      <div className="grid grid-cols-[1fr_4.5rem_4.5rem] pt-2 font-bold tabular-nums">
        <span className="flex items-center gap-1.5">Totals <em className="not-italic rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">Balanced ✓</em></span>
        <span className="text-right"><Count to={5700} /></span><span className="text-right"><Count to={5700} /></span>
      </div>
    </div>
  );
}

export function Tilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-4px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <div ref={ref} onMouseMove={move} onMouseLeave={leave} className="tilt rounded-xl">
      {children}
    </div>
  );
}

export function Tick() {
  return (
    <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="tickp" />
    </svg>
  );
}


/* ---------- problem: a class group chat where a question gets buried ---------- */

export type ChatMessage = { id: string; who: string; text: string; time: string; mine?: boolean; tone?: string };

export const QUESTION = "Hey, do you know someone who can help me understand the F-distribution?";
export const EARLIER: ChatMessage = { id: "n0", who: "Natasha", text: "Is the 14:00 lecture still on?", time: "10:02", tone: "text-[#d6b3ff]" };
export const ASKED: ChatMessage = { id: "q", who: "You", text: QUESTION, time: "10:14", mine: true };
export const REPLIES: ChatMessage[] = [
  { id: "a", who: "Chanda", text: "Anyone with Week Four notes?", time: "10:14", tone: "text-[#7dd3c0]" },
  { id: "b", who: "Mwila", text: "Selling a Casio fx-991 calculator, K150. Message me.", time: "10:15", tone: "text-[#ff9aa8]" },
  { id: "c", who: "Tadala", text: "Is Assignment 2 still due on Friday?", time: "10:15", tone: "text-[#9ec5ff]" },
  { id: "d", who: "Brian", text: "Who has the slides from today's lecture?", time: "10:16", tone: "text-[#e9a9a0]" },
  { id: "e", who: "Chanda", text: "Please, does anyone have the Week Four notes?", time: "10:16", tone: "text-[#7dd3c0]" },
];

/** A class group chat that plays as a scene on a loop: a question is typed and sent, then buried under unrelated messages. */
export function GroupChat() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([EARLIER]);
  const [draft, setDraft] = useState("");
  const [typingName, setTypingName] = useState<string | null>(null);
  const [fading, setFading] = useState(false);

  // The scene only plays while it is on screen.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMessages([EARLIER, ASKED, ...REPLIES]); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    if (!visible) return;
    let cancelled = false;
    const pause = (ms: number) => new Promise<boolean>((resolve) => setTimeout(() => resolve(!cancelled), ms));
    (async () => {
      while (!cancelled) {
        setMessages([EARLIER]);
        setDraft("");
        setTypingName(null);
        setFading(false);
        if (!(await pause(1000))) return;
        for (let i = 1; i <= QUESTION.length; i++) {
          setDraft(QUESTION.slice(0, i));
          if (!(await pause(42))) return;
        }
        if (!(await pause(500))) return;
        setDraft("");
        setMessages((current) => [...current, ASKED]);
        if (!(await pause(1000))) return;
        for (const reply of REPLIES) {
          setTypingName(reply.who);
          if (!(await pause(800))) return;
          setTypingName(null);
          setMessages((current) => [...current, reply]);
          if (!(await pause(700))) return;
        }
        if (!(await pause(3600))) return;
        setFading(true);
        if (!(await pause(600))) return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-sm">
      <div aria-hidden="true" className="blob absolute -inset-6 rounded-[3rem] bg-[#7d1f2a]/10 blur-3xl" />
      <div
        role="img"
        aria-label="A busy class group chat. A student types a question about the F-distribution and sends it. Messages about lecture notes, a calculator for sale and assignments follow until the question is out of view."
        className="relative overflow-hidden rounded-3xl bg-[#2a2321] shadow-[0_30px_60px_-34px_rgba(40,20,20,0.6)] ring-1 ring-black/10"
      >
        <div aria-hidden="true" className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">MA</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">MA320 class group</span>
            <span className={`block h-4 truncate text-[11px] ${typingName ? "text-[#7dd3c0]" : "text-[#cdbfb7]"}`}>{typingName ? `${typingName} is typing…` : "Probability, Statistics and Discrete Structures"}</span>
          </span>
        </div>
        <div
          aria-hidden="true"
          className={`flex h-[21rem] flex-col justify-end gap-2 overflow-hidden px-3 pb-3 pt-12 transition-opacity duration-500 [mask-image:linear-gradient(to_bottom,transparent,black_30%)] ${fading ? "opacity-0" : "opacity-100"}`}
        >
          {messages.map((m) => (
            <div key={m.id} className={`msg flex ${m.mine ? "justify-end" : "justify-start"}`}>
              <p className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-[1.15rem] ${m.mine ? "rounded-br-md bg-[#7d1f2a] text-white" : "rounded-bl-md bg-white/10 text-[#f3ece7]"}`}>
                {!m.mine && <span className={`mb-0.5 block text-[11px] font-semibold ${m.tone}`}>{m.who}</span>}
                {m.text}
                <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] opacity-60">
                  {m.time}
                  {m.mine && (
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m2 13 4 4L14 8M10 15l2 2L21 8" /></svg>
                  )}
                </span>
              </p>
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="flex items-center gap-2 border-t border-white/10 px-3 py-2.5">
          <span className="flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-3xl bg-white/10 px-4 text-[12.5px] leading-4 text-white">
            {draft ? <span className="line-clamp-2 break-words">{draft}<span className="caret !h-3.5" /></span> : <span className="text-[#9a8f89]">Message</span>}
          </span>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${draft ? "bg-[#7d1f2a] text-white" : "bg-white/10 text-[#9a8f89]"}`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></svg>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------- agitation: the gap between the course and you ---------- */

export function GapChart() {
  const weeks = Array.from({ length: 12 }, (_, i) => 36 + i * 28);
  const assumed = "M36 196 C90 188 130 150 190 112 S290 52 364 28";
  const follow = "M36 196 C70 192 90 178 120 174 S200 170 280 168 S340 166 364 166";
  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_24px_50px_-28px_rgba(125,31,42,0.4)] ring-1 ring-[#e4dbd3] sm:p-6">
      <svg viewBox="0 0 400 252" className="w-full" role="img" aria-label="A chart over twelve weeks. What the course assumes you know keeps rising. What you follow stops rising after week three, so the gap between the two keeps widening up to the test in week nine.">
        <defs>
          <linearGradient id="gapfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#7d1f2a" stopOpacity=".28" />
            <stop offset="1" stopColor="#7d1f2a" stopOpacity=".03" />
          </linearGradient>
        </defs>
        {[96, 128, 160, 192].map((y) => <line key={y} x1="36" x2="364" y1={y} y2={y} stroke="#efe8e1" />)}
        <line x1="36" x2="364" y1="212" y2="212" stroke="#d8cec5" />
        {weeks.map((x, i) => (
          <g key={x}>
            <line x1={x} x2={x} y1="212" y2="216" stroke="#cbbfb7" />
            {(i === 0 || i === 2 || i === 5 || i === 8 || i === 11) && <text x={x} y="232" fontSize="11" fill="#8a7f7a" textAnchor="middle">Week {i + 1}</text>}
          </g>
        ))}
        {/* Key, kept in the empty top-left corner so it never meets the lines or the test marker. */}
        <g fontSize="11">
          <line x1="36" x2="54" y1="26" y2="26" stroke="#7d1f2a" strokeWidth="2.6" strokeLinecap="round" />
          <text x="62" y="30" fill="#7d1f2a">What the course assumes you know</text>
          <line x1="36" x2="54" y1="46" y2="46" stroke="#5b6b7c" strokeWidth="2.6" strokeLinecap="round" />
          <text x="62" y="50" fill="#44505c">What you follow</text>
        </g>
        {/* The widening gap. */}
        <path className="garea" d={`${assumed} L364 166 C280 168 200 170 120 174 S70 192 36 196 Z`} fill="url(#gapfill)" />
        {/* Week 3: the missed topic. */}
        <line x1="92" x2="92" y1="60" y2="212" stroke="#b9aea6" strokeDasharray="2 3" />
        {/* Test in week 9. */}
        <line x1="260" x2="260" y1="60" y2="212" stroke="#7d1f2a" strokeWidth="1.4" />
        <rect x="236" y="182" width="48" height="18" rx="9" fill="#7d1f2a" />
        <text x="260" y="194.500" fontSize="11" fontWeight="600" fill="#fff" textAnchor="middle">Test</text>
        <path className="gdraw" pathLength={1} d={assumed} fill="none" stroke="#7d1f2a" strokeWidth="2.6" strokeLinecap="round" />
        <path className="gdraw gslow" pathLength={1} d={follow} fill="none" stroke="#5b6b7c" strokeWidth="2.6" strokeLinecap="round" />
        <g className="gpin">
          <circle cx="92" cy="176" r="9" fill="#5b6b7c" opacity=".25" className="ring" />
          <circle cx="92" cy="176" r="4.5" fill="#fff" stroke="#44505c" strokeWidth="2" />
          <text x="100" y="199" fontSize="11" fontWeight="600" fill="#44505c">A topic is missed</text>
        </g>
        <g className="gpin">
          {/* Ends exactly on the two lines at week 11: the course line at y 42 and the second line at y 167. */}
          <line x1="324" x2="324" y1="42" y2="167" stroke="#7d1f2a" strokeWidth="1.2" />
          <path d="M319 48 324 42 329 48M319 161 324 167 329 161" fill="none" stroke="#7d1f2a" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="318" y="118" fontSize="11" fontWeight="600" fill="#7d1f2a" textAnchor="end">The gap</text>
        </g>
      </svg>
    </div>
  );
}

/* ---------- solution: the Academic Mate card, as it appears in the app ---------- */

export type MateData = {
  initials: string;
  name: string;
  tone: "active" | "graduate";
  rating: string;
  count: number;
  department: string;
  rate: string;
  title: string;
  exp: string;
  preview: string;
  topics: string[];
  more: number;
};

/** Sample students for the home page. The course is a real CBU School of ICT course, CS250. */
export const COURSE = { code: "CS250", name: "Data Structures, Algorithms and Programming (C++)" } as const;
export const HOME_MATE: MateData = {
  initials: "SM", name: "Shekinah B Mulenga", tone: "graduate", rating: "4.8", count: 12,
  department: "Department of Computer Science", rate: "K 150", title: "Trees, graphs and sorting, step by step", exp: "2 yrs exp",
  preview: "Lists, stacks, queues, trees, graphs, sorting and algorithm analysis", topics: ["Trees", "Graphs", "Sorting"], more: 2,
};
export function MateCard({ mate, sent = false, pressed = false }: { mate: MateData; sent?: boolean; pressed?: boolean }) {
  const row = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const icon = "h-3 w-3 shrink-0 text-[#9a8f89]";
  return (
    <article className="mcard relative overflow-hidden rounded-xl border border-[#e4dbd3] bg-white p-3 shadow-[0_1px_2px_rgba(40,35,33,0.05),0_10px_24px_-14px_rgba(125,31,42,0.25)]">
      <span aria-hidden="true" className="spot" />
      <span aria-hidden="true" className="shine" />
      <div className="flex items-start gap-2.5">
        <span className="mc-ring relative mt-0.5 shrink-0 rounded-full p-[2px] shadow-sm" title={mate.tone === "graduate" ? "Graduate" : undefined}>
          <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f3ece7] text-sm font-semibold text-[#7d1f2a] ring-2 ring-white">{mate.initials}</span>
          <AvatarStatusDot tone={mate.tone} ring={false} compact />
        </span>

        <div className="min-w-0 flex-1">
          <div className="st flex items-start justify-between gap-2" style={row(0)}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="min-w-0 break-words font-display text-base font-normal leading-tight text-[#282321] sm:text-[17px]">{mate.name}</h3>
                <span className="inline-flex items-center gap-x-2 whitespace-nowrap">
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#514844]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-amber-400 text-amber-500" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8L12 3.2Z" /></svg>
                    {mate.rating}<span className="font-normal text-[#8a7f7a]">({mate.count})</span>
                  </span>
                  <VerificationBadge status="VERIFIED" size="sm" studentStatus={mate.tone === "graduate" ? "GRADUATED" : "ACTIVE"} />
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6d6260]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V5l8-2v18M12 9h8v12M3 21h18" /></svg>
                <span>{mate.department}</span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="whitespace-nowrap text-sm font-bold tabular-nums tracking-tight text-[#7d1f2a]">{mate.rate}</p>
              <p className="mt-0.5 whitespace-nowrap text-[10px] text-[#8a7f7a]">per session</p>
            </div>
          </div>

          <p className="st mt-1.5 text-xs leading-4 text-[#282321]" style={row(1)}>
            <span className="rounded bg-[#f3ece7] px-1.5 py-0.5 font-semibold text-[#7d1f2a]">{COURSE.code}</span>
            <span className="text-[#6d6260]"> · {COURSE.name}</span>
          </p>
          <p className="st mt-0.5 text-pretty text-xs font-medium leading-4 text-[#4b423e]" style={row(1)}>{mate.title}</p>

          <div className="st mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-4 text-[#6d6260]" style={row(2)}>
            <span className="inline-flex items-center gap-1">
              <svg aria-hidden="true" viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              1 hour session
            </span>
            <span className="inline-flex items-center gap-1">
              <svg aria-hidden="true" viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="9" r="5" /><path d="m8.5 13.5-1.5 7 5-3 5 3-1.5-7" /></svg>
              {mate.exp}
            </span>
          </div>

          <p className="st mt-1 line-clamp-1 text-xs leading-4 text-[#5c534f]" style={row(3)}>{mate.preview}</p>

          <ul className="st mt-1.5 flex flex-wrap gap-1" aria-label="Topics covered" style={row(3)}>
            {mate.topics.map((t) => (
              <li key={t} className="rounded-full border border-[#eadfd9] bg-[#fbf8f6] px-2 py-0.5 text-[10px] font-medium text-[#6d6260]">{t}</li>
            ))}
            <li className="px-1 py-0.5 text-[10px] font-medium text-[#8a7f7a]">+{mate.more} more</li>
          </ul>

          <div className="st mt-2 flex items-center justify-between gap-x-3 border-t border-[#f1ebe5] pt-2" style={row(4)}>
            <span className="inline-flex min-h-7 items-center text-xs font-semibold text-[#7d1f2a]">Quick details</span>
            <span className={`reqbtn inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-[#7d1f2a]/25 transition-all duration-300 ${sent ? "bg-emerald-700" : "bg-gradient-to-r from-[#7d1f2a] to-[#a52a3a]"} ${pressed ? "scale-95" : ""}`}>{sent ? <><Tick /> Request sent</> : "Request"}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * The Academic Mate card on a loop: it is requested, the button turns to "Request sent", and a confirmed session appears
 * beside it. It waits until it is on screen, and stays still for anyone who prefers reduced motion.
 */
export function LiveMateCard({ mate }: { mate: MateData }) {
  const [ref, seen] = useInView();
  const [phase, setPhase] = useState(0); // 0 waiting, 1 pressed, 2 sent, 3 session confirmed
  useEffect(() => {
    if (!seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wait = [2600, 350, 1500, 3000];
    let t: ReturnType<typeof setTimeout>;
    const next = (p: number) => {
      setPhase(p);
      t = setTimeout(() => next((p + 1) % 4), wait[p]);
    };
    t = setTimeout(() => next(1), wait[0]);
    return () => clearTimeout(t);
  }, [seen]);
  const chip = "absolute z-10 flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#282321] shadow-[0_14px_30px_-14px_rgba(125,31,42,0.5)] ring-1 ring-[#e4d0bb]";
  return (
    <div ref={ref} className="relative">
      <span aria-hidden="true" className="absolute inset-x-3 -bottom-3 top-3 -rotate-[3deg] rounded-2xl bg-white/70 ring-1 ring-[#e4d0bb]" />
      <span aria-hidden="true" className="absolute inset-x-5 -bottom-6 top-6 rotate-[2.5deg] rounded-2xl bg-white/40 ring-1 ring-[#e4d0bb]/80" />
      <span className={`${chip} bob -right-3 -top-4`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 text-emerald-700" {...stroke}><path d="M12 3 5 6v5.500c0 4.200 2.900 7.600 7 9.500 4.100-1.900 7-5.300 7-9.500V6zM9 12l2.200 2.200L15.500 10" /></svg>
        Verified student
      </span>
      <div className="flipin"><div className="sway"><Tilt><MateCard mate={mate} sent={phase >= 2} pressed={phase === 1} /></Tilt></div></div>
      <span aria-hidden={phase < 3} className={`${chip} -bottom-5 -left-3 transition-all duration-500 ${phase >= 3 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#7d1f2a]" {...stroke}><rect x="3.500" y="5" width="17" height="15" rx="2" /><path d="M3.500 10h17M8 3v4M16 3v4" /></svg>
        Session set for Saturday, 10:00
      </span>
    </div>
  );
}

/* ---------- progression: Sheks walks a student from question to attendance report ---------- */

export const STAGES = [
  { label: "Find", sheks: "Choose your course and I will show you the students who have already taken it." },
  { label: "Request", sheks: "Say what you are stuck on. Your Academic Mate sees it before replying." },
  { label: "Session", sheks: "Agree on a time and a place in the chat, and the session is set." },
  { label: "Report", sheks: "Afterwards your attendance report is ready to download." },
] as const;


export const ROW_ICON = "h-4 w-4 shrink-0 text-[#7d1f2a]";
export const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** What the step is called, what the student does in it, and the one outcome shown at the bottom. */
export const SHEKS_MATES = [
  { initials: "SM", name: "Shekinah B Mulenga", reviews: "4.8 from 12 reviews", price: "K 150 per session", headline: "Trees, graphs and sorting, step by step" },
  { initials: "YJ", name: "Yara J.", reviews: "4.7 from 9 reviews", price: "K 120 per session", headline: "Recursion, pointers and linked lists" },
] as const;
export const SHEKS_TOTAL = 3;

/**
 * Every step is the same kind of screen: a title and the course on top, the content, and one result at the bottom.
 * The four screens are the same size and shape, so the eye stays on what changes from step to step.
 */
export function StepScreen({ title, footer, children }: { title: string; footer: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white text-[#282321] shadow-lg ring-1 ring-[#eee5de]">
      <div className="flex items-center justify-between gap-3 border-b border-[#f0e9e3] px-4 py-3">
        <p className="text-sm font-bold text-[#282321]">{title}</p>
        <span className="rounded-md bg-[#f9ecee] px-2 py-0.5 text-[11px] font-bold text-[#7d1f2a]">{COURSE.code}</span>
      </div>
      <div className="flex-1 px-4 py-3 text-[13px] leading-5 text-[#3f3734]">{children}</div>
      <div className="border-t border-[#f0e9e3] bg-[#fbf8f5] px-4 py-3">{footer}</div>
    </div>
  );
}

export const FOOTER_PILL = "inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full bg-[#7d1f2a] px-3.5 text-xs font-bold text-white";

export function StageBody({ stage }: { stage: number }) {
  const st = (i: number) => ({ "--i": i }) as React.CSSProperties;
  if (stage === 0) {
    return (
      <StepScreen title="Find an Academic Mate" footer={<span className={FOOTER_PILL}>See all {SHEKS_TOTAL} in Find a Mate</span>}>
        <p className="jst" style={st(0)}>{SHEKS_TOTAL} Academic Mates offer <span className="font-semibold text-[#282321]">{COURSE.name}</span>, best rated first.</p>
        <ul className="mt-1 divide-y divide-[#f0e9e3]">
          {SHEKS_MATES.map((m, i) => (
            <li key={m.name} className="jst flex items-center gap-2.5 py-2" style={st(i + 1)}>
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3ece7] text-xs font-semibold text-[#7d1f2a]">{m.initials}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-[#282321]">{m.name}</span>
                <span className="block truncate text-xs text-[#6d6260]">{m.reviews} · {m.price}</span>
                <span className="block truncate text-xs text-[#8a7d74]">{m.headline}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-[#7d1f2a]">View</span>
            </li>
          ))}
        </ul>
        <p className="jst text-[11px] text-[#8a7d74]" style={st(3)}>Showing {SHEKS_MATES.length} of {SHEKS_TOTAL}.</p>
      </StepScreen>
    );
  }
  if (stage === 1) {
    return (
      <StepScreen title="Request to Yara J." footer={<span className={FOOTER_PILL}><Tick /> Request sent</span>}>
        <p className="jst rounded-xl bg-[#f6f1ed] px-3 py-2.5 text-sm leading-5 text-[#282321]" style={st(0)}>I keep losing track of tree traversal, and the test covers it.</p>
        <ul className="jst mt-3 flex flex-wrap gap-1.5" style={st(1)} aria-label="Topics">
          {["Trees", "Graphs"].map((t) => <li key={t} className="rounded-full border border-[#e4dbd3] px-2.5 py-0.5 text-[11px] text-[#6d6260]">{t}</li>)}
        </ul>
      </StepScreen>
    );
  }
  if (stage === 2) {
    const rows = [
      [<svg key="c" aria-hidden="true" viewBox="0 0 24 24" className={ROW_ICON} {...stroke}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>, "Saturday, 10:00"],
      [<svg key="p" aria-hidden="true" viewBox="0 0 24 24" className={ROW_ICON} {...stroke}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.800 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>, "MPF"],
      [<svg key="t" aria-hidden="true" viewBox="0 0 24 24" className={ROW_ICON} {...stroke}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>, "1 hour session"],
    ] as const;
    return (
      <StepScreen title="Session with Yara J." footer={<span className={FOOTER_PILL}><Tick /> Session confirmed</span>}>
        <ul className="space-y-3 pt-1">
          {rows.map(([ico, text], i) => (
            <li key={text} className="jst flex items-center gap-3 text-sm text-[#282321]" style={st(i)}>{ico}{text}</li>
          ))}
        </ul>
      </StepScreen>
    );
  }
  return (
    <StepScreen
      title="Attendance report"
      footer={
        <span className={FOOTER_PILL}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" {...stroke}><path d="M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 20h14" /></svg>
          Download PDF
        </span>
      }
    >
      <div className="jst flex items-center gap-3" style={st(0)}>
        <span aria-hidden="true" className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-[#f9ecee] text-[#7d1f2a]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}><path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" /></svg>
        </span>
        <div>
          <p className="text-sm font-semibold text-[#282321]">{COURSE.code} · 1 hour session</p>
          <p className="text-xs text-[#6d6260]">With Yara J.</p>
        </div>
      </div>
      <p className="jst mt-3 flex w-fit items-center gap-1.5 text-xs font-semibold text-[#7d1f2a]" style={st(1)}><Tick /> Attendance recorded</p>
    </StepScreen>
  );
}

export function Journey() {
  const [ref, seen] = useInView();
  const [stage, setStage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    if (!seen || paused || still) return;
    const t = setInterval(() => setStage((s) => (s + 1) % STAGES.length), 3800);
    return () => clearInterval(t);
  }, [seen, paused, still]);

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="grid items-start gap-10 lg:grid-cols-[0.85fr_1.15fr]"
    >
      {/* Sheks */}
      <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
        <div className="relative">
          <span aria-hidden="true" className="halo !border-[#7d1f2a]/30" />
          <span className="bob relative flex h-24 w-24 items-center justify-center rounded-full bg-white p-3.5 shadow-[0_0_0_3px_#e4d0bb,0_18px_40px_-18px_rgba(125,31,42,0.35)]">
            <SheksMark />
          </span>
        </div>
        <p className="mt-4 font-display text-2xl text-[#282321]">Sheks</p>
        <p className="text-xs text-[#6d6260]">Your help assistant in TXMate</p>
        <div key={stage} className="jst relative mt-5 max-w-sm rounded-2xl rounded-tl-md bg-white px-4 py-3 text-left text-sm leading-6 text-[#282321] shadow-lg" style={{ "--i": 0 } as React.CSSProperties} aria-live="polite">
          {STAGES[stage].sheks}
        </div>
      </div>

      {/* Progress and the screen for the current stage */}
      <div>
        <div className="relative">
          <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[19px] h-0.5 rounded-full bg-[#e4dbd3]">
            <div className="h-full rounded-full bg-[#7d1f2a] transition-[width] duration-700 ease-out" style={{ width: `${(stage / (STAGES.length - 1)) * 100}%` }} />
          </div>
          <ol className="relative grid grid-cols-4">
            {STAGES.map((s, i) => {
              const active = i === stage;
              const done = i < stage;
              return (
                <li key={s.label} className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setStage(i)}
                    aria-current={active ? "step" : undefined}
                    className="group flex flex-col items-center gap-2 focus:outline-none"
                  >
                    <span className={`relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition duration-500 group-focus-visible:ring-2 group-focus-visible:ring-[#7d1f2a]/50 ${active ? "scale-110 bg-[#7d1f2a] text-white shadow-[0_0_0_6px_rgba(125,31,42,0.12)]" : done ? "bg-white text-[#7d1f2a] ring-1 ring-[#7d1f2a]/40" : "bg-white text-[#8a7d74] ring-1 ring-[#e4dbd3]"}`}>
                      {done ? <Tick /> : i + 1}
                    </span>
                    <span className={`text-xs font-semibold transition ${active ? "text-[#7d1f2a]" : "text-[#6d6260]"}`}>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        {/* The first step is the tallest. It is laid out invisibly in the same cell, so the area keeps one height as the steps change and the page below never moves. */}
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)]">
          <div aria-hidden="true" inert className="invisible [grid-area:1/1]"><StageBody stage={0} /></div>
          <div key={stage} className="grid [grid-area:1/1]">
            <StageBody stage={stage} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- content ---------- */

export const FEATURES = [
  ["Verified students", "Every Academic Mate is verified, so you know who you are learning from."],
  ["Matched to your courses", "Results follow your programme, year and semester."],
  ["You control your privacy", "Choose who sees your profile, student ID and phone number."],
  ["Your campus, together", "Built around your university, school and programme."],
];

/** Outline icon paths on a 24 by 24 grid. Each footer link has its own, so no two rows look alike. */
export const ICON = {
  terms: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5M10 8.500h1.500",
  about: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.600v.01",
  courses: "M3 5.5A1.5 1.5 0 0 1 4.5 4H10a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4.5A1.5 1.5 0 0 1 3 15.5zM21 5.5A1.5 1.5 0 0 0 19.5 4H14a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h5.5a1.5 1.5 0 0 0 1.5-1.5z",
  sessions: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  verify: "M12 3 5 6v5.5c0 4.2 2.9 7.6 7 9.5 4.1-1.9 7-5.3 7-9.5V6zM9 12l2.2 2.2L15.5 10",
  login: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l4 4-4 4M14 12H3",
  signup: "M15 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 8v6M22 11h-6",
  mate: "M12 5 2.5 9.5 12 14l9.5-4.5zM6 11.5V16c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4.5M21.5 9.5V14",
  company: "M4 21V5l8-2v18M12 9h8v12M3 21h18M7.500 9h1M7.500 13h1M7.500 17h1",
  portfolio: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  study: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  code: "M8 8 4 12l4 4M16 8l4 4-4 4M13.5 5l-3 14",
  linkedin: "M4 9.5h3V20H4zM5.5 4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM10 9.5h2.8V11c.6-1 1.8-1.7 3.2-1.7 2.6 0 4 1.6 4 4.7v6h-3v-5.3c0-1.5-.6-2.3-1.8-2.3S13 12.7 13 14.200V20h-3z",
  whatsapp: "M3 21l1.5-4.8A8.5 8.5 0 1 1 8 19.5zM9 8.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-.8-.4-1.600-1.200-2-2l.8-.8-1-2z",
  cv: "M4 5h16v14H4zM8.5 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 16c.4-1.6 1.5-2.2 2.5-2.2s2.1.6 2.5 2.2M14 9.500h4M14 13h4",
  email: "M3 6h18v12H3zM3 7l9 6.500L21 7",
} as const;

export type FooterLink = { label: string; href: string; icon: keyof typeof ICON; external?: boolean };

export const TXDT_URL = "https://tx-digital-tech.netlify.app/";
export const CREATOR = "https://shekinahbmulenga-portfolio.netlify.app";
export const MAKER_LINKS: FooterLink[] = [
  { label: "Portfolio", href: CREATOR, icon: "portfolio", external: true },
  { label: "TXMate case study", href: `${CREATOR}/case-studies/txmate`, icon: "study", external: true },
  { label: "Source code on GitHub", href: "https://github.com/ShekinahBeliaMulenga/TXMate", icon: "code", external: true },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/shekinah-belia-mulenga-7873052a1", icon: "linkedin", external: true },
  { label: "WhatsApp", href: "https://wa.me/260777918434", icon: "whatsapp", external: true },
  { label: "Curriculum vitae", href: `${CREATOR}/assets/shekinah-belia-mulenga-cv.pdf`, icon: "cv", external: true },
  { label: "Email", href: "mailto:shekinahbeliamulenga@gmail.com", icon: "email" },
];

export const BENEFITS = [
  ["M12 6.5c-1.500-1.300-3.500-2-6-2v13c2.500 0 4.500.7 6 2 1.500-1.300 3.500-2 6-2v-13c-2.500 0-4.500.7-6 2zM12 6.500v13", "Share what you know and help other students"],
  ["M12 3l2.400 2.200 3.200-.3.900 3.100 2.700 1.800-1.200 3 1.200 3-2.700 1.800-.9 3.100-3.200-.3L12 21l-2.400-2.200-3.200.3-.9-3.100L2.800 14.200 4 11.200l-1.200-3L5.500 6.400l.9-3.100 3.200.3z M9 12l2 2 4-4", "Offer help in the courses you have completed"],
  ["M4 7a2 2 0 0 1 2-2h11v3M4 7v10a2 2 0 0 0 2 2h12a1 1 0 0 0 1-1v-3M4 7h13a2 2 0 0 1 2 2v1M19 11h-3a1.500 1.500 0 0 0 0 3h3z", "Earn money through academic support sessions"],
] as const;

export const OFFERED = [
  ["CS250", "Data Structures, Algorithms and Programming (C++)", "K 150"],
  ["CS235", "Database Systems", "K 120"],
  ["MA320", "Probability, Statistics and Discrete Structures", "K 120"],
] as const;

export const STYLES = `
  @media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
  .rv{opacity:0;transform:translateY(28px);transition:opacity .8s cubic-bezier(.2,.8,.2,1),transform .8s cubic-bezier(.2,.8,.2,1)}
  .rv.in{opacity:1;transform:none}
  .rv:not(.in) *{animation-play-state:paused}
  @keyframes drift{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,-24px)}}
  @keyframes draw{0%{stroke-dashoffset:1}55%,100%{stroke-dashoffset:0}}
  @keyframes fade{0%,20%{opacity:0}60%,100%{opacity:1}}
  @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}
  @keyframes ring{0%{transform:scale(1);opacity:.6}100%{transform:scale(2.6);opacity:0}}
  @keyframes dash{to{stroke-dashoffset:-12}}
  @keyframes blink{50%{opacity:0}}
  @keyframes led{0%,100%{opacity:.25}50%{opacity:1}}
  .led{animation:led 1.4s ease-in-out infinite}
  .blob{animation:drift 14s ease-in-out infinite}
  .draw{stroke-dasharray:1;animation:draw 5s ease-in-out infinite}
  .fade{animation:fade 5s ease-in-out infinite}
  .pulse,.ring{transform-box:fill-box;transform-origin:center;animation:pulse 2.4s ease-in-out infinite}
  .ring{animation:ring 2.4s ease-out infinite}
  .dash{animation:dash 1.2s linear infinite}
  .caret{display:inline-block;width:6px;height:12px;margin-left:1px;vertical-align:-2px;background:#f5b324;animation:blink 1s step-end infinite}
  .bar{transform-box:fill-box;transform-origin:bottom;transform:scaleY(0);transition:transform .9s cubic-bezier(.2,.8,.2,1)}
  .rv.in .bar{transform:scaleY(1)}
  .row{opacity:0;transform:translateX(-12px);transition:.6s ease}
  .rv.in .row{opacity:1;transform:none}
  @keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  @keyframes shine{0%,55%{transform:translateX(-120%) skewX(-18deg)}100%{transform:translateX(320%) skewX(-18deg)}}
  @keyframes halo{0%{transform:scale(1);opacity:.5}100%{transform:scale(1.7);opacity:0}}
  @keyframes tick{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
  @keyframes glow{0%,100%{box-shadow:0 0 0 0 rgba(125,31,42,.35)}50%{box-shadow:0 0 0 6px rgba(125,31,42,0)}}
  @keyframes bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-7px) rotate(2deg)}}
  @keyframes avail{0%{box-shadow:0 0 0 0 rgba(245,179,36,.55)}100%{box-shadow:0 0 0 7px rgba(245,179,36,0)}}
  .bob{animation:bob 4.2s ease-in-out infinite}
  .flipin{perspective:1200px}
  .flipin>.sway{transform-style:preserve-3d;animation:flipin .9s cubic-bezier(.2,.8,.2,1) both,sway 8s ease-in-out 1s infinite}
  .flipin:hover>.sway{animation-play-state:running,paused}
  @keyframes flipin{from{opacity:0;transform:rotateY(-38deg) translateY(18px)}to{opacity:1;transform:rotateY(0)}}
  @keyframes sway{0%,100%{transform:rotateY(0) rotateX(0)}25%{transform:rotateY(-8deg) rotateX(1.5deg)}75%{transform:rotateY(8deg) rotateX(-1.5deg)}}
  .mcard .st,.jst{opacity:0;animation:rise .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i) * 110ms + 200ms)}
  .mcard .st{animation-delay:calc(var(--i) * 90ms + 350ms)}
  .shine{position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(90deg,transparent,rgba(245,179,36,.16),transparent);animation:shine 6s ease-in-out infinite;pointer-events:none}
  .halo{position:absolute;inset:0;border-radius:9999px;border:2px solid #7d1f2a;animation:halo 2.4s ease-out infinite}
  .tickp{stroke-dasharray:1;animation:tick .7s ease .9s both}
  .reqbtn{animation:glow 2.6s ease-in-out infinite;transition:transform .2s}
  .mcard:hover .reqbtn{transform:translateX(2px)}
  .mc-ring{background:linear-gradient(120deg,#7d1f2a,#d9b8b0,#7d1f2a)}
  .tilt{transition:transform .25s ease-out;will-change:transform}
  .spot{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(245,179,36,.16),transparent 70%)}
  .tilt:hover .spot{opacity:1}
  .avail{display:inline-block;width:7px;height:7px;border-radius:9999px;background:#f5b324;animation:avail 1.8s ease-out infinite}
  .gdraw{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.8s cubic-bezier(.3,.7,.2,1) .3s}
  .gslow{transition-delay:.9s}
  .rv.in .gdraw{stroke-dashoffset:0}
  .garea,.gpin{opacity:0;transition:opacity 1s ease 1.8s}
  .rv.in .garea,.rv.in .gpin{opacity:1}
  .msg{animation:rise .45s cubic-bezier(.2,.8,.2,1) both}
  .tl{opacity:0;transform:translateX(-10px);transition:opacity .5s ease,transform .5s ease}
  .rv.in .tl{opacity:1;transform:none}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.rv{opacity:1;transform:none}.bar{transform:none}.row{opacity:1;transform:none}.draw{stroke-dashoffset:0}.tl,.mcard .st,.jst{opacity:1;transform:none}.tickp{stroke-dashoffset:0}.gdraw{stroke-dashoffset:0}.garea,.gpin{opacity:1}}
`;


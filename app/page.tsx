"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

/* ---------- hooks ---------- */

function useInView() {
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

function useTyper(text: string, speed = 45, hold = 2600) {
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

function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView();
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`rv ${seen ? "in" : ""} ${className}`}>
      {children}
    </div>
  );
}

function Count({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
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

const KEYWORDS = /^(def|while|return|print|SELECT|FROM|WHERE|AVG|if|else)$/;
function Code({ code }: { code: string }) {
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

function CodeWindow({ code, output, className = "" }: { code: string; output?: string; className?: string }) {
  const typed = useTyper(code);
  return (
    <div className={`overflow-hidden rounded-xl bg-[#282321] font-mono text-[11px] leading-5 text-[#e9e2dc] shadow-xl ring-1 ring-black/10 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
        <i className="h-2 w-2 rounded-full bg-[#ff5f57]" /><i className="h-2 w-2 rounded-full bg-[#febc2e]" /><i className="h-2 w-2 rounded-full bg-[#28c840]" />
        <span className="ml-2 text-[10px] text-[#8a7f7a]">session.py</span>
      </div>
      <pre className="min-h-[7.5rem] whitespace-pre-wrap px-3 py-2.5">
        <Code code={typed} />
        <span className="caret" />
        {output && typed.length === code.length && <span className="mt-1 block text-emerald-400">▶ {output}</span>}
      </pre>
    </div>
  );
}

const pdf = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
const cdf = (z: number) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = pdf(z) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
};
const NX = (z: number) => 120 + z * 28;
const NY = (z: number) => 100 - pdf(z) * 220;
const ZS = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1);

function NormalCurve() {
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
        <line x1={NX(z)} x2={NX(z)} y1={NY(z)} y2="100" stroke="#f5b324" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx={NX(z)} cy={NY(z)} r="4.5" fill="#f5b324" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-xs tabular-nums text-[#4b423e]">
        <span>z = {z.toFixed(2)}</span>
        <span>P(Z ≤ z) = <b className="text-[#7d1f2a]">{cdf(z).toFixed(3)}</b></span>
        <span className="text-[#8a7f7a]">μ = 0 · σ = 1</span>
      </div>
    </div>
  );
}

const CY = [30, 75, 120] as const;
const FWD = (y: number) => `M36 ${y} L112 75 L188 75 L262 75 L338 75`;
const BACK = (y: number) => `M338 75 L262 75 L188 75 L112 75 L36 ${y}`;
function Packet({ path, begin, color }: { path: string; begin: number; color: string }) {
  return (
    <rect x="-4" y="-2.5" width="8" height="5" rx="1.5" fill={color} opacity="0">
      <animateMotion dur="3.6s" begin={`${begin}s`} repeatCount="indefinite" path={path} />
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.92;1" dur="3.6s" begin={`${begin}s`} repeatCount="indefinite" />
    </rect>
  );
}
function Led({ x, y, d = 0 }: { x: number; y: number; d?: number }) {
  return <circle cx={x} cy={y} r="1.3" fill="#28c840" className="led" style={{ animationDelay: `${d}s` }} />;
}
function Network({ className = "" }: { className?: string }) {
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
            <Packet path={FWD(y)} begin={i * 1.2} color="#f5b324" />
            <Packet path={BACK(y)} begin={i * 1.2 + 1.8} color="#7d1f2a" />
          </g>
        ))}
        <g fontSize="8" fill="#8a7f7a" textAnchor="middle">
          <text x="36" y="144">Clients</text><text x="112" y="100">Switch</text><text x="188" y="100">Router</text>
          <text x="262" y="100">Internet</text><text x="338" y="100">Server</text>
        </g>
      </svg>
      <div className="mt-1 flex justify-center gap-5 text-[11px] text-[#6d6260]">
        <span className="flex items-center gap-1.5"><i className="h-2 w-3 rounded-sm bg-[#f5b324]" />Request</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-3 rounded-sm bg-[#7d1f2a]" />Response</span>
      </div>
    </div>
  );
}

function Ledger() {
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

function Tilt({ children }: { children: ReactNode }) {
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

function Tick() {
  return (
    <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="tickp" />
    </svg>
  );
}

function Unanswered() {
  const messages = [
    ["Can someone explain question 3 from the tutorial?", "Seen by 41"],
    ["Is the test on chapters 4 to 6, or on all of them?", "Seen by 87"],
    ["Did anyone here take this course last year?", "Seen by 112"],
  ] as const;
  return (
    <figure className="mx-auto w-full max-w-sm">
      <div className="rounded-3xl bg-white p-4 shadow-[0_18px_40px_-22px_rgba(125,31,42,0.35)] ring-1 ring-[#e4dbd3] sm:p-5">
        <div className="flex items-center justify-between border-b border-[#f1ebe5] pb-3 text-xs text-[#8a7f7a]">
          <span className="font-semibold text-[#514844]">Class group chat</span>
          <span>23:40</span>
        </div>
        <div className="space-y-3.5 py-4">
          {messages.map(([text, seen], i) => (
            <Reveal key={text} delay={250 + i * 450}>
              <div className="flex flex-col items-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-[#f3ece7] px-3.5 py-2.5 text-sm leading-5 text-[#282321]">{text}</p>
                <span className="mt-1 text-[11px] text-[#9a8f89]">{seen}</span>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="border-t border-[#f1ebe5] pt-3 text-center text-xs font-medium text-[#7d1f2a]">No replies</p>
      </div>
      <figcaption className="mt-2 text-center text-[11px] text-[#9a8f89]">Illustration</figcaption>
    </figure>
  );
}

function GapChart() {
  const assumed = "30,150 86,138 170,100 255,62 340,30";
  const follow = "30,150 86,138 170,132 255,128 340,124";
  return (
    <figure>
      <svg viewBox="0 0 360 214" className="w-full" role="img" aria-label="A line chart over twelve weeks. What the course assumes rises steadily. What you follow stops rising after week three, and the gap between them keeps growing until the test.">
        <polygon points="86,138 170,100 255,62 340,30 340,124 255,128 170,132 86,138" fill="#7d1f2a" opacity=".12" />
        <line x1="30" x2="340" y1="170" y2="170" stroke="#d8cec5" />
        <polyline points={assumed} fill="none" stroke="#7d1f2a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={follow} fill="none" stroke="#f5b324" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 4" />
        <line x1="86" x2="86" y1="22" y2="170" stroke="#b9aea6" strokeDasharray="2 3" />
        <circle cx="86" cy="138" r="4" fill="#fff" stroke="#7d1f2a" strokeWidth="1.8" />
        <text x="90" y="30" fontSize="9" fill="#6d6260">Week 3: a topic is missed</text>
        <line x1="312" x2="312" y1="22" y2="170" stroke="#7d1f2a" strokeWidth="1.4" />
        <text x="308" y="16" fontSize="9" fill="#7d1f2a" textAnchor="end">Test</text>
        <text x="30" y="186" fontSize="9" fill="#8a7f7a">Week 1</text>
        <text x="340" y="186" fontSize="9" fill="#8a7f7a" textAnchor="end">Week 12</text>
        <text x="250" y="52" fontSize="9" fill="#7d1f2a" textAnchor="end">What the course assumes</text>
        <text x="250" y="146" fontSize="9" fill="#a7791a" textAnchor="end">What you follow</text>
      </svg>
      <figcaption className="mt-1 text-center text-[11px] text-[#9a8f89]">Illustration</figcaption>
    </figure>
  );
}

/* ---------- content ---------- */

const STEPS = [
  { n: "01", title: "Find your Academic Mate", body: "Search verified students from your own university and filter by the course you need." },
  { n: "02", title: "Send a request", body: "Describe the topics you're stuck on and share when you're free." },
  { n: "03", title: "Study together", body: "Study with someone who has already taken the course, then repeat whenever you need." },
];
const FEATURES = [
  ["Verified students", "Every Academic Mate is verified, so you know who you're learning from."],
  ["Matched to your courses", "Results follow your programme, year and semester."],
  ["You control your privacy", "Choose who sees your profile, student ID and phone number."],
  ["Your campus, together", "Built around your university, school and programme."],
];

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f9f8f6] text-[#282321]">
      <style>{`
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
        .mcard .st{opacity:0;animation:rise .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i) * 90ms + 350ms)}
        .shine{position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(90deg,transparent,rgba(245,179,36,.16),transparent);animation:shine 6s ease-in-out infinite;pointer-events:none}
        .halo{position:absolute;inset:0;border-radius:9999px;border:2px solid #7d1f2a;animation:halo 2.4s ease-out infinite}
        .tickp{stroke-dasharray:1;animation:tick .7s ease .9s both}
        .reqbtn{animation:glow 2.6s ease-in-out infinite;transition:transform .2s}
        .mcard:hover .reqbtn{transform:translateX(2px)}
        @keyframes gshift{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
        @keyframes avail{0%{box-shadow:0 0 0 0 rgba(16,185,129,.55)}100%{box-shadow:0 0 0 7px rgba(16,185,129,0)}}
        .gborder{background:linear-gradient(120deg,#7d1f2a,#f5b324,#7d1f2a,#e4dbd3);background-size:300% 300%;animation:gshift 7s ease infinite}
        .mc-ring{background:linear-gradient(120deg,#7d1f2a,#f5b324,#7d1f2a)}
        .tilt{transition:transform .25s ease-out;will-change:transform}
        .spot{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(245,179,36,.16),transparent 70%)}
        .tilt:hover .spot{opacity:1}
        .avail{display:inline-block;width:7px;height:7px;border-radius:9999px;background:#10b981;animation:avail 1.8s ease-out infinite}
        .arrow{display:inline-block;transition:transform .2s}
        .tilt:hover .arrow{transform:translateX(3px)}
        .tl{opacity:0;transform:translateX(-10px);transition:opacity .5s ease,transform .5s ease}
        .rv.in .tl{opacity:1;transform:none}
        @media (prefers-reduced-motion:reduce){.tl{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.mcard .st{opacity:1}.tickp{stroke-dashoffset:0}}
        @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.rv{opacity:1;transform:none}.bar{transform:none}.row{opacity:1;transform:none}.draw{stroke-dashoffset:0}}
      `}</style>

      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-[#efe8e1]/80 bg-[#f9f8f6]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Link href="/" className="font-display text-[1.65rem] font-normal leading-none">TX<span className="text-[#7d1f2a]">Mate</span></Link>
          <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-3">
            <a href="#about" className="hidden rounded-full px-4 py-2 text-[#6d6260] hover:text-[#282321] sm:inline-block">About</a>
            <Link href="/login" className="rounded-full border border-[#7d1f2a]/25 px-4 py-2 text-[#7d1f2a] transition hover:bg-[#7d1f2a]/5">Log in</Link>
            <Link href="/register" className="rounded-full bg-[#7d1f2a] px-5 py-2 text-white shadow-sm transition hover:bg-[#681923]">Get started</Link>
          </nav>
        </div>
      </header>

      {/* Problem */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:pt-24">
        <div>
          <h1 className="font-display text-5xl font-normal leading-[1.05] tracking-tight sm:text-6xl">
            Stuck on a course, with nobody to ask?
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-[#6b625d]">
            The lecture moved on, the notes stopped making sense and the test date has not changed. Most students deal with that alone.
          </p>
          <a href="#problem" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
            See why it gets worse
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
          </a>
        </div>
        <Reveal><Unanswered /></Reveal>
      </section>

      {/* Agitation */}
      <section id="problem" className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <h2 className="font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">A small gap does not stay small.</h2>
              <p className="mt-4 max-w-lg text-[#6b625d]">Each topic builds on the one before it. Miss one idea in week three and week eight stops making sense.</p>
              <ul className="mt-8 space-y-5">
                {[
                  ["Questions wait.", "Lecture time is short, and a question in a busy group chat often goes unanswered."],
                  ["Tutors are hard to judge.", "It is difficult to tell whether someone ever took your course, or passed it."],
                  ["The date stays fixed.", "Tests and assignments arrive on schedule, whether or not the topic has been understood."],
                ].map(([t, b]) => (
                  <li key={t} className="flex gap-3.5">
                    <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#7d1f2a]" />
                    <p className="text-[#514844]"><b className="font-semibold text-[#282321]">{t}</b> {b}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={120}><GapChart /></Reveal>
        </div>
      </section>

      {/* Solution */}
      <section id="solution" className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <h2 className="font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">Ask a student who has already passed your course.</h2>
              <p className="mt-4 max-w-lg text-[#6b625d]">
                TXMate lists verified Academic Mates from your own university, course by course. Send a request, agree a time and a place, and study together.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register" className="rounded-full bg-[#7d1f2a] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#7d1f2a]/20 transition hover:-translate-y-0.5 hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">Find an Academic Mate</Link>
                <a href="#about" className="rounded-full px-4 py-3 text-sm font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">See how it works</a>
              </div>
            </div>
          </Reveal>
        <Reveal>
          <Tilt>
            {/* Mirrors the real Academic Mate card on the Find page, same layout, sizes and wording. */}
            <article className="mcard relative overflow-hidden rounded-xl border border-[#e4dbd3] bg-white p-3 shadow-[0_1px_2px_rgba(40,35,33,0.05),0_10px_24px_-14px_rgba(125,31,42,0.25)]">
              <span aria-hidden="true" className="spot" />
              <span aria-hidden="true" className="shine" />
              <div className="flex items-start gap-2.5">
                <span className="mc-ring mt-0.5 shrink-0 rounded-full p-[2px] shadow-sm">
                  <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3ece7] text-xs font-semibold text-[#7d1f2a] ring-2 ring-white">SM</span>
                </span>

                <div className="min-w-0 flex-1">
                  <div className="st flex items-start justify-between gap-2" style={{ "--i": 0 } as React.CSSProperties}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="text-sm font-semibold text-[#282321]">Shekinah B Mulenga</h2>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#514844]">
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-amber-400 text-amber-500" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8L12 3.2Z" /></svg>
                          4.8<span className="font-normal text-[#8a7f7a]">(12)</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700"><Tick /> Verified</span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6d6260]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3 shrink-0 text-[#9a8f89]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V5l8-2v18M12 9h8v12M3 21h18" /></svg>
                        <span>Computer Science</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold tabular-nums tracking-tight text-[#7d1f2a]">K 150</p>
                      <p className="mt-0.5 text-[10px] text-[#8a7f7a]">per session</p>
                    </div>
                  </div>

                  <p className="st mt-1.5 text-xs leading-4 text-[#282321]" style={{ "--i": 1 } as React.CSSProperties}>
                    <span className="rounded bg-[#f3ece7] px-1.5 py-0.5 font-semibold text-[#7d1f2a]">CS 250</span>
                    <span className="text-[#6d6260]"> · Data Structures &amp; Algorithms</span>
                  </p>

                  <div className="st mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-4 text-[#6d6260]" style={{ "--i": 2 } as React.CSSProperties}>
                    <span className="inline-flex items-center gap-1">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3 text-[#9a8f89]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                      1 hour session
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3 text-[#9a8f89]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="9" r="5" /><path d="m8.5 13.5-1.5 7 5-3 5 3-1.5-7" /></svg>
                      2 yrs exp
                    </span>
                  </div>

                  <p className="st mt-1 line-clamp-1 text-xs leading-4 text-[#5c534f]" style={{ "--i": 3 } as React.CSSProperties}>Lets cover lists, stacks, queues, trees, graphs, sorting and algorithm analysis</p>

                  <ul className="st mt-1.5 flex flex-wrap gap-1" aria-label="Topics covered" style={{ "--i": 3 } as React.CSSProperties}>
                    {["Trees", "Graphs", "Sorting"].map((t) => (
                      <li key={t} className="rounded-full border border-[#eadfd9] bg-[#fbf8f6] px-2 py-0.5 text-[10px] font-medium text-[#6d6260]">{t}</li>
                    ))}
                    <li className="px-1 py-0.5 text-[10px] font-medium text-[#8a7f7a]">+2 more</li>
                  </ul>

                  <div className="st mt-2 flex items-center justify-between gap-x-3 border-t border-[#f1ebe5] pt-2" style={{ "--i": 4 } as React.CSSProperties}>
                    <span className="inline-flex min-h-7 items-center text-xs font-semibold text-[#7d1f2a]">Quick details</span>
                    <span className="reqbtn inline-flex min-h-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#7d1f2a] to-[#a52a3a] px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-[#7d1f2a]/25">Request</span>
                  </div>
                </div>
              </div>
            </article>
          </Tilt>
        </Reveal>
        </div>
      </section>

      {/* Subject showcase */}
      <section id="subjects" className="mx-auto max-w-6xl px-5 py-12">
        <Reveal>
          <h2 className="text-center font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">Support across your core courses</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-[#6d6260]">Find an Academic Mate who has already completed the course you&apos;re taking.</p>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
              <h3 className="font-bold">Programming</h3>
              <p className="mb-4 mt-1 text-sm text-[#6d6260]">Get guidance on code, algorithms and projects.</p>
              <CodeWindow code={"def mean(xs):\n  return sum(xs) / len(xs)\n\ngrades = [72, 85, 91, 68]\nprint(mean(grades))"} output="79.0" />
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="h-full rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
              <h3 className="font-bold">Statistics</h3>
              <p className="mb-4 mt-1 text-sm text-[#6d6260]">Z-scores, the normal distribution and probability.</p>
              <NormalCurve />
            </div>
          </Reveal>
          <Reveal>
            <div className="h-full rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
              <h3 className="font-bold">Accounting</h3>
              <p className="mb-4 mt-1 text-sm text-[#6d6260]">Journals, ledgers and trial balances.</p>
              <Ledger />
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="h-full rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
              <h3 className="font-bold">Networks</h3>
              <p className="mb-4 mt-1 text-sm text-[#6d6260]">Topologies, protocols and data transmission.</p>
              <Network className="mx-auto h-44 w-full" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section id="about" className="mx-auto max-w-6xl px-5 py-20">
        <Reveal><h2 className="text-center font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">How TXMate works</h2></Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 130}>
              <div className="h-full rounded-2xl bg-white p-7 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-md">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3ece7] text-sm font-extrabold text-[#7d1f2a]">{s.n}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#6b625d]">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="mx-auto max-w-6xl px-5 pb-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-[#2a1215] p-6 text-white sm:p-12">
            <div aria-hidden="true" className="blob pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#7d1f2a]/60 blur-3xl" />
            <div aria-hidden="true" className="blob pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#f5b324]/10 blur-3xl" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <h2 className="font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">Built for students, by design.</h2>
                <p className="mt-4 max-w-md text-[#e2d6cf]">Whether you need help or want to give it, TXMate keeps it trusted, relevant and private.</p>
                <Link href="/register" className="mt-8 inline-flex items-center rounded-full bg-[#f5b324] px-6 py-3 text-sm font-bold text-[#2a1215] transition hover:bg-[#ffc94d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b324]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#2a1215]">
                  Become an Academic Mate
                </Link>
              </div>

              <ul className="divide-y divide-white/10 rounded-2xl bg-white/[0.05] px-5 ring-1 ring-white/10 sm:px-6">
                {FEATURES.map(([t, b], i) => (
                  <li key={t} className="tl flex gap-3.5 py-4" style={{ transitionDelay: `${300 + i * 200}ms` }}>
                    <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f5b324]/15 text-[#f5b324]"><Tick /></span>
                    <div>
                      <p className="font-semibold text-white">{t}</p>
                      <p className="mt-0.5 text-sm leading-6 text-[#cdbfb7]">{b}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-5 py-20 text-center">
        <Reveal>
          <h2 className="font-display text-4xl font-normal leading-tight tracking-tight sm:text-5xl">Your next test already has a date.</h2>
          <p className="mt-3 text-[#6b625d]">Join TXMate and ask someone who has already passed the course.</p>
          <Link href="/register" className="mt-8 inline-block rounded-full bg-[#7d1f2a] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#7d1f2a]/25 transition hover:-translate-y-0.5 hover:bg-[#681923]">Create your account</Link>
        </Reveal>
      </section>

      <footer className="border-t border-[#efe8e1]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link href="/" className="font-display text-[1.65rem] font-normal leading-none">TX<span className="text-[#7d1f2a]">Mate</span></Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-[#6d6260]">Peer academic support from verified students at your university.</p>
          </div>
          <nav aria-label="Explore">
            <p className="text-sm font-semibold text-[#282321]">Explore</p>
            <ul className="mt-3 space-y-2 text-sm text-[#6d6260]">
              <li><a href="#subjects" className="hover:text-[#7d1f2a]">Courses</a></li>
              <li><a href="#about" className="hover:text-[#7d1f2a]">How it works</a></li>
              <li><Link href="/verify" className="hover:text-[#7d1f2a]">Check an attendance record</Link></li>
            </ul>
          </nav>
          <nav aria-label="Account">
            <p className="text-sm font-semibold text-[#282321]">Account</p>
            <ul className="mt-3 space-y-2 text-sm text-[#6d6260]">
              <li><Link href="/login" className="hover:text-[#7d1f2a]">Log in</Link></li>
              <li><Link href="/register" className="hover:text-[#7d1f2a]">Create an account</Link></li>
              <li><Link href="/register" className="hover:text-[#7d1f2a]">Become an Academic Mate</Link></li>
            </ul>
          </nav>
        </div>
        <div className="border-t border-[#f0ebe5]">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 py-5 text-xs text-[#8a7f7a]">
            <span suppressHydrationWarning>© {new Date().getFullYear()} TXMate</span>
            <span>Made for university students in Zambia</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
import Image from "next/image";

/**
 * The opening animation: the TXMate mark settles in, a gold ring draws around it, the name rises and the
 * whole screen lifts away. It is plain markup and CSS, so it covers the very first paint and removes itself
 * without waiting for the app to load. It plays once each time the app or a tab is opened. A small script in front
 * of it remembers that it has played for this tab (sessionStorage), so later full page loads in the same tab, such as
 * the one after signing in, do not replay it. It is also skipped on the sign-in and sign-up screens.
 * Closing the tab or the installed app and opening it again plays it once more.
 */
const SKIP_SCRIPT = `try{var p=location.pathname,s=sessionStorage;if(s.getItem("tx-splash")||/^\\/(login|register|forgot-password|reset-password|verify-email|auth)(\\/|$)/.test(p))document.documentElement.classList.add("tx-no-splash");s.setItem("tx-splash","1")}catch(e){}`;

const STYLES = `
.tx-splash{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 42%,#ffffff 0%,#fbf6f1 100%);animation:tx-away .5s cubic-bezier(.4,0,.2,1) 2.3s forwards}
.tx-splash-inner{display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 24px}
.tx-splash-mark{position:relative;width:176px;height:176px;display:flex;align-items:center;justify-content:center}
.tx-splash-mark img{position:relative;width:132px;height:auto;opacity:0;animation:tx-logo .8s cubic-bezier(.2,.8,.2,1) .15s forwards}
.tx-splash-ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.tx-splash-ring circle{fill:none;stroke:#d4a02a;stroke-width:2.5;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:tx-ring 1.1s cubic-bezier(.5,0,.2,1) .25s forwards}
.tx-splash-halo{position:absolute;inset:14px;border-radius:9999px;background:radial-gradient(circle,rgba(212,160,42,.16) 0%,rgba(212,160,42,0) 68%);opacity:0;animation:tx-halo 1.2s ease-out .5s forwards}
.tx-splash-name{margin:20px 0 0;font-family:var(--font-display),Georgia,"Times New Roman",serif;font-size:46px;font-weight:400;font-synthesis:none;letter-spacing:0;line-height:1;opacity:0;transform:translateY(10px);animation:tx-rise .6s cubic-bezier(.2,.8,.2,1) 1s forwards}
.tx-splash-name b{color:#4a1024;font-weight:400}
.tx-splash-name span{color:#8b1a3a;font-weight:400}
.tx-splash-bar{width:0;height:3px;margin-top:14px;border-radius:9999px;background:#d4a02a;animation:tx-bar .5s cubic-bezier(.2,.8,.2,1) 1.35s forwards}
.tx-splash-tag{margin:14px 0 0;font-family:var(--font-display),Georgia,"Times New Roman",serif;font-size:18px;color:#756b65;opacity:0;animation:tx-rise .6s ease-out 1.5s forwards}
html.tx-no-splash .tx-splash{display:none}
@keyframes tx-logo{from{opacity:0;transform:scale(.84) translateY(6px)}to{opacity:1;transform:none}}
@keyframes tx-ring{to{stroke-dashoffset:0}}
@keyframes tx-halo{0%{opacity:0;transform:scale(.8)}60%{opacity:1}100%{opacity:.8;transform:scale(1)}}
@keyframes tx-rise{to{opacity:1;transform:none}}
@keyframes tx-bar{to{width:44px}}
@keyframes tx-away{0%{opacity:1;transform:none;visibility:visible}99%{visibility:visible}100%{opacity:0;transform:scale(1.04);visibility:hidden}}
@media (prefers-reduced-motion:reduce){
.tx-splash{animation:tx-away .3s ease .6s forwards}
.tx-splash-mark img,.tx-splash-name,.tx-splash-tag,.tx-splash-halo{animation:none;opacity:1;transform:none}
.tx-splash-ring circle{animation:none;stroke-dashoffset:0}
.tx-splash-bar{animation:none;width:44px}
}
`;

export default function SplashScreen() {
  return (
    <div className="tx-splash" aria-hidden="true">
      <style>{STYLES}</style>
      <script dangerouslySetInnerHTML={{ __html: SKIP_SCRIPT }} />
      <div className="tx-splash-inner">
        <div className="tx-splash-mark">
          <span className="tx-splash-halo" />
          <svg className="tx-splash-ring" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="47" pathLength={1} />
          </svg>
          <Image src="/icons/logo-mark.png" alt="" width={360} height={312} priority unoptimized />
        </div>
        <p className="tx-splash-name">
          <b>TX</b>
          <span>Mate</span>
        </p>
        <span className="tx-splash-bar" />
        <p className="tx-splash-tag">Your academic companion</p>
      </div>
    </div>
  );
}
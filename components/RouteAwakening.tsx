"use client";
import { useEffect, useRef, useState } from "react";
import "./route-awakening.css";
import {
  COLORS, DESTINATION, EXT_LEN, EXTENSION, PULSE, ROUTE, ROUTE_LEN, STROKE, T,
  frameAt, gridPaths, pathData, type Frame,
} from "@/lib/routeAwakening";

// The favicon artwork that already ships with the app (same picture as the browser-tab icon)
const FAVICON = "/icon-512.png";
const GRID = gridPaths();
const D_PULSE = pathData(PULSE), D_EXT = pathData(EXTENSION), D_ROUTE = pathData(ROUTE);

// Runs in the page's HTML before it is painted: decides whether this launch plays the animation.
//   plays:  first launch in this browser session
//   skips:  already seen this session, or the person prefers reduced motion
//   testing: add ?intro=1 to the address to force it, ?intro=0 to suppress it
const DECIDE = `(function(){var s=document.currentScript,o=s&&s.previousElementSibling;if(!o)return;var k="skip";try{var seen=false;try{seen=sessionStorage.getItem("cp_intro_seen")==="1"}catch(e){}var q=location.search,f=/[?&]intro=1(&|$)/.test(q)?1:/[?&]intro=0(&|$)/.test(q)?0:-1;var rm=matchMedia("(prefers-reduced-motion: reduce)").matches;if(f!==0&&!rm&&(f===1||!seen))k="play"}catch(e){}o.setAttribute("data-intro",k)})();`;

const MAX_MS = 4000; // hard upper limit: the scene is always gone by then, whatever happens

export default function RouteAwakening() {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const skipRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (el.getAttribute("data-intro") !== "play" || document.hidden) { setGone(true); return; }
    try { sessionStorage.setItem("cp_intro_seen", "1"); } catch { /* storage unavailable: it may simply play again next time */ }
    el.setAttribute("data-running", "1");

    const q = (k: string) => el.querySelector(`[data-ra="${k}"]`) as SVGElement | null;
    const cam = q("cam"), mark = q("mark"), halo = q("halo"), dim = q("dim"), ext = q("ext"), grid = q("grid");
    const lit = q("lit"), litMask = q("litmask"), glow = q("glow"), marker = q("marker"), dest = q("dest");

    function apply(f: Frame) {
      cam?.setAttribute("transform", `translate(${f.cam.tx} ${f.cam.ty}) scale(${f.cam.s})`);
      mark?.setAttribute("transform", `translate(624 607) scale(${f.markScale}) translate(-624 -607)`);
      halo?.setAttribute("opacity", String(f.halo));
      dim?.setAttribute("opacity", String(f.dim));
      ext?.setAttribute("stroke-dasharray", `${f.extDraw * EXT_LEN} ${EXT_LEN * 2}`);
      ext?.setAttribute("visibility", f.extDraw > 0.001 ? "visible" : "hidden");
      grid?.setAttribute("opacity", String(f.grid));
      const on = f.lit > 1;
      lit?.setAttribute("opacity", on ? "1" : "0");
      glow?.setAttribute("opacity", on ? "1" : "0");
      litMask?.setAttribute("stroke-dasharray", `${f.lit} ${ROUTE_LEN * 2}`);
      glow?.querySelectorAll("path").forEach((p) => p.setAttribute("stroke-dasharray", `${f.lit} ${ROUTE_LEN * 2}`));
      marker?.setAttribute("opacity", f.marker.visible ? "1" : "0");
      marker?.setAttribute("transform", `translate(${f.marker.x} ${f.marker.y}) scale(${f.marker.scale})`);
      dest?.setAttribute("opacity", String(f.dest));
    }

    // If the page took 0.4 s or more to become interactive, the pulse has already been on screen: start at phase 2
    const born = performance.now();
    const t0 = born - Math.min(born, T.pulseEnd * 1000);
    let skipAt: number | null = null;
    let raf = 0;
    let ended = false;

    function end() {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf); clearTimeout(hard);
      window.removeEventListener("keydown", onKey);
      el!.setAttribute("data-intro", "done");
      setGone(true);
    }
    function tick(now: number) {
      const f = frameAt((now - t0) / 1000);
      apply(f);
      let o = f.overlay;
      if (skipAt !== null) { const k = (now - skipAt) / 200; o = Math.min(o, 1 - k); if (k >= 1) { end(); return; } }
      el!.style.opacity = String(o);
      if (f.done) { end(); return; }
      raf = requestAnimationFrame(tick);
    }
    const hard = window.setTimeout(end, MAX_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skipRef.current(); };
    skipRef.current = () => { if (skipAt === null) skipAt = performance.now(); };
    window.addEventListener("keydown", onKey);
    raf = requestAnimationFrame(tick);
    return () => { ended = true; cancelAnimationFrame(raf); clearTimeout(hard); window.removeEventListener("keydown", onKey); };
  }, []);

  if (gone) return null;

  // The favicon, drawn from the real image. If it cannot load, a plain line stands in for it so the scene still works.
  const favicon = imgFailed
    ? <path d={D_PULSE} fill="none" stroke={COLORS.favicon} strokeWidth={70} strokeLinecap="round" strokeLinejoin="round" />
    : <image href={FAVICON} x={0} y={0} width={1254} height={1254} onError={() => setImgFailed(true)} />;
  const line = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

  return (
    <>
      <div ref={root} className="ra-overlay" role="status" aria-label="CorridorPulse is opening" onClick={() => skipRef.current()} suppressHydrationWarning>
        <svg className="ra-svg" viewBox="0 0 1254 1254" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
          <defs>
            <radialGradient id="ra-mglow">
              <stop offset="0" stopColor={COLORS.danfo} stopOpacity="0.55" />
              <stop offset="1" stopColor={COLORS.danfo} stopOpacity="0" />
            </radialGradient>
            {/* The mask reveals the bright favicon and route a little at a time as the marker passes */}
            <mask id="ra-lit" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="9000" height="9000">
              <path data-ra="litmask" d={D_ROUTE} stroke="#fff" strokeWidth={120} strokeDasharray={`0 ${ROUTE_LEN * 2}`} {...line} />
            </mask>
          </defs>
          <g data-ra="cam" transform="translate(0 0) scale(1)">
            {/* street grid: dark and understated */}
            <g data-ra="grid" opacity="0">
              <path d={GRID.minor} stroke={COLORS.ivory} strokeOpacity="0.07" strokeWidth="2" fill="none" />
              <path d={GRID.major} stroke={COLORS.ivory} strokeOpacity="0.12" strokeWidth="3.5" fill="none" />
              <path d={GRID.avenues} stroke={COLORS.ivory} strokeOpacity="0.08" strokeWidth="3" fill="none" />
              <path d={GRID.green} stroke={COLORS.green} strokeOpacity="0.38" strokeWidth="6" fill="none" />
            </g>
            <g data-ra="mark">
              {/* phase 1 glow behind the favicon: soft layered strokes along its line */}
              <g data-ra="halo" opacity="0.5" className="ra-halo">
                <path d={D_PULSE} stroke={COLORS.danfo} strokeOpacity="0.07" strokeWidth={190} {...line} />
                <path d={D_PULSE} stroke={COLORS.danfo} strokeOpacity="0.1" strokeWidth={140} {...line} />
                <path d={D_PULSE} stroke={COLORS.danfo} strokeOpacity="0.14" strokeWidth={104} {...line} />
              </g>
              {/* the base route: the original favicon plus the extension that grows out of its right end */}
              <g data-ra="dim" opacity="1">
                {favicon}
                <path data-ra="ext" d={D_EXT} stroke={COLORS.favicon} strokeWidth={STROKE} strokeDasharray={`0 ${EXT_LEN * 2}`} visibility="hidden" {...line} />
              </g>
            </g>
            {/* the light that follows the marker: soft glow strokes, then the bright favicon and route, revealed by the mask */}
            <g data-ra="glow" opacity="0">
              <path d={D_ROUTE} stroke={COLORS.danfo} strokeOpacity="0.06" strokeWidth={180} strokeDasharray={`0 ${ROUTE_LEN * 2}`} {...line} />
              <path d={D_ROUTE} stroke={COLORS.danfo} strokeOpacity="0.09" strokeWidth={136} strokeDasharray={`0 ${ROUTE_LEN * 2}`} {...line} />
            </g>
            <g data-ra="lit" opacity="0" mask="url(#ra-lit)">
              {favicon}
              <path d={D_EXT} stroke={COLORS.favicon} strokeWidth={STROKE} {...line} />
            </g>
            <circle data-ra="dest" cx={DESTINATION.x} cy={DESTINATION.y} r={50} fill="none" stroke={COLORS.ivory} strokeWidth={7} opacity="0" />
            {/* the Danfo Yellow marker */}
            <g data-ra="marker" opacity="0" transform={`translate(${ROUTE[0].x} ${ROUTE[0].y}) scale(0)`}>
              <circle r={78} fill="url(#ra-mglow)" />
              <circle r={42} fill={COLORS.danfo} stroke={COLORS.asphalt} strokeWidth={10} />
              <circle r={10} fill={COLORS.asphalt} />
            </g>
          </g>
        </svg>
        <button type="button" className="ra-skip" aria-label="Skip the opening animation" onClick={(e: { stopPropagation: () => void }) => { e.stopPropagation(); skipRef.current(); }}>Skip</button>
      </div>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} suppressHydrationWarning />
      <noscript><style>{".ra-overlay{display:none}"}</style></noscript>
    </>
  );
}

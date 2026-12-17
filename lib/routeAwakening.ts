// Route Awakening: the timeline and geometry for the opening animation.
// Pure functions only (no DOM, no React), so the whole timeline can be unit tested.
//
// All coordinates are in the favicon's own 1254 x 1254 space, so the real favicon image
// can be drawn at (0, 0, 1254, 1254) and everything else lines up with it.

export type Pt = { x: number; y: number };

export const COLORS = {
  asphalt: "#171B20",
  danfo: "#F5B800",
  favicon: "#FDC201", // the yellow measured in the favicon artwork, used for the route extension so it joins seamlessly
  ivory: "#F2F0E9",
  green: "#3D7773",
} as const;

export const CANVAS = 1254;

// Centre line of the favicon's pulse, measured from the artwork (it stays inside the drawn stroke everywhere).
// The animation never redraws the symbol: it only uses this line to place the marker and the light trail.
export const PULSE: Pt[] = [
  { x: 195, y: 736.5 }, { x: 430, y: 736.5 }, { x: 537, y: 372 },
  { x: 688, y: 838 }, { x: 829, y: 607 }, { x: 1054, y: 607 },
];
// The route continues from the favicon's right end: east, then south, then east to the destination.
export const EXTENSION: Pt[] = [PULSE[PULSE.length - 1], { x: 1340, y: 607 }, { x: 1340, y: 807 }, { x: 1740, y: 807 }];
export const ROUTE: Pt[] = [...PULSE, ...EXTENSION.slice(1)];
export const DESTINATION: Pt = ROUTE[ROUTE.length - 1];
export const STROKE = 73; // thickness of the favicon's right-hand run, so the extension looks like the same line

// ---- timeline (seconds) ----
export const T = { pulseEnd: 0.4, formEnd: 0.9, journeyEnd: 1.5, total: 2.2 } as const;

// ---- easing ----
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInOutCubic = (x: number) => { const v = clamp01(x); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ---- polyline helpers ----
export function lengthOf(pts: Pt[]): number {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return n;
}
export function pointAt(pts: Pt[], d: number): Pt {
  if (d <= 0) return pts[0];
  let left = d;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (left <= seg) { const k = seg === 0 ? 0 : left / seg; return { x: lerp(pts[i - 1].x, pts[i].x, k), y: lerp(pts[i - 1].y, pts[i].y, k) }; }
    left -= seg;
  }
  return pts[pts.length - 1];
}
export const pathData = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");

export const ROUTE_LEN = lengthOf(ROUTE);
export const EXT_LEN = lengthOf(EXTENSION);

// ---- camera: starts on the favicon, pulls back to frame the whole route, then flies in to the destination ----
export const S_FIT = 0.66;
const bbox = ROUTE.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), y0: Math.min(b.y0, p.y), y1: Math.max(b.y1, p.y) }), { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 });
export const TX_FIT = CANVAS / 2 - S_FIT * ((bbox.x0 + bbox.x1) / 2);
export const TY_FIT = CANVAS / 2 - S_FIT * ((bbox.y0 + bbox.y1) / 2);
export const S_ZOOM = 1.5;

export interface Frame {
  t: number;
  halo: number;                 // soft yellow glow behind the favicon
  markScale: number;            // very gentle pulse of the favicon
  dim: number;                  // opacity of the base route (favicon + extension): 1, then dimmed to a route
  extDraw: number;              // 0..1 how much of the extension has been drawn
  grid: number;                 // street grid opacity
  cam: { tx: number; ty: number; s: number };
  marker: { visible: boolean; x: number; y: number; scale: number };
  lit: number;                  // length of the lit (illuminated) part of the route
  dest: number;                 // destination ring opacity
  overlay: number;              // opacity of the whole opening scene
  done: boolean;
}

export function frameAt(tIn: number): Frame {
  const t = Number.isFinite(tIn) ? Math.max(0, tIn) : 0;

  // Phase 1: the pulse (0 - 0.4 s)
  const beat = Math.sin(Math.PI * span(t, 0, T.pulseEnd));
  const formed = easeInOutCubic(span(t, 0.5, T.formEnd));
  const halo = (0.35 + 0.3 * beat) * (1 - easeOutCubic(span(t, T.pulseEnd, 0.7)));
  const markScale = 1 + 0.018 * beat;

  // Phase 2: route formation (0.4 - 0.9 s)
  const dim = lerp(1, 0.4, formed);
  const extDraw = easeOutCubic(span(t, 0.55, T.formEnd));
  const grid = easeOutCubic(span(t, 0.45, 1.1));
  const c = easeInOutCubic(span(t, T.pulseEnd, 0.85));

  // Phase 3: the journey (0.9 - 1.5 s)
  const travelled = easeInOutCubic(span(t, 0.92, 1.48)) * ROUTE_LEN;
  const arrived = t >= 1.48;
  const lit = arrived ? ROUTE_LEN + 60 : Math.max(0, travelled - 50); // trails just behind the marker
  const m = pointAt(ROUTE, travelled);
  const dest = 0.85 * easeOutCubic(span(t, 0.8, 0.95));

  // Phase 4: interface reveal (1.5 - 2.2 s): fly in to the destination while the scene fades out
  const z = easeInOutCubic(span(t, T.journeyEnd, T.total));
  const sBase = lerp(1, S_FIT, c);
  const s = t >= T.journeyEnd ? lerp(S_FIT, S_ZOOM, z) : sBase;
  const tx0 = lerp(0, TX_FIT, c), ty0 = lerp(0, TY_FIT, c);
  const mid = CANVAS / 2;
  const fitX = S_FIT * DESTINATION.x + TX_FIT, fitY = S_FIT * DESTINATION.y + TY_FIT; // where the destination sits on screen at the end of phase 3
  const cam = t >= T.journeyEnd
    ? { s, tx: lerp(fitX, mid, z) - s * DESTINATION.x, ty: lerp(fitY, mid, z) - s * DESTINATION.y } // zoom in while the destination glides to the centre
    : { s, tx: tx0, ty: ty0 };

  return {
    t, halo, markScale, dim, extDraw, grid, cam,
    marker: { visible: t >= 0.9, x: m.x, y: m.y, scale: easeOutCubic(span(t, 0.9, 1.0)) },
    lit, dest,
    overlay: 1 - easeInOutCubic(span(t, 1.6, T.total)),
    done: t >= T.total,
  };
}

// ---- street grid (a minimal, dark, understated hybrid: a quiet grid, a few main roads, a few avenues) ----
// Lines sit on the route's own turns (x = 1340, y = 607 / 807), so the route reads as following the streets.
export function gridPaths() {
  const R = [-3300, 4800];
  const minor: string[] = [], major: string[] = [];
  for (let k = -17; k <= 24; k++) {
    const x = 140 + 200 * k, y = 7 + 200 * k; // 1340 = 140 + 6 * 200 and 607 = 7 + 3 * 200
    const bucket = k % 4 === 0 ? major : minor; // every fourth street is a main road
    bucket.push(`M${x} ${R[0]}V${R[1]}`, `M${R[0]} ${y}H${R[1]}`);
  }
  const avenues = [-900, 300, 1500].map((c) => `M-2200 ${-2200 + c}L4000 ${4000 + c}`).join(" ");
  const green = `M${R[0]} 1007H${R[1]} M540 ${R[0]}V${R[1]}`;
  return { minor: minor.join(""), major: major.join(""), avenues, green };
}

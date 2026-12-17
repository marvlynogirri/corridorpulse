import { test } from "node:test";
import assert from "node:assert/strict";
import { CANVAS, DESTINATION, EXT_LEN, EXTENSION, PULSE, ROUTE, ROUTE_LEN, S_FIT, S_ZOOM, T, TX_FIT, TY_FIT, frameAt, gridPaths, lengthOf, pointAt } from "./routeAwakening.ts";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not close to ${b}`);

test("route continues from the favicon's right end", () => {
  assert.deepEqual(EXTENSION[0], PULSE[PULSE.length - 1]);
  assert.equal(ROUTE.length, PULSE.length + EXTENSION.length - 1);
  assert.deepEqual(ROUTE[ROUTE.length - 1], DESTINATION);
});

test("pointAt walks the route from start to end and clamps outside it", () => {
  assert.deepEqual(pointAt(ROUTE, -5), ROUTE[0]);
  assert.deepEqual(pointAt(ROUTE, 0), ROUTE[0]);
  const end = pointAt(ROUTE, ROUTE_LEN);
  close(end.x, DESTINATION.x); close(end.y, DESTINATION.y);
  assert.deepEqual(pointAt(ROUTE, ROUTE_LEN + 999), DESTINATION);
  const first = Math.hypot(ROUTE[1].x - ROUTE[0].x, ROUTE[1].y - ROUTE[0].y);
  const mid = pointAt(ROUTE, first / 2);
  close(mid.x, (ROUTE[0].x + ROUTE[1].x) / 2); close(mid.y, ROUTE[0].y);
  close(lengthOf(ROUTE), ROUTE_LEN);
});

test("phase 1 (0 to 0.4 s): favicon alone, glowing and gently pulsing", () => {
  const f0 = frameAt(0), f = frameAt(0.2);
  assert.equal(f0.dim, 1); assert.equal(f.dim, 1);
  assert.equal(f.extDraw, 0); assert.equal(f.marker.visible, false); assert.equal(f.grid, 0);
  assert.ok(f.halo > f0.halo); assert.ok(f.markScale > 1 && f.markScale < 1.03);
  assert.deepEqual(f0.cam, { tx: 0, ty: 0, s: 1 });
  assert.equal(f.overlay, 1);
});

test("phase 2 (0.4 to 0.9 s): the extension is drawn, the grid appears, the favicon dims into a route", () => {
  const a = frameAt(0.5), b = frameAt(0.7), c = frameAt(0.9);
  assert.ok(a.extDraw < b.extDraw && b.extDraw < c.extDraw); close(c.extDraw, 1);
  assert.ok(a.grid < b.grid);
  assert.ok(a.dim >= b.dim && b.dim > c.dim - 1e-9); assert.ok(c.dim <= 0.4 + 1e-9);
  assert.ok(c.cam.s < 1 && c.cam.s >= S_FIT - 1e-9);
});

test("phase 3 (0.9 to 1.5 s): the marker travels the whole route and lights it behind itself", () => {
  assert.equal(frameAt(0.89).marker.visible, false);
  assert.equal(frameAt(0.9).marker.visible, true);
  let prevLit = -1, prevX = -1;
  for (let t = 0.9; t <= 1.5; t += 0.02) {
    const f = frameAt(t);
    assert.ok(f.lit >= prevLit, "light trail never shrinks"); prevLit = f.lit;
    assert.ok(f.marker.x >= prevX - 1e-6 || t < 0.95, "marker only moves forward along x on this route"); prevX = f.marker.x;
  }
  const start = frameAt(0.92).marker, end = frameAt(1.5).marker;
  close(start.x, ROUTE[0].x, 1); close(start.y, ROUTE[0].y, 1);
  close(end.x, DESTINATION.x, 1); close(end.y, DESTINATION.y, 1);
  assert.ok(frameAt(1.5).lit >= ROUTE_LEN, "route fully lit on arrival");
});

test("camera frames the whole route with a margin before the reveal", () => {
  const f = frameAt(T.journeyEnd);
  close(f.cam.s, S_FIT, 1e-9); close(f.cam.tx, TX_FIT, 1e-6); close(f.cam.ty, TY_FIT, 1e-6);
  for (const p of ROUTE) {
    const x = f.cam.s * p.x + f.cam.tx, y = f.cam.s * p.y + f.cam.ty;
    assert.ok(x > 60 && x < CANVAS - 60, `route x ${x} inside the view`);
    assert.ok(y > 60 && y < CANVAS - 60, `route y ${y} inside the view`);
  }
});

test("phase 4 (1.5 to 2.2 s): fly in to the destination while the scene fades out, then done", () => {
  let prev = 1;
  for (let t = 1.5; t <= 2.2; t += 0.02) { const f = frameAt(t); assert.ok(f.overlay <= prev + 1e-9); prev = f.overlay; }
  const mid = CANVAS / 2;
  const onScreen = (t: number) => { const f = frameAt(t); return { x: f.cam.s * DESTINATION.x + f.cam.tx, y: f.cam.s * DESTINATION.y + f.cam.ty }; };
  const start = onScreen(1.5);
  close(start.x, S_FIT * DESTINATION.x + TX_FIT, 1e-6); close(start.y, S_FIT * DESTINATION.y + TY_FIT, 1e-6);
  const end = onScreen(2.2);
  close(end.x, mid, 1e-6); close(end.y, mid, 1e-6);
  let dist = Infinity;
  for (let t = 1.5; t <= 2.2; t += 0.05) { const p = onScreen(t); const d = Math.hypot(p.x - mid, p.y - mid); assert.ok(d <= dist + 1e-6, "destination only glides toward the centre"); dist = d; }
  const z = frameAt(2.0);
  assert.ok(z.cam.s > S_FIT && z.cam.s < S_ZOOM);
  assert.equal(frameAt(2.19).done, false);
  assert.equal(frameAt(2.2).done, true);
  assert.equal(frameAt(2.2).overlay, 0);
});

test("while the route grows, its tip never leaves the visible area of a phone", () => {
  // On a portrait phone the view is exactly 0..1254 units wide, so this is the tightest case.
  for (let t = 0.4; t <= 1.5; t += 0.01) {
    const f = frameAt(t);
    const draw = f.extDraw * EXT_LEN;
    const tip = pointAt(EXTENSION, draw);
    const x = f.cam.s * tip.x + f.cam.tx;
    assert.ok(x > 40 && x < CANVAS - 40, `at ${t.toFixed(2)} s the tip is at x=${x.toFixed(0)}`);
  }
});

test("bad time values do not break the timeline", () => {
  assert.equal(frameAt(NaN).t, 0); assert.equal(frameAt(-3).t, 0);
  assert.equal(frameAt(Infinity).t, 0); // treated as "not started", never as "finished", and never throws
  assert.equal(frameAt(99).done, true);
});

test("street grid is generated", () => {
  const g = gridPaths();
  for (const k of ["minor", "major", "avenues", "green"] as const) assert.ok(g[k].length > 20, k);
});

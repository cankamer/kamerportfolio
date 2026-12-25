// Geometry for the wires. Everything is a polyline with rounded corners:
// vertices are [x, y, r], and sample() walks them at a fixed step.

/**
 * Walk a polyline with filleted corners.
 * @param {Array<[number, number, number?]>} verts x, y and corner radius
 * @param {number} step distance between samples in px
 * @returns {{x:number,y:number,tx:number,ty:number,k:number}[]} k = index of the vertex just passed
 */
export function sample(verts, step) {
  const out = [];
  const n = verts.length;
  if (n < 2) return out;
  const push = (x, y, tx, ty, k) => {
    const l = out[out.length - 1];
    if (l && Math.abs(l.x - x) < 1e-3 && Math.abs(l.y - y) < 1e-3) return;
    out.push({ x, y, tx, ty, k });
  };
  const seg = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = verts[i + 1][0] - verts[i][0];
    const dy = verts[i + 1][1] - verts[i][1];
    const len = Math.hypot(dx, dy) || 1e-6;
    seg.push({ ux: dx / len, uy: dy / len, len });
  }
  // tangent lengths, limited so neighbouring fillets never overlap
  const cut = new Array(n).fill(0);
  const rad = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const a = seg[i - 1];
    const b = seg[i];
    const dot = Math.max(-1, Math.min(1, a.ux * b.ux + a.uy * b.uy));
    const th = Math.acos(dot);
    if (th < 1e-3 || !verts[i][2]) continue;
    const tan = Math.tan(th / 2);
    const room = Math.min(a.len * (i === 1 ? 1 : 0.5), b.len * (i === n - 2 ? 1 : 0.5));
    // an uneven split is allowed when the neighbour asks for less
    const want = verts[i][2] * tan;
    const prevWant = i > 1 ? (verts[i - 1][2] || 0) * tan : 0;
    const nextWant = i < n - 2 ? (verts[i + 1][2] || 0) * tan : 0;
    const roomA = want + prevWant <= a.len ? want : room;
    const roomB = want + nextWant <= b.len ? want : room;
    cut[i] = Math.min(want, roomA, roomB);
    rad[i] = cut[i] / tan;
  }
  push(verts[0][0], verts[0][1], seg[0].ux, seg[0].uy, 0);
  for (let i = 0; i < n - 1; i++) {
    const s = seg[i];
    const from = cut[i];
    const to = s.len - cut[i + 1];
    const run = to - from;
    if (run > 0) {
      const c = Math.max(1, Math.round(run / step));
      for (let j = 0; j <= c; j++) {
        const d = from + (run * j) / c;
        push(verts[i][0] + s.ux * d, verts[i][1] + s.uy * d, s.ux, s.uy, i);
      }
    }
    if (i < n - 2 && cut[i + 1] > 0) {
      const b = seg[i + 1];
      const cross = s.ux * b.uy - s.uy * b.ux;
      const side = Math.sign(cross) || 1;
      const r = rad[i + 1];
      const sx = verts[i + 1][0] - s.ux * cut[i + 1];
      const sy = verts[i + 1][1] - s.uy * cut[i + 1];
      const cx = sx - s.uy * side * r;
      const cy = sy + s.ux * side * r;
      const a0 = Math.atan2(sy - cy, sx - cx);
      const th = Math.acos(Math.max(-1, Math.min(1, s.ux * b.ux + s.uy * b.uy)));
      const c = Math.max(6, Math.ceil((r * th) / step), Math.ceil(th / 0.14));
      for (let j = 1; j <= c; j++) {
        const a = a0 + (side * th * j) / c;
        push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, -Math.sin(a) * side, Math.cos(a) * side, i + (j / c > 0.5 ? 1 : 0));
      }
    }
  }
  return out;
}

const HW = 0.16; // half width of the ribbon, in x-heights
export const RIBBON = HW * 2;

/**
 * "kamer" as one continuous ribbon cable. Units: x-height = 1, y up, baseline = 0.
 * The array holds sub-paths; between two sub-paths the ribbon folds back over itself,
 * the way a real ribbon cable is folded, so no letter ever breaks the cable.
 */
export function kamer({ top = 3, exitX = 8 } = {}) {
  const T = 1 + HW;
  const B = -HW;
  const a0 = 1.14;
  const a1 = 2.02;
  const m0 = 2.56; // tight against the a, or the gap reads as a u
  const m1 = m0 + 0.74;
  const m2 = m1 + 0.74;
  const e0 = m2 + 0.72;
  const e1 = e0 + 0.9;
  const r0 = e1 + 0.66;
  const paths = [];

  paths.push([[0, top], [0, B]]); // k: stem
  paths.push([[0, B], [0, 0.3, 0.3], [0.7, 1.0 + HW * 0.6]]); // k: arm
  const tip = [0.7, 1.0 + HW * 0.6];
  const jx = 0.24;
  const jy = 0.3 + ((tip[1] - 0.3) / 0.7) * jx;
  const link = [[...tip], [jx, jy, 0.27], [jx + jy * 0.94, 0, 0.32]]; // k: leg
  link.push([a1, 0, 0.42], [a1, 1, 0.42], [a0, 1, 0.42], [a0, 0, 0.42], [a1, 0, 0.42], [a1, T]); // a: bowl, stem up
  paths.push(link);
  paths.push([[a1, T], [a1, 0, 0.26], [m0, 0, 0.26], [m0, T]]);
  paths.push([[m0, T], [m0, B]]); // m
  paths.push([[m0, B], [m0, 1, 0.35], [m1, 1, 0.35], [m1, B]]);
  paths.push([
    [m1, B], [m1, 1, 0.35], [m2, 1, 0.35], [m2, 0, 0.32], // m: last leg
    [e0, 0, 0.32], [e0, 1, 0.4], [e1, 1, 0.25], [e1, 0.5, 0.25], // e: over the top
    [e0, 0.5, 0.25], [e0, 0, 0.25], [r0, 0, 0.32], [r0, T], // e: bar and tail, r: up
  ]);
  paths.push([[r0, T], [r0, B]]);
  paths.push([[r0, B], [r0, 1, 0.36], [exitX, 1]]);
  return { paths, extent: r0 + 0.62 };
}

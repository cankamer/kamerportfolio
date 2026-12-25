// The loom owns the eight wires: it builds them from the page layout, sends signals along them and
// hands the visible parts to the renderer. The wires themselves never move.

import { kamer, sample, RIBBON } from './path.js';
import { WireGL, STRIDE, rgb } from './gl.js';

// Pin number -> insulation colour, in the order Kamer chose: grey, white, black, brown, red, orange,
// green, blue from pin 8 down to pin 1.
// `metal` is what shows where the insulation is stripped, `flash` is a signal running through.
export const WIRES = {
  1: { color: '#2263ad', metal: '#dfe6e8', emit: '#dfe8ea', flash: '#ff8a3a' },
  2: { color: '#1a7f45', metal: '#efe9de', emit: '#ffffff', flash: '#ffc04a' },
  3: { color: '#f07d22', metal: '#ffd0a0', emit: '#ff8a2a', flash: '#ffffff' },
  4: { color: '#c9302a', metal: '#8f999d', emit: '#ffd23f', flash: '#ffffff' },
  5: { color: '#6f4527', metal: '#e8b659', emit: '#dfe8ea', flash: '#ffffff' },
  6: { color: '#1a1e20', metal: '#d4e6f7', emit: '#57aaff', flash: '#7cc4ff' },
  7: { color: '#f4f3ee', metal: '#ece6ff', emit: '#ffffff', flash: '#ff7a1c' },
  8: { color: '#838c90', metal: '#8f999d', emit: '#dfe8ea', flash: '#ffffff' },
};
export const PINS = [1, 2, 3, 4, 5, 6, 7, 8];

const STEP = 6;
const CHUNK = 32;
const PAD = 220;

export class Loom {
  constructor(canvas, { reduced = false } = {}) {
    this.gl = new WireGL(canvas);
    this.canvas = canvas;
    this.reduced = reduced;
    this.strands = {};
    this.live = new Map();
    this.liveVerts = new Float32Array(4096 * STRIDE);
    this.dirty = true;
    this.time = 0;
    this.lastScroll = -1;
    this.intro = reduced ? 1 : 0;
    this.noPulse = new Float32Array(12);
    this.white = [1, 1, 1];
  }

  resize() {
    const w = document.documentElement.clientWidth;
    const h = window.innerHeight + PAD * 2;
    // keep the buffer under ~5.5 megapixels: sharp on phones, affordable on 4K laptops
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(5.5e6 / (w * h)));
    this.gl.resize(w, h, Math.max(1, dpr));
    this.dirty = true;
  }

  /**
   * @param {{name:{x:number,base:number,u:number,top:number,exit:number,down:number},
   *   half:number, routes:Record<number, object[]>}} plan
   */
  build(plan) {
    const old = this.strands;
    const { name, half } = plan;
    const word = kamer({ top: (name.base - name.top) / name.u, exitX: (name.exit - name.x) / name.u });
    const toPx = (v, i, arr, drop) => [name.x + v[0] * name.u, name.base - v[1] * name.u, (v[2] || 0) * name.u];
    const flips = word.paths.length - 1;
    const lastSign = flips % 2 ? -1 : 1;
    const gapS = (RIBBON * name.u) / 8;
    const sub = word.paths.map((p, i) => {
      const px = p.map((v) => toPx(v));
      if (i === flips) {
        // the r's arm runs off the screen and the cable comes back in beside the pinout
        const y = px[px.length - 1][1];
        px[px.length - 1] = [name.exit, y, 60];
        px.push([name.exit, name.enter, 60], [name.bundle, name.enter, name.bend], [name.bundle, name.down]);
      }
      return sample(px, Math.min(STEP, Math.max(3, name.u / 26)));
    });

    // how high the cable lies: later strokes on top of earlier ones. Measured along the middle of the
    // ribbon, so all eight wires agree on it and none of them slips over another stroke by itself.
    let mid = 0;
    const height = sub.map((pts) => pts.map((p, i) => (mid += i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0)));
    for (const h of height) h.forEach((v, i) => { h[i] = 0.1 + 0.6 * (v / mid); });

    let total = 0;
    const strands = {};
    for (const pin of PINS) {
      const off = lastSign * (pin - 4.5) * gapS;
      const st = { pin, pieces: [], tags: {}, pulses: [], head: old[pin]?.head ?? 0, color: rgb(WIRES[pin].color), metal: rgb(WIRES[pin].metal), flash: rgb(WIRES[pin].flash), emit: old[pin]?.emit ?? rgb(WIRES[pin].emit), emitPower: old[pin]?.emitPower ?? 1 };
      let s = 0;
      sub.forEach((pts, i) => {
        const sg = i % 2 ? -1 : 1;
        const o = off * sg;
        const out = [];
        let px = null;
        for (const [at, p] of pts.entries()) {
          const nx = -p.ty;
          const ny = p.tx;
          const x = p.x + nx * o;
          const y = p.y + ny * o;
          if (px) s += Math.hypot(x - px.x, y - px.y);
          px = { x, y, nx, ny, s, z: height[i][at], hw: gapS * 0.53, m: 0, bend: 0 };
          out.push(px);
        }
        // the ribbon rounds over at a fold
        const s0 = out[0].s;
        const s1 = out[out.length - 1].s;
        const d = gapS * 1.1;
        for (const q of out) {
          if (i > 0) q.bend = -0.9 * Math.max(0, 1 - (q.s - s0) / d) ** 2;
          if (i < flips) q.bend += Math.max(0, 1 - (s1 - q.s) / d) ** 2 * 0.9;
        }
        st.pieces.push(out);
      });
      st.nameEnd = s;
      if (pin === 4) this.nameLen = s;
      // continue with this wire's own route through the page
      const last = st.pieces[st.pieces.length - 1];
      const end = last[last.length - 1];
      const thin = gapS * 0.53;
      const route = [{ x: end.x, y: end.y, w: thin }, ...plan.routes[pin].map((v, i) => (i ? v : { ...v, w: thin }))];
      let cur = last;
      let verts = [];
      const flush = (list, join) => {
        if (list.length < 2) return;
        const pts = sample(list.map((v) => [v.x, v.y, v.r || 0]), STEP);
        let prev = join ? cur[cur.length - 1] : null;
        if (!join) {
          cur = [];
          st.pieces.push(cur);
        }
        pts.forEach((p, i) => {
          if (join && i === 0) return;
          const v = list[p.k];
          if (prev) s += Math.hypot(p.x - prev.x, p.y - prev.y);
          const q = { x: p.x, y: p.y, nx: -p.ty, ny: p.tx, s, z: v.z ?? 0.7, hw: v.w ?? half, m: v.m ?? 0, bend: 0 };
          cur.push(q);
          prev = q;
        });
        // remember where the tagged vertices ended up
        list.forEach((v) => {
          if (!v.tag) return;
          let best = 1e9;
          for (const q of cur) {
            const d = Math.hypot(q.x - v.x, q.y - v.y);
            if (d < best) {
              best = d;
              st.tags[v.tag] = q.s;
            }
          }
        });
      };
      let join = true;
      route.forEach((v, i) => {
        verts.push(v);
        if (v.gap || i === route.length - 1) {
          flush(verts, join);
          join = false;
          verts = [];
        }
      });
      st.length = s;
      total += st.pieces.reduce((a, p) => a + p.length, 0);
      strands[pin] = st;
    }

    // the cable as a whole also throws a shadow, so one letter stroke lies visibly on top of another
    let rc = 0;
    let rs = 0;
    const soft = Math.max(5, name.u * 0.075);
    const R = new Float32Array((sub.reduce((k, p) => k + p.length, 0) + sub.length * 2) * 2 * STRIDE);
    this.bodies = sub.map((pts, n) => {
      const from = rc;
      const put = (p, along, fade, i) => {
        const x = p.x + p.tx * along;
        const y = p.y + p.ty * along;
        for (let k = 0; k < 2; k++) R.set([x, y, -p.ty, p.tx, k ? 1 : -1, rs, height[n][i], gapS * 4 + soft, 0, fade], rc++ * STRIDE);
      };
      let prev = null;
      let cut = false;
      put(pts[0], -soft, 0, 0);
      for (const [i, p] of pts.entries()) {
        if (prev && prev.x > name.exit - 4) { // only the letters; past the edge every wire has its own shadow
          cut = true;
          break;
        }
        if (prev) rs += Math.hypot(p.x - prev.x, p.y - prev.y);
        prev = p;
        put(p, 0, 1, i);
      }
      if (!cut) put(prev, soft, 0, pts.length - 1);
      return [from, rc];
    });
    this.bodyCore = (gapS * 4) / (gapS * 4 + soft);
    this.bodyBottom = Math.max(name.enter, name.down) + 40;
    this.gl.uploadBody(R, rc);

    // one big buffer, two vertices per point
    const V = new Float32Array(total * 2 * STRIDE);
    this.px = new Float32Array(total);
    this.py = new Float32Array(total);
    this.sAt = new Float32Array(total);
    let c = 0;
    for (const pin of PINS) {
      const st = strands[pin];
      st.chunks = [];
      st.front = [];
      let ymax = -1e9;
      for (const piece of st.pieces) {
        // smooth width changes
        for (let i = 1; i < piece.length; i++) piece[i].hw = piece[i - 1].hw + Math.max(-0.12, Math.min(0.12, piece[i].hw - piece[i - 1].hw));
        // ease height changes both ways, so a wire never throws a shadow on itself
        for (let i = 1; i < piece.length; i++) piece[i].z = Math.max(piece[i].z, piece[i - 1].z - 0.004);
        for (let i = piece.length - 2; i >= 0; i--) piece[i].z = Math.max(piece[i].z, piece[i + 1].z - 0.004);
        const a = c;
        for (const q of piece) {
          const z = q.z;
          const zz = Math.min(0.98, z + pin * 0.0006);
          for (let k = 0; k < 2; k++) V.set([q.x, q.y, q.nx, q.ny, k ? 1 : -1, q.s, zz, q.hw, q.m, q.bend], (c * 2 + k) * STRIDE);
          this.px[c] = q.x;
          this.py[c] = q.y;
          this.sAt[c] = q.s;
          if (q.y > ymax + 8) {
            ymax = q.y;
            st.front.push([ymax, q.s]);
          } else if (st.front.length) st.front[st.front.length - 1][1] = q.s;
          c++;
        }
        for (let i = a; i < c - 1; i += CHUNK) {
          const j = Math.min(c - 1, i + CHUNK);
          let y0 = 1e9;
          let y1 = -1e9;
          for (let k = i; k <= j; k++) {
            y0 = Math.min(y0, this.py[k]);
            y1 = Math.max(y1, this.py[k]);
          }
          st.chunks.push({ a: i, b: j + 1, y0: y0 - 60, y1: y1 + 60, first: i === a, last: j === c - 1 });
        }
      }
    }
    this.strands = strands;
    this.count = c;
    this.gl.uploadFixed(V);
    this.dirty = true;
  }

  /** Send a flash of light along a wire. from/to accept a tag name or an arc length. */
  pulse(pin, { from = null, to = null, speed = 900, len = 90, amp = 0.95, done = null } = {}) {
    const st = this.strands[pin];
    if (!st) return;
    const at = (v, d) => (typeof v === 'string' ? st.tags[v] ?? d : v ?? d);
    const a = at(from, 0);
    const b = at(to, st.length);
    if (this.reduced) {
      done?.();
      return;
    }
    if (st.pulses.length > 2) st.pulses.shift();
    st.pulses.push({ s: a, end: b, speed, len, amp, done, dir: Math.sign(b - a) || 1 });
    this.dirty = true;
  }

  setLive(key, line) {
    if (line) this.live.set(key, line);
    else this.live.delete(key);
    this.dirty = true;
  }

  tagPoint(pin, tag) {
    const st = this.strands[pin];
    const s = st?.tags[tag];
    if (s == null) return null;
    let best = -1;
    let bd = 1e9;
    for (const ch of st.chunks) {
      for (let i = ch.a; i < ch.b; i++) {
        const d = Math.abs(this.sAt[i] - s);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    return { x: this.px[best], y: this.py[best] };
  }

  frame(now, dt) {
    if (!this.count) return;
    this.time = now / 1000;
    const scroll = window.scrollY;
    const vh = window.innerHeight;
    const top = scroll - PAD;
    const bot = scroll + vh + PAD;
    const scrolled = scroll !== this.lastScroll;
    this.lastScroll = scroll;

    // --- how far each wire has been pulled into the page
    let growing = false;
    const front = scroll + vh * 0.94;
    for (const pin of PINS) {
      const st = this.strands[pin];
      if (this.reduced) {
        st.head = 1e9;
        continue;
      }
      let goal = st.nameEnd;
      if (this.intro >= 1) {
        for (const [y, s] of st.front) {
          if (y > front) break;
          goal = Math.max(goal, s);
        }
        if (front > document.documentElement.scrollHeight - 60) goal = st.length;
      } else {
        const t = Math.max(0, Math.min(1, this.introT ?? 0));
        goal = st.nameEnd * t;
        st.head = goal;
        growing = true;
      }
      if (goal - st.head > 0.5) {
        growing = true;
        st.head = Math.min(goal, st.head + Math.max(1500, (goal - st.head) * 5) * dt);
      }
    }

    // --- the stretches that are on screen
    const ranges = {};
    for (const pin of PINS) {
      const st = this.strands[pin];
      const vis = [];
      for (const ch of st.chunks) {
        if (ch.y1 < top || ch.y0 > bot || this.sAt[ch.a] > st.head) continue;
        const l = vis[vis.length - 1];
        if (l && !ch.first && l[1] === ch.a + 1) l[1] = ch.b;
        else vis.push([ch.a, ch.b, ch.first]);
      }
      ranges[pin] = vis;
    }

    // --- pulses
    let pulsing = false;
    for (const pin of PINS) {
      const st = this.strands[pin];
      for (const q of st.pulses) q.s += q.dir * q.speed * dt;
      st.pulses = st.pulses.filter((q) => {
        const over = (q.end - q.s) * q.dir <= 0;
        if (over && q.done) {
          q.done();
          q.done = null;
        }
        return (q.end + q.len * 4 * q.dir - q.s) * q.dir > 0 && !(over && q.cut);
      });
      if (st.pulses.length) pulsing = true;
    }

    const animLive = [...this.live.values()].some((l) => l.moving && l.y1 > top && l.y0 < bot);
    if (!(scrolled || growing || pulsing || animLive || this.dirty)) return;
    this.dirty = false;

    // --- draw
    const items = [];
    for (const pin of PINS) {
      const st = this.strands[pin];
      const pl = new Float32Array(12);
      st.pulses.slice(0, 3).forEach((q, i) => {
        const fade = Math.max(0, Math.min(1, 1 - ((q.s - q.end) * q.dir) / (q.len * 3)));
        pl.set([q.s, q.len, q.amp * fade, 0], i * 4);
      });
      items.push({ set: 'fixed', base: pin > 1 ? 0.7 + pin * 0.0006 : 0, ranges: ranges[pin].map(([a, b]) => [a * 2, b * 2]), color: st.color, metal: st.metal, emit: st.emit, emitPower: st.emitPower, flash: st.flash, head: st.head > st.length - 1 ? 1e9 : st.head, pulses: pl, shadow: 0.2 });
    }
    if (top < this.bodyBottom) items.push({ set: 'body', ranges: this.bodies, shadow: 0.38, core: this.bodyCore, head: this.strands[4].head });
    let n = 0;
    for (const l of this.live.values()) {
      if (l.y1 < top || l.y0 > bot || l.pts.length < 4) continue;
      const a = n;
      n = this.pushLive(l, n);
      items.push({ set: 'live', ranges: [[a, n]], color: l.color, metal: l.metal ?? l.color, emit: l.emit ?? l.color, emitPower: 1, flash: l.flash ?? this.white, head: 1e9, pulses: l.pulses ?? this.noPulse, shadow: l.shadow ?? 0.24 });
    }
    if (n) this.gl.uploadLive(this.liveVerts, n);
    this.canvas.style.transform = `translate3d(0,${top}px,0)`;
    this.gl.draw(0, top, items, this.time);
  }

  pushLive(l, n) {
    const { pts, hw, z = 0.6, m = 0 } = l;
    const c = pts.length / 2;
    if ((n + c * 2) * STRIDE > this.liveVerts.length) {
      const bigger = new Float32Array((n + c * 2) * STRIDE * 2);
      bigger.set(this.liveVerts);
      this.liveVerts = bigger;
    }
    const V = this.liveVerts;
    let s = 0;
    for (let i = 0; i < c; i++) {
      const i0 = Math.max(0, i - 1) * 2;
      const i1 = Math.min(c - 1, i + 1) * 2;
      let tx = pts[i1] - pts[i0];
      let ty = pts[i1 + 1] - pts[i0 + 1];
      const L = Math.hypot(tx, ty) || 1;
      tx /= L;
      ty /= L;
      if (i) s += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      for (let k = 0; k < 2; k++) {
        const o = n * STRIDE;
        V[o] = pts[i * 2];
        V[o + 1] = pts[i * 2 + 1];
        V[o + 2] = -ty;
        V[o + 3] = tx;
        V[o + 4] = k ? 1 : -1;
        V[o + 5] = s;
        V[o + 6] = z;
        V[o + 7] = hw;
        V[o + 8] = m;
        V[o + 9] = 0;
        n++;
      }
    }
    return n;
  }
}

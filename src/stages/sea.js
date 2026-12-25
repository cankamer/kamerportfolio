// 6 · CASMarine. The vehicle lights up whatever the pointer is on.
import { $, clamp, lerp, watch } from './util.js';

const FRAMES = 21; // the vehicle seen from right to left, 5 degrees apart

/** The light in the water between the vehicle and the reef: bright at the lamp, soft at the edges. */
function beam() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const d = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x + 0.5) / 256;
      const v = Math.abs((y + 0.5) / 128 - 1) / (0.05 + 0.95 * u);
      const edge = v < 1 ? (1 - v * v) ** 1.6 : 0;
      d.data.set([214, 240, 250, 255 * 0.5 * edge * (1 - u) ** 1.25 * Math.min(1, u * 14)], (y * 256 + x) * 4);
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

export function sea(app) {
  const root = $('#sea');
  const cv = $('.sea-view', root);
  const ctx = cv.getContext('2d');
  const rov = $('.rov', root);
  const seen = watch(root);
  const cone = beam();
  const mask = document.createElement('canvas');
  const mctx = mask.getContext('2d');
  const dim = document.createElement('canvas'); // the reef without the lamp, in its final size
  const lit = document.createElement('canvas'); // the same reef with the lamp on it
  let ready = 0;
  let W = 0;
  let H = 0;
  let S = 1;
  let x0 = 0;
  let y0 = 0;
  const lamp = { x: 0.66, y: 0.7, tx: 0.66, ty: 0.7 };
  const sub = { x: 0.3, y: 0.3, yaw: 0 };
  const packets = new Float32Array(12);
  const snow = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() }));

  const cover = (c, w, h) => {
    const s = Math.max(w / c.naturalWidth, h / c.naturalHeight);
    return [(w - c.naturalWidth * s) * 0.56, h - c.naturalHeight * s, c.naturalWidth * s, c.naturalHeight * s];
  };

  /** Both pictures are scaled and darkened once per page size, not on every frame. */
  function prepare() {
    if (ready < 2 || !W) return;
    const w = cv.width;
    const h = cv.height;
    for (const [c, src] of [[dim, dark], [lit, bright]]) {
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, ...cover(src, w, h));
      // the sea floor runs out into the dark blue of the section below it
      const down = g.createLinearGradient(0, h * 0.74, 0, h);
      down.addColorStop(0, 'rgba(5,42,80,0)');
      down.addColorStop(1, 'rgba(5,42,80,1)');
      g.fillStyle = down;
      g.fillRect(0, h * 0.74, w, h);
    }
  }

  const load = (src) => {
    const img = new Image();
    img.onload = () => {
      ready++;
      prepare();
    };
    img.src = src;
    return img;
  };
  const dark = load('./media/reef.webp');
  const bright = load('./media/reef-lit.webp');

  const aim = (e) => {
    const r = root.getBoundingClientRect();
    lamp.tx = clamp((e.clientX - r.left) / r.width, 0.02, 0.98);
    lamp.ty = clamp((e.clientY - r.top) / r.height, 0.06, 0.96);
  };
  root.addEventListener('pointermove', aim, { passive: true });
  root.addEventListener('pointerdown', aim, { passive: true });

  return {
    layout(plan) {
      const r = root.getBoundingClientRect();
      W = r.width;
      H = r.height;
      x0 = r.left;
      y0 = r.top + scrollY;
      S = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(3.4e6 / (W * H))));
      cv.width = mask.width = Math.round(W * S);
      cv.height = mask.height = Math.round(H * S);
      this.plan = plan;
      this.drawn = false;
      prepare();
    },
    frame(now, dt) {
      if (ready < 2 || !W || (!seen.seen && this.drawn)) return;
      this.drawn = true;
      const t = now / 1000;
      const e = 1 - Math.exp(-dt * 7);
      lamp.x = lerp(lamp.x, lamp.tx, e);
      lamp.y = lerp(lamp.y, lamp.ty, e);
      const w = cv.width;
      const h = cv.height;
      const lx = lamp.x * w;
      const ly = lamp.y * h;
      const R = Math.min(w, h * 1.5) * 0.27;

      ctx.drawImage(dim, 0, 0);

      // the vehicle keeps to the side of whatever it is looking at
      const rw = rov.offsetWidth;
      const rh = rov.offsetHeight;
      const side = lamp.x > 0.5 ? -1 : 1;
      const gx = clamp(lamp.x + side * (0.2 + (rw / W) * 0.55), (rw * 0.55) / W, 1 - (rw * 0.55) / W);
      const gy = clamp(lamp.y - 0.28, 0.26, 0.6);
      const k = 1 - Math.exp(-dt * 1.7);
      sub.x = lerp(sub.x, gx, k);
      sub.y = lerp(sub.y, gy, k);
      const want = clamp((lamp.x - sub.x) * 5, -1, 1);
      sub.yaw = lerp(sub.yaw, want, 1 - Math.exp(-dt * 3));
      const sx = sub.x * w;
      const sy = sub.y * h;

      // the lit part of the reef
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, w, h);
      const m = mctx.createRadialGradient(lx, ly, 0, lx, ly, R);
      m.addColorStop(0, '#000');
      m.addColorStop(0.5, 'rgba(0,0,0,.94)');
      m.addColorStop(0.78, 'rgba(0,0,0,.42)');
      m.addColorStop(1, 'transparent');
      mctx.fillStyle = m;
      mctx.fillRect(0, 0, w, h);
      mctx.globalCompositeOperation = 'source-in';
      mctx.drawImage(lit, 0, 0);
      ctx.drawImage(mask, 0, 0);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(ly - sy, lx - sx));
      ctx.scale(Math.hypot(lx - sx, ly - sy) * 1.12, R * 0.92);
      ctx.drawImage(cone, 0, -1, 1, 2);
      ctx.restore();

      // drifting particles
      ctx.fillStyle = '#eafaff';
      for (const p of snow) {
        if (!app.reduced) {
          p.y += dt * 0.012 * p.z;
          p.x += Math.sin(t * 0.5 + p.z * 9) * dt * 0.006;
          if (p.y > 1) p.y = 0;
        }
        const d = Math.hypot(p.x * w - lx, p.y * h - ly) / R;
        ctx.globalAlpha = 0.12 + 0.5 * Math.max(0, 1 - d) * p.z;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.z * 1.5 * S, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // turntable of the real vehicle: the first frame looks right, the last one left
      const f = clamp(Math.round((FRAMES - 1) * (0.5 - sub.yaw * 0.5)), 0, FRAMES - 1);
      rov.style.backgroundPosition = `${((f % 7) / 6) * 100}% ${Math.floor(f / 7) * 50}%`;
      rov.style.transform = `translate(${sub.x * W - rw / 2}px, ${sub.y * H - rh / 2}px) rotate(${sub.yaw * 5}deg)`;

      if (app.loom && this.plan) {
        // from one fixed point on the surface, straight down at both ends
        const topX = x0 + sub.x * W;
        const topY = y0 + sub.y * H - rh * 0.44;
        const ax = x0 + W / 2;
        const ay = y0;
        const pull = Math.max(24, (topY - ay) * 0.55);
        const pts = [];
        for (let i = 0; i <= 44; i++) {
          const q = i / 44;
          const u = 1 - q;
          const a = u * u * u + 3 * u * u * q;
          pts.push(a * ax + (1 - a) * topX, u * u * u * ay + 3 * u * u * q * (ay + pull) + 3 * u * q * q * (topY - pull) + q * q * q * topY);
        }
        // three packets on their way down
        let len = 0;
        for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
        for (let i = 0; i < 3; i++) {
          packets[i * 4] = ((t * 420) / len + i / 3) % 1 * len;
          packets[i * 4 + 1] = 16;
          packets[i * 4 + 2] = app.reduced ? 0 : 1;
        }
        app.loom.setLive('tether', { pts, hw: this.plan.meta.half * 0.72, color: app.loom.strands[6].color, flash: [1, 0.48, 0.1], pulses: packets, z: 0.76, moving: true, y0, y1: y0 + H, shadow: 0.16 });
      }
    },
  };
}

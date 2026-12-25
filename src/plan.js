// Reads the page layout and turns it into routes for the eight wires.

import { PINS } from './wire/loom.js';

const el = (n) => document.querySelector(`[data-a="${n}"]`);
export const box = (n) => {
  const e = typeof n === 'string' ? el(n) || document.getElementById(n) : n;
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, r: r.right, b: r.bottom + scrollY, cx: r.left + r.width / 2, cy: r.top + scrollY + r.height / 2 };
};

export function makePlan() {
  const W = document.documentElement.clientWidth;
  const css = getComputedStyle(document.documentElement);
  const probe = document.querySelector('.band');
  const G = probe.getBoundingClientRect().left;
  const pad = parseFloat(getComputedStyle(probe).paddingLeft);
  const narrow = W <= 1000;
  const phone = W <= 700;
  const pitch = Math.max(3.4, Math.min(9.4, (G - 12) / 9.4));
  const half = pitch * 0.53;
  const gx = (pin) => G / 2 + (4.5 - pin) * pitch;

  // --- the name
  const word = box('word');
  const hero = box(document.getElementById('hero'));
  const facts = box(document.querySelector('.hero-facts'));
  const right = W - Math.max(phone ? 17 : 30, W * 0.036);
  // the word is 7.1 x-heights wide and always stays on one line
  const x0 = phone ? 12 : pad;
  let u = (W - x0 - (phone ? 6 : 0)) / 7.28;
  if (!phone) u = Math.max(70, Math.min(u, 225, (word.h - 40) / 1.34));
  const x = x0 + 0.16 * u;
  const base = phone ? word.y + word.h - 0.3 * u : facts.y - 0.16 * u - Math.max(26, (word.h - 1.32 * u) * 0.32);
  const name = { x, base, u, top: hero.y - 60, exit: W + 120, enter: box('work').y + (phone ? 24 : 46), bundle: right - 0.16 * u, bend: 0.16 * u + (phone ? 14 : 30), down: box('row8').y - 60 };

  // --- the overview: the rule under a row is made of the wires that belong to it
  const R = phone ? 12 : 24;
  const routes = {};
  for (const row of [[8], [7], [6, 5], [4, 3, 2, 1]]) {
    const y0 = box(`row${row[0]}`).y;
    row.forEach((pin, i) => {
      const y = y0 + i * pitch;
      routes[pin] = [
        { x: 0, y, r: R + i * pitch, bundle: true },
        { x: gx(pin), y, r: R + (row.length - 1 - i) * pitch, tag: 'row' },
      ];
    });
  }

  // --- each wire leaves the harness for its own section
  const out = (pin, verts) => {
    const y0 = verts[0].y;
    const y1 = verts[verts.length - 1].y;
    routes[pin].push({ x: gx(pin), y: y0, r: R, z: 0.77, tag: 'out' }, ...verts.map((v) => ({ z: 0.77, ...v })), { x: gx(pin), y: y1, r: R, tag: 'in' });
  };
  const far = W + 60;
  const specTop = (n) => box(`spec${n}`).y;

  // 8: a frame around the photo and the introduction
  {
    const y = box('me').y;
    const yb = box('about').b - (phone ? 24 : 40);
    const xr = W - pad * 0.45;
    const r = phone ? 16 : 40;
    out(8, [{ x: xr, y, r, tag: 'a' }, { x: xr, y: yb, r, tag: 'b' }]);
  }

  // 7: the line that connects the company and the accountant, behind the picture of the site
  {
    const y = box('side1').y;
    const xr = W - pad * 0.45;
    const r = phone ? 16 : 40;
    out(7, [{ x: xr, y, r }, { x: xr, y: narrow ? box('side2').y : specTop(7), r }]);
  }

  // 6: the surface of the sea, then the sea floor
  {
    const s = box('sea');
    out(6, [{ x: G + 40, y: s.y, tag: 'sea' }, { x: far, y: s.y, r: 20 }, { x: far, y: specTop(6), r: 20 }]);
  }

  // 5: 45 degree corners like a real trace; it runs under the board and out again
  {
    const p = box('pcb');
    const y = p.cy;
    const y0 = p.y + p.h * 0.12;
    const yb = specTop(5);
    const x1 = Math.max(box('stm32').x + (phone ? 6 : 30), p.x + p.w * 0.13 - (y - y0));
    const x2 = Math.min(p.cx, x1 + (y - y0));
    const y1 = y - (x2 - x1);
    const back = narrow ? p.b + 6 : yb;
    out(5, [{ x: x1, y: y0, r: 3 }, { x: x1, y: y1, r: 3 }, { x: x2, y, r: 3 }, { x: p.cx, y, r: 3, tag: 'chip' }, { x: p.cx, y: back - 40, r: 3 }, { x: p.cx - 40, y: back, r: 3 }]);
  }

  // 4 to 1: every project's rule is a wire. They gather at the right edge and come back as one flat cable
  {
    const yb = box('projects').b - (phone ? 24 : 40);
    const edge = W - (pad - 3 * pitch) / 2;
    [4, 3, 2, 1].forEach((pin, i) => {
      const x = edge - (3 - i) * pitch;
      out(pin, [{ x, y: box(`p${pin}`).y, r: R, z: 0.735 }, { x, y: yb - (3 - i) * pitch, r: R + i * pitch }]);
      routes[pin][routes[pin].length - 1].r = R + (3 - i) * pitch;
    });
  }

  // --- everything comes together again at the plug
  const dock = box('dock');
  const cy = dock.y + dock.h * 0.5;
  const joinX = Math.round(G + pad * 0.6);
  for (const pin of PINS) {
    routes[pin].push({ x: gx(pin), y: cy + (pin - 4.5) * pitch, r: 24 + (pin - 0.5) * pitch }, { x: joinX, y: cy + (pin - 4.5) * pitch, tag: 'join' });
  }
  return { name, half, routes, meta: { W, G, pad, pitch, gx, narrow, phone, dock, cy, joinX, half, css } };
}

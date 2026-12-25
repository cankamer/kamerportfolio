// 5 · STM32 board. The real layers from the design file, stacked with CSS transforms.
import { $, $$, clamp, lerp, watch } from './util.js';

const W = 356;
const H = 357;
// component outlines measured in the design file: x0, y0, x1, y1
const PARTS = [
  ['ic', 150.7, 149.8, 213, 212.1], ['reg', 114, 10, 147, 50], ['usb', 64, 5, 100, 49],
  ['sw', 252.2, 300.4, 299.8, 332.5], ['sw', 251.6, 40.9, 299.2, 73], ['sw', 251.3, 5.3, 298.9, 37.5], ['cap', 131, 164.8, 145.6, 182.8],
  ...`307.9 302.9 315.9 318.1,249.3 81.7 264.4 89.7,81.6 105.1 96.8 113.1,81.8 117.1 97 125.1,105.4 202.2 120.6 210.2,105 214.2 120.2 222.2,112.6 174.2 127.7 182.3,130.5 197.2 145.7 205.5,161.7 132.7 170 147.8,159.9 214.3 168.2 229.5,135.4 67.7 143.6 82.9,101.8 67.9 110.1 83.1,114.4 67.9 122.7 83.1,124.6 68.1 132.9 83.3,305.1 219.5 320.3 227.6,45.1 61.3 53.1 76.5,160 61.3 168.1 76.5,84.4 214.4 100.1 223.1,84.2 201.8 99.9 210.6,110.5 141.7 126.2 150.4,110.1 130.5 125.8 139.2,110.7 119.7 126.4 128.4,159.7 33.5 168.4 49.2,44.7 40.1 53.5 55.8,129.9 154.1 145.1 162.4,130.7 185.8 145.9 194.1,130.1 120.1 145.3 128.1,24.3 118.9 39.5 126.9,24.8 94.9 39.9 102.9,267.2 81.7 282.4 89.7,305.5 178.2 320.7 186.2,129.9 141.4 145.1 149.5,130.3 130.8 145.5 138.9,286.4 81.6 301.6 89.9,275 142.1 290.2 150.4,195.2 214.3 203.5 229.5,169.5 214.3 177.8 229.5`
    .split(',').map((r, i) => [i % 3 ? 'cap' : 'res', ...r.split(' ').map(Number)]),
];
const CONN = {
  j1: [327, 55, 356, 106], j6: [327, 108, 356, 161], j5: [326, 170, 355, 222], j4: [326, 230, 355, 283],
  j2: [164, 327, 216, 356], j7: [46, 327, 98, 356], j3: [0, 170, 29, 222], j8: [182, 2, 235, 28],
};
const LAYERS = ['bottom', 'core', 'top', 'pads', 'silk', 'parts'];

export function board(app) {
  const root = $('#board');
  const room = $('.pcb-room', root);
  const pcb = $('.pcb', root);
  const lift = $('#lift');
  const list = $('#conns');
  const at = ([x0, y0, x1, y1]) => `left:${(x0 / W) * 100}%;top:${(y0 / H) * 100}%;width:${((x1 - x0) / W) * 100}%;height:${((y1 - y0) / H) * 100}%`;
  const ly = {};
  const tags = [];
  const tagBox = $('.tags', root);
  const side = $('.board-side', root);
  for (const n of LAYERS) {
    const d = document.createElement('div');
    d.className = `ly ${n}`;
    if (n !== 'core' && n !== 'parts') {
      const img = new Image();
      img.src = `./pcb/${n}.svg`;
      img.alt = '';
      img.loading = 'lazy';
      d.append(img);
    }
    if (n === 'parts') {
      d.innerHTML = PARTS.map(([k, ...b]) => `<i class="part ${k}" style="${at(b)}"></i>`).join('')
        + Object.entries(CONN).map(([k, b]) => `<i class="part jst" data-j="${k}" style="${at(b)}"></i>`).join('');
    }
    if (n !== 'pads') {
      // an invisible point on the layer's corner; the name itself stays upright beside it
      const point = document.createElement('i');
      point.className = 'corner';
      d.append(point);
      const s = document.createElement('span');
      s.dataset.t = `5.l.${n}`;
      tagBox.append(s);
      tags.push([point, s]);
    }
    ly[n] = d;
    pcb.append(d);
  }

  let picked = '';
  const pick = (j, fromList) => {
    picked = picked === j && fromList ? '' : j;
    $$('[data-j]', root).forEach((e) => e.classList.toggle('on', e.dataset.j === picked));
    $$('button', list).forEach((e) => e.setAttribute('aria-pressed', e.dataset.j === picked));
    if (picked) {
      app.loom?.pulse(5, { from: 'out', to: 'in', speed: 1700, len: 120 });
    }
  };
  function text() {
    for (const [, e] of tags) e.textContent = app.t(e.dataset.t);
    list.replaceChildren(...Object.keys(CONN).sort().map((j) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.j = j;
      b.setAttribute('aria-pressed', j === picked);
      b.classList.toggle('on', j === picked);
      const n = document.createElement('b');
      n.textContent = j.toUpperCase();
      const s = document.createElement('span');
      s.textContent = app.t(`5.${j}`);
      b.append(n, s);
      b.addEventListener('click', () => pick(j, true));
      li.append(b);
      return li;
    }));
  }
  text();
  pcb.addEventListener('click', (e) => e.target.dataset.j && pick(e.target.dataset.j, true));

  let goal = 0;
  let cur = -1;
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  const slide = () => {
    goal = lift.value / 100;
    lift.style.setProperty('--v', goal);
  };
  const seen = watch(room, () => {
    lift.value = 62;
    slide();
  });
  lift.addEventListener('input', slide);
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = room.getBoundingClientRect();
    tx = clamp((e.clientX - r.left) / r.width - 0.5, -0.6, 0.9);
    ty = clamp((e.clientY - r.top) / r.height - 0.5, -0.6, 0.6);
  }, { passive: true });

  return {
    text,
    layout() { cur = -1; },
    frame(now, dt) {
      if (!seen.seen && cur >= 0) return;
      const k = app.reduced ? 1 : 1 - Math.exp(-dt * 4.5);
      const next = lerp(Math.max(0, cur), goal, k);
      px = lerp(px, tx, k);
      py = lerp(py, ty, k);
      if (cur >= 0 && Math.abs(next - cur) < 1e-4 && Math.abs(px - tx) + Math.abs(py - ty) < 1e-3) return;
      cur = next;
      const size = pcb.offsetWidth;
      const narrow = room.offsetWidth < 440;
      const open = Math.min(1, cur * 1.7);
      pcb.style.transform = `rotateX(${open * 54 - py * 7 * open}deg) rotateZ(${open * -34 + px * 12 * open}deg) scale(${lerp(1.2, narrow ? 0.72 : 0.85, open)})`;
      const beside = side.offsetTop < room.offsetTop + room.offsetHeight / 2; // the list stands next to the board
      pcb.style.left = `${open * (narrow ? -13 : beside ? -6 : -10)}%`;
      const gap = cur * size * 0.23;
      LAYERS.forEach((n, i) => {
        const lvl = { bottom: -1.6, core: -0.8, top: 0, pads: 0.04, silk: 0.8, parts: 1.5 }[n];
        ly[n].style.transform = `translateZ(${lvl * gap + i * 0.6}px)`;
      });
      const o = clamp((cur - 0.3) * 5, 0, 1);
      tagBox.style.opacity = o;
      if (o) {
        const r = room.getBoundingClientRect();
        const pts = tags.map(([p, e]) => ({ p: p.getBoundingClientRect(), e, w: e.offsetWidth }));
        // names never leave the page, never reach the list and never touch each other
        const end = (beside ? side.getBoundingClientRect().left - 20 : document.documentElement.clientWidth - 14) - r.left;
        const y = pts.map((t) => t.p.top - r.top);
        for (let i = 3; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] - 19);
        for (let i = 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] + 19);
        pts.forEach(({ p, e, w }, i) => { e.style.transform = `translate(${Math.min(p.left - r.left + (narrow ? 6 : 12), end - w)}px, ${y[i]}px) translateY(-50%)`; });
      }
    },
  };
}

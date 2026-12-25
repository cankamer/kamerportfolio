import './style.css';
import { TEXT } from './content.js';
import { Loom } from './wire/loom.js';
import { WireGL } from './wire/gl.js';
import { makePlan } from './plan.js';
import { stages } from './stages/index.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- language: always the device's own; ?lang=en or ?lang=tr is only for sharing a link ---------- */
const asked = new URLSearchParams(location.search).get('lang');
const device = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase();
const app = {
  lang: TEXT[asked] ? asked : device.startsWith('tr') ? 'tr' : 'en',
  t: (k) => TEXT[app.lang][k] ?? TEXT.en[k] ?? '',
  reduced,
  loom: null,
  plan: null,
};

function applyText() {
  document.documentElement.lang = app.lang;
  for (const e of $$('[data-t]')) e.textContent = app.t(e.dataset.t);
  for (const e of $$('[data-c]')) e.setAttribute('content', app.t(e.dataset.c));
  for (const e of $$('[data-alt]')) e.alt = app.t(e.dataset.alt);
  // a Turkish reader sees the Turkish version of the page in the picture
  if (app.lang === 'tr') for (const e of $$('[data-tr-src]')) e.src = e.dataset.trSrc;
  for (const e of $$('[data-label]')) e.setAttribute('aria-label', app.t(e.dataset.label));
  for (const e of $$('[data-cv]')) e.href = `./cv/Kamer-Can-CV-${app.lang}.pdf`;
  document.title = app.t('meta.title');
}
applyText();

/* ---------- wires ---------- */
const canvas = $('#loom');
const wrap = document.createElement('div');
wrap.className = 'loom-wrap';
canvas.replaceWith(wrap);
wrap.append(canvas);
try {
  app.loom = new Loom(canvas, { reduced });
} catch {
  document.documentElement.classList.add('no-gl');
  wrap.remove();
}
const loom = app.loom;

const running = stages.map((make) => make(app)).filter(Boolean);

function rebuild(again = true) {
  const tall = document.body.scrollHeight;
  app.plan = makePlan();
  if (loom) {
    const { routes, name } = app.plan;
    // the first corner of every route sits exactly under its strand in the ribbon
    const gap = (0.32 * name.u) / 8;
    for (const pin of Object.keys(routes)) routes[pin][0].x = name.bundle - (pin - 4.5) * gap;
    loom.resize();
    loom.build(app.plan);
  }
  for (const s of running) s.layout?.(app.plan);
  // a stage may fill in a list and push the rest of the page down: measure once more
  if (again !== false && document.body.scrollHeight !== tall) rebuild(false);
}

let queued = 0;
const queueRebuild = () => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => rebuild());
};

// phones may take the graphics memory back while the page is in the background
if (loom) {
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    loom.gl = new WireGL(canvas);
    rebuild();
  });
}

/* ---------- overview: a light runs along the wires of the row you point at ---------- */
for (const a of $$('.pin')) {
  const ping = () => {
    for (const pin of a.dataset.wires.split(' ')) loom?.pulse(+pin, { from: Math.max(0, (loom.strands[pin].tags.row ?? 0) - innerWidth), to: 'row', speed: 2600, len: 150 });
  };
  a.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && ping());
  a.addEventListener('focus', ping);
}

if (!reduced) document.documentElement.style.scrollBehavior = 'smooth';

/* ---------- run ---------- */
let last = performance.now();
let introStart = 0;
const INTRO = 2100;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3);
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (loom && loom.intro < 1) {
    introStart ||= now;
    const t = (now - introStart) / INTRO;
    loom.introT = inOut(Math.min(1, t));
    if (t >= 1 || scrollY > innerHeight * 0.4) loom.intro = 1;
  }
  for (const s of running) s.frame?.(now, dt);
  loom?.frame(now, dt);
  requestAnimationFrame(tick);
}

document.fonts.ready.then(() => {
  rebuild();
  requestAnimationFrame(tick);
  let w = innerWidth;
  let h = document.body.scrollHeight;
  new ResizeObserver(() => {
    // the address bar on phones changes the height all the time; only real changes count
    if (innerWidth !== w || Math.abs(document.body.scrollHeight - h) > 2) {
      w = innerWidth;
      h = document.body.scrollHeight;
      queueRebuild();
    }
  }).observe(document.body);
});

if (import.meta.env.DEV) window.__app = app;

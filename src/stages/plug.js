// The end of the page: eight loose wires in one plug. Plugging it in copies the address.
import { $, clamp, lerp } from './util.js';
import { LINKS } from '../content.js';

export function plug(app) {
  const dock = $('#dock');
  const el = $('#plug');
  const sock = $('#socket');
  const msg = $('#dock-msg');
  const rows = [...Array(8)].map((_, i) => 20 + i * 19.43);
  // the pins are drawn last, so nothing runs across them
  el.innerHTML = `<svg viewBox="0 0 132 176" aria-hidden="true">
    <path d="M74 14h11v148H74Z" fill="#d5dad8" stroke="#101516" stroke-width="2.4"/>
    <rect x="2" y="3" width="73" height="170" rx="7" fill="#fafaf7" stroke="#101516" stroke-width="2.4"/>
    ${rows.map((y) => `<rect x="17" y="${y - 5}" width="42" height="10" rx="2" fill="#cfd6d4"/><rect x="24" y="${y - 2.2}" width="28" height="4.4" rx="1" fill="#d6a344"/>`).join('')}
    ${rows.map((y) => `<path d="M86.2 ${y - 4}H122l7 2.6v2.8l-7 2.6H86.2Z" fill="#d6a344"/><path d="M86.2 ${y - 4}H122l5 1.9H86.2Z" fill="#f3d48a"/><path d="M86.2 ${y + 2.4}H124l-2 1.6H86.2Z" fill="#9c6f22"/>`).join('')}
  </svg>`;
  sock.innerHTML = `<svg viewBox="0 0 112 200" aria-hidden="true"><rect x="0" y="2" width="110" height="196" rx="8" fill="#14191a"/><path d="M0 14h36v172H0Z" fill="#2a3234"/>${rows.map((y) => `<path d="M0 ${y + 5.6}h23a3 3 0 0 1 3 3v6.8a3 3 0 0 1-3 3H0Z" fill="#070909"/><path d="M9 ${y + 10}h17v4H9Z" fill="#a87c2e"/>`).join('')}<circle class="led" cx="80" cy="30" r="7" fill="#49565a"/></svg>`;
  const led = $('.led', sock);

  let D = null;
  let plan = null;
  let hold = null;
  let done = false;
  let copied = true;
  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let homeX = 0;
  let homeY = 0;
  let inX = 0;
  let inY = 0;
  let PW = 132;
  let PH = 176;

  const say = () => {
    msg.textContent = done ? (copied ? app.t('c.done') : `${app.t('c.done2')} ${LINKS.email}`) : app.t('c.hint');
    led.setAttribute('fill', done ? '#2bd07c' : '#49565a');
  };

  async function connect() {
    if (done) return;
    done = true;
    tx = inX;
    ty = inY;
    try {
      await navigator.clipboard.writeText(LINKS.email);
      copied = true;
    } catch {
      copied = false;
    }
    say();
    if (app.loom) {
      for (let p = 1; p <= 8; p++) app.loom.pulse(p, { from: app.loom.strands[p].length, to: Math.max(0, app.loom.strands[p].length - 2600), speed: 1500 + p * 60, len: 260 });
    }
  }
  function release() {
    done = false;
    tx = homeX;
    ty = homeY;
    say();
  }

  let moved = 0;
  el.addEventListener('pointerdown', (e) => {
    moved = 0;
    hold = { dx: e.clientX - x, dy: e.clientY - y, sx: e.clientX, sy: e.clientY, was: done };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!hold) return;
    moved = Math.max(moved, Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy));
    if (moved < 5) return;
    if (done) {
      done = false;
      say();
    }
    tx = clamp(e.clientX - hold.dx, 10, inX);
    ty = clamp(e.clientY - hold.dy, -40, D.h - PH + 40);
    if (Math.abs(tx - inX) < 34 && Math.abs(ty - inY) < 46) {
      hold = null;
      connect();
    }
  });
  const up = () => {
    if (!hold) return;
    hold = null;
    if (moved >= 5 && !done) {
      tx = homeX;
      ty = homeY;
    }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('click', () => {
    if (moved >= 5) return;
    if (done) release();
    else connect();
  });
  say();

  return {
    text: say,
    layout(p) {
      plan = p;
      const r = dock.getBoundingClientRect();
      const s = sock.getBoundingClientRect();
      D = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
      PW = el.offsetWidth;
      PH = el.offsetHeight;
      // plugged in, the collar meets the socket and the pins are inside it
      inX = s.left - r.left - PW * (85 / 132);
      inY = s.top - r.top + (s.height - PH) / 2;
      homeX = Math.max(p.meta.joinX - r.left + 56, Math.min(inX - PW * 0.84, D.w * 0.36));
      homeY = D.h / 2 - PH / 2 + 14;
      tx = done ? inX : homeX;
      ty = done ? inY : homeY;
      x = tx;
      y = ty;
      this.key = '';
    },
    frame(now, dt) {
      if (!D) return;
      const vis = scrollY + innerHeight > D.y - 100;
      if (!vis && this.key) return;
      const k = app.reduced ? 1 : 1 - Math.exp(-dt * (hold ? 26 : 11));
      x = lerp(x, tx, k);
      y = lerp(y, ty, k);
      el.style.transform = `translate(${x}px, ${y}px)`;
      if (!app.loom) return;
      const { joinX, cy, pitch } = plan.meta;
      const key = `${x.toFixed(1)}|${(y).toFixed(1)}`;
      if (key === this.key) return;
      this.key = key;
      const c = PH / 176;
      for (let p = 1; p <= 8; p++) {
        const ax = joinX; // edge to edge: an overlap would show as a line in the shadow
        const ay = cy + (p - 4.5) * pitch;
        const bx = D.x + x + 5;
        const by = D.y + y + rows[p - 1] * c;
        const sag = clamp((bx - ax) * 0.5, 20, 400);
        const pts = [];
        for (let i = 0; i <= 96; i++) {
          const q = i / 96;
          const u = 1 - q;
          const b1 = 3 * u * u * q;
          const b2 = 3 * u * q * q;
          pts.push(u ** 3 * ax + b1 * (ax + sag) + b2 * (bx - sag) + q ** 3 * bx, (u ** 3 + b1) * ay + (b2 + q ** 3) * by);
        }
        app.loom.setLive(`p${p}`, { pts, hw: plan.half, color: app.loom.strands[p].color, z: 0.7 + p * 0.002, moving: true, y0: D.y - 60, y1: D.y + D.h + 60, shadow: 0.2 });
      }
    },
  };
}

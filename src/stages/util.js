export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Tracks whether an element is near the viewport, so a stage only works while it can be seen. */
export function watch(el, onEnter) {
  const w = { seen: false, first: true };
  new IntersectionObserver(([e]) => {
    w.seen = e.isIntersecting;
    if (w.seen && w.first) {
      w.first = false;
      onEnter?.();
    }
  }, { rootMargin: '0px 0px -12% 0px' }).observe(el);
  return w;
}

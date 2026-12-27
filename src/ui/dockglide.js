// The Dock's sideways (or, at a side, up-and-down) swipe on a phone (item 155). The browser's own scroll with mandatory snap stopped
// dead when a finger let go, and a hard fling could throw the row to its far end. Here the row follows the finger, then glides on a
// little and eases onto a button (dockGlide() in src/core/phone.js). Only scrollLeft/scrollTop change: the browser scrolls the row
// on its compositor, so it stays cheap on weak tablets. The mouse wheel and keyboard still scroll it as before.
import {dockGlide, easeOutCubic} from '../core/phone.js';

const DOCK_DRAG_PX = 6;

/** Wires the swipe to the Dock's scrolling row once. `still()` says whether motion is off, when it lands without gliding. */
export function attachDockGlide(row, still = () => false) {
  if (row._pgGlide) return;
  row._pgGlide = true;
  row.setAttribute('data-glide', '');
  let g = null, anim = 0, swiped = -1e9;
  const across = () => row.scrollWidth > row.clientWidth + 1;
  const stop = () => { if (anim) cancelAnimationFrame(anim); anim = 0; };
  const pos = x => (x ? row.scrollLeft : row.scrollTop);
  const put = (x, v) => { if (x) row.scrollLeft = v; else row.scrollTop = v; };
  row.addEventListener('pointerdown', ev => {
    if (ev.button > 0) return;
    stop();
    const x = across();
    g = {x, id: ev.pointerId, at: x ? ev.clientX : ev.clientY, from: pos(x), moved: false, trail: [[performance.now(), pos(x)]]};
  }, {passive: true});
  row.addEventListener('pointermove', ev => {
    if (!g || ev.pointerId !== g.id) return;
    const d = (g.x ? ev.clientX : ev.clientY) - g.at;
    if (!g.moved && Math.abs(d) < DOCK_DRAG_PX) return;
    if (!g.moved) { g.moved = true; try { row.setPointerCapture(ev.pointerId); } catch { /* the pointer is already gone */ } }
    put(g.x, g.from - d);
    const now = performance.now();
    g.trail.push([now, pos(g.x)]);
    while (g.trail.length > 2 && now - g.trail[0][0] > 100) g.trail.shift();
  }, {passive: true});
  const end = ev => {
    if (!g || ev.pointerId !== g.id) return;
    const {x, moved, trail} = g;
    g = null;
    if (!moved) return;
    swiped = performance.now();
    const now = performance.now(), [t0, p0] = trail[0], start = pos(x), dt = now - t0;
    const v = ev.type === 'pointercancel' || dt <= 0 || now - trail[trail.length - 1][0] > 80 ? 0 : (start - p0) / dt;
    const btn = row.querySelector('.navbtn'), step = btn ? (x ? btn.offsetWidth : btn.offsetHeight) : 0;
    const size = x ? row.clientWidth : row.clientHeight, max = (x ? row.scrollWidth : row.scrollHeight) - size;
    const {to, ms} = dockGlide({pos: start, v, step, max, size});
    if (still() || Math.abs(to - start) < 1) return put(x, to);
    const t1 = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - t1) / ms);
      put(x, start + (to - start) * easeOutCubic(t));
      anim = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    anim = requestAnimationFrame(tick);
  };
  row.addEventListener('pointerup', end);
  row.addEventListener('pointercancel', end);
  // A drag isn't a tap: the button under the finger doesn't open its page. Only the click straight after a swipe is swallowed.
  row.addEventListener('click', e => { if (performance.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } swiped = -1e9; }, true);
}

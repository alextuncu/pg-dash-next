// Item 178: what the doorbell popup adds to a camera's live view, and the popup for a doorbell with no camera.
import {icon} from './icons.js';
import {esc} from './html.js';

/** The line over the camera: who rang, and a pin that keeps it open. */
export function bellBar(b) {
  return `<div class="bell-bar" role="alert">${icon('bell')}<div><b>${esc(b.name)}</b><span>Someone’s at the door</span></div>
    <button class="chip${b.pinned ? ' on' : ''}" data-act="bell-pin" aria-pressed="${!!b.pinned}">${icon('pin')}${b.pinned ? 'Stays open' : 'Keep open'}</button></div>`;
}

/** A doorbell with no camera found: its name, and that there's no picture. */
export function bellSheet(b, buttons = '') {
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${icon('bell')}</span><div><h2>${esc(b.name)}</h2><span>Someone’s at the door</span></div>
    <span class="end"><button class="iconbtn" data-act="close-sheet" aria-label="Close">${icon('x')}</button></span></div>
    ${bellBar(b)}${buttons}<div class="empty">${icon('camera')}<div>No picture · choose its camera in Settings → Security → Doorbell</div></div>
    <div class="sheet-actions"><button class="btn primary" data-act="close-sheet">Done</button></div>`;
}

export const BELL_CSS = `
#sheet-root .bell-bar{display:flex;align-items:center;gap:12px;padding:10px 12px;margin:0 0 12px;border-radius:14px;background:color-mix(in srgb,var(--accent) 18%,var(--track));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 45%,transparent)}
#sheet-root .bell-bar>svg.i{width:26px;height:26px;color:var(--accent);flex:none}
#sheet-root .bell-bar>div{display:flex;flex-direction:column;min-width:0;flex:1}
#sheet-root .bell-bar b{font-size:16px}#sheet-root .bell-bar span{color:var(--ink2);font-size:13px}
#sheet-root .bell-bar .chip{flex:none}
#sheet-root .bell-sc{margin:0 0 12px}#sheet-root .bell-sc .csc-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
`;

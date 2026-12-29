// Item 182: This Device → Manage displays: this Home Assistant login's displays, to rename, tidy up and share by a setup link.
import {icon} from './icons.js';
import {esc} from './html.js';
import {hasDevice, deviceLabel} from '../core/device.js';
import {usDate} from '../core/time.js';

/** The displays to list: set up ones and this one, newest use first. `live`: the devices still on it. */
export function displayRows(displays, ownId) {
  return Object.values(displays || {}).filter(p => p && (p.id === ownId || hasDevice(p))).map(p => {
    const live = Object.values(p.devices || {}).filter(e => !e.gone);
    const used = Math.max(+p.usedAt || 0, ...live.map(e => +e.usedAt || 0)) || +p.updatedAt || 0;
    const own = p.id === ownId;   // this one is in use here, synced or not
    return {id: p.id, name: p.name || 'Display', words: deviceLabel(p) || '', own, live: Math.max(live.length, own ? 1 : 0), used: own ? Math.max(used, Date.now()) : used};
  }).sort((a, b) => b.own - a.own || b.used - a.used);
}

/** A display nobody uses: no device on it any more (this one never counts). Only these can be deleted here. */
export const canDelete = r => !r.own && r.live === 0;

/** The address that opens this dashboard on a new browser and offers to join display `id` (Sync with another). */
export function setupLink(loc, id) {
  return `${loc.origin}${loc.pathname}?display=${encodeURIComponent(id)}`;
}

export function displaysSheet(rows, {ask = null, loc} = {}) {
  const when = t => (t ? `used ${usDate(new Date(t), {month: 'short', day: 'numeric', year: 'numeric'})}` : 'never used');
  const row = r => `<div class="dsp-row${r.own ? ' own' : ''}" data-key="dsp-${esc(r.id)}">
      <div class="dsp-t"><input class="field dsp-name" data-disp-name="${esc(r.id)}" value="${esc(r.name)}" maxlength="40" aria-label="Name of ${esc(r.name)}">
        <small>${r.own ? '<b>This display</b> · ' : ''}${esc([r.words, r.live ? `${r.live} ${r.live === 1 ? 'device' : 'devices'}` : 'no device', when(r.used)].filter(Boolean).join(' · '))}</small></div>
      <div class="dsp-acts"><button class="chip" data-act="copy-id" data-v="${esc(setupLink(loc, r.id))}" title="A new browser that opens it is offered this display">${icon('copy')}Setup link</button>
        ${canDelete(r) ? `<button class="chip${ask === r.id ? ' danger' : ''}" data-act="disp-del" data-v="${esc(r.id)}">${ask === r.id ? 'Tap again to delete' : 'Delete'}</button>` : ''}</div></div>`;
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${icon('tablet')}</span><div><h2>Manage displays</h2><span>Made with this Home Assistant login · each keeps its own pages, rooms and look</span></div>
      <span class="end"><button class="iconbtn" data-act="close-sheet" aria-label="Close">${icon('x')}</button></span></div>
    <div class="dsp-list">${rows.map(row).join('')}</div>
    <p class="note"><span>Want several devices to look the same? Give one display a name, such as <b>Family</b>. Then on each device, choose <b>Sync with another</b> or open that display’s setup link. A display still in use on a device can’t be deleted.</span></p>
    <div class="sheet-actions"><button class="btn primary" data-act="close-sheet">Done</button></div>`;
}

export const DISPLAYS_CSS = `
#sheet-root .dsp-list{display:flex;flex-direction:column;gap:8px}
.setup-link{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--accent) 16%,var(--track));margin:0 0 12px}.setup-link svg.i{width:20px;height:20px;color:var(--accent);flex:none}
#sheet-root .dsp-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--track);flex-wrap:wrap}
#sheet-root .dsp-row.own{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 45%,transparent)}
#sheet-root .dsp-t{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:4px}
#sheet-root .dsp-name{width:100%;max-width:340px}#sheet-root .dsp-t small{color:var(--ink2)}
#sheet-root .dsp-acts{display:flex;gap:6px;flex-wrap:wrap}
#sheet-root .dsp-acts .chip.danger{background:color-mix(in srgb,var(--bad,#e5484d) 22%,var(--track));color:var(--ink)}
`;

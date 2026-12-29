// Pop-up sheets: light detail, the whole room, alerts, and the shortcut picker.
import {airvacBusy, airvacStatus, airvacRoomText, vacuumButtons, VAC} from '../core/airvac.js';
import {icon, guessIcon} from './icons.js';
import {esc, entityIcon, glowOf, rgbToHs, menuIdLine, rowId, menuSwitch} from './html.js';
import {roomTiles, roomDeviceIds, roomLaundry, laundryRoomTile, alertRow, sceneChips, fanStatus, coverStatus, speedLabel, presetLabel, micClass, showsCard, homeCamId} from './home.js';
import {homeKind} from '../core/homelayout.js';
import {houseRows, houseRow, houseSummary, houseAttention, secureOn, secureLine} from './house.js';
import {hasService} from '../core/profiles.js';
import {lockSettling} from '../core/issues.js';
import {issueLine} from './alerts.js';
import {playerRow, volumeChoices} from './player.js';
import {homePlayers, roomPlayersOn} from '../core/players.js';
import {itemBits, sectionAttr, sectionLabel, itemName} from './arrange.js';
import {roomIcon, washingText} from './rooms.js';
import {arranged, HOME_CARDS} from '../core/arrange.js';
import {MP, fanStep, browseSources, isHeldOut, isAppliance} from '../core/actions.js';
import {COVER} from '../core/model.js';
import {isLockedAct} from '../core/lock.js';
import {CONTACT_WORDS, CONTACT_SECTIONS, PLACEABLE} from '../core/finder.js';
import {roomSensors} from '../core/history.js';
import {roomOf} from '../core/spaces.js';
import {ptzSection, patrolSection} from '../core/ptz.js';
import {SWATCHES, fxId, plainEffect} from '../core/lightfx.js';
import {CAM_SC_MAX} from '../core/profiles.js';
import {deviceTileSize, tileOnlyPhoto} from '../core/tilephotos.js';
import {photoRows} from './photorows.js';
import {roomPicLayer} from './roompic.js';
import {airTip} from '../core/airing.js';

export const closeX = `<button class="iconbtn" data-act="close-sheet" aria-label="Close">${icon('x')}</button>`;
/**
 * GitHub #41: a Close that stays in the popup's corner once it's scrolled past its heading, so a long popup closes without scrolling
 * back up. It takes no room (sticky, no height), shows only while the sheet has `data-scrolled`, and has its own dark circle, so it
 * reads over any theme's popup without a blur. Out of the tab order: the heading's own Close and Escape are still there.
 */
export const sheetFloatX = `<div class="sheet-fx"><button class="iconbtn" data-act="close-sheet" aria-label="Close" tabindex="-1">${icon('x')}</button></div>`;
const WHITES = [2200, 2700, 3500, 4500, 6000];

// Color swatches for one-tap color: [name, hue, saturation].
const HUE_MODE_RE = /^(hs|xy|rgb|rgbw|rgbww)$/;

/** The shared Rename · Move · Hide controls, plus Add to shortcuts, as a row of chips (where a richer panel opens on hold). */
function sharedChips(m, id, section, inShortcuts = null, locked = false, skip = null, pics = '', asks = null) {
  if (locked) return '';
  // Held out of All off (3.0.0): the same toggle as the hold menu's row, worded for what it is.
  const e = m.entities[id], shade = e?.kind === 'cover', out = skip?.includes(id);
  const allOff = skip && e ? `<button class="chip ghost" data-act="alloff-toggle" data-id="${esc(id)}" title="${esc(shade ? 'Open every one and Close every one leave it where it is' : 'All off, All lights off and the screen saver’s Lights off leave it on')}">${icon(out ? 'power' : 'hand')}${out ? (shade ? 'Include in Open all and Close all' : 'Include in All off') : (shade ? 'Exclude from Open all and Close all' : 'Exclude from All off')}</button>` : '';
  // 176: Ask before switching, as the hold menu's row, on/off as a chip (lights and fans).
  const ask = asks == null ? '' : `<button class="chip ghost${asks ? ' on' : ''}" data-act="ask-first" data-id="${esc(id)}" aria-pressed="${asks}" title="Are you sure? before a tap or a slider changes it, on this display">${icon('shield')}${asks ? 'Asks before switching' : 'Ask before switching'}</button>`;
  return `<div class="tools">${inShortcuts == null ? '' : `<button class="chip ghost" data-act="shortcut-toggle" data-id="${esc(id)}">${icon(inShortcuts ? 'check' : 'plus')}${inShortcuts ? 'In favorites' : 'Add to favorites'}</button>`}<button class="chip ghost" data-act="rename" data-id="${esc(id)}">${icon('pencil')}Rename</button>${e ? `<button class="chip ghost" data-act="icon-open" data-id="${esc(id)}">${icon('brush')}Change icon</button>` : ''}
    ${section ? `<button class="chip ghost" data-act="move" data-sec="${esc(section)}">${icon('grip')}Reorder</button><button class="chip ghost" data-act="hide-item" data-sec="${esc(section)}" data-id="${esc(id)}">${icon('eyeoff')}Hide from ${esc(sectionLabel(m, section))}</button>` : ''}${allOff}${ask}${pics}</div>`;
}

/** The panes a light's panel offers: White (shades of white), Color, and Effects (its effects and saved presets). */
export function lightTabs(e) {
  return [e.kelvinRange ? 'white' : null, e.hue ? 'color' : null, e.effects?.length || e.presetSelect ? 'effects' : null].filter(Boolean);
}

/** Current hue and saturation of a color light (from hs_color, else its RGB), or a warm default. */
function currentHs(e) {
  if (e.hs) return [Math.round(e.hs[0]), Math.round(e.hs[1])];
  if (e.rgb) return rgbToHs(e.rgb);
  return [30, 0];
}

/**
 * The light panel's tab: the one asked for, else what the light is doing (an effect, a color), else the first. Item 140: the panel
 * keeps the tab it opened on (index.js stores it), so a light turning off doesn't switch it from Color to White and resize the popup.
 */
export function lightPaneTab(e, tab) {
  const tabs = lightTabs(e), usingColor = e.on && HUE_MODE_RE.test(e.colorMode || '');
  return tabs.includes(tab) ? tab : (!plainEffect(e.effect) && tabs.includes('effects')) ? 'effects' : usingColor && tabs.includes('color') ? 'color' : tabs[0];
}

export function lightSheet(e, m, section, {tab, inShortcuts = null, locked = false, ids = false, skip = null, pics = '', asks = null} = {}) {
  const pct = e.on ? (e.dimmable ? e.brightness || 100 : 100) : 0;
  const room = m.rooms[e.room]?.name || '';
  const tabs = lightTabs(e), cur = lightPaneTab(e, tab);
  const label = {white: 'White', color: 'Color', effects: 'Effects'};
  const tabBar = tabs.length > 1 ? `<div class="seg ltabs" role="tablist">${tabs.map(t => `<button data-act="ltab" data-v="${t}" role="tab" aria-pressed="${t === cur}">${icon(t === 'white' ? 'sun' : t === 'color' ? 'brush' : 'sparkles')}${label[t]}</button>`).join('')}</div>`
    : tabs.length ? `<div class="sect-t">${label[tabs[0]]}</div>` : '';
  const status = e.on ? [e.dimmable ? `${pct}%` : 'On', !plainEffect(e.effect) ? e.effect : ''].filter(Boolean).join(' · ') : 'Off';
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(${glowOf(e)},.25);color:rgb(${glowOf(e)})">${entityIcon(e, false)}</span>
      <div><h2>${esc(e.name)}</h2><span>${esc(room)}${room ? ' · ' : ''}${esc(status)}${e.members ? ` · group of ${e.members.length}` : ''}</span></div><span class="end">${closeX}</span></div>
    <div class="light-detail">
      ${e.dimmable ? `<div class="vslider lt" data-vs="${esc(e.id)}" style="--v:${pct / 100};--tglow:${glowOf(e)};--bulb:${glowOf(e)}"><i></i>${icon('sun')}<span class="val num">${pct ? `${pct}%` : 'Off'}</span></div>` : '<div></div>'}
      <div class="lpane">
        ${tabBar}
        ${cur === 'white' ? whitePane(e) : cur === 'color' ? colorPane(e) : cur === 'effects' ? effectsPane(e) : ''}
        ${e.dimmable ? `<div class="sect-t">Quick levels</div><div class="levels">${[10, 25, 50, 75, 100].map(v => `<button class="chip" data-act="level" data-id="${esc(e.id)}" data-v="${v}">${v}%</button>`).join('')}</div>` : ''}
        <div class="sheet-actions" style="justify-content:flex-start;flex-wrap:wrap">
          <button class="btn ${e.on ? '' : 'primary'}" data-act="toggle" data-id="${esc(e.id)}">${icon('power')}${e.on ? 'Turn off' : 'Turn on'}</button>
          <button class="btn" data-act="more" data-id="${esc(e.id)}">More settings</button>
        </div>
        ${sharedChips(m, e.id, section, inShortcuts, locked, skip, pics, asks)}
      </div>
    </div>${ids ? menuIdLine(e.id) : ''}`;
}

function whitePane(e) {
  const whites = WHITES.filter(k => k >= e.kelvinRange[0] - 150 && k <= e.kelvinRange[1] + 150);
  const white = !HUE_MODE_RE.test(e.colorMode || '') && e.kelvin;
  return `<div class="ct-sw">${whites.map(k => `<button style="--c:rgb(${glowOf({kelvin: k})})" data-act="kelvin" data-id="${esc(e.id)}" data-k="${k}" aria-pressed="${white && Math.abs(e.kelvin - k) < 300 ? 'true' : 'false'}" aria-label="${k} K" title="${k}K"></button>`).join('')}</div>`;
}

/** Swatches for one tap, then hue and saturation bars to drag for anything in between. Holding a swatch, preset or effect offers it as a Home shortcut (lightfx.js). */
function colorPane(e) {
  const [h, sat] = currentHs(e), using = e.on && HUE_MODE_RE.test(e.colorMode || '');
  const id = esc(e.id);
  return `<div class="ct-sw swatches">${SWATCHES.map(([name, sh, ss]) => `<button style="--c:hsl(${sh},100%,${100 - ss / 2}%)" data-act="hs" data-id="${id}" data-hold="${esc(fxId(e.id, 'color', name))}" data-h="${sh}" data-s="${ss}" aria-label="${name}" title="${name}" aria-pressed="${using && Math.abs(((h - sh + 540) % 360) - 180) < 10 && Math.abs(sat - ss) < 12 ? 'true' : 'false'}"></button>`).join('')}</div>
    <div class="cpick hue" data-cpick="hue" data-id="${id}" data-h="${h}" data-s="${sat}" style="--v:${(h / 360).toFixed(3)};--h:${h}" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="360" aria-valuenow="${h}"><i></i></div>
    <div class="cpick sat" data-cpick="sat" data-id="${id}" data-h="${h}" data-s="${sat}" style="--v:${(sat / 100).toFixed(3)};--h:${h}" role="slider" aria-label="Saturation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sat}"><i></i></div>`;
}

/** The light's saved presets (WLED and similar) and its effects; the one running is marked. */
function effectsPane(e) {
  const id = esc(e.id), ps = e.presetSelect;
  const presets = ps ? `<div class="sect-t">Presets</div><div class="fx">${ps.options.map(o => `<button class="chip tog ${o === ps.current ? 'on' : ''}" data-act="lpreset" data-id="${id}" data-hold="${esc(fxId(e.id, 'preset', o))}" data-sel="${esc(ps.id)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : '';
  const fx = e.effects?.length ? `${ps ? `<div class="sect-t">Effects <span class="n">${e.effects.length}</span></div>` : ''}<div class="fx scroll ${e.effects.length > 18 ? 'long' : ''}">${e.effects.map(f => `<button class="chip tog ${f === e.effect ? 'on' : ''}" data-act="effect" data-id="${id}" data-hold="${esc(fxId(e.id, 'effect', f))}" data-v="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : '';
  return presets + fx;
}

/** A fan's panel: speed (a slider, steps or percent), presets, oscillation and direction — whichever it supports. */
export function fanSheet(e, m, section, {inShortcuts = null, locked = false, ids = false, skip = null, pics = '', asks = null} = {}) {
  const room = m.rooms[e.room]?.name || '', n = e.speeds, id = esc(e.id), step = fanStep(e);
  const frac = e.on ? (n ? step / n : 1) : 0;
  const steps = !n ? [] : n <= 6 ? [...Array(n)].map((_, i) => [i + 1, speedLabel(e, i + 1)]) : [25, 50, 75, 100].map(p => [Math.max(1, Math.round(p * n / 100)), `${p}%`]);
  const speedOn = v => e.on && !e.preset && step === v;
  return `<div class="sheet-h"><span class="iconbtn fanic ${e.on ? 'on' : ''}" style="background:rgba(120,200,255,.2);color:rgb(120,200,255);--spd:${Math.max(1, Math.round(frac * 4))}">${icon('fan')}</span>
      <div><h2>${esc(e.name)}</h2><span>${esc(room)}${room ? ' · ' : ''}${esc(fanStatus(e))}</span></div><span class="end">${closeX}</span></div>
    <div class="light-detail">
      ${n ? `<div class="vslider" data-vs="${id}" style="--v:${frac};--tglow:120,200,255"><i></i>${icon('fan')}<span class="val num">${e.on ? esc(speedLabel(e, step)) : 'Off'}</span></div>` : '<div></div>'}
      <div class="lpane">
        ${steps.length ? `<div class="sect-t">Speed</div><div class="levels"><button class="chip tog ${e.on ? '' : 'on'}" data-act="fan-speed" data-id="${id}" data-v="0">Off</button>${steps.map(([v, l]) => `<button class="chip tog ${speedOn(v) ? 'on' : ''}" data-act="fan-speed" data-id="${id}" data-v="${v}">${esc(l)}</button>`).join('')}</div>` : ''}
        ${e.presets?.length ? `<div class="sect-t">Modes</div><div class="levels">${e.presets.map(p => `<button class="chip tog ${e.on && p === e.preset ? 'on' : ''}" data-act="fan-preset" data-id="${id}" data-v="${esc(p)}">${esc(presetLabel(p))}</button>`).join('')}</div>` : ''}
        ${e.oscillating != null || e.direction ? `<div class="sect-t">Air</div><div class="levels">
          ${e.oscillating != null ? `<button class="chip tog ${e.oscillating ? 'on' : ''}" data-act="fan-osc" data-id="${id}" aria-pressed="${e.oscillating}">${icon('swing')}Oscillate</button>` : ''}
          ${e.direction ? `<div class="seg" style="margin:0"><button data-act="fan-dir" data-id="${id}" data-v="forward" aria-pressed="${e.direction !== 'reverse'}">${icon('rotate')}Forward</button><button data-act="fan-dir" data-id="${id}" data-v="reverse" aria-pressed="${e.direction === 'reverse'}">Reverse</button></div>` : ''}</div>` : ''}
        <div class="sheet-actions" style="justify-content:flex-start;flex-wrap:wrap">
          <button class="btn ${e.on ? '' : 'primary'}" data-act="toggle" data-id="${id}">${icon('power')}${e.on ? 'Turn off' : 'Turn on'}</button>
          <button class="btn" data-act="more" data-id="${id}">More settings</button>
        </div>
        ${sharedChips(m, e.id, section, inShortcuts, locked, skip, pics, asks)}
      </div>
    </div>${ids ? menuIdLine(e.id) : ''}`;
}

/**
 * GitHub #60: whether a garage, gate or door asks before it opens, said where it's opened. With Settings → Security's confirmation on
 * every one asks; with it off, this display can still make this one ask (askFirst, as a switch's Ask before switching does).
 */
function coverAsks(e, asks) {
  if (asks === 'security') return `<p class="hint cover-asks">${icon('shield')}Open asks first · Settings → Security</p>`;
  return `<button class="chip ghost cover-asks" data-act="ask-first" data-id="${esc(e.id)}" aria-pressed="${!!asks}">${icon(asks ? 'check' : 'shield')}Ask before opening</button>`;
}

/** A shade, blind, awning or other cover: only the buttons it supports, and a slider where it can stop part way. Opening a garage, gate or door asks first. */
export function coverSheet(e, m, section, {locked = false, ids = false, skip = null, pics = '', asks = 'security'} = {}) {
  const f = e.features || 0, id = esc(e.id), room = m.rooms[e.room]?.name || '', at = e.state === 'closed' ? 0 : e.position ?? (e.state === 'open' ? 100 : 0), slides = (f & COVER.position) && !e.access;
  const btn = (bit, attrs, ic, label, off = false) => (f & bit ? `<button class="btn" ${attrs} ${off ? 'disabled' : ''}>${icon(ic)}${label}</button>` : '');
  const main = [btn(COVER.open, e.access ? `data-act="ask-garage-open" data-id="${id}"` : `data-act="cover" data-id="${id}" data-v="open"`, 'upload', 'Open', e.state === 'open' && (e.position == null || e.position >= 100)),
    btn(COVER.stop, `data-act="cover" data-id="${id}" data-v="stop"`, 'stop', 'Stop'), btn(COVER.close, `data-act="cover" data-id="${id}" data-v="close"`, 'download', 'Close', e.state === 'closed')].join('');
  const tilt = [btn(COVER.tiltOpen, `data-act="cover-tilt" data-id="${id}" data-v="open"`, 'sun', 'Open slats'), btn(COVER.tiltStop, `data-act="cover-tilt" data-id="${id}" data-v="stop"`, 'stop', 'Stop'), btn(COVER.tiltClose, `data-act="cover-tilt" data-id="${id}" data-v="close"`, 'moon', 'Close slats')].join('');
  return `<div class="sheet-h"><span class="iconbtn" style="background:var(--track)">${entityIcon(e)}</span><div><h2>${esc(e.name)}</h2><span>${esc(room)}${room ? ' · ' : ''}${esc(coverStatus(e))}</span></div><span class="end">${closeX}</span></div>
    <div class="light-detail">
      ${slides ? `<div class="vslider" data-vs="${id}" style="--v:${at / 100};--tglow:150,190,235"><i></i>${icon('blinds')}<span class="val num">${at ? `${Math.round(at)}%` : 'Closed'}</span></div>` : '<div></div>'}
      <div class="lpane">
        <div class="cover-btns">${main || '<p class="hint">Home Assistant offers no open or close for this one.</p>'}</div>
        ${e.access && main && !locked ? coverAsks(e, asks) : ''}
        ${tilt ? `<div class="sect-t">Slats</div><div class="cover-btns">${tilt}</div>` : ''}
        <div class="sheet-actions" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn" data-act="more" data-id="${id}">More settings</button></div>
        ${sharedChips(m, e.id, section, null, locked, e.access ? null : skip, pics)}
      </div>
    </div>${ids ? menuIdLine(e.id) : ''}`;
}

/** Things you can do with this particular item, shown first in its hold menu: [act, icon, label, detail, attrs]. */
// `tile` (3.0): held on a Tiles card, as 'screen:index'. It adds what Classic offers in the place a thing is held (a camera's Live view,
// a room's sensor history) and Change, which shows another camera or speaker in the same tile.
function itemActions(ctx, id, section, tile = null) {
  const {m} = ctx, out = [], q = v => esc(v);
  const pz = m.ptzItems?.[id];
  if (pz) {   // a PTZ camera's position or patrol (ptz.js)
    const active = pz.kind === 'patrol' && m.entities[pz.cam]?.ptz?.patrol.active === pz.value;
    out.push(pz.kind === 'preset' ? ['ptz-go', pz.home ? 'home' : 'pin', 'Go to this position', 'The camera turns there now', `data-id="${q(id)}"`]
      : active ? ['ptz-stop', 'stop', 'Stop patrol', 'The camera stays where it is', `data-id="${q(pz.cam)}"`] : ['ptz-patrol', 'rotate', 'Start patrol', 'Set up in UniFi Protect', `data-id="${q(id)}"`]);
    return out;
  }
  const fx = m.fxItem?.(id);
  if (fx) {   // a light's effect, preset or color (lightfx.js): apply it, and put it on Home's shortcuts from the light's panel
    if (fx.available) out.push(['fx-run', fx.kind === 'color' ? 'brush' : 'sparkles', 'Apply now', `On ${itemName(m, fx.light)}`, `data-id="${q(id)}"`]);
    if (section !== 'shortcuts') out.push(['shortcut-toggle', 'sparkle', 'Add to Home Favorites', 'On this display’s Home', `data-id="${q(id)}"`, (ctx.p.shortcuts || []).includes(id)]);
    return out;
  }
  if (id.startsWith('area.')) {
    const roomId = id.slice(5), on = roomDeviceIds(ctx, roomId).some(x => m.entities[x]?.on && ['light', 'fan'].includes(m.entities[x].kind));
    if ((section?.startsWith('climate:') || tile) && roomSensors(m, roomId).length) out.push(['sensor-history', 'thermo', 'View sensor history', 'Temperature and humidity graphs', `data-room="${q(roomId)}"`]);
    out.push(['open-room', 'grid', 'Open room', 'Lights, fans and media', `data-room="${q(roomId)}"`]);
    // Rooms page with photo tiles (3.7.0): this room's name on its photo, on this display. Only while it has a photo.
    if (section?.startsWith('rooms:') && ctx.p.roomTiles === 'photos' && roomOf(ctx, roomId)?.picture) {
      const shown = !(ctx.p.roomsNoName || []).includes(roomId);
      out.push(['room-name', 'eye', 'Show name on photo', shown ? 'Shown on this display' : 'Hidden on this display · holding the room still names it', `data-room="${q(roomId)}"`, shown]);
    }
    // GitHub #42: with Gray when off, this room can stay in color on this display (a catch-all room, say). Only while it has a photo.
    if (ctx.p.roomsGray && roomOf(ctx, roomId)?.picture) {
      const gray = !(ctx.p.roomsColor || []).includes(roomId);
      out.push(['room-gray', 'sun', 'Gray when the lights are off', gray ? 'This room’s photo, on this display' : 'Off · this room’s photo stays in color', `data-room="${q(roomId)}"`, gray]);
    }
    if (on) out.push(['room-off', 'power', 'Turn off lights and fans', 'In this room', `data-room="${q(roomId)}"`]);
    return out;
  }
  const e = m.entities[id];
  if (!e) return out;
  const idA = `data-id="${q(id)}"`;
  // A Custom Home room's device can be taken off it from here too (space-toggle), not only from Add devices.
  const rm = section?.startsWith('room:pg~') ? ['space-toggle', 'minus', 'Remove from this card', 'Add it again with Add devices', idA] : null;
  // Scenes, scripts, toggles, lights and fans can go on this display's Home shortcuts from wherever they're held.
  const inSc = (ctx.p.shortcuts || []).includes(id);
  const sc = section !== 'shortcuts' && (e.kind === 'action' || e.kind === 'light' || e.kind === 'fan' || e.kind === 'switch')
    ? ['shortcut-toggle', 'sparkle', 'On Home’s favorites', 'On this display’s Home', idA, inSc] : null;
  if (!e.available) return [sc, rm].filter(Boolean);
  const asks = ctx.p.confirmSecurity === false ? '' : 'Asks first';
  if (e.kind === 'action') out.push(e.domain === 'input_boolean' ? ['toggle', 'power', e.on ? 'Turn off' : 'Turn on', '', idA] : ['run', 'sparkle', 'Run now', '', idA]);
  else if (e.kind === 'switch' || e.kind === 'automation') out.push(['toggle', 'power', e.on ? 'Turn off' : 'Turn on', '', idA]);
  // Ask before running (3.1.0): a script, scene, toggle or switch that shouldn't run at one tap on a wall display asks "Are you sure?" first.
  if (e.kind === 'cover' && e.access && !asks) out.push(['ask-first', 'shield', 'Ask before opening', 'Are you sure? before it opens, on this display', idA, (ctx.p.askFirst || []).includes(id)]);   // GitHub #60
  if (['action', 'switch', 'automation'].includes(e.kind)) out.push(['ask-first', 'shield', e.kind === 'switch' || e.domain === 'input_boolean' ? 'Ask before switching' : 'Ask before running', 'Are you sure? at every tap, on this display', idA, (ctx.p.askFirst || []).includes(id)]);
  else if (e.kind === 'opening') out.push(['contact-open', 'door', 'Change type', `Now: ${CONTACT_WORDS[e.where]?.[0] || 'Outside door'}`, idA]);
  else if (e.kind === 'light') {
    if (e.hue) out.push(['color', 'brush', 'Color & effects', '', idA]);
    if (e.dimmable || e.color) out.push(['light-sheet', 'sun', e.hue ? 'Brightness' : 'Brightness & white', '', idA]);
    out.push(['toggle', 'power', e.on ? 'Turn off' : 'Turn on', '', idA]);
  }
  else if (e.kind === 'fan') {
    if (e.speeds || e.presets?.length || e.oscillating != null || e.direction) out.push(['fan-sheet', 'fan', 'Speed & settings', '', idA]);
    out.push(['toggle', 'power', e.on ? 'Turn off' : 'Turn on', '', idA]);
  }
  else if (e.kind === 'media') {
    const off = e.state === 'off' || e.state === 'standby';
    if (section === 'home-media') out.push(['home-change', 'swap', 'Change media player', 'Show another speaker or TV here', idA]);
    if (!off && e.features & (MP.pause | MP.play)) out.push(['media', e.state === 'playing' ? 'pause' : 'play', e.state === 'playing' ? 'Pause' : 'Play', '', `${idA} data-cmd="toggle"`]);
    if (browseSources(e).length) out.push(['browse', 'library', 'Browse media', `Play something on ${e.name}`, idA]);
    if (off && e.features & MP.on) out.push(['mpower', 'power', 'Turn on', '', `${idA} data-v="on"`]);
    if (!off && e.features & MP.off) out.push(['mpower', 'power', 'Turn off', '', `${idA} data-v="off"`]);
    if (volumeChoices(m, e).length) out.push(['volume-from-open', 'vol', 'Volume from', e.volumeFrom ? m.entities[e.volumeFrom].name : 'Its own', idA]);
    if (tile) { if (m.mediaAll.some(x => x.id !== id && m.entities[x.id])) out.push(['tile-change', 'swap', 'Change media player', 'Show another one in this tile', `data-v="${q(tile)}"`]); }
    else if (section !== 'home-media') {
      const onHome = homePlayers(ctx).ids.includes(id);
      out.push(['home-player-toggle', 'home', 'Show on Home', 'On this display’s Home', idA, onHome]);
    }
  } else if (e.kind === 'lock' && !e.jammed && e.locked != null) out.push(e.locked ? ['ask-unlock', 'unlock', 'Unlock', asks, idA] : ['lock', 'lock', 'Lock', '', idA]);
  else if (e.kind === 'cover') out.push(e.state === 'closed' ? ['ask-garage-open', 'garage', 'Open', asks, idA] : ['garage-close', 'garage', 'Close', '', idA]);
  else if (e.kind === 'camera') {
    out.push(['cam-open', 'camera', 'Watch live video', 'Large, with its status', idA]);
    if (section === 'cameras' || section === 'home-camera' || tile) {
      const live = (ctx.p.liveCameras || []).includes(id);
      out.push(['cam-live', 'camera', 'Live view', 'Moving picture on this display · off shows a snapshot', idA, live]);
    }
    const first = arranged(ctx.p, 'cameras', m.cameras.filter(c => m.entities[c]?.available))[0];
    if (section === 'cameras' && first !== id) out.push(['cam-primary', 'grid', 'Make main view', 'Show it large at the top', idA]);
    if (tile && m.cameras.some(c => c !== id && m.entities[c])) out.push(['tile-change', 'swap', 'Change camera', 'Show another one in this tile', `data-v="${q(tile)}"`]);
    if (section === 'cameras' && m.cameras.some(c => c !== id && m.entities[c]?.available)) out.push(['cam-change', 'swap', 'Change camera', 'Show another one in this spot', idA]);
    // Home's camera card (3.1.0): another camera there, from Home's own picker.
    if (section === 'home-camera' && m.cameras.filter(c => m.entities[c]).length > 1) out.push(['home-cam-open', 'swap', 'Change camera', 'Show another one on Home', '']);
    if (section === 'cameras' && homeKind(ctx.layout?.name)) out.push(['home-cam-toggle', 'home', 'Show on Home', 'A card of its own on this display’s Home', idA, showsCard(ctx.p, 'camera') && homeCamId(ctx) === id]);
  }
  if (e.kind === 'light' || e.kind === 'fan') out.push(['ask-first', 'shield', 'Ask before switching', 'Are you sure? before a tap or a slider changes it, on this display', idA, (ctx.p.askFirst || []).includes(id)]);   // 176
  if (sc) out.push(sc);
  if (rm) out.push(rm);
  return out;
}

/**
 * The shared press-and-hold menu: what this item can do, then Rename (this display only), Move and Hide
 * (within the section it was held in) and Home Assistant's own settings. `s.haName` is HA's own name, shown
 * whenever an alias is set so a renamed item never hides what it really is.
 */
export function menuSheet(ctx, s) {
  const {m, p} = ctx, id = s.id, isArea = id.startsWith('area.');
  const pz = m.ptzItems?.[id];   // a PTZ camera's position or patrol
  const fx = !pz && m.fxItem?.(id);   // a light's effect, preset or color (lightfx.js)
  const sensor = !isArea && !m.entities[id] ? m.sensors?.[id] || m.readings?.[id] || m.sensorItem?.(id) : null;   // a room sensor, held in the history panel; any sensor shortcut (item 167)
  const e = isArea ? null : m.entities[id] || sensor;
  const alias = p.aliases[id], name = itemName(m, id);
  const roomName = isArea ? '' : m.rooms[e?.room]?.name || '';
  const ic = pz ? icon(pz.kind === 'patrol' ? 'rotate' : pz.home ? 'home' : 'pin') : fx ? icon(fx.kind === 'color' ? 'brush' : 'sparkles') : isArea ? icon(roomIcon(name)) : sensor ? (sensor.kind === 'reading' ? entityIcon(sensor) : icon(sensor.kind === 'humidity' ? 'droplet' : 'thermo')) : e?.kind === 'climate' ? icon('thermo') : e?.kind === 'camera' || String(id).startsWith('camera.') ? icon('camera') : entityIcon(e || {id});
  // The real ID at the bottom, for troubleshooting (Settings → This Device). With it on, an item with no room says so instead of showing its ID twice.
  const foot = p.showIds && !pz && !fx ? menuIdLine(id) : '';
  const head = `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${ic}</span>
      <div><h2>${esc(alias || name)}</h2><span>${fx ? esc(`${{effect: 'Effect', preset: 'Preset', color: 'Color'}[fx.kind]} on ${itemName(m, fx.light)}${alias ? ` · default name: ${s.haName}` : ''}`) : pz ? esc(`${pz.kind === 'patrol' ? 'Patrol' : 'Position'} on ${itemName(m, pz.cam)}${alias ? ` · UniFi Protect name: ${s.haName}` : ''}`) : alias ? `Home Assistant name: ${esc(s.haName)}` : esc(isArea ? 'Room' : [roomName, e?.available === false ? 'Offline' : ''].filter(Boolean).join(' · ') || (foot ? 'No room' : id))}</span></div><span class="end">${closeX}</span></div>`;
  if (s.renaming) {
    return `${head}<div class="sect-t">Name on this display</div>
      <div class="rename"><input class="field" data-alias-input value="${esc(alias || name)}" maxlength="60" placeholder="${esc(s.haName)}" autocomplete="off">
        <button class="btn primary" data-act="alias-save" data-id="${esc(id)}">Save</button></div>
      <p class="hint">Only this display uses this name. Home Assistant isn’t changed.${alias ? ` <button class="linkbtn" data-act="alias-reset" data-id="${esc(id)}">Use “${esc(s.haName)}” again</button>` : ''}</p>
      ${s.haRenamable ? `<div class="sect-t">Everywhere</div><button class="gn" data-act="ha-rename" data-id="${esc(id)}"><span class="st" style="background:var(--track)">${icon('home')}</span>Rename in Home Assistant<span>Every display and Home Assistant itself · admins only</span></button>` : ''}`;
  }
  // An item's own row: an action, or with a sixth part (on or off) a setting with a switch.
  const row = (act, i, label, sub, attrs = '', on) => (on == null ? `<button class="gn" data-act="${act}" ${attrs}><span class="st" style="background:var(--track)">${icon(i)}</span>${esc(label)}<span>${esc(sub || '')}</span></button>` : menuSwitch(act, i, label, sub, on, attrs));
  const sec = s.section, shortcut = sec === 'shortcuts', homeMedia = sec === 'home-media', climateSc = sec === 'climate-sc', homeCam = sec === 'home-camera', camSc = !!sec?.startsWith('camsc:');
  const own = itemActions(ctx, id, sec, s.tile || null).filter(a => !p.locked || !isLockedAct(a[0]));
  const details = e && !own.some(a => a[0] === 'more') ? row('more', 'settings', e.kind === 'opening' || e.kind === 'safety' || sensor ? 'History & details' : 'More settings', 'Home Assistant', `data-id="${esc(id)}"`) : '';
  // A light's, switch's, fan's or shade's photo (item 111), the same rows as Tile Home's; not on a washer's power switch, whose tile is the cycle.
  // 3.7.1: scenes, scripts, automations and buttons too, wherever they're held (Classic Home's shortcuts).
  const pics = !isArea && !sensor && e && !e.laundry && !tileOnlyPhoto(id) ? photoRows(ctx, id) : '';   // GitHub #43: those are a tile's own menu's
  // Interface lock: what the thing can do, and nothing that changes the dashboard.
  if (p.locked) return `${head}<div class="actions-list">${own.map(a => row(...a)).join('')}${details}</div><p class="hint">${icon('lock')} Interface lock is on, so this can’t be renamed, moved or hidden. Turn it off in Settings.</p>${foot}`;
  return `${head}<div class="actions-list">
    ${own.map(a => row(...a)).join('')}${allOffRow(e, p, row)}${pics}${own.length || allOffRow(e, p, row) || pics ? '<div class="menu-gap"></div>' : ''}
    ${row('rename', 'pencil', 'Rename', alias ? 'Alias set · this display only' : 'On this display only', `data-id="${esc(id)}"`)}
    ${e && !isArea && !sensor && !e.laundry ? row('icon-open', ICON_CHOICES.includes(e.pgIcon) ? e.pgIcon : 'brush', 'Change icon', e.pgIcon ? 'Chosen here · this display only' : 'On this display only', `data-id="${esc(id)}"`) : ''}
    ${!isArea && (PLACEABLE.has(id.split('.')[0]) || id.startsWith('media_player.')) ? row('place-open', 'home', 'Move to another room', roomName ? `Now in ${roomName}` : 'Choose its room', `data-id="${esc(id)}"`) : ''}
    ${camSc ? (ctx.admin ? `${camScIds(ctx, `camera.${sec.slice(6)}`).length > 1 ? row('move', 'grip', 'Reorder', 'In this camera’s favorites · every display', `data-sec="${esc(sec)}"`) : ''}${row('hide-item', 'eyeoff', 'Remove from this camera', 'On every display · an admin can add it again', `data-sec="${esc(sec)}" data-id="${esc(id)}"`)}` : '') : sec === 'thermostats' ? row('page-arrange', 'grip', 'Move', 'On the Climate page', 'data-v="climate"') : homeCam ? row('hide-item', 'eyeoff', 'Hide from Home Screen', 'It stays on Security · show it again in Settings → Home Page', `data-sec="${HOME_CARDS}" data-id="card.camera"`) : sec && !(homeMedia && homePlayers(ctx).ids.length < 2) ? row('move', 'grip', 'Reorder', `In ${shortcut ? 'the favorites' : sectionLabel(m, sec)}`, `data-sec="${esc(sec)}"`) : ''}
    ${shortcut ? row('add-sc', 'plus', 'Add more favorites', 'Scripts, scenes, lights & more') : ''}
    ${pz && pz.kind === 'preset' && !pz.home ? row('hide-item', 'trash', 'Remove position', 'Only from this display · add it again any time', `data-id="${esc(id)}" data-sec="${esc(sec)}"`) : ''}
    ${sec && !camSc && !homeCam && !(pz && pz.kind === 'preset' && !pz.home) ? row('hide-item', 'eyeoff', shortcut ? 'Remove from favorites' : climateSc ? 'Remove from Climate' : homeMedia ? 'Remove from Home' : 'Hide', shortcut || homeMedia || climateSc ? shortcut || climateSc ? 'You can add it again' : 'Add it back with + Add' : sec === 'players' ? 'Everywhere on this display' : sec.startsWith('sensors:') ? 'And leave it out of the room’s reading' : `From ${sectionLabel(m, sec)} on this display`, `data-sec="${esc(sec)}" data-id="${esc(id)}"`) : ''}
    ${details}
  </div>${foot}`;
}

/**
 * Lights, fans and shades: hold one out of every All off button (3.0.0, profile `allOffSkip`). The row says what it does
 * now (*Exclude from All off*) and flips to *Include in All off* once it's held out. Speakers and TVs: All Media Off (3.1.0). Switches have no row: no All off button touches them.
 */
function allOffRow(e, p, row) {
  if (e?.id?.startsWith('media_player.')) {   // All media off on the Media page (3.1.0)
    const out = (p.allOffSkip || []).includes(e.id);
    return row('alloff-toggle', out ? 'power' : 'hand', out ? 'Include in All media off' : 'Exclude from All media off',
      out ? 'Now left on when All media off is tapped' : 'All media off will leave this one on', `data-id="${esc(e.id)}"`);
  }
  // Switches since 3.7.1 (a room's All off turns them off), not a washer's or dryer's; appliances start held out (isHeldOut).
  if (!e?.id || !(e.kind === 'light' || e.kind === 'fan' || (e.kind === 'switch' && !e.laundry) || (e.kind === 'cover' && !e.access))) return '';
  const out = isHeldOut(p, e), shade = e.kind === 'cover';
  const label = shade ? (out ? 'Include in Open all and Close all' : 'Exclude from Open all and Close all') : out ? 'Include in All off' : 'Exclude from All off';
  const sub = shade
    ? (out ? 'Now left where it is when every shade in its room opens or closes' : 'Opening or closing every shade in its room will leave this one where it is')
    : out ? (isAppliance(e) && !(p.allOffSkip || []).includes(e.id) ? 'An appliance: left on by All off unless you include it' : 'Now stays on when All off is tapped') : `All off buttons will turn off everything else and leave this ${e.kind === 'fan' ? 'fan' : e.kind === 'switch' ? 'switch' : 'light'} on`;
  return row('alloff-toggle', out ? 'power' : 'hand', label, sub, `data-id="${esc(e.id)}"`);
}

const ROOM_PLAYERS = 3;   // a room panel folds the rest away

/**
 * A room's full panel: Lights, then Fans, then Scenes and Media (the speakers and TVs on in Settings → Media), each under its own heading. Lights and fans
 * keep this display's order and hiding (the same section as the room's tiles on Home).
 */
export function roomSheet(ctx, roomId, {showOffline = false, showPlayers = false} = {}) {
  const {m} = ctx, R = roomOf(ctx, roomId);
  if (!R) return '';
  const sec = `room:${roomId}`, ids = roomDeviceIds(ctx, roomId, true);
  const lights = ids.filter(id => m.entities[id].kind === 'light'), fans = ids.filter(id => m.entities[id].kind === 'fan');
  const allSwitches = ids.filter(id => m.entities[id].kind === 'switch'), washSw = allSwitches.filter(id => m.entities[id].laundry), switches = allSwitches.filter(id => !m.entities[id].laundry), covers = ids.filter(id => m.entities[id].kind === 'cover');
  const appl = ids.filter(id => ['humidifier', 'vacuum'].includes(m.entities[id].kind)), applOn = appl.filter(id => m.entities[id].available && airvacBusy(m.entities[id])).length;
  const locks = ids.filter(id => m.entities[id].kind === 'lock'), doors = ids.filter(id => m.entities[id].kind === 'opening');
  const switchesOn = switches.filter(id => m.entities[id].on).length, coversOpen = covers.filter(id => ['open', 'opening'].includes(m.entities[id].state)).length;
  // Washers and dryers (GitHub #16): one tile each, and the sensors put here by hand for them fold into it
  const wash = R.space ? [] : roomLaundry(m, {...R, id: roomId}, ids), washSensors = new Set(wash.flatMap(a => a.sensors || []));
  const lines = arranged(ctx.p, sec, (R.readings || []).filter(id => m.readings[id] && !washSensors.has(id)));
  const washing = R.space ? [] : roomLaundry(m, {...R, id: roomId}).filter(a => a.phase === 'running');   // GitHub #58
  const real = lights.map(id => m.entities[id]).filter(e => !e.members);
  const lightsOn = real.filter(e => e.on).length, fansOn = fans.filter(id => m.entities[id].on).length;
  const players = R.space ? [] : roomPlayersOn(ctx.p, m, roomId), few = players.length > ROOM_PLAYERS + 1 && !showPlayers ? players.slice(0, ROOM_PLAYERS) : players;
  const scenes = arranged(ctx.p, `scenes:${roomId}`, (R.scenes || []).filter(id => m.entities[id])).length || ctx.arrange === `scenes:${roomId}` ? sceneChips(ctx, roomId) : '';
  // All off (3.7.1: switches too, but not appliances or anything held out)
  // Item 140: a room that has something All off could turn off keeps the button's space while nothing is on, so the heading
  // (and a long name that wraps beside it) doesn't change height when a light comes on. The space is empty, not a faded button.
  const hasOff = real.length + fans.length > 0 || switches.some(id => !isHeldOut(ctx.p, m.entities[id]));
  const anyOn = lightsOn + fansOn > 0 || switches.some(id => m.entities[id].on && !m.entities[id].laundry && !isHeldOut(ctx.p, m.entities[id]));
  const cols = n => (n > 2 ? 3 : 2);
    // Device tiles (item 111): Small and Small with photos make the panel's tiles short; the players follow, as with Short before.
  const tsize = deviceTileSize(ctx.p, ctx.layout?.name), short = tsize === 'small' || tsize === 'smallphoto', dts = short ? ' dt-s' : '';
  // Offline devices fold away behind "N offline" (all show while arranging), so working ones stay on top.
  const arranging = ctx.arrange === sec;
  const group = (title, sub, list) => {
    const off = list.filter(id => !m.entities[id].available), fold = !arranging && off.length > 1;
    const shown = fold && !showOffline ? list.filter(id => m.entities[id].available) : list;
    return `<div class="rs-group" data-key="rs-${title}"><div class="sect-t">${title}<span class="n">${esc(sub)}</span></div>
    ${shown.length ? `<div class="tiles${dts}" ${sectionAttr(sec)} style="grid-template-columns:repeat(${cols(list.length)},1fr)">${roomTiles(ctx, roomId, shown).join('')}</div>` : ''}
    ${fold ? `<button class="chip ghost more-off" data-act="room-offline" aria-expanded="${showOffline}">${icon(showOffline ? 'minus' : 'plus')}${showOffline ? 'Hide' : 'Show'} ${off.length} offline</button>` : ''}</div>`;
  };
  const own = R.space ? R.items.length : R.lights.length + R.fans.length + (R.switches || []).length + (R.appliances || []).length + (R.covers || []).filter(id => !m.entities[id].access).length;
  const nothing = !ids.length && !lines.length && !wash.length ? `<div class="empty">${own ? 'Everything here is hidden on this display.' : R.space ? 'Nothing added yet. Hold the card on Home and choose Add devices.' : 'No lights, fans, switches or shades in this room.'}</div>` : '';
  const status = [lightsOn ? `${lightsOn} light${lightsOn === 1 ? '' : 's'} on` : '', fansOn ? `${fansOn} fan${fansOn === 1 ? '' : 's'} on` : '', switchesOn ? `${switchesOn} switch${switchesOn === 1 ? '' : 'es'} on` : '', coversOpen ? `${coversOpen} open` : '', washing.length ? washingText(washing) : '', airvacRoomText(appl.map(id => m.entities[id]))].filter(Boolean).join(' · ') || 'Everything is off';
  // The room's readings sit at the right of the title line: temperature at the title's size, humidity under it.
  // Each opens that reading's history graph.
  const rd = (kind, v, text, cls) => `<button class="${cls}" data-act="sensor-history" data-room="${esc(roomId)}" data-kind="${kind}" aria-label="${kind === 'humidity' ? 'Humidity' : 'Temperature'} ${esc(v)}: show history">${esc(text)}</button>`;
  const tv = `${Math.round(R.temperature)}°`, hv = `${Math.round(R.humidity)}%`;
  const reads = R.temperature != null || R.humidity != null ? `<div class="rs-read">${R.temperature != null ? rd('temperature', tv, tv, 'rs-t num') : ''}${R.humidity != null ? rd('humidity', hv, `${hv} humidity`, 'rs-h') : ''}</div>` : '';
  // Room photo in the popup (item 120): the room's picture as a band behind this heading only; no picture, the heading as before.
  const pic = ctx.p.roomPopPhoto ? roomPicLayer(ctx, R) : '';
  // Room activity (item 122): a clock button, for real rooms, while the display hasn't turned it off. Nothing loads until it's tapped.
  // On a phone the heading has no room for it (the room's name would be cut), so it's a button at the end of the panel there.
  const hasAct = ctx.p.roomActivity !== false && !R.space, phone = ctx.layout?.name === 'phone';
  // Room activity is a clock button in the heading on every layout (3.7.1: phones too, in place of a chip at the end).
  const actBtn = hasAct ? `<button class="iconbtn rs-act" data-act="room-activity" data-room="${esc(roomId)}" aria-label="Room activity" title="Room activity">${icon('clock')}</button>` : '';
  // A room's camera (item 124): its cameras as Security shows them (not hidden, online), while the display hasn't turned it off.
  // In the heading beside Room activity; on a phone, beside it at the end of the panel. Nothing streams until one is opened.
  const cams = ctx.p.roomCamera !== false && !R.space ? roomCams(ctx, R) : [];
  const camLabel = cams.length === 1 ? `Camera: ${itemName(m, cams[0])}` : `Cameras (${cams.length})`;
  const camBtn = cams.length && !phone ? `<button class="iconbtn rs-cam" data-act="room-cam" data-room="${esc(roomId)}" aria-label="${esc(camLabel)}" title="${esc(camLabel)}">${icon('camera')}</button>` : '';
  const camChip = cams.length && phone ? `<button class="chip ghost rs-cam-row" data-act="room-cam" data-room="${esc(roomId)}">${icon('camera')}${cams.length === 1 ? 'Camera' : `${cams.length} cameras`}</button>` : '';
  const actRow = camChip ? `<div class="rs-group rs-end-row" data-key="rs-activity">${camChip}</div>` : '';
  // Airing tips (item 123): one quiet line under the status, only when the display turned them on and there's something to say.
  const tip = ctx.p.airTips ? airTip(m, R, ctx.units?.temp) : null;
  const tipLine = tip ? `<span class="rs-tip" data-tip="${tip.kind}">${icon(tip.icon)}${esc(tip.text)}</span>` : '';
  return `<div class="sheet-h${pic ? ' rs-ph' : ''}">${pic}${pic ? '' : `<span class="iconbtn" style="background:var(--track)">${icon(roomIcon(R.name))}</span>`}<div class="rs-title"><h2>${esc(R.name)}</h2><span>${esc(status)}</span>${tipLine}</div>${reads}<span class="end" style="display:flex;gap:8px">${camBtn}${actBtn}${anyOn ? `<button class="chip rs-off" data-act="room-off" data-room="${esc(roomId)}" aria-label="Turn off the lights and fans" title="Lights and fans">${icon('power')}<span class="lbl">All off</span></button>` : hasOff ? `<span class="chip rs-off rs-keep" aria-hidden="true">${icon('power')}<span class="lbl">All off</span></span>` : ''}${closeX}</span></div>
    <div class="room-panel" data-tiles="${short ? 'short' : 'large'}">
      ${lights.length ? group('Lights', real.length ? `${lightsOn} of ${real.length} on` : '', lights) : ''}
      ${fans.length ? group('Fans', fansOn ? `${fansOn} on` : 'Off', fans) : ''}
      ${wash.length || washSw.length ? `<div class="rs-group" data-key="rs-laundry"><div class="sect-t">Laundry<span class="n">${esc((n => (n ? `${n} running` : 'Not running'))(wash.filter(a => a.phase === 'running').length + washSw.filter(id => m.laundry?.find(a => a.id === m.entities[id].laundry)?.phase === 'running').length))}</span></div><div class="tiles${dts}" ${washSw.length ? sectionAttr(sec) : ''} style="grid-template-columns:repeat(${cols(wash.length + washSw.length)},1fr)">${roomTiles(ctx, roomId, washSw).join('')}${wash.map(a => laundryRoomTile(a, ctx.use24, ctx.now)).join('')}</div></div>` : ''}
      ${switches.length ? group('Switches', switchesOn ? `${switchesOn} on` : 'Off', switches) : ''}
      ${appl.length ? group('Appliances', applOn ? `${applOn} running` : 'Not running', appl) : ''}
      ${covers.length ? group('Shades & covers', coversOpen ? `${coversOpen} open` : 'Closed', covers) : ''}
      ${locks.length ? group('Locks', (n => (n ? `${n} unlocked` : 'Locked'))(locks.filter(id => m.entities[id].locked !== true).length), locks) : ''}
      ${doors.length ? group('Doors & windows', (n => (n ? `${n} open` : 'Closed'))(doors.filter(id => m.entities[id].open || !m.entities[id].available).length), doors) : ''}
      ${nothing}
      ${lines.length ? `<div class="rs-group" data-key="rs-lines"><div class="sect-t">Sensors</div><div class="rs-lines" ${sectionAttr(sec)}>${lines.map(id => { const x = m.readings[id], b = itemBits(ctx, sec, id); return `<button class="page-row${x.lit ? ' lit' : ''}${b.cls}" ${b.on ? '' : `data-act="more" data-id="${esc(id)}"`} ${b.attrs} data-key="rl-${esc(id)}${b.on ? '-mv' : ''}">${b.badge}<span class="ic">${entityIcon(x)}</span><b>${esc(x.name)}</b><small class="num">${esc(x.text)}</small></button>`; }).join('')}</div></div>` : ''}
      ${scenes ? `<div class="rs-group" data-key="rs-scenes"><div class="sect-t">Scenes</div>${scenes}</div>` : ''}
      ${players.length ? `<div class="rs-group rs-media" data-key="rs-media"><div class="sect-t">Media</div>${few.map(e => playerRow(e, ctx, {hold: `data-hold="${esc(e.id)}" data-sec="players"`, multi: short || players.length > 1})).join('')}
        ${players.length > ROOM_PLAYERS + 1 ? `<button class="chip ghost more-off" data-act="room-players" aria-expanded="${showPlayers}">${icon(showPlayers ? 'minus' : 'plus')}${showPlayers ? 'Show fewer' : `Show ${players.length - few.length} more`}</button>` : ''}</div>` : ''}
      ${actRow}
    </div>`;
}

/**
 * A humidifier's or dehumidifier's popup (item 164): on and off, the humidity now and the target (− and +, in its own steps and
 * range), and its modes. A robot vacuum's: what it's doing and its battery, Start or Pause, Dock and Locate as it allows, and its
 * fan speeds. Every button is a Home Assistant call; nothing here changes the dashboard.
 */
export function airvacSheet(ctx, id) {
  const e = ctx.m.entities[id];
  if (!e) return '';
  const R = ctx.m.rooms[e.room], text = airvacStatus(e), busy = e.available && airvacBusy(e);
  const head = `<div class="sheet-h"><span class="iconbtn" style="background:${busy ? 'color-mix(in srgb,var(--accent) 20%,transparent);color:var(--accent)' : 'var(--track)'}">${entityIcon(e)}</span><div><h2>${esc(e.name)}</h2><span>${esc([text, R?.name].filter(Boolean).join(' · '))}</span></div><span class="end">${closeX}</span></div>`;
  if (!e.available) return `${head}<div class="empty">Home Assistant can’t reach it right now.</div>`;
  const chips = (what, list, now) => `<div class="chips av-chips">${list.map(v => `<button class="chip${v === now ? ' accent' : ''}" data-act="airvac-set" data-id="${esc(id)}" data-what="${what}" data-v="${esc(v)}" aria-pressed="${v === now}">${esc(String(v).replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()))}</button>`).join('')}</div>`;
  if (e.kind === 'humidifier') {
    const t = e.target, step = (dir, ic, label) => `<button class="iconbtn" data-act="airvac-set" data-id="${esc(id)}" data-what="target" data-v="${t == null ? '' : t + dir * e.step}" aria-label="${label}"${t == null || (dir < 0 ? t <= e.min : t >= e.max) ? ' disabled' : ''}>${icon(ic)}</button>`;
    return `${head}
    ${e.tankFull ? `<p class="av-note">${icon('alert')}The water tank is full: empty it to keep ${e.dry ? 'drying' : 'running'}.</p>` : ''}
    <div class="av-read"><div><small>Now</small><b class="num">${e.current != null ? `${Math.round(e.current)}%` : '–'}</b></div>
      <div class="av-target"><small>${e.dry ? 'Dry to' : 'Target'}</small><span class="av-step">${step(-1, 'minus', 'Lower the target')}<b class="num">${t != null ? `${Math.round(t)}%` : '–'}</b>${step(1, 'plus', 'Raise the target')}</span></div></div>
    ${e.modes.length ? `<div class="sect-t">Mode</div>${chips('mode', e.modes, e.mode)}` : ''}
    <div class="sheet-actions"><button class="btn${e.on ? '' : ' primary'}" data-act="airvac-set" data-id="${esc(id)}" data-what="${e.on ? 'off' : 'on'}">${icon('power')}${e.on ? 'Turn off' : 'Turn on'}</button></div>`;
  }
  const btns = vacuumButtons(e);
  return `${head}
    ${e.error ? `<p class="av-note">${icon('alert')}${esc(e.error)}</p>` : ''}
    ${e.battery != null ? `<div class="av-batt"><span class="av-bar"><i style="width:${Math.max(0, Math.min(100, e.battery))}%"></i></span><b class="num">${Math.round(e.battery)}%</b></div>` : ''}
    ${e.fanSpeeds.length && (e.features & VAC.fanSpeed) ? `<div class="sect-t">Suction</div>${chips('fan', e.fanSpeeds, e.fanSpeed)}` : ''}
    ${btns.length ? `<div class="sheet-actions av-acts">${btns.map(([w, label, ic], i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-act="airvac-set" data-id="${esc(id)}" data-what="${w}">${icon(ic)}${label}</button>`).join('')}</div>` : '<div class="empty">This vacuum takes no commands from Home Assistant.</div>'}`;
}

/** PG Dash's line icons that make sense for a device (item 147), in the order the picker shows them. */
export const ICON_CHOICES = ['bulb', 'lamp', 'desk', 'ceiling', 'chandelier', 'fan', 'plug', 'power', 'tv', 'monitor', 'speaker', 'music', 'radio', 'film', 'game', 'remote',
  'camera', 'lock', 'unlock', 'door', 'dooropen', 'window', 'garage', 'blinds', 'shade', 'drapes', 'thermo', 'flame', 'snow', 'droplet', 'wind', 'vacuum', 'washer', 'dryer',
  'bed', 'sofa', 'bath', 'utensils', 'closet', 'stairs', 'tree', 'sun', 'moon', 'sparkles', 'heart', 'bell', 'car', 'bolt', 'battery', 'phone', 'tablet', 'gauge', 'home'];

/**
 * Change icon (item 147): PG Dash's line icons, and inside Home Assistant any of its own (mdi:), by name. On this display only; Default
 * goes back to the icon PG Dash would draw. Home Assistant is never changed.
 */
export function iconSheet(ctx, s, haIcons = false) {
  const e = ctx.m.entities[s.id];
  if (!e) return '';
  const now = e.pgIcon || '', mdi = now.startsWith('mdi:') ? now : '';
  const cell = (v, inner, label) => `<button class="ic-pick${now === v ? ' on' : ''}" data-act="icon-set" data-id="${esc(e.id)}" data-v="${esc(v)}" aria-label="${esc(label)}" aria-pressed="${now === v}" title="${esc(label)}">${inner}</button>`;
  return `<div class="sheet-h"><span class="iconbtn" style="background:var(--track)">${entityIcon(e)}</span><div><h2>Change icon</h2><span>${esc(e.name)} · on this display only</span></div><span class="end">${closeX}</span></div>
    <div class="ic-grid" role="group" aria-label="Icons">${cell('', icon(guessIcon({...e, pgIcon: null})), 'Default')}${ICON_CHOICES.map(n => cell(n, icon(n), n)).join('')}</div>
    ${haIcons ? `<div class="sect-t">Home Assistant icon</div><div class="ic-mdi"><label class="search">${mdi ? `<ha-icon icon="${esc(mdi)}"></ha-icon>` : icon('search')}<input data-icon-mdi type="text" placeholder="mdi:lamp" aria-label="Home Assistant icon name" autocomplete="off" spellcheck="false" value="${esc(mdi)}"></label><button class="btn" data-act="icon-set" data-id="${esc(e.id)}" data-v="mdi">Use</button></div>` : ''}`;
}

/** "Are you sure?" for things that open the house up: unlocking, opening the garage, disarming or arming (see sensitiveAction). */
export function confirmSheet({title, detail, ok, ic = 'alert'}) {
  return `<div class="sheet-h"><span class="iconbtn" style="background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)">${icon(ic)}</span><div><h2>${esc(title)}</h2><span>${esc(detail || '')}</span></div><span class="end">${closeX}</span></div>
    <div class="sheet-actions"><button class="btn" data-act="close-sheet">Cancel</button><button class="btn primary" data-act="confirm">${esc(ok)}</button></div>`;
}

/**
 * Why the Home microphone button is unavailable on this display, and what's needed. If the switch turns up while
 * the panel is open, it says so and offers the toggle there.
 */
export function micSheet(mic) {
  const na = mic.status === 'unavailable';
  const head = `<div class="sheet-h"><span class="iconbtn vmic ${micClass(mic)}">${icon(mic.status === 'live' ? 'mic' : 'micoff')}</span><div><h2>${na ? 'Microphone unavailable' : mic.status === 'live' ? 'Microphone on' : 'Microphone muted'}</h2><span>${esc(na ? mic.why : 'This display can control its voice assistant now.')}</span></div><span class="end">${closeX}</span></div>`;
  return na ? `${head}${mic.fix ? `<p class="fix">${esc(mic.fix)}</p>` : ''}<div class="sheet-actions"><button class="btn" data-act="close-sheet">OK</button></div>`
    : `${head}<div class="sheet-actions"><button class="btn" data-act="close-sheet">Close</button><button class="btn primary" data-act="mic">${mic.status === 'live' ? 'Mute microphone' : 'Unmute microphone'}</button></div>`;
}

export function alertsSheet(issues) {
  return `<div class="sheet-h"><span class="iconbtn" style="background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)">${icon('alert')}</span><div><h2>Needs attention</h2><span>${issues.length} item${issues.length === 1 ? '' : 's'}</span></div><span class="end">${closeX}</span></div>
    <div class="status">${issues.map(alertRow).join('') || '<div class="empty">All clear.</div>'}</div>`;
}

/** Tiles' Around the house: a line each for alerts and security that opens its list, then Classic's lights, media and laundry, with a line per player. */
export function houseSheet(ctx) {
  const {alerts, security} = houseSummary(ctx), rows = [];
  const listRow = (page, ic, title, sub) => houseRow(page, ic, title, sub, 'warn').replace('data-act="nav"', 'data-act="house-list"');
  if (alerts) rows.push(listRow('alerts', 'alert', `${alerts} need${alerts === 1 ? 's' : ''} attention`, 'See the list'));
  else if (alerts === 0) rows.push(houseRow('alerts', 'check', 'Nothing needs attention', 'No alerts', 'ph-ok'));
  if (security) {
    const {count, items, open} = security, line = secureLine(ctx);
    if (count) rows.push(listRow('security', 'shieldalert', `${count} security alert${count === 1 ? '' : 's'}`, items.map(i => i.title).join(', ')));
    else if (!open.length) rows.push(houseRow('security', 'shield', lockSettling(ctx.m) || 'All secure', 'Nothing needs attention', 'ph-ok'));
    if (line) rows.push(line);
  }
  const n = (alerts || 0) + (security ? security.count + security.open.length : 0);
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${icon('home')}</span><div><h2>Around the house</h2><span>${n ? 'Needs a look' : 'All good'}</span></div><span class="end">${closeX}</span></div>
    ${rows.length ? `<div class="ph-rows">${rows.join('')}</div>` : ''}${houseRows(ctx, {eachPlayer: true})}`;
}

/** A phone's Around the house list: everything that needs attention. A tap on one opens its page. */
export function houseAllSheet(ctx) {
  const line = hasService(ctx.p, 'security') ? secureLine(ctx) : '';
  const items = houseAttention(ctx), n = items.length + (line ? secureOn(ctx).length : 0);
  const rows = items.map(i => `<button class="alert ${i.severity === 'info' ? 'ok' : i.severity}" data-act="nav" data-v="${i.page}"><span class="ic">${icon(i.page === 'alerts' ? 'alert' : 'shieldalert')}</span><div><b>${esc(i.title)}</b><span>${esc(i.detail)}</span></div></button>`);
  return `<div class="sheet-h"><span class="iconbtn" style="background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)">${icon('shieldalert')}</span><div><h2>Needs attention</h2><span>${n} item${n === 1 ? '' : 's'}</span></div><span class="end">${closeX}</span></div>
    ${line ? `<div class="ph-rows">${line}</div>` : ''}<div class="status">${rows.join('') || (line ? '' : '<div class="empty">All clear.</div>')}</div>`;
}

/** The list behind Around the house's alerts or security line: what that page counts. A tap on one opens the page. */
export function houseListSheet(ctx, page) {
  const alerts = page === 'alerts';
  const list = alerts ? [...ctx.alerts.safety, ...ctx.alerts.active.map(i => ({title: i.name, detail: issueLine(i, ctx.now), severity: i.severity}))]
    : houseSummary(ctx).security?.items || [];
  const rows = list.map(i => `<button class="alert ${i.severity}" data-act="nav" data-v="${page}"><span class="ic">${icon(alerts ? 'alert' : 'shieldalert')}</span><div><b>${esc(i.title)}</b><span>${esc(i.detail)}</span></div></button>`);
  return `<div class="sheet-h"><span class="iconbtn" style="background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)">${icon(alerts ? 'alert' : 'shieldalert')}</span><div><h2>${alerts ? 'Alerts' : 'Security'}</h2><span>${list.length} item${list.length === 1 ? '' : 's'}</span></div><span class="end">${closeX}</span></div>
    <div class="status">${rows.join('') || '<div class="empty">All clear.</div>'}</div>`;
}

export const PICKER_GROUPS = ['Scripts', 'Scenes', 'Toggles', 'Lights', 'Switches', 'Buttons', 'Device buttons'];

/**
 * The shortcut picker. The list part is re-rendered on its own while typing in the search box. `pick` adapts it for another
 * list (Clock Mode's quick actions): its title, its count and an entry of its own to put first.
 */
export function pickerSheet(m, chosen, group, query, pick = null, ids = false) {
  const src = pick ? pick.source || null : 'shortcuts', GROUPS = src === 'climate' ? CLIMATE_PICKS : src === 'camera' ? CAM_PICKS : src === 'pgbutton' ? PG_PICKS : src === 'lightmon' ? ['Lights'] : src === 'shortcuts' ? SC_PICKS : PICKER_GROUPS;
  const counts = Object.fromEntries(GROUPS.map(g => [g, g === pick?.leadGroup ? pick.leadCount : pickerItems(m, g, '', src).length]));
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${icon('plus')}</span><div><h2>${pick ? esc(pick.title) : 'Add favorites'}</h2><span>${pick ? pick.note : `<b>${chosen.length}</b> on this display`}</span></div><span class="end"><button class="btn primary" data-act="close-sheet" style="height:44px">Done</button></span></div>
    <div class="picker-top"><div class="seg picker-tabs" style="margin:0">${GROUPS.filter(g => counts[g]).map(g => `<button data-act="pgroup" data-g="${esc(g)}" aria-pressed="${g === group}">${esc(g === 'Device buttons' ? 'More' : g)} <span style="opacity:.5">${counts[g]}</span></button>`).join('')}</div>
      <label class="search">${icon('search')}<input data-picker-search type="search" placeholder="Search all" value="${esc(query)}"></label></div>
    <div class="picker" data-picker-list>${query || (pick?.leadGroup && pick.leadGroup !== group) ? '' : pick?.lead || ''}${pickerList(m, chosen, group, query, ids, src)}</div>`;
}

export function pickerList(m, chosen, group, query, ids = false, source = null) {
  const items = pickerItems(m, query ? null : group, query, source);
  if (!items.length) return `<div class="empty">${query ? 'Nothing matches.' : 'Nothing here.'}</div>`;
  return items.map(e => {
    const on = chosen.includes(e.id);
    // 3.7.1: a light's room follows its name on the same line (each in its own size and color), and the second line is its ID, as for
    // switches and fans; no ID squeezed in at the right.
    const room = e.kind === 'light' && !query ? m.rooms[e.room]?.name || '' : '';
    return `<button class="pick ${on ? 'sel' : ''}" data-act="pick" data-id="${esc(e.id)}"><span class="ic">${entityIcon(e)}</span><span style="min-width:0"><b>${esc(e.name)}${room ? `<small class="pk-room">${esc(room)}</small>` : ''}</b>${room && !ids ? '' : `<small>${esc(query ? `${e.group} · ${e.id}` : e.id)}</small>`}</span><span class="st">${on ? icon('check') : ''}</span></button>`;
  }).join('');
}

/** Home's own shortcuts: the usual groups, and any sensor to read at a glance (item 167). */
const SC_PICKS = [...PICKER_GROUPS, 'Sensors'];

/** The Climate page's shortcut picker (2.37.0): only what a tap turns on or off, or opens and closes. */
const CLIMATE_PICKS = ['Lights', 'Fans', 'Switches', 'Shades'];
const CLIMATE_KIND = {light: 'Lights', fan: 'Fans', switch: 'Switches', cover: 'Shades'};
const CAM_PICKS = ['Lights', 'Switches', 'Fans', 'Shades', 'Garage & gates', 'Locks', 'Scenes', 'Scripts'];
const CAM_KIND = {...CLIMATE_KIND, lock: 'Locks'};
/** The PG button's picker (3.0.0): Clock Mode and the pages (its own rows, `pick.lead`), Home's shortcut groups, and locks (a tap locks; unlocking asks first). */
export const PG_LEAD = 'Clock & pages';
const PG_PICKS = [PG_LEAD, ...PICKER_GROUPS, 'Locks'];

function pickerItems(m, group, query, source = null) {
  const q = (query || '').trim().toLowerCase();
  if (source === 'climate') {
    return Object.values(m.entities).filter(e => CLIMATE_KIND[e.kind] && !(e.kind === 'cover' && e.access))   // never a garage, gate or door
      .map(e => ({...e, name: e.kind === 'light' ? e.name : e.fullName || e.name, group: CLIMATE_KIND[e.kind]}))
      .filter(e => (!group || e.group === group) && (!q || `${m.rooms[e.room]?.name || ''} ${e.name}`.toLowerCase().includes(q) || e.id.includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  if (source === 'camera') {   // a camera popup's: what a tap runs, locks, and garages and gates (their tap opens their panel)
    const own = Object.values(m.entities).filter(e => CAM_KIND[e.kind]).map(e => ({...e, name: e.kind === 'light' ? e.name : e.fullName || e.name, group: e.kind === 'cover' && e.access ? 'Garage & gates' : CAM_KIND[e.kind]}));
    const acts = m.shortcuts.map(id => m.entities[id]).filter(e => e && ['scene', 'script'].includes(e.id.split('.')[0])).map(e => ({...e, name: e.fullName || e.name}));
    return [...own, ...acts].filter(e => (!group || e.group === group) && (!q || `${m.rooms[e.room]?.name || ''} ${e.name}`.toLowerCase().includes(q) || e.id.includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  if (source === 'lightmon') {   // Settings → Rooms → Lights (3.0.6): the lights Around the house can count, groups aside
    return Object.values(m.entities).filter(e => e.kind === 'light' && !e.members && e.room).map(e => ({...e, group: 'Lights'}))
      .filter(e => !q || `${m.rooms[e.room]?.name || ''} ${e.name}`.toLowerCase().includes(q) || e.id.includes(q))
      .sort((a, b) => (m.rooms[a.room]?.name || '').localeCompare(m.rooms[b.room]?.name || '') || a.name.localeCompare(b.name));
  }
  if (source === 'pgbutton') {
    const locks = Object.values(m.entities).filter(e => e.kind === 'lock').map(e => ({...e, name: e.fullName || e.name, group: 'Locks'})).sort((a, b) => a.name.localeCompare(b.name));
    if (group === PG_LEAD) return [];
    return [...(group === 'Locks' ? [] : pickerItems(m, group, query)), ...locks].filter(e => (!group || (e.kind === 'light' ? group === 'Lights' : e.group === group))
      && (!q || `${e.kind === 'light' && m.rooms[e.room] ? `${m.rooms[e.room].name} ` : ''}${e.name}`.toLowerCase().includes(q) || e.id.includes(q)));
  }
  if (source === 'shortcuts') {   // item 167: Home's shortcuts can be any sensor too, read-only, after the rest
    const sens = group && group !== 'Sensors' ? [] : (m.sensorList?.() || []).filter(s => !m.entities[s.id]).map(s => ({...s, name: s.fullName, group: 'Sensors'}))
      .filter(s => !q || `${m.rooms[s.room]?.name || ''} ${s.name}`.toLowerCase().includes(q) || s.id.includes(q));
    return group === 'Sensors' ? sens : [...pickerItems(m, group, query), ...sens];
  }
  const lights = Object.values(m.entities).filter(e => e.kind === 'light').sort((a, b) => a.name.localeCompare(b.name));
  const roomOf = e => (e.kind === 'light' && m.rooms[e.room] ? `${m.rooms[e.room].name} ` : '');
  const named = e => e && {...e, name: e.kind === 'light' ? e.name : e.fullName || e.name};
  return [...m.shortcuts.map(id => named(m.entities[id])), ...lights, ...(m.switches || []).map(id => named(m.entities[id])), ...m.deviceButtons.map(id => named(m.entities[id]))].filter(e => e
    && (!group || (e.kind === 'light' ? group === 'Lights' : e.group === group))
    && (!q || `${roomOf(e)}${e.name}`.toLowerCase().includes(q) || e.id.includes(q)));
}

/**
 * A camera's live view (2.43.0): drawn as on Security, large, with its name and a badge from `st` (camStatus() in
 * src/core/camstatus.js): Live, Connecting, Reconnecting, Snapshot, No connection or Offline, each in its own color. The
 * snapshot sits under the video, so it shows until the first frame and whenever the video can't come through.
 */
/** A room's cameras (item 124): in its area, as Security shows them (Security's order, its hidden ones left out, offline ones too). */
export function roomCams({m, p}, R) {
  return arranged(p, 'cameras', R?.cameras || []).filter(id => m.entities[id]?.kind === 'camera' && m.entities[id].available);
}

/**
 * Several cameras in a room (item 124; 3.7.1 as pictures): each camera's snapshot with its name, as on Security and Tiles, to pick
 * one; a tap opens its live view, a hold its menu (Security's, section `cameras`). Snapshots only: nothing streams until one is opened.
 */
export function roomCamsSheet(ctx, roomId) {
  const {m, hassUrl = u => u, camTick = 0} = ctx, R = m.rooms[roomId], ids = R ? roomCams(ctx, R) : [];
  if (!ids.length) return '';
  const tile = id => {
    const e = m.entities[id], b = itemBits(ctx, 'cameras', id), src = e.picture ? `${hassUrl(e.picture)}${e.picture.includes('?') ? '&' : '?'}t=${camTick}` : '';
    return `<button class="cam" data-act="room-cam-pick" data-id="${esc(id)}" ${b.attrs} data-key="rc-cam-${esc(id)}" aria-label="${esc(itemName(m, id))}: live view">
      <span class="nofeed">${icon('camera')}</span>${src ? `<img class="feed" src="${esc(src)}" alt="" onerror="this.style.visibility='hidden'" onload="this.style.visibility=''">` : ''}
      <span class="lbl">${esc(itemName(m, id))}</span></button>`;
  };
  return `<div class="sheet-h"><span class="iconbtn" style="background:var(--track)">${icon('camera')}</span><div><h2>Cameras</h2><span>${esc(R.name)} · tap one for live video</span></div><span class="end">${closeX}</span></div>
    <div class="room-cams">${ids.map(tile).join('')}</div>`;
}

export function cameraSheet(ctx, id, st, moving = null) {
  const {m, p} = ctx, e = m.entities[id];
  if (e?.kind !== 'camera') return '';
  const name = itemName(m, id), room = m.rooms[e.room]?.name, area = room && room !== name ? room : '';
  const src = e.picture ? `${ctx.hassUrl(e.picture)}${e.picture.includes('?') ? '&' : '?'}t=${ctx.camTick || 0}` : '';
  const side = `${e.ptz ? ptzPart(ctx, e, moving) : ''}${camShortcutsPart(ctx, e)}`;
  const retry = ['stalled', 'nostream'].includes(st.key) ? '<button class="btn" data-act="cam-retry">Try again</button>' : '';
  return `<div class="sheet-h"><span class="iconbtn cv-ic" data-st="${st.key}">${icon('camera')}</span><div><h2>${esc(name)}</h2><span>${esc(area ? `${area} · ` : '')}<b class="cv-word" data-st="${st.key}">${esc(st.detail)}</b></span></div><span class="end">${closeX}</span></div>
    <div class="cv-body${e.ptz ? ' has-ptz' : ''}${side ? ' has-side' : ''}"><div class="cv" data-st="${st.key}" data-key="cv-${esc(id)}">
      <span class="nofeed">${icon('camera')}</span>${src && e.available ? `<img class="feed" src="${esc(src)}" alt="" onerror="this.style.visibility='hidden'" onload="this.style.visibility=''">` : ''}
      ${e.available ? `<span class="cam-stream" data-camera-stream="${esc(id)}" data-keep></span>` : ''}
      <span class="cv-st" role="status" aria-live="polite"><i></i>${esc(st.label)}</span>
      <span class="lbl">${esc(name)}</span></div>
    ${side ? `<div class="cv-side">${side}</div>` : ''}</div>
    ${p.showIds ? menuIdLine(id) : ''}
    <div class="sheet-actions">${retry}<button class="btn" data-act="more" data-id="${esc(id)}">Open in Home Assistant</button><button class="btn primary" data-act="close-sheet">Done</button></div>`;
}

/**
 * A PTZ camera's controls in its live view (2.44.0, ptz.js): its positions (Home, then the names saved on this display),
 * its patrols from UniFi Protect with the one running lit, and person tracking. Each position and patrol holds for the
 * standard menu (rename, move, hide or remove). `moving`: the position just tapped, lit for a moment: Home Assistant
 * doesn't report where the camera points, so nothing claims it has arrived.
 */
function ptzPart(ctx, e, moving) {
  const {p} = ctx, z = e.ptz, off = !e.available;
  const chips = (sec, list, chip) => `<div class="rscenes cv-chips" ${sectionAttr(sec)}>${arranged(p, sec, list.map(x => x.id)).map(id => chip(list.find(x => x.id === id), itemBits(ctx, sec, id))).join('')}</div>`;
  const hiddenN = sec => (p.hidden?.[sec] || []).length;
  const hid = sec => (hiddenN(sec) && !p.locked ? `<button class="chip ghost" data-act="show-hidden" data-sec="${esc(sec)}">${icon('eyeoff')}Hidden (${hiddenN(sec)})</button>` : '');
  const ps = ptzSection(e.id), pt = patrolSection(e.id);
  const preset = (x, b) => `<button class="chip${x.id === moving ? ' on' : ''}${b.cls}" ${b.on ? '' : `data-act="ptz-go" data-id="${esc(x.id)}"`} ${b.attrs} ${off ? 'disabled' : ''} data-key="pz-${esc(x.id)}${b.on ? '-mv' : ''}">${b.badge}${icon(x.home ? 'home' : 'pin')}${esc(x.name)}${x.id === moving ? '<small> · moving</small>' : ''}</button>`;
  const patrol = (x, b) => { const on = z.patrol.active === x.value; return `<button class="chip${on ? ' on' : ''}${b.cls}" ${b.on ? '' : `data-act="${on ? 'ptz-stop' : 'ptz-patrol'}" data-id="${esc(on ? e.id : x.id)}"`} aria-pressed="${on}" ${b.attrs} ${off || !z.patrol.available ? 'disabled' : ''} data-key="pp-${esc(x.id)}${b.on ? '-mv' : ''}">${b.badge}${icon(on ? 'stop' : 'rotate')}${esc(x.name)}${on ? '<small> · patrolling</small>' : ''}</button>`; };
  const add = p.locked ? '' : `<button class="chip ghost" data-act="ptz-add" data-id="${esc(e.id)}">${icon('plus')}Add position</button>`;
  return `<div class="cv-ptz" data-key="cv-ptz">
    <div class="sect-t">Positions</div>${chips(ps, z.presets, preset)}<div class="cv-more">${add}${hid(ps)}</div>
    ${z.patrols.length ? `<div class="sect-t">Patrols</div>${chips(pt, z.patrols, patrol)}${hid(pt) ? `<div class="cv-more">${hid(pt)}</div>` : ''}` : ''}
    ${z.tracking ? `<div class="actions-list cv-track">${menuSwitch('ptz-track', 'people', 'Follow people', z.tracking.available ? 'The camera turns to keep a person in view' : 'Not answering right now', z.tracking.on, `data-id="${esc(e.id)}"${z.tracking.available ? '' : ' disabled'}`)}</div>` : ''}
  </div>`;
}

/** A camera popup's shortcuts (3.0): its own, the same on every display (household camShortcuts), in the arrange section `camsc:<object id>`. */
export const camScSection = cam => `camsc:${cam.split('.')[1]}`;
export const camScIds = (ctx, cam) => (ctx.camShortcuts?.[cam] || []).filter(id => ctx.m.entities[id]);

/**
 * The shortcuts under the live view (beside it on wider screens). A tap does what it does on Home, through the same safety
 * rules: a lock locks and unlocking asks first; a garage, gate or door opens its own panel, never moving at a tap. Only an
 * admin sees Add shortcut, and Move and Remove when holding one; everyone else just uses them.
 */
function camShortcutsPart(ctx, cam) {
  const {m, p} = ctx, ids = camScIds(ctx, cam.id), admin = !!ctx.admin && !p.locked, sec = camScSection(cam.id);
  if (!ids.length && !admin) return '';
  const add = admin && ids.length < CAM_SC_MAX && ctx.arrange !== sec ? `<button class="chip ghost" data-act="cam-sc-add" data-id="${esc(cam.id)}">${icon('plus')}Add favorite</button>` : '';
  return `<div class="cv-sc csc" data-key="cv-sc">${ids.length ? `<div class="sect-t">Favorites</div><div class="shortcuts csc-list" ${sectionAttr(sec)}>${ids.map(id => camShortcut(ctx, sec, m.entities[id])).join('')}</div>` : ''}${add ? `<div class="cv-more">${add}</div>` : ''}</div>`;
}

/** Item 179: the doorbell's buttons, this display's choice, under its camera; a tap runs them as a camera favorite's would. */
export function bellButtonsPart(ctx) {
  const ids = (ctx.p.doorbell?.buttons || []).filter(id => ctx.m.entities[id]);
  return ids.length ? `<div class="cv-sc csc bell-sc" data-key="bell-sc"><div class="csc-list shortcuts">${ids.map(id => camShortcut(ctx, 'bell-sc', ctx.m.entities[id])).join('')}</div></div>` : '';
}

const CAM_SC_STATE = {locked: 'Locked', unlocked: 'Unlocked', locking: 'Locking…', unlocking: 'Unlocking…', jammed: 'Jammed', open: 'Open', closed: 'Closed', opening: 'Opening…', closing: 'Closing…'};
function camShortcut(ctx, sec, e) {
  const b = itemBits(ctx, sec, e.id), key = `cvsc-${esc(e.id)}`, safety = e.kind === 'lock' || (e.kind === 'cover' && e.access);
  const small = safety ? CAM_SC_STATE[e.state] || 'Unknown' : ctx.m.rooms[e.room]?.name || '';
  const on = e.kind === 'cover' ? !e.access && e.available && e.state !== 'closed' : e.kind !== 'lock' && e.on;
  const text = sm => `<span class="ic">${entityIcon(e)}</span><span><b>${esc(ctx.p.aliases?.[e.id] || (e.kind === 'light' ? e.name : e.fullName || e.name))}</b><small>${esc(sm)}</small></span>`;
  if (b.on) return `<div class="sc${b.cls}" ${b.attrs} data-key="${key}-mv">${b.badge}${text(small)}</div>`;
  if (e.available === false) return `<button class="sc unavail" ${b.attrs} data-key="${key}">${text('Offline')}</button>`;
  return `<button class="sc ${on ? (e.kind === 'light' ? 'on lit' : 'on') : ''}" data-act="cam-sc-run" ${b.attrs} data-id="${esc(e.id)}" data-key="${key}">${text(small)}</button>`;
}

/** Adding a position to a PTZ camera: its name as saved in UniFi Protect, which Home Assistant can't list. */
export function ptzAddSheet(ctx, s) {
  const e = ctx.m.entities[s.cam];
  if (!e?.ptz) return '';
  return `<div class="sheet-h"><span class="iconbtn" style="background:rgba(var(--glow),.2);color:var(--accent)">${icon('pin')}</span><div><h2>Add a position</h2><span>${esc(itemName(ctx.m, e.id))}</span></div><span class="end">${closeX}</span></div>
    <div class="sect-t">Name in UniFi Protect</div>
    <div class="rename"><input class="field" data-ptz-input value="${esc(s.value || '')}" maxlength="60" placeholder="Front gate" autocomplete="off">
      <button class="btn primary" data-act="ptz-add-save" data-id="${esc(e.id)}">Add</button></div>
    ${s.error ? `<p class="hint cv-err">${icon('alert')} ${esc(s.error)}</p>` : ''}
    <p class="hint">Save the position in the UniFi Protect app first, then type its name exactly as it’s spelled there: Home Assistant can move the camera to it but can’t list them. The button is added on this display only. Tap it to check it works.</p>`;
}

// Rooms: every floor and room this display may reach, with what's on. Tap a room to control it.
import {airvacRoomText} from '../core/airvac.js';
import {roomPlayersOn} from '../core/players.js';
import {icon} from './icons.js';
import {esc} from './html.js';
import {shownRooms} from '../core/quick.js';
import {itemBits, sectionAttr, settingsLink} from './arrange.js';
import {roomDeviceIds, roomLaundry} from './home.js';
import {isHidden} from '../core/arrange.js';
import {padColumns, isStacked} from '../core/pagelayout.js';
import {pageGrid} from './pagegrid.js';
import {airTip} from '../core/airing.js';

const ROOM_ICONS = [
  [/bed|nursery|guest/i, 'bed'], [/bath|powder|wc|shower/i, 'bath'], [/kitchen|pantry|dining/i, 'utensils'],
  [/living|family|den|lounge|great/i, 'sofa'], [/office|study/i, 'monitor'], [/garage|carport/i, 'garage'],
  [/play|game|theater|theatre|media/i, 'game'], [/closet|wardrobe|laundry|utility/i, 'closet'], [/stair|hall|landing/i, 'stairs'],
  [/yard|garden|patio|porch|deck|outside|outdoor|exterior|front|back/i, 'tree'], [/entry|foyer|mud/i, 'door'],
];
export function roomIcon(name) { return (ROOM_ICONS.find(([re]) => re.test(name)) || [null, 'home'])[1]; }

/**
 * Lights on / total and offline counts for a room as this display shows it (hidden devices don't count;
 * groups are counted through their members).
 */
export function roomCounts(ctx, R) {
  const {m, p} = ctx, shown = roomDeviceIds(ctx, R.id, true).map(id => m.entities[id]).filter(Boolean);   // every switch the room panel shows; hidden ones don't count
  const lights = shown.filter(e => e.kind === 'light' && !e.members), switches = shown.filter(e => e.kind === 'switch');
  // Door and window contacts and garage doors in the room that are open now (offline ones are Security's to report).
  const opened = (m.openings || []).map(id => m.entities[id]).filter(e => e?.room === R.id && e.available && e.open && !isHidden(p, 'doors-out', e.id) && !isHidden(p, 'doors-in', e.id));
  const doors = opened.filter(e => e.where === 'outside' || e.where === 'inside');
  const garages = (R.covers || []).map(id => m.entities[id]).filter(e => e?.access && e.available && e.state !== 'closed');
  return {on: lights.filter(e => e.on).length, total: lights.filter(e => e.available).length, offline: lights.filter(e => !e.available).length,
    fansOn: shown.filter(e => e.kind === 'fan' && e.on).length, switchesOn: switches.filter(e => e.on).length,
    things: lights.length + shown.filter(e => e.kind === 'fan').length + switches.length,
    doorsOpen: doors.length, doorOut: doors.some(e => e.where === 'outside'), windowsOpen: opened.filter(e => e.where === 'window').length, garageOpen: garages.length,
    playing: roomPlayersOn(ctx.p, m, R.id).some(e => e.state === 'playing'),
    vacuum: airvacRoomText(shown),   // item 164: a vacuum out cleaning
    washing: roomLaundry(m, R).filter(a => a.phase === 'running'),   // GitHub #58: a running washer or dryer, whatever its Power switch says
    tip: ctx.p.airTips ? airTip(m, R, ctx.units?.temp) : null,   // item 123
    color: (p.roomsColor || []).includes(R.id)};   // GitHub #42: kept in color on this display
}

const several = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/**
 * What a room card says, in order: what's open (in Security's colors), lights, fans and switches on, Playing, offline. With
 * nothing on or open, "All off" for a room that has lights, fans or switches, and nothing for one that has none. At most
 * three parts: past that, what's open and the lights stay, and the rest becomes "+2 more". Each part also carries its icon
 * and count (item 145) for Settings → Rooms → Room line → Icons; `icons` keeps every part and leaves All off out.
 */
/** "Washer running", "Dryer running", "2 running" (GitHub #58). */
export const washingText = list => (list.length === 1 ? `${list[0].kind === 'dryer' ? 'Dryer' : 'Washer'} running` : `${list.length} running`);

export function roomLine(c, icons = false) {
  const open = [
    c.doorsOpen ? [c.doorOut ? 'bad' : 'warn', 'dooropen', c.doorsOpen, c.doorsOpen === 1 ? 'Door open' : `${c.doorsOpen} doors open`] : null,
    c.windowsOpen ? ['bad', 'window', c.windowsOpen, c.windowsOpen === 1 ? 'Window open' : `${c.windowsOpen} windows open`] : null,
    c.garageOpen ? ['bad', 'garage', c.garageOpen, c.garageOpen === 1 ? 'Garage open' : `${c.garageOpen} garage doors open`] : null,
  ].filter(Boolean).map(([tone, ic, n, text]) => ({tone, ic, n, text}));
  // An airing tip (item 123) comes right after what's open, and stays when the line is cut short.
  const first = [...open, ...(c.tip ? [{tone: 'tip', ic: c.tip.icon, text: c.tip.short}] : [])];
  const lights = c.on ? {ic: 'bulb', n: c.on, text: `${several(c.on, 'light')} on`} : null;
  const rest = [c.fansOn ? {ic: 'fan', n: c.fansOn, text: `${several(c.fansOn, 'fan')} on`} : null, c.switchesOn ? {ic: 'plug', n: c.switchesOn, text: `${several(c.switchesOn, 'switch', 'switches')} on`} : null,
    c.playing ? {ic: 'speaker', text: 'Playing'} : null, c.washing?.length ? {ic: c.washing[0].kind, n: c.washing.length > 1 ? c.washing.length : 0, text: washingText(c.washing)} : null, c.vacuum ? {ic: 'vacuum', text: c.vacuum} : null, c.offline ? {ic: 'alert', n: c.offline, text: `${c.offline} offline`} : null].filter(Boolean);
  let parts = [...first, ...[lights, ...rest].filter(Boolean)];
  if (icons) return parts;
  if (parts.length > 3) {
    const keep = [...first, ...(lights ? [lights] : [])].slice(0, 2);
    parts = [...keep, {text: `+${parts.length - keep.length} more`}];
  }
  if (!parts.some(x => x.tone !== 'tip') && c.things) parts = [...parts, {text: 'All off'}];
  return parts;
}

/** The room line's HTML: words (with icons only on what's open and the tip, as before), or icons with their counts (item 145). */
export function roomLineHtml(c, icons = false) {
  const parts = roomLine(c, icons);
  if (icons) return parts.map(x => `<span class="rc-ic${x.tone ? ` rc-open ${x.tone}` : ''}" role="img" aria-label="${esc(x.text)}" title="${esc(x.text)}">${icon(x.ic)}${x.n ? `<i class="num">${x.n}</i>` : ''}</span>`).join('');
  return parts.map(x => (x.tone ? `<span class="rc-open ${x.tone}">${icon(x.ic)}${esc(x.text)}</span>` : `<span>${esc(x.text)}</span>`)).join('<i> · </i>');
}

const floorId = fid => `floor.${String(fid).replace(/[^\w-]/g, '_')}`;

/** Rooms' blocks: each floor. They start in one column across the page; floors dragged to another sit side by side. */
export function roomsBlocks({m, p, layout}) {
  const floors = shownRooms(p, m), ids = floors.map(([fid]) => floorId(fid)), kind = layout?.name;
  return {items: Object.fromEntries(floors.map(([fid, name]) => [floorId(fid), {name: name || 'Rooms', icon: 'stairs'}])), std: isStacked(kind) ? [ids] : padColumns([ids], kind === 'wide' ? 3 : 2)};
}

export function renderRooms(ctx) {
  const {m, p} = ctx;
  const floors = shownRooms(p, m);
  const all = floors.flatMap(([, , rs]) => rs.map(id => roomCounts(ctx, m.rooms[id])));
  const lit = all.filter(c => c.on).length, on = all.reduce((n, c) => n + c.on, 0);
  const floor = ([fid, fname, rs]) => {
    const counts = rs.map(id => roomCounts(ctx, m.rooms[id])), sec = `rooms:${fid}`;
    const temps = rs.map(id => m.rooms[id].temperature).filter(t => t != null);
    const fOn = counts.reduce((n, c) => n + c.on, 0);
    return `<div class="floor" data-key="floor-${esc(fid)}"><div class="floor-h"><h2>${esc(fname)}</h2><span>${fOn} on${temps.length > 1 ? ` · ${Math.round(Math.min(...temps))}–${Math.round(Math.max(...temps))}°` : ''}</span></div>
      <div class="rooms" data-tiles="${p.roomTiles}"${p.roomsGray ? ' data-gray' : ''} ${sectionAttr(sec)}>${rs.map((id, i) => roomCard(m.rooms[id], counts[i], itemBits(ctx, sec, `area.${id}`), roomTile(p, m.rooms[id]), ctx.hassUrl, (p.photoNames === false || p.roomsNoName.includes(id)), p.roomIcons === 'icons')).join('')}</div></div>`;
  };
  const own = pageGrid(ctx, 'rooms', roomsBlocks(ctx), 'floors', ids => ids.map(id => floor(floors.find(([fid]) => floorId(fid) === id))).join(''));
  return `<div class="view scroll" data-key="rooms">
    <div class="page-h"><h1>Rooms</h1><span class="sub">${!all.length ? '' : on ? `${on} light${on === 1 ? '' : 's'} on in ${lit} room${lit === 1 ? '' : 's'}` : 'All lights are off'}</span>
      ${on ? `<div class="end"><button class="chip" data-act="house-off">${icon('power')}All lights off</button></div>` : ''}</div>
    ${floors.length || !Object.keys(m.rooms).length ? '' : `<div class="empty">No rooms are on for this display. ${settingsLink('rooms', 'Rooms settings')}</div>`}${own || floors.map(floor).join('')}
  </div>`;
}

/**
 * Which tile a room gets on the Rooms page: 'large' (as before), 'short' (one row, about half as tall) or 'photo' (large, with
 * the room's Home Assistant photo). With photos on, a room without one gets the short tile.
 */
export function roomTile(p, R) {
  if (p.roomTiles === 'photos') return R.picture ? 'photo' : 'short';
  return p.roomTiles === 'short' ? 'short' : 'large';
}

/** A photo tile whose name this display hides (3.7.0, the room's hold menu): it comes back while moving tiles, and the tile keeps it for screen readers and as a hover label. */
export function roomNameShown(tile, noName, moving) { return tile !== 'photo' || !noName || moving; }

function roomCard(R, c, b, tile = 'large', hassUrl = u => u, noName = false, icons = false) {
  const named = roomNameShown(tile, noName, b.on);
  const bg = tile === 'photo' ? `<span class="rc-ph" style="background-image:url('${esc(hassUrl(R.picture))}')"></span>` : '';
  const line = roomLineHtml(c, icons);
  // GitHub #26: with Settings → Rooms → Gray when off, a photo room whose lights are all off shows its photo in gray (rooms with no lights stay in color;
  // GitHub #42: so does one this display keeps in color from its hold menu).
  return `<button class="rc ${c.on ? 'lit' : c.total && !c.color ? 'unlit' : ''}${tile === 'large' ? '' : ` ${tile}`}${b.cls}" ${b.on ? '' : `data-act="open-room" data-room="${esc(R.id)}"`}${named ? '' : ` aria-label="${esc(R.name)}" title="${esc(R.name)}"`} ${b.attrs} data-key="rc-${esc(R.id)}${b.on ? '-mv' : ''}">
    ${bg}${b.badge}<span class="row">${tile === 'photo' ? '' : `<span class="ric">${icon(roomIcon(R.name))}</span>`}${R.temperature != null ? `<span class="temp num">${Math.round(R.temperature)}°</span>` : ''}</span>
    ${named ? `<b>${esc(R.name)}</b>` : ''}${line ? `<small class="rc-line${icons ? ' icons' : ''}">${line}</small>` : ''}</button>`;
}

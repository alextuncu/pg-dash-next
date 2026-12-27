// The room activity popup (item 122): what happened in a room, newest first, under a heading per day. Opened from the
// room popup's clock button; loads only then. Plain HTML.
import {icon} from './icons.js';
import {esc} from './html.js';
import {closeX} from './sheets.js';
import {ACTIVITY_SPANS, ACTIVITY_PAGE, RA_SHOWS, activityFilter, activityWho, activityGroup} from '../core/roomactivity.js';
import {timeText, usDate} from '../core/time.js';
import {zDayKey, zStartOfDay} from '../core/zone.js';

const RA_ICONS = {light: 'bulb', fan: 'fan', switch: 'plug', cover: 'shade', lock: 'lock', opening: 'door', media: 'speaker', climate: 'thermo', motion: 'people', temperature: 'thermo', humidity: 'droplet'};
const RA_EMPTY = {today: 'Nothing happened in this room today', yesterday: 'Nothing happened in this room yesterday', '7d': 'Nothing happened in this room in the last 7 days'};

/** "Today", "Yesterday", or "Tuesday, Dec 22". */
function raDayTitle(t, now) {
  const today = +zStartOfDay(new Date(now)), d = new Date(t);
  if (zDayKey(d) === zDayKey(new Date(now))) return 'Today';
  if (zDayKey(d) === zDayKey(new Date(today - 12 * 36e5))) return 'Yesterday';
  return usDate(d, {weekday: 'long', month: 'short', day: 'numeric'});
}

/**
 * The popup. `s` is the sheet ({room, span, more, q, show, by, group}); `data` what's loaded: {status: 'loading' | 'ok' | 'error', rows}.
 * Item 165: a search box, Show (everything, controls or sensors), By (a person or automation, from those in the rows) and Group
 * repeats (on unless turned off) narrow the loaded rows; the list under them is roomActivityList(), redrawn alone while typing.
 */
export function roomActivitySheet(ctx, s, data) {
  const {m} = ctx, R = m.rooms[s.room];
  if (!R) return '';
  const head = `<div class="sheet-h"><span class="iconbtn" style="background:var(--track)">${icon('clock')}</span>
    <div><h2>${esc(R.name)}</h2><span>Room activity</span></div><span class="end">${closeX}</span></div>`;
  const span = s.span || 'today';
  const spans = `<div class="seg hist-range" role="group" aria-label="Time span">${ACTIVITY_SPANS.map(([id, label]) => `<button data-act="ra-span" data-v="${id}" aria-pressed="${id === span}">${label}</button>`).join('')}</div>`;
  const rows = data?.status === 'ok' ? data.rows : [];
  const chip = (k, v, label, on) => `<button class="chip${on ? ' accent' : ''}" data-act="ra-filter" data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  const who = activityWho(rows), by = who.includes(s.by) ? s.by : '';
  const tools = rows.length ? `<div class="ra-tools">
      <label class="search ra-search">${icon('search')}<input data-ra-search type="search" placeholder="Device, what happened or who" aria-label="Search activity" autocomplete="off" value="${esc(s.q || '')}"></label>
      <div class="chips ra-chips" role="group" aria-label="Show">${RA_SHOWS.map(([id, label]) => chip('show', id, label, (s.show || 'all') === id)).join('')}${chip('group', s.group === false ? '1' : '0', 'Group repeats', s.group !== false)}</div>
      ${who.length ? `<div class="chips ra-chips" role="group" aria-label="By">${chip('by', '', 'Anyone', !by)}${who.map(w => chip('by', w, w, by === w)).join('')}</div>` : ''}
    </div>` : '';
  return `${head}<div class="hist-bar">${spans}</div>${tools}<div class="hist-body" data-ra-list>${roomActivityList(ctx, s, data)}</div>`;
}

/** The rows under the filters, a heading per day, ACTIVITY_PAGE at a time. */
export function roomActivityList(ctx, s, data) {
  const {m, now, use24} = ctx, R = m.rooms[s.room], span = s.span || 'today';
  if (!R) return '';
  if (!data || data.status === 'loading') return '<div class="hist-msg"><span class="spin"></span>Loading activity…</div>';
  if (data.status === 'error') return '<div class="hist-msg"><b>Activity isn’t available</b><span>Home Assistant didn’t return this room’s history. The recorder may be off or busy.</span><button class="btn" data-act="ra-retry">Try again</button></div>';
  if (!data.rows.length) return `<div class="hist-msg"><b>${esc(RA_EMPTY[span] || RA_EMPTY.today)}</b><span>Nothing in ${esc(R.name)} turned on, opened, moved or changed in this time.</span></div>`;
  const who = activityWho(data.rows), dayOf = t => zDayKey(new Date(t));
  const picked = activityFilter(data.rows, {q: s.q, show: s.show, by: who.includes(s.by) ? s.by : ''});
  const all = s.group === false ? picked : activityGroup(picked, dayOf);
  if (!all.length) return `<div class="hist-msg"><b>Nothing matches</b><span>${data.rows.length} thing${data.rows.length === 1 ? '' : 's'} happened in this time; none of them match.</span><button class="btn" data-act="ra-filter" data-k="clear">Show everything</button></div>`;
  const limit = ACTIVITY_PAGE * (1 + (s.more || 0)), rows = all.slice(0, limit);
  let day = '', html = '';
  for (const r of rows) {
    const key = dayOf(r.t);
    if (key !== day) { html += `${day ? '</ul>' : ''}<div class="sect-t ra-day">${esc(raDayTitle(r.t, now))}</div><ul class="ra-list">`; day = key; }
    const when = r.until ? `${timeText(new Date(r.t), use24)}–${timeText(new Date(r.until), use24)}` : timeText(new Date(r.t), use24);
    const line = `<span class="ra-ic">${icon(RA_ICONS[r.kind] || 'info')}</span><span class="ra-t num">${esc(when)}</span><span class="ra-w"><b>${esc(r.name)}</b> <span>${esc([r.word, r.by ? `by ${r.by}` : ''].filter(Boolean).join(' · '))}</span></span>`;
    if (!r.n) { html += `<li class="ra-row">${line}</li>`; continue; }
    // GitHub #57: a folded line opens in place to show each reading in it, and closes again; for while the popup is open
    const open = (s.open || []).includes(r.key);
    html += `<li class="ra-run-li"><button class="ra-row ra-run${open ? ' open' : ''}" data-act="ra-filter" data-k="open" data-v="${esc(r.key)}" aria-expanded="${open}">${line}${icon('chev')}</button>${open
      ? `<ul class="ra-sub">${r.items.map(x => `<li><span class="ra-t num">${esc(timeText(new Date(x.t), use24))}</span><span>${esc([x.word, x.by ? `by ${x.by}` : ''].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : ''}</li>`;
  }
  html += '</ul>';
  const left = all.length - rows.length, count = picked.length < data.rows.length ? `<p class="ra-count">${picked.length} of ${data.rows.length}</p>` : '';
  return `${count}<div class="ra-body">${html}</div>${left > 0 ? `<button class="chip ghost more-off" data-act="ra-more">${icon('plus')}Show more (${left})</button>` : ''}`;
}

// Item 180: Check this display (Settings → Backup & Reset). Run only when asked; it lists what's wrong with this display's own
// settings and never repeats the Alerts page (offline devices, batteries, repairs), nor runs a device.

/**
 * The lines to show, each {kind: 'fix'|'warn', id, title, detail, section, items?}.
 * @param {object} i
 * @param {string[]} i.gone       entity, area and device IDs this display's settings name that Home Assistant no longer has
 * @param {{name: string, tag: string}[]} i.cards  Home Assistant cards whose custom card isn't there
 * @param {string|null} i.theme   the name of a theme whose file failed to load
 * @param {boolean} i.synced      the last save reached Home Assistant
 * @param {{name: string}[]} i.leftovers  this HA user's displays no device uses any more
 * @param {{name: string}[]} i.unasked    locks, garages and gates that open with one tap here
 */
export function checkDisplay({gone = [], cards = [], theme = null, synced = true, leftovers = [], unasked = []} = {}) {
  const out = [], n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  if (gone.length) out.push({kind: 'fix', id: 'gone', title: `${n(gone.length, 'item', 'items')} Home Assistant no longer has`, detail: 'Named in this display’s settings · Remove missing takes them out', section: null, items: gone});
  if (cards.length) out.push({kind: 'fix', id: 'cards', title: `${n(cards.length, 'card', 'cards')} can’t be drawn`, detail: 'Its custom card isn’t installed in Home Assistant, or hasn’t loaded', section: 'home', items: cards.map(c => `${c.name} · ${c.tag}`)});
  if (theme) out.push({kind: 'fix', id: 'theme', title: `The ${theme} theme couldn’t load`, detail: 'Showing Flat instead · check the connection, or pick it again', section: 'look'});
  if (!synced) out.push({kind: 'fix', id: 'sync', title: 'Changes aren’t reaching Home Assistant', detail: 'Saved on this display only · other devices won’t see them yet', section: 'device'});
  if (leftovers.length) out.push({kind: 'warn', id: 'leftovers', title: `${n(leftovers.length, 'old display', 'old displays')} nobody uses`, detail: 'Made for this login, with no device left on them', section: 'device', items: leftovers.map(l => l.name)});
  if (unasked.length) out.push({kind: 'warn', id: 'unasked', title: `${n(unasked.length, 'lock or garage opens', 'locks and garages open')} with one tap`, detail: 'Confirm sensitive security actions is off on this display', section: 'security', items: unasked.map(e => e.name)});
  return out;
}

/** The settings Remove missing changes: only what pruning took something from, nothing else of this display's. */
export function missingPatch(current, pruned, keys) {
  return Object.fromEntries(keys.filter(k => k in pruned && checkText(pruned[k]) !== checkText(current[k])).map(k => [k, pruned[k]]));
}
/** A value as text with its keys in order, so the same settings in another order aren't a change. */
const checkText = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x));

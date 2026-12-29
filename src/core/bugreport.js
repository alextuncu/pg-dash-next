/**
 * Item 177: Settings → About → Copy details for a bug report. What a bug report needs (versions, the browser, the layout, what's
 * switched on, how many of each kind of entity, the last errors PG Dash caught), through one redactor first: no entity IDs, no
 * names of people, rooms or devices, no web or IP addresses, no tokens. Nothing is sent anywhere: it's copied, after a preview.
 */

const ERR_MAX = 20;
const caught = [];

/** Keeps one error PG Dash caught itself (the newest 20), for the report. */
export function noteError(where, err) {
  const msg = String(err?.message || err || '').slice(0, 300);
  caught.push({at: new Date().toISOString().slice(0, 19).replace('T', ' '), where: String(where || ''), msg});
  if (caught.length > ERR_MAX) caught.splice(0, caught.length - ERR_MAX);
}

/** The errors kept so far, oldest first (a copy). */
export const caughtErrors = () => caught.map(e => ({...e}));

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Removes what could identify a home: `names` (people, rooms, devices, displays: any text the house gave), then web addresses,
 * email addresses, IP addresses, entity IDs (`light.kitchen`) and anything that looks like a token or a long key.
 */
export function redact(text, names = []) {
  let t = String(text ?? '')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]+/gi, '<url>')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<email>')
    .replace(/(?<![\/\w.])(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '<ip>')   // not a version after a slash (Chrome/138.0.0.0)
    .replace(/\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}\b/gi, m => m.includes('::') || m.split(':').length > 4 ? '<ip>' : m)   // IPv6, not a time
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<token>')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '<token>')
    .replace(/\b[a-z_][a-z0-9_]*\.[a-z0-9_]+\b/g, m => /\.(local|lan|home|com|net|org|io)$/.test(m) ? '<host>' : '<id>');
  // Then the names the house gave (after IDs, so an ID is never half a name), longest first, whole words only.
  const list = [...new Set(names.map(n => String(n || '').trim()).filter(n => n.length >= 2))].sort((a, b) => b.length - a.length);
  for (const n of list) t = t.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escRe(n)}(?=$|[^\\p{L}\\p{N}])`, 'giu'), '$1<name>');
  return t;
}

/** The names a house gave: friendly names, areas, devices, people and users, this display's and the household's display names. */
export function houseNames({states = {}, areas = [], devices = [], users = [], extra = []} = {}) {
  const out = [];
  for (const s of Object.values(states)) out.push(s?.attributes?.friendly_name);
  for (const a of areas) out.push(a?.name);
  for (const d of devices) out.push(d?.name_by_user, d?.name);
  for (const u of users) out.push(u?.name);
  return [...out, ...extra].filter(Boolean);
}

/** How many entities of each kind (`light: 12`), most first. */
export function domainCounts(states = {}) {
  const n = {};
  for (const id of Object.keys(states)) { const d = id.split('.')[0]; n[d] = (n[d] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * The report, as plain text, already redacted. `i`: {version, installed, browser: {name, version, webview}, ua, ha, layout,
 * width, height, ratio, zoom, theme, home, pages, kiosk, states, names, errors}.
 */
export function bugReport(i = {}) {
  // Only what can hold a house's own text goes through the redactor: the report's own words and the kinds of entity never do.
  const b = i.browser || {}, r = x => redact(x, i.names || []);
  const lines = [
    'PG Dash bug report details (names, IDs and addresses removed)',
    `PG Dash: ${i.version || '?'}${i.installed && i.installed !== i.version ? ` running, ${i.installed} installed` : ''}`,
    `Home Assistant: ${i.ha || '?'}`,
    `Browser: ${r(b.name || '?')}${b.version ? ` ${b.version}` : ''}${b.webview ? ` (Android WebView ${b.webview})` : ''}`,
    `User agent: ${r(i.ua || '?')}`,
    `Layout: ${i.layout || '?'} · window ${i.width || '?'}×${i.height || '?'} · pixel ratio ${i.ratio ?? '?'}${i.zoom && i.zoom !== 1 ? ` · zoom ${i.zoom}` : ''}`,
    `Theme: ${r(i.theme || 'default')}${i.home ? ` · Home style: ${i.home}` : ''}`,
    `Pages: ${(i.pages || []).join(', ') || '?'}`,
    `Kiosk Satellite: ${i.kiosk ? 'yes' : 'no'}`,
    `Entities: ${domainCounts(i.states).map(([d, n]) => `${d} ${n}`).join(', ') || 'none'}`,
    '',
    `Errors PG Dash caught (last ${ERR_MAX}):`,
    ...((i.errors || []).length ? i.errors.map(e => `- ${e.at} ${r(e.where)}: ${r(e.msg)}`) : ['- none']),
  ];
  return lines.join('\n');
}

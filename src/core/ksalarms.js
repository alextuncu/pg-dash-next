// Kiosk Satellite's own alarms (item 169): read and skipped through the two Home Assistant actions each kiosk registers once
// "Expose kiosk entities" is on (its docs/alarms.md, "Alarm actions"): esphome.<node>_alarm_list answers every alarm on the kiosk,
// esphome.<node>_alarm_skip skips one alarm's next ring and no other. The page's own bridge (window.kioskSatellite) has no alarm
// calls, so this works the same on any display. There's no action to undo a skip: the kiosk brings a ring back when the alarm is
// turned off and on. <node> is the kiosk's ESPHome node name, which doesn't follow its entity ids, so kiosks are found by their actions.

const KS_WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const KS_LIST = /^(\w+)_alarm_list$/;
const ksSlug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Every kiosk that can list and skip its alarms: {node, name, own}, this display's own kiosk first, then by name. */
export function ksAlarmKiosks(services, kioskName = null) {
  const es = services?.esphome || {}, own = ksSlug(kioskName);
  return Object.keys(es).map(k => KS_LIST.exec(k)?.[1]).filter(node => node && es[`${node}_alarm_skip`])
    .map(node => ({node, name: ksNodeName(node), own: !!own && (node === own || node === `ks_${own}` || `ks_${node}` === own)}))
    .sort((a, b) => b.own - a.own || a.name.localeCompare(b.name));
}

/** A node name as a person would say it: ks_bedroom_tablet → Bedroom Tablet. */
export const ksNodeName = node => String(node).replace(/^ks_/, '').split('_').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Tablet';

const ksMs = v => { const t = typeof v === 'string' && v ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : null; };

/** One alarm from the kiosk's answer: {id, label, time, days (0 = Sunday), on, next, skipped}, times in ms, or null when unusable. */
export function ksAlarmFrom(a) {
  if (!a || typeof a !== 'object' || typeof a.alarm_id !== 'string' || !a.alarm_id || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) return null;
  const days = [...new Set((Array.isArray(a.days) ? a.days : []).map(d => KS_WD.indexOf(d)).filter(d => d >= 0))].sort();
  return {id: a.alarm_id, label: typeof a.label === 'string' ? a.label.slice(0, 60) : '', time: a.time, days, on: a.enabled === true, next: ksMs(a.next_ring), skipped: ksMs(a.skipped_ring)};
}

/** The kiosk's answer to alarm_list (a call_service result, or its response alone): its alarms by time of day, so a skip doesn't move one. */
export function ksAlarmsFrom(res) {
  const list = (res?.response ?? res)?.alarms;
  return (Array.isArray(list) ? list : []).map(ksAlarmFrom).filter(Boolean)
    .sort((a, b) => a.time.localeCompare(b.time) || a.label.localeCompare(b.label));
}

/** Websocket messages for the two actions; both answer with a response. */
export const ksListMessage = node => ({type: 'call_service', domain: 'esphome', service: `${node}_alarm_list`, service_data: {}, return_response: true});
export const ksSkipMessage = (node, id) => ({type: 'call_service', domain: 'esphome', service: `${node}_alarm_skip`, service_data: {alarm_id: id}, return_response: true});

/** A skip still ahead: the kiosk keeps `skipped` after its time has passed. */
export const ksSkipped = (a, now) => !!a.skipped && a.skipped > now;
/** What a row offers: Skip while it's on and has a ring to skip. */
export const ksCanSkip = a => a.on && !!a.next;

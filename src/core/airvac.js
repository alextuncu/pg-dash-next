// Humidifiers, dehumidifiers and robot vacuums (item 164, GitHub #56): Home Assistant's `humidifier` and `vacuum` entities, as
// devices of their room. Both sit in a room panel's Appliances group and have a popup of their own. Neither is touched by All off:
// a dehumidifier left running is usually on purpose, and a vacuum is never sent home by a light switch.

/** VacuumEntityFeature bits (Home Assistant). */
export const VAC = {pause: 4, stop: 8, home: 16, fanSpeed: 32, locate: 512, spot: 1024, start: 8192};
/** humidifier supported_features: MODES. */
const HUM_MODES = 1;

const avNum = v => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
const avNames = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x).slice(0, 40) : []);

/** The model's fields for a humidifier or dehumidifier. `action` is humidifying, drying, idle or off where the integration says. */
export function humidifierFrom(s, a) {
  const f = a.supported_features || 0;
  return {kind: 'humidifier', on: s.state === 'on', dry: a.device_class === 'dehumidifier', action: a.action || null,
    target: avNum(a.humidity), current: avNum(a.current_humidity), min: avNum(a.min_humidity) ?? 0, max: avNum(a.max_humidity) ?? 100,
    step: avNum(a.target_humidity_step) || 1, modes: f & HUM_MODES ? avNames(a.available_modes) : [], mode: a.mode || null, tankFull: false};
}

/** The model's fields for a robot vacuum. Its battery comes from its own attribute or, since Home Assistant 2025.8, its device's battery sensor. */
export function vacuumFrom(s, a) {
  return {kind: 'vacuum', activity: s.state, features: a.supported_features || 0, battery: avNum(a.battery_level),
    fanSpeed: a.fan_speed || null, fanSpeeds: avNames(a.fan_speed_list), error: a.status && s.state === 'error' ? String(a.status) : null};
}

/**
 * What the device's other entities add: a vacuum's battery sensor, a dehumidifier's tank-full warning. `byDevice` maps a device id to
 * its [entity id, state] pairs.
 */
export function airvacExtras(item, byDevice, states) {
  const mine = byDevice.get(item.device) || [];
  if (item.kind === 'vacuum' && item.battery == null) {
    const b = mine.find(([id, s]) => id.startsWith('sensor.') && s.attributes?.device_class === 'battery' && avNum(s.state) != null);
    if (b) item.battery = avNum(b[1].state);
  }
  if (item.kind === 'humidifier') {
    const t = mine.find(([id, s]) => id.startsWith('binary_sensor.') && /tank|bucket|water.?full|full/i.test(`${id} ${s.attributes?.friendly_name || ''}`));
    item.tankFull = t?.[1].state === 'on';
  }
  return item;
}

/** Is it doing something now: a humidifier that's on, a vacuum cleaning or on its way back. */
export const airvacBusy = e => (e.kind === 'humidifier' ? !!e.on : ['cleaning', 'returning'].includes(e.activity));

const VAC_WORDS = {cleaning: 'Cleaning', docked: 'Docked', idle: 'Idle', paused: 'Paused', returning: 'Returning', error: 'Needs attention'};
const avCap = t => String(t || '').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

/** The tile's and the popup's line: "Off", "Drying · 58% now", "Tank full", "Cleaning · 80%", "Docked · 100%". */
export function airvacStatus(e) {
  if (!e.available) return 'Offline';
  if (e.kind === 'humidifier') {
    if (e.tankFull) return 'Tank full';
    if (!e.on) return 'Off';
    const doing = e.action === 'drying' ? 'Drying' : e.action === 'humidifying' ? 'Humidifying' : e.action === 'idle' ? 'Idle' : e.dry ? 'Drying' : 'On';
    return [doing, e.current != null ? `${Math.round(e.current)}% now` : e.target != null ? `to ${Math.round(e.target)}%` : ''].filter(Boolean).join(' · ');
  }
  return [VAC_WORDS[e.activity] || avCap(e.activity), e.battery != null ? `${Math.round(e.battery)}%` : ''].filter(Boolean).join(' · ');
}

/** What a room says while a vacuum is out: "Vacuum cleaning", "2 vacuums cleaning". Humidifiers say nothing: they run for hours. */
export function airvacRoomText(list) {
  const out = list.filter(e => e.kind === 'vacuum' && e.available && airvacBusy(e));
  return out.length === 1 ? `${out[0].activity === 'returning' ? 'Vacuum returning' : 'Vacuum cleaning'}` : out.length ? `${out.length} vacuums cleaning` : '';
}

const avCall = (domain, service, data) => ({domain, service, data});

/** A humidifier's calls: on, off, a target (kept inside its range and steps) or a mode. */
export function humidifierCalls(e, what, v) {
  const id = {entity_id: e.id};
  if (what === 'on' || what === 'off') return [avCall('humidifier', `turn_${what}`, id)];
  if (what === 'target') {
    const n = Math.min(e.max, Math.max(e.min, Math.round(Number(v) / e.step) * e.step));
    return isNaN(n) ? [] : [avCall('humidifier', 'set_humidity', {...id, humidity: n})];
  }
  if (what === 'mode' && e.modes.includes(v)) return [avCall('humidifier', 'set_mode', {...id, mode: v})];
  return [];
}

/** The vacuum's buttons, as its features allow: [what, label, icon]. Start while it isn't cleaning, Pause while it is, then Dock and Locate. */
export function vacuumButtons(e) {
  const has = bit => (e.features & bit) === bit, out = [];
  const busy = e.activity === 'cleaning';
  if (!busy && has(VAC.start)) out.push(['start', e.activity === 'paused' ? 'Resume' : 'Start', 'play']);
  if (busy && has(VAC.pause)) out.push(['pause', 'Pause', 'pause']);
  else if (busy && has(VAC.stop)) out.push(['stop', 'Stop', 'stop']);
  if (e.activity !== 'docked' && e.activity !== 'returning' && has(VAC.home)) out.push(['return_to_base', 'Dock', 'home']);
  if (has(VAC.locate)) out.push(['locate', 'Locate', 'bell']);
  return out;
}

/** A vacuum's calls: one of its buttons, or a fan speed from its list. */
export function vacuumCalls(e, what, v) {
  const id = {entity_id: e.id};
  if (what === 'fan' && e.fanSpeeds.includes(v)) return [avCall('vacuum', 'set_fan_speed', {...id, fan_speed: v})];
  return vacuumButtons(e).some(([w]) => w === what) ? [avCall('vacuum', what, id)] : [];
}

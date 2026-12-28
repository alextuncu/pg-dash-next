// Sensor tiles for any reading (3.13.0, item 167): any sensor, binary sensor or number can be a Tiles Home tile or a Classic Home
// shortcut, read-only: its value and unit as Home Assistant reports it, and a tap opens its Home Assistant popup with its history.
// Only the ones asked for are worked out, when asked, so a house with thousands of sensors costs nothing until one is used. No DOM here.
import {displayName} from './names.js';

export const SENSOR_DOMAINS = ['sensor', 'binary_sensor', 'number', 'input_number'];
const isSensorDomain = id => SENSOR_DOMAINS.includes(String(id).split('.')[0]);
const NO_READING = new Set(['unavailable', 'unknown']);

/**
 * `readingText(state, units)` is model.js's, passed in (model.js imports this file).
 * `m.sensorItem(id)` and `m.sensorList()` for one model: an entity-like item ({id, kind: 'reading', name, fullName, room, text,
 * lit, available, deviceClass, unit, icon}), or null for one that isn't a sensor, is hidden in Home Assistant, or is excluded.
 */
export function sensorResolver(states, registry, devices, rooms, {aliases = {}, units = {}, exclude = new Set(), readingText}) {
  const cache = new Map();
  const item = id => {
    if (cache.has(id)) return cache.get(id);
    const s = states?.[id], reg = registry.get(id) || {};
    let out = null;
    if (s && isSensorDomain(id) && !reg.hidden && !exclude.has(id)) {
      const a = s.attributes || {}, roomId = reg.area_id || devices.get(reg.device_id)?.area_id || null, room = rooms[roomId] || null;
      const entityName = reg.has_entity_name ? reg.name || '' : '';
      const name = displayName({friendly: a.friendly_name || id, area: room?.names, override: aliases[id], entityName});
      const fullName = aliases[id] || displayName({friendly: a.friendly_name || id, entityName});
      out = {id, domain: id.split('.')[0], kind: 'reading', name: name || fullName || id, fullName: fullName || name || id, room: room ? roomId : null, state: s.state,
        available: !NO_READING.has(s.state), deviceClass: a.device_class || null, unit: a.unit_of_measurement || '', icon: a.icon || null, ...readingText({...s, entity_id: id}, units)};
    }
    cache.set(id, out);
    return out;
  };
  let all = null;
  const list = () => (all ||= Object.keys(states || {}).filter(isSensorDomain).map(item).filter(Boolean).sort((a, b) => a.fullName.localeCompare(b.fullName)));
  return {item, list};
}

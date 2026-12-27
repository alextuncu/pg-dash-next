// Item 161, GitHub #58: an LG ThinQ washer in a house whose Home Assistant speaks Italian. Its names don't say washer or
// status ("Lavatrice", "Stato attuale", "Tempo rimanente"), so it's found by its cycle and its translation keys, and a
// running wash shows on its room even though LG's Power switch reads Off.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel} from '../src/core/model.js';
import {normalizeProfile} from '../src/core/profiles.js';
import {fromDisplayRegistry} from '../src/core/hass.js';
import {laundryDevices, laundryPhase, laundryLabel} from '../src/core/laundry.js';
import {roomSheet} from '../src/ui/sheets.js';
import {roomCounts, roomLine} from '../src/ui/rooms.js';
import {demoHouse} from '../demo/house.js';

const AT = new Date(2026, 4, 12, 9, 41), iso = AT.toISOString();
const LG_STATES = ['prewash', 'rinsing', 'spinning', 'running', 'pause', 'power_off', 'initial', 'error', 'cool_down', 'add_drain', 'rinse_hold',
  'refreshing', 'end', 'detecting', 'steam_softening', 'drying', 'dispensing'];

/** The demo house with a made-up Italian LG washer in its Office. */
function house(state = 'spinning') {
  const h = demoHouse(AT), area = h.areas.find(a => a.area_id === 'office') || h.areas[0];
  h.devices.push({id: 'dev_lav', name: 'Lavatrice', area_id: area.area_id, manufacturer: 'LG Electronics', model: 'F4V5VYP0W'});
  Object.assign(h.states, {
    'switch.lavatrice_power': {state: 'off', attributes: {friendly_name: 'Lavatrice Power'}, last_changed: iso, last_updated: iso},
    'sensor.lavatrice_stato_attuale': {state, attributes: {friendly_name: 'Lavatrice Stato attuale', device_class: 'enum', options: LG_STATES}, last_changed: iso, last_updated: iso},
    'sensor.lavatrice_tempo_rimanente': {state: '42', attributes: {friendly_name: 'Lavatrice Tempo rimanente', device_class: 'duration', unit_of_measurement: 'min'}, last_changed: iso, last_updated: iso},
    'sensor.lavatrice_tempo_totale': {state: '95', attributes: {friendly_name: 'Lavatrice Tempo totale', device_class: 'duration', unit_of_measurement: 'min'}, last_changed: iso, last_updated: iso},
  });
  h.display.entities.push({ei: 'switch.lavatrice_power', di: 'dev_lav', pl: 'lg_thinq', tk: 'operation_power'},
    {ei: 'sensor.lavatrice_stato_attuale', di: 'dev_lav', pl: 'lg_thinq', tk: 'current_state'},
    {ei: 'sensor.lavatrice_tempo_totale', di: 'dev_lav', pl: 'lg_thinq', tk: 'total'},
    {ei: 'sensor.lavatrice_tempo_rimanente', di: 'dev_lav', pl: 'lg_thinq', tk: 'remain'});
  return {room: area.area_id, ha: {states: h.states, areas: h.areas, floors: h.floors, devices: h.devices, entities: fromDisplayRegistry(h.display)}};
}

test('every LG ThinQ washer state means what it says', () => {
  const want = {pause: 'paused', power_off: 'off', initial: 'idle', error: 'error', end: 'finished'};
  for (const v of LG_STATES) assert.equal(laundryPhase(v), want[v] || 'running', v);
  assert.equal(laundryLabel('spinning', 'running'), 'Spinning');
  assert.equal(laundryLabel('initial', 'idle'), 'Ready');
});

test('the Italian washer is found: status and time left by translation key, never the total time', () => {
  const {ha, room} = house(), m = buildModel(ha, {now: +AT}), a = m.laundry.find(x => x.id === 'dev_lav');
  assert.ok(a, 'found');
  assert.deepEqual([a.name, a.kind, a.room, a.status, a.time, a.power, a.phase, a.label],
    ['Lavatrice', 'washer', room, 'sensor.lavatrice_stato_attuale', 'sensor.lavatrice_tempo_rimanente', 'switch.lavatrice_power', 'running', 'Spinning']);
  assert.equal(a.endsAt, +AT + 42 * 6e4);
  assert.equal(m.entities['switch.lavatrice_power'].laundry, 'dev_lav', 'its Power switch shows the cycle');
});

test('its room says the washer is running, not Everything is off, while LG’s Power switch reads Off', () => {
  const {ha, room} = house(), m = buildModel(ha, {now: +AT});
  const ctx = {m, p: normalizeProfile({id: 'v'}), states: ha.states, now: AT, use24: false, issues: []};
  for (const id of Object.keys(m.entities)) if (m.entities[id].room === room && m.entities[id].kind === 'light') m.entities[id].on = false;
  const html = roomSheet(ctx, room);
  assert.match(html, /Washer running/);
  assert.doesNotMatch(html, /Everything is off/);
  assert.match(html, /data-key="rs-laundry"/);
  const c = roomCounts(ctx, {...m.rooms[room], id: room});
  assert.ok(roomLine(c).some(x => x.text === 'Washer running'));
  // Stopped: nothing running, so the room line has no laundry part
  const off = house('power_off'), m2 = buildModel(off.ha, {now: +AT});
  assert.ok(!roomLine(roomCounts({...ctx, m: m2, states: off.ha.states}, {...m2.rooms[room], id: room})).some(x => /running/.test(x.text)));
});

test('without translation keys, by its cycle alone; an LG dryer by its wrinkle care, and a dryer is one that dries but never rinses or spins', () => {
  const states = {
    'sensor.asciugatrice_stato': {state: 'drying', attributes: {friendly_name: 'Asciugatrice Stato', options: ['power_off', 'initial', 'drying', 'cooling', 'wrinkle_care', 'end', 'running']}, last_changed: iso, last_updated: iso},
    'sensor.lavatrice_stato': {state: 'rinsing', attributes: {friendly_name: 'Lavatrice Stato', options: ['initial', 'rinsing', 'spinning', 'drying', 'end']}, last_changed: iso, last_updated: iso},
  };
  const registry = new Map([['sensor.asciugatrice_stato', {device_id: 'd1', translation_key: 'current_state'}], ['sensor.lavatrice_stato', {device_id: 'd2'}]]);
  const devices = new Map([['d1', {name: 'Asciugatrice'}], ['d2', {name: 'Lavatrice'}]]);
  assert.deepEqual(laundryDevices(states, registry, devices, () => null, +AT).map(a => [a.name, a.kind, a.label]), [['Asciugatrice', 'dryer', 'Drying'], ['Lavatrice', 'washer', 'Rinsing']]);
});

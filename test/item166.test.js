// Item 166 (roadmap, GitHub #58 follow-up): a washer's or dryer's sensors chosen by hand on one display. A device PG Dash
// doesn't find by itself becomes a washer once its status sensor is chosen; a chosen time-left sensor or kind wins over the
// guess; a chosen sensor that's gone falls back to the guess.
import test from 'node:test';
import assert from 'node:assert/strict';
import {laundryDevices, laundryCandidates} from '../src/core/laundry.js';
import {normalizeProfile} from '../src/core/profiles.js';
import {laundrySheet, laundryAddList} from '../src/ui/finder.js';

const NOW = Date.UTC(2026, 4, 12, 9, 41), iso = new Date(NOW).toISOString();
const st = (state, attributes = {}) => ({state, attributes, last_changed: iso, last_updated: iso});

/** A made-up appliance whose names say nothing about laundry, plus a phone with a text sensor and a power meter. */
function house() {
  const states = {
    'sensor.unit_a_mode': st('Washing', {friendly_name: 'Unit A Mode'}),
    'sensor.unit_a_left': st('25', {friendly_name: 'Unit A Left', device_class: 'duration', unit_of_measurement: 'min'}),
    'sensor.unit_a_other': st('12', {friendly_name: 'Unit A Other', device_class: 'duration', unit_of_measurement: 'min'}),
    'sensor.phone_network': st('Wi-Fi', {friendly_name: 'Phone Network'}),
    'sensor.meter_power': st('120', {friendly_name: 'Meter Power', unit_of_measurement: 'W'}),
    'sensor.washer_status': st('Rinse', {friendly_name: 'Washer Status'}),
  };
  const ents = [['sensor.unit_a_mode', 'dev_a'], ['sensor.unit_a_left', 'dev_a'], ['sensor.unit_a_other', 'dev_a'], ['sensor.phone_network', 'dev_p'], ['sensor.meter_power', 'dev_m'], ['sensor.washer_status', 'dev_w']];
  const registry = new Map(ents.map(([entity_id, device_id]) => [entity_id, {entity_id, device_id}]));
  const devices = new Map([['dev_a', {id: 'dev_a', name: 'Unit A'}], ['dev_p', {id: 'dev_p', name: 'Phone'}], ['dev_m', {id: 'dev_m', name: 'Meter'}], ['dev_w', {id: 'dev_w', name: 'Washer'}]]);
  return {states, registry, devices};
}

test('without a choice only the washer named one is found', () => {
  const {states, registry, devices} = house();
  assert.deepEqual(laundryDevices(states, registry, devices, () => null, NOW).map(a => a.id), ['dev_w']);
});

test('choosing a status sensor makes a device a washer, with the chosen time left', () => {
  const {states, registry, devices} = house();
  const out = laundryDevices(states, registry, devices, () => null, NOW, {dev_a: {status: 'sensor.unit_a_mode', time: 'sensor.unit_a_left'}});
  const a = out.find(x => x.id === 'dev_a');
  assert.equal(a.status, 'sensor.unit_a_mode');
  assert.equal(a.time, 'sensor.unit_a_left');
  assert.equal(a.kind, 'washer');
  assert.equal(a.phase, 'running');
  assert.equal(a.endsAt, NOW + 25 * 6e4);
});

test('a chosen kind, time and no time left win over the guess', () => {
  const {states, registry, devices} = house();
  const one = p => laundryDevices(states, registry, devices, () => null, NOW, {dev_a: p}).find(x => x.id === 'dev_a');
  assert.equal(one({status: 'sensor.unit_a_mode', kind: 'dryer'}).kind, 'dryer');
  assert.equal(one({status: 'sensor.unit_a_mode', time: 'sensor.unit_a_other'}).time, 'sensor.unit_a_other');
  assert.equal(one({status: 'sensor.unit_a_mode', time: 'none'}).time, null);
  assert.equal(one({status: 'sensor.unit_a_mode', time: 'none'}).endsAt, null);
});

test('a chosen sensor that is gone falls back to the guess', () => {
  const {states, registry, devices} = house();
  const out = laundryDevices(states, registry, devices, () => null, NOW, {dev_a: {status: 'sensor.gone'}, dev_w: {status: 'sensor.gone', time: 'sensor.gone'}});
  assert.deepEqual(out.map(a => a.id), ['dev_w']);
  assert.equal(out[0].status, 'sensor.washer_status');
  assert.equal(out[0].time, null);
});

test('Add lists devices with a sensor that reports words, not ones already found', () => {
  const {states, registry, devices} = house();
  const c = laundryCandidates(states, registry, devices, ['dev_w']);
  assert.deepEqual(c.map(d => d.id), ['dev_p', 'dev_a']);   // by name: Phone, Unit A; the meter reports only a number
  assert.match(laundryAddList(c, 'unit'), /Unit A/);
  assert.doesNotMatch(laundryAddList(c, 'unit'), /Phone/);
  assert.match(laundryAddList(c, 'zzz'), /No device by that name/);
});

test('the profile keeps only well-formed choices', () => {
  const p = normalizeProfile({id: 'x', laundryPicks: {dev_a: {status: 'sensor.unit_a_mode', time: 'none', kind: 'dryer', junk: 1}, dev_b: {kind: 'boat'}, 'bad id!': {kind: 'washer'}, dev_c: {time: 'light.x'}}});
  assert.deepEqual(p.laundryPicks, {dev_a: {status: 'sensor.unit_a_mode', time: 'none', kind: 'dryer'}});
  assert.deepEqual(normalizeProfile({id: 'y'}).laundryPicks, {});
});

test('the sheet marks what is chosen, and offers going back to automatic', () => {
  const info = {name: 'Unit A', guess: null, sensors: [{id: 'sensor.unit_a_mode', name: 'Unit A Mode', state: 'Washing'}, {id: 'sensor.unit_a_left', name: 'Unit A Left', state: '25'}]};
  const none = laundrySheet({p: {laundryPicks: {}}}, 'dev_a', info);
  assert.match(none, /didn’t find one, so it’s not on the dashboard/);
  assert.doesNotMatch(none, /laundry-reset/);
  const set = laundrySheet({p: {laundryPicks: {dev_a: {status: 'sensor.unit_a_mode'}}}}, 'dev_a', info);
  assert.match(set, /data-k="status" data-v="sensor\.unit_a_mode"[^>]*aria-pressed="true"/);
  assert.match(set, /laundry-reset/);
  assert.match(laundrySheet({p: {laundryPicks: {dev_a: {status: 'sensor.gone'}}}}, 'dev_a', info), /isn’t in Home Assistant now/);
  assert.equal(laundrySheet({p: {}}, 'dev_a', null), '');
});

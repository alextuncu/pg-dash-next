// Item 164, GitHub #56: a dehumidifier and a robot vacuum show in their room. They sit in the room panel's Appliances group with a
// popup of their own; All off leaves them alone; a vacuum out cleaning shows on its room's line; Tile Home can have either as a tile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel} from '../src/core/model.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {fromDisplayRegistry} from '../src/core/hass.js';
import {airvacStatus, airvacRoomText, humidifierCalls, vacuumButtons, vacuumCalls, VAC} from '../src/core/airvac.js';
import {roomOffCalls} from '../src/core/actions.js';
import {roomSheet, airvacSheet} from '../src/ui/sheets.js';
import {roomCounts, roomLine} from '../src/ui/rooms.js';
import {roomDeviceIds} from '../src/ui/home.js';
import {CARD_REG} from '../src/core/cardreg.js';
import {TILE_VIEWS} from '../src/ui/tiles.js';
import {demoHouse} from '../demo/house.js';

const AT = new Date(2026, 4, 12, 9, 41);
const house = demoHouse(AT);
const ha = {states: house.states, areas: house.areas, floors: house.floors, devices: house.devices, entities: fromDisplayRegistry(house.display)};
const model = (states = ha.states) => buildModel({...ha, states});
const p = normalizeProfile({...defaultProfile('d'), room: 'living_room'});
const ctx = m => ({m, p, states: ha.states, layout: {name: 'wide'}, now: AT, use24: false, hassUrl: u => u});
const with_ = (id, state, attrs = {}) => ({...ha.states, [id]: {...ha.states[id], state, attributes: {...ha.states[id].attributes, ...attrs}}});

test('a dehumidifier and a vacuum are devices of their rooms, with their device’s battery and tank', () => {
  const m = model(), d = m.entities['humidifier.garage_dehumidifier'], v = m.entities['vacuum.robot_vacuum'];
  assert.deepEqual(m.rooms.garage.appliances, ['humidifier.garage_dehumidifier']);
  assert.deepEqual(m.rooms.kitchen.appliances, ['vacuum.robot_vacuum']);
  assert.equal(d.kind, 'humidifier'); assert.equal(d.dry, true); assert.equal(d.target, 50); assert.equal(d.current, 58); assert.equal(d.step, 5);
  assert.deepEqual(d.modes, ['smart', 'continuous', 'boost', 'comfort']);
  assert.equal(v.battery, 100);   // from sensor.robot_vacuum_battery, not an attribute
  assert.equal(model(with_('binary_sensor.garage_dehumidifier_tank_full', 'on')).entities['humidifier.garage_dehumidifier'].tankFull, true);
});

test('what they say', () => {
  const m = model(), d = m.entities['humidifier.garage_dehumidifier'], v = m.entities['vacuum.robot_vacuum'];
  assert.equal(airvacStatus(d), 'Drying · 58% now');
  assert.equal(airvacStatus({...d, on: false}), 'Off');
  assert.equal(airvacStatus({...d, tankFull: true}), 'Tank full');
  assert.equal(airvacStatus(v), 'Docked · 100%');
  assert.equal(airvacStatus({...v, available: false}), 'Offline');
  assert.equal(airvacRoomText([{...v, activity: 'cleaning'}]), 'Vacuum cleaning');
  assert.equal(airvacRoomText([v, d]), '');
});

test('the room panel has an Appliances group; Home’s room card shows them only when put there by hand', () => {
  const m = model();
  assert.match(roomSheet(ctx(m), 'garage'), /Appliances<span class="n">1 running/);
  assert.match(roomSheet(ctx(m), 'garage'), /data-tile="humidifier\.garage_dehumidifier"/);
  assert.ok(!roomDeviceIds(ctx(m), 'kitchen').includes('vacuum.robot_vacuum'));
  assert.ok(roomDeviceIds(ctx(m), 'kitchen', true).includes('vacuum.robot_vacuum'));
});

test('All off leaves a running dehumidifier and a cleaning vacuum alone', () => {
  const m = model(with_('vacuum.robot_vacuum', 'cleaning'));
  const ids = [...roomOffCalls(m, 'garage', null, m.rooms.garage, [], {switches: true}).calls, ...roomOffCalls(m, 'kitchen', null, m.rooms.kitchen, [], {switches: true}).calls].flatMap(c => [].concat(c.data.entity_id));
  assert.ok(!ids.some(id => /^(humidifier|vacuum)\./.test(id)), ids.join());
});

test('a vacuum out cleaning is on its room’s line and in its popup’s status', () => {
  const m = model(with_('vacuum.robot_vacuum', 'cleaning'));
  const line = roomLine(roomCounts(ctx(m), {...m.rooms.kitchen, id: 'kitchen'}), true).map(x => x.text);
  assert.ok(line.includes('Vacuum cleaning'), line.join());
  assert.match(roomSheet(ctx(m), 'kitchen'), /Vacuum cleaning/);
});

test('the dehumidifier’s calls stay in its range and steps', () => {
  const d = model().entities['humidifier.garage_dehumidifier'];
  assert.deepEqual(humidifierCalls(d, 'target', 57), [{domain: 'humidifier', service: 'set_humidity', data: {entity_id: d.id, humidity: 55}}]);
  assert.equal(humidifierCalls(d, 'target', 200)[0].data.humidity, 85);
  assert.equal(humidifierCalls(d, 'mode', 'boost')[0].service, 'set_mode');
  assert.deepEqual(humidifierCalls(d, 'mode', 'turbo'), []);
  assert.equal(humidifierCalls(d, 'off')[0].service, 'turn_off');
});

test('the vacuum’s buttons follow its state and features', () => {
  const v = model().entities['vacuum.robot_vacuum'];
  assert.deepEqual(vacuumButtons(v).map(b => b[0]), ['start', 'locate']);   // docked: nothing to send home
  assert.deepEqual(vacuumButtons({...v, activity: 'cleaning'}).map(b => b[0]), ['pause', 'return_to_base', 'locate']);
  assert.deepEqual(vacuumButtons({...v, activity: 'paused'})[0], ['start', 'Resume', 'play']);
  assert.deepEqual(vacuumButtons({...v, features: VAC.pause}).map(b => b[0]), []);   // no Start bit: nothing to start it with
  assert.deepEqual(vacuumCalls(v, 'pause'), []);   // not while docked
  assert.equal(vacuumCalls(v, 'fan', 'turbo')[0].data.fan_speed, 'turbo');
});

test('the popups', () => {
  const m = model();
  const dh = airvacSheet(ctx(m), 'humidifier.garage_dehumidifier');
  assert.match(dh, /Dry to/); assert.match(dh, /data-what="target" data-v="45"/); assert.match(dh, /data-what="target" data-v="55"/); assert.match(dh, /Turn off/);
  const vh = airvacSheet(ctx(m), 'vacuum.robot_vacuum');
  assert.match(vh, /Suction/); assert.match(vh, /data-what="start"/); assert.doesNotMatch(vh, /data-what="pause"/);
  assert.match(airvacSheet({...ctx(m), m: model(with_('vacuum.robot_vacuum', 'unavailable'))}, 'vacuum.robot_vacuum'), /can’t reach it/);
});

test('Tile Home offers either as a tile that opens its popup', () => {
  const m = model(), c = CARD_REG.find(x => x.id === 'airvac');
  assert.deepEqual(c.items({m}).map(x => x.id).sort(), ['humidifier.garage_dehumidifier', 'vacuum.robot_vacuum']);
  assert.equal(c.open, 'airvac');
  const v = TILE_VIEWS.airvac({...ctx(m), p: normalizeProfile(defaultProfile('d'))}, 'vacuum.robot_vacuum', 's');
  assert.match(v.label, /Docked · 100%/);
});

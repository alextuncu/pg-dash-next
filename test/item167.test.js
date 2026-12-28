// Item 167 (roadmap): sensor tiles for any reading. Any sensor, binary sensor or number is a Tiles Home tile (kind `sensor`) or a
// Classic Home shortcut, read-only; one that already has a card of its own (a door, a room's temperature) keeps it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel} from '../src/core/model.js';
import {fromDisplayRegistry} from '../src/core/hass.js';
import {cardOf, cardById} from '../src/core/cardreg.js';
import {shortcutItem} from '../src/core/lightfx.js';
import {pickerSheet} from '../src/ui/sheets.js';
import {demoHouse} from '../demo/house.js';

const AT = new Date(2026, 4, 12, 9, 41), iso = AT.toISOString();

function model(extra = {}, opts = {}) {
  const h = demoHouse(AT);
  Object.assign(h.states, {
    'sensor.attic_fan_power': {state: '41.5', attributes: {friendly_name: 'Attic Fan Power', device_class: 'power', unit_of_measurement: 'W'}, last_changed: iso, last_updated: iso},
    'sensor.hidden_thing': {state: '3', attributes: {friendly_name: 'Hidden Thing'}, last_changed: iso, last_updated: iso},
    'binary_sensor.mailbox': {state: 'on', attributes: {friendly_name: 'Mailbox'}, last_changed: iso, last_updated: iso},
    ...extra,
  });
  h.display.entities.push({ei: 'sensor.hidden_thing', hb: 'user'});
  return buildModel({states: h.states, areas: h.areas, floors: h.floors, devices: h.devices, entities: fromDisplayRegistry(h.display)}, opts);
}

test('any sensor is an item with its value as Home Assistant reports it', () => {
  const m = model();
  const s = m.sensorItem('sensor.attic_fan_power');
  assert.equal(s.kind, 'reading');
  assert.equal(s.text, '41.5 W');
  assert.equal(m.sensorItem('binary_sensor.mailbox').lit, true);
  assert.equal(m.sensorItem('light.nothing'), null);
  assert.ok(m.sensorList().some(x => x.id === 'sensor.attic_fan_power'));
});

test('a sensor hidden in Home Assistant or on this display is not offered', () => {
  assert.equal(model().sensorItem('sensor.hidden_thing'), null);
  assert.equal(model({}, {hidden: ['sensor.attic_fan_power']}).sensorItem('sensor.attic_fan_power'), null);
});

test('it is a Sensor card, while one with a card of its own keeps it', () => {
  const m = model();
  assert.equal(cardOf('sensor.attic_fan_power', m).id, 'sensor');
  const items = cardById('sensor').items({m});
  assert.ok(items.some(x => x.id === 'sensor.attic_fan_power' && /41\.5 W/.test(x.sub)));
  for (const id of Object.keys(m.entities)) assert.notEqual(cardOf(id, m).id, 'sensor', id);
  for (const id of Object.keys(m.sensors || {})) assert.equal(cardOf(id, m).id, 'reading', id);
});

test('Classic Home: a sensor shortcut, and a Sensors group in Add shortcuts only', () => {
  const m = model();
  assert.equal(shortcutItem(m, 'sensor.attic_fan_power').text, '41.5 W');
  const home = pickerSheet(m, [], 'Sensors', '', null);
  assert.match(home, /data-g="Sensors"/);
  assert.match(home, /data-id="sensor\.attic_fan_power"/);
  assert.doesNotMatch(pickerSheet(m, [], 'Scripts', '', {title: 'Clock', note: '', source: null}), /data-g="Sensors"/);
});

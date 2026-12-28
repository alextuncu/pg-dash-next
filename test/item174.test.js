// Item 174: a car's Starting… / Stopping… no longer sticks. Its check runs on its own timer (not only inside a redraw), the timer
// starts again when the card comes back, the check comes before a drag stops the redraw, and a tap on the chip stops waiting.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {carList} from '../src/core/cars.js';
import {carStartChips} from '../src/ui/vehicles.js';

const st = (state, a = {}) => ({state, attributes: a, last_updated: '2027-01-05T10:00:00Z'});
const states = {'switch.truck_ignition': st('off', {friendly_name: 'Truck Ignition'}), 'lock.truck': st('locked', {friendly_name: 'Truck Doors'})};
const c = carList({states, entities: Object.keys(states).map(id => ({entity_id: id, device_id: 'd1', platform: 'some_car'})), devices: [{id: 'd1', name: 'Truck'}]}, new Set(['d1']))[0];

test('the waiting chip can be tapped to stop waiting', () => {
  const html = carStartChips({states, carPending: {[c.id]: {what: 'start', at: 0}}}, c).join('');
  assert.match(html, /data-act="car-wait-off" data-v="[^"]+"/);
  assert.match(html, /Starting…/);
  assert.match(html, /Tap to stop waiting/);
  assert.doesNotMatch(html, /disabled/);
  assert.match(carStartChips({states, carPending: {[c.id]: {what: 'stop', at: 0}}}, c).join(''), /Stopping…/);
});

test('the check has its own timer, restarted on reconnect, and runs before a drag stops the redraw', () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(src, /_startTimers\(\); this\._watch\(\); this\._carRun\(\);/);
  assert.match(src, /this\._carCheck\(\);[^\n]*\n\s*if \(this\._drag\) \{ this\._dirty = true; return; \}/);
  assert.match(src, /case 'car-wait-off':/);
  assert.doesNotMatch(src, /_carTimer \|\|= setInterval\(\(\) => this\._render\(\)/);
});

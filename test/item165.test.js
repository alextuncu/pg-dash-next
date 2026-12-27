// Item 165, GitHub #57: finding something in a room's week. Search, Show (controls or sensors), By (who or which automation), and
// a sensor's repeats folded into one line, all over the rows already loaded, for while the popup is open.
import test from 'node:test';
import assert from 'node:assert/strict';
import {activityFilter, activityWho, activityGroup, RA_RUN} from '../src/core/roomactivity.js';
import {roomActivitySheet, roomActivityList} from '../src/ui/roomactivity.js';

const H = 36e5, T0 = new Date(2026, 11, 27, 18, 0).getTime();
const row = (h, id, kind, name, word, by = '') => ({t: T0 - h * H, id, kind, name, word, by});
const rows = [
  row(0.1, 'sensor.t', 'temperature', 'Living Room Temperature', 'Warmed to 70°'),
  row(0.2, 'sensor.t', 'temperature', 'Living Room Temperature', 'Cooled to 69°'),
  row(0.3, 'sensor.t', 'temperature', 'Living Room Temperature', 'Warmed to 70°'),
  row(0.4, 'sensor.t', 'temperature', 'Living Room Temperature', 'Cooled to 69°'),
  row(1, 'light.lamp', 'light', 'Lamp', 'Turned on', 'Sam'),
  row(1.5, 'light.lamp', 'light', 'Lamp', 'Turned off', 'Evening lights'),
  row(2, 'light.lamp', 'light', 'Lamp', 'Turned on', 'Sam'),
  row(2.5, 'light.lamp', 'light', 'Lamp', 'Turned off', 'Sam'),
  row(3, 'binary_sensor.door', 'opening', 'Patio Door', 'Opened'),
];
const day = t => new Date(t).toDateString();
const m = {rooms: {living: {name: 'Living Room'}}};
const ctx = {m, now: T0, use24: false};

test('search matches the name, what happened and who', () => {
  assert.equal(activityFilter(rows, {q: 'lamp'}).length, 4);
  assert.equal(activityFilter(rows, {q: 'patio opened'}).length, 1);
  assert.equal(activityFilter(rows, {q: 'evening'}).length, 1);
  assert.equal(activityFilter(rows, {q: 'nothing like it'}).length, 0);
});

test('Show: controls or sensors; By: one person or automation', () => {
  assert.deepEqual([...new Set(activityFilter(rows, {show: 'controls'}).map(r => r.kind))], ['light']);
  assert.deepEqual([...new Set(activityFilter(rows, {show: 'sensors'}).map(r => r.kind))], ['temperature', 'opening']);
  assert.equal(activityFilter(rows, {by: 'Sam'}).length, 3);
  assert.deepEqual(activityWho(rows), ['Sam', 'Evening lights']);
});

test('a sensor’s repeats fold into one line; a control’s never do', () => {
  const g = activityGroup(rows, day);
  assert.equal(g.length, 1 + 4 + 1);
  assert.equal(g[0].n, 4); assert.equal(g[0].word, '4 changes · last warmed to 70°');
  assert.equal(g[0].t, rows[3].t); assert.equal(g[0].until, rows[0].t);
  assert.equal(activityGroup(rows.slice(0, RA_RUN - 1), day).length, RA_RUN - 1);   // two in a row stay two
  const split = [rows[0], rows[1], {...rows[2], t: T0 - 30 * H}];   // the third is another day
  assert.equal(activityGroup(split, day).length, 3);
});

test('the popup: the tools, the count, folded repeats, Group repeats off, and nothing matching', () => {
  const data = {status: 'ok', rows}, s = {room: 'living', span: 'today'};
  const html = roomActivitySheet(ctx, s, data);
  assert.match(html, /data-ra-search/); assert.match(html, /data-k="show" data-v="controls"/); assert.match(html, /data-k="by" data-v="Sam"/);
  assert.match(html, /4 changes · last warmed to 70°/);
  assert.doesNotMatch(roomActivityList(ctx, {...s, group: false}, data), /changes ·/);
  assert.match(roomActivityList(ctx, {...s, show: 'controls'}, data), /4 of 9/);
  assert.match(roomActivityList(ctx, {...s, q: 'zzz'}, data), /Nothing matches[\s\S]*data-k="clear"/);
  assert.doesNotMatch(roomActivitySheet(ctx, s, {status: 'loading'}), /data-ra-search/);   // no tools until there's something to filter
});

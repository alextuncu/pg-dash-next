// 3.12.2: GitHub #64 (a Tiles tile's own buttons act, so a garage's Close closes it), #60 (a tap on a garage door or gate asks to open it,
// or closes it, in one tap less) and #57 (a grouped line in Room activity opens to show each reading).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {activityGroup} from '../src/core/roomactivity.js';
import {roomActivityList} from '../src/ui/roomactivity.js';

const INDEX = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');

test('#64: a button inside a Tiles tile acts; the tile itself is still left to its gestures', () => {
  assert.match(INDEX, /!\(inTile\.matches\('\.tt'\) && el !== inTile && el\.matches\('button'\)\)/);
  assert.match(INDEX, /tile\.matches\('\.tt'\) && ev\.target\.closest\('button'\)/, 'the gestures leave those buttons alone');
});

test('#60: a closed garage or gate asks to open at a tap only when opening asks anyway; an open one closes as its Close does', () => {
  const b = INDEX.slice(INDEX.indexOf('  _toggle(e) {'), INDEX.indexOf('  _toggle(e) {') + 1600);
  assert.match(b, /asks = this\._profile\.confirmSecurity \|\| \(this\._profile\.askFirst \|\| \[\]\)\.includes\(e\.id\)/);
  assert.match(b, /if \(e\.state === 'closed' && f & 1 && asks\) return this\._sensitive\(e, 'open'\)/);
  assert.match(b, /\(e\.state === 'open' \|\| e\.state === 'opening'\) && f & 2\) return this\._act\(\{dataset: \{act: 'garage-close', id: e\.id\}\}\)/);
  assert.ok(b.indexOf("this._sensitive(e, 'open')") < b.indexOf('return this._openCover(e)'), 'otherwise its popup, as before');
});

test('#57: a grouped line carries its readings, and opens and shuts in place', () => {
  const T = h => new Date(2026, 11, 27, h).getTime(), day = t => new Date(t).toDateString();
  const rows = [20, 19, 18].map(h => ({id: 'binary_sensor.motion', name: 'Motion', kind: 'motion', t: T(h), word: `Detected at ${h}`}));
  const g = activityGroup(rows, day)[0];
  assert.equal(g.items.length, 3); assert.ok(g.key.startsWith('binary_sensor.motion|'));
  const ctx = {m: {rooms: {den: {name: 'Den'}}}, now: new Date(2026, 11, 27, 21), use24: false}, data = {status: 'ok', rows};
  const shut = roomActivityList(ctx, {room: 'den', span: 'today'}, data);
  assert.match(shut, /<button class="ra-row ra-run" data-act="ra-filter" data-k="open" data-v="binary_sensor\.motion\|[^"]+" aria-expanded="false">/);
  assert.doesNotMatch(shut, /ra-sub/);
  const key = shut.match(/data-k="open" data-v="([^"]+)"/)[1], open = roomActivityList(ctx, {room: 'den', span: 'today', open: [key]}, data);
  assert.match(open, /aria-expanded="true"/); assert.equal((open.match(/<li><span class="ra-t num">/g) || []).length, 3);
  assert.match(open, /Detected at 18/);
  assert.match(INDEX, /if \(k === 'open'\) \{ const o = this\._sheet\.open \|\| \[\];/);
});

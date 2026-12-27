// 3.12.1: GitHub #57 (Group repeats folds a sensor's readings across the day), #60 (garage doors and gates: a photo, and asking
// before they open), #61 (the phone dock's scroll bar spans the dock) and #53 (a Media tile's note or TV, with or without a cover).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {activityGroup, RA_RUN} from '../src/core/roomactivity.js';
import {coverSheet, menuSheet} from '../src/ui/sheets.js';
import {TILE_VIEWS} from '../src/ui/tiles.js';
import {demoHouse} from '../demo/house.js';
import {mockHomeAssistant} from '../demo/mock-ha.js';
import {buildModel} from '../src/core/model.js';
import {loadRegistries} from '../src/core/hass.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';

const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8'), INDEX = read('../src/index.js');
const day = t => new Date(t).toDateString(), T = h => new Date(2026, 11, 27, h).getTime();

test('#57: a sensor\'s readings fold across the day, even with other devices between them; controls never fold', () => {
  const rows = [];
  for (let h = 20; h > 8; h--) {
    rows.push({id: 'sensor.temp', kind: 'sensor', t: T(h), word: `Warmed to ${h}°`});
    rows.push({id: 'light.lamp', kind: 'light', t: T(h) - 1, word: 'Turned on', by: 'Mia'});
  }
  const g = activityGroup(rows, day);
  const temp = g.filter(r => r.id === 'sensor.temp');
  assert.equal(temp.length, 1); assert.equal(temp[0].n, 12); assert.match(temp[0].word, /^12 changes · last warmed to 20°/);
  assert.equal(temp[0].t, T(9)); assert.equal(g[0].id, 'sensor.temp', 'where its newest was');
  assert.equal(g.filter(r => r.id === 'light.lamp').length, 12, 'what someone switched keeps every line');
  assert.equal(activityGroup(rows.slice(0, 2 * (RA_RUN - 1)), day).length, 2 * (RA_RUN - 1), 'two readings stay two');
  const twoDays = [{id: 'sensor.temp', kind: 'sensor', t: T(10), word: 'a'}, {id: 'sensor.temp', kind: 'sensor', t: T(9), word: 'b'}, {id: 'sensor.temp', kind: 'sensor', t: T(8), word: 'c'},
    {id: 'sensor.temp', kind: 'sensor', t: T(10) - 864e5, word: 'd'}];
  assert.equal(activityGroup(twoDays, day).length, 2, 'one line a day');
});

const gate = {id: 'cover.gate', kind: 'cover', name: 'Gate', available: true, room: 'yard', access: true, state: 'closed', features: 3};
const m = {entities: {'cover.gate': gate}, rooms: {yard: {name: 'Yard'}}};

test('#60: a garage door or gate has its photo chips, and says how opening asks', () => {
  const pics = '<i class="pics"></i>';
  assert.match(coverSheet(gate, m, 'room:yard', {pics}), /pics/);
  assert.match(coverSheet(gate, m, 'room:yard', {pics, asks: 'security'}), /Open asks first · Settings → Security/);
  const off = coverSheet(gate, m, 'room:yard', {asks: false});
  assert.match(off, /data-act="ask-first" data-id="cover.gate" aria-pressed="false"[^>]*>.*Ask before opening/s);
  assert.match(coverSheet(gate, m, 'room:yard', {asks: true}), /aria-pressed="true"/);
  assert.doesNotMatch(coverSheet(gate, m, 'room:yard', {asks: false, locked: true}), /Ask before opening/, 'not under Interface lock');
  assert.doesNotMatch(coverSheet({...gate, access: false}, m, 'room:yard', {asks: false}), /Ask before opening|Open asks first/, 'not a shade');
});

test('#60: opening asks when this display asks for this one, even with Security\'s confirmation off', () => {
  assert.match(INDEX, /if \(this\._profile\.confirmSecurity \|\| \(this\._profile\.askFirst \|\| \[\]\)\.includes\(e\.id\)\) this\._sheet = \{type: 'confirm'/);
  assert.match(INDEX, /asks: ctx\.p\.confirmSecurity \? 'security' : \(ctx\.p\.askFirst \|\| \[\]\)\.includes\(s\.id\)/);
});

test('#60: the hold menu offers Ask before opening only when Security\'s confirmation is off', async () => {
  const ha = mockHomeAssistant(demoHouse(new Date(2026, 11, 21, 18)), {clock: () => +new Date(2026, 11, 21, 18), later: () => {}});
  const reg = await loadRegistries(ha.hass.connection), dm = buildModel({states: ha.hass.states, ...reg});
  const g = Object.values(dm.entities).find(e => e.kind === 'cover' && e.access);
  const ctx = p => ({m: dm, p: normalizeProfile({...defaultProfile('d'), ...p}), states: ha.hass.states, admin: true, tilePhotos: {}});
  assert.doesNotMatch(menuSheet(ctx({confirmSecurity: true}), {id: g.id, section: null, haName: 'x'}), /Ask before opening/);
  assert.match(menuSheet(ctx({confirmSecurity: false}), {id: g.id, section: null, haName: 'x'}), /Ask before opening/);
});

test('#61: the phone dock\'s scroll bar runs the dock\'s width, and is set again where a swipe settles', () => {
  const css = read('../src/ui/phone-styles.js');
  assert.match(css, /\.navind>b\{position:absolute;left:16px;right:16px;/); assert.doesNotMatch(css, /left:30%;right:30%/);
  assert.match(INDEX, /addEventListener\('scrollend', \(\) => this\._navInd\(row, ind\)/);
});

test('#53: Wide and Large show a TV for a TV by its device class, and the note or TV with no cover too; Small shows neither', () => {
  const p = (x, o = {}) => ({id: `media_player.${x}`, kind: 'media', name: x, room: 'den', available: true, state: 'idle', features: 0, ...o});
  const ents = {'media_player.den': p('den', {name: 'Den', deviceClass: 'tv'}), 'media_player.sonos': p('sonos', {name: 'Sonos', state: 'playing', picture: '/x.jpg', title: 'Song'})};
  const ctx = {m: {entities: ents, rooms: {den: {name: 'Den'}}, players: Object.keys(ents)}, p: normalizeProfile(defaultProfile('d')), hassUrl: u => u};
  const ic = b => (b.match(/tt-plic[^>]*><svg[^>]*>(.*?)<\/svg>/s) || [])[1] || '';
  const tv = TILE_VIEWS.player(ctx, 'media_player.den', 'w').body, sonos = TILE_VIEWS.player(ctx, 'media_player.sonos', 'l').body;
  assert.ok(ic(tv), 'an idle TV still shows its picture'); assert.notEqual(ic(tv), ic(sonos), 'a TV, not a music note');
  assert.doesNotMatch(TILE_VIEWS.player(ctx, 'media_player.den', 's').body, /tt-plic/);
});

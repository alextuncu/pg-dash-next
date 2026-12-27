// 3.10.2: GitHub #47, #48 and #50 follow-ups. Save file works again (the browser's URL was hidden, see globals.test.js), the
// Energy tile's graph reaches the bottom under its labels, and toggle helpers and buttons take a photo as scripts do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {demoHouse} from '../demo/house.js';
import {mockHomeAssistant} from '../demo/mock-ha.js';
import {buildModel} from '../src/core/model.js';
import {loadRegistries} from '../src/core/hass.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {photoable, cleanTilePhotos, PHOTO_DOMAINS} from '../src/core/tilephotos.js';
import {TILE_VIEWS} from '../src/ui/tiles.js';

const T0 = new Date(2026, 11, 21, 18, 0), PIC = '/api/image/serve/abc123/512x512';
async function ctx(extra = {}, tileItem = null, states = s => s) {
  const ha = mockHomeAssistant(demoHouse(T0), {clock: () => +T0, later: () => {}});
  const st = states(ha.hass.states), reg = await loadRegistries(ha.hass.connection), m = buildModel({states: st, ...reg});
  return {m, p: normalizeProfile({...defaultProfile('d'), homeStyle: 'tiles', ...extra}), states: st, now: T0, use24: false, arrange: null, events: [], issues: [], timers: [],
    alerts: {count: 0}, mic: {status: 'none'}, hassUrl: u => u, layout: {name: 'wide', width: 1280, height: 800}, weather: null, kioskName: null, watchCleared: {}, tileItem};
}

test('#50: toggle helpers and buttons take a photo, as scripts and switches do', () => {
  for (const id of ['input_boolean.guest_mode', 'button.garage_restart', 'input_button.bell', 'script.goodnight']) assert.ok(photoable(id), id);
  assert.ok(PHOTO_DOMAINS.includes('input_boolean') && PHOTO_DOMAINS.includes('button'));
  assert.deepEqual(cleanTilePhotos({'input_boolean.guest_mode': PIC, 'sensor.x': PIC}), {'input_boolean.guest_mode': PIC}, 'a saved one is kept');
});

test('#50: a toggle helper\'s own photo is gray while it\'s off and full while it\'s on', async () => {
  const off = TILE_VIEWS['helper-toggle'](await ctx({}, {photo: PIC}), 'input_boolean.guest_mode');
  assert.match(off.cls, /tt-pic/); assert.match(off.cls, /tt-gray/); assert.match(off.body, /tt-rph/);
  const on = TILE_VIEWS['helper-toggle'](await ctx({}, {photo: PIC}, s => ({...s, 'input_boolean.guest_mode': {...s['input_boolean.guest_mode'], state: 'on'}})), 'input_boolean.guest_mode');
  assert.match(on.cls, /tt-pic/); assert.doesNotMatch(on.cls, /tt-gray/);
  const plain = TILE_VIEWS['helper-toggle'](await ctx(), 'input_boolean.guest_mode');
  assert.doesNotMatch(plain.cls, /tt-pic/, 'no photo, no picture');
});

test('#50: a button tile draws its photo', async () => {
  const v = TILE_VIEWS.plain(await ctx({}, {photo: PIC}), 'button.family_suv_remote_start');
  assert.match(v.cls, /tt-pic/); assert.match(v.body, /tt-rph/);
});

test('#50: the tile menu\'s Photo and Framing rows cover scenes, scripts, switches and helpers', () => {
  const src = fs.readFileSync(new URL('../src/ui/tiles.js', import.meta.url), 'utf8'), set = src.match(/const PIC_TILES = new Set\(\[([^\]]+)\]\)/)[1];
  for (const k of ['scene', 'script', 'switch', 'helper-toggle', 'helper-button', 'plain']) assert.match(set, new RegExp(`'${k}'`), k);
});

test('#47: the Energy tile\'s graph reaches the bottom, under the span and peak', () => {
  const css = fs.readFileSync(new URL('../src/ui/tile-styles.js', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.tt-en\.ax \.tt-chart\{/, 'the graph is not lifted above the labels');
  assert.match(css, /\.tt-chart\{position:absolute!important;left:0;right:0;bottom:0/);
});

// 3.9.0: GitHub #44 to #50. A light's "off" effect, Save file on http://, weather and None as a room's reading, the Energy tile's
// span and peak, one Tiles layout for every size, dropping a tile on another screen, and a tile's own photo and framing.
import test from 'node:test';
import assert from 'node:assert/strict';
import {plainEffect} from '../src/core/lightfx.js';
import {buildModel, ROOM_NO_READING} from '../src/core/model.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {cleanTiles, screensFor, tilesPatch, TILE_EDITS} from '../src/core/tileset.js';
import {exportSheet} from '../src/ui/backup.js';
import {roomPicLayer} from '../src/ui/roompic.js';

test('#45: an effect of off, none or solid is no effect, so an on light says On', () => {
  for (const fx of ['off', 'Off', 'none', 'None', 'solid', '', null, undefined, ' off ']) assert.ok(plainEffect(fx), String(fx));
  for (const fx of ['Rainbow', 'candle', 'Colorloop']) assert.ok(!plainEffect(fx), fx);
});

test('#48: on a plain http:// address, a Save file that did nothing offers a new tab and says why', () => {
  const displays = {d: {id: 'd', name: 'Tablet'}}, s = {id: 'd'};
  assert.doesNotMatch(exportSheet(s, {displays, own: 'd', can: {save: true, share: false, secure: false}}), /export-tab/, 'not before trying');
  assert.match(exportSheet({...s, tried: true}, {displays, own: 'd', can: {save: true, share: false, secure: false}}), /data-act="export-tab"[\s\S]*Open in a new tab/);
  assert.doesNotMatch(exportSheet({...s, tried: true}, {displays, own: 'd', can: {save: true, share: false, secure: true}}), /export-tab/, 'https saves as before');
});

const ha = {
  states: {
    'sensor.shutter_temp': {state: '12', attributes: {device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'Shutter Temperature'}},
    'sensor.patio_hum': {state: '60', attributes: {device_class: 'humidity', unit_of_measurement: '%', friendly_name: 'Patio Humidity'}},
    'weather.home': {state: 'cloudy', attributes: {temperature: 11, temperature_unit: '°C', humidity: 86, friendly_name: 'Home', supported_features: 3}},
  },
  areas: [{area_id: 'kid', name: 'Kid'}, {area_id: 'patio', name: 'Patio'}],
  entities: [{entity_id: 'sensor.shutter_temp', area_id: 'kid'}, {entity_id: 'sensor.patio_hum', area_id: 'patio'}],
  devices: [],
};

test('#44: None leaves a room without that reading; a weather entity gives a room its reading', () => {
  const plain = buildModel(ha, {units: {ha: 'C', temp: 'C'}});
  assert.equal(plain.rooms.kid.temperature, 12, 'automatic, as before');
  const m = buildModel(ha, {units: {ha: 'C', temp: 'C'}, roomSensors: {'kid|temperature': ROOM_NO_READING, 'patio|temperature': 'weather.home', 'patio|humidity': 'weather.home'}});
  assert.equal(m.rooms.kid.temperature, null);
  assert.equal(m.rooms.kid.picked.temperature, 'none');
  assert.equal(m.rooms.patio.temperature, 11);
  assert.equal(m.rooms.patio.humidity, 86, 'the weather wins over the room’s own sensor');
  const f = buildModel(ha, {units: {ha: 'C', temp: 'F'}, roomSensors: {'patio|temperature': 'weather.home'}});
  assert.ok(Math.abs(f.rooms.patio.temperature - 51.8) < 0.1, 'in the display’s unit');
  const p = normalizeProfile({...defaultProfile('d'), roomSensors: {'kid|temperature': 'none', 'patio|temperature': 'weather.home', 'x|temperature': 'light.no'}});
  assert.deepEqual(p.roomSensors, {'kid|temperature': 'none', 'patio|temperature': 'weather.home'});
});

const one = [{id: 's1', name: 'Main', items: [{card: 'clock', size: 'l'}]}], two = [{id: 's1', name: 'Main', items: [{card: 'weather', size: 's'}]}];

test('#46: one layout for every size; a display whose sizes already differ keeps them until it changes', () => {
  assert.equal(cleanTiles(null).layouts, 'one', 'new');
  assert.equal(cleanTiles({sets: {l: one}}).layouts, 'one', 'one saved size looks the same either way');
  assert.equal(cleanTiles({sets: {l: one, m: two}}).layouts, 'each', 'sizes with their own stay as they were');
  const t = cleanTiles({sets: {l: one, m: two}, layouts: 'one'});
  assert.deepEqual(screensFor(t, 'm'), two);
  assert.deepEqual(screensFor(cleanTiles({sets: {l: one}, layouts: 'one'}), 's'), one, 'the one arrangement, at any size');
  const p = {...defaultProfile('d'), tiles: {sets: {l: one}, layouts: 'one'}};
  assert.deepEqual(Object.keys(tilesPatch(p, 'm', two).tiles.sets), ['m'], 'an edit at any size is the one layout');
  const e = {...defaultProfile('d'), tiles: {sets: {l: one}, layouts: 'each'}};
  assert.deepEqual(Object.keys(tilesPatch(e, 'm', two).tiles.sets).sort(), ['l', 'm']);
});

test('#49: moving a tile to another screen keeps its size and settings', () => {
  const sc = [{id: 's1', name: 'Main', items: [{card: 'clock', size: 'w', keep: true, at: [0, 0], photo: 'off'}]}, {id: 's2', name: 'Two', items: []}];
  const out = TILE_EDITS.move(sc, {screen: 0, i: 0, to: 1});
  assert.deepEqual(out[0].items, []);
  assert.deepEqual(out[1].items, [{card: 'clock', size: 'w', keep: true, photo: 'off'}], 'its place on the old screen is dropped, nothing else');
});

test('#50: a tile keeps its own photo and framing, cleaned, and Default clears them', () => {
  const url = '/api/image/serve/abc123/512x512';
  const t = cleanTiles({sets: {m: [{items: [{card: 'area.kid', size: 'l', photo: url, focus: [20, 80]}, {card: 'light.a', size: 's', photo: 'https://x/y.png', focus: [500, 1]}, {card: 'light.b', size: 's', photo: 'off', focus: [50, 50]}]}]}});
  assert.deepEqual(t.sets.m[0].items, [{card: 'area.kid', size: 'l', photo: url, focus: [20, 80]}, {card: 'light.a', size: 's'}, {card: 'light.b', size: 's', photo: 'off'}]);
  let sc = t.sets.m;
  sc = TILE_EDITS.photo(sc, {screen: 0, i: 1, focus: [85, 15]});
  assert.deepEqual(sc[0].items[1], {card: 'light.a', size: 's', focus: [85, 15]});
  sc = TILE_EDITS.photo(sc, {screen: 0, i: 0, photo: null});
  assert.deepEqual(sc[0].items[0], {card: 'area.kid', size: 'l', focus: [20, 80]}, 'Default keeps the framing for the room’s own photo');
  sc = TILE_EDITS.photo(sc, {screen: 0, i: 0, photo: 'off', focus: null});
  assert.deepEqual(sc[0].items[0], {card: 'area.kid', size: 'l', photo: 'off'});
  assert.match(roomPicLayer({picFocus: [20, 80]}, {picture: url}), /object-position:20% 80%/);
  assert.doesNotMatch(roomPicLayer({}, {picture: url}), /object-position/);
});

test('thermostats with a placeholder name, or the same name, are named for their rooms', () => {
  const t = (id, name, area) => [id, {state: 'heat', attributes: {friendly_name: name, current_temperature: 20, temperature: 21, hvac_modes: ['heat', 'off']}}];
  const ha2 = {
    states: Object.fromEntries([t('climate.z1', 'NativeZone'), t('climate.z2', 'NativeZone'), t('climate.solo', 'Zone 1'), t('climate.a', 'Hall'), t('climate.b', 'Hall'), t('climate.c', 'Mini Split')]),
    areas: [{area_id: 'living', name: 'Living Room'}, {area_id: 'bed', name: 'Bedroom'}, {area_id: 'den', name: 'Den'}],
    entities: [{entity_id: 'climate.z1', area_id: 'living'}, {entity_id: 'climate.z2', area_id: 'bed'}, {entity_id: 'climate.solo', area_id: 'den'}, {entity_id: 'climate.a', area_id: 'living'}, {entity_id: 'climate.b'}, {entity_id: 'climate.c', area_id: 'den'}],
    devices: [],
  };
  const m = buildModel(ha2, {names: {}});
  assert.equal(m.entities['climate.z1'].name, 'Living Room Thermostat');
  assert.equal(m.entities['climate.z2'].name, 'Bedroom Thermostat');
  assert.equal(m.entities['climate.solo'].name, 'Den Thermostat', 'a zone placeholder alone is named for its room too');
  assert.equal(m.entities['climate.a'].name, 'Living Room Thermostat', 'the same name twice: the one with a room takes it');
  assert.equal(m.entities['climate.b'].name, 'Hall', 'no room: kept');
  assert.equal(m.entities['climate.c'].name, 'Mini Split', 'a real name stays');
  const renamed = buildModel(ha2, {names: {'climate.z1': 'Downstairs'}});
  assert.equal(renamed.entities['climate.z1'].name, 'Downstairs', 'a name given on this display wins');
});

test('a thermostat called "<room> NativeZone" by its integration is named for the room alone', () => {
  const ha3 = {states: {'climate.lr': {state: 'heat', attributes: {friendly_name: 'Living Room NativeZone', current_temperature: 20, temperature: 21, hvac_modes: ['heat']}}},
    areas: [{area_id: 'living', name: 'Living Room'}], entities: [{entity_id: 'climate.lr', area_id: 'living'}], devices: []};
  assert.equal(buildModel(ha3, {names: {}}).entities['climate.lr'].name, 'Living Room Thermostat');
});

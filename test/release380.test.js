// 3.8.0: GitHub #41 (a popup's Close stays in reach while scrolling), #42 (Gray when off: groups and offline lights don't count, and
// a room can stay in color), #43 (photos on thermostat, alarm and washer/dryer tiles).
import test from 'node:test';
import assert from 'node:assert/strict';
import {demoHouse} from '../demo/house.js';
import {mockHomeAssistant} from '../demo/mock-ha.js';
import {buildModel} from '../src/core/model.js';
import {loadRegistries} from '../src/core/hass.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {exportSettings, readSettings} from '../src/core/transfer.js';
import {isLockedAct} from '../src/core/lock.js';
import {photoable, tileOnlyPhoto} from '../src/core/tilephotos.js';
import {roomGrayNow} from '../src/ui/home.js';
import {tileHtml} from '../src/ui/tiles.js';
import {sheetFloatX, menuSheet} from '../src/ui/sheets.js';

const s = (state, attributes = {}) => ({state, attributes});
function house(p) {
  const states = {
    'light.den_lamp': s('off', {friendly_name: 'Den Lamp'}),
    'light.attic_bulb': s('unavailable', {friendly_name: 'Attic Bulb'}),
    'light.whole_house': s('off', {friendly_name: 'Whole House', entity_id: ['light.den_lamp']}),
  };
  const area = {'light.den_lamp': 'den', 'light.attic_bulb': 'attic', 'light.whole_house': 'misc'};
  const m = buildModel({areas: ['den', 'attic', 'misc', 'empty'].map(area_id => ({area_id, name: area_id, picture: '/p.jpg'})), entities: Object.keys(states).map(entity_id => ({entity_id, area_id: area[entity_id]})), states});
  return {m, p: normalizeProfile({...defaultProfile('d'), roomsGray: true, ...p})};
}

test('#42: only reachable lights that aren\'t groups decide gray; a room with none stays in color', () => {
  const c = house();
  assert.equal(roomGrayNow(c, 'den'), true, 'its light is off');
  assert.equal(roomGrayNow(c, 'misc'), false, 'only a light group: as on the Rooms page, in color');
  assert.equal(roomGrayNow(c, 'attic'), false, 'only an offline light');
  assert.equal(roomGrayNow(c, 'empty'), false);
  assert.equal(roomGrayNow(house({roomsGray: false}), 'den'), false);
});

test('#42: a room kept in color on this display, from its hold menu; saved, exported, locked', () => {
  assert.equal(roomGrayNow(house({roomsColor: ['den']}), 'den'), false);
  assert.deepEqual(normalizeProfile({roomsColor: ['den', 'den', 3, '']}).roomsColor, ['den']);
  assert.deepEqual(defaultProfile('d').roomsColor, []);
  assert.deepEqual(readSettings(exportSettings(normalizeProfile({roomsColor: ['den']}))).file.settings.roomsColor, ['den']);
  assert.ok(isLockedAct('room-gray'));
  const c = {...house(), states: {}, admin: true, tilePhotos: {}};
  assert.match(menuSheet(c, {id: 'area.den', section: 'rooms:main'}), /data-act="room-gray" data-room="den"/);
  assert.doesNotMatch(menuSheet({...c, p: normalizeProfile({...c.p, roomsGray: false})}, {id: 'area.den', section: 'rooms:main'}), /room-gray/, 'only with Gray when off');
});

test('#41: every popup carries a floating Close that takes no room and shows only once scrolled', () => {
  assert.match(sheetFloatX, /^<div class="sheet-fx"><button class="iconbtn" data-act="close-sheet" aria-label="Close" tabindex="-1">/);
});

const T0 = new Date(2026, 11, 21, 18, 0), PIC = '/api/image/serve/abc123/512x512';
async function demo(extra = {}) {
  const ha = mockHomeAssistant(demoHouse(T0), {clock: () => +T0, later: () => {}});
  const reg = await loadRegistries(ha.hass.connection), m = buildModel({states: ha.hass.states, ...reg});
  return {m, p: normalizeProfile({...defaultProfile('d'), ...extra}), states: ha.hass.states, now: T0, use24: false, arrange: null, events: [], issues: [], timers: [],
    alerts: {count: 0}, mic: {status: 'none'}, hassUrl: u => u, layout: {name: 'wide', width: 1280, height: 800}, weather: null, kioskName: null, watchCleared: {}, admin: true, tilePhotos: {}};
}

test('#43: thermostats, alarm panels and washer/dryer tiles take a photo, from their tile\'s menu only', async () => {
  for (const id of ['climate.downstairs', 'alarm_control_panel.house_alarm', 'wash.abc123']) { assert.ok(photoable(id), id); assert.ok(tileOnlyPhoto(id), id); }
  assert.ok(!tileOnlyPhoto('light.den') && !photoable('lock.front'));
  const c = await demo({tilePhotos: {'climate.downstairs': PIC, 'alarm_control_panel.house_alarm': PIC}});
  for (const id of ['climate.downstairs', 'alarm_control_panel.house_alarm']) {
    const h = tileHtml(c, {card: id, size: 'w'}, '0:0');
    assert.match(h, /tt-pic tt-shot/, id);
    assert.ok(h.includes(PIC), id);
  }
  assert.doesNotMatch(tileHtml(c, {card: 'climate.upstairs', size: 'w'}, '0:0'), /tt-shot/, 'no photo of its own: as before');
  assert.doesNotMatch(menuSheet(c, {id: 'climate.downstairs', section: 'climate:main'}), /data-tile-photo/, 'the Climate page shows no photo, so its menu offers none');
});

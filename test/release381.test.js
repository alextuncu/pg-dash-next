// 3.8.1: setup and Settings say which way Sync with another goes: this device takes the other display's dashboard, that one isn't changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProfile} from '../src/core/profiles.js';
import {renderSetup, syncLabel} from '../src/ui/setup.js';

const m = {rooms: {}, floors: [], unassignedRooms: []}, p = defaultProfile('d');
const others = [{id: 'w', name: 'Wall Panel', at: 1}];

test('the first screen and the list say this device takes the other one\'s dashboard, and that one isn\'t changed', () => {
  const start = renderSetup({step: 'start', start: null, others}, {m, p});
  assert.match(start, /Use the dashboard of a display you’ve already set up\. That display stays as it is/);
  const list = renderSetup({step: 'syncWith', start: 'sync', others, syncWith: 'w'}, {m, p});
  assert.match(list, /This device takes that display’s pages, rooms, theme and favorites\. That display isn’t changed\./);
  assert.doesNotMatch(list, /setup-warn/, 'a new device has nothing to lose');
  assert.match(renderSetup({step: 'syncWith', start: 'sync', others, syncWith: 'w', edit: true}, {m, p}), /class="setup-warn"[\s\S]*Stop syncing/);
});

test('the last button names the display it syncs with', () => {
  assert.equal(syncLabel({others, syncWith: 'w'}), 'Sync with Wall Panel');
  assert.equal(syncLabel({others, syncWith: 'x'}), 'Sync');
  assert.equal(syncLabel({others: [{id: 'w', name: 'A very long display name for the hallway'}], syncWith: 'w'}), 'Sync with A very long display nam…');
});

test('a room tile\'s chips end in a +N that opens the room, and a Wide tile\'s row no longer scrolls sideways (GitHub #31, again)', async () => {
  const {demoHouse} = await import('../demo/house.js');
  const {mockHomeAssistant} = await import('../demo/mock-ha.js');
  const {buildModel} = await import('../src/core/model.js');
  const {loadRegistries} = await import('../src/core/hass.js');
  const {normalizeProfile} = await import('../src/core/profiles.js');
  const {tileHtml} = await import('../src/ui/tiles.js');
  const T0 = new Date(2026, 11, 21, 18, 0), ha = mockHomeAssistant(demoHouse(T0), {clock: () => +T0, later: () => {}});
  const reg = await loadRegistries(ha.hass.connection), mm = buildModel({states: ha.hass.states, ...reg});
  const c = {m: mm, p: normalizeProfile(defaultProfile('d')), states: ha.hass.states, now: T0, use24: false, arrange: null, events: [], issues: [], timers: [], alerts: {count: 0}, mic: {status: 'none'}, hassUrl: u => u, layout: {name: 'wide', width: 1280, height: 800}, weather: null, watchCleared: {}};
  const h = tileHtml(c, {card: 'area.living_room', size: 'w'}, '0:0');
  assert.match(h, /<button class="tt-pill tt-more" data-act="open-room" data-room="living_room" style="display:none">\+<\/button><\/div>/);
  const css = (await import('node:fs')).readFileSync(new URL('../src/ui/tile-styles.js', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /tt-room\.tt-w \.tt-chips\{[^}]*overflow-x:auto/);
});

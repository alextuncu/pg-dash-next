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
  assert.match(list, /This device takes that display’s pages, rooms, theme and shortcuts\. That display isn’t changed\./);
  assert.doesNotMatch(list, /setup-warn/, 'a new device has nothing to lose');
  assert.match(renderSetup({step: 'syncWith', start: 'sync', others, syncWith: 'w', edit: true}, {m, p}), /class="setup-warn"[\s\S]*Stop syncing/);
});

test('the last button names the display it syncs with', () => {
  assert.equal(syncLabel({others, syncWith: 'w'}), 'Sync with Wall Panel');
  assert.equal(syncLabel({others, syncWith: 'x'}), 'Sync');
  assert.equal(syncLabel({others: [{id: 'w', name: 'A very long display name for the hallway'}], syncWith: 'w'}), 'Sync with A very long display nam…');
});

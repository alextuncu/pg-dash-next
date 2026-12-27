// Found along the way in item 164, fixed after 3.12.0's items: tiles that act by `data-act` rather than `data-tile` (a lock, a door or
// window, a washer without a Power switch) did nothing when tapped, because the click handler left every `.tile` to the device-tile
// gestures. Only tiles with `data-tile` are left to them now. Checked in the demo: the Front Door asks before it unlocks, the window
// opens its history, a hold still opens the lock's menu.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lockTile, openingTile, laundryRoomTile} from '../src/ui/home.js';

const src = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');

test('the click handler leaves only device tiles (data-tile) to the gestures', () => {
  assert.match(src, /el\?\.closest\('\.tile\[data-tile\],\.tt\[data-tile\]'\)/);
  assert.doesNotMatch(src, /el\.closest\('\.tile,\.tt\[data-tile\]'\)/);
});

test('a lock still asks before unlocking at a tap, and never unlocks straight away', () => {
  const html = lockTile({id: 'lock.front', name: 'Front', available: true, locked: true, state: 'locked'});
  assert.match(html, /data-act="ask-unlock"/); assert.doesNotMatch(html, /data-tile=/);
  assert.match(openingTile({id: 'binary_sensor.w', name: 'W', available: true, open: false, where: 'window'}), /data-act="state-history"/);
});

test('a washer with no Power switch opens its status in Home Assistant', () => {
  assert.match(laundryRoomTile({id: 'w', name: 'Washer', kind: 'washer', status: 'sensor.w_state', phase: 'running'}), /data-act="more" data-id="sensor\.w_state"/);
});

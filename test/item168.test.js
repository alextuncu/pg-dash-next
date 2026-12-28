// Item 168: on a Kiosk Satellite tablet, the Alarms popup's "This tablet's own alarms" row fills its width, its arrow at the right edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import {alarmsSheet, ALARMS_CSS} from '../src/ui/alarms.js';

test('the tablet alarms row: its text grows, the arrow is pushed to the end', () => {
  const html = alarmsSheet({kiosk: true, alarms: [], states: {}, user: {is_admin: true}, now: Date.now()}, {});
  assert.match(html, /class="pick al-ks"[^>]*><span class="ic">[\s\S]*?<span class="al-ks-t">/);
  assert.match(ALARMS_CSS, /\.al-ks>\.al-ks-t\{flex:1;min-width:0\}/);
  assert.match(ALARMS_CSS, /\.al-ks small\{max-width:none\}/);
  assert.match(ALARMS_CSS, /\.al-ks>\.end\{margin-left:auto;flex:none!important/);
});

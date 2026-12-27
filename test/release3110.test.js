// 3.11.0: Settings → About tidy-ups (items 148 to 154), the Dock's name (was "navigation"), and the Dock's swipe (item 155).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildModel} from '../src/core/model.js';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {updateStatus} from '../src/core/selfupdate.js';
import {dockGlide, easeOutCubic, DOCK_GLIDE_CAP} from '../src/core/phone.js';
import {updateCard, githubCard, supportCard, renderSettings} from '../src/ui/settings.js';
import {PHONE_CSS} from '../src/ui/phone-styles.js';
import {CSS} from '../src/ui/styles.js';

const ent = (latest = 'v2.45.0') => ({'update.pg_dash_next': {state: latest === 'v2.44.0' ? 'off' : 'on', attributes: {friendly_name: 'PG Dash (Next)', installed_version: 'v2.44.0', latest_version: latest, supported_features: 23}}});
const card = states => updateCard({p: {updateNotice: true}, version: '2.44.0', updStatus: updateStatus(states), updCheck: null, admin: true});
const settings = (p, section) => renderSettings({m: buildModel({areas: [], entities: [], states: {}}), p, now: new Date(), use24: false, section, layout: {name: 'phone', width: 390, height: 844, zoom: 1}, household: {hidden: []}, states: {}, issues: [], alerts: {count: 0}, mic: {status: 'none'}, hassUrl: u => u, events: []});

test('148 to 150: Review Changes, Update notice on Home Page, and no Look again', () => {
  for (const html of [card(ent()), card(ent('v2.44.0'))]) {
    assert.match(html, /data-act="more" data-id="update.pg_dash_next">[\s\S]*?Review Changes<\/button>/, '148: same button, new name');
    assert.doesNotMatch(html, /Open in Home Assistant|Look again/);
    assert.match(html, /Update notice on Home Page/);
  }
  assert.match(card(ent('v2.44.0')), /Check now/, 'Check now stays while there’s nothing newer');
});

test('151: Help is just Dashboard Tutorial with Start', () => {
  const html = settings(normalizeProfile(defaultProfile('d')), 'about');
  assert.match(html, /<b>Dashboard Tutorial<\/b><\/div><button class="chip" data-act="lesson-open-again">/);
  assert.doesNotMatch(html, /pretend lamp/);
});

test('152 and 153: GitHub’s buttons beside the description, one line of three on a phone', () => {
  const html = githubCard();
  assert.match(html, /<div class="set-row gh-row"><div><b>PG Dash on GitHub<\/b>[\s\S]*<div class="set-links gh-links">/, 'the buttons are in the description’s row');
  assert.equal((html.match(/class="chip"/g) || []).length, 3);
  assert.match(CSS, /\.gh-links\{margin:0;flex-wrap:nowrap;gap:6px\}/);
  assert.match(PHONE_CSS, /\.pg\[data-layout=phone\] \.gh-links\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(PHONE_CSS, /\.pg\[data-layout=phone\] \.gh-long\{display:none\}/, 'Open on GitHub is just GitHub on a phone');
});

test('154: Ko-fi and Patreon buttons in their own look, drawn inline, centered', () => {
  const html = supportCard();
  assert.match(html, /<div class="sup-links"><a class="sup-btn kofi" href="https:\/\/ko-fi\.com\/powergeektech" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true">[\s\S]*?<\/svg>Support me on Ko-fi<\/a>/);
  assert.match(html, /<a class="sup-btn patreon" href="https:\/\/www\.patreon\.com\/c\/powergeektech" target="_blank" rel="noopener"><svg[\s\S]*?<\/svg>Become a member<\/a>/);
  assert.doesNotMatch(html, /<img|https?:\/\/[^"]*\.(png|svg|js)/, 'no outside pictures or scripts');
  assert.match(CSS, /\.sup-links\{display:flex;flex-wrap:wrap;justify-content:center/);
  assert.match(CSS, /\.sup-btn\.kofi\{background:#72a5f2;color:#202020\}/);
});

test('the Dock: its settings call it the Dock', () => {
  const html = settings(normalizeProfile(defaultProfile('d')), 'navigation');
  assert.match(html, /Dock position, upright/); assert.match(html, /Dock position, landscape/); assert.match(html, /Scrolling dock/);
  assert.doesNotMatch(html, /Navigation position|Scrolling navigation/);
  for (const f of ['SETTINGS.md', 'PHONES.md']) assert.doesNotMatch(readFileSync(new URL(`../docs/${f}`, import.meta.url), 'utf8'), /Navigation position|Scrolling navigation/, f);
});

test('155: the Dock glides a little on and settles on a button, never thrown to the far end', () => {
  const dock = {step: 78, size: 390, max: 78 * 9 - 390};
  assert.deepEqual(dockGlide({...dock, pos: 100, v: 0}).to, 78, 'a slow drag settles on the nearest button');
  const soft = dockGlide({...dock, pos: 0, v: 0.6});
  assert.equal(soft.to, 78, 'a gentle flick carries on about one button');
  const hard = dockGlide({...dock, pos: 0, v: 8});
  assert.ok(hard.to <= 390 * DOCK_GLIDE_CAP + 78 / 2 && hard.to < dock.max, `a hard swipe is capped (${hard.to})`);
  assert.equal(dockGlide({...dock, pos: 300, v: 8}).to, dock.max, 'and stops at the end');
  assert.equal(dockGlide({...dock, pos: 20, v: -8}).to, 0, 'or the start');
  assert.ok(hard.ms >= 200 && hard.ms <= 420);
  assert.equal(easeOutCubic(0), 0); assert.equal(easeOutCubic(1), 1); assert.ok(easeOutCubic(0.5) > 0.5, 'eases out');
  assert.match(PHONE_CSS, /\.navscroll\[data-glide\]\{scroll-snap-type:none;touch-action:none\}/);
});

// Item 146: a kid's own chores on their Home. A display set to a person shows that person's chores and Anyone's, titled with their
// name; a switch in the hold menu (and Settings → Family) shows everyone's. The Family page keeps everyone's.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProfile, normalizeProfile} from '../src/core/profiles.js';
import {exportSettings} from '../src/core/transfer.js';
import {isLockedAct} from '../src/core/lock.js';
import {choreBoard, displayPerson, homeChoresPerson, mineBoard, familyPeople} from '../src/core/family.js';
import {homeFamCard, renderTasks} from '../src/ui/family.js';
import {TILE_VIEWS} from '../src/ui/tiles.js';
import {homeCardSheet} from '../src/ui/home.js';
import {choresMineSwitch} from '../src/ui/html.js';
import fs from 'node:fs';

const states = {
  'person.mia': {state: 'home', attributes: {friendly_name: 'Mia Lane', user_id: 'u-mia'}},
  'person.leo': {state: 'home', attributes: {friendly_name: 'Leo Lane', user_id: 'u-leo'}},
  'todo.chores': {state: '3', attributes: {friendly_name: 'Chores', supported_features: 4}},
};
const NOW = new Date(2026, 11, 27, 9, 0);
const items = [
  {uid: 'a', summary: 'Feed the cat', status: 'needs_action', description: 'For Mia'},
  {uid: 'b', summary: 'Bins', status: 'needs_action', description: 'For Leo'},
  {uid: 'c', summary: 'Water plants', status: 'completed', description: ''},
];
const m = {todos: ['todo.chores'], entities: {'todo.chores': {name: 'Chores', fullName: 'Chores', features: 4}}, people: [], rooms: {}};
const prof = o => normalizeProfile({...defaultProfile('d'), ...o});
const ctx = (o = {}, layout = {name: 'wide', width: 1920, height: 1080}) => ({m, states, p: prof(o.p || {}), user: o.user || null, layout, now: NOW, todo: {'todo.chores': o.items || items}, hassUrl: u => u, use24: false});

test('the display’s person: its Primary user, or a phone’s login; nobody otherwise', () => {
  assert.equal(displayPerson(ctx({p: {person: 'person.mia'}}))?.id, 'person.mia');
  assert.equal(displayPerson(ctx({user: {id: 'u-leo'}}, {name: 'phone'}))?.id, 'person.leo', 'a phone uses its login');
  assert.equal(displayPerson(ctx({user: {id: 'u-leo'}})), null, 'a tablet doesn’t');
  assert.equal(displayPerson(ctx({p: {person: 'person.gone'}, user: {id: 'u-leo'}}, {name: 'phone'})), null, 'a person no longer in the house: nobody');
  assert.equal(homeChoresPerson(ctx({p: {person: 'person.mia', choresMine: false}})), null, 'switched to everyone’s');
});

test('choresMine: on for every display, old ones too; kept and exported', () => {
  assert.equal(prof({}).choresMine, true);
  const old = {...defaultProfile('d')}; delete old.choresMine;
  assert.equal(normalizeProfile(old).choresMine, true, 'a display from before 146 gets it (you said 2026-12-27)');
  assert.equal(prof({choresMine: false}).choresMine, false);
  assert.equal(JSON.parse(exportSettings(prof({choresMine: false}))).settings.choresMine, false, 'exported');
  assert.ok(isLockedAct('set', 'choresMine'), 'Interface lock holds it back');
});

test('the board keeps that person’s group and Anyone’s', () => {
  const board = choreBoard(items, NOW, familyPeople(states));
  const mia = familyPeople(states).find(x => x.id === 'person.mia');
  assert.deepEqual(mineBoard(board, mia).flatMap(g => g.rows.map(r => r.uid)).sort(), ['a', 'c']);
  assert.equal(mineBoard(board, null), board);
});

test('Home’s card: Mia’s chores, counted for her; everyone’s with the switch; the Family page keeps everyone', () => {
  const html = homeFamCard(ctx({p: {person: 'person.mia'}}), 'chores');
  assert.match(html, /<h3>Mia’s chores<\/h3>/);
  assert.match(html, /1 of 2 done/);
  assert.ok(html.includes('Feed the cat') && !html.includes('Bins'));
  const all = homeFamCard(ctx({p: {person: 'person.mia', choresMine: false}}), 'chores');
  assert.ok(all.includes('Today’s chores') && all.includes('Bins'));
  const nobody = homeFamCard(ctx(), 'chores');
  assert.ok(nobody.includes('Today’s chores') && nobody.includes('Bins'), 'no person: unchanged');
  const empty = homeFamCard(ctx({p: {person: 'person.mia'}, items: [items[1]]}), 'chores');
  assert.ok(empty.includes('Nothing for Mia today.'));
  const page = renderTasks({...ctx({p: {person: 'person.mia'}}), ringFor: () => null});
  assert.ok(page.includes('Bins') && page.includes('Feed the cat'), 'Family page: everyone’s');
});

test('the Tiles chores tile follows the same rule', () => {
  const t = TILE_VIEWS.chores(ctx({p: {person: 'person.mia'}}), 'chores', 'l');
  assert.match(t.label, /^Mia’s chores: 1 of 2 left/);
  assert.ok(t.body.includes('Feed the cat') && !t.body.includes('Bins') && !t.body.includes('<em>'), 'her own rows carry no name tag');
  const all = TILE_VIEWS.chores(ctx(), 'chores', 'l');
  assert.ok(all.label.startsWith('Today’s chores') && all.body.includes('<em>Leo</em>'));
});

test('the hold menu’s Show everyone’s chores switch, only on a display set to a person', () => {
  const on = choresMineSwitch(ctx({p: {person: 'person.mia'}}));
  assert.ok(on.includes('data-k="choresMine" data-v="false"') && on.includes('aria-checked="false"') && on.includes('Only Mia’s and Anyone’s'));
  const all = choresMineSwitch(ctx({p: {person: 'person.mia', choresMine: false}}));
  assert.ok(all.includes('data-v="true"') && all.includes('aria-checked="true"'));
  assert.equal(choresMineSwitch(ctx()), '');
  const sheet = homeCardSheet({...ctx({p: {person: 'person.mia', homeLayout: {}}}), m: {...m, rooms: {}}, layout: {name: 'wide'}}, 'chores');
  assert.ok(sheet.includes('data-k="choresMine"'));
});

test('a phone’s Home draws the chores and to-do cards (unhiding either used to crash it)', () => {
  const src = fs.readFileSync(new URL('../src/ui/phone.js', import.meta.url), 'utf8');
  assert.match(src, /chores: \(\) => ctx\.homeFam\?\.\(ctx, 'chores'\)/);
  assert.match(src, /todo: \(\) => ctx\.homeFam\?\.\(ctx, 'todo'\)/);
});

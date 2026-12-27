// 3.9.2: items 136 to 145. Settings → About ends with PG Dash on GitHub (141); photo tiles keep the room line at the bottom without a name (139);
// playing something from Browse goes back one step, not out of every popup (137).
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {githubCard, REPO_URL} from '../src/ui/settings.js';
import {DEMO_CSS} from '../src/ui/demo-styles.js';
import {roomNameShown} from '../src/ui/rooms.js';

test('About links to the repository and to a new GitHub issue, each in a new tab', () => {
  const html = githubCard();
  assert.equal(REPO_URL, 'https://github.com/power-geek-tech/pg-dash-next');
  assert.match(html, /href="https:\/\/github\.com\/power-geek-tech\/pg-dash-next" target="_blank" rel="noopener"/);
  assert.match(html, /Found a bug\? Let us know[\s\S]*href="https:\/\/github\.com\/power-geek-tech\/pg-dash-next\/issues\/new" target="_blank" rel="noopener"/);
  assert.ok(html.indexOf('/issues/new') > html.indexOf('Open on GitHub'), 'the bug link comes under the repository');
});

test('139: a photo tile without its name keeps the room line at the bottom of the picture', () => {
  assert.equal(roomNameShown('photo', true, false), false, 'the name is left out, so the line follows the icon row');
  assert.match(DEMO_CSS, /\.rc\.photo>\.row\+\.rc-line\{margin-top:auto\}/);
  assert.match(DEMO_CSS, /\.rc b\{[^}]*margin-top:auto/, 'with a name, the name still pushes both down');
});

test('136: holding a light in Lights on, or a lock in Locks & garage, shows its entity ID with Show entity IDs on', async () => {
  const {lightsOnMenu, secureOnMenu} = await import('../src/ui/house.js');
  const m = {rooms: {den: {name: 'Den'}}, entities: {'light.den_lamp': {id: 'light.den_lamp', kind: 'light', name: 'Lamp', room: 'den'}, 'lock.side': {id: 'lock.side', kind: 'lock', name: 'Side door'}}};
  for (const [fn, id] of [[lightsOnMenu, 'light.den_lamp'], [secureOnMenu, 'lock.side']]) {
    assert.match(fn({m, p: {showIds: true}}, id), new RegExp(`class="menu-id" data-act="copy-id" data-v="${id.replace('.', '\\.')}"`), id);
    assert.doesNotMatch(fn({m, p: {showIds: false}}, id), /menu-id/, `${id} with the setting off`);
  }
});

test('137: Browse goes back to whatever it opened over; a hold menu is skipped', () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  const expr = src.match(/_openBrowse\(id\) \{[\s\S]*?const back = ([^;]+);/)[1];
  const backOf = new Function('sheet', `return (${expr.replaceAll('this._sheet', 'sheet')});`);
  const room = {type: 'room', id: 'bedroom'}, player = {type: 'player', id: 'media_player.tv', back: room};
  assert.equal(backOf(player), player, 'from a player: back to it, and from there to its room');
  assert.equal(backOf(room), room, 'from a room popup\'s player row: back to the room');
  assert.equal(backOf({type: 'item', id: 'media_player.tv', back: player}), player, 'from a hold menu over a player: back to the player');
  assert.equal(backOf({type: 'item', id: 'media_player.tv'}), null, 'from a hold menu on a page: just closes');
  assert.equal(backOf(null), null, 'from the Media page: just closes');
  // Playing, and the close button, both take that one step.
  assert.match(src, /case 'bplay': \{[\s\S]*?this\._sheet = s\.back \|\| null;/);
  assert.match(src, /case 'close-sheet':[\s\S]*?this\._sheet = this\._sheet\?\.back \|\| null; return this\._render\(\);/);
});

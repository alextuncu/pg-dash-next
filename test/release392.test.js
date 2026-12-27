// 3.9.2: items 136 to 144. Settings → About ends with PG Dash on GitHub (141); photo tiles keep the room line at the bottom without a name (139).
import test from 'node:test';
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

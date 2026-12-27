// 3.9.2: Settings → About ends with PG Dash on GitHub: the repository, and Found a bug? Let us know to a new issue (item 141).
import test from 'node:test';
import assert from 'node:assert/strict';
import {githubCard, REPO_URL} from '../src/ui/settings.js';

test('About links to the repository and to a new GitHub issue, each in a new tab', () => {
  const html = githubCard();
  assert.equal(REPO_URL, 'https://github.com/power-geek-tech/pg-dash-next');
  assert.match(html, /href="https:\/\/github\.com\/power-geek-tech\/pg-dash-next" target="_blank" rel="noopener"/);
  assert.match(html, /Found a bug\? Let us know[\s\S]*href="https:\/\/github\.com\/power-geek-tech\/pg-dash-next\/issues\/new" target="_blank" rel="noopener"/);
  assert.ok(html.indexOf('/issues/new') > html.indexOf('Open on GitHub'), 'the bug link comes under the repository');
});

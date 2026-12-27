import {test} from 'node:test';
import assert from 'node:assert/strict';
import {supportCard, githubCard, KOFI_URL, PATREON_URL} from '../src/ui/settings.js';

test('About ends with a Support card linking Ko-fi and Patreon in a new tab', () => {
  const h = supportCard();
  assert.equal(KOFI_URL, 'https://ko-fi.com/powergeektech');
  assert.equal(PATREON_URL, 'https://www.patreon.com/c/powergeektech');
  for (const url of [KOFI_URL, PATREON_URL]) assert.match(h, new RegExp(`href="${url}" target="_blank" rel="noopener"`));
  assert.match(githubCard(), /github-card/);
});

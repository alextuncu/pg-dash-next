// 4.0.1: the Shutters group on the Security page collapses (213, #62); the Manage displays note reads as one paragraph (215, #71).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultProfile, normalizeProfile, SEC_FOLDS} from '../src/core/profiles.js';
import {displaysSheet} from '../src/ui/displays.js';

test('213: a folded Shutters group stays folded', () => {
  const p = normalizeProfile({...defaultProfile(), secFold: ['shutters', 'locks', 'nope']});
  assert.deepEqual(p.secFold, ['shutters', 'locks']);
});

test('213: every group the Security page can fold is one the profile keeps', () => {
  const src = readFileSync(new URL('../src/ui/security.js', import.meta.url), 'utf8');
  const secs = [...src.matchAll(/foldTitle\(ctx, '([\w-]+)'/g)].map(m => m[1]);
  assert.ok(secs.length >= 5, 'found the folding groups');
  for (const s of [...secs, 'summary']) assert.ok(SEC_FOLDS.includes(s), `${s} can be folded`);
});

test('215: the Manage displays note is one wrapped paragraph', () => {
  const html = displaysSheet([]);
  assert.match(html, /<p class="note"><span>Want several devices to look the same\?[^<]*<b>Family<\/b>/);
});

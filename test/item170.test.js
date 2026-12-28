// Item 170, GitHub #54/#55: Compact and Mini open Home's Home Assistant cards in a popup from a visible button, and a tall Compact
// (a desktop window, not a wall tablet) draws them under the room card instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProfile} from '../src/core/profiles.js';
import {haAway, compactHa, COMPACT_HA_MIN_H} from '../src/ui/home.js';
import {haCardsSheet} from '../src/ui/hacards.js';
import {hidePatch, HOME_CARDS} from '../src/core/arrange.js';
import {CSS} from '../src/ui/styles.js';

const cards = [{id: 'a1', name: 'Lights', yaml: 'type: entities'}, {id: 'b2', name: 'Graph', yaml: 'type: history-graph'}];
const p = normalizeProfile({haCards: cards, homeV: 3});

test('a tall Compact draws the cards; a wall tablet’s Compact, Mini and other layouts don’t', () => {
  assert.equal(COMPACT_HA_MIN_H, 850);
  assert.equal(compactHa({p, layout: {name: 'compact', height: 950}}), true);
  assert.equal(compactHa({p, layout: {name: 'compact', height: 849}}), false);
  assert.equal(compactHa({p, layout: {name: 'compact', height: 600}}), false);
  assert.equal(compactHa({p, layout: {name: 'mini', height: 950}}), false);
  assert.equal(compactHa({p, layout: {name: 'wide', height: 1080}}), false);
  assert.equal(compactHa({p: normalizeProfile({homeV: 3}), layout: {name: 'compact', height: 950}}), false);
  assert.equal(compactHa({p: normalizeProfile({...p, ...hidePatch(p, HOME_CARDS, 'card.hacards', true)}), layout: {name: 'compact', height: 950}}), false);
});

test('the button: only where the cards aren’t drawn, short text, the whole sentence for screen readers', () => {
  assert.equal(haAway({p, layout: {name: 'compact', height: 950}}), '');
  const html = haAway({p, layout: {name: 'compact', height: 600}});
  assert.match(html, /data-act="ha-away"/);
  assert.match(html, /<span>2 Home Assistant cards<\/span><b>Show<\/b>/);
  assert.match(html, /aria-label="2 Home Assistant cards not shown in Compact\. Show them"/);
  assert.match(haAway({p, layout: {name: 'mini', height: 533}}), /not shown in Mini/);
  assert.match(CSS, /\.ha-away\{[^}]*color:var\(--accent\)/);
});

test('the popup holds every Home card, each in its own host, and points at Layout & Pages', () => {
  const html = haCardsSheet({p, layout: {name: 'mini'}});
  assert.match(html, /<h2>Home Assistant cards<\/h2><span>2 on Home · not shown in Mini<\/span>/);
  assert.equal((html.match(/class="ha-host"/g) || []).length, 2);
  assert.match(html, /<b>Lights<\/b>/);
  assert.match(html, /data-act="set-open" data-v="navigation"/);
  assert.match(haCardsSheet({p: normalizeProfile({homeV: 3}), layout: {name: 'compact'}}), /No Home Assistant cards on Home/);
});

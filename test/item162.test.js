// Item 162, GitHub #55: Home Assistant cards on Compact and Mini, which have no room for them, are said rather than lost; and an
// update never hides a card a display showed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProfile} from '../src/core/profiles.js';
import {haAway} from '../src/ui/home.js';
import {hidePatch, HOME_CARDS, hiddenIn} from '../src/core/arrange.js';

const cards = [{id: 'a1', name: 'Lights', yaml: 'type: entities'}, {id: 'b2', name: 'Graph', yaml: 'type: history-graph'}];

test('Compact and Mini say how many Home Assistant cards they leave out, and open Layout & Pages', () => {
  const p = normalizeProfile({haCards: cards, homeV: 3});
  const html = haAway({p, layout: {name: 'compact'}});
  assert.match(html, /2 Home Assistant cards not shown in Compact/);
  assert.match(html, /data-act="set-open" data-v="navigation"/);
  assert.match(haAway({p: normalizeProfile({haCards: cards.slice(0, 1), homeV: 3}), layout: {name: 'mini'}}), /1 Home Assistant card not shown in Mini/);
});

test('layouts that draw the cards, displays without any, and cards hidden on purpose say nothing', () => {
  const p = normalizeProfile({haCards: cards, homeV: 3});
  for (const name of ['wide', 'portrait', 'phone']) assert.equal(haAway({p, layout: {name}}), '', name);
  assert.equal(haAway({p: normalizeProfile({homeV: 3}), layout: {name: 'compact'}}), '');
  assert.equal(haAway({p: normalizeProfile({...p, ...hidePatch(p, HOME_CARDS, 'card.hacards', true)}), layout: {name: 'compact'}}), '');
});

test('a display saved by 3.7.5 keeps its Home Assistant cards and Calendar shown after updating', () => {
  const saved = {homeV: 3, haCards: cards, hidden: {'home-cards': ['card.camera']}, homeLayout: {wide: [['clock', 'glance', 'agenda', 'people'], ['room', 'media', 'hacards'], ['status', 'sc']]}};
  const p = normalizeProfile(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(hiddenIn(p, HOME_CARDS), ['card.camera']);
  assert.equal(normalizeProfile(p).hidden['home-cards'].length, 1);   // and again on the next load
});

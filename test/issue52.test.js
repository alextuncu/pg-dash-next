// GitHub #52: Home's Home Assistant cards in order, by Move up/down and by dragging.
import test from 'node:test';
import assert from 'node:assert/strict';
import {haMenuSheet, haCardsHome} from '../src/ui/hacards.js';
import {arrangeBar} from '../src/ui/arrange.js';

const p = {haCards: [{id: 'ca', name: 'A', yaml: 'type: x'}, {id: 'cp', name: 'P', yaml: 'type: x', page: 'p1'}, {id: 'cb', name: 'B', yaml: 'type: x'}], haPages: [{id: 'p1', name: 'Pg'}], hidden: {}};
const ctx = (arrange = null) => ({p, m: {rooms: {}, floors: [], entities: {}}, arrange});

test('a Home card offers Move up, Move down and the drag mode by its place among Home’s cards', () => {
  const first = haMenuSheet(ctx(), {id: 'ha~ca'}), last = haMenuSheet(ctx(), {id: 'ha~cb'});
  assert.ok(!first.includes('data-v="-1"') && first.includes('data-v="1"'));
  assert.ok(last.includes('data-v="-1"') && !last.includes('data-v="1"'));   // the page's card between them doesn't count
  assert.ok(first.includes('data-act="move" data-sec="home-ha"'));
});

test('arranging: Home’s cards wiggle with a grip and no hide badge; the bar offers no hiding', () => {
  const h = haCardsHome(ctx('home-ha'));
  assert.ok(h.includes('data-section="home-ha"') && h.includes('data-move="ha~ca"') && h.includes('class="grip"'));
  assert.ok(!h.includes('data-act="hide-item"') && !h.includes('ha-more'));
  const bar = arrangeBar(ctx('home-ha'));
  assert.ok(bar.includes('Home Assistant cards') && !bar.includes('tap −'));
  assert.ok(haCardsHome(ctx()).includes('data-hold="ha~ca"'));
});

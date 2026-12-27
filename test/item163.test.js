// Item 163, GitHub #54: with a mouse, the wheel over a card scrolls Home (or Home Assistant's page behind it). Chrome lets no
// wheel past a box with overflow:auto and overscroll-behavior:contain, even one with nothing to scroll; the columns and cards
// were such boxes. Measured in Chrome in the demo: 0 px before, 300 px after, over the clock card.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CSS} from '../src/ui/styles.js';

test('a mouse hands the wheel on from every box on a page', () => {
  assert.ok(CSS.includes('@media (hover:hover) and (pointer:fine){.pg #view,.pg #view *{overscroll-behavior:auto!important}}'));
});

test('popups and touch screens keep their scrolling to themselves', () => {
  const rule = CSS.slice(CSS.indexOf('@media (hover:hover) and (pointer:fine){.pg #view'));
  assert.doesNotMatch(rule.slice(0, rule.indexOf('}}') + 2), /sheet/);
  assert.match(CSS, /\.browse-sheet \.bbody\{[^}]*overscroll-behavior:contain/);
  assert.match(CSS, /\.pg\[data-layout=wide\] \.home:not\(\.own\) \.col\{[^}]*overscroll-behavior:contain/);
});

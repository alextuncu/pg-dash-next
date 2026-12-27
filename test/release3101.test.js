// 3.10.1: the player popup never scrolls; its artwork takes the height that's left (fitPlayerSheet).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fitPlayerSheet, FIT_ART_MIN, FIT_ART_MAX} from '../src/ui/media.js';
import {CSS as STYLES} from '../src/ui/styles.js';

globalThis.getComputedStyle ||= () => ({paddingLeft: '18px', paddingRight: '18px'});
/** A popup whose content is `rest` px plus the artwork, shown in `room` px, `width` px wide. */
function fakeSheet({rest, room, width = 600, layout = 'compact'}) {
  const props = {}, classes = new Set();
  const art = {}, sp = {clientWidth: width, querySelector: () => art};
  return {
    props, classes,
    querySelector: sel => (sel === '.sheet-player' ? sp : null),
    closest: () => ({dataset: {layout}}),
    classList: {add: c => classes.add(c), remove: c => classes.delete(c)},
    style: {setProperty: (k, v) => { props[k] = v; }, removeProperty: k => { delete props[k]; }},
    get clientHeight() { return Math.min(room, this.scrollHeight); },
    get scrollHeight() { return rest + parseFloat(props['--sp-art'] || 220); },
  };
}

test('the artwork shrinks by exactly what would scroll, and grows on a tall screen', () => {
  const short = fakeSheet({rest: 480, room: 611});
  fitPlayerSheet(short);
  assert.equal(short.props['--sp-art'], `${611 - 480}px`);
  assert.equal(short.scrollHeight - short.clientHeight, 0, 'nothing to scroll');
  assert.ok(short.classes.has('sp-fit'));
  const tall = fakeSheet({rest: 480, room: 1200});
  fitPlayerSheet(tall);
  assert.equal(tall.props['--sp-art'], `${FIT_ART_MAX}px`);
  const narrow = fakeSheet({rest: 480, room: 1200, width: 300});
  fitPlayerSheet(narrow);
  assert.equal(narrow.props['--sp-art'], `${300 - 36}px`, 'never wider than the popup');
});

test('never below the smallest artwork, and Mini keeps its artwork beside the title', () => {
  const tiny = fakeSheet({rest: 600, room: 500});
  fitPlayerSheet(tiny);
  assert.equal(tiny.props['--sp-art'], `${FIT_ART_MIN}px`);
  const mini = fakeSheet({rest: 300, room: 500, layout: 'mini'});
  fitPlayerSheet(mini);
  assert.equal(mini.props['--sp-art'], undefined);
  assert.ok(!mini.classes.has('sp-fit'));
  assert.doesNotThrow(() => fitPlayerSheet(null));
});

test('the fitted size is what the popup draws', () => {
  assert.match(STYLES, /\.sheet\.s-player\.sp-fit \.bigplayer \.art\{width:var\(--sp-art\);height:var\(--sp-art\)/);
});

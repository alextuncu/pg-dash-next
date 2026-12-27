// GitHub #15 (3.12.0): in Safari a long row of calendar chips widened the whole Calendar page, so Saturday and Day/Week/Month went off
// the right. The row has no width of its own now (contain), and past four calendars one Calendars button opens a list of switches.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderCalendar, calPickSheet, CAL_CHIPS_MAX} from '../src/ui/calendar.js';

const D = (d, h = 0) => new Date(2026, 4, d, h);
const cals = Array.from({length: 9}, (_, i) => ({id: `calendar.c${i}`, name: `someone@example.com Calendar ${i}`}));
const ctx = (p = {}, n = 9) => ({m: {calendars: cals.slice(0, n)}, p, now: D(12, 9), use24: false, events: [], layout: {name: 'wide', width: 1459, height: 777}, cal: {month: D(1), at: D(12), view: 'month', events: [], loading: false}});

test('four or fewer stay chips; more become one button that says how many are on', () => {
  assert.equal(CAL_CHIPS_MAX, 4);
  assert.doesNotMatch(renderCalendar(ctx({}, 4)), /cal-pick/);
  assert.match(renderCalendar(ctx()), /data-act="cal-pick"[^>]*>.*Calendars<span>All<\/span>/s);
  assert.match(renderCalendar(ctx({calPageOff: ['calendar.c1', 'calendar.c2']})), /Calendars<span>7 of 9<\/span>/);
});

test('the list has a switch for each calendar, on this page only, and Show all when some are off', () => {
  const all = calPickSheet(ctx());
  assert.equal((all.match(/data-act="cal-page-cal"/g) || []).length, 9);
  assert.doesNotMatch(all, /cal-page-all/);
  const some = calPickSheet(ctx({calPageOff: ['calendar.c3']}));
  assert.match(some, /data-v="calendar\.c3" role="switch" aria-checked="false"/);
  assert.match(some, /8 of 9 on this page/);
  assert.match(some, /data-act="cal-page-all"/);
});

test('under Interface lock there is no button, just the legend', () => {
  assert.doesNotMatch(renderCalendar(ctx({locked: true})), /cal-pick|data-act="cal-page-cal"/);
});

test('the chip row gives the page no width of its own, and the actions are wired', () => {
  const css = readFileSync(new URL('../src/ui/demo-styles.js', import.meta.url), 'utf8'), src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(css, /\.cal-month \.cal-leg\{[^}]*contain:inline-size/);
  assert.match(css, /\.cal-page\{min-width:0;max-width:100%\}/);
  assert.match(src, /case 'cal-pick':/); assert.match(src, /case 'cal-page-all': return this\._save\(\{calPageOff: \[\]\}\)/);
  assert.match(src, /s\.type === 'cal-pick'\) html = calPickSheet\(ctx\)/);
});

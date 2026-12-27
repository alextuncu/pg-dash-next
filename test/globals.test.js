// The build joins every module of src/ into one function (scripts/build.mjs), so a top-level name in any
// module hides the browser's own for the whole card. `const URL = /…/` in tilephotos.js (3.9.0) broke
// Save file, theme files and every `new URL()` (GitHub #48). No module may declare a browser global.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src');
const BROWSER = ['window', 'document', 'location', 'history', 'navigator', 'screen', 'localStorage', 'sessionStorage',
  'Image', 'Audio', 'Option', 'Node', 'Element', 'HTMLElement', 'Event', 'CustomEvent', 'File', 'FileReader', 'Blob',
  'Notification', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'matchMedia', 'devicePixelRatio',
  'innerWidth', 'innerHeight', 'open', 'close', 'print', 'alert', 'confirm', 'prompt', 'top', 'parent', 'self', 'frames',
  'origin', 'name', 'status', 'length', 'crypto', 'performance', 'fetch', 'Request', 'Response', 'Headers', 'WebSocket',
  'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'DOMParser', 'Worker', 'caches', 'indexedDB'];
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis), ...BROWSER]);
const DECL = /^(?:export\s+)?(?:const|let|var|function\*?|async\s+function|class)\s+(.+)/;

function files(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(d => d.isDirectory() ? files(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);
}

/** Top-level names a line declares: `const A = 1, B = 2` gives A and B (commas inside brackets ignored). */
function names(rest) {
  if (/^[A-Za-z_$][\w$]*\s*\(/.test(rest) || /^[A-Za-z_$][\w$]*\s*(?:\{|extends)/.test(rest)) return [rest.match(/^[\w$]+/)[0]];
  const out = [];
  let depth = 0, start = true;
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i];
    if (start && /[A-Za-z_$]/.test(c)) { out.push(rest.slice(i).match(/^[\w$]+/)[0]); start = false; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) start = true;
    else if (c === "'" || c === '"' || c === '`') { const q = c; i++; while (i < rest.length && rest[i] !== q) i += rest[i] === '\\' ? 2 : 1; }
  }
  return out;
}

test('no module of src/ declares a name the browser already has', () => {
  const bad = [];
  for (const f of files(SRC)) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const m = line.match(DECL);
      if (m) for (const n of names(m[1])) if (GLOBALS.has(n)) bad.push(`${path.relative(SRC, f)}:${i + 1} ${n}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('the guard catches the 3.9.0 mistake', () => {
  assert.deepEqual(names('URL = /^\\/api\\//;'), ['URL']);
  assert.deepEqual(names("A = f(1, 2), Image = 'x, y';"), ['A', 'Image']);
  assert.ok(GLOBALS.has('URL') && GLOBALS.has('Image'));
});

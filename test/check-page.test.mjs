// Runs the script inside public/check.html against a tiny stand-in page and
// checks what it sends. Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/check.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*(\(function\(\)\{[\s\S]*?\}\)\(\);)\s*<\/script>/)[1];

export function openPage({ search = '', hash = '' } = {}) {
  const els = {}, sent = [], timers = [];
  const el = (id) => (els[id] ||= { id, hidden: false, textContent: '', innerHTML: '', dataset: {}, setAttribute() {}, classList: { toggle() {} } });
  const ctx = {
    document: { getElementById: el, querySelectorAll: () => [], title: '' },
    window: { scrollTo() {}, matchMedia: () => ({ matches: false }) },
    location: { search, hash }, navigator: {}, URLSearchParams, console,
    setTimeout: (f) => timers.push(f),
    fetch: (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return Promise.resolve(); },
  };
  vm.runInNewContext(script, ctx);
  const tap = (k) => el('opts').onclick({ target: { closest: () => ({ dataset: { k: String(k) } }) } });
  const flush = () => { while (timers.length) timers.shift()(); };
  return { el, sent, tap, flush, answer: (...ks) => ks.forEach((k) => { tap(k); flush(); }) };
}

test('finishing the check sends the answers exactly once', () => {
  const p = openPage({ search: '?src=share' });
  p.el('go').onclick(); p.answer(3, 2, 3);
  assert.deepEqual(p.sent, [{ url: '/api/check', body: { minutes_per_consult: 10, own_time_hours: 2, consults_per_day: 16, src: 'share' } }]);
});

test('a double tap on the last answer still sends once', () => {
  const p = openPage();
  p.el('go').onclick(); p.answer(3, 2); p.tap(3); p.tap(3); p.flush();
  assert.equal(p.sent.length, 1);
});

test('Start again sends the second run too', () => {
  const p = openPage();
  p.el('go').onclick(); p.answer(3, 2, 3);
  p.el('redo').onclick(); p.el('go').onclick(); p.answer(0, 0, 0);
  assert.equal(p.sent.length, 2);
  assert.equal(p.sent[1].body.minutes_per_consult, 3);
});

test('an "after" link shows both results and sends the pair', () => {
  const p = openPage({ hash: '#after=10-3.5-16' });
  p.el('go').onclick(); p.answer(1, 1, 3);
  assert.equal(p.el('sa').hidden, false);
  assert.equal(p.el('sr').hidden, true);
  assert.equal(p.el('bab').textContent, '10 → 5');
  assert.equal(p.el('b2').textContent, '3–4 h');
  assert.equal(p.el('n2').textContent, 'About 1 h');
  assert.equal(p.el('bah').textContent, 'Less paperwork, by your own estimate.');
  assert.deepEqual(p.sent[0].body.before, { minutes_per_consult: 10, own_time_hours: 3.5, consults_per_day: 16 });
});

test('no change, worse and mixed results are said plainly', () => {
  const head = (hash, ...ks) => { const p = openPage({ hash }); p.el('go').onclick(); p.answer(...ks); return p.el('bah').textContent; };
  assert.equal(head('#after=5-1-16', 1, 1, 3), 'No change yet.');
  assert.equal(head('#after=5-1-16', 3, 1, 3), "That's not what we want for you.");
  assert.equal(head('#after=5-1-16', 0, 3, 3), 'Better in one place, not the other.');
});

test('an "after" link with made-up numbers is ignored', () => {
  for (const hash of ['#after=11-2-16', '#after=10-2', '#after=<b>-1-2', '#x']) {
    const p = openPage({ hash });
    p.el('go').onclick(); p.answer(3, 2, 3);
    assert.equal(p.sent[0].body.before, undefined, hash);
    assert.equal(p.el('sr').hidden, false);
  }
});

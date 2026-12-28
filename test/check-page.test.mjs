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

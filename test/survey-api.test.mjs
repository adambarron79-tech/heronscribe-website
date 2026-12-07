// Tests for POST /api/survey in src/worker.js. Run: node --test
// Uses only Node's built-in test runner. All keys and URLs are fictional.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const LIVE = 'https://heronscribe.app';
const GOOD = {
  survey: 'cl-prescribing-v2', submittedAt: '2026-12-07T05:00:00Z', consent: true,
  respondent: { name: 'Dr Test' },
  answers: { rankings: { 'mf.nvis': ['L40', 'L50'] }, firstChoice: { newPres: 'L40' }, habits: {}, avoid: ['L55'], avoidWhy: 'Rotates', tip: null },
  skipped: ['tor.stab'], lensCatalogueVersion: 'AU-2026-12b',
};
let calls, status, realFetch;
const env = (x = {}) => ({ SUPABASE_URL: 'https://fictional.supabase.co', SUPABASE_KEY: 'sb_publishable_fictional', ASSETS: { fetch: async () => new Response('asset') }, ...x });
const req = (body, { origin = LIVE, type = 'application/json', method = 'POST' } = {}) => {
  const h = {}; if (origin) h.Origin = origin; if (type) h['Content-Type'] = type;
  return new Request('https://heronscribe.app/api/survey', { method, headers: h, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
};
beforeEach(() => { calls = []; status = 204; realFetch = globalThis.fetch; globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response(null, { status }); }; });
afterEach(() => { globalThis.fetch = realFetch; });

test('valid response: 204, one RPC call with cleaned answers only', async () => {
  const res = await worker.fetch(req(GOOD), env());
  assert.equal(res.status, 204);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://fictional.supabase.co/rest/v1/rpc/save_cl_survey');
  const body = JSON.parse(calls[0].init.body);
  assert.deepEqual(body, {
    p_answers: { rankings: { 'mf.nvis': ['L40', 'L50'] }, firstChoice: { newPres: 'L40' }, avoid: ['L55'], avoidWhy: 'Rotates', tip: null, skipped: ['tor.stab'] },
    p_name: 'Dr Test', p_catalogue: 'AU-2026-12b',
  });
});
test('no consent: 400 and nothing saved', async () => {
  const res = await worker.fetch(req({ ...GOOD, consent: false }), env());
  assert.equal(res.status, 400); assert.equal(calls.length, 0);
});
test('unknown lens id: 400', async () => {
  const res = await worker.fetch(req({ ...GOOD, answers: { ...GOOD.answers, firstChoice: { newPres: '<script>' } } }), env());
  assert.equal(res.status, 400); assert.equal(calls.length, 0);
});
test('wrong origin: 403', async () => {
  const res = await worker.fetch(req(GOOD, { origin: 'https://evil.example' }), env());
  assert.equal(res.status, 403); assert.equal(calls.length, 0);
});
test('too large: 413', async () => {
  const res = await worker.fetch(req({ ...GOOD, answers: { ...GOOD.answers, tip: 'x'.repeat(20000) } }), env());
  assert.equal(res.status, 413); assert.equal(calls.length, 0);
});
test('tip over 1000 characters: 400', async () => {
  const res = await worker.fetch(req({ ...GOOD, answers: { ...GOOD.answers, tip: 'x'.repeat(1001) } }), env());
  assert.equal(res.status, 400);
});
test('database down: 502', async () => {
  status = 500;
  const res = await worker.fetch(req(GOOD), env());
  assert.equal(res.status, 502);
});
test('GET: 405', async () => {
  const res = await worker.fetch(req(null, { method: 'GET' }), env());
  assert.equal(res.status, 405);
});

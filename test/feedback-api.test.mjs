// Tests for POST /api/feedback and before-and-after pairs. Run: node --test
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';

const LIVE = 'https://heronscribe.app';
const GOOD = { use: 'most', helps: ['notes', 'letters'], slows: ['speed'], fix: ' Faster letters ', software: 'sunix', miss: 'very', recommend: 9 };
const AFTER = { minutes_per_consult: 5, own_time_hours: 1, consults_per_day: 16 };
const BEFORE = { minutes_per_consult: 10, own_time_hours: 3.5, consults_per_day: 16 };
let calls, status, realFetch;
const env = (x = {}) => ({ SUPABASE_URL: 'https://fictional.supabase.co', SUPABASE_KEY: 'sb_publishable_fictional', ASSETS: { fetch: async () => new Response('asset') }, ...x });
const req = (body, { path = '/api/feedback', origin = LIVE, type = 'application/json', method = 'POST', headers = {} } = {}) => {
  const h = { ...headers }; if (origin) h.Origin = origin; if (type) h['Content-Type'] = type;
  return new Request(LIVE + path, { method, headers: h, body: method === 'POST' ? JSON.stringify(body) : undefined });
};
const send = async (body, o, e) => (await worker.fetch(req(body, o), env(e))).status;
beforeEach(() => { calls = []; status = 204; realFetch = globalThis.fetch; globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init, body: JSON.parse(init.body) }); return new Response(null, { status }); }; });
afterEach(() => { globalThis.fetch = realFetch; });

test('feedback: saves known answers only, trimmed, with nothing about the visitor', async () => {
  const s = await send({ ...GOOD, name: 'Someone', email: 'a@example.com' }, { headers: { 'CF-Connecting-IP': '203.0.113.9', Cookie: 'a=b' } });
  assert.equal(s, 204);
  assert.equal(calls[0].url, 'https://fictional.supabase.co/rest/v1/rpc/save_user_feedback');
  assert.deepEqual(calls[0].body, { p_answers: { ...GOOD, fix: 'Faster letters' } });
  assert.ok(!JSON.stringify(calls[0]).includes('203.0.113.9'));
});
test('feedback: any one answer is enough, none is not', async () => {
  assert.equal(await send({ recommend: 0 }), 204);
  assert.equal(await send({}), 400);
  assert.equal(await send({ fix: '   ', helps: [] }), 400);
  assert.equal(calls.length, 1);
});
test('feedback: bad values are refused', async () => {
  for (const bad of [{ use: 'daily' }, { helps: ['notes', 'letters', 'tabs', 'templates'] }, { helps: 'notes' }, { slows: ['x'] },
    { recommend: 11 }, { recommend: '9' }, { recommend: 7.5 }, { fix: 'x'.repeat(501) }, { fix: 5 }, null, [1]]) assert.equal(await send(bad), 400, JSON.stringify(bad));
  assert.equal(calls.length, 0);
});
test('feedback: origin, method, type, size, limit and database errors', async () => {
  assert.equal(await send(GOOD, { origin: 'https://evil.example' }), 403);
  assert.equal(await send(null, { method: 'GET' }), 405);
  assert.equal(await send(GOOD, { type: 'text/plain' }), 415);
  assert.equal(await send({ fix: 'x'.repeat(5000) }), 413);
  assert.equal(await send(GOOD, {}, { CHECK_LIMITER: { limit: async () => ({ success: false }) } }), 429);
  assert.equal(calls.length, 0);
  status = 500; assert.equal(await send(GOOD), 502);
});
test('check: a "before" saves one pair and no single row', async () => {
  assert.equal(await send({ ...AFTER, src: null, before: BEFORE }, { path: '/api/check' }), 204);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://fictional.supabase.co/rest/v1/rpc/save_paperwork_pair');
  assert.deepEqual(calls[0].body, { p_before_minutes: 10, p_before_own: 3.5, p_before_consults: 16, p_after_minutes: 5, p_after_own: 1, p_after_consults: 16 });
});
test('check: a bad "before" is refused', async () => {
  for (const before of [null, {}, { ...BEFORE, own_time_hours: 4 }]) assert.equal(await send({ ...AFTER, before }, { path: '/api/check' }), 400);
  assert.equal(calls.length, 0);
});
test('feedback.html: every option on the page is accepted; no storage or outside scripts', async () => {
  const html = readFileSync(new URL('../public/feedback.html', import.meta.url), 'utf8');
  const inputs = [...html.matchAll(/<input type="(radio|checkbox)" name="([a-z]+)" value="([^"]+)"/g)];
  assert.equal(inputs.length, 38);
  for (const [, type, name, value] of inputs) {
    const v = name === 'recommend' ? Number(value) : value;
    assert.equal(await send({ [name]: type === 'checkbox' ? [v] : v }), 204, name + '=' + value);
  }
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/document\.cookie|localStorage|sessionStorage/.test(html));
});

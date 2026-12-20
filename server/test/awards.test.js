process.env.VERCEL = '1';
process.env.PGLITE_DIR = 'memory://';
process.env.DEMO_MODE = 'true';
delete process.env.DATABASE_URL;

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const { default: app, ready } = await import('../src/index.js');
let server, base, a, b;

async function call(method, path, { token, body } = {}) {
  const r = await fetch(base + path, { method, headers: { ...(token ? { 'x-token': token } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: r.status, json, text };
}
const pattern = { day: 5, mode: 'weekly', start: new Date().toISOString().slice(0, 10), time: '18:00' };
const mkClub = async (number, email) => (await call('POST', '/api/clubs', { body: { name: 'Web Vpe', email, password: 'secret-pass-1', club: { name: `Club ${number}`, number, firstNumber: 1, pattern } } })).json.token;

before(async () => {
  await ready;
  server = http.createServer(app);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
  a = await mkClub('82001', 'aw-a@ok.test');
  b = await mkClub('82002', 'aw-b@ok.test');
});
after(() => server.close());

test('dated awards count for members on the roster, across paths, and nobody else is added', async () => {
  await call('POST', '/api/vpe/people/import', { token: a, body: { members: [{ name: 'Ann Lee' }] } });
  const today = new Date().toISOString().slice(0, 10);
  const r = await call('POST', '/api/vpe/awards', { token: a, body: { awards: [
    { name: 'ann lee', path: 'Presentation Mastery', level: 1, date: today },
    { name: 'Ann Lee', path: 'Innovative Planning', level: 5, date: today },
    { name: 'Not Paid', path: 'Persuasive Influence', level: 1, date: today },
  ] } });
  assert.deepEqual(r.json.added, ['ann lee level 1', 'Ann Lee level 5']);
  assert.deepEqual(r.json.skipped, ['Not Paid level 1: not on the roster']);
  const goals = (await call('GET', '/api/vpe/dashboard', { token: a })).json.goals;
  assert.equal(goals[0].have, 1);
  assert.equal(goals[4].have, 1);
});

test('awards that come with the roster rows are dated on import', async () => {
  const today = new Date().toISOString().slice(0, 10);
  await call('POST', '/api/vpe/people/import', { token: b, body: { members: [{ name: 'Cy Moyo', path_name: 'Presentation Mastery', levels_done: 1, levels_this_year: 0, awards: [{ path: 'Presentation Mastery', level: 1, date: today }] }] } });
  assert.equal((await call('GET', '/api/vpe/dashboard', { token: b })).json.goals[0].have, 1);
});

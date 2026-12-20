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
  a = await mkClub('81001', 'web-a@ok.test');
  b = await mkClub('81002', 'web-b@ok.test');
});
after(() => server.close());

test('the shared link shows one club\'s agendas, with added rows and without phone numbers', async () => {
  await call('PUT', '/api/vpe/club', { token: a, body: { pattern, agenda_profile: { officers: [{ role: 'President', name: 'Pat Lee', phone: '+263700111222' }] } } });
  const { code } = (await call('GET', '/api/vpe/agenda-link', { token: a })).json;
  assert.equal((await call('GET', '/api/vpe/agenda-link', { token: a })).json.code, code);
  const [mine] = (await call('GET', '/api/vpe/meetings', { token: a })).json;
  const [theirs] = (await call('GET', '/api/vpe/meetings', { token: b })).json;
  const ag = (await call('GET', `/api/vpe/meetings/${mine.id}/agenda`, { token: a })).json.agenda;
  ag.blocks.splice(1, 0, { id: 'custom-x', type: 'item', title: 'Club Song', min: 4, owner: 'SAA' });
  assert.equal((await call('PUT', `/api/vpe/meetings/${mine.id}/agenda`, { token: a, body: ag })).status, 200);
  const shown = await call('GET', `/api/public/agenda/${code}?meeting=${mine.id}`);
  assert.equal(shown.status, 200, shown.text);
  assert.ok(shown.json.agenda.before.some((r) => r.title === 'Club Song'));
  assert.equal(shown.json.agenda.officers[0].name, 'Pat Lee');
  assert.ok(!shown.text.includes('700111222'));
  assert.equal((await call('GET', `/api/public/agenda/${code}?meeting=${theirs.id}`)).status, 404);
  assert.equal((await call('GET', '/api/public/agenda/nosuchcode')).status, 404);
});

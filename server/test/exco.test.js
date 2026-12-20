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
  a = await mkClub('83001', 'ex-a@ok.test');
  b = await mkClub('83002', 'ex-b@ok.test');
});
after(() => server.close());

test('a credential under level 5 sets the path and next level', async () => {
  await call('POST', '/api/vpe/people/import', { token: a, body: { members: [{ name: 'Ann Lee', credential: 'IP2', email: 'ann@ok.test' }, { name: 'Bo Dube', credential: 'MS5' }] } });
  const people = (await call('GET', '/api/vpe/people', { token: a })).json;
  const by = Object.fromEntries(people.map((p) => [p.name, p]));
  assert.deepEqual([by['Ann Lee'].path_name, by['Ann Lee'].path_level, by['Bo Dube'].path_name], ['Innovative Planning', 3, null]);
});

test('the exco switch gives and takes back access, and only the VPE controls it', async () => {
  const profile = { region: '', officers: [{ role: 'VPE', name: 'Ann B. Lee, IP2' }] };
  await call('PUT', '/api/vpe/club', { token: a, body: { pattern, agenda_profile: profile } });
  const ann = async () => (await call('GET', '/api/vpe/people', { token: a })).json.find((p) => p.name === 'Ann Lee');
  assert.deepEqual([(await ann()).exco_role, (await ann()).is_vpe], ['VPE', false]);
  await call('PUT', '/api/vpe/club/exco-access', { token: a, body: { on: true } });
  assert.equal((await ann()).is_vpe, true);
  const session = (await call('GET', '/api/dev/accounts')).json.people.find((p) => p.name === 'Ann Lee').token;
  assert.equal((await call('PUT', '/api/vpe/club/exco-access', { token: session, body: { on: false } })).status, 403);
  assert.equal((await call('PUT', '/api/vpe/club', { token: session, body: { pattern, agenda_profile: { officers: [{ role: 'VPE', name: 'Bo Dube' }] } } })).status, 403);
  await call('PUT', '/api/vpe/club/exco-access', { token: a, body: { on: false } });
  assert.equal((await ann()).is_vpe, false);
});

test('saving the list from the agenda section gives access while the switch is already on', async () => {
  await call('PUT', '/api/vpe/club/exco-access', { token: a, body: { on: true } });
  await call('PUT', '/api/vpe/club', { token: a, body: { pattern, agenda_profile: { officers: [] } } });
  await call('POST', '/api/vpe/club/agenda-template', { token: a, body: { profile: { region: '', officers: [{ role: 'VPE', name: 'Ann Lee, IP2' }] }, blocks: [], start: '' } });
  const ann = (await call('GET', '/api/vpe/people', { token: a })).json.find((p) => p.name === 'Ann Lee');
  assert.deepEqual([ann.exco_role, ann.is_vpe], ['VPE', true]);
});

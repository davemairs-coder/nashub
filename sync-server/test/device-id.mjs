// Security review 2026-11-26: the X-Device-Id header was stored exactly as sent and later
// printed on the admin's Members screen, so a crafted id could run code there.
// Run: node test/device-id.mjs   (no dependencies)
import worker from '../worker.js';
const KV = new Map();
const env = { SYNC_KV: {
  get: async k => (KV.has(k) ? KV.get(k) : null), put: async (k, v) => { KV.set(k, v); },
  delete: async k => { KV.delete(k); }, list: async ({ prefix }) => ({ keys: [...KV.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) } };
let fail = 0; const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) fail++; };
async function hash(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const ADMIN = 'admin-token-for-test';
const evil = "x');window.__pwned=1;//";
KV.set('group:REA-L42', JSON.stringify({ roster: ['dev-goodold', evil], created: 1, adminTokenHash: await hash(ADMIN), version: 1 }));
KV.set('member:REA-L42:dev-goodold', JSON.stringify({ deviceName: 'iPhone', role: 'viewer', lastVersion: 1 }));
KV.set('member:REA-L42:' + evil, JSON.stringify({ deviceName: 'Mac', role: 'viewer', lastVersion: 1 }));
const join = id => worker.fetch(new Request('https://x.example/sync/REA-L42', { headers: { 'CF-Connecting-IP': '3.3.3.3', 'X-Device-Id': id, 'X-Device-Name': 'Phone' } }), env, {});
check('a crafted device id is refused (400)', (await join("y');alert(1);//")).status === 400);
check('the crafted id was not added to the roster', !JSON.parse(KV.get('group:REA-L42')).roster.includes("y');alert(1);//"));
check('a 65-character id is refused', (await join('a'.repeat(65))).status === 400);
check('a normal app id still joins', (await join('dev-3k9x0q2m1z8w7v5u')).status === 200);
const r = await worker.fetch(new Request('https://x.example/sync/REA-L42/members', { headers: { Authorization: 'Bearer ' + ADMIN } }), env, {});
const body = await r.json();
const ids = (body.members || []).map(m => m.deviceId);
check('members list answers 200', r.status === 200);
check('an old crafted id already on the roster is not listed', !ids.includes(evil));
check('real members are still listed', ids.includes('dev-goodold') && ids.includes('dev-3k9x0q2m1z8w7v5u'));
check('the crafted id is dropped from the roster', !JSON.parse(KV.get('group:REA-L42')).roster.includes(evil));
process.exit(fail ? 1 : 0);

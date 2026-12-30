import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker.js';
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const DB = { prepare(sql) { return { bind(...v) { return {
  async first() { return db.prepare(sql).get(...v) ?? null; },
  async run() { return db.prepare(sql).run(...v); },
}; }, async all() { return { results: db.prepare(sql).all() }; } }; } };
const env = { DB, ADMIN_PASSWORD: 'test-only-password', ASSETS: { fetch: () => new Response('asset') } };
const post = data => worker.fetch(new Request('https://example.test/api/asistencia', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }), env);
const admin = (password, ip = '192.0.2.1') => worker.fetch(new Request('https://example.test/api/admin/respuestas', { headers: { 'CF-Connecting-IP': ip, Authorization: 'Basic ' + btoa('admin:' + password) } }), env);
const sample = { id: '4db9cd05-f4c5-416a-973f-9b7728a412e5', nombre: 'Invitado de prueba', asistencia: 'si', personas: 2, acompanantes: ['María Pérez'] };
assert.equal((await post(sample)).status, 200);
assert.equal((await post(sample)).status, 200);
assert.equal(db.prepare('SELECT count(*) AS n FROM respuestas').get().n, 1);
assert.equal((await post({ ...sample, personas: 3, acompanantes: ['María Pérez', 'Juan Pérez'] })).status, 409);
assert.equal((await post({ ...sample, id: 'x' })).status, 400);
assert.equal((await post({ ...sample, personas: 0 })).status, 400);
assert.equal((await post({ ...sample, acompanantes: [] })).status, 400);
assert.equal((await post({ ...sample, acompanantes: ['  '] })).status, 400);
assert.equal((await post({ ...sample, acompanantes: ['Otro nombre'] })).status, 409);
assert.equal((await admin('wrong')).status, 401);
const result = await admin('test-only-password');
assert.equal(result.status, 200);
const saved = (await result.json()).respuestas[0];
assert.equal(saved.personas, 2);
assert.deepEqual(saved.acompanantes, ['María Pérez']);
for (let i = 0; i < 10; i++) assert.equal((await admin('wrong', '192.0.2.2')).status, 401);
assert.equal((await admin('wrong', '192.0.2.2')).status, 429);
assert.equal((await admin('test-only-password', '192.0.2.3')).status, 200);
console.log('Pruebas de confirmación, autenticación y límite de intentos: correctas.');

import test from 'node:test';
import assert from 'node:assert/strict';
import briefkasten, { block, issue, pruefe } from '../briefkasten/src/index.js';
import { gunzipSync } from 'node:zlib';
import { berichtSendung, schluessel, sende, wunschSendung } from '../js/briefkasten.js';

const env = { GITHUB_TOKEN: 'geheim', REPO: 'a/b', APP: 'https://app.example' };
const wunsch = { art: 'wunsch', schluessel: 'abc-12345', text: 'Düngen eintragen', von: 'Karl', geraet: 'Android', version: 22, am: 1798700000000 };
/** GitHub zum Testen: merkt sich Issues und Dateien */
function falsch(t, { privat = true, issues = [] } = {}) {
  const dateien = new Map();
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    assert.equal(o.headers.authorization, 'Bearer geheim'); const pfad = new URL(url).pathname.replace('/repos/a/b', '');
    if (pfad === '') return Response.json({ private: privat });
    if (pfad === '/issues' && o.method === 'POST') { const i = { ...JSON.parse(o.body), number: issues.length + 1, created_at: new Date().toISOString() }; issues.unshift(i); return Response.json(i, { status: 201 }); }
    if (pfad === '/issues') return Response.json(issues.slice(0, 30));
    if (o.method === 'PUT') { if (dateien.has(pfad)) return Response.json({}, { status: 422 }); dateien.set(pfad, JSON.parse(o.body).content); return Response.json({}, { status: 201 }); }
    return Response.json({}, { status: dateien.has(pfad) ? 200 : 404 });
  });
  return { issues, dateien };
}
const schick = (d, origin = env.APP, e = env) => briefkasten.fetch(new Request('https://b.example/', { method: 'POST', headers: { origin }, body: JSON.stringify(d) }), e);

test('Briefkasten: Wunsch wird ein Issue, zweimal senden bleibt eines', async (t) => {
  const g = falsch(t); let r = await schick(wunsch); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { nummer: 1 }); assert.equal(r.headers.get('access-control-allow-origin'), env.APP);
  r = await schick(wunsch); assert.deepEqual(await r.json(), { nummer: 1 }); assert.equal(g.issues.length, 1);
  assert.equal(g.issues[0].title, 'Wunsch: Düngen eintragen'); assert.match(g.issues[0].body, /Von: Karl/);
});
test('Briefkasten: Messdaten und Vorname nur in ein privates Repo', async (t) => {
  const b = { ...wunsch, art: 'fehlerbericht', datei: 'AAAA', gepackt: true }, g = falsch(t); await schick(b); assert.equal(g.dateien.get('/contents/berichte/abc-12345.txt.gz'), 'AAAA'); assert.match(g.issues[0].body, /berichte\/abc-12345/);
  t.mock.restoreAll(); const o = falsch(t, { privat: false }); await schick(b); assert.equal(o.dateien.size, 0); assert.ok(!/Karl|berichte\//.test(o.issues[0].body));
});
test('Briefkasten: Fremde Herkunft, Unsinn und zu viel werden abgewiesen, der Schlüssel bleibt drin', async (t) => {
  const voll = Array.from({ length: 30 }, (_, i) => ({ number: i, body: '', created_at: new Date().toISOString() }));
  const g = falsch(t, { issues: voll }); assert.equal((await schick(wunsch, 'https://fremd.example')).status, 403); assert.equal((await schick({ ...wunsch, schluessel: '../x' })).status, 400); assert.equal((await schick({ ...wunsch, text: ' ' })).status, 400);
  assert.equal((await schick(wunsch)).status, 429); assert.equal(g.issues.length, 30);
  assert.equal((await schick(wunsch, env.APP, { ...env, TEMPO: { limit: async () => ({ success: false }) } })).status, 429);
  t.mock.restoreAll(); t.mock.method(globalThis, 'fetch', async () => new Response('geheim', { status: 401 })); t.mock.method(console, 'error', () => {});
  const r = await schick(wunsch); assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('geheim'));
});
test('Briefkasten: Fremder Text kann aus dem Codeblock nicht heraus', () => {
  assert.equal(block('a ```` @alle'), '`````text\na ```` @alle\n`````');
  const d = pruefe({ ...wunsch, von: '@alle <b>', geraet: '[x](http://y)', text: 'eins\nzwei' }); assert.equal(d.von, 'alle b'); assert.ok(!issue(d, { privat: true }).body.includes('[x]')); assert.equal(issue(d, { privat: true }).title, 'Wunsch: eins');
});
test('App an Briefkasten: Sendungen passen zusammen, Messdaten kommen heil an', async () => {
  const id = 'f2b1c0de-1111-4222-8333-444455556666', w = pruefe(wunschSendung({ id, art: 'lob', text: ' gut ', version: 22, am: 1798700000000 }, 'Karl')); assert.equal(w.text, 'gut'); assert.equal(w.von, 'Karl');
  assert.notEqual(schluessel(id, 'a'), schluessel(id, 'b'));
  const b = { id, version: 22, am: 1798700000000, notiz: 'Größe', kanaele: { ort: '1,2;'.repeat(50_000) } }, s = pruefe(await berichtSendung({ ...b, wartet: true })); assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(s.datei, 'base64'))), b);
  assert.equal(await sende({}, 'http://127.0.0.1:9/'), 'spaeter');
});

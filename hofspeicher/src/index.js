// Hofspeicher: hält je Hof ein verschlüsseltes Paket, damit mehrere Handys denselben Stand haben.
// Was drin ist, kann er nicht lesen. Der Schlüssel steckt im Einladungslink und kommt nie hierher, siehe js/hofteilen.js.
const GROSS = 1_500_000; // Bytes, etwas unter der Grenze von 2 MB je Eintrag

/** Ein Hof. Der Stand zählt bei jedem Ablegen hoch. Wer auf einem alten Stand aufbaut, muss erst holen. So geht nichts verloren. */
export class Hof {
  constructor(ctx) { this.lager = ctx.storage; }
  async fetch(anfrage) {
    const da = await this.lager.get('stand') ?? 0, stand = Number(new URL(anfrage.url).searchParams.get('stand')) || 0;
    const sag = (status, n = da, inhalt = null) => new Response(inhalt, { status, headers: { 'x-stand': String(n) } });
    if (anfrage.method === 'PUT') {
      const paket = new Uint8Array(await anfrage.arrayBuffer()); // erst ganz lesen, dann vergleichen
      const jetzt = await this.lager.get('stand') ?? 0;
      if (!jetzt && stand) return sag(404, 0);
      if (jetzt !== stand) return sag(409, jetzt);
      await this.lager.put({ paket, stand: jetzt + 1 }); return sag(200, jetzt + 1);
    }
    if (!da) return sag(404);
    if (anfrage.method === 'DELETE') { await this.lager.deleteAll(); return sag(200, 0); }
    return stand === da ? sag(204) : sag(200, da, await this.lager.get('paket'));
  }
}

export default {
  async fetch(anfrage, env) {
    const herkunft = anfrage.headers.get('origin'), erlaubt = herkunft === env.APP;
    const kopf = { vary: 'origin', 'cache-control': 'no-store', ...(erlaubt && { 'access-control-allow-origin': herkunft, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, PUT, DELETE', 'access-control-expose-headers': 'x-stand', 'access-control-max-age': '86400' }) };
    const sag = (status) => new Response(null, { status, headers: kopf });
    if (anfrage.method === 'OPTIONS') return sag(204);
    const adresse = anfrage.headers.get('authorization')?.match(/^Hof ([\w-]{43})$/)?.[1];
    if (anfrage.method === 'GET' && !adresse) return new Response('Der Hofspeicher ist bereit.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (!erlaubt) return sag(403);
    if (!adresse || !['GET', 'PUT', 'DELETE'].includes(anfrage.method)) return sag(400);
    const wer = anfrage.headers.get('cf-connecting-ip') ?? '', neu = anfrage.method === 'PUT' && !Number(new URL(anfrage.url).searchParams.get('stand'));
    for (const bremse of [env.TEMPO, neu && env.NEU]) if (bremse && !(await bremse.limit({ key: wer })).success) return sag(429);
    let inhalt;
    if (anfrage.method === 'PUT') {
      if (Number(anfrage.headers.get('content-length')) > GROSS) return sag(413);
      inhalt = await anfrage.arrayBuffer(); if (inhalt.byteLength > GROSS) return sag(413); if (inhalt.byteLength < 29) return sag(400);
    }
    try {
      const hoefe = env.ORT ? env.HOEFE.jurisdiction(env.ORT) : env.HOEFE;
      const r = await hoefe.get(hoefe.idFromName(adresse)).fetch(new Request('https://hof/' + new URL(anfrage.url).search, { method: anfrage.method, ...(inhalt && { body: inhalt }) }));
      return new Response(r.body, { status: r.status, headers: { ...kopf, 'x-stand': r.headers.get('x-stand') ?? '0', ...(r.status === 200 && { 'content-type': 'application/octet-stream' }) } });
    } catch (e) { console.error(e.message); return sag(503); }
  },
};

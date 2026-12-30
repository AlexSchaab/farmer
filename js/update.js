// Sucht von selbst nach einer neuen Version, lädt sie im Hintergrund und startet neu, aber nie während einer Fahrt.
const ALLE = 15 * 60_000;

/** frei(): true, wenn keine Fahrt läuft und nichts offen ist. melde(text): kurzer Hinweis. geladen(): Version liegt bereit. */
export async function wacheUpdates({ frei, melde, geladen }) {
  const sw = navigator.serviceWorker;
  if (!sw) return { suche: async () => 'ohne' };
  const hatte = !!sw.controller; // beim allerersten Start gibt es nichts zu wechseln
  let reg, gewechselt = false, laedtNeu = false, gesagt = false;
  sw.addEventListener('controllerchange', () => { if (hatte) { gewechselt = true; versuche(); } });

  function versuche() {
    if (laedtNeu || (!gewechselt && !(hatte && reg?.waiting))) return;
    if (!frei()) { if (!gesagt) melde('Neue Version geladen. Sie startet, sobald du hier fertig bist.'); gesagt = true; return; }
    if (gewechselt) { laedtNeu = true; location.reload(); return; }
    melde('Neue Version geladen. Ackerlotse startet kurz neu.');
    laedtNeu = true;
    setTimeout(() => {
      laedtNeu = false;
      if (!frei()) return;
      reg.waiting?.postMessage('jetzt');
    }, 1600);
  }
  const beobachte = (w) => w?.addEventListener('statechange', () => { if (w.state !== 'installed') return; if (hatte) geladen?.(); versuche(); });

  reg = await sw.register('sw.js', { updateViaCache: 'none' });
  beobachte(reg.installing);
  reg.addEventListener('updatefound', () => beobachte(reg.installing));
  const pruefe = () => { if (!document.hidden) reg.update().catch(() => { /* offline: beim nächsten Mal */ }); };
  document.addEventListener('visibilitychange', pruefe);
  addEventListener('online', pruefe);
  setInterval(pruefe, ALLE);
  setInterval(versuche, 1000);
  pruefe();
  return {
    /** Suche auf Knopfdruck: 'neu', 'aktuell' oder 'offline' */
    async suche() {
      try { await reg.update(); } catch { return 'offline'; }
      return reg.installing || reg.waiting ? 'neu' : 'aktuell';
    },
  };
}

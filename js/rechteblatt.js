// Standort, Mitteilungen oder Sensoren abgelehnt: noch einmal fragen, wo das Gerät es zulässt, sonst den Weg durch die Einstellungen zeigen.
// Direkt öffnen kann eine Web-App die Einstellungen des Handys nicht, das erlauben weder iOS noch Android.
import { el, knopf, melde, ton } from './kern.js';
import { erlaube, stand } from './mitteilung.js';
import { anleitung, NAME, umgebung } from './rechte.js';

let zeige, schliesse;
/** Blätter kommen aus app.js. */
export function richteRechteEin(was) { ({ zeige, schliesse } = was); }

const WOFUER = {
  standort: 'Ohne Standort weiß die App nicht, wo du fährst. Sie kann dann keine Steine merken und nicht warnen.',
  mitteilungen: 'Mitteilungen melden dir zum Beispiel, wenn eine neue Version bereitliegt.',
  bewegung: 'Ohne Bewegungssensoren kann die App im Küchentest deine Schritte nicht zählen.',
};

/** Fragt nach dem Standort, das Handy zeigt dabei seine eigene Frage. 'erlaubt' | 'verboten' | 'fehlt'. Kein Empfang heißt trotzdem erlaubt. */
export const frageStandort = () => new Promise((fertig) => { if (!navigator.geolocation) { fertig('fehlt'); return; } navigator.geolocation.getCurrentPosition(() => fertig('erlaubt'), (e) => fertig(e.code === 1 ? 'verboten' : 'erlaubt'), { timeout: 10_000, maximumAge: 60_000 }); });
/** 'granted' | 'denied' | 'prompt', ohne das Handy fragen zu lassen. Im Zweifel 'prompt'. */
export async function standortStand() { try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { return 'prompt'; } }

/**
 * Blatt für ein abgelehntes Recht. Reihenfolge: Frage des Geräts, sonst Anleitung.
 * danach(): das Recht ist da, das Blatt ist zu. ersatz: [Text, Aktion] für einen Weg ohne das Recht
 */
export async function rechtBlatt(recht, { danach = () => {}, ersatz = null } = {}) {
  const wo = umgebung(), box = el('div.recht'), stufe = recht === 'standort' ? await standortStand() : 'denied';
  let fertig = false;
  const geschafft = () => { if (fertig || !box.isConnected) return; fertig = true; schliesse(); ton.gut(); melde(`${NAME[recht]}: erlaubt`); danach(); };
  // Chrome hat einen eigenen Standort-Knopf, der auch nach einem Nein noch einmal fragt. Aussehen und Text gibt Chrome vor.
  const chromeKnopf = () => {
    const k = el('geolocation', { lang: 'de', accuracymode: 'precise' });
    k.addEventListener('location', () => { if (k.error?.code === 1) vonHand(true); else geschafft(); });
    return k;
  };
  const nochmal = async (e) => {
    const k = e.currentTarget; k.disabled = true; const r = await frageStandort(); k.disabled = false;
    if (!box.isConnected) return;
    if (r === 'erlaubt') geschafft(); else vonHand(true);
  };
  const fragen = () => blatt([el('p', WOFUER.standort), el('p', 'Tippe auf den Knopf. Dein Handy fragt dann noch einmal, und du wählst „Erlauben“.'), stufe === 'denied' && wo.system !== 'iphone' && chromeKnopf()],
    [...(stufe === 'denied' && wo.system !== 'iphone' ? [] : [['Nochmal fragen', nochmal, 'haupt']]), ['Es kommt keine Frage', () => vonHand()]]);
  function vonHand(versucht = false) {
    const a = anleitung(recht, wo, location.host);
    blatt([el('p', versucht ? 'Der Standort ist weiter gesperrt. So schaltest du ihn von Hand frei:' : WOFUER[recht]), !versucht && el('p', recht === 'bewegung' && wo.system === 'iphone' ? 'Das Handy fragt erst wieder, wenn du die App neu startest:' : 'Das Handy fragt nicht mehr von selbst. So schaltest du es frei:'),
      el('ol', a.schritte.map((s) => el('li', s))), a.sonst && el('p.matt', a.sonst), wo.system !== 'rechner' && el('p.offen', 'Lösch die App dafür nicht, sonst können deine Flächen und Steine weg sein.')],
    recht === 'standort' ? [['Nochmal versuchen', nochmal, 'haupt']] : []);
  }
  function blatt(inhalt, knoepfe) { document.getElementById('hinweis').className = ''; box.replaceChildren(...inhalt.filter(Boolean)); zeige(`${NAME[recht]} ${recht === 'standort' ? 'ist' : 'sind'} gesperrt`, box, [...knoepfe, ...(ersatz ? [ersatz] : []), ['Schließen', schliesse]]); }
  // Zurück aus den Einstellungen: selbst merken, dass es jetzt geht.
  const pruefe = async () => {
    if (!box.isConnected) { document.removeEventListener('visibilitychange', pruefe); return; }
    if (document.hidden) return;
    if (recht === 'mitteilungen' ? stand() === 'granted' : recht === 'standort' && await standortStand() === 'granted' && await frageStandort() === 'erlaubt') geschafft();
  };
  document.addEventListener('visibilitychange', pruefe);
  if (recht === 'standort' && (stufe === 'prompt' || wo.system === 'iphone' || (stufe === 'denied' && 'HTMLGeolocationElement' in window))) fragen(); else vonHand();
}

/** Zeile für die Einstellungen: erlaubt, noch nicht gefragt oder gesperrt. zurueck(): danach wieder anzeigen */
export function standortZeile(zurueck) {
  const box = el('div'), neu = async () => {
    const s = await standortStand();
    box.replaceChildren(s === 'granted' ? el('p.matt', 'Der Standort ist erlaubt.') : knopf('Standort erlauben', async () => { if (s !== 'denied' && await frageStandort() === 'erlaubt') { melde('Standort: erlaubt'); neu(); } else rechtBlatt('standort', { danach: zurueck }); }));
  };
  neu(); return box;
}
export function mitteilungKnopf(neu, zurueck) {
  return stand() === 'default' ? knopf('Mitteilungen erlauben', async () => { await erlaube(); neu(); }) : [el('p.matt', 'Mitteilungen sind gesperrt.'), knopf('Mitteilungen wieder erlauben', () => rechtBlatt('mitteilungen', { danach: zurueck }))];
}

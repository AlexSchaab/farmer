// Text als Datei weitergeben: Teilen-Menü (WhatsApp, Mail, AirDrop, Quick Share), sonst Download.
export const zeitName = (t = Date.now()) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };
/** Immer als .txt, weil Chrome auf Android .json im Teilen-Menü nicht zulässt. Gibt 'geteilt', 'abgebrochen' oder 'geladen' zurück. */
export async function teileDatei(text, name, titel) {
  const f = new File([text], name, { type: 'text/plain' });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: titel }); return 'geteilt'; } } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
  return 'geladen';
}
/** Reinen Text weitergeben, sonst in die Zwischenablage, sonst als Datei. Gibt 'geteilt', 'abgebrochen', 'kopiert' oder 'geladen' zurück. */
export async function teileText(text, name, titel) {
  if (navigator.share) try { await navigator.share({ text }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
  return kopiereText(text, name, titel);
}
/** In die Zwischenablage, sonst als Datei */
export async function kopiereText(text, name, titel) {
  try { await navigator.clipboard.writeText(text); return 'kopiert'; } catch { return teileDatei(text, name, titel); }
}

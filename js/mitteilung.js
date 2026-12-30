// Lokale Mitteilungen, ohne Server. Auf dem iPhone gehen sie nur in der installierten App.
export const kann = () => 'Notification' in window && 'serviceWorker' in navigator;
export const stand = () => kann() ? Notification.permission : 'fehlt';
export async function erlaube() { if (!kann()) return 'fehlt'; try { return await Notification.requestPermission(); } catch { return 'denied'; } }
export async function teileMit(titel, text, marke, immer = false) {
  if (stand() !== 'granted' || (!immer && !document.hidden)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg) return false;
    await reg.showNotification(titel, { body: text, tag: marke, renotify: true, icon: 'icons/schlepper-192.png', badge: 'icons/schlepper-192.png', lang: 'de', vibrate: [200, 80, 200] });
    return true;
  } catch { return false; }
}

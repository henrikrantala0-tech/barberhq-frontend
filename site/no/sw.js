// BarberHQ — service worker KUN for varsler (web-push, Henrik 18.12.2026). Scope /no/.
// INGEN fetch-handler og INGEN cache: dashbordet lastes alltid fra nettet, så «ny versjon etter deploy» (ETag-sjekken i
// dashboard.html) virker som før. Registreres bare når barberen slår på varsler (dashboard.html, «Varsler»).
//
// push: innholdet er JSON fra backend (docs/kontrakt-web-push.md i backend): { title, body, hendelse, booking_id, dato, url, tag }.
//   Tittel og tekst vises som de kommer («Ny booking» / «Avbestilt» / «Flyttet» — «Ola, fredag 15:00, Skinfade»); service
//   workeren setter aldri sammen tekst om kunden selv. tag: en ny hendelse på samme time erstatter den forrige.
// notificationclick: kalenderen åpnes på dagen for timen. Er dashbordet åpent, får det beskjed (postMessage
//   { type:'bhq-varsel', booking_id, dato }) og hentes fram; ellers åpnes backendens url (/no/dashboard.html?booking=…&dato=…).
//   Varsler uten dato (testvarselet, SMS-saldoen) går til fanen i url-ens #-del (#oversikt, #konto).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const data = { booking_id: d.booking_id || null, dato: d.dato || null, url: d.url || null };
  const tag = d.tag || (data.booking_id ? 'booking-' + data.booking_id : undefined);
  e.waitUntil(self.registration.showNotification(d.title || 'Ny booking', {
    body: d.body || '',
    icon: '/no/icons/icon-192.png?v=2',
    badge: '/no/icons/icon-192.png?v=2',
    tag,   // samme time på nytt (avbestilt, flyttet) → erstatter det forrige varselet
    renotify: !!tag,   // …men med lyd og vibrering hver gang. Bare med tag: uten kaster nettleseren feil, og varselet uteblir
    data,
  }));
});

function adresse(data) {
  if (data && data.url && /^\/no\//.test(data.url)) return data.url;   // backend kan sende en ferdig sti under /no/
  const q = new URLSearchParams();
  if (data && data.booking_id) q.set('booking', String(data.booking_id));
  if (data && data.dato && /^\d{4}-\d{2}-\d{2}$/.test(data.dato)) q.set('dato', data.dato);
  const qs = q.toString();
  return '/no/dashboard.html' + (qs ? '?' + qs : '') + '#oversikt';
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  e.waitUntil((async () => {
    const vinduer = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const dash = vinduer.find((c) => { try { return new URL(c.url).pathname.startsWith('/no/dashboard'); } catch (_) { return false; } });
    if (dash) {
      try { await dash.focus(); } catch (_) {}
      // url med: varsler uten dato (SMS-saldoen → '#konto', testvarselet → '#oversikt') bytter til fanen i #-delen (21.12.2026).
      dash.postMessage({ type: 'bhq-varsel', booking_id: data.booking_id || null, dato: data.dato || null, url: data.url || null });
      return;
    }
    await self.clients.openWindow(adresse(data));
  })());
});

// Den delte datovelgeren (BhqDatovelger) slik PROD serverer den på /book/_/datovelger.{js,css}.
//
// Leses gjennom backendens EGEN kilde (src/lib/datovelger-kilde.cjs), ikke rått fra src/klient/: prod setter inn
// ikonene der fila har markører ('__IKON_chevronVenstre__' osv., backend 3a8d36c) og normaliserer linjeskift. Den rå
// fila ga tekstmarkører i pilene; venstrepilens 170 px brede tekst la seg over høyrepilen, og i første måned er
// venstrepilen deaktivert → trykket ble slukt uten klikk, og legg-til-booking.mjs feilet på «bla til november 2027»
// mens funksjonen virket i prod.
//
// BHQ_KLIENT (som før) peker på backendens src/klient; kilden ligger ved siden av (../lib). Feiler hardt hvis
// backend-checkouten mangler eller en markør står igjen.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const KLIENT = process.env.BHQ_KLIENT || path.resolve(import.meta.dirname, '../../../../barberhq-backend/barberhq-backend/src/klient');
const KILDE = path.resolve(KLIENT, '../lib/datovelger-kilde.cjs');
if (!fs.existsSync(KILDE)) {
  console.error(`Fant ikke ${KILDE} — sjekk ut barberhq-backend ved siden av, eller sett BHQ_KLIENT til backendens src/klient.`);
  process.exit(1);
}
const { DATOVELGER_JS, DATOVELGER_CSS } = createRequire(import.meta.url)(KILDE);
for (const [navn, f] of [['datovelger.js', DATOVELGER_JS], ['datovelger.css', DATOVELGER_CSS]]) {
  if (!f || typeof f.innhold !== 'string' || /__IKON_/.test(f.innhold)) {
    console.error(`${navn}: ikke servert som prod (ikon-markør står igjen eller innhold mangler)`);
    process.exit(1);
  }
}

// route.fulfill-svar for '**/book/_/datovelger.*' — samme innhold og Content-Type som prod.
export function datovelgerSvar(url) {
  const f = new URL(url).pathname.endsWith('.css') ? DATOVELGER_CSS : DATOVELGER_JS;
  return { status:200, contentType:f.type, body:f.innhold };
}

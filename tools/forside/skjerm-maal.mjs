// Felles mål for skjermbildene i mobilrammen (site/no/forside/telefon/ramme/iphone.css). Brukes av hero-historie-skjermer.mjs.
// (Flyttet hit fra _utkast/hero-varianter/sjekk/ 08.12.2026.)
//
// Rammens skjermspor er 638 × 1387 rammepiksler (1206:2622). Skjermbildene er 390 css-px brede, så sporet tilsvarer 390 × 847,85 css-px:
//   statuslinja   41,85 px   (68,47 rammepiksler — telefon.css regner den ut som «resten av sporet»)
//   produktet    772    px   (visningen skjermbildene tas i: 390 × 772)
//   sikker sone   34    px   (som på en iPhone: skjermens egen bunnfarge + hjemlinja, 130 × 5 px, 8 px fra bunnen)
// Ferdig bilde: 390 × 806 css-px = 780 × 1612 px @2x. Det fyller sporet under statuslinja nøyaktig — ingen beskjæring, ingen strekking.
// Endres tallene her, må 806 i site/no/forside/telefon/telefon.css (.status, .bilder>img, .lag) og 1612 i telefon.js/index.html følge med.
import fs from 'node:fs';
import path from 'node:path';
export const W = 390, H = 772, SONE = 34, DSF = 2, BILDE_H = H + SONE;

// Profilbildet til demobarberen Grand Barber på bookingsiden. Fixturen (tools/render/fixtures/v2-fasit.mjs — delt med forsideklonen,
// røres ikke) serverer site/no/images/produkt/portrett.webp (BarberHQ-logoen). Her byttes bare SVARET på den ene forespørselen ut
// med kilde/grand-barber-profilbilde.webp (216 × 216 = 3× de 72 px avataren vises i) — samme fil som booking-bilder.mjs bruker.
// Siden selv tegner sirkelen, object-fit:cover og kanten, så de er som før. Kall denne før siden lastes.
// ⚠ Bildet er en PLASSHOLDER fra Unsplash (photo-1635273051368-de31ef6a8cc4) og skal byttes til et eget bilde (PLAN.md, Utsatt).
const PROFILBILDE = path.resolve(import.meta.dirname, 'kilde/grand-barber-profilbilde.webp');
export async function brukProfilbilde(page) {
  const bilde = fs.readFileSync(PROFILBILDE);
  await page.route(u => u.pathname === '/images/produkt/portrett.webp', r => r.fulfill({ status: 200, contentType: 'image/webp', body: bilde }));
}
const LINJE = { w: 130, h: 5, bunn: 8 };

// Råbildet (390 × 772 @2x) → webp med sikker sone og hjemlinje nederst. Sonen får fargen i bildets nederste pikselrad
// (bunnmenyen i dashbordet, sidebakgrunnen på bookingsiden). Returnerer fargen og om raden var ensfarget.
export async function tilWebp(sharp, png, webp) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W * DSF || info.height !== H * DSF) throw new Error(`${png}: ventet ${W * DSF}×${H * DSF}, fikk ${info.width}×${info.height}`);
  const rad = []; for (let x = 0; x < info.width; x++) { const i = ((info.height - 1) * info.width + x) * 3; rad.push([data[i], data[i + 1], data[i + 2]]); }
  const median = k => rad.map(p => p[k]).sort((a, b) => a - b)[rad.length >> 1];
  const f = [median(0), median(1), median(2)];
  const avvik = Math.max(...rad.map(p => Math.max(Math.abs(p[0] - f[0]), Math.abs(p[1] - f[1]), Math.abs(p[2] - f[2]))));
  const lys = 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] > 140;
  const lw = LINJE.w * DSF, lh = LINJE.h * DSF;
  const linje = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${lw}" height="${lh}"><rect width="${lw}" height="${lh}" rx="${lh / 2}" fill="${lys ? '#111111' : '#f5f5f5'}"/></svg>`);
  await sharp(png).removeAlpha().extend({ bottom: SONE * DSF, background: { r: f[0], g: f[1], b: f[2] } })
    .composite([{ input: linje, left: (W * DSF - lw) / 2, top: (H + SONE - LINJE.bunn - LINJE.h) * DSF }]).webp({ quality: 82 }).toFile(webp);
  return { farge: '#' + f.map(v => v.toString(16).padStart(2, '0')).join(''), ensfarget: avvik <= 6, avvik, linje: lys ? 'mørk' : 'lys' };
}

// Bookingsidens forside er høyere enn skjermen (933 px med Skinfade valgt). Rull akkurat så langt at «Betales på stedet» står
// helt nederst i skjermbildet (den sikre sonen under gir lufta), så «Velg dato og tid» og bunnlinja er med. Ikke lenger enn det:
// hver piksel flytter sjappenavnet nærmere øya øverst (med 12 px ekstra lå «Grand Barber» inntil øya). Returnerer hvor langt det ble rullet.
export async function rullTilBunnlinja(page) {
  const y = await page.evaluate(() => { const e = [...document.querySelectorAll('body *')].filter(x => x.children.length === 0 && x.textContent.includes('Betales på stedet') && x.checkVisibility())[0];
    if (!e) return null; const y = Math.max(0, Math.round(e.getBoundingClientRect().bottom + scrollY - innerHeight)); scrollTo(0, y); return y; });
  await page.waitForTimeout(300); return y;
}

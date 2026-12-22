---
paths:
  - "site/no/funksjoner.html"
  - "tools/klon/**"
---

# funksjoner.html og klonen

## Beslutninger

- Demoene viser det produktet faktisk gjør, med produktets egne tekster (`verving-demo`-vakta).

## Tekniske feller

**Scenene (GSAP)**
- Aldri `scroll-behavior:smooth` her. ScrollTrigger måler feil og pinnen låser seg. Myk rulling går via `window.bhqRullTil(y)`.
- Nye pinnede scener registreres i DOM-rekkefølge via `PinInit.register`.
- Telefonen lander der pinnen starter. Endres `ksPinTopp`, må landingen bruke samme verdi.
- Bare `landet()` avgjør om reisen eller scenen styrer telefonskjermene. To betingelser gir feil skjerm ved reload midt i scenen.
- Etter hopp eller refresh: `PinInit.snapp()`, både i koden og i tester.
- Ankerlenker til scenene håndteres av `PinInit`. Nettleserens eget hopp treffer feil, fordi pinnene endrer høyden.
- Lenis kjører bare på desktop, aldri på touch eller med redusert bevegelse. Er siden nettopp bygget, bruk nativ `scrollTo` og
  `lenis.resize()`.
- Skjermer som er helt utenfor telefonen, har `content-visibility:hidden` (`skjermSynlighet`). Uten det hakker overgangen.
- I scene-tikkene: skriv bare når verdien er endret, og les ikke layout. `gsap.getProperty` på noe GSAP ikke har satt, tvinger
  stilberegning.

**Klonen av bookingsiden**
- Alt mellom `KS-V2BOOK-*`-markørene er generert av `node tools/klon/funksjoner.mjs --skriv`. Egne regler står etter markørene.
- Aksenten er flere variabler. Bruk hele `v2Tokens().vars` fra backend, ikke bare `--accent`.
- `vw`/`vh`, `@media` og `position:fixed` regnes mot landingssidens vindu, ikke mot klonen. Regn om til px, og forankre eksplisitt.
- `:root`, `html` og `body` i kilden må alle bli klonens rot.
- Landingssidens egne klasser (`wrap`, `nav`, `logo`) kan treffe klonen. Sammenlign beregnet stil med kilden.
- `querySelectorAll` kaster på `::before`/`::after`. Test basisselektoren, ellers forsvinner reglene stille.
- Klasser som settes av JS, finnes ikke ved bygging. Mål resultatet, ikke bare klassen.
- Ved maskinelle bytter: tell treff før du skriver, og avbryt hvis antallet er feil. Bruk aldri `</div>` eller `</section>` som anker.

# Forsiden (site/no/index.html)

Ny forside fra 08.12.2026. Bygget i et utkast (`_utkast/hero-varianter/`, slettet 08.12.2026 — git-historikken til og med `3c81a00`) og flyttet til `site/`. Dette dokumentet sier hvor ting ligger
og hvordan de lages på nytt. Den gamle forsiden er beskrevet i `docs/landingsside-inventar.md` (historikk).

## Seksjonene

| # | id | Innhold |
|---|---|---|
| 1 | `#top` | Hero: «Flere kunder. Mindre styr.», tre mobiler (bookingsiden, kalenderen, Oversikt), Hjørne-bakgrunnen fra 1000 px |
| 2 | `#problem` | «Alt rundt bookingen skaper styr.» — tre deler i sikksakk med en tråd |
| 3 | `#produkt` | «Alt du trenger!» — tre animerte mobiler: bookingflyten, dashbordet, SMS |
| 4 | `#vekst` | «Bygd for å fylle stolen.» — de fire Vekst-verktøyene, lenke til `funksjoner.html#fa-kunder-tilbake` |
| 5 | `#slutt` | «Lag bookingsiden din i dag.» — bildet, tre punkter, knappen |
| – | `footer.foot` | Samme lenker som de andre markedssidene (`tools/check-nav.mjs`) |

Låste valg: halv mobil under 700 px, inngang på PC, Hjørne-bakgrunnen med aktivt panel. Bryterne og de forkastede variantene
fantes bare i utkastet.

## Filene

Alt siden laster utenom `index.html` ligger i `site/no/forside/`:

| Mappe | Filer | Laget av |
|---|---|---|
| `telefon/` | `ramme/iphone.css` (den kanoniske rammen), `telefon.css`, `telefon.js` | Skrevet for hånd |
| `telefon/skjermer/` | `booking.webp`, `kalender.webp`, `oversikt.webp` (heroens tre skjermer) | `node tools/forside/hero-historie-skjermer.mjs` (skriver rett hit) |
| `seksjon3/` | `seksjon3.css`, `seksjon3.js` | Skrevet for hånd |
| `seksjon3/dashklon.js` | HTML-klon av dashbordet (kalenderen og Oversikt) | `node tools/forside/dashklon.mjs` |
| `seksjon3/booking/` + `booking-data.js` | Åtte skjermbilder av bookingflyten + målene | `node tools/forside/booking-bilder.mjs` |
| `avslutning/` | `avslutning.css`, `avslutning.js`, `barber-1000.webp`, `barber-640.webp` | Bildet: `node tools/forside/seksjon5-bilde.mjs` (fra `tools/forside/kilde/barber-original.jpg`) |
| `bakgrunn/` | `paneler-mobil.svg` (under 700 px), `paneler-desktop.svg` (700–767 px) | Kopiert fra utkastet (slettet) |

Hjørne-bakgrunnen (fra 1000 px) ligger inline i `index.html` mellom `HJORNE-DESKTOP-START/SLUTT`. Ikke rediger mellom markørene.

Innholdet i mobilene er demobarberen Grand Barber med oppdiktede kunder. Tallene i dashbordklonen henger sammen
(se toppen av `tools/forside/dashklon.mjs`).

## Når produktet endres

`node tools/render/forside-klon.mjs` blir rød når dashbordet eller bookingsiden ikke lenger er lik det forsiden viser i seksjon 3.
Da: kjør generatoren uten `--sjekk`, se over lysbildet på forsiden, og commit de nye filene.

De tre skjermbildene i heroen er ikke dekket av en vakt. De tas på nytt med `node tools/forside/hero-historie-skjermer.mjs`, som
skriver dem rett inn i `site/no/forside/telefon/skjermer/` (`… <mappe>` skriver dem et annet sted, til sammenligning).

## Vaktene

| Vakt | Dekker |
|---|---|
| `tools/render/forside.mjs` | Hele siden på 320/375/768/1280/1440, Chromium og WebKit: JS-feil, sideveis scroll, filer som mangler, kall ut, `<head>`, lenker, bilder, tomme mobilskjermer, menyknappen |
| `tools/render/forside-hjorne.mjs` | Hjørne-bakgrunnen: uttoningen, kontrasten bak menylenkene, aktivt panel |
| `tools/render/forside-seksjon3.mjs` | De tre mobilene: karusell, avspilling, tur-ordning på PC, bytte selv |
| `tools/render/forside-avslutning.mjs` | Seksjon 4 og 5 og footeren: tekster, oppsett, masken, kontrast mot bildet |
| `tools/render/forside-klon.mjs` | Dashbordklonen og bookingbildene mot produktet |
| `tools/render/funksjoner-anker.mjs` | Ankeret `funksjoner.html#fa-kunder-tilbake`, også klikket fra forsiden |

`tools/for-push.mjs` kjører dem når `site/no/index.html` eller `site/no/forside/` er endret. Vaktene for den gamle forsiden
er slettet (git-historikken til og med `3c81a00`).

## Kall mot API-et

Siden gjør ett kall: `GET https://api.trybarberhq.com/api/dashboard/session`, som bytter menyknappen til «Mitt dashbord» for
innloggede. Vaktene besvarer det lokalt.

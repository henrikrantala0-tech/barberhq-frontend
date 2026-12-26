---
paths:
  - "site/no/funksjoner.html"
  - "site/no/funksjoner-film/**"
  - "tools/funksjoner/**"
---

# funksjoner.html: filmen «Følg én time»

## Beslutninger

- Siden viser det produktet faktisk gjør, med produktets egne tekster og ekte bilder av bookingsiden og storyen.
- Én idé per scene, kort overskrift og høyst to linjer. Selg ikke med at kundene booker selv.
- Gratis og Vekst er to kort med små ikoner på slutten (valgt 24.12.2026). SMS-påminnelser på Gratis krever SMS-pakke.

## Slik henger det sammen

- `film.js` regner ut alt fra scrollposisjonen (`t = uskru(scroll / U)`, tempoet står i `TAKT`). Ikke husk tilstand mellom bilder. Da blir
  reload, scroll tilbake og ankerlenker riktige av seg selv. Eneste unntak er `bruker`: perioden og dagen den besøkende selv har trykket på.
- **Scrollingen (Henrik 25.12.2026):** `TAKT` gir hver scene et hvilepunkt i px, med korte overganger mellom. Hver scene skal kunne leses i minst
  225 px (405 på PC), og et sveip på 300 px skal aldri hoppe over en scene. Stopper siden midt i en overgang,
  legger filmen seg til ro i nærmeste hvilepunkt (`hvil`). Overskriften står til den neste kommer (`BYTT`). Vakta måler alt dette.
- **Tempoet på PC (Henrik 26.12.2026):** med mus er alle scenene `PC_ROLIG` = 1,8 ganger så lange som på mobil. Dagtellingen i rebooking har i tillegg
  egen avstand, `REB_DAG` = 28 px per dag, altså 3–4 dager per musehakk. Tellingen er et hvilepunkt, og SMS-en kommer på 35. Tempoet på PC endres bare
  med disse to tallene. Mobil og nettbrett (`pointer:coarse`) røres aldri av dem. Brems eller overstyr aldri selve scrollingen.
- For at PC ikke skal få tomme strekk, starter Jonas' billett, valget, «Kun ny kunde» og de to siste punktene i tidslinja hver for seg der. På mobil går
  de på én klokke.
- **Starten følger fingeren (Henrik 25.12.2026).** Fram til `START` (på mobil til og med overgangen til kalenderen, på desktop til og med «Siden er din»)
  beveger bildet seg fra første piksel og jevnt hele veien, uten hvilepunkter og uten etterslep. Bare overskriften har egen klokke (`txKl`), så det
  alltid står en lesbar en. Krav: ingen 50 px uten bevegelse, ingen med mer enn dobbelt så mye som snittet. Skillet mellom sidene går oppover med
  fingeren. Vakta måler filmen i px (`FILM`) og hele siden (`LENGDE`).
- **En bevegelse som har startet, skal alltid bli ferdig av seg selv (Henrik 25.12.2026).** Billettene, stemplene, turen til knappen, «Start gratis»
  og kortene går på `klokke`: scrollen bestemmer bare om de har startet. I ro er de alltid helt av eller helt på, så reload blir riktig.
  Ingenting skal bli liggende over tekst. Nye bevegelser skal også ha klokke.
- **Vervingen er «Billettene» (Henrik 25.12.2026).** SMS-en fra rebooking blir meldingen fra Jonas til Emil. Så kommer billettene og valget
  «Hvem får rabatt?», som er innom «Kun ny kunde» og hviler på «Begge». Delingsteksten, valgene og 15 % er dashbordets egne (`VERV_VIDERE`,
  `#vervRecipient`). Endres de der, endre dem her. Prosent skrives med mellomrom.
- Avslutningen (`#slutten`) ligger i vanlig flyt etter lerretet. Legges den inn i lerretet, blir det tomt før footeren på høye skjermer.
- `#timen` er timen som skifter form. Formene står i rekkefølge i `ap`.
- Alle tall i stolpene kommer fra `DAGER`. Tallene øverst er summen av dagene, og 29. januar er kalenderdagen. Vakta regner etter.
- Periodevelgeren, antall dager og boksen med dagen følger Oversikt i dashbordet. Endres de der, endre dem her. Vakta kjører
  dashbordets `sliceDaily` og sammenligner.
- Bildene lages med `node tools/funksjoner/bilder.mjs` fra backend-malene. Endres bookingsiden, lag dem på nytt.
- Uten JS, med redusert bevegelse og på skjermer under 440 px høyde er scenene vanlige seksjoner. Nytt innhold må virke der også.

## Tekniske feller

- **Glød lages på canvas med støy (`malGlod`, `tegnLys`), aldri med CSS-gradient, `box-shadow` eller bildefil.** På mørk bunn gir de synlige
  ringer. En tett flate som er litt gjennomsiktig, blir ett nivå mørkere enn siden, så ytterkanten må løses opp.
- En egenskap på `K`-objektet er et spor. Lagre aldri egne verdier på det (`this.s` ble lest som skalering og stoppet animasjonen).
- Aldri `scroll-behavior:smooth`, og ingen `will-change` på tekst. Den låser teksten til en halv piksel, så den blir uskarp.
- Les ikke layout i `tegn()`. Alle mål tas i `oppsett()`.
- Høyder regnes i `svh`/`lvh`. Adresselinja på mobil skal ikke flytte noe.
- Ankeret `#fa-kunder-tilbake` flyttes til scenens plass i filmen (`ANKER`). Endres tidene, må det følge med.
- Endres `SLUTT`, kjør `funksjoner-film` og `funksjoner-anker`.

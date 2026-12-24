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
- Gratis og Vekst står hver for seg på slutten. SMS-påminnelser på Gratis krever SMS-pakke.

## Slik henger det sammen

- `film.js` regner ut alt fra scrollposisjonen (`t = scroll / U`). Ikke husk tilstand mellom bilder. Da blir reload, scroll tilbake
  og ankerlenker riktige av seg selv.
- `#timen` er den blå timen som skifter form. Formene står i rekkefølge i `ap`.
- Kalenderdagen, den siste stolpen og tallene i HTML-en må stemme med hverandre. Vakta `funksjoner-film` regner etter.
- Bildene lages med `node tools/funksjoner/bilder.mjs` fra backend-malene. Endres bookingsiden, lag dem på nytt.
- Uten JS, med redusert bevegelse og på skjermer under 440 px høyde er scenene vanlige seksjoner. Nytt innhold må virke der også.

## Tekniske feller

- Aldri `scroll-behavior:smooth`, og ingen `will-change` på tekst. Den låser teksten til en halv piksel, så den blir uskarp.
- Les ikke layout i `tegn()`. Alle mål tas i `oppsett()`.
- Høyder regnes i `svh`/`lvh`. Adresselinja på mobil skal ikke flytte noe.
- Ankeret `#fa-kunder-tilbake` flyttes til scenens plass i filmen (`ANKER`). Endres tidene, må det følge med.
- Endres `SLUTT`, kjør `funksjoner-film` og `funksjoner-anker`.

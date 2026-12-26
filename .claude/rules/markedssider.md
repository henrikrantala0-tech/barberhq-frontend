---
paths:
  - "site/no/{index,priser,support,vilkar,vanlige-sporsmal,personvern,databehandleravtale,kom-i-gang,logg-inn,opprett-passord,funksjoner}.html"
  - "site/no/forside/**"
  - "tools/forside/**"
---

# Markedssider, onboarding og innlogging

## Beslutninger

- `vilkar.html` endres bare når Henrik ber om det.
- Engangskode eller lenke på e-post er hovedveien inn. Passord er sekundært.
- Onboarding-bilder er klippbilder og blir aldri brukt som portrett automatisk.
- **Knappene (låst 26.12.2026):** piller i `#2563eb`, 48 px høye, 15/600. Menyknappen er 40 px, 14/600. «Mitt dashbord» er hvit. Det gjelder også
  forsiden og `#cta` på Funksjoner. Bryterne i Kom i gang er grønne, som i dashbordet.
- Endrer dashbordets knapper seg, lages dashbordklonen og hero-skjermene på nytt (`docs/forside.md`).

## Tekniske feller

- Nav og footer er kopiert inn i hver side. Kjør `node tools/check-nav.mjs` når du rører dem.
- Nettleseren hopper stille over regelen etter en løs `}`. Kjør `node tools/render/css-syntaks.mjs` når du rører CSS.
- Pris og plantekst står også i JSON-LD, `vanlige-sporsmal.html` og `site/llms.txt`.
- Innlogging svarer likt for kjente og ukjente adresser. Ikke la siden avsløre om en konto finnes (`docs/innlogging-kode.md`).
- Forsidens dashbordklon, bookingbilder og Hjørne-bakgrunn er generert. Kjør generatoren, ikke rediger dem (`docs/forside.md`).
- Heroen følger vindushøyden, så `fullPage`-skjermbilder av forsiden blir feil.

---
paths:
  - "tools/render/**"
  - "tools/for-push.mjs"
  - "tools/draft-sjekk.mjs"
---

# Vakter og skjermbilder

Mer om måling og skjermbilder: `tools/render/README.md`.

- **Mock alt:** `page.route('**/api/**', …)`, og la vakta feile hvis noe når `api.trybarberhq.com`. En vellykket onboarding
  sender videre til dashbordet, som da henter på egen hånd.
- En mock skal svare 404 på ruter som ikke finnes i backend. En mock av en død rute holdt plakatvakta grønn mens prod var feil.
- **Profil-mocken** skal ha samme form som backend, med `hasPassword`.
- Bilder med testdata har `TESTDATA-` først i filnavnet, og rapporten sier hva som er ekte.
- **Fang alltid `pageerror`.** Siden kan se riktig ut mens all JS er død.
- «ResizeObserver loop» i WebKit på Tjenester er kjent støy. Ignorer bare akkurat den meldingen.
- Mål synlighet med `checkVisibility()`, ikke `.hidden`. `offsetParent` er alltid `null` på `position:fixed`.
- **Vent på utfallet,** ikke en fast tid, etter trykk og scroll. Fast tid bare når tiden er det som testes.
- Lås tidssone og klokke når testdata lages av «nå».
- Tell bare direkte barn når du måler en rad. Skjulte menyer inni gir falske funn.
- Sideveis overflow er 0 på 320, 375 og 1280. Slår det ut, er det nytt.
- WebKit-vakter kjøres i Docker, siden Windows blokkerer WebKit. Draft med testdata: verten skal være byttet ut i kopien.
  Ikke stol på at service workeren svarer.
- `KJENT_ROD` i `for-push.mjs` skal være tom. En vakt som blir rød uten at endringen har skyld, rettes eller slettes.
- Nye vakter som måler tid, legges i `ALENE`. Nye flater får en regel i `FILREGLER` eller `DASHBORDREGLER`.
- Dashbordet kan ikke logge inn fra en draft, så kopien trenger testdata. Stubben ligger bare i kopien, aldri i repoet.
- Test æøå i nettleseren. PowerShell 5.1 sender dem i feil tegnsett, og `.ps1`-filer må være ren ASCII.

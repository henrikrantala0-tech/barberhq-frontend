# CLAUDE.md — barberhq-frontend

Frontend for BarberHQ (statisk side, deployes til Netlify).
Søsterrepo: barberhq-backend (Railway).

**Backend-repoet er NØSTET på disk.** Git-rota er `C:\Users\henri\Desktop\barberhq-backend\`, men all
kildekode ligger ett nivå ned i `C:\Users\henri\Desktop\barberhq-backend\barberhq-backend\` — `src/`,
`booking-module.cjs`, `fyll.cjs`, malene og backendens egen CLAUDE.md er alle der.
Undermappa er ikke selv en git-rot. **Alle backend-filreferanser i dette dokumentet er
relative til det nøstede nivået**, ikke til git-rota: `src/lib/trial.js` betyr
`C:\Users\henri\Desktop\barberhq-backend\barberhq-backend\src\lib\trial.js`.
(⚠ En UTDATERT kopi uten git ligger på `C:\barberhq-backend\` — snapshot fra 16.06, mangler
hele dashboard/winback-koden. Ikke rediger den; bør slettes/omdøpes. Se «flagg» i chat 04.09.)

## ⚠️ Språk-status (viktig)
- **Bare no/ finnes. sv/, da/ og en/ er SLETTET (03.12.2026)** — de var uoversatte kopier fra juli (gammel fanestruktur,
  noindex). `netlify.toml` (seksjon 2b) 301-er `/sv`, `/da`, `/en` → `/no/`, `/sv/*` osv. → `/no/:splat`, og
  `/en/privacy(.html)` → `/no/personvern(.html)`, alle før `/:slug`; noindex-headerne for mappene er borte. sv/da/en er
  reserverte slugs i backend. Vakt: `node tools/render/sprak-301.mjs` (lokal `netlify dev` mot en mock-backend; kjøres av
  for-push.mjs når netlify.toml endres). ⚠ `netlify dev` gir 403 på katalog-URL-er (`/no/`) med reglene `/no` og `/:slug` —
  prod gjør det ikke (målt på en draft 03.12.2026), så vakta sjekker `/no/index.html`.
- **Norsk (no/) er ALLTID kilden.** Andre språk bygges FRA norsk, HELT TIL SLUTT, når norsk innhold er ferdig.
  Med dem forsvant også den engelske onboardingen (land-velger UK/USA + tidssone, under) og det engelske layout-galleriet —
  begge ligger i git-historikken før slettingen. Avsnittene om en/ lenger ned er historikk.
- v1-oppryddingen er gjort 08.12.2026 (se «Din side v1 er FJERNET» under Designmodell).

### Land + tidssone i site/en/kom-i-gang.html (bygget 27.07, pushet 28.07 — SLETTET med en/ 03.12.2026)
Verifisert på 320/375. **Pushet — ligger sammen med layout-galleriet i `aa7ac98`:**
- **Land-felt** (`#countryPick`, UK/USA, ingen forhåndsvalgt verdi) mellom By og E-post.
  `market` sendes nå fra dette valget, ikke fra språk — `L2M`-mappen er FJERNET i en/.
  no/, sv/, da/ har fortsatt sin egen `L2M`-linje og er urørt.
- **Tidssone-felt** (`#o-tz`, seks IANA-soner) som vises kun ved USA, sendes som `timezone`
  topp-nivå, nullstilles og utelates ved bytte tilbake til UK.
- **City-placeholder** følger landvalget (UK «e.g. London» / USA «e.g. Miami»).
- Payload verifisert med avlyttet fetch: UK ⇒ `market=UK` uten timezone; US ⇒ `market=US` +
  `timezone`; US→UK ⇒ timezone droppet. Validering blokkerer steg 2 ved manglende land og ved
  USA uten tidssone.
- **Backend tar ikke imot dette ennå:** `market='US'` treffer ingen gren, og `timezone` ignoreres
  (tidssone utledes fortsatt av `barbers.market`). Se «Kjent teknisk gjeld».
- Merk: `kom-i-gang.html` har ingen lys variant — sida er hardkodet mørk, ingen
  `prefers-color-scheme`. Lys/mørk-bryteren i steg 2 gjelder kundesida, ikke skjemaet.

## Struktur
- **Publish-rot er `site/`** (satt i netlify.toml `[build] publish = "site"`, commit `04558f9`).
  Alt utenfor `site/` — CLAUDE.md, tools/, docs/, .claude/, assets/, config (og ev. `_utkast/`) — ligger
  strukturelt utenfor prod og kan ikke serveres.
- site/no/ — den eneste språkmappa (sv/, da/, en/ slettet 03.12.2026, 301 til no/ — se Språk-status).
  **Kortform:** `no/` (og i historiske avsnitt `sv/`, `da/`, `en/`) betyr `site/<språk>/`.
- netlify.toml — styrer språk-ruting på Netlify. (`_redirects` er BORTE — rutingen ble
  konsolidert inn i netlify.toml i commit `6c4be83`.)
- **⚠ FAST SJEKK — ny offentlig backend-rute = oppdater Netlify-proxyen.** Backend-ruter serveres via
  proxy-regler i netlify.toml (`/api/*`, `/book/*`, `/avmeld/*`, `/images/*`, `/verv/*`, `/lojalitet/*`
  → `api.trybarberhq.com`, status 200, force, ALLE før `/:slug`). En backend-rute UTEN en slik regel
  treffer Netlifys statiske 404 og når aldri Railway. Dette har bitt oss to ganger 10.09 (`/images/*` for
  crop/bildevelger, `/verv/*`+`/lojalitet/*` for kampanje-landinger). **Legger backend til en ny offentlig
  rute, MÅ en proxy-regel inn her — plassert FØR `/:slug`, ellers sluker ett-segment-slug-regelen den.**
- Hver språkmappe: index.html (landing), kom-i-gang.html (onboarding),
  dashboard.html, + funksjoner/priser/support/logg-inn.html/opprett-passord.html
- **Logo:** `assets/logo/` — master SVG + eksportvarianter (email, social, og).
  Byggpipeline i `tools/logo/`. Favicon er UTSATT (egen enkel-variant forkastet).
  **E-postlogo (side-klar):** plate-variant PNG (mørkt ordmerke på hvit avrundet plate) for å
  overleve Gmail dark mode. Ny R2-fil under NYTT filnavn (ikke overskriv — cache). `_layout.js`
  `LOGO_DARK_URL` + img 194×39.

## Deploy
- Netlify med **Git-integrasjon: auto-deploy fra `main`** (bekreftet live 11.07 —
  push til main går live automatisk, ingen manuell Drop). netlify.toml leses på
  hver build (språk-redirects + API/book-proxy til Railway).
- **Konsekvens:** push til main = umiddelbar prod-deploy. Ingen staging. Verifiser
  FØR push (render-before-commit), for det er ingen mellomstasjon.
- **Credits:** hver deploy koster ~15 credits (tak 1000/mnd). Batch pushes — se Arbeidsregler.
- **Bygg hoppes over når ingenting publisert er endret** (`ignore` i `netlify.toml`, `c54f9b3`): en push som
  bare rører CLAUDE.md, tools/, docs/ o.l. bygger ikke. Endring i `site/` eller `netlify.toml` bygger.
  Grunnlaget er `git diff` mot forrige BYGDE commit, så hoppede pusher samles opp til neste bygg.

## Låste beslutninger (ikke reåpne uten at Henrik ber om det)

- **Pris (ny modell 09.10.2026, backend live `8b521d2`):**
  - **Gratis 0 kr**, ingen kort, ingen tidsfrist. Internt heter planen fortsatt `'basis'`
    (`effective_plan==='basis'`, `erBasis()`), men UI sier ALDRI «Basis». Basis 89 kr kan ikke kjøpes
    lenger — checkout sender alltid `{plan:'vekst'}`.
  - **Vekst 179 kr/mnd eks. mva**, 100 SMS inkludert (påminnelser og rebooking). Overforbruk (1,21 kr/SMS på neste faktura, tak
    400 kr/mnd) er besluttet, men IKKE bygget — Vekst sender i dag uten kvote og faktureres ikke for SMS (backend
    `docs/vekst-kvote-plan.md`). Derfor står 1,21 kr verken på priser.html eller i dashbordet (fjernet 08.12.2026). Unntak:
    vilkar.html har fortsatt avsnittet (vilkårene røres bare når Henrik sier det).
  - **SMS-pakker** på Gratis: 100 = 129 kr / 250 = 279 kr / 500 = 495 kr (0,99 kr/SMS; 499 → 495 besluttet 13.10) (engangskjøp, utløper aldri). Antall/pris kommer fra
    `sms_pakker` i billing-shapen — ALDRI hardkod pakkepriser i frontend.
  - **Ingen prøveperiode for nye barbere.** Markedssidene sier «Ingen kort · Ingen prøveperiode».
    Konto-tilstand 2 («Vekst, prøveperiode», `effective_plan_grunn==='trial_vindu'`) gjelder BARE de
    6 eksisterende kontoene som var i prøveperiode da modellen byttet. Skal stå til de er ute; ikke slett.
  **Historikk (gammel modell, gjelder bare de 6 i prøveperiode):** 30 dagers prøveperiode. Den var
  styrt av **tre** grener i `checkoutTrialParams` (backend `src/lib/trial.js`), verifisert
  12.08 mot koden:
  1. **`trial_start_at` er NULL** → `{ trial_period_days: TRIAL_DAGER }`. Stripe teller selv de
     30 dagene. Dette er veien for den som betaler før hen publiserer.
  2. **`trial_start_at` satt og prøveperioden løper** → `{ trial_end: <unix-sekunder> }`, altså
     barberens EGEN sluttdato (`trial_start_at` + 30 dager), ikke en ny 30-dagersperiode. Verdien
     har et gulv: Stripe krever at `trial_end` ligger minst 48 timer fram (`STRIPE_MIN_TRIAL_MS`),
     så står det mindre igjen, brukes now+48t i stedet.
  3. **`trial_start_at` satt og perioden UTLØPT** → `{}` — ingen trial i det hele tatt, Stripe
     trekker med en gang.
  Konstanter: `TRIAL_DAGER = 30`, `MYK_PERIODE_DAGER = 7` (nåde etter utløp før siden tas ned).
  Nedtakingsdagen er summen av de to og er **aldri skrevet som et tall** i koden — `trialSweep.js`
  regner den ut som `NEDTAKINGSDAGER = TRIAL_DAGER + MYK_PERIODE_DAGER`. Ikke hardkod 37.
- **Marked:** fire land samtidig — NO / SE / DK / UK. Tyskland droppet.
- **Domene:** `trybarberhq.com` + `trybarberhq.no`.
- **Ingen KUNDE-pengestrøm** gjennom plattformen: kunder betaler barberen direkte i salongen,
  betalingsmetoder vises kun som info (`loadPayment`, Tjenester-fanen). ⚠ Barberens ABONNEMENT går
  derimot via Stripe og er LIVE (`loadBilling` → checkout/portal, Vekst 179 kr; SMS-pakker
  via `POST sms-pakke` → Stripe, retur `?sms_pakke=1`, kjøpstype fra `kjop` i sync-svaret) — ikke bland
  de to. «Ingen pengestrøm» gjaldt aldri abonnementet.
- **Stripe Connect Express** utsatt til depositum/no-show-funksjon bygges.
  Penger skal ALDRI gå via Henriks konto — hver barber egen mottaker.
- **Kalender:** dashbord er master. Enveis push til Google Calendar (OAuth)
  etter levering. Aldri toveis sync (CASA-verifisering er fellen).
  Aldri be om API-nøkler i skjema.
- **Bilder i onboarding:** primært concierge (Henrik henter fra Instagram) +
  dashboard-opplasting. Dashbordet MÅ ha bildeopplasting fra dag én.
- **Anti-marketplace** er kjernedifferensiator — aldri funksjoner som
  eksponerer barberens kunder for konkurrenter. Aldri marketplace.
- **Ingen falsk social proof** — null kunder nå; alle påstander må være ærlige.
- **Font:** valg fjernet fra onboarding (alle får Fraunces). Font velges i
  dashbordet etterpå.
- **Designmodell — LÅST 19.10.2026 (erstatter «Design er låst: 6 paletter, 4 layouter»):**
  - **Din side v1 er FJERNET fra frontend (08.12.2026; backend bekreftet 31 av 31 barbere på `sidemal='v2'`, ingen v1/NULL).**
    Borte: v1-markupen i `#design` (Profil/Bilder/Design-trekkspillene, palett/layout/font-velgeren, HSV-velgeren,
    `GET /api/dashboard/preview?…`-forhåndsvisningen, slot-visningen og bildevarselet, fokus-baren «Utforsk dashbordet»,
    idéboksen), «Fullfør siden»-pillen/sjekklista, `erV2()`/`body.sm-v1`, `site/no/palett.js` og
    `preview-tjenester.html`, og vaktene bildevarsel, dinside, palett-modus, profil-telefon, profil-lengde og sjekkliste-layout.
    Dashbordet greiner ikke lenger på `sidemal`: `DinSideV2.billing` setter alltid `body.sm-v2` (= «billing kjent»), også
    uten feltet. Beholdt (brukes av v2): crop-modalen (`_openCropModal`, `DinSideV2.stageCrop`), fokusmodus (= oppsettet),
    `loadProfil`/`_lagretProfil` (Konto → Navn). Vakt: `tools/render/v1-vakt.mjs` (statisk, ALLTID i for-push). Avsnittene
    om Design-fanen, preview, palett-konsistens, slots/bildevarsel og sjekklista lenger ned er HISTORIKK.
  - **v2 (ny, bak `barbers.sidemal='v2'` i backend):** ÉN fast mal. Fonten påvirker KUN sjappenavnet
    (Inter ellers). Aksent blå `#0071E3` / gull `#B08C32` / rød `#C81E1E` / egen; lys/mørk. Ingen layout,
    ingen hero. «Din side» blir fire steg: Profil → Utseende → Bilder → Kontakt, «Se siden» hele veien.
    **Autolagring (Henrik 12.11.2026, erstatter «Lagre endringer gjør alt live»):** hver endring lagres med en
    gang (tekst etter ~1 s pause / når feltet forlates, telefon når feltet forlates, fargevelger når man slipper,
    font/aksent/bakgrunn straks, hver bildehandling for seg; det som gjenstår sendes når appen går i bakgrunnen).
    Feltene via `PUT /din-side` med bare det endrede — publiserer ALDRI. «Lagre endringer» er BORTE. Live side:
    ingen lagreknapp. Side som ikke er live: siste steg har én knapp, «Publiser siden» (`POST /din-side/lagre`
    `publiser:true`; backendens krav-sjekk og melding). Statuslinja: «Lagrer …» / «Lagret ✓» ca. 2 s og tones ut /
    feil står til de er løst; på mobil (live side) fast rett over bunn-navet. Forkast-dialog bare når en lagring
    har feilet. Ingen sjekkliste-sperre. Mobil først; render 320/375/402/1280. Egen farge med knappkontrast under
    3,0 → varsel, lagring tillatt. Render: `tools/render/dinside-v2-autolagring.mjs` + `dinside-v2.mjs`.
  - **Nye barbere får ALLTID v2** (backend `61cc558`, 23.10.2026): `startverdierForNyBarber()` gir `sidemal:'v2'`,
    og kolonne-defaulten er `'v2'` (migrasjon 087). «Nye får v1 til Grand Barber er godkjent» gjelder ikke lenger.
  - **Ingen «Lagre endringer» i v2** — autolagring (over) har erstattet den. Ikke skriv «Lagre endringer» i markedstekst
    eller hjelpetekst, heller ikke i kode-kommentarer (de tre siste ble rettet 18.11).
- **Oversikt = uke-rekord-akse; Vekst = måned-rekord-akse.** Persentil + progress-bar bor
  på Oversikt og er UKE-relative (måned har for få datapunkter for meningsfull persentil;
  uke-jakt gir hyppigere motivasjon). «Beste måned» (+ gullstolpe-på-rekord-måned) hører til
  Vekst — ÉN rekord-akse per flate, ikke doble.
- **Stolpene = grafstil (LÅST 04.12.2026, erstatter «colorForRatio relativt til beste stolpe» og «myk 3D G»).** Barberen velger
  Gradient (standard), Kontur eller Enkel i Konto → Utseende → Grafstil (`barbers.grafstil`); gjelder Oversikt og Vekst.
  Toppen av gradienten: Oversikt = MEDIANEN av de fem beste dagene siste 90 dager (/stats daily[]; høyden skaleres til visningen),
  Vekst = beste måned i visningen. Fortsatt «deg-mot-deg-selv»: ingen absolutt skala. Detaljer: «Oversikt-diagram» under.
- **Attribusjon = definisjon A (utfallsbasert), ikke B (handlingsbasert).** Manuell
  vinn-tilbake-DM utenfor systemet kan ikke trackes; A observerer kun UTFALL (kom tilbake),
  lover ikke at verktøyet gjorde det. Framing MÅ matche: vekk fra «Drevet av / slik ble stolen
  fylt» (antyder verktøy-bragd) → ærlige utfalls-titler.
- **Attribusjons-prioritet:** vervet > recovery > rebooking; hver booking i én kategori (sum er sann).

## Arbeidsregler (Henriks preferanser)

- **Arbeidsspråk: uformell norsk.**
- **Planlegg før bygging** — Henrik krever detaljert seksjon-for-seksjon-plan
  før kode skrives. Ikke hopp rett til implementasjon på større oppgaver.
- **Rot-årsak-fikser** — overflate-patcher avvises. Finn og fiks underliggende
  årsak.
- **Boot before push:** enhver backend-endring verifiseres lokalt FØR push —
  minimum `node --check` på alle endrede `.js`/`.cjs`-filer. En parse-feil i én
  route-fil tar ned hele serveren (Railway starter aldri forbi `import`-fasen).
  Brent oss 2026-07-09: `SyntaxError: Identifier 'totalMin' has already been declared`
  i bookings.js krasjet prod i ~7 min før det ble oppdaget.
- **Render før deploy** når det gjelder visuelle endringer. Playwright
  (Chromium, `device_scale_factor=2`). Fonter (Fraunces/Inter variable TTF)
  fra `raw.githubusercontent.com/google/fonts`.
- **⚠ Tidsfelt (`input[type=time]`/`date`) sjekkes ALLTID på ekte iPhone via en Netlify draft-URL før commit.**
  Playwright-WebKit viser IKKE iOS sine native kontroller (minimumsbredde, plassering av verdien) — 26.11.2026 var
  alle render-testene grønne mens Til-feltet gikk ut av arket på Henriks iPhone. Draft: kopi av `site/` i scratchpad →
  `netlify deploy --no-build --dir <kopi>` (aldri `--prod`; `--no-build` bruker ingen byggekreditter). Dashbordet kan
  ikke logge inn fra draft-origin (CORS-porten + iOS ITP), så kopien får et fetch-stub først i `<head>` som svarer
  ALLE `/api/`-kall med testdata — stubben ligger bare i kopien, aldri i repoet. Verifiser lokalt at 0 kall når
  `api.trybarberhq.com` før opplasting. Ingen commit/push før Henrik har godkjent på telefonen.
- **⚠ Playwright-tester og drafter skal ALDRI sende skjema eller skrivende kall (POST/PUT/PATCH/
  DELETE) mot prod-API-et (`api.trybarberhq.com`).** Bruk `page.route`-mock. Brent oss: autofyll-
  diagnosen (`booking-inspect.mjs`) drev den LIVE grand-barber-bookingsida uten mock og klikket seg
  gjennom wizarden → **opprettet en ekte ordre i prod**. Regler: (1) mock et **catch-all** —
  `await page.route('**/api/**', …)` — ikke bare det ene endepunktet, og fulfill/abort eksplisitt;
  (2) **gjelder også kall etter en suksess-redirect** (mocket `/api/onboarding`-suksess redirecter til
  `/no/dashboard.html`, som da fyrer umockede kryss-origin GET-er mot prod → CORS/500); (3) skal du bare
  teste innsendingen, hindre selve redirecten (mock uten `slug`, eller stub `window.location`) så
  dashbordet aldri lastes; (4) verifiser at INGEN request går til `api.trybarberhq.com`. Leser er også
  helst mock; **skriv er absolutt forbudt.** Draft (`--no-build`) serverer statiske filer, men JS-en
  der treffer samme prod-API — samme regel gjelder når du klikker rundt i en draft.
- **Valider base64/bilder** etter fil-endringer som rører bilder
  (PNG-sig `8950`, JPEG-sig `ffd8`).
- **⚠ FØR HVER PUSH (Henrik 03.12.2026): `node tools/for-push.mjs` — rødt betyr ingen push.** Kjører vaktene som går på
  tvers av fanene ALLTID (`css-syntaks`, `bunn-nav`, `lukk-x`, `nav-prikk`, `mobil-gjennomgang`; `check-nav` når en
  markedsside er endret) + vaktene for det som er endret (Din side-filer, endrede vakter/fixturer, og fanene de endrede
  linjene i `dashboard.html` hører til — tabellen står i scriptet). Kjøres mot NØYAKTIG det som pushes (arbeidstre av HEAD i
  `../barberhq-frontend-for-push`, fjernes etterpå), så ucommittede prototyper er ikke med. 4 vakter om gangen (`--parallell N`;
  vaktene bruker port 0 og hver sin `.render-ut/<navn>`), de lengste først; vakter som MÅLER TID og vakter med fast port går
  alene til slutt (`ALENE`). `--vis` lister vaktene uten å kjøre, `--med a,b` legger til. `KJENT_ROD` (røde fra før, tas ikke
  med) skal være tom — en vakt som blir rød uten at endringen har skyld, rettes til å teste det som finnes nå, eller slettes.
  Grunn: `e08d3a6` ble pushet uten `bunn-nav` og la 96 px tom luft over bunnmenyen på publisert Din side i prod.
  **WebKit-vaktene går i Docker (16.12.2026):** vakter som importerer `webkit` fra playwright kjøres hele i
  `mcr.microsoft.com/playwright:v<versjon i node_modules>-jammy` (Linux, Europe/Oslo, backend montert skrivebeskyttet, `node_modules`
  i volumet `bhq-fe-nm`). Smart App Control blokkerer filer i Playwrights WebKit på Windows, og dommen skifter fra dag til dag
  (16.12: `WebKit2.dll`). **Docker Desktop må kjøre**, ellers blir de vaktene røde. Én vakt for hånd: se `dockerArg` i `for-push.mjs`.
  Vakter med testdata laget av klokka låser tidssonen selv (`process.env.TZ` + `timezoneId`), se `dialoger.mjs`.
  **Vakter venter på UTFALLET, ikke en fast tid, etter trykk og scroll (18.12.2026).** `forside` og `forside-seksjon3` ble røde med
  fire vakter samtidig: de ventet 0,5–2,6 s og sjekket så at avspilleren gikk — siden gjorde det riktige, bare senere når maskinen var
  opptatt. Bruk `waitForFunction`/`vent()` på tilstanden sjekken skal se, med romslig grense (hjelperne `vent`, `stille`, `tegnet`,
  `inngangFerdig`, `bilderLastet` i `tools/render/fixtures/forside-felles.mjs`). Fast tid bare når tiden ER det som testes.
- **CSS-vakt før commit som rører CSS:** kjør `node tools/render/css-syntaks.mjs` (alle CSS-filer under `site/` + `<style>` i
  `site/no/*.html`). Nettleseren melder ALDRI fra om en løs `}` — den hopper stille over neste regel. Skjedde i `f8ec896`: en
  rest etter et maskinelt bytte tok stilen fra ingressen i Din side. Vakta feiler ved løs `}`, `{` som ikke lukkes, og kommentar/
  streng som ikke avsluttes; `node tools/render/css-syntaks.mjs <ref>` sjekker en commit.
- **Nav-vakt før commit som rører nav eller footer:** kjør `node tools/check-nav.mjs`.
  Nav + footer er kopiert inn i hver markedsside (ingen delt kilde uten byggesteg), så en
  lenke lagt til noen sider og glemt andre gir stille drift (skjedde med «Vanlige spørsmål»).
  Vakta feiler (exit 1) hvis `.nav-links`, `.nav-panel` eller footeren har ulike lenker
  (tekst + href) på tvers av mal-sidene.
- **Aldri `scroll-behavior:smooth` på sider med ScrollTrigger.** Det knekker `refresh()`-målingen:
  ScrollTrigger setter `scrollTop=0` for å måle, men smooth animerer scrollen i stedet for å hoppe,
  så målingen skjer mens scrollen står midt i scenen → trigger-start blir negativ og pinnen låser seg
  (stuck pin ved topp, tittel/nav ligger oppå hero). Utløses av resize / DevTools / zoom / rotasjon
  midt i scenen. Fjernet i `site/no/funksjoner.html` (`a09f09d`). Smooth anker-scroll gjøres via GSAP
  ScrollToPlugin, ikke CSS. **⚠ Ved portering av ks-scenen (ScrollTrigger) til sv/da/en: slett
  `html{scroll-behavior:smooth}` der også** — kommentaren i no/-fila følger ikke med i oversettelsen.
- **asyncRoute på alle nye async ruter** — bruk `asyncRoute` fra
  `src/lib/asyncRoute.js` på alle nye async Express-ruter. Wrapper ruter
  unhandled rejections til error-middleware → 500-respons og logg, uten å ta
  ned prosessen. `process.on('unhandledRejection')` i server.js er kun siste
  skanse — primærforsvaret er asyncRoute + try/catch per rute.
- **Screenshot-godkjenning:** Code viser Playwright-bildene og STOPPER for Henriks
  godkjenning før commit — self-rapportering ("ser bra ut") er ikke godkjenning.
- **Typografiskala (ASPIRASJONELL — en retning, ikke en gjeldende regel):** skalaen
  `--fs-title/section/body/small/micro` + `--fw-bold/medium/regular` finnes, men er IKKE innført i
  frontendens egne sider — de bruker løse `px`. De eneste `--fs-`-treffene i frontend ligger i
  produktvisnings-klonen (`site/no/index.html` `#produkt .pv-book`) og er backend-arv fra
  booking-modulens CSS, ikke frontendens eget system (`dashboard.html` sier eksplisitt at den ikke
  bruker skalaen). Ønsket retning ved nye flater, men ikke håndhevet i dag.
- Når Henrik sier "ferdig med saken" er beslutningen låst — gå videre.
- Push tilbake ærlig på dårlige idéer, men respekter låste beslutninger.
- **Batch pushes (Netlify-credits):** auto-deploy koster ~15 credits/deploy, tak 1000/mnd.
  67 deploys på én dag (11.07) sprengte kvoten → hele siten 503 «usage_exceeded». Samle flere
  fikser per commit, verifiser lokalt (Playwright), push sjeldnere/større.
- **Dashboard-preview testes med «Disable cache» PÅ** — ellers gir browser-cache falske
  «bug»-spøkelser (layout-preview-«buggen» 11.07 var ren cache, ikke kode).
- **Test norsk tekst (æøå) via nettleser, ikke PowerShell.** PowerShell (Invoke-RestMethod/
  curl.exe) sender request-body i feil charset → æøå blir � på serveren. Koden er UTF-8-ren
  (verifisert 11.07); fella er PS-konsollen.
- **Railway shell:** engangs-scripts må ha `.cjs`-endelse (package.json er `type:module`) og
  ligge i `/app` (ikke `/tmp`) for å finne `pg`-modulen.
- **Alle gjøremål står i C:\Users\henri\Desktop\barberhq-plan\PLAN.md — les den ved /oppstart før
  frontend-arbeid prioriteres.**
- **ÉN Code-sesjon per repo.** To sesjoner på samme repo deler arbeidstre og kan committe
  hverandres endringer. Skjedde 6. august: en parallell sesjon committet endringer den ikke
  hadde skrevet (`46b3940` og `ecacf83` i backend-repoet). Det gikk bra den gangen fordi begge
  dro i samme retning — men `git add -A` fra én sesjon sveiper med seg halvferdig arbeid fra
  den andre, og to pusher kan kollidere. Startup-scriptet `C:\start.ps1` åpner én terminal per
  repo. **Blir det flere, steng dem.**
- **Bakgrunnsprosesser (Henrik 21.12.2026):** start lokale servere, Docker-containere, watchere og lange kjøringer i bakgrunnen
  BARE når oppgaven trenger dem akkurat da, og stopp dem selv før rapporten leveres (også arbeidstrær og containere fra for-push).
  Ingen timere som venter på et klokkeslett. Rapporten sier kort hva som kjørte og hvor lenge, og at det er stoppet. Maskinen gikk
  nesten tom for minne natt til 21.12.2026 med flere Docker-vakter og servere i gang samtidig.

**Arbeidslogger hører ikke hjemme i CLAUDE.md. Bruk git-historikk.**

## site/no/funksjoner.html — «Din egen side» (v2) + avslutning (18.11.2026)
- **Scenen `#dineegenside`** viser v2: fire steg Profil → Utseende → Bilder → Kontakt på ÉN pin, ren krysstoning (scrub).
  Hvert steg = ekte dashbord-skjermbilde (`images/ds2-dash-*.webp`, tegnet fra `dinside-v2.js` med mocket API og Grand
  Barbers prod-data) + ekte bookingside-skjermbilde fra prod (`images/ds2-side-*.webp`, kun GET). Ingen layouter/stiler/paletter.
- **Utseende-steget toner blå → gull → rød** (begge rammene, `.des-lag`, styrt av desTick — pinnen er ikke lengre; reduced-motion:
  gull). Bookingbildene er prod-siden med backendens EGNE `v2Tokens()` lagt på `:root` (alle variablene: `--accent`,
  `--accent-ink`, `--accent-text`, `--accent-soft` …). ⚠ Aksenten kan IKKE byttes ved å sette én variabel: `v2-css.cjs` avleder
  knappetekst (kontrast), lesbar tekstfarge (≥ 4,5) og blandingsflate på serveren — bruk alltid hele `v2Tokens().vars`.
- **Pinnen er så høy som innholdet** og sentreres i synsfeltet (`startPx`). Tidligere var den 100vh med kortere innhold →
  restplassen ble liggende over «Klar for din egen side?» når pinnen slapp. `margin-top:12vh` på scenen er fjernet (den la seg
  oppå den tomme bunnen i Kjernefunksjoner-pinnen).
- **CTA-en vokser** 0,85 → 1 (opacity 0,55 → 1) fra seksjonens topp når bunnen av synsfeltet til den står midt i skjermen:
  egen passiv scroll-lytter + rAF, bare transform/opacity, måler mot `visualViewport` (iOS Safari). Reduced-motion: ingenting.
  Toppavstand = vanlig seksjonsavstand (56/48). Knappen 17,5 px / 18×44.
- Vakt: `node tools/render/funksjoner-v2.mjs` (steg, tekster, bilder lastet, aksentlagene, pin i synsfeltet, tomrom, CTA-skala,
  reduced-motion).

- **Verving-demoen (`#dVe`) følger produktet (10.12.2026):** meldingen = dashbordets videresend-linje (`VERV_VIDERE`), lenka `?ref=<kode>`,
  valgene = `#vervRecipient` med ledeteksten «Hvem får rabatt?», banneret = bookingsidens «Du er invitert — −N % velkomstrabatt på ditt
  første klipp» (backend `referralBannerHtml`). «Hvem får rabatt?» + knappene står UNDER navnene (viewBox 460×280, 14.12.2026 — på
  y 212 havnet ledeteksten på linje med «Deler lenken»/«Booker første time»). Vakt: `node tools/render/verving-demo.mjs` (statisk del: rød
  når dashbordet endres uten demoen; nettleserdel 320/375: tekst inne i boblene/knappene, ingen overlapp).

## site/no/funksjoner.html — utjevning og ytelse (18.11.2026)
- **Utjevning:** alle ScrollTrigger-scener har `scrub:0.6`. Kjernefunksjoner: `frame()` leser den UTJEVNEDE tidslinja
  (`tl.eventCallback('onUpdate', frame)`); Din side og J-kroken bruker proxy-tweens (`desP`, `reise`) som ScrollTrigger tar myk.
  CTA-en lerper (τ 110 ms) mot målet. `PinInit.snapp()` setter all utjevning rett på målet etter refresh (reload midt i siden
  skal ikke «fly»). Testene bruker samme `PinInit.snapp()` etter hopp; J-krok-landingen måles etter EKTE innsvinging (< 0,3 px).
- **J-kroken:** banen er uendret, bare utjevnet. Til dokk først når den utjevnede verdien er 0, og startpunktet følger hero-plassen
  bare når man har scrollet tilbake over overgangen — ellers hopper telefonen mellom bane og hero-plass. ÉN betingelse for hvem
  som eier skjermene: `landet()` (reisen helt fram). I det reisen lander, tegner driveren også `#ksBook` (`bookSkjerm`) — ellers
  avhenger utfallet av om tidslinja eller reisen oppdaterte sist.
- **Lenis** (`lenis@1.1.20`): KUN desktop (`hover:hover` + `pointer:fine`), aldri touch, aldri reduced-motion. `lenis.on('scroll',
  ScrollTrigger.update)` + `gsap.ticker`. Programmatisk rulling via `window.bhqRullTil(y)`. ⚠ Lenis' egen `scrollTo` klemmer mot
  en sidehøyde den måler asynkront (før pin-spacerne) — bruk nativ `scrollTo` + `lenis.resize()` når siden nettopp er bygget.
- **Ankerlenke inn til siden (`#dineegenside`):** scenene er `display:none` til de er bygget og pinnene endrer layouten, så
  nettleserens hopp ved lasting treffer feil. PinInit hopper selv etter HVER refresh (også ved `load`) til brukeren scroller.
- **Skjermene i telefonen:** `content-visibility:hidden` når en skjerm er helt utenfor (`skjermSynlighet`), `will-change` bare mens
  den glir. Målt: J-krok-overgangen (absolute → fixed) bygde layout for hele telefonen (822 av 1287 objekter) — 175 → 73 ms @4×.
  Les ALDRI `gsap.getProperty(el,'opacity')` per bilde på et element GSAP ikke har satt (faller til getComputedStyle = tvungen stil).
- **Skriv bare når verdien er endret** i scene-tikkene (`sv()` i Kjernefunksjoner): `textContent`/`setAttribute` hvert bilde ga
  layout + maling i Få kunder tilbake (maling 340 → 111 ms, layout 106 → 33 ms @4×, 1280).
- **Din side-bildene:** `srcset` 390w/780w (`ds2-*-390.webp`), forhåndsdekodet (`decode()`) 1,5 skjermhøyder før scenen.
- **CTA-en:** geometrien bufres (refresh/resize); ingen `getBoundingClientRect` i rAF.
- Profilering: engangsskript i scratchpad (Chrome-sporing, CPU 4×, jevn scroll, per scene). Tall i commit-meldingen.

## site/no/funksjoner.html — Kjernefunksjoner-scenen (18.11.2026)
- **Selvbooking-telefonen (`#ksBook`) er v2-bookingen**, GENERERT fra den ekte prod-siden: `node tools/klon/funksjoner.mjs --skriv`
  scoper sidens egen `<style>` til `.ks-scene .v2b` og skriver CSS + markup mellom `KS-V2BOOK-*`-markørene. Ikke rediger der.
  Byggeskriptet vurderer `@media` ved 390 px (telefon), regner vw/dvh om til px, dropper @font-face/@keyframes og regler som
  ikke treffer klonen (basis-selektor, pseudo strippet), og avbryter ved viewport-enheter/`position:fixed` igjen. Kilden (prod,
  kun GET, stoppet før Opplysninger) ligger i `tools/klon/kilde/funksjoner/`. Klonens egne regler står ETTER markørene (390-skala,
  toppinnrykk for statuslinja, steg 1/2 i samme celle, aktiv knapp oppå den deaktiverte, klipp under statuslinja).
- **To scener** (Henrik 18.11), drevet av `v2bTick(t)` i `frame()` som ren funksjon av t: scene 1 Velg tjeneste (Skinfade + Skjegg),
  «Velg dato og tid →» trykkes t8–10 · sideskifte t10–14 (hele siden tones kort ut/inn, scrollposisjonen settes mens den er ute) ·
  scene 2 Dato og tid i FAST scrollposisjon (nederste uker, klokkeslett og knapp i skjermen): fredagen t16 (klokkeslettene kommer,
  som på den ekte siden), 11:00 t23, «Opplysninger →» aktiv t27, trykk t33. INGEN scrolling inne i telefonen. Ferdig før t40.
- **Klokkeslettene settes av bygg.mjs** (kildens egen `button.time` klonet for hver tid, 11:00 valgt) — SMS-påminnelsen sier
  «kl 11:00» og «Grand barber» (navnet slik prod skriver det). Statuslinja er hvit hele veien (alle fire skjermene er mørke).
- **Skjermeiere i J-kroken:** før landing (`scrollY ≤ st.start`) setter reise-driveren `#ksHero`/`#ksBook` ut fra banen; etter
  landing holder driveren `#ksHero` landet og `bookSkjerm(t)` i `frame()` eier `#ksBook` (ut t41–49). Samme betingelse begge
  steder. Før (til 18.11) satte reisen skjermene bare fram til landing → reload/hopp midt i scenen lot hero-kalenderen stå.
  Vakta laster siden på nytt og hopper midt i scenen (t20/t60, 375/1280).
- **Kalenderen følger dashbordet** (byggCal): «I dag» (når valgt dag ≠ i dag) + «+» (Legg til booking) i topplinja, datoknapp
  «Fredag 20. nov», dagsoverskrift blå bare for i dag, blokktid start–slutt.
- **Pinnen = innholdets høyde, sentrert** (`ksPinTopp`), tittelen i flyten på alle bredder. J-krok-landingen (`measureTravel →
  targetCy`) bruker SAMME `ksPinTopp()` — endres pin-starten, MÅ landingen følge. Målt etter: tittel → telefon 24 px på desktop
  (var 137 px @1920×1080, 317 px @2560×1440); landing ≤ 0,3 px på 320–2560.
- **«Få kunder tilbake»-diagrammene er forankret til telefonplassen** (`.ks-phonewrap`) og skaleres ned til den (`--dia-s`, `fitDia`
  ved hver refresh). Før stakk Vinn tilbake-kortet 12 px inn i stegteksten @320×568.
- **Gjenstående synlig luft** under «Få kunder tilbake» på desktop (~210 px): kortet står midt i telefonens plass (614 px høy),
  og den tomme halvdelen under kortet er resten — ikke død plass i pinnen (vakta sjekker at pinnen ikke har noen).
- Vakt: `node tools/render/funksjoner-ks.mjs` (tilstandene, klonen mot den ekte siden — beregnede stiler, 37 elementer —, kalenderen,
  landing, pin, tomrom, diagram-overlapp).

## site/no/index.html — NY FORSIDE (08.12.2026)
Bygget i et utkast (`_utkast/hero-varianter/`, slettet 08.12.2026 — git-historikken til og med `3c81a00`) og flyttet til `site/`. Full oversikt over filer, generatorer og vakter: `docs/forside.md`.
- **Fem seksjoner:** hero `#top` («Flere kunder. Mindre styr.», tre mobiler) → `#problem` → `#produkt` («Alt du trenger!», tre
  animerte mobiler) → `#vekst` («Bygd for å fylle stolen.») → `#slutt` («Lag bookingsiden din i dag.») → footer.
- **Låst:** halv mobil under 700 px, inngang på PC, Hjørne-bakgrunnen med «aktivt panel» fra 1000 px, alle knapper hvite (blått
  bare på «Mindre styr.», hakene og fokusringen #4d8bff). Småteksten under knappene er «Ingen kort · Gratis uten tidsgrense».
- **Filene** ligger i `site/no/forside/`. Dashbordklonen og bookingbildene i seksjon 3 er GENERERT av produktet
  (`tools/forside/dashklon.mjs`, `tools/forside/booking-bilder.mjs`); `tools/render/forside-klon.mjs` blir rød når produktet
  endres uten at forsiden følger etter. Heroens tre skjermbilder er ikke dekket av en vakt.
- **Menyknappen:** utlogget er den skjult øverst (hero-knappen er den ene «Kom i gang»-knappen). Innlogget står «Mitt dashbord»
  synlig hele tiden. Eneste API-kall fra siden er `GET /api/dashboard/session`.
- **Ankeret `funksjoner.html#fa-kunder-tilbake`** (fra «Se alle funksjoner»): med scenen bygget hopper PinInit til posisjonen
  scenen regner ut av ScrollTrigger-en (t 118 av 207), og scenen tar id-en av anker-elementet — ellers gjør WebKit sitt eget hopp
  etterpå og vinner. Uten scenen lander man på `#fkFallback`. Vakt: `tools/render/funksjoner-anker.mjs`.
- **⚠ Helsidebilder (`fullPage`) i Playwright** gjør vinduet like høyt som siden et øyeblikk. Heroen følger vindushøyden, så alt
  under flytter seg og et utsnitt lenger ned treffer feil sted. Gjør vinduet høyt nok og fotografer i vinduet.
- **Uavklart:** profilbildet til Grand Barber i skjermbildene er en Unsplash-plassholder, og opphavet til avslutningsbildet
  (barberen med «GC»-logo) er ikke dokumentert (originalen: `tools/forside/kilde/barber-original.jpg`). Begge står i PLAN.md under Utsatt.
- Vaktene for den gamle forsiden, `tools/klon/forside*.mjs`, hero-videoene og forsidens utkast er slettet 08.12.2026 (git-historikken til og med `3c81a00`).
  **Avsnittene under om index.html (seksjonsrekkefølge, klonene, produktvisningen, «kjente fikser») gjelder den GAMLE forsiden og er historikk.**

## site/no/index.html — seksjonsrekkefølge (låst 26.06) — HISTORIKK, gjelder den gamle forsiden
1. Hero (`#top`)
2. Produktvisning (`.pv-section` — fra et seksjonsutkast, slettet 08.12.2026)
3. Selvbooking (`#selvbooking`)
4. Vekst-intro (`#vekst`) → Rebooking (`#rebooking`) → Verving (`#verving`)
5. Avsluttende CTA (`.final-cta`)
Mangler (skrives separat): Problemet (#2), Din side/anti-marketplace (#5), Prøv gratis 30d (#7).
sv/, da/, en/ følger ikke denne rekkefølgen ennå — gjøres i oversettelses-jobben.

## Klonene av v2-bookingsiden — ÉN motor (04.12.2026)
- **Klonen bygges av `tools/klon/v2klon.mjs`** (Henrik 04.12.2026: «bare én type klone»): funksjoner.html (`tools/klon/funksjoner.mjs`,
  `.ks-scene .v2b`, 390×848, id-er prefikset `ksv2-`). Forsidens klon (`tools/klon/forside.mjs`) er slettet 08.12.2026: den nye
  forsiden viser bookingsiden som skjermbilder (`tools/forside/booking-bilder.mjs`, se `docs/forside.md`).
  Metoden: kilde = den ekte v2-siden lagret som HTML i `tools/klon/kilde/<mål>/`; målets markup-funksjon + supermengde;
  sidens `<style>` scopet (basis-selektor, @media ved designbredden, vw/vh → px); vakter mot viewport-enheter/`position:fixed`;
  skrives mellom `KS-V2BOOK-*` med telling før skriving. Ikke rediger mellom markørene.

## site/no/index.html — kjente fikser og tilstand (02.07)
- **Telefon-mockup tastatur (02.07):** Delt tastatur i `.rbscope` og `.vvscope`
  var 210px og klippet knappene "Klikk her"/"Levert" (rebooking) og "Del min link"
  (verving). Fiks: `.keyboard` height 210→150px, padding `8px 4px 24px`→`6px 4px 14px`,
  `.msg-input` bottom 218→158px — i begge scopes. GJELDER KUN no/ — sv/da/en tas i
  oversettelsesfasen.
- **⚠ Klonet CSS: `vw/vh/vmin/vmax` og `@media` er begge VIEWPORT-baserte og meningsløse i
  en fastbreddet klon.** Produktvisningen i `site/no/index.html` kloner dashbordet og
  bookingsida inn i containere med fast designbredde. Alt som løses mot viewporten løses da
  mot LANDINGSSIDAS viewport, ikke mot containeren — og gir feil layout uten å feile.
  Begge har brent oss:
  - `@media`: kollapset dashbordets nav til tre faner på en 320px skjerm selv om containeren
    var 780px bred. Løsning: strippes i scoping-steget.
  - `vw`: `.cover h1{font-size:clamp(38px,11vw,54px)}` valgte TAKET (54px) fordi 11vw av
    1280px = 141px, der produktet på 320px viewport velger GULVET (38px). Tittelen brakk til
    to linjer der produktet holder én. Løsning: regnes om til px mot designbredden i
    scoping-steget, med teller og en vakt som feiler hvis noe gjenstår.
  - `position:fixed` er den TREDJE, og den mest lumske: den forankres til viewporten —
    MED MINDRE en forfar har `transform`/`filter`/`will-change`, som da blir containing
    block. Klonen har begge deler, så hvilken det blir avhenger av hvor en transform
    tilfeldigvis står. Bookingmodulen bruker fixed på `.sheet`, `.see-float` og
    `.cover-manage-link`. Målt: arket ble en grå flate på størrelse med hele sida, og
    CTA-en havnet 52px UNDER telefonskjermen. Løsning (`site/no/index.html`, under
    «Klonet CSS slutter her»): `.sheet` nøytraliseres til `position:static`, og de to
    andre til `absolute` mot en `.pv-scale` som er pinnet med `position:absolute;top:0;left:0`.
    Forankringen gjøres EKSPLISITT i stedet for å gjettes.
  **Nøytraliseringer skal kun rette LAYOUT, aldri legge til spacing.** Mine la på 20px
  padding på `.cover` (kilden har `padding:56px 0 120px` — null horisontalt, innrykket
  kommer fra `h1{margin:0 28px}`) og 20px i `.sheet-inner` der kilden har 24px. Til sammen
  86px mindre plass til tittelen enn produktet gir.
- **Produktfunn: `.cover h1` slutter å krympe under ~345px viewport.**
  `clamp(38px,11vw,54px)` har 38px som absolutt gulv, og h1 får 264px (320 − 2×28 margin).
  Målt ved 38px/−0.03em i Plus Jakarta Sans 600: «Grand Barber» (12 tegn) = 231px,
  «Barber Studio» (13) = 236px — begge passer. «Oslo Barbershop» (15) = 291px brekker.
  Grensen er tegnbredde, ikke antall: 8 tegn i bredeste bokstav (M), 11 i smaleste (n),
  ~13–14 i typisk blandet tekst. **Barbernavn over ~14 tegn brekker til to linjer på 320px.**
  Egen jobb: vurder maks-lengde på shop-navn i onboarding-skjemaet.
- **⚠ Maskinell CSS-scoping: kildens ROTELEMENTER må mappes til klonens rot, og landingssidas
  egne klassenavn må nøytraliseres.** To feil med samme symptom (nav/innhold grått bak en svart
  header i dashbord-klonen), begge funnet 09.08 ved å måle `getComputedStyle` mot kilden — de var
  usynlige på øyemål fordi resultatet bare så «litt annerledes» ut:
  1. `:root`, `html` OG `body` er alle klonens rot. Ble `body` glemt, havnet kildens
     `body{background:var(--bg)}` på `#produkt .pv-dash body` — en selektor som aldri kan treffe.
     **Variablene kom inn, så `--bg` målte riktig; det var deklarasjonen som forsvant.** Klonen ble
     gjennomsiktig og kortets eget `.brw{background:#141414}` lyste gjennom.
  2. Klonen arver klassenavn fra kilden, og landingssida har egne uscopede regler for noen av dem
     (`wrap`, `nav`, `logo`). `.nav{background:rgba(10,10,10,.72);backdrop-filter:blur(14px)}` la seg
     oppå klonen — en stil som ikke finnes i `dashboard.html` i det hele tatt. `.bygg-dash2.mjs` har
     nå en **kollisjonsvakt**: landingssidas CSS lastes mot klon-markupen, og for hver regel som
     treffer tilbakestilles nøyaktig de egenskapene den deklarerer, med `revert`, plassert FØR de
     klonede reglene. Lista regnes ut ved hver bygging — ikke hardkod den.
- **⚠ Maskinell CSS-utvelgelse og PSEUDO-ELEMENTER: `querySelectorAll` KASTER på
  `::before`/`::after`, og en try/catch som setter «treff=false» dropper dem stille.**
  Utvelgelsen holder en regel hvis selektoren treffer et element. Men `.cover-gallery::before`
  kan ikke slås opp — `querySelectorAll` kaster `SyntaxError`. Første versjon fanget det med
  try/catch og konkluderte «treffer ingenting», så ALLE pseudo-element-regler forsvant: begge
  90px-fadene over og under galleriet var borte, uten at noe feilet. Løsningen er å teste
  BASIS-selektoren — pseudo-elementer og -klasser strippes bort før oppslaget — og beholde
  regelen hvis basen treffer. Samme felle gjelder `:hover`, `:focus-visible`, `:disabled`
  og `:not(...)`.
- **⚠ Maskinell CSS-utvelgelse ser bare klasser som står i markupen ved BYGGETID.** Regler som
  aktiveres av JS i produktet (`.rekord-gull`, `.wi-fill.rekord`) blir aldri valgt, og klonen viser
  grønn der produktet viser gull — uten at noe feiler. Render-testen som sjekker at KLASSEN er satt
  er ikke nok; den må måle fargen. Utestående for dashbord-klonen.
- **⚠ Maskinelle splice/erstatninger på store filer: tell treff FØR skriving, aldri etter.**
  Tre tap 09.08 hadde samme signatur — et søk traff mer eller mindre enn antatt, skrivingen
  gikk gjennom, og feilen ble først synlig langt senere (eller aldri, fordi nettleseren
  reparerte den). Mønsteret som virker: finn, tell, avbryt med `process.exit(1)` hvis
  antallet avviker, og skriv fila til slutt i ett kall. Gjelder også `splice` på linjer:
  en for bred slice tok med to naboregler uten at noe feilet.
- **⚠ Blandede linjeskift i `site/no/index.html` bommer på ankere.** Fila hadde 911 CRLF og
  606 rene LF om hverandre etter flere maskinelle bygg. Skript som detekterer EOL med
  `s.includes('\r\n')` og oversetter søkestrenger med `\n` → CRLF traff da ingenting i
  LF-partiene, uten annen feilmelding enn «0 treff». `cat -A` LYVER her — pipelinen
  normaliserer, så linjeskiftene ser like ut. Normaliser fila til CRLF én gang før en serie
  maskinelle endringer.
- **Produktvisningens klon: fire rettelser som IKKE følger av byggeskriptene.** De gikk tapt
  én gang fordi de bare fantes som løse redigeringer:
  1. `data-to="10550"` på `.pv-rev` — uten den regner count-up-en mot `NaN` og KPI-en viser
     «NaN» i stedet for å telle til 10 550.
  2. Sekvensen for det AKTIVE kortet må startes fra synlighets-observatøren, ikke bare fra
     `tegn()`. Dashbordet er aktivt fra markupen, så `tegn()` kalles aldri for det ved
     innlasting — uten dette fyrer animasjonen aldri, stolpene blir stående på 0 og
     rekordtilstanden uteblir. (Het `dashSpilt` før; er nå `startSekvens(aktiv)` i
     observatøren, som dekker alle tre kortene.)
  3. `.pv-dash` skal IKKE ha egen `transform:scale()`. Hele vinduet (`.pv-win`) skaleres som
     én enhet; står begge, multipliseres de (0,718 × 0,718 = 0,516) og KPI-tallene faller fra
     14 til 10 px uten at noe ser åpenbart galt ut.
  4. `--ph-s` REGNES UT, den skrives ikke ned — og den må regnes av `offsetWidth`, ikke av
     `getBoundingClientRect()`. Rect-en er den TRANSFORMERTE bredden, og ringkarusellen
     skalerer kortene (.75 på siden, 1 i midten): et sidekort målte 202,5px der skjermflaten
     er 270px, så `--ph-s` ble 0,6328 i stedet for 0,84375 og innholdet rendret for smalt med
     tomrom på hver side. Verdien avhang altså av hvilket kort som hadde fokus i
     måleøyeblikket. `offsetWidth` er layoutbredden og kommer fra CSS: `.pv-phoneframe` 290
     − `.iph` padding 2×9 − border 2×1 = 270. Det var IKKE en timingfeil: målt likt ved
     DOMContentLoaded, load, `fonts.ready` og +4s.
- **⚠ Maskinelle erstatninger må ALDRI ankres på generiske lukketagger** (`</section>`,
  `</div>`) i filer som inneholder klonet markup. `site/no/index.html` har en klon av
  backendens booking-modul, og den inneholder `<section class="sheet">`. Et søk etter
  «neste `</section>`» traff da sheetens lukketagg i stedet for seksjonens: resultatet ble
  en duplisert hale — to `#sceneCap`, to `#pvOk`, seks `.cap` — altså **doble id-er**.
  Nettleseren reparerte det stille, sida så riktig ut, og hele render-testen var grønn.
  Oppdaget først da en erstatning fikk «2 treff, ventet 1» og vakten stoppet.
  Ankre på unike strenger (id, klassenavn, kommentar), og legg alltid inn en treff-teller
  som avbryter FØR skriving.
- **Rebooking- og verving-demoene deler to ting. Skal en av dem noen gang fjernes, er det
  disse to som ryker stille (kartlagt 09.08 — begge står, ingenting er fjernet).**
  1. **CSS-regelen med `.no-js`-fallbacken er DELT:**
     `.no-js .rbscope .bubble, … , .no-js .vvscope .bub, .no-js .vvscope .link-card, …
     {opacity:1!important}` (`site/no/index.html`, siste `.rbscope`-linje). Fjernes
     `.rbscope`-CSS-en som blokk, kan IKKE denne linja tas hel — `.vvscope`-halvdelen er i
     bruk. Splitt den først.
  2. **`document.documentElement.classList.remove('no-js')` gjelder BEGGE demoene**, men lå
     under overskriften for rebooking-animasjonen og leste som en del av den. Sletter noen
     rebooking-blokka som én enhet, forsvinner linja med — og da slutter VERVING-animasjonen
     å animere: alt vises på én gang, uten at noe feiler synlig, uten JS-feil, og
     skjermbildene ser nesten riktige ut. Linja er flyttet OVER overskriften med en
     kommentar som sier hvorfor. Ikke flytt den tilbake.
- **Død CSS ryddet (02.07):** 13 linjer fjernet — gamle prisplan-klasser
  (`.plan`, `.plan.pro`, `.badge`, `.plan-name`, `.plan-price`, `.plan-tag`,
  `.plan-cta`, `.cta-line`, `.cta-fill`) som ble igjen da prisplanen flyttet til
  priser.html. `.hero-badge` er fortsatt i bruk og ble beholdt.

## ⚠️ Sikkerhetsregler for Code (stående, ikke overstyr)
**Aldri print miljøvariabler, connection strings eller hemmeligheter til terminalen.**
Ikke kjør `railway variables`, `printenv`, `cat .env` eller lignende som printer secrets
til output. DB-passordet ble eksponert to ganger via `railway variables` i chat-sesjon
(05.07) — rotert begge ganger. Hvis DB-tilgang trengs: spør brukeren, ikke dump variabler.

**Bcrypt-hasher og hemmeligheter kopieres ALLTID direkte fra Code-output**, aldri via
chatten — 1/l og 0/O er uleselige i chatfonten og har forårsaket feil (05.07).

## Kjente sikkerhetshull (MVP-bevisst, ikke akutt)
Åpne hull står i PLAN.md (## Utsatt / Sjekker).


## Systemtilstand

Hvordan systemet fungerer NÅ. Forløp/debugging-historikk ligger i git-historikk.

**Referer med navn, ikke linjenummer — grep for å finne.**

### Innlogging + passord (frontend)
- **`logg-inn.html` (snudd 26.08):** magisk lenke er PRIMÆR innlogging — e-postfelt + «Send meg innloggingslenke» synlig uten klikk (`POST /api/send-magic-link`, alltid samme kvittering, avslører ikke om e-post finnes). Passord er sekundært: «Logg inn med passord» folder ut passordfeltet (`POST /api/login`). Delt e-postfelt. Håndterer `?error=expired` over skjemaet. «Glemt passord?»-innrammingen er borte — magisk lenke er ikke lenger en avstikker.
- **`opprett-passord.html`:** førstegangs passord-setting etter magisk-lenke-innlogging (`POST /api/dashboard/set-password`, min 8 tegn, felt-validering). Vis/skjul-øye på begge felt (gjenbrukt fra logg-inn). Fortsatt landingssida for magisk lenke + reset. **Dashboard redirecter IKKE lenger hit ved `hasPassword:false`** — redirecten i `loadProfil` er fjernet (26.08); en barber uten passord blir på dashbordet og setter det inline i Konto → Innlogging.

### Dashboard + kundeside
- **Fanetittel og Din side-toppen (03.12.2026, Henrik godkjente prototype ?ds=4).** `.panel-h` er ÉN felles fanetittel for
  Vekst, Tjenester & tider, Din side og Konto: Inter 22/700, 24 fra 720 px, `text-wrap:balance` (Oversikt har ingen). `.sec-h` er
  slettet. Din side: stegene er tekstfaner (valgt = `--ink` + strek under, 2 px; fra 720 underordnet hovedmenyen: 12,5/500, 18 px
  avstand, 1,5 px strek), hvert steg trykkes direkte i oppsett og på live side (ingen sperre). Toppen (tittel, «Se siden» og
  stegene, `.dv2-fast`) står IKKE fast: den ruller med siden (Henrik 03.12.2026 — som sticky uten dekkende bakgrunn synes innholdet
  bak den og under statuslinja på iPhone); feltene har vanlig `scroll-margin-top` (24 px, var 140). «Se siden» = samme uttrykk som
  «Lag story»/«Åpne kalender», 36 px, øye `ikoner.svg#oye`; skjult fra 1024 (forhåndsvisningen står fast). Vakt:
  `tools/render/dinside-topp.mjs` (begge tilstander × 320/375/1280 + lys, direkte trykk på hvert steg, alle fanetitlene like).
  **Tilbake/Neste-baren finnes BARE i oppsettet, og står IKKE fast (Henrik 03.12.2026):** den ligger nederst i innholdet til hvert
  steg (48 px luft over) og ruller med siden; på Kontakt står «Når du publiserer …» rett over den, og «Publiser siden» kan nås på
  320. Statuslinja står FAST nederst i vinduet når den har tekst og tar ingen plass (tom = ikke tegnet); panelets bunnluft
  (64 px + safe-area) gjør at den aldri dekker knappene. Publisert side: ingen Tilbake/Neste (CSS `body:not(.fokus)` — følger
  fokusmodus av seg selv); statuslinja står fast over bunn-navet som før. Etter publisering + ny lasting åpner Din side som
  publisert side (vaktet i dinside-v2.mjs). Siste steg i oppsettet heter fortsatt «Publiser siden».
- **ÉTT lukkekryss: `.lukk-x` (godkjent 23.10.2026, rullet ut 03.12.2026).** Ingen boks, ramme eller bakgrunn — heller ikke ved
  hover — bare SVG-ikonet (24 px, strek 2, `--mut`), 44×44 trykkflate. Utseendet bor BARE i `.lukk-x`; dialogens egen klasse
  (`.pause-modal-close`, `.cal-close`, `.bk-detail-close`, `.hs-kort-x`, `.fokus-x`, `.pk-crop-x`) gir kun plassering. JS-maler bruker
  `LUKK_X_SVG`. Gjelder alle ark og dialoger (Pauser, Legg til booking, tjenestearket, «Varierer»-bekreftelsen, «Meld fra», kalenderen,
  bookingdetaljer, fokusmodus, hjemskjerm-kortet, plakat/story og beskjæringen). Unntak med vilje: story-bannerets «Skjul» i kalenderen og
  ×-menyen på bildene (ikke lukkeknapper for ark). Vakt: `tools/render/lukk-x.mjs`.
- **Fokus i ark og dialoger = `DialogFokus` i `<head>` (09.12.2026), ÉN mekanisme for alle — også nye.** En dialog er et element med
  `role=dialog`/`alertdialog` eller `data-dialog-rot` (ytterste). Blir den synlig uten at koden har flyttet fokus inn: fokus på dialogen
  (tabindex −1). Lukkes den og fokus står på `<body>` eller i den: fokus tilbake til kontrollen som åpnet den (siste trykk/Enter/Mellomrom
  utenfor dialogen; tegnet på nytt → funnet via id eller klasse + `data-id`). Ringen følger `html.tastatur` som før. Nye ark trenger bare
  rollen — ingen egen fokuskode. Kalenderblokkene er `role=button tabindex=0` (Enter/Mellomrom åpner detaljflaten).
  **44 px uten å endre utseendet:** usynlig `::after` (≥ 44 × 44, sentrert) på små kontroller, MED `position:relative` på elementet (se
  `.verv-btn::after`-blokka). Står kontrollene tettere enn 44 px, hjelper ikke `::after` (naboen ligger oppå) — da trengs luft (pause-
  radene 12 px, `.pk-check` 44 px høy). Kalenderens datovelger på mobil (≤ 719): full bredde, dagene 44 px høye (bredden følger
  skjermen: 35,7 px på 320 er godtatt, Henrik 09.12.2026); desktop 280 px. Vakt: `tools/render/dialoger.mjs` (ekte åpner,
  treff målt med `elementFromPoint`, fokus tilbake ved trykk og tastatur, WebKit for et utvalg; `BARE=navn,navn` for feilsøking).
- **Piler og chevroner er ikoner, aldri tekst (27.11.2026).** ÉN definisjon: `site/no/ikoner.svg` (`<symbol>` pil-h / pil-v /
  chevron), brukt via `<svg class="ikon"><use href="ikoner.svg#…"></use></svg>` — fra JS med `ikonHtml(navn, kl)` (dinside-v2.js
  bruker den via `window.ikonHtml`). 16 px, strek 2, runde ender; `.m-ikon` på elementet gir 6 px og vertikal sentrering.
  Pil = knapp som går videre/tilbake; chevron = rad som åpner/folder ut (`.ikon.ned`) og månedsvelgerne i begge kalenderne
  (`.ed-pil` + `.ikon.venstre`). Ingen → ← › ‹ ▾ i markup. Vakt: `tools/render/ikon-piler.mjs`. Backend-sidene har
  fortsatt tekstpiler (rapportert 27.11, egen jobb i backend).
- **(HISTORIKK — v1, fjernet 08.12.2026) Design-fane:** live forhåndsvisning via `GET /api/dashboard/preview?layout&palette&font&mode` — full **server-render** av barberens EKTE side (`byggSideFraBarber → fill → booking-module.cjs`; `preview:true` hopper over /days+/slots og åpner sheet). Samme kilde som publisert side = ingen drift. `dashboard.html` setter kun `srcdoc` (cache per param-kombo, synlig `previewError` ved feil); ingen klient-fyll. Endepunktet `console.warn`-er på ufylt `{{PLACEHOLDER}}` — erstattet den gamle stille slutt-wipen (`replace(/{{[A-Z_]+}}/g,'')`) som skjulte at booking-modulen (all aksentfarge) aldri ble injisert → helt svart/hvit preview i ~4 mnd (rot-årsak: FASE B `6d06a8d` flyttet booking-UI inn i `{{BOOKING_MODULE}}` som wipen slettet). Layout-kort som ren tekst.
- **(HISTORIKK — v1) Preview 11.07:** booking-sheet auto-open fjernet (`booking-module.cjs`) — preview viser forside først, som live. **Manglende bilder: forhåndsvisningen viser det samme som kundesiden** — bildet kollapser (Profil/Showcase) eller Hero står med tom flate, ingen grå bokser (målt 10.10 med backendens `byggSideFraBarber`, alle layouter, Klassisk/Signatur/Moderne). Unntak: Kraftig (`bebas`, går via den eldre `fill()`) tegner fortsatt grå `{{PH_CSS}}`-bokser i preview. Det er derfor dashbordets bildevarsel (`#layoutBildeVarsel`, se Bildeplasserings-system) som forteller barbereren at et bilde mangler, ikke previewen. (Layout-preview-«buggen» var browser-cache, ikke kode.)
- **Mobil-nav (≤719px):** en **bunn-nav** (`.bunn-nav`, `position:fixed` nederst, fem ikon+etikett-faner) er navigasjonen. **Fixed, ikke sticky (03.12.2026):** sticky fulgte dokumentet når iOS bouncet (menyen løftet seg). Plassen reserveres ÉTT sted: `.panel` bunnpadding = `--bunn-nav-h` + safe-area + 32px; siste seksjon har ingen egen bunnluft (`.ovs-sek-sist` 0). Body er ikke flex-kolonne lenger. Din side (v2) har egen, større klaring for den faste statuslinja. Vakt: `tools/render/bunn-nav.mjs`. Hele topp-navet (`.nav`) står `display:none` på mobil, men de fem knappene blir stående skjult i DOM så `switchPanel()` fortsatt kan klikke dem. Desktop viser fortsatt alle fem i topp-raden. **Den gamle «Mer»-dropdownen (`#merDot`/`.nav-mer-toggle`/`.nav-mer-meny`/`oppdaterMerPrikk`) er FJERNET** (bunn-nav-prikk-branchen) — ikke gjenoppdag den som mobil-nav. Mobil Design-layout: preview sentrert, rekkefølge valg → preview → Lagre, 2-kolonne kort, breakpoint 700px.
- **Google Kalender-blokka har TRE tilstander** (Tjenester & tider), ikke to. Den tredje er
  `connected && scope_ok===false` fra `GET /api/dashboard/google/status`: tilkoblet, men skriving når
  ikke fram — enten manglende scope eller en 403 backend har flagget. Rød ramme (`.gcal-warn`) +
  «Bookinger havner ikke i kalenderen din. Koble til på nytt.» Teksten sier KONSEKVENSEN, ikke
  mekanismen — «mangler calendar.events» betyr ingenting for en barberer. `gcalAction` (ikke
  `gcalConnected`) styrer knappen, fordi «er tilkoblet» og «hva knappen gjør» sluttet å være samme
  spørsmål: i tredje tilstand ER man tilkoblet, men knappen skal koble til PÅ NYTT. `scope_ok===false`
  sjekkes eksplisitt så en eldre backend uten feltet ikke utløser varselet.
  **`.gcal-warn` MÅ ligge utenfor `@media`-blokkene** — første forsøk havnet inni en `max-width`-regel,
  og da var varselet usynlig på desktop mens 320/375-screenshotene så helt riktige ut.
- **(HISTORIKK — `palett.js` slettet 08.12.2026) Palett-konsistens:** én delt kilde (`site/no/palett.js`) for kom-i-gang + dashboard, i synk med `fyll.cjs`. Ren svart/hvit bakgrunn i mørk modus, aksent skiller.
- **Ny versjon etter deploy (10.10).** Netlify sender `max-age=0, must-revalidate` og det finnes ingen
  service worker, så en EKTE lasting gir alltid siste versjon. Feilen var sider som aldri lastes: iOS-appen
  på hjemskjermen og bakgrunnsfaner holder siden i minnet i timevis (Henrik så «kvelden før» 13 t etter
  deploy). Nå: når dashbordet kommer i forgrunnen (`visibilitychange`/`pageshow` fra bfcache) sammenlignes
  innholdshashen i ETag-en til `dashboard.html` (HEAD, `cache:no-store`; endelsen `-ssl`/`-ssl-df` ignoreres)
  med den fra oppstart. Endret + ingenting ulagret → `location.reload()`; ulagrede felt → stripe `#nyVersjon`
  «Ny versjon. Last inn på nytt.» (skjuler hjemskjerm-nudgen: aldri to topplinjer). Maks én sjekk/min;
  feilet sjekk = ingenting. «Ulagret» = felt barbereren har skrevet i, til et skrivekall lykkes etter klikk i
  SAMME seksjon (`ulagretLagret` i `apiFetch`); usikkerhet går alltid mot stripe. Render: `tools/render/ny-versjon.mjs`.
- **Trekkspill-hover gjelder bare ekte hover (10.10).** `.acc-head:hover` ligger i `@media (hover:hover)`, og i
  rader med bryter (`.acc-row`) tones hele raden. Før ble `:hover` hengende etter et trykk på telefon, og
  tittelfeltet fikk annen bakgrunn enn bryterkolonnen. Render: `tools/render/vekst-kort.mjs`.
- **Kundeside bygges fra `barbers`-raden** (ikke `orders.payload`): alt barbereren endrer (design, layout, font, adresse, bio, bilder, tjenester) når bookingsiden. Oppslag via `barbers.slug`, status-gating via `barbers.page_status`. `savedLayout` er skilt fra `design.layout` — Bilder-fanen leser alltid lagret DB-verdi.

### Ferske data — ÉN mekanisme (10.12.2026)
Hjemskjerm-appen lastes sjelden på nytt. Alt som sier «dataene er gamle» går gjennom `friskOpp()` i `dashboard.html`:
- **Utløsere:** appen i forgrunnen (`visibilitychange` + `pageshow` fra minnet), Oslo-datoen skifter (minutt-tikket,
  `sjekkDato`), nettet er tilbake (`online`). Maks én oppfriskning per 30 s (`FRISK_MIN_MS`); datoskifte går alltid gjennom.
- **Hva som lastes:** den AKTIVE fanen via `lastPanel(id)` — samme liste som fanebyttet bruker (én kilde for «hva henter
  fanen»). Ikke Din side (autolagrer, ingen dagsdata), og ikke en fane der barberen holder på (`panelOpptatt`: ulagrede felt,
  fokus i et felt, åpent ark eller åpen bekreftelse — `[data-bekreftelse]`, som nye bekreftelser i selve siden også skal ha) — da hentes bare bookingene. Åpen kalender: `calFetch(true)`.
- **Bookingene har ÉN henting:** `hentBookinger()` (deler et kall som alt er på vei → aldri to samtidig). `settUpcoming` mater
  Oversikt OG kalenderen (`calSettBookinger`); `CAL.alle` er ikke lenger en egen kopi hentet én gang per økt. I tillegg
  `friskBookinger()` hvert 5. minutt mens appen er synlig (`bookPollStyr`, stoppet når skjult, samme 30 s-demping); like data →
  ingenting tegnes.
- **Kalenderen:** hver åpning viser det den har og henter ferskt i bakgrunnen; tegnes på nytt bare når `calSig()` er endret
  (scroll i timene beholdes). Vinduet (`minKey`/`maxKey`) regnes fra Oslo-dagen ved hver henting. Dagbytte henter fortsatt ingenting.
- **Feil bufres aldri som tomt:** feilet oppfriskning beholder det som står. Feiler den FØRSTE hentingen (nettverk ELLER 4xx/5xx),
  viser «I dag» på Oversikt «Klarte ikke å laste bookinger. Prøv igjen» — aldri «Ingen bookinger» — «Siste bookinger» er skjult
  til bookingene er lastet (`oppdaterOversiktSeksjoner` krever `_bookingerLastet`; Henrik 14.12.2026), og kalenderen åpner med
  «Klarte ikke å laste bookinger. Prøv igjen» (`calFeil`, `.cal-overlay.har-feil`: bare feilen og lukkekrysset).
- **Datoskifte:** `_ledigeCache` tømmes, «I dag»/«I morgen»/SMS-tilbudet regnes om, kalenderen som sto på i dag følger med.
- Vakt: `node tools/render/ferske-data.mjs` (ny booking etter åpning, forgrunn, 5 minutter, 500, datoskifte 23:58 → 00:01, Vekst).

### Arbeidstider: modus + Enkeltdager (Tjenester & tider, 26.11.2026)
Datoavvik i dashbordet (backend 089, `GET/PUT/DELETE /api/dashboard/date-overrides`). «Arbeidstider» = modusbryter →
«Faste tider» (ukedagslista, «Lagre arbeidstider») → «Enkeltdager».
- **Modus «Faste ukedager» | «Tidene mine varierer»** (`#atModus`): UTLEDES av sist lagrede ukedagstider — alle stengt =
  varierer. Ingen egen kolonne. «varierer» mens noen ukedager er åpne → bekreftelsesark (`#atBekreft`): `PUT /hours
  {days: alle stengt, breaks: [], dry_run:true}` lister berørte bookinger; «Pausene dine fjernes.» bare med pauser;
  «Sett som stengt» → samme PUT uten dry_run. I varierer er `#fasteTider` skjult og Enkeltdager sier «Ingen dager er åpne
  før du åpner dem her.». Tilbake til «Faste ukedager» = bare visning (`MODUS.lokal`) til en åpen dag lagres.
- **⚠ Tidsfelt og iOS:** Safari gir `input[type=time]` NATIV styling — bred minimumsbredde og verdien høyt i boksen.
  Grid-kolonner med `1fr` (= `minmax(auto,1fr)`) og flex-elementer med `min-width:auto` kan aldri bli smalere enn
  feltet. Rotfiks (felles regel for arket og Faste tider): `-webkit-appearance:none; appearance:none; width:100%;
  min-width:0; box-sizing:border-box; height:44px; line-height:42px` (høyden minus rammen) +
  `::-webkit-date-and-time-value{text-align:center;margin:0}`. Hjulet kommer fortsatt (styres av `type="time"`).
  Arket: «Fra» og «Til» OVER hvert sitt felt, `grid-template-columns:minmax(0,1fr) minmax(0,1fr)`. Faste tider-raden:
  grid med `minmax(0,120px)` for feltene. Vakt: overlappsmålingen i testen — men se regelen om ekte iPhone over.
- **Kalender:** sju kolonner, mandag først, ingen ukenummer/uke-valg. Sirkel 40 px (34 under 360), hele cellen er
  trykkflate (≥ 38 × 50). Status = fylling i sirkelen: vanlig åpen = svak grønn, endret = svak blå, stengt = ingen +
  dempet tall; valgt = fylt blå; i dag = ring; valgt + i dag = fylt + ring utenfor. Tokens `--ed-fyll-vanlig`/
  `--ed-fyll-endret`/`--ed-tall-fylt` (mørk: 18 % + hvitt tall; lys: mørkere farger + mørkt tall ≥ 4,5:1). Nabomåneder og
  dager etter bookingvinduet (i dag + `booking_horizon_days`) beholder fyllingen, dempet. «Trykk på dagene du vil endre.»
  over, «Vanlig · Endret · Stengt» under. Cellene oppdateres PÅ STEDET (`oppdaterCeller`). Fokusring bare under
  `html.tastatur` (`:focus-visible` alene ga ring ved trykk i WebKit).
- **Arket** (`#edArk`, fast nederst, ikke modalt, `#edPlass` lar kalenderen scrolles over det): tittel i ord («Søndag 29.
  november» / «4 dager: 30. nov – 3. des» / «4 dager valgt» + datoene), statuslinje («Vanligvis 10:00–18:00» / «Vanligvis
  stengt» / «Endret: …» / «Dagene har ulike tider nå»), «Jobber | Stengt» (lagrer ingenting), «Fra [ ] til [ ]», én
  hurtigvalg-rad uten etikett («Vanlig 10–18» / «Vanlige tider» ved ulike faste / ingen ved stengt ukedag, så maks to sist
  brukte som ikke er like de faste — fyller bare feltene; «Vanlige tider» viser teksten over feltraden), «Lagre» /
  «Lagre N dager».
- **Forhåndsvalg** (bare så lenge barberen ikke har valgt/skrevet — **regel B**: det som er skrevet står mens arket er
  åpent; «Fjern valg» og lagring nullstiller): alle stengt → Jobber + sist brukte, ellers de vanligste faste tidene (flest
  ukedager; likt → først i uka); alle åpne med like tider → Jobber + tidene; åpne med ulike → Jobber, tomme felt;
  blanding åpne/stengte → ingenting valgt.
- **Lagreregel per dato:** resultat likt ukedagens faste tider (samme tider, eller Stengt på stengt ukedag) → DELETE (bare
  der et unntak finnes); ellers PUT. Én lagring kan gi begge: dry_run på begge (`PUT`/`DELETE {dry_run:true}`, frontend leser
  bare `berorte`), én samlet advarsel («N bookinger havner utenfor», «Bookingene avlyses ikke automatisk.», «Lagre likevel»
  / «Avbryt»), feilet dry_run → ingenting lagres. Ingenting å endre → ingen kall. Toast «Lagret» + Angre ~5 s setter ALLE
  datoene tilbake. Et unntak lik de faste tidene (eldre data) vises som vanlig overalt (`endring()`/`likFaste()`).
  Ukedagens pause gjelder også på unntaksdager (backend) — pauselinja sier fra.
- **Én kilde:** `AVVIK.map` (`hentAvvik`, −14 … +400 dager). Bookingkalenderens `dagTimer()` leser den. Publiseringssjekklista
  teller åpne ukedager med tider + kommende åpne unntak (= backend `dinSide.js` `apen_dag`). `_fasteLagret` = sist LAGREDE
  Faste tider.
- **⚠ `[hidden]` og spesifisitet:** elementer med egen `display` har egen `[hidden]{display:none}`; «Vanlige tider»-modus må
  slå `.ed-tidrad input[type=time]{display:block}` (samme spesifisitet → bruk `[type=time]` i skjul-regelen). Testen måler
  `checkVisibility()`, aldri `.hidden`.
- **⚠ WebKit:** «ResizeObserver loop completed …» kommer ustabilt på Tjenester også uten Enkeltdager (kjent, PLAN.md);
  testen ignorerer akkurat den meldingen i WebKit.
- Vakt: `node tools/render/enkeltdager.mjs` (mock med dry_run/berorte på date-overrides PUT/DELETE og /hours PUT; feiler ved
  prod-kall; Chromium + WebKit-iPhone; skjermbilder `.render-ut/enkeltdager-<motor>-<bredde>-*.png`).

### Oversikt-fanen (redesign 17.11.2026)
Kilde: Henriks `oversikt-vekst` / `oversikt-gratis` / `hentet-inn-vekst-tom` (.dc.html). Render + vakter:
`tools/render/oversikt-redesign.mjs` (320/375/1280 × mørk/lys; `… gratis` = bare den tilstandens bilder).
- **Tre RAMMEFRIE seksjoner** (`.ovs-sek`, 1px `--ov-hair`, 28px): I DAG (`#ovsIdag`) → KOMMENDE (`#ovsKommende`) →
  NØKKELTALL (`#ovsTall`, siste: `.ovs-sek-sist`). «Hentet inn av BarberHQ» er FJERNET (27.11.2026) — tallene bor i
  Vekst-kortet på Konto. Etiketter `.ovs-etikett` (11.5/600/.08em/versaler).
  Midlertidige kort (hjemskjerm, «Fullfør siden») står over seksjonene, uendret.
- **«Før du drar» (17.12.2026, Henrik; backend `docs/kontrakt-for-du-drar.md`, grenen `for-du-drar`)** — rammefri seksjon (`#forDuDrar`) rett under I DAG, BARE
  på Vekst (Gratis: ingen del og ingen henting). Vises når en Borte-periode er lagret (Lag story → Borte delt/lastet ned, eller «Steng dagene» →
  `POST /for-du-drar/periode`, `meldBorteBrukt`) og til dagen barberen drar. Innhold: «Du er borte 27.–30. des. …», «Meldingen de får» (backendens faste
  tekst `sms.eksempel`, tynn strek til venstre — dashbordet setter ALDRI sammen SMS-teksten selv og viser ingen telefonnumre), lista med ALLE kundene
  som har sagt ja til SMS (`status:'klar'`; navn + «9 uker siden sist», og « · pleier hver 10.» når backend gir kundens eget intervall — `eget_intervall_uker`, dempet. Bare TALLET i «N uker» har farge: 4–5 uker gul (`--uke-gul`), 6–7 oransje (`--uke-oransje`), 8+ rød (`--bad`), under 4 ingen; ≥ 4,5:1 i begge temaene. Tokenene bor på `#forDuDrar`, ikke i `:root` —
  `:root` kopieres inn i forsidens dashbordklon). Alle er valgt; trykk på en rad tar kunden ut (`_fddUt`, huskes i økta; raden er
  en knapp med `role=checkbox`, rund hake til høyre i stilen til tilleggene i bookingflyten). Under lista: «2 kunder til har ikke sagt ja til SMS.»
  (`uten_samtykke`), ÉN `.btn` «Send til 7 kunder» (ingen valgt: grå og av, «Velg hvem som skal få SMS») → bekreftelse i siden (`[data-bekreftelse]`, `.at-bekr-knapper`): «Sende SMS til 7 kunder nå?» →
  `POST /for-du-drar/send { customer_ids }`. BarberHQ sender SMS-en. Etterpå «Sendt til 7 kunder 17.12» (dempet; av `status:'sendt'` + `sendt_at`); nye
  kunder senere vises med samme knapp. Utenfor backendens tidsvindu (`sms.vindu.apent===false`) legges de i kø: «… De sendes i morgen kl 09:00.» og
  «Sendes til 7 kunder i morgen kl 09:00» (`status:'i_ko'`; ellers «i morgen» ved dagstak, «når det er plass» ved månedstak, «om litt»). Kunne SMS-en ikke
  sendes til noen (ugyldig nummer o.l.), står «Kunne ikke sendes til 1 kunde» til neste sending. Feil fra backend vises under knappene. «Skjul» → én linje med «Vis» (`POST /skjul`).
  Like data ved ny henting tegner ingenting på nytt (`_fddSig`). Vakt: `tools/render/for-du-drar.mjs` (Chromium + WebKit i Docker).
- **«Få din første booking» (27.11.2026, Henrik)** — RAMMEFRI seksjon (`#forsteBooking.ovs-sek`) rett under I DAG, ikke kort.
  Tittel 17/600, undertekst, tre nummererte steg (Kopier svar / Kopier lenke / Lag story → `aapneStory`), kopiering gir toast.
  Ingen kryss, ingen lagring (`POST /aktivering/steg` er borte). Vises når live og `GET /aktivering`
  `har_bookingside_booking===false` — bare bookingsiden teller, «Legg til booking» (`kilde='manuell'`) ikke; mangler feltet →
  `har_booking`. Mens stegene står: hjemskjerm-kortet venter, story-inngangen i I DAG er skjult OG meldes ikke (`slippStoryLinje`
  — `meldVist` bruker ellers opp ukas visning), Kommende vises bare med kommende bookinger. Nøkkeltall er skjult til minst én
  fullført booking (`completed_all_time`, alle barbere). «Første booking er inne.» (grønn, hake) vises
  bare rett etter barberens første booking (Henrik 21.12.2026): `GET /aktivering` gir `forste_booking_at` (første booking fra
  bookingsiden), og linja vises bare når den er under 3 døgn gammel. Vist på denne enheten → skjult her etterpå (localStorage PER
  BARBER: `bhq-fb-inne-vist:<slug>`). Mangler feltet → aldri. Ingen kolonne og ingen POST i backend. ⚠ Før lå «sett» i localStorage for
  hele nettleseren og uten tidsgrense (`bhq-fb-sett`/`bhq-fb-inne-vist`, ryddes nå bort): grand-barber fikk linja med hundrevis av
  bookinger etter at en ny barber hadde vært innlogget i samme nettleser. `oppdaterOversiktSeksjoner` setter
  `.ovs-sek-sist` på siste synlige seksjon. Vakt: `tools/render/forste-booking.mjs` (også Vekst-rekkefølgen).
- **SISTE BOOKINGER = dagsgrupper, INGEN egen scroll (03.12.2026, Henrik valgte forslag 2):** ramme uten max-height/overflow-
  scroll. De 3 siste dagene MED bookinger fullt (`SISTE_FULLE_DAGER`; dager uten bookinger telles ikke). Under dem én sentrert pil
  (`.siste-mer`: chevron uten tekst og ramme, `<button aria-expanded aria-label="Vis eldre dager">`); trykk viser de eldre dagene i
  30-dagersvinduet som kompakte dagsrader «Fre 27. nov · 4 timer · 1 650 kr» (`<button aria-expanded aria-controls>`, trykk åpner bare
  den dagen), nytt trykk skjuler dem, pila snur. Radene tegnes første gang de åpnes. Høyden animeres px → px → auto (`animerHoyde`,
  reduced-motion: ingen). ≤ 3 dager → ingen pil. Antall = alle radene; sum uten «Kom ikke», rabattert pris der den finnes. Bare HELE
  kalenderdager: `/bookings` gir «nå − 30 døgn», så den delvise eldste dagen droppes. «Det er alle bookingene fra de siste 30 dagene.»
  står nederst bare når dagsradene vises; sammenslått er pila slutten. Uendrede data (minutt-tikk, forgrunn) → ingen ny tegning, åpne dager står. Den gamle
  scrollboksen ble droppet fordi `innerHTML` byttet ut scroll-elementet midt i scrollen på iOS (feed + minutt-tikk). «Senere i dag»
  (`.kom-boks`) har fortsatt egen scroll. Vakt: `tools/render/siste-bookinger.mjs`.
- **Tokens `--ov-*`** (hårlinje, segment, knappramme, 0-stolpe): mørk = designets hex nøyaktig,
  lys = egne motstykker. Stolpene: grafstil (`--gs-*`-tokenene, se «Oversikt-diagram»).
- **Vekt-regel på Oversikt (Henrik 17.11 — gjelder header, Oversikt-panelet og bunnmenyen):**
  - **800:** bare de store tallene (neste time, nøkkeltallene)
  - **700:** butikknavnet
  - **600:** korttitler, tomtilstander, etiketter, radnavn, tall i rader (klokkeslett, beløp per rad, pris), knapper,
    valgt tilstand (periode, fane), merker og stegnumre, uthevede ord
  - **500/400:** resten · **300:** bare «kr» etter de store tallene
  Kartlegging av faktiske vekter: `node tools/render/oversikt-kort.mjs` skriver en VEKT-KARTLEGGING (feiler ikke testen).
- **Midlertidige kort** (hjemskjerm, «Fullfør siden», SMS-tilbud): boks i ny stil — `--surface`, 1px
  `--ov-seg-line`, radius 12, padding 18, ingen skygge; tittel 15/600, brødtekst 13.5/400 dempet, knapper 46px/r8.
  Hjemskjerm-kortet har ÉN tekstlinje bare i Android-Installer-varianten («Ett trykk, så ligger dashbordet på
  hjemskjermen.»); iPhone/innebygd/meny viser tittel + steg (ikke «ett trykk» — det er flere steg der). Vakt: `oversikt-kort.mjs`.
- **Header (alle faner), ÉN rad, ingen dato:** desktop = navn 26px/700 (`FIT_MIN` 18, stabling som før) + full lenke + ikon
  til høyre, teksten åpner siden. **Mobil (<720) — navnet har forrang** (`fitShopnavnMobil`): navnet helt i 20px/700
  (flex:0 0 auto); lenka tar resten (flex:1 1 0, min 44px, høyrestilt) som «/<slug>» 12.5px/500 `--info` + ikon 15px,
  ende-ellipse (`midtForkort` setter «/slug» på mobil). Under 72px til lenketeksten → `.top.bare-ikon` (bare kopi-ikonet,
  44×44). Får navnet ikke plass ved siden av ikonet → krymp til `FIT_MIN_MOBIL` 16px, «…» først da. Trykk på tekst/ikon
  kopierer HELE URL-en («Lenke kopiert»), ingen navigasjon. Ikke live / feil → høyre side tom; raden har min-height 44px
  uansett → INGEN layout-hopp når lenka lastes (ingen plassreservering trengs). Vakt: `tools/render/header-lenke.mjs`.
- **Dato:** i I DAG-etiketten, «I DAG · TIRSDAG 17. NOV» (`settIdagDato`, Oslo, minutt-tikk) — ikke i headeren.
- **I DAG, hovedkortet (`.idag-neste`, 03.12.2026):** toppen av navnet flukter med toppen av sifrene i det store klokkeslettet,
  uansett navnelengde og med/uten tjenestelinje. Toppjustert (ikke `flex-end` — da løftet en høy navneblokk navnet over sifrene),
  og begge tekstboksene trimmes til versalhøyden: `text-box: trim-both cap alphabetic` på klokkeslettet, `trim-start` på navnet
  (bare første linje). Uten støtte (`@supports not`, eldre iOS/Firefox): samme trimming regnet av Inters metrikk i em, ikke en
  tilpasset pikselmargin. Målt: før −10,8 px (kort navn) / −57 px (tre linjer); etter 0 px (fallback 0,5 px). Vakt: `tools/render/idag-topp.mjs`.
- **I DAG** (`renderIdag`, av `_bookingerKilde`): dagens IKKE-passerte timer; neste stort (38px) + «Tjeneste · varighet»
  + «Neste kunde · om …» (klientside, `tMinTekst`, tegnes på nytt hvert minutt), resten som `.up-row`. «N igjen» til
  høyre; alle passert → «Ingen flere bookinger i dag.»; ingen → «Ingen bookinger i dag.» Story-lenka (`#storyOpenOversikt`,
  dagens `/ledige`-regel uendret) + «Du har N ledige timer …» og SMS-tilbudet bor her. Feil → «Prøv igjen» i I DAG.
- **KOMMENDE:** dagene ETTER i dag, rullende 7 døgn, maks 20 rader, «N neste 7 dager», «Onsdag 18. nov». `_upcoming` er
  ikke lenger kappet på 20 (I DAG skal ha alle dagens). Scroll-beholderen (`#upcomingList`, max-height) er uendret.
  **«Senere i dag»-boksen (`.kom-boks`, 03.12.2026):** dagene skilles med overskrift, ikke med merking på radene (blå prikker ble
  prøvd og forkastet — så ut som en punktliste). Hver ny dag: samme overskriftsstil som «Senere i dag» (`.kom-dag`), ekstra luft over
  (24 px) og HEL strek fra rammekant til rammekant (`.kom-gruppe+.kom-gruppe`, margin −15 px). Neste dag heter «I morgen», dagene
  etter beholder datoen. Ingen sticky overskrift; rader, scroll og tekst uendret; max-height 276 px (én rad mer enn 232, Henrik 03.12.2026 — ~34 % av 375 × 812). Vakt: `node tools/render/kom-dagskille.mjs`.
- **NØKKELTALL:** `.ovs-seg` (valgt = `--ov-seg-sel`, ALDRI blå; 36px knapp, `::after` gir 46px
  trykkflate). `.perbar` er SLETTET (Vekst bruker også `.ovs-seg`). To kolonner (`kpiCardsHtml`), tallfargene arvet (Kunder `.info`,
  omsetning `#35d07a`, gull ved rekord); `fitKpi()` krymper store beløp. ÉN linje under (`#rekordNote`) — se Oversikt-diagram.
- **Bunn-nav:** Oversikt-ikonet er fire fliser (`#ic-oversikt`), strek 1.75 som de andre.
- **Forsidens dashbordklon (`site/no/index.html`) viser fortsatt den GAMLE Oversikt** — bevisst urørt, Henrik avgjør.

### Bookingkalenderen (Oversikt → «Åpne kalender», `#calOverlay`)
- **Ytelse og dagbytte (03.12.2026):** målt i iPhone 13-profil, 4× CPU-throttle, ~320 bookinger: åpning 7 711 → 130 ms, dagbytte
  7 691 → 33 ms. Rotårsak: `osloParts()` laget en ny `Intl.DateTimeFormat` PER KALL, og hvert dagbytte bygde hele dagstripa på
  nytt der hver brikke gikk gjennom alle bookingene (~24 000 formateringer). Nå: ÉN gjenbrukt formatter (`_osloFmt`); `dagSegmenter`
  leser en indeks dag → segmenter (`byggSegIndeks`, bygges på nytt av seg selv når `CAL.alle` byttes ut — ny henting / ny booking);
  dagbytte (`calGoto`) flytter bare markeringen i stripa (`markerDaystrip`) og tegner tidslinja; de fire kallene ved åpning går
  parallelt. Ikke gjeninnfør formatering eller full stripe-tegning per dagbytte.
- **Scroll bytter ALDRI dag (Henrik 03.12.2026):** dagen byttes bare ved trykk i dagstripa eller i datovelgeren (+ piltastene på
  desktop). Sveip-lytteren på `#calDays` er fjernet — den så bare på x, så et skrått sveip nedover byttet til forrige dag.
- **Mobil (≤760): tidslinja viser bare valgt dag, uten dagsoverskrift** (`.cal-grid.en-dag`, 10 px toppluft på aksen og dagen).
  Stengt dag står som «· Stengt» i datoknappen. Desktop viser fortsatt tre dager med overskrift.
- **`/ledige` per dag hentes én gang:** `meldVist` setter `vis_banner:false` lokalt i stedet for å slette cachen (samme utfall).
- Vakt: `node tools/render/kalender-ytelse.mjs` (tallene + at sveip/scroll ikke bytter dag + ingen kall ved bytte til hentet dag).
- **Dagstripa (Henrik valgte forslag 1, 03.12.2026): BLÅTT BETYR BARE «I DAG».** Valgt dag fylt hvit (som før). I dag = blå ring
  (`box-shadow` inset), og UTENFOR brikken med luft når i dag også er valgt. Antall i grått (`.chip-ant`), aldri blått; «–» på stengt
  dag uten bookinger; tomt på åpen dag uten bookinger. Passerte dager dempet (`.forbi`, ikke når valgt). Loddrett månedsetikett
  (`.chip-mnd`, «des») foran den første dagen i ny måned. i dag har `aria-current="date"`, hver brikke en aria-label med dag og antall.
  **Ingen «I dag»-knapp ved datoen:** «I dag» står øverst i datovelgeren (`.cal-mp-idag`) og går tilbake til i dag. Bookingkortene
  er uendret (kort-forslagene ble droppet). Vakt: `node tools/render/kalender-dagstripe.mjs`.
- **«Fjern timen» i detaljflaten (17.12.2026, backend `docs/kontrakt-avlys-timen.md` — backend kaller det å avlyse, dashbordet sier «fjern»):** nederst i detaljvinduet på KOMMENDE
  timer (`kanAvlyses`: status booket og start > nå): rød tekst med søppelbøtte (`FJERN_IKON`, inline SVG i `.ikon`-stilen), ingen boks, midtstilt, 44 px. Trykk → bekreftelse i vinduet
  (`[data-bekreftelse]`, de vanlige knappene `.at-bekr-knapper`): «Fjerne timen til Madhav fredag 18.12 kl 15:00? Tiden blir ledig for andre.» → `POST /bookings/:id/avlys` (ingen body) →
  «Timen er fjernet» og under den en liten dempet linje «Husk å si fra til Madhav.» — INGEN knapp og ingen tekst om telefonnummer (Henrik 17.12.2026; backendens ferdige `melding` brukes
  ikke). BarberHQ sender ingenting selv. 409 → backendens grunn under knappene. Timen merkes `avlyst` i `_bookingerKilde` og `settUpcoming` filtrerer den bort
  fra Oversikt og kalenderen (som en time kunden har avbestilt), også når vinduet lukkes mens kallet går. Merkelapp «Fjernet» når `avlyst_av==='barber'`, ellers «Avbestilt».
  Tilstand: `bkDetalj.avlys`. Vakt: `tools/render/avlys-timen.mjs` (fast klokke, Chromium + WebKit i Docker).
- **«Kom ikke» i detaljflaten:** knappen vises fra starttid (`kanMarkeresKomIkke`). Backend (`4bb3063`) avviser «Kom ikke»/fullført før
  starttid (og på avlyst time) med 409 og en tekst — f.eks. når telefonklokka går foran serverens. Dashbordet viser den teksten under
  knappen (`setBookingStatus` → `{ok,feil}`, `visRadFeil(boks,tekst)`); statusen står som før overalt. Vakt: `tools/render/kom-ikke.mjs` (2b).

### Oversikt-diagram (Oversikt-fanen)
Ett stolpediagram + KPI, én motor. `sliceDaily(daily[], period)` / `sliceMonth(days[], ym)` null-fyller til `[{l,kr,l2,count,new,returning}]` → `renderBarChart(data, period)` (leser `d.l/d.kr/d.l2`). Samme skårne array mater KPI-kortene (Σcount=Kunder, Σrevenue=Estimert omsetning). Diagrammet dekker hele historikken.
- **Perioder:** pill-er (Siste uke=7d / Siste 2 uker=14d / Denne måneden=1.→i dag), rullende, forankret Oslo-i-dag. `daily[]` = 90-dagers vindu fra `/stats`.
- **Månedsvelger:** «Tidligere»-dropdown fra `/stats.months_with_data` (nyest øverst, ekskl. inneværende måned). Valg → `GET /api/dashboard/stats/month?ym=YYYY-MM` (sparse `days[]` + måned-totaler, ym-validering→400) → `sliceMonth` (dag-antall via `new Date(år,mnd,0).getDate()` → korrekt 28/29/30/31) → bytter BÅDE diagram + KPI. Pill↔måned-state isolert (pill-klikk nullstiller dropdown; ingen lekkasje).
- **Ingen tall over stolpene (31.07).** `.cbar-val` (beløp i småskrift over hver stolpe) er fjernet
  helt — både CSS-regelen og `renderBarChart`-markupen. På fullt månedsdiagram (28–31 stolper)
  overlappet tallene hverandre til uleselig grøt. Beløpet bor i HUD-kortet ved trykk (lag 2), som
  allerede viser det større og med kontekst. Ikke legg dem tilbake uten å løse tettheten.
- **Stolpene — GRAFSTIL (Henrik 04.12.2026, godkjent prototype; erstatter colorForRatio-fargen og «myk 3D G»).** ÉN renderer for
  Oversikt (`#chartBars`) og Vekst (`#trend`): `grafStolpe` → `.stolpe` + `.gs-avs` (avsluttet) / `.gs-aktiv` (i dag / inneværende
  måned) / `.rekord`. Markeringen er lik i alle stilene; `<html data-grafstil="gradient|kontur|enkel">` + CSS velger utseendet, så
  bytte av stil eller tema trenger ingen ny tegning. Tokener `--gs-*` (lys i `:root`, mørk i `html[data-theme="dark"]`).
  · **Gradient:** Oversikt — alle stolpene i ÉN gradient festet til grafen (`--graf-h`): mørk blå → lyseblå → grønn → lys grønn
    (#c6f7da), i lys modus slutter den på #2fb36c. Vekst — avsluttede måneder i aksent med mørk fade mot bunnen + toppkant (begge
    modusene; marine er fjernet), inneværende måned i gradienten. · **Kontur:** bare blå gradient (mørk blå → lyseblå) i kant og
    fyll; kanten er en ring i `::before` (maske, 2 px, ingen i bunnen), fyllet er stolpens egen bakgrunn = samme gradient med lav
    alfa (`--gs-blaa-fyll`). Avsluttede måneder i Vekst: kontur i aksent med svakt fyll. · **Enkel:** alle stolpene i aksent med mørk
    fade + toppkant.
  · ⚠ **Ingen uttoning eller fyll mot en FAST farge** (18.12.2026): i mørk modus toner bunnen ut til gjennomsiktig. Før gikk den mot
    #1a2a5c og Kontur-fyllet var rgba(10,10,10,.76) — tilpasset sidebakgrunnen, og et mørkt bånd på flisene i Grafstil-velgeren.
  · **Toppen** (`--graf-h`): Oversikt = medianen av de fem beste dagene i /stats `daily[]` (`grafTopp`, `_grafTopp`; en unormal dag,
    f.eks. før 17. mai, flytter den ikke) — kan ligge under den høyeste stolpen, da får dagene over hele gradienten. Vekst = beste måned.
  · **Aktiv stolpe** (i dag / inneværende måned): ingen toppkant, ingen tekst under («så langt» er borte), spor bak opp til beste
    periode (`.gs-spor`, mørk #17191c / lys #ececef). Gløden (bare transform/opacity, reduced motion: ingen): **flyt** i Gradient/Enkel
    (bånd 24 px hver 96 px, 24 px/s — fast i px, ett bånd om gangen på korte stolper; fargen stolpen har øverst, aldri mørkere enn
    aksent), **stråle** i Kontur (frem og tilbake langs bunnkanten, 2,5 s hver vei, refleks ~30 px opp sidekanten i hjørnene — refleksen
    er bare sidekanten, starter på null og legger seg på med lighten, så det blir ingen strek i hjørnet; ringmasken er teknikken fra
    Border Beam/Magic UI, MIT). Sporet og gløden toner inn når stolpen har vokst ferdig (`grafVisNaarFerdig`).
  · **Gull (bare Vekst):** rekorden = beste AVSLUTTEDE måned (`vekstRekord`, ≥ 2 måneder med data) i 9c-gull (#d4a03f, satin + tynn lys
    toppkant, ingen glød; tallet over i samme gull). Går inneværende måned forbi, beholder den gradienten ut måneden. **Glans** på
    gullet: setTimeout-kjede med ÉN timer (`_glans`), tilfeldig opphold 8–16 s, første rett etter at stolpen har vokst ferdig, pause
    når fanen er skjult, `glansStopp()` ved hver ny tegning. Oversikt har ingen gull.
  · Svake skillelinjer midt mellom kolonnene (`--gs-skille`). Ingen fargeforklaring. 0-verdi = 3px strek i `--ov-null`. Oversikt
    110px stolpeområde, stolpene 58 % (maks 28px), gap 8/4/2px ved 7/14/måned; Vekst 120px (240 ≥ 900px), stolpene 56 % (maks 30px).
  · Første tegning av Oversikt venter på /profile (der `grafstil` står), maks 1,5 s — ingen Gradient-blink, ingen lokal lagring.
  Vakter: `tools/render/grafstil.mjs` (stilene × lys/mørk × 320/375, toppen, rekordregelen, Konto-valget, gløden, glans-kjeden)
  og `tools/render/stolper-dybde.mjs` (standardstilen, entréen, hakking via Chrome-sporing).
- **HUD + touch (lag 2, variant A):** magnetisk `pointerdown`/`pointermove` på `#chartBars`, snap via `getBoundingClientRect`. Valgt stolpe → **kort forankret til stolpen** (`#chartHud`, absolutt i `.chart-wrap`; siden 17.11 flyter kortet OVER stolpeområdet, bunnen 10px over taket, fordi diagrammet ikke har overskrift lenger): dato liten/dempet, beløp stort + «· N kunder» (aldri «klipp»; under Kunder står «fullførte timer», Henrik 04.12.2026), pills nye (blå) / gjengangere (grønn). Løsrevet caret (`#chartCaret`) på stolpe-senter + peker-linje til stolpetopp; horisontal clamping innenfor kort-padding ved kant-stolper; skann-glid `transition:left .09s`. `pointer-events:none` på kort/caret → tap/skann/undo treffer stolpene under. Undo: tap valgt stolpe → `clearSel()`, tap-vs-dra <8px.
- **Entré (27.11.2026, FELLES for Oversikt og Vekst — `stolpeEntre`):** stolpene vokser fra bunnlinja én etter én — `scaleY` 0→1, origin bottom, 700 ms, `cubic-bezier(.2,.8,.2,1)`, 60 ms mellom; tallene over Vekst-stolpene (`.mval`) toner inn når stolpen er oppe (`will-change:opacity` til ryddingen, ellers gir hver ferdig inntoning en layout). Starter når diagrammet kommer til syne (IntersectionObserver, terskel 0,3 — ikke ved lasting), og kjører igjen ved første lasting og periodebytte (Vekst: også tilbake til fanen). **Oversikt — tilbake til fanen og appen i
forgrunnen** (30.11.2026, Henrik): `loadOversikt({bareVedEndring:true})` — stolpene vokser bare opp igjen når tallene er endret;
like tall → diagrammet røres ikke (`renderBarChart` sammenligner med sist tegnede). Forgrunn (`visibilitychange` →
`oversiktVist(true)`) henter tallene OG bookingene på nytt.
**Valgt periode er ÉN tilstand (30.11.2026):** `_valgtYm` (tidligere måned, ellers null → `curPeriod`), satt bare av
`velgPill`/`velgMaaned`. `loadOversikt` leser den (`tegnMaaned` / `tegnPeriode`), så fanebytte, forgrunn og «Prøv igjen» viser
alltid samme periode som knappen. Før tegnet fanebytte siste uke mens knappen sa «Okt 2026».
Vakt: `siste-bookinger.mjs` (forgrunn-, fanebytte- og månedsvalg-sjekkene). Bare transform/opacity (composited); inline-stilene ryddes etterpå så lag 2-løftet ikke arver forsinkelsen. Reduced motion → ferdige stolper. KPI-tell-opp 0→target bare første render (`chartEntered`).
- **⚠ Tekst i forsidens dashbord-kloner driver når dashbordet endres (10.10).** Vekst-demoene (`.rbdemo` i
  «Fem systemer»-radene) viste fortsatt «kvelden før», tankestrek, «SLIK SER DEN UT» og «Del vervelenke» lenge
  etter at dashbordet var endret. `tools/render/forside-klon.mjs` låser klonens UI-tekster til det dashbordet sier
  — endrer du en tekst i `dashboard.html` som også står i en klon, oppdater klonen OG testen.
- **(Historikk — vakta er slettet med den gamle forsiden 08.12.2026.) `produktvisning.mjs` teller bare EKTE kort (10.10).** Mobil-karusellens uendelige loop (`559137b`) legger
  kopier (`.pv-klon`, `aria-hidden`, `inert`, uten `data-i`) foran og bak; kalenderkortet er scenen `.ks-cal`
  (`2bb95da`) med `.pv-scale`/`--ph-s`. Testen krasjet på det gamle kortet (`.cal-pop`/`#calRows`) og målte kopier
  som kort — rettet. Tilstand 6 er avklart: fasit 56/96 px (`2631d4c`),
  målt mot backend-render (bookingsiden skjuler `#bk-back` siden backend `5664384`).
- **⚠ Klonens rekord-terskel er `>=`, produktets er `>`.** `dashboard.html` bruker
  `var beaten = hasRecord && p.current_week_revenue > p.best_week_revenue`; scenens demo i `site/no/index.html` bruker
  `maalRev*e >= FORRIGE_REKORD`. Ved NØYAKTIG likt beløp tenner klonen gull der produktet
  ikke gjør det. I demoen er det uten betydning (10 550 passerer 10 100 med god margin), men
  avviket er reelt og skal ikke «ryddes» ved å endre produktet — det er klonen som er
  koreografi. Se også notatet om at gull-timingen i klonen er demo, ikke produktatferd.
- **Uke-rekord (lag 4) — KUN pill-modus inneværende uke:** `current_week_revenue`/`best_week_revenue`/`best_week_start` fra `/stats` (backend-beregnet, on-read/Oslo, best = MAX ferdige uker). Gull-KPI (`#estRevValue` gull-gradient + drop-shadow-glow + puls) tenner kun ved `current > best` OG `curPeriod==="uke"`. Dempet «Beste uke: X kr · [mnd]»-fotnote ellers.
- **Persentil + «X kr unna» — KUN pill-modus inneværende uke, MAKS ÉN LINJE (17.11):** fra `/stats.weekly_revenue` (`[{week_start,revenue}]`, all-time ferdige uker, on-read/Oslo, `max==best_week_revenue` per konstruksjon). `renderWeekInsight` skriver i SAMME `#rekordNote` som `applyRekord`. Prioritet: rekord slått → «Ny rekord denne uka» (gull, `applyRekord`) · ≥80 % av beste → «X kr unna din beste uke noensinne» · ≥6 uker og pct≥50 → «Bedre enn X % av dine egne uker» · ellers fotnoten «Beste uke: X kr · [mnd]». Fremdriftsstripa (`#weekInsight`/`.wi-*`) er FJERNET. 2uker/måned: bare fotnoten; historisk måned: tom.
- **Merk (aldri sett live):** mot volum-test er `current_week` (~10 550) « `best` (13 950 = 76%) → persentil + rekord-bar naturlig SKJULT. «unna»/«rekord»-tilstand kun Playwright/deterministisk verifisert. `gull-demo.cjs`-fixtur (backend-repo) kan heve `current` over tersklene for å se dem live.
- **«Hentet inn av BarberHQ» er FJERNET fra Oversikt og Vekst (27.11.2026, Henrik).** Komponenten (`tegnHentetInn`,
  `renderDrivenBy`, `renderVekstHentet`, `ovs*`-byggerne, `ovsAttrPeriod`, `.hi-*`/`.pv-*`/`.gr-*`, PÅ VEI) og testene
  (`hentet-inn-feil`, `attribusjon-kr`, `attribusjon-aktivert`, `drevet-av-panel`, `oversikt-drivenby-basis`) er slettet.
  `api.attribution` lever: Vekst-kortet på Konto (`lastKontoHentet`) leser `period=maaned`. Oversikt/Vekst kaller den aldri.

### Lojalitetsprogram (Vekst-fanen)
Ett trekkspill (`#accLoyal`) nederst i «Personlig»-lista, under Verving — speiler Vervings struktur:
INNSTILLINGER øverst, READ-ONLY oversikt under. **UI-navn «Lojalitetsprogram»; koden beholder `loyalty_*`**
(id-er `#loyal…`). Pill-rollen på bookinger heter `lojalitet`.
- **Kontrakt** `GET /api/dashboard/loyalty` → `{ enabled, threshold, pct, activated_at, count_history,
  participants[{customer_id,name,phone,opt_in_at,stamps,reward_ready}],
  eligible[{customer_id,name,phone,last_visit,completed_count}],
  totals{in_progress,ready,redeemed_month,participants,eligible} }`. `stamps` = inneværende runde (0..terskel,
  eksakt multiplum vises som terskel); `reward_ready` er UAVHENGIG av stamps. `totals` er populert også når `enabled:false`.
- **Ett kall** (`api.loyalty`) mater innstillinger + deltakerliste + kandidater. Ingen `/customers/recent` lenger — kandidatene er `eligible` (backend-filtrert, ekskluderer deltakerne). `completed_count` skiller stamkunde fra engangskunde.
- **Innstillinger:** program på/av (`loyalty_enabled`), terskel `<select>` 5–20 (default 10), belønning 20–100 steg 10 («Gratis klipp» ved 100 / «X % rabatt»), «Tell med klipp fra før» (`loyalty_count_history`, tilstands-speilet hjelpetekst). Lagres via `PUT /settings`; 403 → «Se abonnement»-lås. **Bekreftelse før av** (uthentede belønninger `ready` + de som `slutter å samle`) og **før terskel/pct-endring** mens `in_progress>0` (revert-til-lagret ved Avbryt).
- **Deltakere (opt-in):** kan-hente ALLTID øverst, så flest klipp. «X av terskel», klikk-kopierbart nummer, grønn «Kan hente». `reward_ready`+`stamps<terskel` → linje «Ubrukt belønning fra forrige runde». Diskret **person-minus-ikon** (ikke søppelbøtte — sletter ingenting) → bekreftelse UNDER raden («Kunden slutter å samle. Klippene beholdes.»); pill står. `has_unused_reward:true` i PUT-svaret → toast om at belønningen gjelder fortsatt.
- **Legg til kunde (opt-in):** `eligible` med `completed_count`, én «Legg til» per kunde, **ingen «legg til alle»**. `PUT /api/dashboard/customers/:id/loyalty {opt_in}` → `{customer_id,opt_in,opt_in_at,has_unused_reward}` (`api.loyaltyOptIn`).
- **Pill på bookinger:** `discountPill` → `rolle==='lojalitet'` gir «Lojalitet · Gratis klipp» (pct 100) / «Lojalitet · X %». Dekker Kommende + full liste + detalj-modal. Verving vinner ved kollisjon — backend sender ett objekt.
- **Basis:** skjoldes som de andre Vekst-accordionene (`skjoldVekstFlater` inkluderer `#accLoyal`), UTEN eksempeltall og UTEN «Eksempel»-merke — `loadLoyalty` returnerer tidlig ved `erBasis()` (ingen `/loyalty`-kall). Se Basis-visning.
- Render: `tools/render/lojalitetsprogram.mjs` (av / på-tom / på-liste / etter-innløsning + interaktive tilstander + pill + basis, 320/375, mørk/lys).

### Anmeldelser (Vekst-fanen, 08.12.2026)
Rad sist under PERSONLIG (`#accAnmeld`, knappen `#anmRad` — IKKE `.acc-head`, for trekkspill-klikket bindes på alle `.acc-head`)
som åpner arket `#anmBackdrop` («Legg til booking»-skallet). Ingen Vekst-lås: gjelder alle planer.
- **Kontrakt** (backend `src/lib/anmeldelser.js` + `src/routes/dashboardAnmeldelser.js`): `GET /api/dashboard/anmeldelser` →
  `{anmeldelser[{id, booking_id, navn («Ola N.»), kundenavn, tjeneste, time, rating, tekst|null, kanal, opprettet, oppdatert, svar,
  svar_tidspunkt, rapportert, rapportert_tidspunkt}], antall, snitt, snitt_vises_offentlig}`. Anmeldelser publiseres med en gang
  (Henrik 08.12.2026): ingen ventende eller skjulte, så dashbordet har ingen felt for det. `PUT|DELETE …/:id/svar`, `POST …/:id/rapporter
  {grunn?}`. Barberen kan aldri slette eller endre en anmeldelse.
- **Raden:** «4,5 ★ · 6» fra 3 (`snitt_vises_offentlig`), ellers antallet, «Ingen ennå» uten. Undertekst «Det kundene sier om besøket.».
- **Arket:** barberens faste QR øverst (`GET …/anmeldelser/qr` → `{url (…/r/q/<slug>), qr_svg}`, satt inn som DOM via `anmQrNode`,
  fyller den hvite boksen — SVG-en har egen marg) + «Lagre bilde»: PNG fra `GET …/anmeldelser/qr.png` via den delte `hqDel` (iPhone:
  delingsmenyen → kamerarullen; PC: nedlasting), filnavn `anmeldelse-qr.png`, toast «Lagret» (bare her). PNG-en forhåndshentes når arket
  åpnes (iOS må dele i selve trykket). Så linja om hvordan anmeldelser kommer inn, så kortene nyeste først. «Svar» og «Rapporter» er
  dempede tekstknapper; «Fjern svar» bare ved endring av et svar. Feilmeldingen i feltet forsvinner så snart barberen skriver.
- **Bryteren «Spør om anmeldelse i SMS-påminnelsen»** rett under QR-delen (`#tog-anmPaam`, dashbordets `.sw.sw-green`): leser
  `i_paaminnelse` fra `GET /anmeldelser`, lagrer med `PUT /anmeldelser/innstillinger {i_paaminnelse}` → `{i_paaminnelse}` (lagret verdi).
  Feil → tilbake + kort melding. Mangler feltet → ingen bryter. Ingen lås. Escape lyttes på dokumentet mens arket er åpent (en
  disabled bryter mister fokus til <body>).
- **Ingen «Be om anmeldelse» i booking-detaljen** (sak C utgikk 08.12.2026). `/r/*` proxes til backend (netlify.toml).
- Vakt: `tools/render/anmeldelser.mjs` (mock i kontraktens form, 320/375 × mørk/lys, `fixtures/anmeldelse-qr.svg` = backendens qrSvg).

### Varsler: «Få varsel når noen booker» (web-push, 18.12.2026)
Kontrakt: backend `docs/kontrakt-web-push.md`. Barberen får varsel når KUNDEN booker, avbestiller eller flytter på bookingsiden.
Tittel og tekst kommer ferdige fra backend («Ny booking» / «Avbestilt» / «Flyttet» — «Ola, fredag 15:00, Skinfade») og vises som de er.
- **Service worker `site/no/sw.js`, scope `/no/`: BARE varsler** — ingen fetch-handler, ingen cache (ETag-«ny versjon» virker som før).
  `Cache-Control: no-cache` i netlify.toml. Registreres først når barberen slår på varsler. `tag` fra backend: ny hendelse på samme
  time erstatter den forrige.
- **Trykk på varselet → kalenderen på dagen** (`openKalender(dag)`): åpent dashbord får `postMessage {type:'bhq-varsel', dato}`,
  ellers åpnes backendens `url` (`/no/dashboard.html?booking=…&dato=…`), som dashbordet leser og rydder bort. Testvarselet har ingen dato.
- **Utrulling styres i backend:** alt vises bare når `GET /push/status` sier `tilgjengelig: true` (først `grand-barber`, så alle).
  Status spørres med `?endpoint=` når enheten har et abonnement; `abonnert` = DENNE enheten.
- **Kortet på Oversikt** (`#varselKort`, stilen til hjemskjerm-kortet): «Få varsel når noen booker» + «Slå på» / «Ikke nå». ÉN gang
  per enhet (`bhq-varsel-kort` = 'ferdig' etter «Ikke nå», slått på eller nektet). Aldri samtidig med hjemskjerm-kortet; siden live,
  «Få din første booking» avgjort.
- **Konto → Varsler** (`#kontoVarsler`, mellom SMS og Utseende; Henrik 18.12.2026): INGEN brytere og ikke segmentert valg.
  FØR påslag (`#varselAv`): bjelle i grå sirkel, «Få varsel på telefonen» (PC: «… på denne enheten»), dempet «Når noen booker, og
  rett før timene dine.», `.btn` «Skru på varsler» i full bredde. ETTER påslag (`#varselPaaBoks`): grønn bjelle, «Varsler er på» /
  «På denne telefonen»; «Hva vil du få varsel om?» med to runde avkrysninger (`role=checkbox`, valgt = grønn med svart hake, hele
  raden trykkbar): «Nye bookinger og endringer» = `ved_booking`, «Før hver time» = `for_timen` (kryss → 30, fjernet → null; under
  den «30 min før» / «1 time før», valgt = kant og tekst i `--ink`). Ingen valgt → «Velg minst én for å få varsler.». Nederst
  bare «Skru av varsler», dempet og venstrestilt (melder av enheten → kortet fra før påslag; innstillingene røres ikke). Ingen
  testknapp: et vellykket påslag (Konto og kortet på Oversikt) sender selv ETT testvarsel (`sendTestvarsel`, POST /push/test);
  404/slettet → kortet fra før påslag med beskjed, annen feil → «Fikk ikke sendt et testvarsel. Varslene er skrudd på.».
  **Påslag skriver ingenting** (Henrik 18.12.2026): skjermen viser det som er lagret; første gang gir backend standarden (bookinger
  på, før timen av). Unntak: står begge av ved påslag, settes `ved_booking` på (`etterPaaslag`, både Konto og kortet på Oversikt).
  Innstillingene gjelder BARBEREN (alle enhetene): `GET/PUT /push/innstillinger`, PUT med bare det som er endret, feil → tilbake +
  «Klarte ikke å lagre. Prøv igjen.». Der varsler ikke kan slås på, en tekst i stedet for knappen: iPhone i Safari (ikke fra
  Hjem-skjermen) → «Varsler virker når BarberHQ ligger på Hjem-skjermen. Trykk [Del-ikon] Del → Legg til på Hjem-skjerm …» (også i
  kortet, i stedet for «Slå på»); innebygd nettleser; blokkert; iOS under 16.4.
- **`Notification.requestPermission()` kalles FØRST i trykket** (ingen `await` før) — iOS krever det.
- ⚠ `.hs-kort .btn{display:inline-flex}` slår `.hs-kort [hidden]` (samme spesifisitet, lenger ned) → `.hs-kort.vs-kort [hidden]`.
- ⚠ **Draft:** draftens API-stubb er en service worker på `/`. `/no/sw.js` (scope `/no/`) tar over dashbordet når varsler slås på —
  i draft-kopien MÅ `/no/sw.js` derfor også svare på API-kallene, ellers går de til prod.
- Vakt: `node tools/render/varsler.mjs` (push-API-et etterlignet; sw.js kjørt i Node; 320/375 × mørk/lys).

### Lag story → Info (18.12.2026)
«Lag story» (`#storyOverlay`) har øverst «Ledige timer | Info» (`.ovs-seg`). Info har TO faner som stegene i Din side (`.dv2-steg`):
**«Priser»** (`kort=priser`) og **«Åpningstider»** (`kort=tider`). Betalingsmåtene står nederst på Priser og adressen nederst på
Åpningstider — backend tegner dem, og mangler de, lages kortet uten den delen. Det finnes ingen kort for betaling, adresse eller info
(400), og ingen tekst om å legge dem inn. Alle planer.
- **Kontrakt:** backend `docs/kontrakt-info-og-for-du-drar.md`. `GET /api/dashboard/story/info/{data,preview,render}` med `kort`, `tittel`,
  `lenke` og for Priser `variant=nye`, `skjul_tillegg=1`, `side`. `/data` → `kort.{priser,tider}.{kan_lages, grunn, grunn_tekst, standardtittel}`;
  priser også `tillegg`, `betaling`, `sider_per_lenke`; tider `adresse`. 409 `{error,kode}` fra `/preview` = kortet kan ikke lages (kode = grunn).
- **Priser:** «Nye priser» (standardtittelen blir «Nye priser», aldri betaling) og «Vis tillegg» (bare med tillegg). Flere prisbilder blas
  under forhåndsvisningen («Bilde 1 av 2»); Del/Last ned gjelder bildet som vises. Antallet leses av `sider_per_lenke` når `/data` ble hentet
  for samme `variant`/`skjul_tillegg`, ellers av det iframen melder (`{type:'info-story', sider}`) — Priser og Nye priser kan ha ulikt antall.
- **Kan ikke lages:** `varierende_tider` → «Du har varierende tider. Bruk Ledige timer i stedet.» + «Gå til Ledige timer»;
  `mangler_tjenester` / `mangler_tider` → backendens `grunn_tekst` + lenke til Tjenester & tider (`INFO_GRUNN`).
- **`/data` hentes på nytt** hver gang Lag story åpnes og hver gang «Info» velges (`hentInfo`) — aldri gjenbrukt. Innom Ledige timer og
  tilbake: det som står, vises imens og tegnes bare om når svaret er endret; feilet oppfriskning beholder det gamle.
- **«Prisene er endret»** (Tjenester & tider, `ENDRING_LINJER`): etter lagret prisendring på publisert side åpner «Lag story» rett på
  Info → Priser med «Nye priser» (`aapneStory({type:'info',kort:'priser',nye:true})`). Vakt: `tools/render/pris-endret.mjs`.
- Vakt: `node tools/render/info-story.mjs` (testmal; fixturen regner svarene av det som er lagret, så «lagre i Tjenester & tider → ny
  åpning viser det» er dekket). `INFO_MAL_BACKEND=<backend-mappa>` lager bare bildene, med backendens egen mal.
- ⚠ En draft-stubb må lagre det barberen lagrer (og tåle at iOS stopper service workeren). 17.12 hadde stubben Info-statusen hardkodet,
  og det så ut som dashbordet ikke oppdaget en ny betalingsmåte.

### Kampanjeplakater (Vekst-fanen)
Fullskjerm-editor (`#plakatOverlay`) i `dashboard.html`, åpnet fra to «Generer plakat»-knapper: én i
Verving-trekkspillet, én i Lojalitet-trekkspillet (`#loyalLeggTilWrap`, kun når programmet er PÅ).
Knappen setter `kampanjetype` (`verving`/`lojalitet`) for hele økten. Hele flaten er Vekst —
`erBasis()` sender til abonnement. Tilstand i sessionStorage (`bhq-plakat`), overlever refresh.
**Base-editoren er pushet og live** — prod-testet på dashbordet 09.09. Det som (per 10.09) IKKE er
pushet er testrunde-fiksene (bug 3 / beslutning 4–7 / kamerarull / miniatyr-cachebuster / lys-gating).
**Backend-kontrakt:** `GET/POST /api/dashboard/plakat/{preview,render}` + `GET /plakat/{layout,regler}`
(`docs/08-kampanjeplakater.md` Del 8, backend-repo) — prod-verifisert 09.09.
- **Skjerm 1 «Velg plakat»:** TRE maler i editoren — `mal1` «Uten bilde» (0), `mal2` «Ett bilde» (1)
  og `fire` «Fire bilder» (2×2, 4 bilder). Tre like kort, ingen anbefalt-tier, ingen «Flere maler».
  (Backend utleder mal av bildeantall og støtter fortsatt FEM — `mal3`/`mal4` for 2/3 bilder — men
  editoren er strammet inn og sender bare 0/1/4 bilder; `mal3`/`mal4` er fjernet fra picker.) **Alle malene kan velges
  (Henrik 03.12.2026; før låst når galleriet hadde for få bilder):** en mal med flere bildeplasser enn galleribilder får kortet
  `.tom` («Tom bildeplass»/«Tomme bildeplasser», ingen miniatyr) og åpnes med TOM plass. `plasserFor()` gir alltid `antall`
  plasser (tom = `null`, aldri en kortere liste — backend utleder malen av `plasser.length`, så en kortere liste ville stille gitt
  en annen mal). I forhåndsvisningen er en tom plass et grått plassholderbilde «Velg bilde» (`tomPlassBilde`, PNG-data → POST);
  **Last ned/Del er sperret til alle plassene har bilde** (`komplett()`, linja «Velg bilde for alle plassene først.»;
  `hentPlakatBlob`/`forberedDelBlob` nekter også). Bildevelgeren åpner også med tomt galleri (bare Kamerarull-ruta); «Endre bilde»
  virker på en tom plass, «Beskjær» bare med bilde. Lat-lastede
  miniatyrer (`GET /render?bredde=400&v=<utseendeVersjon>` — cache-buster fra `/regler.barber`, så
  PNG-en fornyes ved design-/profil-bytte); **kort med tom bildeplass henter aldri miniatyr** (render-test: `renderKall == kort med miniatyr`).
  Vakt for tomt galleri: `tools/render/bildeopplasting.mjs` (plakatdelen).
- **Skjerm 2 «Rediger»:** levende preview i iframe via `srcdoc` (POST når en celle bærer
  kamerarull-base64, GET ellers — iframe kan ikke navigere til POST). Kontroller: format 4:5 / 9:16
  (filtrert per bildeantall), skjoldstyrke-slider (område fra `/regler`, kun når malen har skjold,
  **plakat-globalt/fullflate — uavhengig av valgt celle**), QR + Lenke-avkryssing (QR kun visse format),
  Last ned + Del (`navigator.share` → PNG-blob, fallback nedlasting). Debounce 250 ms; nøytral feilstate
  ved 400/403/5xx.
- **Cachebuster `v=utseendeVersjon` på ALLE plakat-URL-er** (miniatyr + preview + render) — copy (rabatt/
  terskel) og font/palett leses fra barber-RADEN, ikke query, så uten `v=` cacher HTTP-en gammel copy.
  **Kilde er en DELT top-level `var _plakatVersjon`** (`utseendeVersjon()` leser den), med **to skrivere:**
  `hentRegler` (fra `/regler.barber.utseendeVersjon` ved editor-åpning) OG `api.saveSettings` (fra `PUT
  /settings`-RESPONSENS top-level `utseendeVersjon` ved innstillings-lagring i Vekst-fanen — utenfor plakat-
  IIFE-en). **`settPlakatVersjon` er MONOTON** (skriver aldri eldre over nyere → et `/regler`-svar underveis
  fra før en PUT overskriver ikke den ferske PUT-versjonen). Ikke bryt denne delte kilden.
- **Layout (`.pk-layout`):** enkeltkolonne på mobil (plakat → knapper → kontroller); **to kolonner ≥768px**
  (plakat ~460px venstre, knapper+kontroller høyre). **«Del» skjules ≥768px** (`navigator.share` er mobil-
  sentrisk; på desktop faller den til nedlasting → misvisende ved siden av «Last ned»).
- **Lag 3a — celle-valg:** trykkflater lagt over iframen (geometri fra `/layout`, samme skalering,
  align < 2px); ett-bilde-mal har implisitt valgt celle (`p.valgtCelle`). Valget styrer «Beskjær»/«Endre
  bilde»-knappene (se under). 2×2 uten valg → knappene deaktivert + hint «Velg et bilde først».
- **Lag 3b (beslutning 5) — dra tekstblokken:** på ekte tekst-geometri fra `/layout.tekst`,
  midtstillings-hjelpelinjer, lokal flytting (ingen fetch per piksel), én reload ved slipp, offset
  `tdx/tdy` i lerret-piksler. Mal 1 (flex) → backend gir `tekst:null` → ingen flytt-boks.
- **«Beskjær» / «Endre bilde» — tekstknapper (`.pk-bildeknapper`), IKKE celle-hjørne-ikoner** (de er
  fjernet). Virker på VALGT celle (`valgtCelleData(p)`); skjult ved mal 1 (ingen celler). Egen rad under
  plakaten (mobil) / øverst i høyre kolonne (desktop).
- **Lag 3c (beslutning 6) — beskjæring:** «Beskjær» på valgt celle → Cropper låst til cellens aspect, rect
  i bildets egne piksler klampet innenfor bildet; **kryss lukker OG lagrer** (ingen «Bruk»-knapp), på `<body>`.
  **⚠ `checkCrossOrigin:false` + `checkOrientation:false` + ingen `img.crossOrigin`** — R2 sender ikke CORS,
  og Cropper ville ellers gjort en egen CORS-request (crossOrigin+timestamp) → død crop. Rect-only crop
  trenger ingen ren canvas. Se «Kjent brutt på live» i Bildeplasserings-system.
- **Beslutning 7 — «Endre bilde»:** knapp på valgt celle → bildevelger (galleri, på `<body>`) → lagres i
  `p.bilder[slot]`. **⚠ Kamerarull-bilder er base64 (`{data,width,height}`, ingen `.url`/`.id`)** — alt som
  leser bilde-objektet MÅ håndtere BEGGE former: crop `img.src=bilde.data||bilde.url`; `plasserData` sender
  `{data}` vs `{image_id}`; `miniatyrQuery` (GET, kan ikke bære base64) faller tilbake til standard galleri-
  bilde for cellen. (Base64-vs-URL-forveksling har brutt crop to ganger.)
- **Bildevalg er GLOBALT per mal, delt på tvers av kampanjetype — BEVISST (10.09), ikke en glipp.**
  `p.bilder`/`p.rects` ligger på plakat-objektet i `PS.plakater`; `PS.kampanjetype` er ÉN sesjonsverdi. Så
  samme bilde/utsnitt vises på både verving- og lojalitet-plakaten — kampanjen skiller kun TEKSTEN (copy).
  Barbereren bruker samme salong-foto på begge. Ikke «fiks» dette til per-kampanje uten at Henrik ber om det.
- **Del 2 — kamerarull:** «Velg bilde» har en Kamerarull-flis (file input) → nedskalert base64 (jpeg)
  i cellen → POST-veien til preview/render. Nedskaleringen er **cellebevisst**: fullflate-celle
  (bredde ≥ 60 % av lerretet) → 2160 px lengste kant, kvadrant → 1080 px (se `maksKant`).
- **Bakgrunnen arves — velges IKKE i editoren:** `bakgrunnFraBarber()` gir «lys» eller «mork» av barberens modus
  (`hentDesign` → `GET /api/dashboard/din-side` → `utseende.color_mode`; `GET /api/dashboard/design` finnes ikke i backend
  etter 15.12.2026 — før 18.12 fikk derfor alle plakatene mørk bakgrunn, og vaktas mock svarte på den døde ruta så testen
  var grønn likevel; mocken svarer nå 404 der). Plakaten har bare de to: beige (sand-paletten) er fjernet i backend 18.12.2026, og
  `background=beige|sand` gir 400; `barber.morkSperret` finnes ikke lenger i `/regler`. **Gated per mal:**
  `bakgrunnFor(p)` sjekker `/regler.maler[*].formater[fmt].bakgrunner` (matchet på `.bilder = antall`);
  er utgangspunktet «lys» men lys ikke tillatt for malen (i dagens spec mangler mal 2, mal 4 og 2×2
  lys-variant — men lista leses fra `/regler`, hardkodes aldri), tvinges mørk. Fail-closed: manglende/ukjent `/regler` → mørk. Editoren sender aldri en bakgrunn backend 400-er.
  Samme gating på render/preview OG `/layout` (geometrien avhenger av bakgrunn). `skjoldStyrke` leses
  også fra `/regler`.
- **Render-test:** `tools/render/plakat-editor.mjs` (skjerm 1, skjerm 2, mal1-uten-slider, 403-feilstate,
  lag 3a 2×2, 3b dra, 3c crop, beslutning 7, del 2 kamerarull) @320/375.

### Bildeplasserings-system (slots) — HISTORIKK for frontend (v1 fjernet 08.12.2026)
Slot-visningen, bildevarselet og opplastingen i dashbordet er borte; v2 har egne bildefelt i dinside-v2.js. Crop-modalen
(`_openCropModal`) og iPhone-zoom-modellen under brukes fortsatt av v2. Backend-delene (slots i `images`, `byggSideFraBarber`) gjelder.
- `images` har `slot` (portrett/hero/galleri) + `sort_order`. Barbereren trykker en slot-boks per layout → laster opp dit. Galleri-grense 10; erstatning av portrett/hero sletter gammelt helt (DB+R2). `PATCH /images/:id/slot` flytter. Layout-bytte hard-sletter (DB+R2), transaksjonssikret (BEGIN/COMMIT/ROLLBACK, R2 best-effort utenfor transaksjon).
- `byggSideFraBarber()` leser slots (ikke opplastingsrekkefølge) — barberens plassering styrer siden.
- **Bildekrav per layout eies av BACKEND (10.10).** `GET /api/dashboard/design` og svarene fra
  `POST`/`DELETE /images` bærer `bildekrav: {[layout]:{felt,baerer,reserve,maks}}` og
  `bilde_status: {[layout]: null|'reserve'|'mangler'}`. Dashbordet har INGEN egen layout→bilde-liste:
  `renderSlotView` og hjelpeteksten (`layoutHint`) leses av `felt`/`maks`. Ved `'mangler'` for VALGT layout
  vises bildevarselet (låste tekster i `BILDE_VARSEL`) KUN i Design: `#layoutBildeVarsel` under layoutvalget
  (`oppdaterBildeVarsel()`). **Ikke i Bilder (13.10):** når Bilder er åpen, er den tomme boksen oppfordringen;
  under tom portrett-boks står lenka «Har du ikke et portrett? Velg en annen layout.» (`data-velg-layout` →
  `aapneLayoutvalg()`). «Din side» har ett åpent trekkspill om gangen, så banneret i Design dekker «Bilder
  lukket». **Ingen forhåndsvisnings-lås (13.10):** boksene er trykkbare også når layouten bare er valgt, ikke
  lagret (bilder hører til slot, ikke layout). Første opplasting i ulagret layout lagrer layouten ETTER bildet
  (`lagreLayoutEtterOpplasting`, `PUT /design {layout}`); feiler den, står en varig feillinje (`#bilderFeil`)
  i stedet for «… er lagret», og `savedLayout` røres ikke. `'reserve'` (Hero uten forsidebilde, med galleri) gir en
  dempet linje ved forsidebilde-feltet. **Ingen slettebekreftelse** (fjernet 10.10): sletting skjer med en
  gang, også av layoutens siste bilde; varselet kommer etterpå av `bilde_status` i DELETE-svaret. ÉN setter
  (`settBildeData`). **Mangler feltene (gammel backend): ingen varsler OG ingen bildefelt** — frontend må
  derfor ikke deployes før backend leverer kontrakten. Render: `tools/render/bildevarsel.mjs`.
- **Crop:** Cropper.js 1.6.2 self-hostet i `site/no/lib/`. Beskjær-ikon (modal) + ×-ikon per bilde. «Din side»-crop er destruktiv (canvas→blob→`PUT /api/dashboard/images/:id`, bevarer slot/sort_order); plakat-crop er rect-only. Aspect: portrett 1:1, galleri 3:4, hero 9:19.5, plakat 4:5/9:16.
- **iPhone-zoom-modell (11.09) — begge crop-verktøy.** Fast crop-boks i slottens/cellens aspekt (fyller modalen, ikke dragbar/skalerbar); bildet flyttes og zoomes BAK boksen. Cropper: `viewMode:3` (lerretet fyller alltid containeren → zoom-gulv, ingen tomme/svarte kanter), `dragMode:'move'`, `cropBoxMovable:false`, `cropBoxResizable:false`, `autoCropArea:1`, `toggleDragModeOnDblclick:false`. Åpner på min-zoom. Aspekt-badge viser fast format. **`viewMode:1` er FEIL her** — den krymper boksen mot et innpasset bredt bilde, boksen fyller da ikke modalen.
- **Default-layout for ordre-bygde barbere er `showcase`** (`bygg-barber.js STANDARD_DESIGN.layout`, alle bilder → `galleri`); DB-default er `direkte` (ingen bilder). Portrett (profil) og hero er **opt-in** — må velges manuelt i Din side. **Galleri 3:4 er derfor den eneste slotten i faktisk default-bruk** — der betyr crop-kvaliteten noe.
- **⚠ Kjent avvik — portrett-crop viser KVADRAT, siden viser SIRKEL.** Portrett rendres med `border-radius:50%` (`.portrait img`), men crop-boksen er et 1:1 kvadrat → hjørnene barbereren ser i croppen finnes ikke på siden. Sirkel-crop-boks er teknisk mulig (CSS på `.cropper-view-box` + dimme utenfor sirkelen), men **droppet 11.09**: portrett er opt-in og lite brukt (default er showcase/galleri) — ikke verdt tiden. Ikke gjenoppdag.
- **⚠ Hero-crop er IKKE WYSIWYG — utsnittet avhenger av kundens viewport.** Hero vises full-bleed (`.hero-media inset:0` i `.cover{min-height:100vh}`, `object-fit:cover; object-position:50% 42%`) mot SKJERMEN, ikke en pinnet 9:19.5-boks. Crop-boksen (9:19.5) er derfor kun sann for en ≈9:19.5-telefon. Målt med samme bilde: smal 0.462 → 99,9 % vertikalt synlig; vanlig telefon 0.562 → ~82 % (**~18 % tap**); nettbrett 0.75 → ~61 % (**~38 % tap**, øverste + nederste åttedel forsvinner). 42%-biasen skyver i tillegg vinduet opp. Prinsipielt umulig å gjøre WYSIWYG i dagens full-bleed hero-design (backend) — ikke en crop-sak. Ikke gjenoppdag.
- **✅ «Din side»-croppen VIRKER på live (korrigert 11.09 — «KJENT BRUTT PÅ LIVE» var FEIL diagnose).**
  Croppen LESER piksler (`getCroppedCanvas().toBlob()`), men slot-bildet lastes **SAME-ORIGIN** via
  Netlify-proxyen `/images/raw/:id`: `dashboard.js` returnerer den RELATIVE URL-en (`/images/raw/<id>?v=…`),
  `images.js` er en «proxy fra R2 — same-origin, ingen CORP-problem», og `netlify.toml` proxyer `/images/*`.
  Same-origin ⇒ canvasen taintes ALDRI ⇒ `getCroppedCanvas` fungerer. Den gamle linja antok at bildet kom
  fra R2 pub-hosten (`pub-…r2.dev`, kryss-origin uten ACAO) — det gjelder IKKE dashboardets slot-bilder,
  så ingen bucket-CORS-fix trengs.
  **⚠ Guardrail (ikke bryt):** crop-canvaset MÅ laste via den relative URL-en. ALDRI rewrite til
  `api.trybarberhq.com` eller R2 pub-hosten — det gjør bildet kryss-origin og gjeninnfører hele
  CORS-avhengigheten (+ en cache-mode-felle). Samme for opplasting: relativ `/api/dashboard/images`.
  (`#cropImg crossorigin="anonymous"` er et ufarlig levn — no-op på same-origin; kan ryddes senere.)
  **Plakat-croppen** er rect-only (`getData`/`getImageData`, ingen piksel-lesing) og kjører med
  `checkCrossOrigin:false` + `checkOrientation:false` uten `img.crossOrigin` — uendret.

### Ordre → barber (Modell B — automatisk)
- Ordre inn → `buildBarberFromOrder(orderId,{pool})` (`src/lib/`) kjøres AUTOMATISK: egen transaksjon, idempotent, `rows[0]`-safe. Slug mot `barbers`, INSERT barbers, UPDATE `orders.barber_id`, re-knytt onboarding-bilder, auto-tildel slots (galleri maks 10; hero → første bilde; direkte → ingen; portrett ALDRI auto). Ved suksess: `orders.status = 'forhandsvist'`.
- **Telegram-varsel** med 2 inline-knapper: 👁 Forhåndsvis (ren URL, `/{slug}`) + 📧 Send e-post (callback → `sendSideKlar`, setter `side_klar_sendt_at`, `editMessage` fjerner knappene + «✅ E-post sendt»). Ingen bygg-/endre-/re-send-knapp — bug-flyt går via ordre-ID → Code manuelt.
- **Webhook:** `POST /api/telegram/webhook`, sikret med `TELEGRAM_WEBHOOK_SECRET` (`X-Telegram-Bot-Api-Secret-Token`, fail-closed 401). `setWebhook` med `allowed_updates:['callback_query']`. `side_klar_sendt_at TIMESTAMPTZ` på `barbers` = idempotens på e-post-send.

### Feedback (idé + support)
- `POST /api/feedback` (`type: idea|support`) → Telegram (viser meldingsteksten) + e-post til info@. Idé beriket med barber-kontekst fra sesjon; support offentlig m/rate-limit. Erstattet to feil: `support.html` POStet til `/api/orders` (fantom-leads, tekst forsvant i payload), og dashboard «Ideer & ønsker» var død UI (`console.log`). Begge nå: ekte POST, suksess kun ved 2xx, mailto-fallback.

### Tagline/bio + font
- `tagline`-kolonne er skilt fra `bio`: `bygg.js` mapper `tagline → {{SPECIALTY}}`, `bio → {{BIO_BLOCK}}`; `fyll.cjs` fjerner tom `.sub` rent. Dashboard Profil-fane har to valgfrie felt (Tagline + Beskrivelse). Onboarding rører ikke tagline/bio.
- **Font-levering kundeside:** Space Grotesk + Plus Jakarta Sans base64-embeddet i templates (Railway CSP `font-src 'self' data:` blokkerer Google Fonts CDN). `.ttf` i `backend/fonts/`. `{{H1_FONT_FAMILY}}` på h1 + h2 i hero/profil/showcase — kun titler, brødtekst Inter. Dashboard-preview server-renderer nå via samme vei (base64-fonter fra `fontOpts()`), ikke lenger CDN.

### Beslutninger som ligger til grunn
- Slot-navn: norsk (`portrett`/`hero`/`galleri`).
- Profil: 1 portrett + opptil 10 galleri = 11 totalt (unntak fra maks-10). Showcase: opptil 10 galleri. Hero: 1 bilde. Direkte: ingen bilder.
- Barbereren trykker en boks → laster opp til den slotten. Erstatt portrett/hero = slett gammelt helt (DB+R2). Galleri vokser etter behov.
- Slot hard-slettes kun ved faktisk layout-bytte — ikke ved annen Design-lagring.
- Én barber = én bookingside (1:1).
- Tagline (kort, valgfri) + Bio (lengre, valgfri) er to separate felt. Onboarding samler ikke tagline — barbereren fyller i dashboard.
- Onboarding-bilder er alltid klippbilder — portrett-slot fylles ALDRI automatisk ved bygg-barber.

### Desktop-bredde (dashbordet)
- Alle fem paneler er **680px SENTRERT** fra 720px viewport (`b7882e80`): `@media(min-width:720px){ #oversikt,#vekst,#tjenester,#design,#abonnement{max-width:680px;margin-left:auto;margin-right:auto} .topband>.wrap{max-width:728px} }`. Headeren er 728 (= 680 + 2×24 `.wrap`-padding), så streker og innhold flukter. `#design` er med (2-kolonne-gridet får ~369px til trekkspillene). Alle fem har samme bredde, så fanebytte hopper ikke. Mobil er uendret.

### SMS-blokka (Konto + Oversikt) — låst design, bygget 09.10 (`f3a1e05`, tekster `5e98f18`)
Flyttet hit fra `bugjakt-ut/rapport-2026-10-09.md` (slettet).
- **Pakkedelen (`#smsGratis`) vises bare når `sms_pakke_kan_kjopes`** (Gratis); selve seksjonen står for alle planer med
  «Sendt denne måneden» nederst (03.12.2026). På Vekst/prøve: ingen pakker. Har barberen
  `sms_saldo > 0`, står én dempet linje i abonnementskortet: «N kjøpte SMS ligger på kontoen.» / entall
  «1 kjøpt SMS ligger på kontoen.».
- **Tre nivåer, 34 px luft mellom:**
  1. **Kontroll:** tittel «SMS-påminnelser» + bryter på samme linje, «Sendes automatisk dagen før timen» under.
     Ved saldo 0: ingen bryter og ingen undertekst.
  2. **Status:** stort tall + «SMS igjen» («1 250»). Ved 1–10: nøytral chip «Lav saldo» (`--line`) + «Påminnelsene
     stopper automatisk når saldoen er tom.». Ved saldo 0: «Ingen påminnelser sendes før du kjøper en SMS-pakke.».
     Forhåndsvisning (grå boble) bare når `sms_paaminnelse_eksempel` finnes. Ingen fremdriftslinje.
  3. **Kjøp:** «Kjøp SMS». Fliser som radiogruppe (piltaster og Home/End med omløp), **midterste pakke valgt som
     standard** (ikke hardkodet), blå ramme og svak blå tone, uten glød. «Spar X %» = floor mot minste pakke, vises
     fra 5 %. «Spar»-merket på 11 px er godkjent. Én blå knapp «Kjøp N SMS · P kr». «Én no-show koster mer enn
     100 SMS.» (antallet fra minste pakke) + «Engangskjøp, eks. mva. Kjøpte SMS utløper aldri.».
- **Fliser:** stables på 320 og 375 (tre fliser trenger ~322 px), én rad på desktop. Ingen krymping av tekst.
- **Pakker og priser leses fra `sms_pakker`** — aldri hardkodet (0 treff på pakkepriser i dashboard.html, også i
  kommentarer). `per_sms_kr` vises alltid med 2 desimaler. Kjøp: `POST /api/billing/sms-pakke {antall}` → `{url}`.
- **Én påminnelse-bryter:** Konto og Vekst bruker `sms_paaminnelse_enabled` via `/settings`. `settPaamBrytere` er
  eneste skriver av begge, så de speiles uten reload; feil ruller begge tilbake. Etter lagring hentes billing på nytt
  (`sms_paaminnelser_sendes` kan endre seg).
- **Stripe-retur:** `?sms_pakke=1` gir «Legger til SMS …» mens synken går og åpner SMS-seksjonen. Banneret styres av
  `kjop` i sync-svaret: `'vekst'` → Vekst-banneret; `'sms_pakke'` → «SMS-pakken er lagt til. Påminnelsene er slått på.»
  når `sms_paaminnelser_sendes` er true, ellers «SMS-pakken er lagt til.» (LÅST). Uten `kjop` → ventebanneret.
  Ingen gjetting ut fra saldo.
- **SMS-tilbudet på Oversikt** (boks under «Åpne kalender»; «Se SMS-pakker» er en `.up-knapp`, helt lik «Åpne kalender»
  — ingen hvit fyll, 30.11.2026): vises når ALLE stemmer —
  `sms_pakke_kan_kjopes`, `sms_saldo` 0 (saldo igjen → ALDRI tilbud, heller ikke med påminnelsene av — Henrik 30.11.2026;
  `sms_paaminnelser_sendes` er false også når bryteren er av, så den alene slapp tilbudet til en med SMS),
  `sms_paaminnelser_sendes !== true`, minst 3 ikke-avlyste bookinger i morgen
  (`SMS_TILBUD_MIN_BOOKINGER`, Henrik 30.11.2026 — var 1; teksten er derfor alltid «N kunder har time i morgen …»; Oslo,
  `calNesteKey(osloTodayKey(),1)`), ikke avvist siste 14 dager. Viker ikke lenger for «Lag story» (29.11.2026).
  **Tom etter kjøp** (`sms_pakke_kjopt === true`, saldo 0): «SMS-saldoen er tom. N kunder har time i morgen og får ikke
  påminnelse.» + knappen «Fyll på» (samme vei som «Se SMS-pakker»). Aldri kjøpt, eller feltet mangler → tilbudet som før.
  `sms_pakke_kjopt` (finnes et kjøp i `sms_pakke_kjop`) leveres av backend (`c85b9ff`, live 30.11.2026).
  «Ikke nå» skjuler straks + `POST /api/dashboard/sms-tilbud/avvis`; feiler den, forblir kortet skjult resten av økta.
- **Tokens:** dashboard.html har bare farge-tokens (`--ink`, `--ink-2`, `--mut`, `--line`, `--line-2`, `--info`,
  `--info-bg`, `--surface`, `--bg`), ingen for radius/padding.
- Render: `tools/render/sms-pakker.mjs` (54 sjekker).

### Testdekning og avkreftelser (bugjakt 01.10.2026)
Flyttet hit fra `bugjakt-frontend.md` (slettet). Funnene er fikset eller står i PLAN.md.
- **Sjekket og trygt (ikke gjenoppdag):**
  - XSS: 0 hull. Barber-, kunde- og tjenestenavn går via `esc()`/`textContent`; runtime-sveip `window.__xss=0`.
  - `index.html` bruker ingen GSAP/pin (bare IntersectionObserver), så `scroll-behavior:smooth` er ufarlig der.
  - `aapnePortal` er navigasjon (303 → Stripe) og skal omgå `apiFetch`.
  - `effectiveStatus` sammenligner `Date.now()` med absolutt starttid → tidssone-uavhengig.
  - Story er bevisst åpen på Gratis; plakat gater `erBasis()` → abonnement.
  - Plakat/hqDel: hver render lager ny knapp → ingen handler-opphopning.
- **Ikke testet (og hvorfor):**
  - Ekte booking-INSERT: lokal Postgres kan ikke INSERTe bookinger (btree_gist-DLL blokkert av Smart App Control,
    som ikke skal røres). Booking-avhengige flater er testet via mock.
  - Ekte Stripe checkout/portal-redirect, ekte server-render av `/preview`/`/render`, Google Calendar OAuth.
  - Ekte iOS Safari (`navigator.share`, momentum-scroll) — headless kan ikke gjenskape det.
- **Lærdom for render-vakter:** tell bare DIREKTE barn av raden du måler. `bar.querySelectorAll('button')` sveipet
  den skjulte `.perseg-meny`-dropdownen (bredde 0, top 0) og ga falsk «brekker til to linjer». Det gjorde
  `periodepiller.mjs` ubrukelig som vakt til den ble rettet.

## Dashboard: fane-struktur (11 → 5)

`site/no/dashboard.html` har **FEM faner** — talt 12.08: fem `<button role="tab" data-panel=…>`
og fem `<section class="panel" id=…>`, i denne rekkefølgen i DOM-en. Her sto det SEKS, som var
riktig fram til Profil-fanen ble slått inn i «Din side». To sammenslåinger har skjedd:
Innstillinger → Konto (06.08), og Profil → Din side. Begge fordi innholdet ikke bar en egen fane.

1. **Oversikt** = I DAG → KOMMENDE → NØKKELTALL (KPI + graf) (redesign 17.11.2026, «Hentet inn» ut 27.11.2026 —
   se «Oversikt-fanen (redesign 17.11.2026)» under Systemtilstand). Vinn tilbake-lista bor i Vekst (`#accWinback`).
2. **Vekst** — LISTE-stil siden 17.11.2026 (Henrik; `vekst-liste-aktiv/-gratis.dc.html`, vakt `tools/render/vekst-liste.mjs`):
   KPI-boksene (`#vekstStats`: «Kunder i snitt per måned», «Kommer tilbake», «Kunder totalt») → «Kunder per måned» (felles `.stolpe`,
   trykk-kort `#trendHud`; teller BESØK — months[].klipp — og kaller dem «kunder», som Oversikt; skillet vises ingen steder) → **DEL** («Ledige timer» + «Lag story»,
   `#accStory`/`#storyOpen` — rett under diagrammet siden 27.11.2026) → momentum (uten boks) → **AUTOMATIKK** (SMS-påminnelse,
   Rebooking — bryter 46×28) / **PERSONLIG** (Vinn tilbake med antall = lista, Verving, Lojalitetsprogram — chevron).
   **Nye barbere: UKER FØRST, SÅ MÅNEDER (Henrik 04.12.2026, godkjent prototype).** Til det finnes to HELE kalendermåneder med
   data (avsluttede måneder etter den første måneden med data — `vekstHeleMnd`), viser Vekst «Kunder per uke» (`renderUkeChart`/
   `renderUkeKpi`): én stolpe per uke (mandag–søndag, Oslo-dagnøkler) fra /stats `daily[]`, etikett «U48», maks 8 under 720 px
   (den eldste faller ut) / 12 ellers. Samme stilregler (aktiv uke uten toppkant med spor opp til beste uke, toppen = beste uke),
   INGEN gull. Første uke: bare den aktive stolpen, uten spor. Kortene: «Kunder i snitt per uke» (alle avsluttede uker, ikke bare de
   som vises) + «Beste uke: uke 48 med 17»; første uke «Kunder denne uka» + «din første uke». Trykk-kortet: «uke 49 · 30.11–6.12»,
   nye/gjengangere, «+N kunder fra uke 48» / «Uka er ikke over ennå». Uten data (ingen fullførte besøk): KPI-boksene er borte, og
   «Kunder per uke» står med en tom aktiv stolpe + «Her kommer kundene dine, uke for uke.» (erstatter «diagrammet er borte»,
   27.11.2026). Ved to hele måneder: «Kunder per måned» med gull som før. Månedsgrafen starter på første måned med data (maks 6,
   aldri måneder før start), og «Kunder i snitt per måned» regnes av AVSLUTTEDE måneder fra første måned (tomme med, inneværende
   ikke) — som snittet per uke; frontend regner det, /stats gir bare months[]. «Kommer tilbake» står i begge visningene etter
   samme grense (≥ 10 kunder med første besøk for minst 6 uker siden). Vakt: `tools/render/grafstil.mjs` (2b).
   `.ovs-etikett`-etiketter og 32px mellom. Rad = `.acc` uten boks, 16px
   padding, hårlinje under; navn 15/600, beskrivelse 13/400. All stil er avgrenset til `#vekst` (`.acc*` deles med
   «Din side»/Konto). Utfoldet innhold uten bokser; «Vis flere» 44px. SMS-knottene: ekte `GET/PUT /api/dashboard/settings`.
   Lojalitetsprogram: se egen seksjon. Gratis: se Basis-visning.
   **Rebooking av på Vekst (17.12.2026):** under bryteren står «23 kunder er klare for ny klipp nå.» (`#rebookKlare`, dempet som beskrivelsen) når
   `GET /settings` gir `rebooking_klare_naa` > 0 (`visRebookKlare`); 0, null (Gratis) eller bryteren på → ingen linje. Vakt: `tools/render/rebooking-klare.mjs`.
3. **Tjenester & tider** (`data-panel="tjenester"`) = tjenester + arbeidstider.
4. **Din side** = dinside-v2.js: fire steg Profil → Utseende → Bilder → Kontakt (se Designmodell; v1 fjernet 08.12.2026).
   **Nav-etiketten er «Din
   side», men `data-panel`/`id` er fortsatt `design`** — BEVART med vilje, samme grunn som
   `abonnement` under. Profil-fanen (navn, bio, adresse, tagline) er slått inn her og finnes ikke
   lenger som egen fane; det er ingen `data-panel="profil"` i fila.
5. **Konto** = innstillingsside (10.10), IKKE trekkspill. Nav-etiketten er «Konto»,
   men `data-panel`/`id` er fortsatt `abonnement` — BEVISST, id-en henger sammen med
   `switchPanel('abonnement')` (Stripe-returen) og hele billing-koden. Ikke døp om id-en.
   **Rekkefølge (Henrik 03.12.2026, struktur fra utkastet konto-mobil (slettet 03.12.2026, Konto ferdig), UTSEENDET fra den gamle Konto-fanen):**
   `#kontoKonto` «Profil» (Navn/E-post/Passord; hele raden er knappen og åpner redigering i SAMME rad, nytt trykk lukker
   = Avbryt; E-post uten pil — ingen rute) → `#kontoAbonnement` (plan-linja + det svevende Vekst-kortet med tabellen
   synlig, ELLER statuskortet — kontoTilstand/renderKonto) → `#kontoSms` (for ALLE planer: Gratis-delen `#smsGratis` er det
   gamle SMS-kortet — saldo, boble, pakkene, kjøpsknappen — åpent, ingen «Kjøp SMS»-knapp foran; nederst raden «Sendt denne
   måneden» med nedoverpil som folder ut leveranseloggen) → `#kontoUtseende` (Lys/Mørk = `.ovs-seg`, Oversikts periodevelger; under den **Grafstil** `#grafstilRad`: tre SMS-fliser med
   forhåndsvisning, `PUT /settings {grafstil}`, feil → tilbake + melding; skjult når /profile ikke sender `grafstil`)
   → `#kontoHjelp` (Support/Vilkår/Personvern + «Meld fra» som åpner arket `#meldArk`: «Noe virker ikke» = support /
   «En idé» = idea, samme felt og `bindFeedbackBoks` som før) → `#loggUt` (rolig rød rad uten kort) → logo.
   **Ingen nye knappestiler:** Lagre/Send/«Oppdater betaling» = `.btn`, «Administrer abonnement» = `.kl-story` (rammen flukter
   med teksten), × = `.lukk-x`; blått bare på «Oppgrader til Vekst» og SMS-kjøpet. Kortene i full bredde (520 px var arv),
   lik luft over og under innholdet. Felt i Konto er 16 px (iOS-zoom). Lenker hit (Vekst-lås, «Se SMS-pakker», Stripe-retur)
   går via `aapneKontoSeksjon(id)`. Vakt: `tools/render/konto-mobil.mjs` (+ `konto-innstillinger.mjs` for oppførselen).
   Render: `tools/render/konto-innstillinger.mjs`.

- **Konto «Abonnement» — prismodell 09.10.2026 (Gratis / prøveperiode / Vekst).**
  ÉN ren funksjon `kontoTilstand(b)` velger tilstand KUN fra billing-shapen; `renderKonto` tegner den
  (ingen tilstands-if-er i markup). Rekkefølge (semantikk): 5 `past_due` «Betalingen feilet» (→ portal) ·
  4 `active`+vekst+`cancel_at_period_end` «Vekst til [dato]» (dato fra `current_period_end`; null → reserve,
  aldri gjettet) · 3 `active`/`trialing`+vekst «Vekst er aktivt» (179 kr; `trialing` får «Første trekk
  [dato]» fra `trial_ends_at`, utelatt ved null) · 2 `trial_vindu` «Vekst, prøveperiode» (N =
  `trial_days_left`, ALDRI regnet i frontend) · 1 `gratis` (plan-linje + Vekst-salgskortet, se under). Alt annet (anomali,
  gammel Basis-sub) → nøytral reserve.
  **Ingen publiseringsblokk i Konto (27.11.2026):** kortet er det samme om siden er live eller ikke — ingen «ikke
  publisert», ingen «Fullfør siden din», ingen «Se forhåndsvisning». Ingen bookinglenke i Konto (den står i headeren;
  `#pubLink`/`settLenkeblokk` er slettet). Ingen avpublisering. Eneste publiseringsvei i dashbordet er siste steg i Din side (`POST /din-side/lagre` med
  `publiser:true`), nådd via «Fullfør siden din»-kortet på Oversikt eller oppsettet Din side starter selv.
  `PUT /page-status` er fjernet i backend, og v1-publiseringen (Din side-CTA, fokuslinja, sjekklisteraden,
  suksesskortet) er slettet.
  **Vekst-kortet (27.11.2026, Henrik):** Gratis = `#abPlan` «Du er på Gratis · 0 kr/mnd» + frittstående salgskort
  `#kontoVekst` (VEKST · «Det som fyller stolen.» · 179 kr · ROI-linje · sammenligning Nå | Vekst · «Oppgrader til Vekst»
  = `#kontoOppBtn` → `startCheckout` · «Ingen binding. Si opp når du vil.»; ingen pris per ekstra SMS). Kortet svever (`abSveve`, 6 s,
  translateY 0 → -6 px, blå glød i takt); reduced-motion: stille med glød. **ROI:** n = ceil(223,75 / billigste hovedtjeneste
  med pris > 0) (223,75 = 179 inkl. mva); 1/2/3 → «én kunde»/«to kunder»/«tre kunder», ellers skjult (`oppdaterKontoRoi`).
  Alle andre tilstander: statuskortet `#abKort` (radius 16). **Vekst aktiv** (id 3): grønn ramme + svak glød, ingen
  animasjon; «Hentet inn i <måned>» + total (32/800 grønn) fra `/attribution?period=maaned`; måneden 0 → `siste_12mnd`,
  også 0 → «Tallene kommer når de første kundene kommer tilbake.», ellers «0 kr». Rader: Rebooking (kr, eller «Slå på» når
  `rebooking.aktivert===false`), Vinn tilbake og Verving (ALLTID kr), Lojalitetsprogram («På» / «Slå på» fra `/loyalty`).
  «Slå på» → `aapneVekstAkkordion`. Bunnlinje «179 kr/mnd eks. mva · 100 SMS inkludert», «Første trekk
  [dato].» (trialing) under, så «Administrer abonnement». Henting bare når Konto er åpen (`switchPanel`), maks 1/min ellers.
  **Låse-merket** (`.laas-merke`, Vekst-fanen på Gratis) er en knapp (`role=button`, trykkflate ≥ 44×44 via `::after`) →
  `aapneKontoSeksjon('kontoVekst')`; bare merket, ikke hele raden. Vakt: `tools/render/konto-vekst.mjs`.
  **Basis kan ikke kjøpes:** checkout sender alltid `{plan:'vekst'}`; plan-velgeren, `_valgtPlan`,
  `#planFall`, 402-grenen og myk-periode/nedtaking-grenene er SLETTET (ikke skjult).
  **`erBillingShape(d)`** (page_status + effective_plan + effective_plan_grunn) vokter ALLE tre veiene
  inn (`loadBilling`, synk, Din side-svaret) → delvis shape overskriver aldri `_billing`;
  `settBilling(d)` er ÉN setter (Konto + Vekst-ikon + skjold). **Stripe-retur:** `success_url`
  `?live=1&session_id={CHECKOUT_SESSION_ID}` → `applyBillingReturn` rydder URL-en FØR kallet, kaller
  `POST /api/billing/sync-checkout {session_id}` ÉN gang (knappen viser «Aktiverer Vekst …»), banner
  «Vekst er aktivt. …» ved tilstand 3, ellers «Det kan ta et minutt …». `live=1` uten session_id →
  ventebanner, ingen synk. Ingen polling. ⚠ `cancel_at_period_end`/`current_period_end` og
  sync-checkout leveres av backend (Fase 0) — frontend er bygget mot kontrakten.
  Render: `tools/render/konto-prismodell.mjs` (erstatter konto-billing-grunn/-checkout-knapp/-pris-utledning/
  -myk-periode/-plan-nedgang).
- **Basis-visning (Vekst-skjold) = Gratis-visning.** «Basis» er det INTERNE navnet på Gratis
  (`'basis'` i backend, `erBasis()`/`diBasis*`/`basisLaasListe` i koden); UI-tekst sier «Gratis»/«Vekst».
  Barbereren på Gratis ser Vekst-flatene låst i stedet for ekte data. **FAIL-CLOSED (M10):** `erBasis()` = `!(_billing && effective_plan==='vekst')` — skjold
  med mindre billing er BEKREFTET Vekst. Alt annet (`_billing===null` før lasting, manglende felt,
  billing-feil, `'basis'`) → skjoldet. `effective_plan` er backendens autoritative «hva gjelder nå»;
  ALDRI `b.plan` (NULL i trial). Trial gir `effective_plan==='vekst'` → prøvekunder låses IKKE ute.
  ⚠ Dette er snudd fra den gamle fail-OPEN-varianten (skjold kun ved eksplisitt `'basis'`), som ga et
  kort ULÅST glimt av Vekst-flatene før billing landet. `billingUkjent`-gaten hindrer uansett FETCH før
  planen er kjent; fail-closed gjør SKJOLDET default-på til `oppdaterSkjoldFlater` (etter `loadBilling`)
  åpner ved bekreftet Vekst. Skjold-komponent (`settSkjold`/`fjernSkjold`): halvgjennomsiktig lås + «Oppgrader til Vekst»
  (klikk → `switchPanel('abonnement')` + scroll `#accAbonnement`), innhold under `pointer-events:none`
  + inputs disabled.
  **⚠ TO ULIKE LÅSE-MEKANISMER — fast regel: MÅLING = skjold, HANDLING = lesbar + låsindikator** (13.09):
  - **MÅLING (teaser, skal IKKE leses):** momentum
    (`#momentumCard`) beholder `settSkjold` — halvgjennomsiktig overlay + `pointer-events:none`. **Lett
    skjold:** overlegg `.48` + `blur(1px)`; lås-ikon + «Oppgrader til Vekst» med skygge for å leses først.
    ⚠ I praksis vises skjoldet INGEN steder i dag: eneste kaller er momentum, og det kortet er skjult på Gratis.
  - **HANDLING (lesbar, men låst):** funksjons-seksjonene rebooking (`#accRebook`), vinn-tilbake
    (`#accWinback`), verving (`#accVerv`) og lojalitet (`#accLoyal`) bruker `settHandlingsLaas`/`fjernHandlingsLaas`
    — INGEN overlay, innholdet er lesbart. Kontrollene disables (`data-laas-disabled`, ALDRI `.acc-head`, så
    seksjonen kan åpnes/leses) + `.laas-merke` (grå hengelås 13px + «Vekst», tips «Med i Vekst») DER bryteren står
    (Automatikk — CSS skjuler bryteren) eller foran chevronen (Personlig). Den blå `.laas-badge`-pillen er borte (17.11). Alle fire fra ÉN
    samlested (`skjoldVekstFlater` → `settHandlingsLaas`), aldri per-sted. Kundedata-listene får en lesbar
    lås-note (`basisLaasListe`) i stedet for «Laster …» — uten fetch. (påminnelse `#accPaam` + `#vekstStats`/trend
    er IKKE låst — volum, ikke Vekst.) 403-inline (`#rebookErr`) er sikkerhetsnett, vises normalt aldri.
  **INGEN datahenting på låste flater:** `loadWinback`/`loadVerving`/`loadLoyalty` returnerer tidlig
  ved `erBasis()` (nå med `basisLaasListe`-note i lista i stedet for «Laster …»; init-`loadWinback` er kjørt ETTER `loadBilling` så plan er kjent). `loadSmsInnstillinger`
  guardes IKKE — den fyller også den ULÅSTE SMS-påminnelsen og henter kun barberens egne settings, ikke kundedata.
  Backend gater WRITE: `PUT /settings` + `PUT /customers/:id/loyalty` → 403 for basis (`dashboard.js:1131/1136/1200`),
  viser «[Funksjon] er med i Vekst.» + «Oppgrader»-lenka. **⚠ Backend-funn (uløst):** GET `/winback`/`/referrals`/`/customers/recent` er
  IKKE plan-gatet (kun `asyncRoute`, ingen middleware) — frontend-guardene dekker klienten, backend bør gate også.
  Render: `tools/render/skjold.mjs` (basis + trial) + `tools/render/lojalitetsprogram.mjs` (STEG 4: full Vekst-panel + fetch-guards).
- **Tema-toggle: header (→31.07) → egen Innstillinger-fane (31.07) → Konto (06.08).** `#themeBtn`
  er samme knapp og samme id hele veien (all tema-JS er urørt), nå i en `.tog-row` nederst i Konto
  med etikett «Mørk modus» + «Huskes i denne nettleseren». Headerens `.who` har kun barbernavnet.
  Underteksten sier eksplisitt at dette gjelder dashbordet, ikke kundesida — lys/mørk for
  bookingsida velges under Design, og de to ble blandet sammen så lenge knappen sto løs i headeren.
  **(Oppdatert 10.10:** tema-valget er en segmentert Lys/Mørk-velger (`#themeGrid`, `role=radiogroup`,
  delegert klikk + piltaster) i Konto → Utseende. Logikken er uendret: `applyTheme` + `localStorage['bhq-theme']`.
  03.12.2026: knappene er Oversikts periodevelger (`.ovs-seg`/`.ovs-seg-btn`, valgt via `aria-checked`) i full bredde.)
- **«Bytt passord» i Konto → Passord-raden er BYGGET (GJORT 26.08).** Raden har to tilstander
  styrt av `profile.hasPassword` (`settInnloggingTilstand`): `false` → «Sett et passord» (kun nytt-felt,
  sender `{password}`); `true` → «Bytt passord» (nåværende + nytt, sender `{current_password,password}`).
  `POST /api/dashboard/set-password` VERIFISERER nåværende passord — frontend håndterer
  `code='mangler_naavaerende_passord'` (blir i dashbordet ved feil gammelt passord). Vis/skjul-øye på
  begge felt (bindToggle-mønsteret fra opprett-passord). Etter setting bytter seksjonen til «Bytt
  passord» uten reload.
- **Mobil-nav:** **bunn-nav** (`.bunn-nav`, `role="tablist"`, fem `.tab[data-panel]`) er
  navigasjonen på ≤719px; topp-navet er `display:none` (knappene blir skjult i DOM så
  `switchPanel()` treffer dem). `__syncBunnNav()` speiler aktiv fane (`aria-current`) fra det
  sentrale klikk-handleret. **Varselprikk:** desktop-Konto bærer `#kontoDot`, bunn-navets Konto-fane
  bærer `#kontoBunnDot`, og overskriften «Abonnement» `#kontoAccDot` — alle tre settes fra
  `b.needs_attention` i `renderBilling` (samme kilde, aldri ute av synk). **Den gamle «Mer»-dropdownen
  (`#merDot`/`oppdaterMerPrikk`/`.nav-mer-*`) er FJERNET** — render-test `tools/render/nav-prikk.mjs`
  asserterer prikk kun ved `needs_attention`, på riktig flate per bredde, og at «Mer»-rester = 0.
- **`loadSmsInnstillinger()` hører til VEKST, ikke Konto.** Het `loadInnstillinger()` da SMS-
  knottene bodde i en egen fane; omdøpt 06.08 så navnet ikke lokker noen til å lete i Konto.
- **Fanene er hardkodet tre steder som må holdes i synk:** nav-knapp (`data-panel`), `<section
  class="panel" id="…">`, og ev. lazy-load-gren i klikk-handleren. Ingen array, ingen konfig.
  `switchPanel(id)` har ingen null-sjekk — fjerner du en fane med en gjenværende kaller, kaster
  den `TypeError` på `.click()` av `null`.
- **Font-velgeren er LEVENDE** (Design: klikk → `design.font` → `PUT /api/dashboard/design` +
  preview-qs). Det var **onboarding**-fonten som ble fjernet (alle får Fraunces), ikke
  dashboard-velgeren. Ikke behandle den som dead UI.

## Overflow-flagget i render-testene

**Overflow-flagget i render-testene er et RENT signal.** Det pleide ikke å være det:
`.hero-video` sto på `width:112vw` + `transform:scale(0.9)` og dyttet 5px ut på hver bredde,
så `overflow`-feltet var rødt i hver eneste kjøring og kunne ikke brukes til noe. Det er
fikset — regelen står nå på `width:100%;height:100.8%`, og `scrollWidth − viewport` måler
**0 på 320, 375 og 1280** (verifisert 12.08). Slår flagget ut nå, er det noe nytt.

**`kom-i-gang.html` 320px-overflow — PENSJONERT (26.08).** Steget som bar overflowen (design-steget:
palett-grid + layout-karusell `#layGrid` + preview-iframe) ble fjernet i skjemaombyggingen — 0 treff
på `layGrid/palGrid/preview-tjenester` nå. Render-testene måler `scrollWidth − viewport = 0` på
320/402/1280. Ikke lenger en kjent overflow.

Alle gjøremål står i C:\Users\henri\Desktop\barberhq-plan\PLAN.md.

## Layout-galleri på engelsk — FERDIG 28.07 (pushet, `aa7ac98`) — SLETTET med en/ 03.12.2026

> Historikk: `site/en/` finnes ikke lenger (301 til no/). Byggekjeden lå i `_utkast/layout_gallery_en/` (slettet 08.12.2026 — git-historikken til og med `3c81a00`).

Galleriet er bygget, rammet inn og koblet i `site/en/kom-i-gang.html`. Hele kjeden lå i
`_utkast/layout_gallery_en/` (fem scripts + kilder; slettet 08.12.2026, git-historikken til og med `3c81a00`).
Scriptene har absolutte scratchpad-stier og må repekes.

Målt og verifisert, gjenbrukbart neste gang:
- **Telefonrammen:** skjermflaten er 780×1688 med origo (26,26) i den 832×1740 store webp-en —
  altså Playwright-viewport 390×844 med `device_scale_factor=2`. Status-linje (9:41) + Dynamic
  Island er tegnet OPPÅ skjermflaten i mockupen, så de må enten reproduseres eller unngås ved
  utklipp.
- **Rendring:** backendens egen `fill()` fra `fyll.cjs` brukes direkte med
  `{palette:'minimal', mode:'mork', font:'fraunces'}` og tom `adresse` (tom adresse ⇒ `CITY_SUFFIX`
  og `ADDR_BLOCK` blir tomme ⇒ ingen stedsnavn noe sted). Fonter sendes som base64 via `fontOpts`.
  Bilder MÅ sendes som egne filer ved siden av HTML-en — data-URI ga `ERR_INVALID_URL` på ett bilde.
- **Demo-innhold (godkjent):** Grand Barber · «Fades & classic cuts» ·
  «Precision in every cut. Sharp fades, clean lines, no rush.» · Men's cut 30/Skin fade 40/
  Cut & beard 45/Beard trim 20/Student cut 30. Priser i £.
- **Engelsk UI er ETTERBEHANDLING av HTML-en, ikke i18n.** Malene (`booking-module.cjs`,
  `*.template.html`) er norsk-hardkodet — «Se tjenester», «Velg tjeneste», «Bygget med», og
  `prisTekst()` hardkoder `' kr'`. `2-render.mjs` har et norsk→engelsk-kart som kjøres på ferdig
  HTML. Rører IKKE backend. Blir liggende til malene faktisk oversettes.
- **Utklipp av demo-foto fra `site/no/images/` (sharp `.extract`) — bare til referanse, kildene
  lå i `_utkast/layout_gallery_en/kilder/` (slettet):** galleri fra `layout-showcase.webp` —
  `{top:487,height:484}` og `{top:975,height:484}`, kolonner `{left:26,width:388}` og
  `{left:417,width:388}`. Hero-bånd fra `layout-hero.webp`: `{left:26,top:180,width:780,height:995}`
  — **995, ikke 900**: den innbrente teksten starter først på skjermrad 1149.
- **Rammen settes sammen igjen i `3-ramme.mjs`:** basen er `no/layout-direkte.webp` (flat bakgrunn
  i toppen ⇒ ren nøkling). Skjermflaten byttes ut, maskert med skjermens egen hjørneform hentet fra
  basen, og status-linja legges tilbake oppå — nøklet på avstand fra basens bakgrunnsfarge, så
  Dynamic Island (svart) og glyfene (hvite) følger med mens bakgrunnen blir gjennomsiktig.

### en/ ↔ no/ kom-i-gang: hva som faktisk skiller (kartlagt 27.07)
> **⚠ UTDATERT etter no/-ombyggingen (26.08).** no/ steg 2 har IKKE lenger design-steget
> (layout-karusell `#layGrid`, palett-preview, `preview-tjenester.html`, `design={…}`) — det er
> erstattet av bilder (min 2) + tjenester + åpningstider, og skjemaet sender `services`/`hours`
> og redirecter til `/<slug>`. Hele delta-beskrivelsen under gjelder den GAMLE no/-versjonen og
> må re-kartlegges mot dagens no/ når en/ faktisk tas. Ikke bruk den som fasit.

**Steg 1 er strukturelt identisk** — kun språk skiller. Hele deltaet ligger i steg 2:
no/ har layout FØRST (med hjelpetekst), ekte `images/layout-*.webp` i
stedet for inline base64, «Anbefalt»-badge på showcase, live tjeneste-preview i iframe
(`preview-tjenester.html`, refarges via postMessage fra `buildPalette`), `palett.js` som delt
kilde, maks 10 bilder med dynamisk grense per layout (hero=1, direkte skjuler bolken), krav om
minst ett bilde med mindre layout=direkte, og `design={mint,mørk,profil}`.
CSS-deltaet er lite: `.lay-help`, `.preview-wrap`, `#tjenesterPreview`, `.preview-cap`,
`.layout-badge`. De reviderte `#layGrid`-reglene er portet 28.07 — en/ hadde
`.lthumb{height:288px;object-fit:cover}` som klippet thumbnailen til øverste halvdel av
telefonen; nå `height:auto` som i no/. Resten av stilarket er allerede likt.
**`palett.js` og `preview-tjenester.html` finnes KUN i no/ — ikke bare en/ mangler dem, det
gjør sv/ og da/ også** (verifisert 12.08: `ls site/*/palett.js` og `ls site/*/preview-tjenester.html`
gir ett treff hver, begge i no/). `images/` er på plass i en/, men mangler i sv/ og da/.
**Uavklart:** `palett.js` har norske palettnavn og inneholder `buildPalette` — kopieres den ut til
de andre språkene, er den duplisert i opptil FEM filer (fyll.cjs + fire språk). Alternativet er å
dele logikken og skille ut tekstene, men det rører no/ også. Henrik har ikke tatt stilling ennå.

Løst 28.07:
1. ~~Hero-bildet~~ **LØST.** Kantkopieringen er borte. `1-bygg-hero.mjs` legger det rene båndet
   (skalert 1,2× og senterbeskåret til 780 bredt) øverst på et 780×1688-lerret i `#0a0a0a` og toner
   det ned i bakgrunnsfargen over de siste ~215 px. Ingen piksler oppfinnes ⇒ ingen striper.
   Malens egen bunn-scrim ligger uansett oppå.
2. ~~Profil-portrettet~~ **LØST.** Henrik valgte logoen. «EST. OSLO» er retusjert bort i
   `4-retusj-logo.mjs`: for hver rad speiles rene piksler fra samme rad inn over teksten (venstre
   halvdel fra venstre side, høyre fra høyre), med 5 px alpharampe på kantene — beholder gradient
   og korn. Retusjen gjøres på **logo-utklippet**, ikke på den ferdige `layout-profil.webp`, ellers
   overskrives den ved neste render. Resultat: 0 piksler over terskel der teksten sto (var 141).
3. ~~Font-velgeren i en/~~ **FJERNET 28.07.** Sto igjen i en/ med norske etiketter («Klassisk
   serif», «Ren sans», «Kraftig»). Det var ikke oversettelsesetterslep — det var at en/ ikke
   speilet no/, som fjernet velgeren med vilje (alle får Fraunces, font velges i dashbordet).
   Samme snitt i en/: Font-blokka i steg 2, `FONTS`-arrayet, `font`-nøkkelen i `design`,
   `fontGrid`-rendringen og `fd.append('font')`. `.fsamp`-CSS og Google Fonts-`<link>`-ene står
   igjen i BEGGE — død CSS, bevisst beholdt for å holde filene like.
   **Dashboard-velgeren er urørt og fortsatt levende** — ikke forveksle de to.

Åpne punkter herfra står i PLAN.md (## Utsatt).

## Gjøremål

Alle gjøremål står i C:\Users\henri\Desktop\barberhq-plan\PLAN.md.

## Løst (ikke gjenoppdag)

### Løst før/ved lansering (ikke gjenoppdag)
- **Stripe-billing + konverteringsflyt** — opprinnelig plan-velger Basis/Vekst (`364e2c5`). **Erstattet
  av ny prismodell 09.10.2026:** plan-velgeren er SLETTET, checkout sender alltid `{plan:'vekst'}`
  (179 kr), Gratis (internt `'basis'`) koster 0 og kjøpes ikke. SMS-pakker kjøpes fra Konto på Gratis.
  `effective_plan` leses av `erBasis()` (Vekst-skjoldet — låser Vekst-flatene når planen ikke er bekreftet
  Vekst); `effective_plan_grunn` leses av `kontoTilstand`/`renderKonto`. Se Konto-avsnittet under Fane-struktur.
- **«Gå live»-publisering** — barbereren publiserer selv på siste steg i Din side (`POST /din-side/lagre` med
  `publiser:true`), eneste vei `forhandsvist → live`. Ingen avpublisering (fjernet 27.11.2026, sammen med
  `PUT /api/dashboard/page-status`). Konto sin «Fullfør siden din» åpner Din side.
- **Verving-kjeden (`?ref=`)** — fikset i backend (`referralForVisning()`), overlever refresh.
  Verving-raden på landingssida er dekket.
- **Bytt/sett passord i Konto → Innlogging** — to tilstander fra `profile.hasPassword`, GJORT 26.08.
- **Duplikat-e-post (backend):** unik-indeks på `lower(email)` + deterministisk login følges videre
  i barberhq-backend. Ikke en frontend-oppgave; ikke lenger launch-gating.

### Løst post-launch (ikke gjenoppdag) — verifisert mot kode + git-logg 07.09
- **Lojalitetsprogram (Vekst-fanen)** — bygget ende-til-ende (`0fa6821`→`97ddf43`): deltakere,
  innstillinger (fire belønningsvalg 25/50/75/Gratis), «Legg til» (eligible + completed_count),
  pill på bookinger, Basis-skjold UTEN eksempeltall, ingen datahenting på skjoldede flater. Egen seksjon over.
- **Full mobil-gjennomgang av dashbordet** — kjørt (0 brukne flater); funn fikset (periodepiller
  `9ee04ca`, pris-0 `5fe012d`). Verktøy: `tools/render/mobil-gjennomgang.mjs`.
- **Bunn-nav på mobil** — BYGGET (`75a7386`), innhold klarer baren (`4abe4a1`). Ikke lenger «vurder».
- **Like periode-piller på 320** — `#segs` (Oversikt) står på ÉN linje (`#ovsAttrPeriod`/`#vkAttrPeriod` forsvant med «Hentet inn»),
  like segmenter, uten klipp/overflow (målt 320–430). **Mekanismen er `.ovs-seg`/`.ovs-seg-btn`** (17.11)
  (`.ovs-seg{display:flex}` + `.ovs-seg-btn{flex:1;min-width:0;white-space:nowrap}`, 12px under 360px). `.perbar` er
  SLETTET (var Veksts gamle `#attrPeriod`), og `.segs` bærer BARE verdi-pillene (`#rebookPills`/`#vervRecipient`, som skal
  wrappe). Voktet av `tools/render/periodepiller.mjs` (`rader===1` @320/360/375/390; sveiper KUN direkte-barn
  `.ovs-seg-btn` — den skjulte `.perseg-meny`-dropdownen i `#segs` ga ellers falsk «brekker til to linjer»).
- **Pris-0-markør i tjeneste-lista** — `5fe012d`: rød kant + «Sett pris».
- **Kalender-dagvelger på mobil starter på i dag** — `7d76c8c` (rotårsak i rekkevidden, ikke scroll-hack).

## Hvor filer bor (plasseringsregler)
- **Utkast bor i `_utkast/`** — utenfor publish-rota `site/`, serveres aldri (404 + noindex i netlify.toml). Nye utkast hører
  hjemme her, ikke i repo-rota. Alt som lå der (seksjonsutkastene fra juni, forsidens utkast, layout-galleriet på engelsk) ble
  slettet 08.12.2026 da den nye forsiden var live (git-historikken til og med `3c81a00`); mappa lages på nytt ved neste utkast.
- **Playwright-tooling** (`package.json`/`package-lock.json`) hører hjemme i repo-rota.
- **Skillet går på LEVETID, ikke på filtype.** Begge deler er Playwright-scripts; forskjellen
  er om de skal kunne kjøres igjen.
  - **`tools/render/` — faste render-tester.** Verifiserer flater vi endrer om igjen (Konto,
    nav-bredder, feedback-payload). De er en del av «render før deploy», og en
    verifiseringsrutine som bare finnes i en midlertidig katalog er ingen rutine — scratchpad
    ble slettet midt i en økt 08.08. Skjermbilder går til `.render-ut/` (gitignorert).
    **`page.on('pageerror')` er obligatorisk** i hvert script: den fanget en `Unexpected end
    of input` i dashboard.html der en `}` havnet bak en `//`-kommentar, så hele dashboard-JS-en
    var død — mens UI-et så helt normalt ut, bare med tomme lister. Se `tools/render/README.md`.
    Input-robusthet + feilstater (komma-parsing i pris/varighet, arbeidstider-feilstate, nettverksfeil
    i Oversikt, L-3-esc) dekkes av `node tools/render/komma-og-feilstater.mjs` — 30 sjekker, exit 1 ved
    regresjon. Kalender-tidssone + sommertid + midnatt-splitt (blokker/nå-strek skal havne likt i
    Europe/Oslo og America/New_York, på vanlig dag / over midnatt / 25.10.2026 fall-back / 28.03.2027
    spring-forward) dekkes av `node tools/render/kalender-tz-dst.mjs` (bruker page.clock for å fryse «nå»).
  - **Scratchpad — engangsundersøkelser.** Måler du én ting for å svare på ett spørsmål, og
    svaret er alt du trenger, hører scriptet hjemme i scratchpad-katalogen utenfor repoet.
    Samme for `demo_*.mjs` og løse `pw-screenshots/`.
  Regelen het før «scratchpad-testfiler hører ikke hjemme i repoet i det hele tatt». Den var
  for grov: den dyttet også de gjenbrukbare testene ut i en katalog som ryddes bort.

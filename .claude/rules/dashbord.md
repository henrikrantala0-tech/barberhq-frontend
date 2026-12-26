---
paths:
  - "site/no/dashboard.html"
  - "site/no/dinside-v2.*"
  - "site/no/sw.js"
---

# Dashbordet

## Beslutninger

**Tall og ord**
- Attribusjon viser utfall («kom tilbake»), aldri at verktøyet gjorde det. Hver booking telles i én kategori:
  vervet > recovery > rebooking.
- På Oversikt står en time øverst til sluttiden, så i Siste bookinger (`erFerdig`, Henrik 26.12.2026). «Kom ikke» flytter den ned med
  en gang. Aldri begge steder, aldri ingen av dem.
- Oversikt følger uke-rekorden, Vekst følger måned-rekorden. Aldri begge på samme flate.
- Vekst viser uker til det finnes to hele måneder med data, deretter måneder. Alt som teller besøk i
  Vekst, heter «besøk» (Henrik 26.12.2026). Bare «85 av 131 kunder» er personer. Oversikt sier fortsatt «Kunder».
- Barberen velger mellom tre grafstiler i Konto, og gull markerer rekordmåneden i Vekst. Hvordan det ser ut, er fritt.
- I kalenderen betyr blått bare «i dag».
- «Få din første booking» teller bare bookinger fra bookingsiden, ikke dem barberen legger inn.

**Kunder og SMS**
- «Fjern timen» sender ingenting til kunden. Dashbordet sier «fjern», backend sier «avlys».
- «Før du drar» er bare på Vekst. SMS-teksten vises slik backend gir den, og telefonnumre vises ikke.
- SMS-tilbudet på Oversikt vises bare med saldo 0 og minst 3 bookinger i morgen.
- Å stenge en dag avlyser aldri bookinger. Berørte bookinger vises før lagring, og feiler sjekken, lagres ingenting.
- Lojalitet: kunder legges til én og én, aldri «legg til alle». Å fjerne en kunde sletter ikke klippene.
- Anmeldelser gjelder alle planer. Barberen kan svare og rapportere, aldri slette eller endre.
- Å slå på varsler endrer ikke hvilke varsler barberen har valgt.

**Gratis og Vekst**
- Story er åpen på Gratis. Plakat krever Vekst.
- På en låst flate er tall skjult og funksjoner lesbare, med vei til oppgradering.

**Bookingsiden**
- «Din side» lagrer alt automatisk. Ingen «Lagre endringer», heller ikke i hjelpetekst.
- Siden publiseres bare med «Publiser siden» på siste steg, og kan ikke avpubliseres.
- Egen farge med kontrast under 3,0 gir varsel, men kan lagres.
- Plakatens bildevalg deles mellom verving og lojalitet. Bakgrunnen følger bookingsiden.

**Komponenter**
- Ved vanlige endringer: gjenbruk `.btn`, `.ovs-seg`, `.lukk-x` og `ikonHtml()`. Ikke lag en ny variant av noe som finnes.
- **Knappene er én familie (låst 26.12.2026).** Tre klasser, alle piller: `.btn` (hovedknapp, hvit i mørk, 46 px), `.btn-outline` (tynn ramme, 40 px
  synlig med 44 px trykkflate) og `.btn-kjop` (blå `#2563eb`, 48 px, **bare kjøp**). Målene står i `--kn-*` øverst. Andre klasser på en knapp
  gir bare plassering, aldri høyde, farge eller hjørner.
- Pille er bare for knapper. Et valg («35 dager», periodene, «Lag story»-dagene) har avrundede hjørner.
- Alle brytere er `.sw`: 46×28, grønn når den er på. I arbeidstidene 38×22, så klokkeslettet får luft.
  Et nytt design kan bytte dem ut, men da overalt.

## Tekniske feller

**Plan og data**
- Panel-id-ene følger ikke fanenavnene: «Din side» er `design`, «Konto» er `abonnement`. Stripe-returen og billing-koden bruker
  dem. En fane står fire steder: toppnav, bunnnav, `<section>` og `lastPanel()`.
- `erBasis()` er fail-closed og leser `effective_plan`. Bruk aldri `b.plan`. `_billing` settes bare via `settBilling()` etter
  `erBillingShape()`, så et delvis svar ikke overskriver et helt.
- `trial_days_left` er vår klokke, `days_left` er Stripes. Dato for første trekk er `trial_ends_at`.
- Etter Stripe-retur styrer `kjop` i svaret hvilket banner som vises, ikke saldoen.
- `?til=sms#konto` (SMS-varselet og e-posten, `PAKKER_STI` i backend) åpner Konto og ruller til «Kjøp SMS»; på Vekst bare toppen av Konto.
  Målet huskes i `localStorage` i 30 min, så det overlever innloggingen. Nye mål legges i `TIL_MAAL`. `#konto` alene ruller aldri.
- SMS-påminnelsen har to brytere, i Vekst og Konto. Bare `settPaamBrytere()` skriver dem.
- Gjett aldri noe barberen har valgt selv (Henrik 25.12.2026). Er det ikke hentet, er feltet tomt og låst, med «Prøv igjen». Vervemeldingen
  lages bare av `_vervLagret`, og den er `null` til satsen er hentet.
- Lenka til barberens side kommer bare fra `sideLenke()`. Den er `null` når adressen eller butikknavnet er ukjent, og da viser stedet
  `visLenkeFeil()`. Bilder fra backend går via `pngSvar()`, så en feilside aldri lagres som bilde.
- Hent aldri data til en låst flate. `/customers/recent` er åpen på Gratis med vilje.
- All oppfriskning går via `friskOpp()` og `lastPanel()`, bookingene via `hentBookinger()`. En feil vises aldri som tom liste.
- Hent det som skal vises, med `hentSvar(sti, gyldig)`: svaret, eller `null` = ukjent. `null` vises med `feilMedRetry`, aldri som en fast
  verdi (08–20, 28 dager, «ikke tilkoblet», ingen bilder). Feiler en senere oppfriskning av kalenderen, står det vi sist fikk. Vakt: `hentefeil-visning`.
- `/bookings` gir nå minus 30 døgn, så den eldste dagen er delvis. Dropp den når du teller hele dager.
- Meld story-inngangen som vist (`meldVist`) først når den faktisk synes. Ellers brukes ukas visning opp.
- Bekreftelser i selve siden trenger `data-bekreftelse`, ellers tegnes fanen på nytt mens barberen svarer.
- `PUT /din-side` publiserer aldri. Det gjør bare `POST /din-side/lagre` med `publiser:true`.
- Et unntak i arbeidstidene som er likt de faste tidene, slettes i stedet for å lagres.
- Datoer: bruk `osloParts()`/`osloTodayKey()`, aldri nettleserens tidssone. En ny `Intl.DateTimeFormat` per kall gjorde
  kalenderen 60 ganger tregere.
- `localStorage` deles av alle som logger inn i samme nettleser. Ta med slug i nøkkelen når verdien gjelder barberen.

**iPhone**
- Tidsfelt og andre native kontroller sjekkes på ekte iPhone via en Netlify-draft før commit. Playwright viser dem feil. Kjør
  `node tools/draft-sjekk.mjs <mappe>` først, og bruk aldri `--prod`.
- Tidsfelt har bred minimumsbredde. Bruk den felles regelen (`appearance:none`, `min-width:0`) og `minmax(0,1fr)`, ikke bare `1fr`.
- `Notification.requestPermission()` og `navigator.share()` kan ikke stå etter en `await`. Hent bilder som skal deles på forhånd.
- Bytt ikke ut et element mens brukeren scroller i det. Tegn bare på nytt når data er endret.
- Hjemskjerm-appen kan ligge i minnet i timevis. Dashbordet sammenligner derfor ETag når det kommer i forgrunnen, og laster
  bare på nytt når ingenting er ulagret.
- Bunnmenyen er `fixed`. Med `sticky` løfter den seg når siden spretter.
- `:hover` blir hengende etter et trykk. Legg den i `@media (hover:hover)`.
- `:focus-visible` slår også ut når koden flytter fokus etter et trykk. Vis ringen bare under `html.tastatur`.

**Visning**
- `hidden` slås av egen `display`. En klasse med `display` trenger `.klasse[hidden]{display:none}`.
- Trykkflater er minst 44 px. Er elementet mindre: usynlig `::after` og `position:relative`. Ligger naboen tett på, trengs luft.
- Nye ark og dialoger trenger `role="dialog"`. Da tar `DialogFokus` seg av fokus.
- Regler som skal gjelde alle bredder, må ikke havne inni en `@media`-blokk. Da ser 320 og 375 riktig ut mens desktop er feil.
- Tall som tones inn over stolpene, trenger `will-change:opacity` til de er ferdige. Ellers blir det én layout per stolpe.
- Ton stolper mot gjennomsiktig, aldri mot en fast bakgrunnsfarge. De vises også på fliser.

**Bilder, plakat og push**
- Beskjæring: last bildet fra den relative `/images/raw/…`. Fra `api.trybarberhq.com` eller R2 låses canvaset. Plakaten leser bare
  utsnittet, så der skal `checkCrossOrigin` og `checkOrientation` være `false`.
- Cropper må ha `viewMode:3`. Med 1 krymper boksen. `crossorigin` på `#cropImg` er ufarlig, siden bildet er same-origin.
- Plakatbilder har to former: galleri (`url`, `id`) og kamerarull (`data`, base64). Koden må tåle begge.
- Plakat-URL-er må ha `v=utseendeVersjon()`, ellers vises gammel tekst fra cache. Versjonen går aldri bakover.
- `sw.js` håndterer bare varsler. Ingen fetch-handler og ingen cache.

**Kopier som må følge med**
- `esc()` finnes også i backend (`docs/esc-duplisering.md`).
- Forsiden har en klon av dashbordet. Kjør `forside-klon` når du endrer det.

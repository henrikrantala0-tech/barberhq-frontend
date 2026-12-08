# Landingsside-inventar — trybarberhq.com

Kartlagt 05.12.2026 mot `main` @ `e06dbae` (samme som prod; sjekket med kontrollsum 05.12 kl. 12:32).

> **Historikk.** Dette gjelder den GAMLE forsiden, som ble erstattet 08.12.2026 (se `docs/forside.md`). Mediefilene, klonene og
> vaktene som nevnes under (bl.a. `images/hero*.mp4`, `hero-poster.jpg`, `booking-tilstander.mjs`, Tabler-ikonfonten) er slettet;
> de finnes i git-historikken til og med `3c81a00`.

- **Fil:** `site/no/index.html` (459 793 byte). `https://trybarberhq.com/` 301-er til `/no/` (`netlify.toml`), som serverer denne fila.
- **Metode:** siden er rendret lokalt i Playwright (Chromium, 1280×900 og 375×812). Alle `/api`-kall er blokkert, så ingen kall nådde
  `api.trybarberhq.com` (siden prøver `GET /api/dashboard/session` for «Mitt dashbord»-knappen). Teksten er hentet fra den rendrede
  DOM-en etter at hele siden er rullet gjennom, og sjekket mot markupen. Påstandene er sjekket mot `site/no/dashboard.html`,
  `site/no/kom-i-gang.html` og backend (`barberhq-backend/barberhq-backend/src/`, lokal `main`).
- **[pynt]** = `aria-hidden`, altså dekor som skjermlesere ikke leser. **[demo]** = tekst inne i en produktklon (telefon/nettleser),
  ikke markedstekst.
- Desktop og mobil viser samme tekst. Eneste forskjell: på mobil ligger menylenkene i hamburgermenyen (skjult til den åpnes).

---

## 1. All synlig tekst, seksjon for seksjon

### `<head>` (vises i fanen og ved deling, ikke på siden)
- Tittel: **BarberHQ – Bookingside for barbere i Norge**
- `description` / `og:description` / `twitter:description`: «Din egen bookingside med kalender, kundeliste og galleri. Du lager den selv, gratis.»
- `og:title` / `twitter:title`: «BarberHQ – Bookingside for barbere i Norge»
- JSON-LD (`SoftwareApplication`): to tilbud — «Gratis» 0 NOK og «Vekst» 179 NOK, begge `valueAddedTaxIncluded:false`.
- `<link rel="canonical" href="https://trybarberhq.com/no/">` står **to ganger** (linje 8 og 26).

### Meny (`#nav`)
- Logo (bilde, alt «BarberHQ»), lenker til `#top`
- Funksjoner · Priser · Vanlige spørsmål · Support · Logg inn
- Knapp: **Kom i gang gratis** (blir «Mitt dashbord» når barberen er innlogget)
- «Se dashbordet» står i markupen, men fjernes av JS (`DEMO_ENABLED = false`) og vises aldri.

### Hero (`#top`)
- H1: **Flere kunder.** / **Mindre styr.**
- Undertekst: «Alt du trenger for å drive bookinger og få kundene tilbake.»
- [pynt] to meldingsbobler: «Når har du ledig?» · «Når kan du?»
- Knapp: **Kom i gang gratis** → `kom-i-gang.html`
- Småtekst: «Ingen kort · Ingen prøveperiode»

### Problemet (`#problem`)
- H2: **Det er alt rundt bookingen som skaper styr.**
- «Meldinger, oppfølging, oversikt og glemte timer tar mer tid enn de burde.»
- [pynt] 01 · **Tapte meldinger** — «Bookinger forsvinner i mengden.»
- [pynt] 02 · **Frem og tilbake** — «Mye meldinger for én enkel booking.»
- [pynt] 03 · **Dårlig oversikt** — «Tider, kunder og bookinger blir spredt.»
- [pynt] 04 · **No-show** — «Glemte timer koster deg tid.»

### Produktet (`#produkt`) — karusell med tre kort
- Overlinje: «PRODUKTET»
- H2: **Alt du trenger.**
- Bildetekst per kort (byttes når karusellen går):
  - **Timene havner rett i kalenderen** — «Hver booking legger seg automatisk i BarberHQ-kalenderen. Bruker du Google Kalender, kan du koble den til, så ser du timene der også.»
  - **Full oversikt i dashbordet** — «Kalenderen, kundene og tallene dine på ett sted. Du ser hvem som kommer i dag, og om uka går bedre enn den forrige.»
  - **Din egen bookingside** — «Kundene ser tjenestene dine, prisene og arbeidet ditt — og booker selv på sekunder. Din stil, dine farger, dine kunder.»

**Kort 0 — kalenderen (telefon) [demo]:** datoknapp «Lørdag 5. des ▾» (dagens dato, regnes ut), ✕, dagstripe Lør 5 (0) · Søn 6 (6) ·
Man 7 (4) · Tir 8 (7) · Ons 9 (3) · Tor 10 (5) · Fre 11 (2), tidsakse 12:00–19:30, «I dag», bookinger: Jonas Berg 12:00–12:30 Saksklipp ·
Emre Yilmaz 12:30–13:00 Skinfade · Theo Nilsen 13:00–13:30 Barneklipp · Karim Haddad 14:00–14:30 Skinfade · Sindre Holm 14:30–15:00 Saksklipp.

**Kort 1 — dashbordet (nettleservindu på desktop, telefon på mobil) [demo]:** adresselinje «trybarberhq.com/no/dashboard.html»,
«BarberHQ», «Grand Barber», faner Oversikt · Vekst · Tjenester & tider · Din side · Konto, perioder Siste uke · Siste 2 uker · Denne måneden ·
«Tidligere:» «—», «Siste 7 dager», KPI «Kunder» (teller opp til) 30 «fullførte klipp», «Estimert omsetning» (teller opp til) 10 550 kr «fra fullførte timer»,
«Omsetning · 10 550 kr», «Estimert, siste 7 dager», stolper Man 04.08 … Søn 10.08.

**Kort 2 — bookingsiden (telefon), spilles av i fire tilstander [demo]:**
1. Forside: «Endre / avbestill», **Grand Barber**, «Fades og skjeggtrim», «Storgata 33, 0184 Oslo», «Sitter i sentrum og har klippet siden 2019.»,
   faner Tjenester · Bilder · Om, «Velg tjeneste»: Skinfade 30 min 350 kr · Legg til (Valgfritt): Skjegg +15 min · +150 kr · Saksklipp 30 min 399 kr ·
   BarneKlipp 30 min 300 kr, «Totalt 350 kr · 30 min», knapp «Velg dato og tid», «Betales på stedet · Vipps, Cash», «Bygget med BarberHQ · Personvern».
2. Dato og tid: «Tilbake», «Tjeneste · Steg 2 av 3: Dato og tid · Opplysninger», «Velg dato og tid», «Skinfade 30 min · 350 kr», «Endre tjeneste»,
   «September 2026», «Velg en dag som passer deg.», «fre 25. sep», «Ledige klokkeslett» 11:00 … 22:30, «Velg et klokkeslett for å fortsette.»,
   «Opplysninger», «30 min · 350 kr · Betales på stedet».
3. Opplysninger: «Steg 3 av 3: Opplysninger», «Bare navn og mobilnummer, så er vi klare.», «Din time» Fredag 25. september Kl. 11:00 · 30 minutter,
   Skinfade 350 kr, Total 350 kr, felt «Fullt navn» / «Mobilnummer», avkrysning «Ja, send meg SMS fra Grand Barber om ny klipp. Meld av når som helst.»,
   knapp «Bekreft time», «Ingen betaling nå. Du betaler med Vipps eller kontant hos barberen.», «Endre eller avbestill senest 2 timer før timen.»
4. Kvittering: «Forsiden», «✓ Timen er bekreftet», Fredag 25. september 11:00, Navn Marcus, Tjeneste Skinfade, Total 30 min · 350 kr,
   Storgata 33, 0184 Oslo, 91 23 45 23, «Endre eller avbestill senest 2 timer før timen.», «Endre / avbestill».

### Ingen overraskelser (`#din-side`)
- Overlinje: «INGEN OVERRASKELSER»
- H2: **Ingen provisjon.** / **Fordi siden er din.**
- «Du betaler aldri per booking. Vi er ikke en markedsplass: siden er din, og kundelista er din.»
- Tabell — Markedsplasser ✕ | BarberHQ ✓:
  - «Kundene ser konkurrentene dine» | «Bare du vises på siden»
  - «Siden din er en profil i plattformens app» | «Egen side som du lager selv, gratis»
  - «Gebyr per booking eller ny kunde» | «Ingen provisjon per booking»

### Systemene (`#systemer`) — trekkspill med fem rader
- Overlinje: «DINE STERKESTE VÅPEN»
- H2: **Bygd for å fylle stolen.**
- «Fem systemer som henter inn nye kunder og får de gamle tilbake. Trykk for å se hvordan.»
- Radene (tittel — beskrivelse):
  1. **Rebooking** — «Automatisk SMS når det er tid for ny klipp.»
  2. **Påminnelser** — «SMS dagen før. Færre glemte timer.»
  3. **Verving** — «Kunder verver venner. Du styrer rabatten.»
  4. **Vinn tilbake** — «Se hvem som har blitt borte, rett i dashbordet.»
  5. **Lojalitetsprogram** — «Kunden fyller kortet. Du setter reglene.»

Hver rad folder ut en telefon-demo. Alle demoene unntatt Lojalitetsprogram starter i Vekst-fanen [demo], med samme liste:
«Automatikk» · **SMS-påminnelse** «Kunden får én SMS dagen før timen. Færre glemte avtaler.» · **Rebooking** «Kunder som ikke har booket ny time
får én SMS når intervallet er passert.» · «Personlig» · **Vinn tilbake** «Kunder som ikke møtte opp, eller har vært borte lenge. En personlig
melding fra deg.» · **Verving** «Kunder som verver en venn utløser rabatt når vennen har vært innom.»

- **Rebooking [demo]:** «Send etter» 28 dager · 35 dager · 45 dager → «DAG 1» → «35 dager senere» → SMS fra «Grand Barber»: «Hei Marcus! Det er en
  stund siden sist. Vil du booke ny time hos Grand Barber?» trybarberhq.com/grand-barber · «Avmeld: trybarberhq.com/avmeld/a1b2c3d4»
- **Påminnelser [demo]:** klokka 19:00, «DETTE FÅR KUNDEN» «Hei Marcus! Minner om timen din hos Grand Barber i morgen kl 13:00.», så samme SMS på
  kundens telefon.
- **Verving [demo]:** «Hvem får rabatt?» Begge · Kun den som verver · Kun ny kunde, «Rabatt» 20 %, «KUNDER»: Marcus Olsen «Skinnfade · 21 dager
  siden» · Adam Nyborg «Klipp + skjegg · 35 dager siden» · Elias Rud «Klipp · 14 dager siden» (hver med «Kopier»), «MARCUS SIN VERVELENKE»
  «trybarberhq.com/grand-barber?verv=marcus» «Marcus deler den videre», «Kopier lenke» · «Meldinger» · «Instagram», så en kalender «Fredag 27.»
  «0 bookinger».
- **Vinn tilbake [demo]:** merke «4», «Møtte ikke opp»: Kasper Lie 5 klipp 912 34 567 «no-show i går» · Theo Nilsen 3 klipp 934 11 208 «no-show
  14. juli»; «Ikke vært her på en stund»: Vetle Aune 9 klipp 901 55 340 «sist her 4. mai, 74 dager siden» · Iver Strand 6 klipp 988 02 771
  «sist her 19. april, 89 dager siden».
- **Lojalitetsprogram [demo]:** «Booking bekreftet!» «Vi gleder oss til å se deg hos Grand Barber.» Navn Marcus Berg · Tjeneste Klipp + skjegg ·
  Tid 14. mar · 14:00 · Total 45 min · 480 kr · Lojalitetsprogram 7 av 10 · «Fullt kort gir gratis klipp».

### Avsluttende CTA (`.final-cta`)
- H2: **Lag bookingsiden din i dag**
- «Fra skjema til ferdig side med en gang.»
- Knapp: **Kom i gang gratis** → `kom-i-gang.html`
- Småtekst: «Ingen kort · Ingen prøveperiode»

### Footer (`.foot`)
- Logo + «Din egen bookingside med kalender, kundeliste og galleri. Du lager den selv, gratis.»
- **Slik fungerer det:** Funksjoner · Priser · Vanlige spørsmål · Alt på ett sted (`#produkt`) · Kom i gang
- **Kontakt:** info@trybarberhq.com · Instagram (`instagram.com/barberhq__`)
- **Juridisk:** Vilkår · Personvern for barbere · Personvern for kunder · Databehandleravtale · Cookies
- «© 2026 BarberHQ. Alle rettigheter forbeholdt.»
- Ikoner: Instagram · TikTok (`tiktok.com/@barber_hq_`) · E-post

### Det forsiden IKKE har
- **Ingen priser i synlig tekst.** Ingen kronebeløp for BarberHQ selv, ingen «Gratis», «Vekst» eller «179 kr». Prisene står bare i JSON-LD og på `priser.html`.
- **Ingen vanlige spørsmål.** Seksjonen ligger på `vanlige-sporsmal.html` og lenkes fra menyen og footeren.
- Ingen kundesitater, logoer eller tall om brukere (i tråd med «ingen falsk social proof»).

---

## 2. Bilder, videoer og animasjoner

### Filer
| Fil | Størrelse | Hvor |
|---|---|---|
| `images/hero.mp4` | 5,98 MB | Hero-video, skjermer over 768 px (autoplay, muted, loop) |
| `images/hero-mobil.mp4` | 1,56 MB | Hero-video, ≤ 768 px |
| `images/hero-poster.jpg` | 62,7 KB | Videoens `poster` og bakgrunnsbilde på `.hero` (vises når autoplay blokkeres) |
| `logo/barberhq-ordmerke-mork-transparent.svg` | 5,9 KB | Logo i meny (107×22) og footer (127×26) |
| `images/produkt/portrett.webp` | 3,6 KB | Portrettet i bookingside-klonen (kort 2) |
| inline `data:image/jpeg;base64` | ~120 KB (164 455 tegn) | `.cta-bg`, bakgrunnen i avsluttende CTA |
| `icons/og-image.png` | 21,6 KB | Delingsbilde (`og:image`, `twitter:image`) |
| `icons/favicon.ico`, `icons/icon.svg`, `icons/apple-touch-icon.png?v=2`, `manifest.json` | — | Fanikon, hjemskjermikon, manifest |

### Ikoner
- **Tabler Icons webfont** 3.1.0 fra jsdelivr: bare footerens tre ikoner (`ti-brand-instagram`, `ti-brand-tiktok`, `ti-mail`).
- **SVG-sprite** `#ic-oversikt`, `#ic-vekst`, `#ic-tjenester`, `#ic-dinside`, `#ic-konto`: bunnmenyen i dashbordklonen (kort 1, mobil).
- **Inline SVG:** ikonene i systemradene, chevroner, ✕/✓ i sammenligningstabellen, statuslinja (signal/wifi/batteri) og
  iPhone-rammene (`.iph`) rundt alle telefonklonene.

### Animasjoner
- **CSS `@keyframes`:** `heroIn` (H1-linjene toner inn), `dmInL` / `dmInR` (de to meldingsboblene glir inn fra hver side), `rbRiv`
  (kalenderblad som rives av i Rebooking-demoen, telleren «DAG 1 … 35»), `rekordPuls` (gull-puls ved rekord i dashbordklonen).
  `barlift` er definert, men brukes ikke av noen regel. De tre skjulte tilstandene i bookingklonen har en innebygd `animation: … flow-rise`
  (fanget fra kildesiden), men det finnes ingen `@keyframes flow-rise`, så den gjør ingenting.
- **Hero-video:** vises først når den faktisk spiller (`playing`). Blokkeres autoplay, står poster og bakgrunnsbilde.
- **Produktkarusellen (JS):** tre kort i en ring som går av seg selv. Kalenderscenen bygges og spilles av (`kalenderScene`). Dashbordkortet
  teller KPI-ene opp og løfter stolpene (`data-to="10550"`). Bookingkortet går gjennom de fire tilstandene. Sekvensen startes av en
  `IntersectionObserver` (`startSekvens`). På mobil har ringen kopier (`.pv-klon`, `aria-hidden`) foran og bak for uendelig sveip.
- **Systemdemoene (JS):** hver rad har egne scener som byttes (`.rb-scene` rb-s1/2/3, vv-s2/3, paa-s3) når raden åpnes.
- **`.reveal`:** innhold som toner inn ved rulling (CTA-en).
- `prefers-reduced-motion` håndteres i scriptene. JS-filen har 35 treff på `IntersectionObserver` / `requestAnimationFrame` / `setInterval` /
  `prefers-reduced-motion`.

---

## 3. Påstander om produkt og pris

Status: ✅ stemmer med koden i dag · ⚠️ stemmer delvis, eller er riktig men kan misforstås · ❌ stemmer ikke.

### Pris og konto
| Påstand (der den står) | Status | Grunnlag |
|---|---|---|
| «**Ingen kort · Ingen prøveperiode**» (hero + avsluttende CTA) | ✅ | **Ingen kort:** `kom-i-gang.html` har ingen kort- eller Stripe-felt. Gratis koster 0 og kjøpes ikke, og kort hentes bare i Stripe-checkout når man selv oppgraderer. **Ingen prøveperiode:** backend `src/lib/trial.js` sier «Nye barberere får aldri trial_start_at fra publisering». `checkoutTrialParams` gir `{}` (ingen trial, trekk fra dag én) når `trial_start_at` mangler. Grenen som ga 30 dager til de uten `trial_start_at` er fjernet. `effektivPlan` (`src/lib/plan.js`) gir `basis`/`gratis` til alle uten abonnement eller løpende gammelt prøvevindu. I dashbordet finnes «Vekst, prøveperiode» bare som tilstand 2 (`trial_vindu`), og den gjelder kun kontoene som startet prøven før 09.10.2026. Ingen ny barber kan havne der. |
| «Kom i gang gratis» (meny, hero, CTA) | ✅ | Gratis-planen (internt `basis`) koster 0 kr og har ingen tidsfrist. |
| «Egen side som du lager selv, gratis» / «Du lager den selv, gratis» (tabell, footer, meta) | ✅ | Siden publiseres på Gratis. Ingen side tas ned på grunn av billing (`trial.js`). |
| JSON-LD: Gratis 0 NOK, Vekst 179 NOK, eks. mva. | ✅ | Låst prismodell 09.10.2026: Vekst 179 kr/mnd eks. mva. Checkout sender alltid `{plan:'vekst'}`. |
| «Du betaler aldri per booking» / «Ingen provisjon per booking» / «Ingen provisjon.» | ✅ | Ingen kundepengestrøm gjennom plattformen, og ingen gebyrer per booking. NB: Vekst har SMS-forbruk (1,21 kr/SMS over 100, tak 400 kr/mnd), og Gratis kan kjøpe SMS-pakker. Det er forbruk, ikke provisjon. |
| «Fem systemer som henter inn nye kunder …» + «Kom i gang gratis» | ⚠️ | De fem finnes. Men forsiden sier ingen steder at fire av dem (Rebooking, Vinn tilbake, Verving, Lojalitetsprogram) er låst på Gratis i dashbordet (`skjoldVekstFlater` → `settHandlingsLaas`), og at påminnelser på Gratis krever kjøpte SMS-pakker. Ikke usant, men en leser kan tro at alt følger med gratis. |
| «Fra skjema til ferdig side med en gang.» (CTA) | ⚠️ | Siden bygges automatisk når skjemaet sendes (`buildBarberFromOrder`, status `forhandsvist`), og barberen sendes til `dashboard.html?velkommen=1#dinside`. Den er **ikke live** før barberen trykker «Publiser siden» på siste steg i Din side. Den er «ferdig» å se på, ikke publisert. |

### Produkt
| Påstand | Status | Grunnlag |
|---|---|---|
| «Hver booking legger seg automatisk i BarberHQ-kalenderen. Bruker du Google Kalender, kan du koble den til, så ser du timene der også.» | ✅ | Bookingkalenderen i dashbordet. Enveis push til Google Kalender (OAuth). |
| «Kalenderen, kundene og tallene dine på ett sted. Du ser hvem som kommer i dag, og om uka går bedre enn den forrige.» | ✅ | Oversikt: I DAG, KOMMENDE og NØKKELTALL med uke-rekord / «X kr unna din beste uke». |
| «Kundene ser tjenestene dine, prisene og arbeidet ditt — og booker selv på sekunder. Din stil, dine farger, dine kunder.» | ✅ | v2-bookingsiden: tjenester og priser, Bilder-fanen, aksentfarge (blå/gull/rød/egen), lys/mørk og font på sjappenavnet. |
| «Din egen bookingside med kalender, kundeliste og galleri.» (meta + footer) | ⚠️ | Kalender og galleri ✅. **Kundeliste:** dashbordet har ingen samlet kundeliste-fane. Kundene vises i Vinn tilbake, Verving, Lojalitet og bookingene. |
| «Bare du vises på siden» / «Vi er ikke en markedsplass … kundelista er din.» | ✅ | Anti-marketplace er låst. Ingen funksjon viser andre barbere. |
| Rebooking: «Automatisk SMS når det er tid for ny klipp.» | ✅ | `src/lib/rebooking.js` + `smsRunner.js`. Intervall 28/35/45 dager (`REBOOKING_INTERVAL_CHOICES`). Krever Vekst. |
| Påminnelser: «SMS dagen før. Færre glemte timer.» | ✅ | `sms_paaminnelse` («Sendes automatisk dagen før timen» i Konto). Krever Vekst eller SMS-saldo. |
| Verving: «Kunder verver venner. Du styrer rabatten.» | ✅ | Verve-innstillinger i Vekst-fanen (rabatt, hvem får den). |
| Vinn tilbake: «Se hvem som har blitt borte, rett i dashbordet.» | ✅ | `#accWinback` i Vekst. |
| Lojalitetsprogram: «Kunden fyller kortet. Du setter reglene.» | ✅ | Terskel 5–20 (standard 10), belønning 20–100 % («Gratis klipp» ved 100). |

### Demoene (tekst inne i klonene)
| Påstand i demo | Status | Grunnlag |
|---|---|---|
| Påminnelse-SMS: «Hei Marcus! Minner om timen din hos Grand Barber i morgen kl 13:00.» | ✅ | Samme mal som `buildPaaminnelseBody` (`src/lib/smsMaler.js`): «{hei} Minner om timen din hos {shop} {dag} kl {tid}.» |
| Rebooking-SMS: «Hei Marcus! Det er en stund siden sist. Vil du booke ny time hos Grand Barber?» + lenke + «Avmeld: …» | ❌ | Den ekte rebooking-SMS-en (`src/lib/smsRunner.js`) er «{hei} Klar for ny time hos {shop}? {lenke}» + «Avmeld: {lenke}». |
| Avmeldingslenke «trybarberhq.com/avmeld/a1b2c3d4» | ✅ | Formatet `/avmeld/:token`. |
| Rebooking-valg «28 dager · 35 dager · 45 dager» | ✅ | `#rebookPills` i dashbordet og `REBOOKING_INTERVAL_CHOICES` i backend. |
| Verving: «Hvem får rabatt?» **Begge · Kun den som verver · Kun ny kunde** | ❌ | Dashbordet (`#vervRecipient`) har bare **Begge** og **Kun ny kunde**. «Kun den som verver» er borte. |
| Vervelenke «trybarberhq.com/grand-barber**?verv=**marcus» | ❌ | Ekte vervelenker er `trybarberhq.com/{slug}?ref=<kode>` (`vervLenke()`, `dashboard.js`, `referralForVisning`). |
| Verving-kundeliste «Skinnfade» | ⚠️ | Skrivemåten avviker fra «Skinfade» ellers på siden og i demodataene. |
| Lojalitet: «Booking bekreftet!» / «Vi gleder oss til å se deg hos Grand Barber.» | ❌ | Dagens v2-kvittering sier «Timen er bekreftet» (se også bookingklonen i kort 2, som er bygget fra den ekte siden). Lojalitetsdemoen er en eldre håndlaget kvittering. |
| Lojalitet: «7 av 10» / «Fullt kort gir gratis klipp» | ✅ | Standardterskel 10. Belønning 100 % = gratis klipp. |
| Dashbordklonen: KPI «Kunder … **fullførte klipp**» | ❌ | Dashbordet sier «fullførte timer» siden `3c50e36` (04.12.2026). CLAUDE.md sier at forsidens dashbordklon bevisst viser den GAMLE Oversikt («bevisst urørt, Henrik avgjør»). Teksten avviker likevel fra produktet i dag. |
| Dashbordklonen: periodepiller, «Tidligere:», ett diagram med «Omsetning · 10 550 kr», datoer 04.08–10.08 | ⚠️ | Viser Oversikt slik den var før redesignet 17.11.2026 (I DAG / KOMMENDE / NØKKELTALL) og før grafstil (04.12.2026). Bevisst urørt (se over). |
| Bookingklonen (kort 2): tjenester, «Betales på stedet · Vipps, Cash», «Ingen betaling nå …», «Endre eller avbestill senest 2 timer før timen.», SMS-samtykke | ✅ | Generert fra dagens v2-side med backendens `fillV2`/`fillBookV2` (`tools/klon/forside.mjs`). Vaktet av `booking-tilstander.mjs`. Ingen kundebetaling går via plattformen. |
| Kalenderklonen (kort 0): dagstripe med antall, tidslinje, blokker med navn/tid/tjeneste | ✅ | Samme oppbygning som bookingkalenderen i dashbordet. |

---

## 4. Fonter, farger og CSS-variabler

### Fonter
- **Lastes:** Google Fonts `Inter` 400/500/600/700/800 og `Plus Jakarta Sans` 700 (`display=swap`). Tabler Icons webfont. Ingen `@font-face` i fila.
- **I bruk (beregnet stil):**
  - `'Inter', -apple-system, system-ui, sans-serif`: hele markedsteksten. 800 = H1 og H2, 700 = radtitler i Problemet, 600 = knapper og
    overlinjer, 500 = menylenker, 400 = brødtekst.
  - `'Inter', system-ui, sans-serif`: klonene (kalender, dashbord). 300 = «kr» etter store tall. 900 brukes én gang (et «20» i Verving-demoen),
    men Inter 900 lastes ikke, så nettleseren lager en kunstig fetere versjon.
  - `Inter, system-ui, -apple-system, sans-serif`: bookingklonen.
  - `PlusJakartaSans, Inter, sans-serif` 700: sjappenavnet «Grand Barber» i bookingklonen. ⚠️ Navnet er skrevet **uten mellomrom**, mens Google
    Fonts-familien heter «Plus Jakarta Sans». Den treffer derfor aldri, og nettleseren faller tilbake til Inter. Plus Jakarta Sans lastes aldri
    (`document.fonts` viser bare Inter og Tabler), så forespørselen etter den er bortkastet. Den ekte bookingsiden har fonten innebygd med
    `@font-face`, som klonen dropper. Byggekommentaren i klonen sier at fonten skal komme fra Google Fonts-lenka. Vakta `booking-tilstander.mjs`
    sammenligner bare den beregnede `font-family`-strengen, som er lik i begge, og fanger derfor ikke at fonten mangler.
  - ⚠️ **Arial** i kalenderklonen: dagstripas brikker (`.ks-chip-wd`/`-d`/`-count`) og ✕-knappen er `<button>` uten `font:inherit`, så Chromium
    tegner dem i standardfonten (Arial). På iPhone blir det systemfonten.

### CSS-variabler
- **`:root`** (bare tre): `--nav-h: 68px` · `--fs-title-hero: clamp(30px,8.5vw,58px)` · `--fs-title-section: clamp(21px,6vw,44px)`.
- Markedssidens egne farger er **hardkodet**, ikke variabler. Body: bakgrunn `#0a0a0a`, tekst `#fff`. Overlinjer `#8a8a8a`.
- Variablene bor i klonene, scopet til hver klon:
  - `#produkt .ks-cal` (kalender, mørk): `--bg #0a0a0a`, `--surface #141414`, `--ink #ffffff`, `--ink-2 #cfcfcf`, `--mut #8a8a8a`, `--mut-2 #5f5f5f` m.fl.
  - `#produkt .pv-dash` (dashbord, mørk): `--bg #0a0a0a`, `--surface #141414`, `--ink #fff`, `--line #242424`, `--line-2 #363636`, `--good #3ecf7e`,
    `--bad #ff6b5e`, `--info #4d8bff` m.fl. Lys variant også definert (`--bg #fafafa`, `--good #1a7a44`, `--info #1456a8` …).
  - `#produkt .pv-book` (bookingside, lys, aksent blå): `--bg #fafafa`, `--surface #fff`, `--ink #171717`, `--muted #626262`, `--line #e3e3e3`,
    `--line-2 #d4d4d4`, `--accent #0071e3`, `--accent-ink #fff`, `--accent-text #026ad3`, `--accent-soft #dceaf7`, `--danger #d94b3f`,
    `--r 12px`, `--r-sm 10px`, `--space-1…7` (4–32 px), `--fs-display 34px`, `--fs-title 22px`, `--fs-small 13px`, `--fs-micro 12px`,
    `--touch-min 44px`, `--valgt-flate`/`--valgt-kant` (color-mix), `.bhq-dv` `--dv-*`.
  - Skalering: `#produkt .pv-desk{--dw:780px;--desk-s:.718}` (560 px / .471 på smal skjerm), `#produkt .pv-phone{--ph-s:.7375}` (regnes ut på
    nytt av JS fra `offsetWidth`), `.chartbars{--bz:140px}`.

### Farger i bruk (beregnet, synlige elementer, flest først)
| Farge | Bruk |
|---|---|
| `#ffffff` | Hovedtekst (597 elementer). Hvite flater i bookingklonen |
| `#8a8a8a`, `#8f8f8f`, `#777`, `#626262`, `#8c8c8c`, `#b4b4b4`, `#c8c8c8` | Dempet tekst, overlinjer, beskrivelser |
| `#0a0a0a`, `#141414`, `#141416`, `#0e0e10`, `#1b1b1e`, `#161616`, `#0c0c0c` | Bakgrunner og flater (mørk) |
| `#242424`, `#232326`, `#2a2a2e`, `#363636`, `#d4d4d4` | Rammer og hårlinjer |
| `#4d8bff` | Blå info og aksent (dashbordklonen, tall, markeringer) |
| `#2563eb` | «Kom i gang gratis»-knappene (`.nav-cta`, `.btn-fill`) |
| `#3ecf7e` | Grønn (omsetning, ✓, «god») |
| `#e0574f` (+ 12 % flate) | Rød (✕ i tabellen, no-show) |
| `#171717`, `#000`, `#111` | Mørk tekst på lyse flater (bookingklonen, SMS-bobler) |
| `#0071e3` / `#026ad3` / `#dceaf7` | Bookingklonens aksent (via variablene over) |

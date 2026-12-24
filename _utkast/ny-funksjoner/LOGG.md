# Logg: ny Funksjoner-side (24.12.2026)

Gren `ny-funksjoner`, arbeidsmappe `C:\Users\henri\Desktop\barberhq-ny-funksjoner`. Ingen push og ingen deploy.

## 1. Dagens side
Målt på 375 × 812: **11 343 px** (14 skjermer). 1280 × 800: 12 207 px. Kravet er under 5 670 px på 375.

Svakt i dag:
- Samme telefon midt i bildet i fire steg på rad, med en liten tekst under. Alt ser likt ut.
- Store tomme flater. Rebooking, verving og lojalitet er små streker og prikker i en tom skjerm.
- Tre måter å bygge en scene på (telefon, diagram, to skjermbilder ved siden av hverandre). De henger ikke sammen.
- Nøkkeltall, anmeldelser, Lag story, enkeltdager og Før du drar mangler helt.
- Det står ikke hva som er gratis, og hva som er Vekst.
- På PC er innholdet en smal søyle midt i en svart flate.
- Bruker «Kundene booker selv, døgnet rundt», som vi ikke skal selge med.
- Bookingbildene viser fjes og frisyrer som ikke er fra ekte kunder.

## 2. Konsepter
Stillbilder: `konsepter.html` og `konsepter.png`.
- **A. Følg én time:** én blå time er med hele veien og skifter form.
- **B. Klokka:** en arbeidsdag fra 08:15 til 20:15.
- **C. Bordet:** alt ligger på én flate, og kameraet zoomer.

**Valgt: A.** Den blå timen gir en grunn til hver overgang, så siden blir én bevegelse og ikke en liste. Den følger det barberen bryr seg om: fra ny booking til kunden kommer tilbake. Den passer med reklamen (varsel, dagen fylles, stolper).
B låser rekkefølgen til klokka, og rebooking og lojalitet skjer over uker, ikke på en dag. C blir en rundtur uten historie, og på mobil ser man bare utsnitt.

## 3. Valg underveis
- Egen liten scroll-motor i stedet for GSAP, ScrollTrigger og Lenis fra CDN. Scenen er `position:sticky`, og alt regnes ut fra scrollposisjonen. Reload midt i en scene og scroll tilbake blir riktig av seg selv, og siden laster fire filer mindre.
- Bildene lages av den ekte bookingsiden og den ekte storyen: `node tools/funksjoner/bilder.mjs`. Profilbildet er et monogram, ikke et fjes.
- Fakta er slått opp i koden: rebooking, vinn tilbake, verving, lojalitet og Før du drar krever Vekst. Anmeldelser og Lag story er åpne for alle. SMS-tekstene er de ekte malene.

- Mappa heter `site/no/funksjoner-film/`. En mappe som heter det samme som `funksjoner.html` kan gi feil adresse på Netlify.
- Kalenderen, stolpene og teksten henger sammen: fredagen har 12 timer til 4 746 kr, og det er den siste stolpen. Summen av stolpene er 91 kunder og 35 124 kr. Vakta sjekker det.
- Navnene i «Se hvem som er borte» er andre enn dem i kalenderen, ellers var samme person både borte og på time.
- Rebooking-SMS-en vises uten avmeldingslinja som den ekte har. Teksten ellers er malen fra backend.
- Rebooking går bare til kunder som har sagt ja til SMS og ikke har booket. Det står ikke på siden, for det blir for langt til to linjer.
- «Ingen kort. Ingen binding.» står allerede på prissiden.
- Meta-beskrivelsen er ny, for den gamle solgte med selvbooking.

## 4. Rundene
1. Linjalen gikk gjennom teksten, stempeltallet kræsjet med sirklene, slutten var tom nederst, og på PC lå bildene oppå overskriftene. Laget to ekte spalter på PC.
2. Klokka og bookingsiden lå oppå hverandre, og et par øyeblikk manglet tekst. Strammet inn tidene, gjorde PC-scenene større.
3. Tekst krysset hvite flater i to overganger. Hopp i skjøten fra dag til stolpe. For smått på 768, for trangt på 320 × 568.
4. Tett bilderekke på mobil, og siden uten film (redusert bevegelse, uten JS, liggende).
5. PC: venstre side sto tom mens siden rullet ned til knappen, og varsel og kalendertime viste dobbel tekst på vei over.
6. Uskarp tekst: `will-change` låste laget til en halv piksel. Fjernet, og tekst i ro har ikke eget lag.

## 5. Målt
- 375 × 812: **5 328 px**, 47 % av den gamle. 1280 × 800: 5 891 px mot 12 207.
- Jevnhet med CPU-en strupt til en firedel: 60 bilder i sekundet, 95 % av bildene under 22 ms, verste 35 ms (der storyen vokser fram). Ikke prøvd på en ekte telefon.
- HTML-en er 21 kB mot 171 kB. Ingen skript utenfra.
- Grønne vakter: `funksjoner-film` (59 i Chromium, 59 i WebKit), `funksjoner-anker` (34), `check-nav`, `footer`, `nav-innlogget`, `gratis-cta`, `css-syntaks`, `salgssider-trial`, `vilkar`, `forside`, `forside-avslutning`. Hele `for-push` er ikke kjørt.

## 6. Hero B
`hero-b.html`: bookingsidene ligger flatt som en vei innover, overskriften står nederst: «Alt mellom klippene.» Resten av filmen er den samme.
A er valgt fordi overskriften sier hva siden handler om. B har den tyngste åpningen.

## 7. Rettelsene fra Henrik (24.12)
Hero A er valgt. Hero B bygges ikke lenger.
1. **Tre barbere:** Grand Barber (ekte logo, monogrammet er ute), BarberHQ (B-merket for lys bunn) og FadesByNoah (bilde, skrift, tekst og adresse fra video 2). De ligger trappevis, så alle logoer og navn synes i første bilde på alle bredder. Så tørkes siden fra barber til barber og ender på Grand Barber, der timen bookes. Knappen er derfor gull, og timen blir blå fra kalenderen.
2. **Gløden:** laget på canvas i nettleseren med støy før avrunding, så ingen bildekomprimering er med. Like strekk i gløden gikk fra 4–33 px til 1–2 px (`verktoy/strekk.mjs`). Første forsøk hadde en rett kant på ett nivå. Den er løst opp.
3. **Stolpene:** lyset kommer fra hver stolpe (høyde² og stolpens farge) og speiles i gulvet. Boks og periodevelger som i Oversikt. Ett datasett for 1.–29. januar: uke 46, to uker 91, måned 171 kunder. Trykk på stolper og perioder virker, også uten film. Antall dager er sjekket mot dashbordets egen `sliceDaily`: 7, 14 og 29. (Den gamle versjonen hadde en stiplet «L» som så ut som dag 15.)
4. **Slutten:** ut av lerretet, inn i vanlig flyt. Henrik valgte kort A (ikoner). Kort B (biter av produktet) er fjernet, og ligger i 58c82c7. Forsiden har ingen priskort, så familien er `priser.html` og Vekst-kortet i Konto.
5. **Tomrommet:** siste scene fylte alltid hele skjermhøyden mens innholdet sto øverst. Det var 22–261 px før, avhengig av skjermen. Nå 80 px på alle.
6. **Verving:** fra to sirkler til et nettverk der kameraet går ut. Ni av nodene legger seg som de ni første stemplene.

Også rettet: tallet over stemplene sto for lavt (en variabel het det samme som et spor), og overskriftene brøt til tre linjer over ca. 1500 px.

**Målt:** 375 × 812 er 5 598 px (49 % av den gamle). CPU-en strupt til en firedel: 95 % av bildene under 26 ms på mobil (22 ms før rettelsene), verste 47 ms. Uten struping under 18 ms. Ikke prøvd på en ekte telefon.

## 8. Draft til telefonen (24.12)
`verktoy/draft.mjs` bygger en kopi med bare Funksjoner-siden og sjekker den lokalt og etter opplasting. Innloggingssjekken er ute, de andre lenkene gir «ikke med i utkastet», og siden har `connect-src 'none'`. Mappa må ligge utenfor repoet: ellers tar Netlify CLI med `netlify.toml`, og da går `/api/*` på draften til prod.
WebKit på Windows viser all Inter-tekst tynn, også på forsiden. Det er motoren, ikke siden.

## Når siden er godkjent
`site/no/funksjoner.html` er kilden fra da av. `side.html` og `sett-sammen.mjs` er bare for utkastet (skriptet henter meny og footer fra den gamle siden på `main`).

## Kan slettes (jeg har ikke slettet noe)
- Vaktene for den gamle siden: `tools/render/funksjoner-v2.mjs`, `funksjoner-ks.mjs` og `verving-demo.mjs`. De er tatt ut av `for-push`. Sjekken av verving-teksten ligger i `funksjoner-film.mjs`.
- `tools/klon/funksjoner.mjs`, klonemotoren bare den gamle siden brukte.
- `_utkast/ny-funksjoner/` når siden er live.
- `hero-b.html`, `film-b.js` og `side-blaa.webp` i denne mappa. Hero B er valgt bort, og den blå siden er erstattet av FadesByNoah.
- `node_modules` i denne arbeidsmappa er en lenke til hovedrepoet. Fjern lenken, aldri innholdet.

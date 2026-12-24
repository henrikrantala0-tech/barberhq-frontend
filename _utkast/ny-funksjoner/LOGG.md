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

## Kan slettes (jeg har ikke slettet noe)

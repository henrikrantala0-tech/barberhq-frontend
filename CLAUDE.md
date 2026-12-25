# CLAUDE.md — barberhq-frontend

Statisk side for BarberHQ på Netlify: markedssider, onboarding og barberens dashbord (`site/no/dashboard.html`).
Backend er et eget repo på Railway. Svar på uformell norsk.

Backend-koden ligger ett nivå ned: `C:\Users\henri\Desktop\barberhq-backend\barberhq-backend\` (git-rota er nivået over).
`C:\barberhq-backend\` er en gammel kopi uten git. Ikke les eller rediger den.

## Godkjenning, commit og push

- **Ingen commit uten at Henrik har godkjent. Ingen push uten «go».** Et ja til push er ikke en godkjenning av bildene, og
  et ja til én endring gjelder ikke den neste.
- Alt før commit er fritt: bygg, prøv og forkast utkast uten å spørre.
- **Visuelle endringer:** ta skjermbilder på 320 og 375 px (og 1280 når desktop er berørt), åpne dem i Microsoft Edge
  (`Start-Process msedge -ArgumentList` med `file:///`-stier), og stopp til Henrik har godkjent akkurat den endringen.
- Les `git diff --cached` før commit. `git add <fil>` tar også med ugodkjente endringer som lå der fra før.
- **Push til `main` går rett i prod.** Det finnes ingen staging. En deploy koster ca. 15 av 1000 Netlify-credits i måneden,
  så samle endringer. Push uten endringer i `site/` eller `netlify.toml` bygger ikke.
- **Før hver push: `node tools/for-push.mjs`. Rødt betyr ingen push.** WebKit-vaktene trenger Docker Desktop.
- **Vaktene skal sikre at ting virker.** Blir en utseendesjekk rød på grunn av et design Henrik har godkjent, oppdater vakta i
  samme commit. Funksjonssjekker svekkes aldri.
- **Backend deployes før frontend når API-et endres.** Sjekk at det nye svaret er live før frontend pushes.

## Faste regler

- **Hemmeligheter:** skriv aldri ut miljøvariabler, connection strings, nøkler, tokens eller passord, heller ikke testpassord.
  Ikke kjør `railway variables`, `printenv` eller `cat .env`. Trengs en verdi, spør Henrik.
  Bcrypt-hasher kopieres rett fra output, aldri fra chatten (1/l og 0/O er like).
- **Tester og drafter når aldri prod.** Mock alle `/api/**`-kall, også dem som kommer etter en redirect. En umocket test har
  opprettet en ekte ordre i prod.
- **Ingen oppdiktede fakta:** ikke påstå funksjoner, tall, kunder eller anmeldelser som ikke finnes. Gjelder ikke idéer,
  design og tekstforslag. Demobarberen Grand Barber er lov, men omtales aldri som en ekte kunde.
- **Finn rotårsaken.** Ikke lapp over symptomet.
- **Fail-closed** på skriving, innlogging og betaling: er tilstanden ukjent, lås eller avvis. Ikke gjett.
- **SMS-tekst holder seg til GSM-7** (æøå går; emoji, tankestrek, « » og “ ” gjør ikke). Backend eier tekstene
  og sjekken (`src/lib/gsm7.js`). Dashbordet setter aldri sammen en SMS som BarberHQ sender.
- **Større tekniske oppgaver:** legg fram en plan og vent på ja før du koder. Design kan du bygge rett i `_utkast/`.
- **Det siste Henrik har sagt gjelder.** Endrer det en låst beslutning, nevn det kort og oppdater regelen. Ta ikke opp lukkede
  saker uoppfordret.
- **Før du foreslår eller bygger noe nytt:** les strategien (mål, rekkefølge og tre spørsmål) i backend-repoet:
  `C:\Users\henri\Desktop\barberhq-backend\barberhq-backend\docs\strategi-2027.md`.
- Si fra når en idé er dårlig.
- **Én økt per repo.** Endrer filer seg uten at du gjorde det: stopp, ikke commit eller stash.
- Start servere, Docker og watchere bare når oppgaven trenger dem, og stopp dine egne før du rapporterer. Si hva som kjørte.
- Gjøremål og funn står bare i `C:\Users\henri\Desktop\barberhq-plan\PLAN.md`. CLAUDE.md har regler, ikke arbeidslogg.

## Design

- Uttrykket er rent, moderne, tungt og maskulint. Ikke barnslig, ikke pastell, ikke generisk SaaS.
- Merkefargene og Inter ligger fast. Layout, komposisjon, bevegelse og tekst er fritt.
- Dagens utseende er ikke en regel. Ser du en bedre løsning, vis den ved siden av det Henrik ba om.
- Nytt design: vis 2–3 retninger som er tydelig forskjellige. Liten rettelse: rett bare den.

## Låste beslutninger

**Pris**
- **Gratis:** 0 kr, uten kort og uten tidsgrense. Heter `'basis'` i koden, men aldri i UI.
- **Vekst:** 179 kr/mnd eks. mva, 100 SMS inkludert. Eneste plan som kan kjøpes.
- **SMS-pakker på Gratis:** engangskjøp som aldri utløper. Antall og pris leses fra `sms_pakker` i billing-svaret og
  hardkodes aldri i dashbordet.
- Ingen prøveperiode.
- SMS over de 100 (1,21 kr, tak 400 kr/mnd) er besluttet, men ikke bygget. Prisen skal ikke stå noe sted før det er bygget.
- Siden tas aldri ned på grunn av betaling. Planen styrer hva barberen får, ikke om siden står.

**Produkt**
- Anti-marketplace: ingen funksjon viser barberens kunder til konkurrenter.
- Kunden betaler barberen i salongen. Bare barberens eget kjøp går via Stripe. Penger går aldri via Henriks konto.
- Dashbordet er master for kalenderen. Google Calendar får enveis push, aldri toveis sync.
- Bookingsiden er én fast mal. Barberen velger font på sjappenavnet, aksent og lys/mørk. Fontlista og standardfonten kommer
  fra backend. Ingen layouter, stiler eller paletter.
- Domener: `trybarberhq.com` og `trybarberhq.no`.

**Språk og marked**
- Bare `site/no/` finnes. Norsk er kilden, og andre språk bygges fra den til slutt. `/sv`, `/da` og `/en` går med 301 til `/no/`.
- Norge nå. Sverige først, så Danmark, når Norge har minst 10 aktive barbere og 2 på Vekst. UK er utsatt på ubestemt tid.
  Tyskland er droppet.

## Hvor ting ligger

- Bare `site/` publiseres. Alt som ikke skal være offentlig, ligger utenfor. Utkast legges i `_utkast/` i rota.
- `tools/render/`: faste vakter som skal kunne kjøres igjen. Engangsskript hører hjemme i scratchpad.
- Ruting og proxy ligger i `netlify.toml`. **En ny offentlig backend-rute trenger en proxy-regel der, ellers gir den 404.**

Detaljene lastes når du åpner filene de gjelder. Endrer du en fil med `sed` eller et skript, les regelfila selv først:

| Regelfil i `.claude/rules/` | Gjelder |
|---|---|
| `dashbord.md` | `dashboard.html`, `dinside-v2.*`, `sw.js` |
| `markedssider.md` | de andre sidene i `site/no/`, `forside/`, `tools/forside/` |
| `funksjoner.md` | `funksjoner.html`, `tools/klon/` |
| `vakter.md` | `tools/render/`, `for-push.mjs`, `draft-sjekk.mjs` |
| `netlify.md` | `netlify.toml` |

API-kontraktene ligger i backend: `docs/kontrakt-*.md` og `docs/billing.md`.

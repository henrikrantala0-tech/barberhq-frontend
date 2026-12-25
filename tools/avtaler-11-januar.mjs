// tools/avtaler-11-januar.mjs — nye vilkår, databehandleravtale og personvernside, gjelder fra 11. januar 2027 (Henrik 25.12.2026).
//
//   node tools/avtaler-11-januar.mjs            lager site/no/nye-vilkar.html (de nye tekstene, med oversikt øverst)
//   node tools/avtaler-11-januar.mjs --bytt     11. januar: legger de nye tekstene inn på de tre sidene, fjerner linja øverst og sletter
//                                               nye-vilkar.html. Legg så inn 301 /no/nye-vilkar(.html) → /no/vilkar.html i netlify.toml
//                                               (lenka står i e-posten), oppdater laaste-tekster.mjs og slett dette skriptet.
//
// Tekstene står BARE her. Hver «før» må finnes nøyaktig én gang på dagens side, ellers stopper skriptet (siden er endret i mellomtiden).
// EU-teksten i databehandleravtalen røres ikke, bare vedlegg II, vedlegg IV og versjonslinja.
// Varseltjenestene i vedlegg IV er godkjent av Aron, og siden og linja øverst av Henrik (25.12.2026).
import fs from 'node:fs'; import path from 'node:path';
const NO = path.resolve(import.meta.dirname, '../site/no'), BYTT = process.argv.includes('--bytt');
const les = f => fs.readFileSync(path.join(NO, f), 'utf8').replace(/\r\n/g, '\n');
export const LINJE = '  <p class="nye-vilkar">Nye vilkår gjelder fra 11. januar 2027. <a href="nye-vilkar.html">Les dem her.</a></p>\n';
export const LINJE_CSS = '.nye-vilkar{border:1px solid #243a5e;background:#0d1626;border-radius:12px;padding:14px 18px;margin:0 0 22px!important;color:#fff!important;font-size:15px!important;line-height:1.6!important}.nye-vilkar a{color:#7fb0ff;text-decoration:underline;text-underline-offset:3px}\n';
const NY = ' class="ny"';   // blå strek på nye-vilkar.html; tas bort ved --bytt

// [dagens HTML, ny HTML]
const ENDR = {
  'vilkar.html': [
    ['<p class="oppdatert">Sist oppdatert: 8. desember 2026</p>', '<p class="oppdatert">Gjelder fra 11. januar 2027</p>'],
    ['<p>Vekst koster 179 kr per måned eks.&nbsp;mva. Vekst har 100 SMS inkludert hver måned, til påminnelser og rebooking.</p>', `<p${NY}>Vekst koster 179 kr per måned eks.&nbsp;mva. Vekst har 100 SMS inkludert hver måned.</p>`],
    ['<p>BarberHQ sender tre typer meldinger til kundene dine på dine vegne:</p>', `<p${NY}>BarberHQ sender fire typer meldinger til kundene dine på dine vegne:</p>`],
    ['<li>Rebooking på Vekst: en melding når det er en stund siden sist, som du selv slår på og styrer intervallet for. Den sendes bare til kunder som har sagt ja, og aldri til noen som har meldt seg av.</li>',
      `<li${NY}>Rebooking på Vekst: opptil to meldinger når det er en stund siden sist. Du slår den på selv og velger 28, 35 eller 45 dager. Kunder som har vært hos deg flere ganger, får meldingene etter sin egen rytme. De sendes bare til kunder som har sagt ja, og aldri til noen som har meldt seg av.</li>
    <li${NY}>Før du drar på Vekst: en melding som sendes før du reiser bort, til kunder som trenger klipp mens du er borte. Du velger selv hvem som får den, og den sendes bare til kunder som har sagt ja.</li>`],
    ['<li>Vervevarsel på Vekst: en melding til en kunde som har vervet noen, når belønningen er klar.</li>', `<li${NY}>Vervevarsel på Vekst: en melding til en kunde som har vervet noen, når belønningen er klar. Den sendes bare til kunder som har sagt ja til SMS om belønninger.</li>`],
    ['<p>Kunden kan melde seg av rebooking og vervevarsler når som helst', `<p${NY}>Kunden kan melde seg av rebooking, «Før du drar» og vervevarsler når som helst`],
  ],
  'databehandleravtale.html': [
    ['<p class="oppdatert">Versjon 1.1 &middot; Sist oppdatert: 09.12.2026</p>', '<p class="oppdatert">Versjon 1.2 &middot; Gjelder fra 11. januar 2027</p>'],
    ['<li>Bookinghistorikk — per booking: tidspunkt, valgt tjeneste, pris, status (bekreftet / avlyst / fullført / ikke møtt) og opprettelsestidspunkt.</li>',
      `<li${NY}>Bookinghistorikk — per booking: tidspunkt, valgt tjeneste og tillegg, pris og eventuell rabatt, valgt betalingsmåte, status (bekreftet / avlyst / fullført / ikke møtt), hvem som avlyste eller flyttet timen, og opprettelsestidspunkt.</li>
      <li${NY}>Notat (valgfritt) — tekst på høyst 200 tegn som kunden selv kan skrive ved booking, hvis barbereren har slått på feltet.</li>`],
    ['<li>Samtykke til markedsførings-SMS — med tidspunkt.</li>', `<li${NY}>Samtykke til markedsførings-SMS — hva kunden har sagt ja til, teksten kunden så, og tidspunktet.</li>`],
    ['<li>Avmelding fra markedsførings-SMS — med tidspunkt (varig avmelding).</li>', `<li>Avmelding fra markedsførings-SMS — med tidspunkt (varig avmelding).</li>
      <li${NY}>SMS-logg — per SMS: type, mobilnummer, tidspunkt, antall deler, kostnad og leveringsstatus. Meldingsteksten lagres ikke i loggen.</li>`],
    ['samt rabatt- og oppgjørsstatus på den vervede bookingen.</li>', `samt rabatt- og oppgjørsstatus på den vervede bookingen.</li>
      <li${NY}>Anmeldelser — stjerner, valgfri tekst, tidspunkt og barbererens svar. Anmeldelsen vises på bookingsiden med fornavn, forbokstav i etternavnet, tjeneste og måned.</li>`],
    ['<li>Google-kalender (valgfritt) — hvis barbereren selv har koblet til: kundens navn og bookingtidspunkt sendes', `<li${NY}>Google-kalender (valgfritt) — hvis barbereren selv har koblet til: kundens navn, tjeneste og bookingtidspunkt sendes`],
    ['<li>Sende markedsførings-SMS (rebooking) — kun for Vekst-abonnement og kun med samtykke, med obligatorisk avmeldingslenke.</li>',
      `<li${NY}>Sende markedsførings-SMS — kun for Vekst-abonnement og kun med samtykke, med obligatorisk avmeldingslenke:
        <ul class="dpa-list">
          <li><strong>Rebooking:</strong> opptil to meldinger etter kundens siste besøk, når det er tid for ny klipp. Barbereren slår den på og velger intervallet. For kunder med flere besøk beregnes tidspunktet ut fra kundens egen bookinghistorikk.</li>
          <li><strong>«Før du drar»:</strong> en melding som sendes før barbereren reiser bort, til kunder som trenger klipp mens barbereren er borte. Barbereren velger selv hvem som får den.</li>
          <li><strong>Vervevarsel:</strong> en melding til en kunde som har vervet noen, når belønningen er klar. Den sendes bare til kunder som har sagt ja til SMS om belønninger.</li>
        </ul></li>
      <li${NY}>Samle inn anmeldelser fra kunder etter en time, og vise dem på bookingsiden.</li>`],
    ['<td>Ja, hvis aktivert — kundens navn og tid</td>', `<td${NY}>Ja, hvis aktivert — kundens navn, tjeneste og tid</td>`],
    ['<p class="dpa-ved-note">Ikke underdatabehandlere for kundedata (listet for åpenhet): Telegram (mottar kun drifts- og feilvarsler uten kundedata), Stripe (behandler barberens egne abonnements- og betalingsopplysninger, ikke kundenes) og Resend (sender e-post kun til barbereren, ikke til sluttkunder).</p>',
      `<p class="dpa-ved-note ny">Ikke underdatabehandlere for kundedata (listet for åpenhet): Telegram (mottar kun drifts- og feilvarsler uten kundedata), Stripe (behandler barberens egne abonnements- og betalingsopplysninger, ikke kundenes), Resend (sender e-post kun til barbereren, ikke til sluttkunder) og varseltjenestene til Google, Apple, Mozilla og Microsoft (leverer varsler til barbererens telefon eller nettleser hvis varsler er slått på; innholdet er kryptert, så tjenestene ikke kan lese det).</p>`],
  ],
  'personvern.html': [
    ['<p class="oppdatert">Sist oppdatert: 09.12.2026</p>', '<p class="oppdatert">Gjelder fra 11. januar 2027</p>'],
    ['<li><strong>Bookinghistorikk</strong> — timene du har booket hos salongen (tidspunkt, tjeneste, status).</li>', `<li${NY}><strong>Bookinghistorikk</strong> — timene du har booket hos salongen (tidspunkt, tjeneste, pris, betalingsmåte og status).</li>
    <li${NY}><strong>Notat</strong> — det du selv skriver til barberen når du booker, hvis salongen har slått på feltet.</li>`],
    ['<li><strong>SMS-samtykke</strong> — om du har krysset av for å motta markedsførings-SMS om ny time.</li>', `<li${NY}><strong>SMS-samtykke</strong> — hvilke SMS du har sagt ja til fra salongen, teksten du så da du sa ja, og når du gjorde det.</li>
    <li${NY}><strong>SMS-logg</strong> — hvilke typer SMS du har fått, når de ble sendt, og om de kom fram. Teksten i meldingen lagres ikke i loggen.</li>`],
    ['hvem som vervet deg (slik at belønningen kan gis).</li>', `hvem som vervet deg (slik at belønningen kan gis).</li>
    <li${NY}><strong>Anmeldelser</strong> — stjernene og teksten, hvis du legger igjen en anmeldelse. Den vises på bookingsiden med fornavnet ditt, første bokstav i etternavnet, tjenesten og måneden.</li>`],
    ['<li><strong>Markedsførings-SMS om ny klipp</strong> — sendes <strong>kun hvis du har samtykket</strong> ved booking. <em>Grunnlag: samtykke, som du når som helst kan trekke tilbake.</em></li>',
      `<li${NY}><strong>Markedsførings-SMS</strong> — sendes <strong>kun hvis du har samtykket</strong> ved booking. <em>Grunnlag: samtykke, som du når som helst kan trekke tilbake.</em> Du kan få tre typer:
      <ul>
        <li><strong>Tid for ny klipp:</strong> opptil to meldinger når det er en stund siden sist. Har du vært hos salongen flere ganger, regnes tidspunktet ut fra hvor ofte du pleier å klippe deg.</li>
        <li><strong>Barbereren skal bort:</strong> en melding som sendes før barbereren reiser bort, hvis du trenger klipp mens barbereren er borte.</li>
        <li><strong>Du har vervet noen:</strong> en melding når belønningen din er klar, hvis du har sagt ja til det.</li>
      </ul></li>
    <li${NY}><strong>SMS-logg</strong> — så salongen vet hva som er sendt, og du ikke får for mange meldinger. <em>Grunnlag: salongens berettigede interesse.</em></li>
    <li${NY}><strong>Anmeldelser</strong> — vises på bookingsiden så andre kan se hva kundene synes. <em>Grunnlag: salongens berettigede interesse.</em></li>`],
    ['<li><strong>Google-kalender (valgfritt)</strong> — hvis salongen har koblet på sin Google-kalender, kan timen din legges der så salongen har oversikt.', `<li${NY}><strong>Google-kalender (valgfritt)</strong> — hvis salongen har koblet på sin Google-kalender, kan timen din legges der så salongen har oversikt: navn, tjeneste og tidspunkt.`],
  ],
};
function ny(fil) { let t = les(fil); for (const [a, b] of ENDR[fil]) { const n = t.split(a).length - 1; if (n !== 1) { console.error(`${fil}: fant «${a.slice(0, 90)}» ${n} ganger, ventet 1`); process.exit(1); } t = t.replace(a, () => b); } return t; }

if (BYTT) {
  const ut = {}; for (const fil of Object.keys(ENDR)) ut[fil] = ny(fil).replaceAll(NY, '').replaceAll(' ny"', '"').replace(LINJE, '').replace(LINJE_CSS, '');
  for (const [fil, t] of Object.entries(ut)) { if (/nye-vilkar/.test(t)) { console.error(fil + ': linja øverst ble ikke fjernet'); process.exit(1); } fs.writeFileSync(path.join(NO, fil), t); }
  fs.rmSync(path.join(NO, 'nye-vilkar.html'), { force: true }); console.log('byttet: ' + Object.keys(ut).join(', ') + ' · nye-vilkar.html er slettet'); process.exit(0);
}

// ── nye-vilkar.html: malen er dagens vilkårsside (samme nav, footer og skript) ──
const hoved = t => t.match(/<main[^>]*>\n([\s\S]*?)\n<\/main>/)[1];
const uten = t => t.replace(LINJE, '').replace(/ id="(personvern|cookies)"/g, '');   // id-ene brukes av kapitlene her
const vilkar = uten(hoved(ny('vilkar.html'))), person = uten(hoved(ny('personvern.html')));
const avtale = hoved(ny('databehandleravtale.html')), del = re => avtale.match(re)[0];
const dpa = (del(/<h2 class="dpa-h2">Vedlegg II [\s\S]*?(?=\s*<h2 class="dpa-h2">Vedlegg III )/) + '\n    ' + del(/<h2 class="dpa-h2">Vedlegg IV [\s\S]*$/).trimEnd())
  .replace(/<h2 class="dpa-h2">([\s\S]*?)<\/h2>/, '<h3>$1</h3>').replace(/<h4 class="dpa-vilkar">/g, '<h4>').replace(/class="dpa-(p|ved-note) ny"/g, 'class="ny"').replace(/ class="(dpa-p|dpa-list|dpa-ved-note)"/g, '');
const ned = t => t.replace(/<(\/?)h2/g, '<$1h3');   // overskriftene ett nivå ned under kapittelet
const CSS = `.legal .kap{font-size:clamp(26px,4vw,34px);font-weight:800;letter-spacing:-.03em;line-height:1.1;margin:0 0 10px;padding-top:44px;border-top:1px solid #1f1f1f;scroll-margin-top:72px}
.legal section{margin-top:56px}
.legal h3{font-size:20px;font-weight:700;letter-spacing:-.02em;margin:36px 0 12px}
.legal h4{font-size:16.5px;font-weight:700;margin:26px 0 8px}
.legal li ul{margin:8px 0 0}
.legal .ny{position:relative}
.legal .ny::before{content:"";position:absolute;left:-14px;top:5px;bottom:5px;width:3px;border-radius:2px;background:#4d8bff}
.legal li.ny::before{left:-34px}
.endret{border:1px solid #1f1f1f;background:#0e0e0e;border-radius:16px;padding:26px 28px 14px;margin:0 0 20px}
.endret h2{margin:0 0 4px!important}
.endret h3{font-size:16px!important;margin:20px 0 6px!important}
.endret li{margin-bottom:7px}
.legal .dpa-table-wrap{overflow-x:auto;margin:14px 0 18px}
.legal .dpa-table{width:100%;min-width:600px;border-collapse:collapse;font-size:14px}
.legal .dpa-table :is(th,td){border:1px solid #262626;padding:10px 12px;text-align:left;vertical-align:top;color:#c0c0c0;line-height:1.55}
.legal .dpa-table th{background:#0e0e0e;color:#fff;font-weight:600;font-size:13px}
.legal td.ny::before{left:0;top:0;bottom:0;border-radius:0}
.strek{display:inline-block;width:3px;height:16px;border-radius:2px;background:#4d8bff;vertical-align:-3px;margin-right:8px}
@media(max-width:760px){.endret{padding:22px 20px 10px}.legal h3{font-size:18.5px}}
`;
const KROPP = `  <p>Dagens versjoner gjelder til og med 10.&nbsp;januar 2027: <a href="vilkar.html">vilkår</a>, <a href="databehandleravtale.html">databehandleravtale</a> og <a href="personvern.html">personvern for kunder</a>.</p>

  <div class="endret">
    <h2>Dette er endret</h2>
    <h3><a href="#vilkar">Vilkår</a></h3>
    <ul>
      <li>Rebooking på Vekst kan sende opptil to SMS, ikke én. Kunder som har vært hos deg flere ganger, får dem etter sin egen rytme.</li>
      <li>«Før du drar» står i lista over SMS vi sender for deg.</li>
      <li>Vervevarsel sendes bare til kunder som har sagt ja til SMS om belønninger.</li>
      <li>De 100 SMS-ene i Vekst er ikke lenger knyttet til bestemte typer SMS.</li>
    </ul>
    <h3><a href="#databehandleravtale">Databehandleravtale</a></h3>
    <ul>
      <li>Rebooking, «Før du drar» og vervevarsel er beskrevet hver for seg.</li>
      <li>SMS-loggen, anmeldelser og notatet kunden kan skrive ved booking, er med i lista over opplysninger.</li>
      <li>Vi lagrer hva kunden har sagt ja til, teksten kunden så, og når.</li>
      <li>Det står at tjenesten også sendes til Google-kalenderen, hvis du har koblet den til.</li>
      <li>Varseltjenestene fra Google, Apple, Mozilla og Microsoft er nevnt i vedlegg IV.</li>
    </ul>
    <h3><a href="#personvern">Personvern for kunder</a></h3>
    <ul>
      <li>De samme endringene, forklart for kundene dine.</li>
    </ul>
  </div>
  <p>Prisen er den samme. Er du uenig i endringene, kan du avslutte når som helst. Send oss en e-post, så hjelper vi deg: <a href="mailto:info@trybarberhq.com">info@trybarberhq.com</a>.</p>
  <p><span class="strek"></span>Blå strek viser hva som er nytt i tekstene under.</p>

  <section>
  <h2 class="kap" id="vilkar">Vilkår</h2>
${ned(vilkar)}
  </section>

  <section>
  <h2 class="kap" id="databehandleravtale">Databehandleravtale</h2>
  <p class="oppdatert">Versjon 1.2 &middot; Gjelder fra 11. januar 2027</p>
  <p>Bare vedlegg II og vedlegg IV er endret. Resten av <a href="databehandleravtale.html">databehandleravtalen</a>, også EU-kommisjonens standardvilkår, er uendret.</p>
  ${dpa}
  </section>

  <section>
  <h2 class="kap" id="personvern">Personvern for kunder</h2>
${ned(person)}
  </section>`;
const T = 'Nye vilkår fra 11. januar 2027 – BarberHQ', B = 'Nye vilkår, databehandleravtale og personvern for BarberHQ. Gjelder fra 11. januar 2027.';
let s = les('vilkar.html').replace(LINJE, '').replace(LINJE_CSS, '');
const bytt = (re, b) => { if (!re.test(s)) { console.error('fant ikke ' + re); process.exit(1); } s = s.replace(re, () => b); };
bytt(/<main class="legal">\n[\s\S]*?\n<\/main>/, `<main class="legal">\n${KROPP}\n</main>`); bytt(/<header class="ph-hero">[\s\S]*?<\/header>/, '<header class="ph-hero">\n  <h1>Nye vilkår fra <span class="hl-blue" style="white-space:nowrap">11. januar 2027</span></h1>\n</header>');
s = s.replaceAll('Vilkår og personvern – BarberHQ', T).replaceAll('Vilkår, priser og personvern for BarberHQ.', B).replaceAll('https://trybarberhq.com/no/vilkar.html', 'https://trybarberhq.com/no/nye-vilkar.html');
bytt(/<link rel="canonical"/, '<meta name="robots" content="noindex">\n  <link rel="canonical"'); bytt(/<\/style>\n<\/head>/, CSS + '</style>\n</head>');
fs.writeFileSync(path.join(NO, 'nye-vilkar.html'), s); console.log(`nye-vilkar.html: ${(s.length / 1024).toFixed(0)} KB · ${(s.match(/class="ny"/g) || []).length} endringer markert`);

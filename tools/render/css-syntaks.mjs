// tools/render/css-syntaks.mjs — syntakssjekk av ALL CSS i frontend: CSS-filene under site/ og <style>-blokkene i site/no/*.html.
//
//   node tools/render/css-syntaks.mjs            # arbeidstreet
//   node tools/render/css-syntaks.mjs <ref>      # en commit/gren (filene leses med git show), f.eks. f8ec896
//
// Hvorfor: nettleseren MELDER IKKE FRA om en løs «}» — den hopper bare stille over neste regel. Det skjedde i f8ec896: en rest
// etter et maskinelt bytte i dinside-v2.css fikk ingressen i Din side («Det kundene leser om deg.») til å miste farge, størrelse og
// luft, mens alt annet så normalt ut. Denne vakten tokeniserer CSS-en selv (kommentarer og strenger hoppes over) og feiler ved:
//   • «}» uten åpen «{» (løs klamme)            • «{» som aldri lukkes (til slutten av fila / blokka)
//   • kommentar som ikke avsluttes («/*» uten «*/»)   • streng som ikke avsluttes før linjeskift
// Exit 1 ved feil, med fil og linje. Ingen nettleser, ingen nettverk.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const REPO = path.resolve(import.meta.dirname, '../..');
const REF = process.argv[2] || null;
const git = c => execSync(c, { cwd: REPO, maxBuffer: 64e6 }).toString('utf8');
const filer = git(`git ls-files ${REF ? '' : '--cached --others --exclude-standard'} -- site`).split('\n').filter(Boolean);
const liste = REF ? git(`git ls-tree -r --name-only ${REF} -- site`).split('\n').filter(Boolean) : filer;
const les = f => REF ? git(`git show ${REF}:${f}`) : fs.readFileSync(path.join(REPO, f), 'utf8');
const css = liste.filter(f => f.endsWith('.css'));
const html = liste.filter(f => /^site\/no\/[^/]+\.html$/.test(f));

// Tokenizer: går tegn for tegn, hopper over /* … */ og "…"/'…' (med escape), teller { } og husker linjen til åpne klammer.
function sjekk(tekst, startLinje) {
  const feil = []; const apne = []; let linje = startLinje;
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst[i];
    if (c === '\n') { linje++; continue; }
    if (c === '\\') { i++; continue; }
    if (c === '/' && tekst[i + 1] === '*') {
      const slutt = tekst.indexOf('*/', i + 2);
      if (slutt < 0) { feil.push(`linje ${linje}: kommentar «/*» avsluttes aldri`); break; }
      linje += (tekst.slice(i, slutt).match(/\n/g) || []).length; i = slutt + 1; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1; for (; j < tekst.length; j++) { if (tekst[j] === '\\') { j++; continue; } if (tekst[j] === c) break; if (tekst[j] === '\n') { j = -1; break; } }
      if (j < 0 || j >= tekst.length) { feil.push(`linje ${linje}: streng ${c}…${c} avsluttes ikke på linja`); continue; }
      i = j; continue;
    }
    if (c === '{') apne.push(linje);
    else if (c === '}') { if (!apne.length) feil.push(`linje ${linje}: løs «}» uten åpen «{» (nettleseren hopper over neste regel)`); else apne.pop(); }
  }
  for (const l of apne) feil.push(`linje ${l}: «{» lukkes aldri`);
  return feil;
}
const resultat = [];
for (const f of css) resultat.push([f, sjekk(les(f), 1)]);
for (const f of html) {
  const s = les(f); const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi; let m, n = 0;
  while ((m = re.exec(s))) { n++; const startLinje = s.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length; resultat.push([`${f} <style> #${n}`, sjekk(m[1], startLinje)]); }
}
let antallFeil = 0;
for (const [navn, feil] of resultat) { if (feil.length) { antallFeil += feil.length; console.log('FEIL ' + navn); feil.slice(0, 10).forEach(x => console.log('     ' + x)); } }
console.log(`\n${resultat.length} CSS-kilder sjekket${REF ? ` (${REF})` : ''} — ${antallFeil ? antallFeil + ' FEIL' : 'alt ok'}`);
process.exit(antallFeil ? 1 : 0);

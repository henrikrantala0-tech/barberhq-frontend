// tools/render/fixtures/dagskille.mjs — arbeidstid forbi midnatt (15.12.2026): BACKENDENS egen dagskille.js (DAGSKILLE, arbeidsdagFor,
// erNattVakt, arbeidstidFeil), hentet fra backendens main via git show — samme mønster som fixtures/story.mjs. Mockene regner
// arbeidsdag/natt på bookingene, neste_dag i /bookings/dag og avvisningene av arbeidstider med backendens kode, ikke en kopi.
//
//   const D = await dagskilleLib();   // { DAGSKILLE, arbeidsdagFor, erNattVakt, arbeidstidFeil, ref }
//   DAGSKILLE_REF=<ref> overstyrer (f.eks. en backend-gren); standard origin/main, så main, så HEAD.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';

const ROT = path.resolve(import.meta.dirname, '../../../../barberhq-backend');
const REL = 'barberhq-backend/src/lib/dagskille.js';
let _lib = null;
export async function dagskilleLib() {
  if (_lib) return _lib;
  for (const ref of [process.env.DAGSKILLE_REF, 'origin/main', 'main', 'HEAD'].filter(Boolean)) {
    let kode; try { kode = execSync(`git show ${ref}:${REL}`, { cwd: ROT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (_) { continue; }
    const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bhq-dagskille-')), 'dagskille.mjs');
    fs.writeFileSync(fil, kode);
    _lib = { ...(await import(pathToFileURL(fil).href)), ref };
    return _lib;
  }
  throw new Error(`fant ikke ${REL} i backend (${ROT}) — har backend arbeidstid forbi midnatt?`);
}

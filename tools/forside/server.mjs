// tools/forside/server.mjs — serverer site/ lokalt slik prod gjør det (/ → /no/), for å se på forsiden eller prøve
// tools/forside/prod-sjekk.mjs uten å gå mot prod.
//   node tools/forside/server.mjs [port]         standard 4820 → http://localhost:4820/no/
//   node tools/forside/prod-sjekk.mjs http://localhost:4820 --lokal
import { startServer } from '../render/fixtures/forside-felles.mjs';
const port = +process.argv[2] || 4820;
const { base } = await startServer(port);
console.log('Serverer site/ på ' + base + '/no/  (Ctrl+C stopper)');

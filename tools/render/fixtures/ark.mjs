// tools/render/fixtures/ark.mjs — samler skjermbilder i ÉTT ark (PNG) med overskrift og bildetekster, til godkjenning (16.12.2026).
//
//   await lagArk(browser, { tittel: 'Lag story — Info', bilder: [{ fil, tekst }], ut: '.render-ut/x/ARK-info.png', bredde: 1800 })
//
// Bildene legges inn som data-URI-er (ingen filtilgang fra siden). Rutenett: like brede kolonner, bildene i sin egen høyde.
import fs from 'node:fs';

export async function lagArk(browser, { tittel, bilder, ut, kolonner = 4, bredde = 1800, merknad = '' }) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const celler = bilder.filter(b => fs.existsSync(b.fil)).map(b =>
    `<figure><img src="data:image/png;base64,${fs.readFileSync(b.fil).toString('base64')}"><figcaption>${esc(b.tekst)}</figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:32px;background:#f2f2f4;font-family:system-ui,sans-serif;color:#111;width:${bredde - 64}px}
h1{font-size:28px;margin:0 0 6px}p{margin:0 0 24px;color:#555;font-size:15px}
.g{display:grid;grid-template-columns:repeat(${kolonner},1fr);gap:24px;align-items:start}
figure{margin:0;background:#fff;border-radius:10px;padding:10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
img{width:100%;display:block;border-radius:6px;border:1px solid #ddd}figcaption{font-size:14px;margin-top:8px;line-height:1.35}
</style><h1>${esc(tittel)}</h1><p>${esc(merknad || 'TESTDATA — mocket API, ingen prod-data.')}</p><div class="g">${celler}</div>`;
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); await p.setContent(html, { waitUntil: 'load' });
  await p.screenshot({ path: ut, fullPage: true }); await ctx.close();
  return ut;
}

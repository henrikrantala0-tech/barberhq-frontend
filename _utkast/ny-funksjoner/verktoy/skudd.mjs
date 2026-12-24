// Ett skjermbilde av en side:  node skudd.mjs <side> <ut.png> <bredde> <høyde> [--full] [--dpr 1]
import { startServer, apne } from './felles.mjs';
const a = process.argv.slice(2), s = await startServer(), d = a.indexOf('--dpr');
const { b, page, logg } = await apne({ w: +a[2], h: +a[3], dpr: d < 0 ? 1 : +a[d + 1] });
await page.goto(s.base + '/' + a[0].replace(/^\//, '')); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
await page.screenshot({ path: a[1], fullPage: a.includes('--full') }); console.log(JSON.stringify(logg)); await b.close(); s.stopp();

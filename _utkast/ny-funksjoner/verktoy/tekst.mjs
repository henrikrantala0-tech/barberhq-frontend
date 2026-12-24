// Skriver ut den synlige teksten i en HTML-fil:  node tekst.mjs <fil> [regex]
import fs from 'node:fs';
const t = fs.readFileSync(process.argv[2], 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(br|\/p|\/h\d|\/li|\/div|\/a|\/summary|\/td|\/tr)[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
console.log(t);

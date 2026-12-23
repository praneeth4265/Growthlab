// Turns finished pictures (./originals/*.jpg from Canva, ./out/*.png from the studio) into web files in public/art.
import { createRequire } from 'node:module'; import { existsSync, mkdirSync, readdirSync } from 'node:fs';
const sharp = createRequire(new URL('../package.json', import.meta.url))('sharp');
const to = new URL('../public/art/', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1').replaceAll('%20', ' ');
mkdirSync(to, { recursive: true });
const from = [...readdirSync('originals').map(f => ['originals', f]), ...(existsSync('out') ? readdirSync('out').filter(f => /\.png$/.test(f) && !/^p-|^sheet/.test(f)).map(f => ['out', f]) : [])];
for (const [dir, f] of from) {
  const name = f.replace(/\.\w+$/, ''), widths = name === 'hero-wall' ? [900, 1920] : [480, 1000];
  for (const w of widths) await sharp(`${dir}/${f}`).resize({ width: w, withoutEnlargement: true }).webp({ quality: w > 900 ? 80 : 78 }).toFile(`${to}${name}-${w}.webp`);
}
console.log(from.length, 'pictures');

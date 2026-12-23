// Contact sheet of ./out/<prefix>*.png, for checking a set at a glance.
import { createRequire } from 'node:module'; import { readdirSync } from 'node:fs';
const sharp = createRequire(new URL('../package.json', import.meta.url))('sharp');
const pre = process.argv[2] ?? 'p-', files = readdirSync('out').filter(f => f.startsWith(pre) && f !== 'sheet.png'), n = 5, w = 360;
await sharp({ create: { width: n * w, height: Math.ceil(files.length / n) * w, channels: 3, background: '#222' } })
  .composite(await Promise.all(files.map(async (f, i) => ({ input: await sharp(`out/${f}`).resize(w, w).toBuffer(), left: (i % n) * w, top: Math.floor(i / n) * w })))).png().toFile('out/sheet.png');
console.log(files.join(' '));

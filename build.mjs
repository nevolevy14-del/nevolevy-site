// Build step for Cloudflare Pages.
// Copies the site into dist/ and makes resized copies of every photo in img/
// (img/_w/<name>-<width>.jpg), plus content/dims.json with every photo's real size.
// Photos added later through /admin are picked up automatically on the next build.
import { readdir, mkdir, cp, writeFile, stat, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');

const OUT = 'dist';
const WIDTHS = [480, 800, 1200, 1600, 2000, 2600, 3200, 3840];
const SKIP = new Set(['dist', 'node_modules', '.git', '.github', 'build.mjs', 'package.json', 'package-lock.json', '.node-version']);

await mkdir(OUT, { recursive: true });
for (const f of await readdir('.')) {
  if (SKIP.has(f) || f.startsWith('.')) continue;
  await cp(f, path.join(OUT, f), { recursive: true });
}

const IMG = 'img', W = path.join(OUT, 'img', '_w');
await mkdir(W, { recursive: true });
const files = (await readdir(IMG)).filter(f => /\.(jpe?g|png|webp)$/i.test(f));

let dims = {};
try { dims = JSON.parse(await readFile('content/dims.json', 'utf8')); } catch {}

let made = 0;
const queue = [...files];
async function worker() {
  while (queue.length) {
    const f = queue.shift();
    const src = path.join(IMG, f);
    try {
      const meta = await sharp(src).rotate().metadata();
      const o = meta.orientation || 1;
      const [w, h] = o >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
      dims['/img/' + f] = [w, h];
      const base = f.replace(/\.[^.]+$/, '');
      for (const tw of WIDTHS) {
        if (tw >= w) break;
        await sharp(src).rotate().resize({ width: tw }).jpeg({ quality: 86, mozjpeg: true, progressive: true })
          .toFile(path.join(W, `${base}-${tw}.jpg`));
        made++;
      }
    } catch (e) { console.warn('skip', f, e.message); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await writeFile(path.join(OUT, 'content', 'dims.json'), JSON.stringify(dims));
console.log(`photos: ${files.length}, resized copies: ${made}`);

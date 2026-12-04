/**
 * Применение конкретных файлов-кандидатов: bun scripts/apply-candidates.ts <id>=<candidate-file>
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readdirSync } from 'fs';
import path from 'path';

const DISH_DIR = '/home/z/my-project/public/dishes';
const THUMB_DIR = path.join(DISH_DIR, 'thumbs');
const SEARCH_DIR = '/tmp/imgsearch';

async function processOne(src: string, id: string): Promise<void> {
  mkdirSync(THUMB_DIR, { recursive: true });
  const medBuf = await sharp(src)
    .rotate()
    .resize(900, 675, { fit: 'cover', position: 'attention' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 74, progressive: true, mozjpeg: true })
    .toBuffer();
  const thumbBuf = await sharp(src)
    .rotate()
    .resize(200, 200, { fit: 'cover', position: 'attention' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 70, progressive: true, mozjpeg: true })
    .toBuffer();
  writeFileSync(path.join(DISH_DIR, `${id}.jpg`), medBuf);
  writeFileSync(path.join(THUMB_DIR, `${id}.jpg`), thumbBuf);
  console.log(`${id}: med ${Math.round(medBuf.length / 1024)}KB, thumb ${Math.round(thumbBuf.length / 1024)}KB`);
}

async function main() {
  const pairs = process.argv.slice(2);
  for (const p of pairs) {
    const [id, cand] = p.split('=');
    const files = readdirSync(SEARCH_DIR).filter((f) => f === `cand-${cand}` || f.startsWith(`cand-${cand}.`));
    if (files.length === 0) { console.log(`${id}: candidate not found`); continue; }
    await processOne(path.join(SEARCH_DIR, files[0]), id);
  }
}
main();

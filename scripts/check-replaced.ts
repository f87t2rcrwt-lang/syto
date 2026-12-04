/**
 * Контактный лист выбранных фото — визуальная проверка качества.
 * Запуск: bun scripts/check-replaced.ts [id1 id2 ...]  (без аргументов — все)
 */
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'fs';
import path from 'path';

const DIR = '/home/z/my-project/public/dishes';
const OUT = '/tmp/dish-sheet';
mkdirSync(OUT, { recursive: true });

const ids = process.argv.slice(2).length > 0
  ? process.argv.slice(2)
  : readdirSync(DIR).filter((f) => f.endsWith('.jpg')).map((f) => f.replace('.jpg', '')).sort();

const THUMB = 220;
const COLS = 6;

async function main() {
  const thumbs: { buf: Buffer; name: string }[] = [];
  for (const id of ids) {
    const p = path.join(DIR, `${id}.jpg`);
    const buf = await sharp(p).resize(THUMB, THUMB, { fit: 'cover' }).toBuffer();
    thumbs.push({ buf, name: id });
  }
  const rows = Math.ceil(thumbs.length / COLS);
  const LABEL_H = 22;
  const W = COLS * THUMB;
  const H = rows * (THUMB + LABEL_H);
  const all: sharp.OverlayOptions[] = [];
  for (let i = 0; i < thumbs.length; i++) {
    const col = i % COLS, row = Math.floor(i / COLS);
    const left = col * THUMB, top = row * (THUMB + LABEL_H);
    all.push({ input: thumbs[i].buf, top, left });
    all.push({
      input: Buffer.from(`<svg width="${THUMB}" height="${LABEL_H}"><text x="4" y="15" font-size="12" font-family="sans-serif" fill="#000">${thumbs[i].name}</text></svg>`),
      top: top + THUMB, left,
    });
  }
  // Нарезаем на листы по 6 строк, чтобы файлы оставались обозримыми
  const ROWS_PER_SHEET = 6;
  for (let part = 0; part * ROWS_PER_SHEET < rows; part++) {
    const from = part * ROWS_PER_SHEET * (THUMB + LABEL_H);
    const height = Math.min(H - from, ROWS_PER_SHEET * (THUMB + LABEL_H));
    await sharp({ create: { width: W, height, channels: 3, background: '#fff' } })
      .composite(all.filter((c) => {
        const t = (c as { top?: number }).top ?? 0;
        return t >= from && t < from + height;
      }).map((c) => ({ ...c, top: (c as { top?: number }).top! - from })))
      .jpeg({ quality: 84 }).toFile(`${OUT}/replaced-${part + 1}.jpg`);
  }
  console.log('DONE', thumbs.length);
}
main();

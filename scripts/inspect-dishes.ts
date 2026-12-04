/**
 * Контактный лист всех фото блюд: сетка с подписями для визуальной проверки качества.
 * Запуск: bun scripts/inspect-dishes.ts
 */
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'fs';
import path from 'path';

const DIR = '/home/z/my-project/public/dishes';
const OUT = '/tmp/dish-sheet';
mkdirSync(OUT, { recursive: true });

const files = readdirSync(DIR).filter((f) => f.endsWith('.jpg')).sort();
const THUMB = 200;
const COLS = 6;

async function main() {
  const thumbs: { buf: Buffer; name: string }[] = [];
  for (const f of files) {
    const p = path.join(DIR, f);
    const meta = await sharp(p).metadata();
    console.log(`${f}\t${meta.width}x${meta.height}`);
    const buf = await sharp(p).resize(THUMB, THUMB, { fit: 'cover' }).toBuffer();
    thumbs.push({ buf, name: f.replace('.jpg', '') });
  }

  const rows = Math.ceil(thumbs.length / COLS);
  const LABEL_H = 22;
  const W = COLS * THUMB;
  const H = rows * (THUMB + LABEL_H);
  const all: sharp.OverlayOptions[] = [];

  for (let i = 0; i < thumbs.length; i++) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const left = col * THUMB;
    const top = row * (THUMB + LABEL_H);
    all.push({ input: thumbs[i].buf, top, left });
    const label = Buffer.from(
      `<svg width="${THUMB}" height="${LABEL_H}"><text x="4" y="15" font-size="11" font-family="sans-serif" fill="#000">${thumbs[i].name}</text></svg>`,
    );
    all.push({ input: label, top: top + THUMB, left });
  }

  // Разбиваем на 2 листа, чтобы каждый был manageable
  const half = Math.ceil(rows / 2);
  for (let part = 0; part < 2; part++) {
    const rowFrom = part * half;
    const rowTo = Math.min(rows, (part + 1) * half);
    if (rowTo <= rowFrom) continue;
    const partH = (rowTo - rowFrom) * (THUMB + LABEL_H);
    const shifted = all
      .filter((c) => {
        const top = (c as { top?: number }).top ?? 0;
        return top >= rowFrom * (THUMB + LABEL_H) && top < rowTo * (THUMB + LABEL_H);
      })
      .map((c) => ({ ...c, top: (c as { top?: number }).top! - rowFrom * (THUMB + LABEL_H) }));
    await sharp({
      create: { width: W, height: partH, channels: 3, background: '#ffffff' },
    })
      .composite(shifted)
      .jpeg({ quality: 82 })
      .toFile(`${OUT}/sheet-${part + 1}.jpg`);
  }
  console.log('DONE', thumbs.length, 'photos');
}

main();

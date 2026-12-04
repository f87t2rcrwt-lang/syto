/**
 * Перекадрировка cod-potato: берём зону с рыбой (45–95% высоты), без водяного знака.
 */
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';

const DISH_DIR = '/home/z/my-project/public/dishes';
const SRC = '/tmp/imgsearch/dl-cod-potato.jpg';

async function main() {
  const meta = await sharp(SRC).metadata();
  const W = meta.width ?? 0, H = meta.height ?? 0;
  const top = Math.round(H * 0.45);
  const height = Math.round(H * 0.5); // 45–95%: рыба + лимон + немного картофеля
  mkdirSync(path.join(DISH_DIR, 'thumbs'), { recursive: true });
  const med = await sharp(SRC)
    .rotate()
    .extract({ left: 0, top, width: W, height })
    .resize(900, 675, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 74, progressive: true, mozjpeg: true })
    .toBuffer();
  const thumb = await sharp(SRC)
    .rotate()
    .extract({ left: 0, top, width: W, height })
    .resize(200, 200, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 70, progressive: true, mozjpeg: true })
    .toBuffer();
  writeFileSync(path.join(DISH_DIR, 'cod-potato.jpg'), med);
  writeFileSync(path.join(DISH_DIR, 'thumbs/cod-potato.jpg'), thumb);
  console.log('cod-potato recropped (fish zone)');
}
main();

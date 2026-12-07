// Step 2: compress raw PNGs to web-ready JPEGs with sharp
import sharp from "/home/z/my-project/node_modules/sharp/lib/index.js";
import { statSync, mkdirSync } from "node:fs";

const RAW = "/home/z/my-project/.photo-work";
const OUT_MED = "/home/z/my-project/public/dishes/cats";
const OUT_THUMB = "/home/z/my-project/public/dishes/cats/thumbs";

const NAMES = [
  "porridge", "pancakes", "omelet", "toast", "soup", "borscht", "creamsoup",
  "salad", "chicken", "beef", "fish", "cutlets", "pasta", "plov", "stew",
  "potatoes", "groats", "veg", "casserole", "dessert", "fruit", "dairy",
  "snack", "drink",
];

mkdirSync(OUT_MED, { recursive: true });
mkdirSync(OUT_THUMB, { recursive: true });

let medTotal = 0;
let thumbTotal = 0;
const fails: string[] = [];

for (const name of NAMES) {
  const input = `${RAW}/${name}.png`;

  // 640x640 medium, target <= 70 KB (71680 bytes)
  let med = 0;
  for (let q = 78; q >= 55; q -= 4) {
    await sharp(input)
      .resize(640, 640, { fit: "cover" })
      .modulate({ saturation: 1.08 })
      .jpeg({ quality: q, progressive: true, mozjpeg: true })
      .toFile(`${OUT_MED}/${name}.jpg`);
    med = statSync(`${OUT_MED}/${name}.jpg`).size;
    if (med <= 71680) break;
  }

  // 200x200 thumb, target <= 14 KB (14336 bytes)
  let thumb = 0;
  for (let q = 74; q >= 50; q -= 4) {
    await sharp(input)
      .resize(200, 200, { fit: "cover" })
      .modulate({ saturation: 1.08 })
      .jpeg({ quality: q, mozjpeg: true })
      .toFile(`${OUT_THUMB}/${name}.jpg`);
    thumb = statSync(`${OUT_THUMB}/${name}.jpg`).size;
    if (thumb <= 14336) break;
  }

  medTotal += med;
  thumbTotal += thumb;
  if (med > 71680 || thumb > 14336) fails.push(name);
  console.log(
    `${name.padEnd(10)} med ${(med / 1024).toFixed(1)} KB ${med <= 71680 ? "✓" : "✗ >70KB"}  thumb ${(thumb / 1024).toFixed(1)} KB ${thumb <= 14336 ? "✓" : "✗ >14KB"}`
  );
}

console.log(`\nfiles: ${NAMES.length} med + ${NAMES.length} thumbs`);
console.log(`med total:   ${medTotal} bytes (${(medTotal / 1024).toFixed(0)} KB)`);
console.log(`thumb total: ${thumbTotal} bytes (${(thumbTotal / 1024).toFixed(0)} KB)`);
console.log(`grand total: ${medTotal + thumbTotal} bytes`);
if (fails.length) console.log(`over target: ${fails.join(", ")}`);

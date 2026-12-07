// Generate 24 dish category photos via z-ai CLI (sequential, resumable).
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const OUT_DIR = "/home/z/my-project/.photo-work";
mkdirSync(OUT_DIR, { recursive: true });

const STYLE =
  ", overhead 45-degree angle food photography, warm natural daylight, soft shadows, rustic light ceramic plate on a light wooden table, shallow depth of field, vibrant saturated colors, high detail, professional restaurant photography, no text, no hands, no people";

const CATS: Array<[string, string]> = [
  ["porridge", "bowl of creamy oatmeal porridge with banana slices, honey drizzle and berries"],
  ["pancakes", "stack of golden cottage cheese pancakes (syrniki) with sour cream and berry jam"],
  ["omelet", "fluffy omelet with tomatoes, spinach and melted cheese in a cast iron pan"],
  ["toast", "breakfast toast with poached egg, avocado slices and cherry tomatoes on rustic bread"],
  ["soup", "bowl of golden chicken noodle soup with carrots, parsley and a spoon on the side"],
  ["borscht", "bowl of rich red borscht with sour cream swirl and fresh dill, dark bread beside"],
  ["creamsoup", "creamy orange pumpkin soup puree with toasted pumpkin seeds and cream swirl"],
  ["salad", "fresh vegetable salad with cucumber, tomato, mixed greens and olive oil in a white bowl"],
  ["chicken", "grilled chicken breast slices with steamed rice and green beans on a plate"],
  ["beef", "braised beef stew chunks with potatoes, carrots and gravy in a clay pot"],
  ["fish", "baked salmon fillet with roasted broccoli and lemon slice on a plate"],
  ["cutlets", "two golden chicken cutlets with mashed potatoes and green pea garnish on a plate"],
  ["pasta", "spaghetti pasta with tomato basil sauce and grated parmesan on a plate"],
  ["plov", "uzbek rice pilaf with tender meat, carrots and garlic in a ceramic dish"],
  ["stew", "vegetable and meat ragout stew with zucchini, peppers and tomatoes in a cast iron pot"],
  ["potatoes", "golden roasted potato wedges with rosemary and sea salt on a baking tray"],
  ["groats", "buckwheat groats garnish with caramelized onions and mushrooms in a bowl"],
  ["veg", "roasted vegetable platter with broccoli, bell peppers, zucchini and carrots"],
  ["casserole", "golden cottage cheese casserole with raisins and sour cream on a plate"],
  ["dessert", "baked apple with cinnamon, honey and vanilla ice cream in a small dish"],
  ["fruit", "fresh fruit salad with strawberries, blueberries, banana and mint in a glass bowl"],
  ["dairy", "greek yogurt bowl with granola, honey and fresh berries on a light table"],
  ["snack", "vegetable sticks with hummus dip in a small bowl, colorful and fresh"],
  ["drink", "berry smoothie in a glass with fresh mint and strawberries beside"],
];

const only = process.argv[2]; // optional: single category name

for (const [name, subject] of CATS) {
  if (only && name !== only) continue;
  const out = join(OUT_DIR, `${name}.png`);
  if (existsSync(out) && !only) {
    console.log(`skip ${name} (exists)`);
    continue;
  }
  const prompt = subject + STYLE;
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    console.log(`gen ${name} (attempt ${attempt})...`);
    const t0 = Date.now();
    const res = Bun.spawnSync(["z-ai", "image", "-p", prompt, "-o", out, "-s", "1024x1024"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const code = res.exitCode;
    const stderr = res.stderr?.toString() ?? "";
    if (code === 0 && existsSync(out)) {
      console.log(`  ok ${name} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      ok = true;
    } else {
      console.log(`  fail ${name} code=${code} ${stderr.slice(0, 200)}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (!ok) console.log(`FAILED ${name}`);
}
console.log("done");

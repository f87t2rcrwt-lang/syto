// Step 1: generate 24 raw category images via z-ai CLI
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const STYLE =
  ", overhead 45-degree angle food photography, warm natural daylight, soft shadows, rustic light ceramic plate on a light wooden table, shallow depth of field, vibrant saturated colors, high detail, professional restaurant photography, no text, no hands, no people";

const cats: Record<string, string> = {
  porridge: "bowl of creamy oatmeal porridge with banana slices, honey drizzle and berries",
  pancakes: "stack of golden syrniki cottage cheese pancakes with sour cream and berry jam",
  omelet: "fluffy omelet with tomatoes, spinach and melted cheese in a cast iron pan",
  toast: "breakfast toast with poached egg, avocado slices and cherry tomatoes on rustic bread",
  soup: "bowl of golden chicken noodle soup with carrots, parsley and a spoon on the side",
  borscht: "bowl of rich red borscht with sour cream swirl and fresh dill, dark bread beside",
  creamsoup: "creamy orange pumpkin soup puree with toasted pumpkin seeds and cream swirl",
  salad: "fresh vegetable salad with cucumber, tomato, mixed greens and olive oil in a white bowl",
  chicken: "grilled chicken breast slices with steamed rice and green beans on a plate",
  beef: "braised beef stew chunks with potatoes, carrots and gravy in a clay pot",
  fish: "baked salmon fillet with roasted broccoli and lemon slice on a plate",
  cutlets: "two golden chicken cutlets with mashed potatoes and green pea garnish on a plate",
  pasta: "spaghetti pasta with tomato basil sauce and grated parmesan on a plate",
  plov: "uzbek plov rice pilaf with tender lamb, carrots and garlic in a ceramic dish",
  stew: "vegetable and meat ragout stew with zucchini, peppers and tomatoes in a cast iron pot",
  potatoes: "golden roasted potato wedges with rosemary and sea salt on a baking tray",
  groats: "buckwheat groats garnish with caramelized onions and mushrooms in a bowl",
  veg: "roasted vegetable platter with broccoli, bell peppers, zucchini and carrots",
  casserole: "golden cottage cheese casserole with raisins and sour cream on a plate",
  dessert: "baked apple with cinnamon, honey and vanilla ice cream in a small dish",
  fruit: "fresh fruit salad with strawberries, blueberries, banana and mint in a glass bowl",
  dairy: "greek yogurt bowl with granola, honey and fresh berries on a light table",
  snack: "vegetable sticks with hummus dip in a small bowl, colorful and fresh",
  drink: "berry smoothie in a glass with fresh mint and strawberries beside",
};

const failed: string[] = [];

for (const [name, subject] of Object.entries(cats)) {
  const out = `/home/z/my-project/.photo-work/${name}.png`;
  if (existsSync(out)) {
    console.log(`skip ${name} (exists)`);
    continue;
  }
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    console.log(`gen ${name} (attempt ${attempt})...`);
    const res = spawnSync(
      "z-ai",
      ["image", "-p", `${subject}${STYLE}`, "-o", out, "-s", "1024x1024"],
      { encoding: "utf8", timeout: 300000 }
    );
    if (res.status === 0 && existsSync(out)) {
      ok = true;
      console.log(`ok ${name}`);
    } else {
      console.log(`fail ${name}: ${(res.stderr || res.stdout || "").slice(0, 300)}`);
    }
  }
  if (!ok) failed.push(name);
}

console.log("\nFAILED:", failed.length ? failed.join(", ") : "none");

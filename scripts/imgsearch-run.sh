#!/bin/bash
# Параллельный поиск замен плохих фото блюд (СЫТО)
mkdir -p /tmp/imgsearch
cd /tmp/imgsearch

declare -A Q=(
  [oat-pancake]="savory thin oat pancake with cottage cheese and tomato slices folded on a white plate, appetizing food photo"
  [borscht]="borscht bright red beet soup with beef and sour cream in a bowl, russian cuisine, appetizing"
  [oat-banana]="oatmeal porridge with banana slices and honey in a bowl, warm breakfast, top view"
  [braised-cabbage]="stewed cabbage with turkey served on a plate, home style food photo"
  [buck-milk]="buckwheat porridge with milk in a bowl, russian breakfast, appetizing"
  [buck-chicken]="buckwheat groats with chicken and vegetables on a plate, lunch"
  [mush-buck]="buckwheat with mushrooms in creamy sauce in a pan, food photo"
  [pollock-marinade]="pollock fish fillet under carrot and onion vegetable marinade on a plate"
  [shchi]="russian fresh cabbage soup shchi in a bowl with sour cream and herbs"
  [rice-milk]="creamy rice porridge with milk in a bowl, breakfast, appetizing"
  [rassolnik]="rassolnik russian pickle soup with barley in a bowl with herbs"
  [yogurt-berries]="yogurt with fresh berries and nuts in a glass jar, healthy snack"
  [veg-sticks]="fresh vegetable sticks carrot cucumber bell pepper with white yogurt dip on a plate"
  [pasta-turkey]="pasta in creamy sauce with turkey pieces on a white plate"
  [plov-chicken]="chicken plov pilaf rice on a plate, uzbek cuisine, appetizing"
  [semolina]="semolina porridge with berries and jam in a bowl, breakfast"
  [corn-pumpkin]="bright orange pumpkin corn porridge in a bowl, smooth puree"
  [bliny]="stack of thin russian blini crepe pancakes with jam on a plate"
  [syrniki]="syrniki russian cottage cheese pancakes with sour cream and berries on a plate"
  [befstroganov]="beef stroganoff with mashed potatoes and pickles on a plate"
  [cod-potato]="baked cod fish fillet with potato wedges on a plate, home style"
  [baked-apple]="baked apple stuffed with cottage cheese honey and nuts on a plate"
  [pea-soup]="yellow split pea soup with chicken and croutons in a bowl"
)

run() {
  local id="$1"; local q="$2"
  z-ai image-search -q "$q" --count 4 --gl us --no-rank > "/tmp/imgsearch/${id}.json" 2>&1
  echo "DONE ${id}"
}

N=0
for id in "${!Q[@]}"; do
  run "$id" "${Q[$id]}" &
  N=$((N+1))
  if [ $((N % 6)) -eq 0 ]; then wait; fi
done
wait
echo "ALL SEARCHES DONE"

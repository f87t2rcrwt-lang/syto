#!/bin/bash
# Повтор неудачных поисков: по 2 параллельно с паузами (защита от 429)
mkdir -p /tmp/imgsearch
declare -A Q=(
  [baked-apple]="baked apple stuffed with cottage cheese honey and nuts on a plate"
  [befstroganov]="beef stroganoff with mashed potatoes and pickles on a plate"
  [bliny]="stack of thin russian blini crepe pancakes with jam on a plate"
  [borscht]="borscht bright red beet soup with beef and sour cream in a bowl, russian cuisine"
  [braised-cabbage]="stewed cabbage with turkey served on a plate, home style food"
  [mush-buck]="buckwheat with mushrooms in creamy sauce in a pan, food photo"
  [oat-banana]="oatmeal porridge with banana slices and honey in a bowl, warm breakfast"
  [oat-pancake]="savory thin oat pancake with cottage cheese and tomato folded on a white plate"
  [plov-chicken]="chicken plov pilaf rice on a plate, appetizing"
  [pollock-marinade]="pollock fish fillet under carrot and onion vegetable marinade on a plate"
  [rassolnik]="rassolnik russian pickle soup with barley in a bowl with herbs"
  [rice-milk]="creamy rice porridge with milk in a bowl, breakfast"
  [semolina]="semolina porridge with berries and jam in a bowl, breakfast"
  [shchi]="russian fresh cabbage soup shchi in a bowl with sour cream and herbs"
  [veg-sticks]="fresh vegetable sticks carrot cucumber bell pepper with white yogurt dip on a plate"
)

BATCH=0
for id in "${!Q[@]}"; do
  z-ai image-search -q "${Q[$id]}" --count 4 --gl us --no-rank > "/tmp/imgsearch/${id}.json" 2>&1 &
  BATCH=$((BATCH+1))
  if [ $((BATCH % 2)) -eq 0 ]; then wait; sleep 8; fi
done
wait
echo "RETRY DONE"

#!/bin/bash
# Повтор для фото, которые не подошли (неверный матч или watermark)
declare -A Q=(
  [borscht]="bowl of traditional ukrainian borscht beet soup with sour cream and dill, deep red color"
  [braised-cabbage]="stewed white cabbage with pieces of turkey meat in a bowl, close-up home dish"
  [buck-milk]="buckwheat porridge kasha in a bowl with milk, simple breakfast"
  [shchi]="bowl of russian cabbage soup shchi with beef and sour cream on rustic table"
  [semolina]="creamy semolina porridge in a white bowl with raspberry jam"
  [syrniki]="cottage cheese pancakes syrniki with sour cream and jam on a white plate"
  [pollock-marinade]="baked white fish fillet topped with sauteed carrots and onions on a plate"
  [mush-buck]="buckwheat groats with sauteed mushrooms and onions in a pan"
  [rice-milk]="milk rice pudding porridge in a bowl with butter, breakfast"
)

BATCH=0
for id in "${!Q[@]}"; do
  z-ai image-search -q "${Q[$id]}" --count 5 --gl us --no-rank > "/tmp/imgsearch/${id}.json" 2>&1 &
  BATCH=$((BATCH+1))
  if [ $((BATCH % 2)) -eq 0 ]; then wait; sleep 12; fi
done
wait
echo "ROUND2 DONE"

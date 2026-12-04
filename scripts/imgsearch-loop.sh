#!/bin/bash
# Ждём восстановления квоты и повторяем 9 поисков; затем автоматически применяем.
sleep 300

cd /tmp/imgsearch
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

IDS=(borscht braised-cabbage buck-milk shchi semolina syrniki pollock-marinade mush-buck rice-milk)

for ATTEMPT in 1 2 3 4 5 6; do
  PENDING=()
  for id in "${IDS[@]}"; do
    if ! grep -q '"success": true' "/tmp/imgsearch/${id}.json" 2>/dev/null; then
      PENDING+=("$id")
    fi
  done
  if [ ${#PENDING[@]} -eq 0 ]; then break; fi
  echo "Attempt $ATTEMPT: pending ${PENDING[*]}"
  N=0
  for id in "${PENDING[@]}"; do
    z-ai image-search -q "${Q[$id]}" --count 5 --gl us --no-rank > "/tmp/imgsearch/${id}.json" 2>&1 &
    N=$((N+1))
    if [ $((N % 2)) -eq 0 ]; then wait; sleep 15; fi
  done
  wait
  sleep 120
done

cd /home/z/my-project
bun scripts/apply-dish-photos.ts borscht braised-cabbage buck-milk shchi semolina syrniki pollock-marinade mush-buck rice-milk
echo "LOOP DONE"

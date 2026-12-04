#!/bin/bash
# Финальный раунд: 3 последних фото
sleep 20
cd /tmp/imgsearch
declare -A Q=(
  [semolina]="photo of creamy semolina porridge in a white bowl with a spoon, plain breakfast, no text"
  [buck-milk]="bowl of buckwheat kasha groats with poured milk and a spoon, russian breakfast"
  [braised-cabbage]="plate of braised stewed white cabbage with turkey meat, cabbage stew close-up"
)
IDS=(semolina buck-milk braised-cabbage)

for ATTEMPT in 1 2 3 4 5 6 7 8; do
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
    z-ai image-search -q "${Q[$id]}" --count 6 --gl us --no-rank > "/tmp/imgsearch/${id}.json" 2>&1 &
    N=$((N+1))
    if [ $((N % 2)) -eq 0 ]; then wait; sleep 15; fi
  done
  wait
  sleep 100
done

cd /home/z/my-project
bun scripts/apply-dish-photos.ts semolina buck-milk braised-cabbage
echo "FINAL LOOP DONE"

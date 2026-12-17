import {
  kcalDeltaVisible, mealKcalDeltaForMember, mealKcalForMember, mealKcalTargetForMember,
} from '../lib/nutrition';
import type { PlannedMeal } from '../lib/types';

/**
 * P0.1: бейдж отклонения калорийности порции от цели.
 *
 * solvePortions честно возвращает deltaKcal, но раньше он терялся по пути в UI:
 * недостижимая цель выглядела как обычная порция. Теперь заметное отклонение
 * (≥ 50 ккал и ≥ 10% цели) показывается рядом с калорийностью порции:
 *  - amber «−N» — недобор (реалистичный размер порции не дотягивает до цели);
 *  - rose «+N» — перебор.
 * Тултип объясняет цель и факт. Для недель, сгенерированных до P0.1, поля
 * отсутствуют — бейдж не рисуется (обратная совместимость отображения).
 */
export default function KcalDelta({ meal, memberId }: { meal: PlannedMeal; memberId: string }) {
  if (!kcalDeltaVisible(meal, memberId)) return null;
  const delta = mealKcalDeltaForMember(meal, memberId)!;
  const target = mealKcalTargetForMember(meal, memberId);
  const kcal = mealKcalForMember(meal, memberId);
  const sign = delta > 0 ? '+' : '−';
  const why = delta < 0
    ? 'реалистичный размер порции не позволяет достичь цели'
    : 'порция крупнее расчётной цели слота';
  return (
    <span
      className={'kcal-delta ' + (delta < 0 ? 'under' : 'over')}
      title={`Цель ${target ?? '—'} ккал · в порции ${kcal} ккал — ${why}`}
    >
      {sign}{Math.abs(delta)} ккал
    </span>
  );
}

/**
 * Инструкция «Как пользоваться СЫТО» — 4 простых шага.
 * Показывается:
 *  1) слайдом в приветствии (Welcome, compact=false -> шаги крупно);
 *  2) по кнопке в кабинете (Sheet, чтобы всегда была под рукой).
 *
 * Шаги простые — понятны и ребёнку: семья → неделя → корзина → готовка.
 */

const STEPS = [
  {
    emoji: '👨‍👩‍👦',
    title: 'Добавьте семью',
    text: 'Кто ест, сколько лет, аллергии и «что не ест». Всё считается под каждого.',
  },
  {
    emoji: '🗓',
    title: 'Неделя соберётся сама',
    text: 'СЫТО предложит меню на 7 дней. ⇄ меняет блюдо, 🎲 пересобирает неделю.',
  },
  {
    emoji: '🧺',
    title: 'Корзина за один тап',
    text: '«Собрать корзину на неделю» посчитает граммовки. Холодильник вычтет то, что уже есть.',
  },
  {
    emoji: '🍳',
    title: 'Готовьте по шагам',
    text: '«Режим готовки»: крупный шрифт, таймер, кнопка «Далее». «Приготовили» спишет продукты.',
  },
];

const TIPS = [
  { emoji: '🔗', text: 'Код семьи связывает телефоны — меню и корзина на всех устройствах одинаковые.' },
  { emoji: '🔔', text: 'Напоминания: «пора готовить ужин» и «доставка приедет в 19:00».' },
  { emoji: '🍽', text: 'Аппетит ±20% — подстройте порции каждому в профиле.' },
  { emoji: '📚', text: 'Архив недель — «что готовили» и процент выполнения плана.' },
  { emoji: '⭐', text: 'Кэшбэк и баллы: 1 балл = 1 ₽, баллами до 30% заказа.' },
];

/** Компактная сетка шагов (для слайда приветствия). */
export function HowToSteps({ compact = false }: { compact?: boolean }) {
  return (
    <div className={'howto-grid' + (compact ? ' howto-compact' : '')}>
      {STEPS.map((s, i) => (
        <div key={s.title} className="howto-step">
          <span className="howto-step-emoji" aria-hidden>{s.emoji}</span>
          <div className="howto-step-body">
            <b><i className="howto-num">{i + 1}</i> {s.title}</b>
            <span>{s.text}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Полная инструкция: шаги + подсказки (для Sheet в кабинете). */
export function HowToFull() {
  return (
    <div className="howto-full">
      <HowToSteps />
      <div className="howto-tips">
        <b>Ещё полезно</b>
        {TIPS.map((t) => (
          <div key={t.emoji} className="howto-tip">
            <span aria-hidden>{t.emoji}</span>
            <p>{t.text}</p>
          </div>
        ))}
      </div>
      <p className="hint">Прототип: данные демо, оплата не проводится. Всё, что вы делаете, хранится на устройстве и в облаке семьи.</p>
    </div>
  );
}

export { STEPS, TIPS };

import { useEffect, useState } from 'react';
import Shader from '../components/Shader';
import SyncCard from '../components/SyncCard';
import NotificationsCard from '../components/NotificationsCard';
import WeekHistoryCard from '../components/WeekHistoryCard';
import { HowToFull } from '../components/HowTo';
import Avatar from '../components/Avatar';
import { Sheet, Segmented, Field, Chip, useToast } from '../components/ui';
import { useStore } from '../state/store';
import { STORES, regionNameById } from '../data/products';
import { fmtRub } from '../lib/nutrition';
import type { PartnerApp } from '../lib/types';

const STORE_PLANS = [
  { id: 'start', name: 'Старт', price: 4900, commission: 9, features: ['До 300 SKU', '1 точка', 'Витрина в сравнении цен', 'Заказы в личном кабинете'] },
  { id: 'business', name: 'Бизнес', price: 14900, commission: 7, features: ['SKU без лимита', 'Автообновление цен из 1С', 'Аналитика спроса', 'Промо-полки в рецептах'] },
  { id: 'network', name: 'Сеть', price: 39900, commission: 5, features: ['API-интеграция', 'Мультирегион', 'Приоритет в выдаче', 'Персональный менеджер'] },
];
const BLOGGER_PLAN = { id: 'author', name: 'Автор', price: 990, features: ['Публикация рецептов со ссылками на магазины', 'До 12% с продаж по вашим ссылкам', 'Бейдж «Проверенный автор»', 'Статистика кликов и заказов'] };

export default function Cabinet({ go }: { go?: (tab: string) => void }) {
  const { state } = useStore();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [state.role]);
  const app = state.partners.find((p) => p.role === state.role && p.status === 'approved');
  if (state.role === 'store' && app) return <StoreCabinet app={app} />;
  if (state.role === 'blogger' && app) return <BloggerCabinet app={app} />;
  return <ClientCabinet go={go} />;
}

/* ---------------- клиент ---------------- */

function ClientCabinet({ go }: { go?: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState(1000);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [howtoOpen, setHowtoOpen] = useState(false);
  const approved = state.partners.find((p) => p.status === 'approved');
  const favorites = state.favWeeks;

  return (
    <div className="screen">
      <div className="page-head"><h1>Кабинет</h1><p>Семья, кошелёк и заказы — всё в одном месте</p></div>

      {/* Профиль семьи — как личный кабинет Food.ru: аватар, состав, баллы */}
      <div className="profile-card">
        <Avatar member={state.members[0]} size={52} />
        <div className="profile-info">
          <b>Наша семья</b>
          <span>{state.members.length} чел. · {regionNameById(state.regionId)}</span>
        </div>
        <span className="profile-points">⭐ {state.points.toLocaleString('ru-RU')}</span>
      </div>

      {/* 1. КОШЕЛЁК: баланс, баллы, пополнение, приглашение */}
      <section className="wallet">
        <Shader seed={5} />
        <div className="wallet-inner">
          <div className="wallet-row">
            <div>
              <span className="wallet-label">Баланс <i className="demo-mark">демо</i></span>
              <b className="wallet-value">{fmtRub(state.balance)}</b>
            </div>
            <div>
              <span className="wallet-label">Баллы <i className="demo-mark">демо</i></span>
              <b className="wallet-value">⭐ {state.points.toLocaleString('ru-RU')}</b>
            </div>
          </div>
          <div className="wallet-actions">
            <button className="btn btn-dark btn-sm" onClick={() => setTopupOpen(true)}>Пополнить</button>
            <button
              className="btn btn-light btn-sm"
              onClick={async () => {
                const code = `SYTO-${1000 + state.invited}`;
                const text = `СЫТО 🍲 — семейное меню, калории и корзина со сравнением цен. Присоединяйся по коду ${code}: +300 баллов нам обоим.`;
                try {
                  if (navigator.share) await navigator.share({ text });
                  else await navigator.clipboard.writeText(text);
                } catch { /* отмена шаринга */ }
                dispatch({ type: 'invite-create', code });
                toast('Приглашение отправлено · +300 ⭐, когда друг присоединится');
              }}
            >
              Пригласить · +300 ⭐
            </button>
          </div>
          <p className="wallet-hint">💰 Демо-баланс и баллы лояльности. 1 балл = 1 ₽, баллами до 30% заказа. Кэшбэк — после доставки. Реальных платежей нет.</p>
        </div>
      </section>

      {/* 2. СЕМЬЯ НА ВСЕХ УСТРОЙСТВАХ: код + синхронизация */}
      <section className="section">
        <div className="section-head"><h2>Семья на всех устройствах</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🔗 Для чего это</span>
          Один код связывает телефоны близких: меню, корзина и любимые недели — одинаковые везде.
        </p>
        <SyncCard />
      </section>

      {/* 3. НАПОМИНАНИЯ */}
      <section className="section">
        <div className="section-head"><h2>Напоминания</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🔔 Для чего это</span>
          «Пора готовить ужин» в выбранное время и «доставка приедет в 19:00» — за час до слота.
        </p>
        <NotificationsCard />
      </section>

      {/* 4. ИСТОРИЯ НЕДЕЛЬ */}
      <section className="section">
        <div className="section-head"><h2>История недель</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📚 Для чего это</span>
          Что готовили: план vs съедено в %. Сохраните неделю — и повторите её в любой момент.
        </p>
        <WeekHistoryCard />
      </section>

      {/* 5. СЕМЬЯ: профили */}
      <section className="section">
        <div className="section-head">
          <h2>Моя семья</h2>
          <button className="link" onClick={() => go?.('today')}>Профили →</button>
        </div>
        <p className="section-purpose">
          <span className="section-purpose-icon">👨‍👩‍👦 Для чего это</span>
          Кто в семье и нормы каждого. Нажмите «Профили», чтобы открыть личную карточку.
        </p>
        <div className="cabinet-family">
          {state.members.map((m) => (
            <div key={m.id} className="cabinet-family-chip">
              <Avatar member={m} size={36} />
              <div>
                <b>{m.name}</b>
                <span>{m.age} лет · {m.weight} кг</span>
              </div>
            </div>
          ))}
        </div>
        <div className="info-card">
          <div className="info-row"><span>Режим плана</span><b>{state.planMode === 'personal' ? 'каждому своё' : 'одно на всех'}</b></div>
          <div className="info-row"><span>Город</span><b>{regionNameById(state.regionId)}</b></div>
          <div className="info-row"><span>Любимых недель</span><b>{favorites.length}</b></div>
          <div className="info-row"><span>Архив недель</span><b>{state.weekHistory.length}</b></div>
          <div className="info-row"><span>Человек в семье</span><b>{state.members.length}</b></div>
          <button className="info-row info-row-link" onClick={() => go?.('market')}>
            <span>🧊 В холодильнике</span>
            <b>{state.fridge.length} поз. <i className="link-arrow">в Маркете →</i></b>
          </button>
        </div>
      </section>

      {/* 6. ЗАКАЗЫ: с этапами доставки */}
      <section className="section">
        <div className="section-head"><h2>Заказы</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🧾 Для чего это</span>
          История заказов с этапами доставки: от «принят» до «доставлен». Статусы — демо, можно продвинуть вручную.
        </p>
        {state.orders.length === 0 && <p className="hint">Заказов пока нет — соберите корзину из меню.</p>}
        <div className="order-list">
          {state.orders.map((o) => {
            const s = STORES.find((x) => x.id === o.storeId)!;
            const steps = o.deliverySteps ?? [];
            return (
              <div key={o.id} className="order-card">
                <div className="order-top">
                  <b>{s.emoji} {o.id}{o.demo && <i className="demo-mark">демо</i>}</b>
                  <span className={'order-status' + (o.status === 'Доставлен' ? ' ok' : '')}>{o.status}</span>
                </div>
                <span className="order-meta">
                  {new Date(o.date).toLocaleDateString('ru-RU')} · {s.name} · {o.items.length} позиций · {o.slot}
                </span>
                {steps.length > 0 && (
                  <div className="delivery-steps">
                    {steps.map((st) => (
                      <div key={st.id} className={'delivery-step' + (st.done ? ' done' : '')}>
                        <span className="delivery-step-icon">{st.done ? '✓' : st.emoji}</span>
                        <div className="delivery-step-info">
                          <b>{st.label}</b>
                          <span>{st.at ? new Date(st.at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'ожидается'}</span>
                        </div>
                        {!st.done && o.status !== 'Доставлен' && (
                          <button
                            className="delivery-step-action"
                            onClick={() => dispatch({ type: 'order-step', orderId: o.id, stepId: st.id })}
                          >Отметить</button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <div className="order-bottom">
                  <b>{fmtRub(o.paid)}</b>
                  <span className="green">кэшбэк +{fmtRub(o.cashback)} · +{o.pointsEarned} ⭐</span>
                </div>
              </div>
            );
          })}
        </div>
        <button className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={() => go?.('market')}>
          🧺 В корзину
        </button>
      </section>

      {/* 7. ЛЮБИМЫЕ НЕДЕЛИ */}
      {favorites.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Любимые недели</h2>
            <button className="link" onClick={() => go?.('week')}>К неделе →</button>
          </div>
          <p className="section-purpose">
            <span className="section-purpose-icon">♡ Для чего это</span>
            Сохранённые недели с заменами и режимом. Один тап — и меню той недели снова актуально.
          </p>
          {favorites.map((w) => (
            <div key={w.id} className="favweek-row">
              <div className="favweek-info">
                <b>♡ {w.name}</b>
                <span>{new Date(w.savedAt).toLocaleDateString('ru-RU')}</span>
              </div>
              <button
                className="btn btn-green btn-sm"
                onClick={() => {
                  dispatch({ type: 'favweek-apply', id: w.id });
                  toast(`Повторяем «${w.name}» ✓ Смотрите вкладку «Неделя»`);
                }}
              >Повторить</button>
            </div>
          ))}
        </section>
      )}

      {/* 8. ИСТОРИЯ БАЛАНСА */}
      <section className="section">
        <div className="section-head"><h2>История баланса</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📊 Для чего это</span>
          Все движения по балансу: пополнения, кэшбэк, оплаты. Свежие — сверху.
        </p>
        <ul className="tx-list">
          {state.txs.map((t) => (
            <li key={t.id}>
              <div>
                <b>{t.label}</b>
                <span>{new Date(t.date).toLocaleDateString('ru-RU')}</span>
              </div>
              <b className={t.amount >= 0 ? 'green' : ''}>{t.amount >= 0 ? '+' : ''}{fmtRub(t.amount)}</b>
            </li>
          ))}
        </ul>
      </section>

      {/* 9. ПРИГЛАШЕНИЯ */}
      {state.invites.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Приглашения</h2></div>
          <p className="section-purpose">
            <span className="section-purpose-icon">🎁 Для чего это</span>
            +300 баллов вам и другу, когда друг присоединится по коду.
          </p>
          <div className="invite-list">
            {state.invites.map((i) => (
              <div key={i.id} className="invite-row">
                <div>
                  <b>{i.code}</b>
                  <span>{new Date(i.date).toLocaleDateString('ru-RU')} · {i.status === 'joined' ? 'друг в СЫТО' : 'ждём друга'}</span>
                </div>
                {i.status === 'joined' ? (
                  <span className="order-status ok">+300 ⭐</span>
                ) : (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => { dispatch({ type: 'invite-join', id: i.id }); toast('+300 баллов · друг присоединился 🎉'); }}
                  >
                    Друг присоединился (демо)
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 10. КАК ПОЛЬЗОВАТЬСЯ: инструкция под рукой (основная версия — в приветствии) */}
      <section className="section">
        <div className="section-head"><h2>Как пользоваться</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📖 Для чего это</span>
          Инструкция из приветствия — всегда под рукой: 4 шага и подсказки по функциям.
        </p>
        <button className="entry-card" onClick={() => setHowtoOpen(true)}>
          <div>
            <b>📖 Открыть инструкцию</b>
            <p>4 простых шага: семья → неделя → корзина → готовка.</p>
          </div>
          <span>→</span>
        </button>
      </section>

      {/* 11. ПАРТНЁРАМ */}
      <section className="section">
        <div className="section-head"><h2>Партнёрам</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🤝 Для чего это</span>
          Отдельный кабинет для магазинов и блогеров: заказы, выплаты, аналитика.
        </p>
        {approved && (
          <button className="btn btn-ghost btn-block" style={{ marginBottom: 10 }} onClick={() => dispatch({ type: 'role-set', role: approved.role })}>
            {approved.role === 'store' ? '🧺' : '✍️'} Открыть кабинет партнёра · {approved.name}
          </button>
        )}
        <button className="entry-card" onClick={() => setPartnerOpen(true)}>
          <div>
            <b>Вы магазин или блогер?</b>
            <p>Отдельный кабинет, заказы и выплаты — подключение за 1–2 дня.</p>
          </div>
          <span>→</span>
        </button>
      </section>

      {/* 12. ВЕРСИЯ СБОРКИ — чтобы всегда видеть, какая версия открыта */}
      <p className="app-version">СЫТО · версия 4 · сборка от 07.12.2026</p>

      <Sheet open={topupOpen} onClose={() => setTopupOpen(false)} title="Пополнить баланс">
        <div className="chips">
          {[500, 1000, 3000, 5000].map((a) => (
            <Chip key={a} active={topupAmount === a} onClick={() => setTopupAmount(a)}>{fmtRub(a)}</Chip>
          ))}
        </div>
        <Field label="Своя сумма, ₽">
          <input type="number" inputMode="numeric" value={topupAmount} onChange={(e) => setTopupAmount(Math.max(0, +e.target.value))} />
        </Field>
        <button
          className="btn btn-green btn-block"
          disabled={topupAmount < 100}
          onClick={() => { dispatch({ type: 'topup', amount: topupAmount }); setTopupOpen(false); toast(`Баланс пополнен на ${fmtRub(topupAmount)} ✓`); }}
        >
          Пополнить через СБП · {fmtRub(topupAmount)}
        </button>
        <p className="hint">Демо-пополнение. В продакшн — платёжный шлюз ЮKassa / СБП с фискализацией.</p>
      </Sheet>

      <Sheet open={howtoOpen} onClose={() => setHowtoOpen(false)} title="Как пользоваться СЫТО" tall>
        <HowToFull />
      </Sheet>

      <PartnerSheet open={partnerOpen} onClose={() => setPartnerOpen(false)} />
    </div>
  );
}

/* ---------------- партнёрское подключение ---------------- */

function PartnerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useStore();
  const [role, setRole] = useState<'store' | 'blogger'>('store');
  return (
    <Sheet open={open} onClose={onClose} title="Кабинет партнёра" tall>
      <p className="hint">Клиентам СЫТО бесплатен. Партнёры платят за доступ к аудитории и продажи — и получают отдельный кабинет с аналитикой и выплатами.</p>
      <Segmented
        options={[{ value: 'store', label: 'Я магазин' }, { value: 'blogger', label: 'Я блогер' }]}
        value={role}
        onChange={setRole}
      />
      {state.partners.filter((p) => p.role === role).map((p) => (
        <PartnerStatus key={p.id} app={p} />
      ))}
      <PartnerForm key={role} role={role} />
    </Sheet>
  );
}

function PartnerStatus({ app }: { app: PartnerApp }) {
  const { dispatch } = useStore();
  const toast = useToast();
  return (
    <div className="partner-status">
      <div>
        <b>{app.name} · {app.form}</b>
        <span>Тариф «{app.plan}» · заявка от {new Date(app.date).toLocaleDateString('ru-RU')}</span>
      </div>
      {app.status === 'review' ? (
        <button className="btn btn-ghost btn-sm" onClick={() => { dispatch({ type: 'partner-approve', id: app.id }); toast('Партнёр подключён ✓ Кабинет активирован'); }}>
          Проверить статус
        </button>
      ) : (
        <span className="order-status ok">Подключён</span>
      )}
    </div>
  );
}

/* ---------------- кабинет магазина ---------------- */

function StoreCabinet({ app }: { app: PartnerApp }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const plan = STORE_PLANS.find((p) => p.name === app.plan) ?? STORE_PLANS[0];

  return (
    <div className="screen">
      <div className="role-head">
        <span className="role-emoji">🧺</span>
        <div>
          <h1>{app.name}</h1>
          <div className="role-badges">
            <i className="tag">{app.form}</i>
            <i className="tag">тариф «{app.plan}»</i>
            <i className="tag tag-warn">{app.nds}</i>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head"><h2>Продажи через СЫТО</h2><span className="hint">демо-данные</span></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📊 Для чего это</span>
          Заказы и выручка, пришедшие через СЫТО. Комиссия — по тарифу. График — число заказов по неделям месяца.
        </p>
        <div className="stats-grid">
          <div><b>128</b><span>заказов за месяц</span></div>
          <div><b>{fmtRub(412300)}</b><span>выручка</span></div>
          <div><b className="green">{fmtRub(32984)}</b><span>комиссия {plan.commission}%</span></div>
        </div>
        <div className="mini-bars" aria-hidden aria-label="Заказы по неделям месяца: 42, 55, 38, 61">
          {['Нд 1', 'Нд 2', 'Нд 3', 'Нд 4'].map((label, i) => {
            const v = [42, 55, 38, 61][i];
            return (
              <div key={i} className="mini-bar" style={{ height: `${v}%` }} title={`Неделя ${i + 1}: ${v} заказов`} aria-label={`${label}: ${v} заказов`}>
                <span>{v}</span>
              </div>
            );
          })}
        </div>
        <p className="hint" style={{ marginTop: 6 }}>Столбцы — заказы по 4 неделям текущего месяца. Цифра над столбцом — количество заказов.</p>
      </section>

      <section className="section">
        <div className="section-head"><h2>Выплаты</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">💸 Для чего это</span>
          Когда и сколько придёт на расчётный счёт. Отчёт агента формируется автоматически и доступен в этом кабинете.
        </p>
        <div className="info-card">
          <div className="info-row"><span>Следующая выплата</span><b>в понедельник</b></div>
          <div className="info-row"><span>К выплате</span><b className="green">{fmtRub(78400)}</b></div>
          <div className="info-row"><span>Схема</span><b>раз в неделю · р/с</b></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>Подписка</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📦 Для чего это</span>
          Тариф, цена, дата следующего списания. Список возможностей тарифа — ниже.
        </p>
        <div className="info-card">
          <div className="info-row"><span>Тариф «{plan.name}»</span><b>{fmtRub(plan.price)}/мес</b></div>
          <div className="info-row"><span>Следующее списание</span><b>30.12.2026</b></div>
          <div className="info-row"><span>Статус</span><span className="order-status ok">Активна</span></div>
          <ul className="plan-features">{plan.features.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>Документы</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🧾 Для чего это</span>
          Юридические данные вашей организации и статус агентского договора с платформой.
        </p>
        <div className="info-card">
          <div className="info-row"><span>ИНН</span><b>{app.inn}</b></div>
          <div className="info-row"><span>{app.form === 'ИП' ? 'ОГРНИП' : 'ОГРН'}</span><b>{app.ogrn}</b></div>
          <div className="info-row"><span>Налогообложение</span><b>{app.tax} · {app.nds}</b></div>
          <div className="info-row"><span>Агентский договор</span><span className="order-status ok">Подписан · ЭДО</span></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>Партнёру</h2></div>
        {[
          { id: 'pay', t: '💸 Комиссии и выплаты', body: `Комиссия по вашему тарифу — ${plan.commission}% с оплаченного заказа. Выручка за вычетом комиссии поступает на ваш расчётный счёт раз в неделю; отчёт агента формируется автоматически в этом кабинете.` },
          { id: 'nds', t: '🧾 НДС и чеки', body: 'Чек клиенту пробиваете вы через свой ОФД: продовольственные товары — НДС 10%, непродовольственные — 20%; на УСН — без НДС. Платформа фискализирует только своё агентское вознаграждение.' },
          { id: 'price', t: '🏷 Цены и ассортимент', body: 'Прайс загружается Excel / 1С / API и обновляется ежедневно — именно он участвует в сравнении цен на экране клиента. Скоропорт выделяется отдельной категорией: у фермеров он дешевле сетей.' },
        ].map((a) => (
          <div key={a.id} className="accordion">
            <button onClick={() => setOpen(open === a.id ? null : a.id)}>
              <b>{a.t}</b>
              <span>{open === a.id ? '−' : '+'}</span>
            </button>
            {open === a.id && <p>{a.body}</p>}
          </div>
        ))}
      </section>

      <section className="section">
        <button className="btn btn-ghost btn-block" onClick={() => { dispatch({ type: 'role-set', role: 'client' }); toast('Режим клиента'); }}>
          👛 Режим клиента
        </button>
      </section>
    </div>
  );
}

/* ---------------- кабинет блогера ---------------- */

function BloggerCabinet({ app }: { app: PartnerApp }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const link = `syto.ru/@${app.name.replace(/\s+/g, '').toLowerCase()}`;

  return (
    <div className="screen">
      <div className="role-head">
        <span className="role-emoji">✍️</span>
        <div>
          <h1>{app.name}</h1>
          <div className="role-badges">
            <i className="tag">{app.form}</i>
            <i className="tag">тариф «Автор»</i>
            <i className="tag">проверенный автор</i>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head"><h2>Ваш доход</h2><span className="hint">демо-данные</span></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">📊 Для чего это</span>
          Кликнут по ссылке, заказали через неё, заработано. График — клики по месяцам.
        </p>
        <div className="stats-grid">
          <div><b>4 210</b><span>кликов по ссылкам</span></div>
          <div><b>86</b><span>заказов</span></div>
          <div><b className="green">{fmtRub(9540)}</b><span>заработок · до 12%</span></div>
        </div>
        <div className="mini-bars" aria-hidden aria-label="Клики по месяцам: 280, 384, 480, 416, 576">
          {[280, 384, 480, 416, 576].map((v, i) => (
            <div key={i} className="mini-bar" style={{ height: `${(v / 600) * 100}%` }} title={`Месяц ${i + 1}: ${v} кликов`} aria-label={`Месяц ${i + 1}: ${v} кликов`}>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 6 }}>Столбцы — клики по 5 месяцам. Цифра над столбцом — количество кликов. Растёт — значит, рецепты работают.</p>
      </section>

      <section className="section">
        <div className="section-head"><h2>Ваша ссылка</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">🔗 Для чего это</span>
          Ставьте её под рецептами и в профилях соцсетей. Каждый заказ по ссылке приносит вам до 12%.
        </p>
        <button
          className="link-card"
          onClick={async () => {
            try { await navigator.clipboard.writeText('https://' + link); } catch { /* нет доступа к буферу */ }
            toast('Ссылка скопирована ✓');
          }}
        >
          <b>{link}</b>
          <span>копировать</span>
        </button>
        <p className="hint">Ставьте её под рецептами: каждый заказ по ссылке приносит вам до 12%.</p>
      </section>

      <section className="section">
        <div className="section-head"><h2>Подписка и выплаты</h2></div>
        <p className="section-purpose">
          <span className="section-purpose-icon">💸 Для чего это</span>
          Тариф, дата следующей выплаты заработка на карту.
        </p>
        <div className="info-card">
          <div className="info-row"><span>Тариф «Автор»</span><b>{fmtRub(BLOGGER_PLAN.price)}/мес</b></div>
          <div className="info-row"><span>Выплата заработка</span><b>5 числа · на карту</b></div>
          <div className="info-row"><span>Статус</span><span className="order-status ok">Активна</span></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>Автору</h2></div>
        {[
          { id: 'more', t: '🚀 Как зарабатывать больше', body: 'Публикуйте рецепты со ссылкой на готовую корзину: аудитория приходит за «что приготовить», а вы получаете процент с каждого заказа. Семейные меню и недельные подборки конвертируются лучше одиночных рецептов.' },
          { id: 'rules', t: '📋 Правила и документы', body: 'Самозанятые платят НПД со своего дохода, ИП — по своей системе налогообложения. Выплаты — раз в месяц, отчёт по кликам и заказам доступен в этом кабинете.' },
        ].map((a) => (
          <div key={a.id} className="accordion">
            <button onClick={() => setOpen(open === a.id ? null : a.id)}>
              <b>{a.t}</b>
              <span>{open === a.id ? '−' : '+'}</span>
            </button>
            {open === a.id && <p>{a.body}</p>}
          </div>
        ))}
      </section>

      <section className="section">
        <button className="btn btn-ghost btn-block" onClick={() => { dispatch({ type: 'role-set', role: 'client' }); toast('Режим клиента'); }}>
          👛 Режим клиента
        </button>
      </section>
    </div>
  );
}

/* ---------------- форма заявки ---------------- */

function PartnerForm({ role }: { role: 'store' | 'blogger' }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<'ИП' | 'ООО' | 'Самозанятый'>(role === 'store' ? 'ИП' : 'Самозанятый');
  const [name, setName] = useState('');
  const [inn, setInn] = useState('');
  const [ogrn, setOgrn] = useState('');
  const [tax, setTax] = useState<'УСН' | 'ОСНО'>('УСН');
  const [ndsRate, setNdsRate] = useState<'10%' | '20%'>('10%');
  const [plan, setPlan] = useState(role === 'store' ? 'business' : 'author');
  const [contact, setContact] = useState('');
  const [platform, setPlatform] = useState('Telegram');
  const [audience, setAudience] = useState('');

  const nds: PartnerApp['nds'] = form === 'Самозанятый' ? 'без НДС' : tax === 'УСН' ? 'без НДС' : ndsRate;
  const plans = role === 'store' ? STORE_PLANS : [BLOGGER_PLAN];
  const selectedPlan = plans.find((p) => p.id === plan) ?? plans[0];

  const submit = () => {
    if (!name.trim()) return toast('Укажите название');
    if (form !== 'Самозанятый') {
      const innLen = form === 'ИП' ? 12 : 10;
      if (!new RegExp(`^\\d{${innLen}}$`).test(inn)) return toast(`ИНН ${form} — ${innLen} цифр`);
      const ogrnLen = form === 'ИП' ? 15 : 13;
      if (!new RegExp(`^\\d{${ogrnLen}}$`).test(ogrn)) return toast(`${form === 'ИП' ? 'ОГРНИП' : 'ОГРН'} — ${ogrnLen} цифр`);
    }
    if (!contact.trim()) return toast('Укажите телефон или email');
    const app: PartnerApp = {
      id: 'p' + Date.now(),
      role,
      form,
      name: name.trim(),
      inn,
      ogrn,
      tax: form === 'Самозанятый' ? 'УСН' : tax,
      nds,
      plan: selectedPlan.name,
      contact: contact.trim(),
      status: 'review',
      date: new Date().toISOString(),
    };
    dispatch({ type: 'partner-submit', app });
    toast('Заявка отправлена на модерацию ✓');
    setName(''); setInn(''); setOgrn(''); setContact('');
  };

  return (
    <div className="form partner-form">
      <Field label="Форма регистрации">
        <Segmented
          options={role === 'store'
            ? [{ value: 'ИП', label: 'ИП' }, { value: 'ООО', label: 'ООО' }]
            : [{ value: 'Самозанятый', label: 'Самозанятый' }, { value: 'ИП', label: 'ИП' }, { value: 'ООО', label: 'ООО' }]}
          value={form}
          onChange={setForm}
        />
      </Field>
      <Field label={role === 'store' ? 'Название магазина' : 'Имя / никнейм'}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={role === 'store' ? 'Например, «Ферма у дома»' : '@foodblog'} />
      </Field>
      {form !== 'Самозанятый' && (
        <>
          <div className="grid-2">
            <Field label={`ИНН (${form === 'ИП' ? 12 : 10} цифр)`}>
              <input inputMode="numeric" value={inn} onChange={(e) => setInn(e.target.value.replace(/\D/g, ''))} placeholder={form === 'ИП' ? '12 цифр' : '10 цифр'} />
            </Field>
            <Field label={form === 'ИП' ? 'ОГРНИП (15 цифр)' : 'ОГРН (13 цифр)'}>
              <input inputMode="numeric" value={ogrn} onChange={(e) => setOgrn(e.target.value.replace(/\D/g, ''))} />
            </Field>
          </div>
          <Field label="Налогообложение" hint={tax === 'УСН' ? 'УСН — без НДС' : 'ОСНО — НДС 10% на продовольствие, 20% на остальное'}>
            <Segmented
              options={[{ value: 'УСН', label: 'УСН' }, { value: 'ОСНО', label: 'ОСНО' }]}
              value={tax}
              onChange={setTax}
            />
          </Field>
          {tax === 'ОСНО' && (
            <Field label="Ставка НДС для каталога">
              <Segmented
                options={[{ value: '10%', label: '10% · продукты' }, { value: '20%', label: '20% · прочее' }]}
                value={ndsRate}
                onChange={setNdsRate}
              />
            </Field>
          )}
        </>
      )}
      {role === 'blogger' && (
        <div className="grid-2">
          <Field label="Площадка">
            <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {['Telegram', 'VK', 'YouTube', 'Instagram*', 'Дзен'].map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Аудитория">
            <input inputMode="numeric" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="например, 25000" />
          </Field>
        </div>
      )}
      <Field label="Тариф">
        <div className="plan-list">
          {plans.map((p) => (
            <button key={p.id} className={'plan-card' + (plan === p.id ? ' plan-on' : '')} onClick={() => setPlan(p.id)}>
              <div className="plan-top">
                <b>{p.name}</b>
                <span>{fmtRub(p.price)}<i>/мес</i></span>
              </div>
              {'commission' in p && <span className="plan-commission">комиссия с заказа {(p as any).commission}%</span>}
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Телефон или email">
        <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="+7 900 000-00-00" />
      </Field>
      <button className="btn btn-dark btn-block" onClick={submit}>
        Отправить заявку · {selectedPlan.name} {fmtRub(selectedPlan.price)}/мес
      </button>
      <p className="hint">
        Проверка по ЕГРИП/ЕГРЮЛ и агентский договор через ЭДО — 1–2 дня.
        {role === 'store' ? ' Прайс загружается Excel/1С/API после подключения.' : ' Выплаты — раз в месяц на карту или счёт.'}
      </p>
    </div>
  );
}

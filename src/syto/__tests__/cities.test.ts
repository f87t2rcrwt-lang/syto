import { test, expect, describe } from 'bun:test';
import { CITY_CATALOG, REGIONS, searchCities, regionById, normalizeCity } from '../data/products';
import { RF_CITIES } from '../data/rfCities';

/** Полный каталог городов РФ: объём, уникальность, поиск. */
describe('города РФ — полный каталог', () => {
  test('каталог содержит более 1000 городов', () => {
    expect(CITY_CATALOG.length).toBeGreaterThan(1000);
  });

  test('исходный список городов РФ большой', () => {
    expect(RF_CITIES.length).toBeGreaterThan(1000);
  });

  test('в каталоге нет дублей и пустых строк', () => {
    expect(new Set(CITY_CATALOG).size).toBe(CITY_CATALOG.length);
    expect(CITY_CATALOG.every((c) => c.length >= 2)).toBe(true);
  });

  test('встроенные поддерживаемые регионы входят в каталог', () => {
    for (const r of REGIONS) expect(CITY_CATALOG).toContain(r.name);
  });

  test('крупные города всех федеральных округов на месте', () => {
    const must = [
      'Ногинск', 'Можайск', 'Сортавала', 'Нарьян-Мар', 'Кяхта', 'Певек', 'Якутск',
      'Салехард', 'Ханты-Мансийск', 'Сыктывкар', 'Петрозаводск', 'Майкоп', 'Элиста',
      'Магас', 'Грозный', 'Дербент', 'Иннополис', 'Тарко-Сале', 'Певек', 'Билибино',
    ];
    for (const c of must) expect(CITY_CATALOG).toContain(c);
  });

  test('однофамильцы не ломают каталог (Советск, Киров, Никольск)', () => {
    expect(CITY_CATALOG.filter((c) => c === 'Советск').length).toBe(1);
    expect(CITY_CATALOG.filter((c) => c === 'Киров').length).toBe(1);
    expect(CITY_CATALOG.filter((c) => c === 'Никольск').length).toBe(1);
  });

  test('пустой поиск: поддерживаемые регионы сверху', () => {
    const rows = searchCities('');
    expect(rows.length).toBe(40);
    expect(rows[0].id).toBe('moscow');
    expect(rows[0].supported).toBe(true);
    // первые пять — встроенные регионы
    const top = rows.slice(0, REGIONS.length).map((r) => r.id);
    for (const r of REGIONS) expect(top).toContain(r.id);
  });

  test('поиск находит города по подстроке (ё/е, регистр)', () => {
    const rows = searchCities('сортавала');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].name).toBe('Сортавала');
    expect(rows[0].supported).toBe(false);

    const rows2 = searchCities('нижний нов');
    expect(rows2.some((r) => r.name === 'Нижний Новгород')).toBe(true);
  });

  test('поддерживаемый город получает встроенный id, остальные — custom', () => {
    const kaz = searchCities('казань').find((r) => r.name === 'Казань')!;
    expect(kaz.supported).toBe(true);
    expect(kaz.id).toBe('kzn');

    const mozh = searchCities('можайск').find((r) => r.name === 'Можайск')!;
    expect(mozh.supported).toBe(false);
    expect(mozh.id.startsWith('custom:')).toBe(true);
  });

  test('regionById принимает любой город каталога как пользовательский регион', () => {
    const region = regionById('custom:Сортавала');
    expect(region).toBeDefined();
    expect(region!.name).toBe('Сортавала');
    expect(region!.storeIds.length).toBeGreaterThan(0);
  });

  test('нормализация запроса: ё -> е', () => {
    expect(normalizeCity('Озёры')).toBe('озеры');
    expect(CITY_CATALOG).toContain('Озёры');
  });
});

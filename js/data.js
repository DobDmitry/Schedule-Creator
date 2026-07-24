// Справочные данные и значения по умолчанию для формирования расписания.

// Дисциплины. id — стабильный ключ для хранения настроек, name — отображаемое имя.
const DISCIPLINES = [
  { id: 'springboard_1m',            name: 'Трамплин 1 м' },
  { id: 'springboard_1m_sync',       name: 'Трамплин 1 м — синхронные' },
  { id: 'springboard_3m',            name: 'Трамплин 3 м' },
  { id: 'springboard_3m_sync',       name: 'Трамплин 3 м — синхронные' },
  { id: 'springboard_3m_sync_mixed', name: 'Трамплин 3 м — синхронные смешанные' },
  { id: 'platform_choice',           name: 'Вышка — выбор (5; 7,5; 10 м)' },
  { id: 'platform_choice_sync',      name: 'Вышка — выбор (5; 7,5; 10 м) — синхронные' },
  { id: 'platform_10m',              name: 'Вышка 10 м' },
  { id: 'platform_10m_sync',         name: 'Вышка 10 м — синхронные' },
  { id: 'platform_10m_sync_mixed',   name: 'Вышка 10 м — синхронные смешанные' },
  { id: 'pair',                      name: 'Парные прыжки' },
  { id: 'open_water',                name: 'Прыжки в открытый водоём' },
];

// Возрастные категории.
const CATEGORIES = [
  { id: 'men',            name: 'Мужчины' },
  { id: 'women',          name: 'Женщины' },
  { id: 'juniors_16_18',  name: 'Юниоры 16–18 лет' },
  { id: 'juniorki_16_18', name: 'Юниорки 16–18 лет' },
  { id: 'juniors_14_15',  name: 'Юниоры 14–15 лет' },
  { id: 'juniorki_14_15', name: 'Юниорки 14–15 лет' },
  { id: 'boys_12_13',     name: 'Юноши 12–13 лет' },
  { id: 'girls_12_13',    name: 'Девушки 12–13 лет' },
  { id: 'boys_10_11',     name: 'Юноши 10–11 лет' },
  { id: 'girls_10_11',    name: 'Девушки 10–11 лет' },
  { id: 'boys_8_9',       name: 'Мальчики 8–9 лет' },
  { id: 'girls_8_9',      name: 'Девочки 8–9 лет' },
];

// Значения по умолчанию.
const DEFAULTS = {
  diveTimeSec: 30,       // среднее время одного прыжка, секунды
  warmupDefaultMin: 30,  // разминка по умолчанию, минуты
  warmupMinMin: 30,      // минимальная разминка, минуты
  warmupMaxMin: 30,      // максимальная разминка, минуты
  sessionStart: '09:00', // время начала сессии по умолчанию
};

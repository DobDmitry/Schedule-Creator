// Справочные данные и значения по умолчанию для формирования расписания.

// Дисциплины. id — стабильный ключ для хранения настроек, name — отображаемое имя,
// color — цвет для визуального разделения в расписании (bg — светлый фон, ink — акцент/граница).
const DISCIPLINES = [
  { id: 'springboard_1m',            name: 'Трамплин 1 м',                          color: { bg: '#e7f0fb', ink: '#1d5fb0' } },
  { id: 'springboard_1m_sync',       name: 'Трамплин 1 м — синхронные',            color: { bg: '#dcecf7', ink: '#1a6a8f' } },
  { id: 'springboard_3m',            name: 'Трамплин 3 м',                          color: { bg: '#dff1ee', ink: '#137a6b' } },
  { id: 'springboard_3m_sync',       name: 'Трамплин 3 м — синхронные',            color: { bg: '#dbf0e4', ink: '#1c7a4d' } },
  { id: 'springboard_3m_sync_mixed', name: 'Трамплин 3 м — синхронные смешанные',  color: { bg: '#eaf2d9', ink: '#5a7314' } },
  { id: 'platform_choice',           name: 'Вышка — выбор (5; 7,5; 10 м)',          color: { bg: '#fdf1d6', ink: '#9a7112' } },
  { id: 'platform_choice_sync',      name: 'Вышка — выбор (5; 7,5; 10 м) — синхр.', color: { bg: '#fce8d2', ink: '#b45c14' } },
  { id: 'platform_10m',              name: 'Вышка 10 м',                            color: { bg: '#fbe2de', ink: '#b0402f' } },
  { id: 'platform_10m_sync',         name: 'Вышка 10 м — синхронные',              color: { bg: '#f9dde6', ink: '#a63258' } },
  { id: 'platform_10m_sync_mixed',   name: 'Вышка 10 м — синхронные смешанные',    color: { bg: '#f1ddf0', ink: '#8a3086' } },
  { id: 'pair',                      name: 'Парные прыжки',                         color: { bg: '#e7e2f7', ink: '#5a45ad' } },
  { id: 'open_water',                name: 'Прыжки в открытый водоём',              color: { bg: '#dff0f6', ink: '#166b86' } },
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

// Пресеты названий этапов (можно ввести и своё).
const STAGE_PRESETS = ['Основной', 'Предварительные', 'Полуфинал', 'Финал'];

// Пресеты «других мероприятий» (не прыжковые блоки расписания).
const ACTIVITY_PRESETS = [
  'Совещание судей',
  'Мастер-класс',
  'Награждение',
  'Перерыв',
  'Церемония открытия',
  'Церемония закрытия',
];

// Значения по умолчанию.
const DEFAULTS = {
  diveTimeSec: 30,       // среднее время одного прыжка, секунды
  warmupDefaultMin: 30,  // разминка по умолчанию, минуты
  warmupMinMin: 15,      // минимальная разминка при авто-подгонке, минуты
  warmupMaxMin: 45,      // максимальная разминка при авто-подгонке, минуты
  activityDurationMin: 20, // длительность мероприятия по умолчанию, минуты
  sessionStart: '09:00', // время начала сессии по умолчанию
};

// Цвет/подпись для не-дисциплинарных типов элементов.
const ITEM_TYPE_STYLE = {
  warmup:   { label: 'Разминка',    bg: '#eef1f4', ink: '#5b6673' },
  activity: { label: 'Мероприятие', bg: '#f2f0ec', ink: '#6b6357' },
};

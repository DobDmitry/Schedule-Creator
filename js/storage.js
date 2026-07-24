// Хранение настроек и текущего соревнования в localStorage + экспорт/импорт JSON.

const STORAGE_KEYS = {
  settings: 'scheduleCreator.settings',
  competition: 'scheduleCreator.competition',
};

// --- Настройки ---------------------------------------------------------------

// Дефолтные настройки: среднее время прыжка на каждую дисциплину + разминка + старт сессии.
function defaultSettings() {
  const diveTimes = {};
  DISCIPLINES.forEach((d) => {
    diveTimes[d.id] = DEFAULTS.diveTimeSec;
  });
  return {
    diveTimes,
    warmupDefaultMin: DEFAULTS.warmupDefaultMin,
    warmupMinMin: DEFAULTS.warmupMinMin,
    warmupMaxMin: DEFAULTS.warmupMaxMin,
    sessionStart: DEFAULTS.sessionStart,
  };
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw);
    const base = defaultSettings();
    // Аккуратный merge, чтобы новые дисциплины/поля получали дефолты.
    return {
      ...base,
      ...parsed,
      diveTimes: { ...base.diveTimes, ...(parsed.diveTimes || {}) },
    };
  } catch (e) {
    return defaultSettings();
  }
}

function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

function resetSettings() {
  localStorage.removeItem(STORAGE_KEYS.settings);
  return defaultSettings();
}

// --- Соревнование (список стартов) ------------------------------------------

function defaultCompetition() {
  return {
    name: '',
    sessionStart: DEFAULTS.sessionStart,
    starts: [], // [{ id, disciplineId, categoryId, rounds, participants, warmupMin }]
  };
}

function loadCompetition() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.competition);
    if (!raw) return defaultCompetition();
    return { ...defaultCompetition(), ...JSON.parse(raw) };
  } catch (e) {
    return defaultCompetition();
  }
}

function saveCompetition(competition) {
  localStorage.setItem(STORAGE_KEYS.competition, JSON.stringify(competition));
}

// --- Экспорт / импорт всей конфигурации -------------------------------------

function exportConfig(settings, competition) {
  const payload = {
    app: 'schedule-creator',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    competition,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `raspisanie-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Возвращает { settings, competition } из распарсенного JSON или бросает ошибку.
function parseImportedConfig(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') throw new Error('Неверный формат файла.');
  const base = defaultSettings();
  const settings = parsed.settings
    ? { ...base, ...parsed.settings, diveTimes: { ...base.diveTimes, ...(parsed.settings.diveTimes || {}) } }
    : base;
  const competition = { ...defaultCompetition(), ...(parsed.competition || {}) };
  return { settings, competition };
}

// Модель данных v2, миграция из v1, хранение в localStorage, история, экспорт/импорт.

const STORAGE_KEYS = {
  settings: 'scheduleCreator.settings',
  competition: 'scheduleCreator.competition',
  history: 'scheduleCreator.history',
};

// Простой генератор id.
function genId(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// --- Настройки ---------------------------------------------------------------

function defaultSettings() {
  const diveTimes = {};
  DISCIPLINES.forEach((d) => { diveTimes[d.id] = DEFAULTS.diveTimeSec; });
  return {
    diveTimes,
    warmupDefaultMin: DEFAULTS.warmupDefaultMin,
    warmupMinMin: DEFAULTS.warmupMinMin,
    warmupMaxMin: DEFAULTS.warmupMaxMin,
    activityDurationMin: DEFAULTS.activityDurationMin,
    sessionStart: DEFAULTS.sessionStart,
  };
}

function mergeSettings(parsed) {
  const base = defaultSettings();
  if (!parsed) return base;
  return {
    ...base,
    ...parsed,
    diveTimes: { ...base.diveTimes, ...(parsed.diveTimes || {}) },
  };
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    return raw ? mergeSettings(JSON.parse(raw)) : defaultSettings();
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

// --- Соревнование (v2) -------------------------------------------------------

function defaultCompetition() {
  const laneId = genId('lane');
  const sessionId = genId('sess');
  const dayId = genId('day');
  return {
    name: '',
    days: [{
      id: dayId,
      label: 'День 1',
      sessions: [{
        id: sessionId,
        name: 'Сессия 1',
        start: DEFAULTS.sessionStart,
        targetEnd: '',
        lanes: [{ id: laneId, name: 'Дорожка 1' }],
      }],
    }],
    events: [],
    items: [],
  };
}

// Миграция v1 (плоский starts[] + sessionStart) -> v2.
function migrateCompetitionV1(v1) {
  const comp = defaultCompetition();
  comp.name = v1.name || '';
  const session = comp.days[0].sessions[0];
  session.start = v1.sessionStart || DEFAULTS.sessionStart;
  const laneId = session.lanes[0].id;
  let order = 0;
  (v1.starts || []).forEach((s) => {
    const event = {
      id: genId('ev'),
      disciplineId: s.disciplineId,
      categoryId: s.categoryId,
      stages: [{ id: genId('st'), name: 'Основной', rounds: s.rounds, participants: s.participants }],
    };
    comp.events.push(event);
    if (Number(s.warmupMin) > 0) {
      comp.items.push({
        id: genId('it'), type: 'warmup', sessionId: session.id, laneId,
        order: order++, durationMin: Number(s.warmupMin), refDisciplineId: s.disciplineId,
      });
    }
    comp.items.push({
      id: genId('it'), type: 'stage', sessionId: session.id, laneId,
      order: order++, eventId: event.id, stageId: event.stages[0].id,
    });
  });
  return comp;
}

// Приводит любую сохранённую структуру к валидной v2.
function normalizeCompetition(parsed) {
  if (!parsed || typeof parsed !== 'object') return defaultCompetition();
  if (Array.isArray(parsed.starts) && !parsed.days) return migrateCompetitionV1(parsed);
  const base = defaultCompetition();
  const comp = {
    name: parsed.name || '',
    days: Array.isArray(parsed.days) && parsed.days.length ? parsed.days : base.days,
    events: Array.isArray(parsed.events) ? parsed.events : [],
    items: Array.isArray(parsed.items) ? parsed.items : [],
  };
  return comp;
}

function loadCompetition() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.competition);
    return raw ? normalizeCompetition(JSON.parse(raw)) : defaultCompetition();
  } catch (e) {
    return defaultCompetition();
  }
}

function saveCompetition(competition) {
  localStorage.setItem(STORAGE_KEYS.competition, JSON.stringify(competition));
}

// --- История фактов ----------------------------------------------------------

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveHistory(history) {
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
}

// --- Экспорт / импорт всей конфигурации -------------------------------------

function exportConfig(settings, competition, history) {
  const payload = {
    app: 'schedule-creator',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    competition,
    history: history || [],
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

// Разбор импортируемого JSON (v1 или v2) -> { settings, competition, history }.
function parseImportedConfig(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') throw new Error('Неверный формат файла.');
  const settings = mergeSettings(parsed.settings);
  const competition = normalizeCompetition(parsed.competition || parsed);
  const history = Array.isArray(parsed.history) ? parsed.history : [];
  return { settings, competition, history };
}

// Экспорт для тестов Node (в браузере функции — глобальные).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    genId, defaultSettings, mergeSettings,
    defaultCompetition, migrateCompetitionV1, normalizeCompetition,
    parseImportedConfig,
  };
}

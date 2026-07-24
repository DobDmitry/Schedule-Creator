// Чистые функции расчёта тайминга и раскладки расписания.
// Никаких обращений к DOM или localStorage — только вычисления.

// Длительность одного старта в секундах.
// Модель: 1 раунд = 1 прыжок каждого участника.
//   Время = разминка + (раунды × участники × среднее_время_прыжка)
function calcStartDuration({ rounds, participants, diveTimeSec, warmupMin }) {
  const r = Math.max(0, Number(rounds) || 0);
  const p = Math.max(0, Number(participants) || 0);
  const t = Math.max(0, Number(diveTimeSec) || 0);
  const w = Math.max(0, Number(warmupMin) || 0);
  const warmupSec = w * 60;
  const divingSec = r * p * t;
  return {
    warmupSec,
    divingSec,
    totalSec: warmupSec + divingSec,
  };
}

// Преобразование "HH:MM" -> минуты от начала суток.
function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

// Минуты (возможно > 24 ч) -> "HH:MM" (сутки заворачиваются по модулю 24 ч).
function minutesToTime(totalMinutes) {
  const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Человекочитаемая длительность из секунд: "1 ч 30 мин".
function formatDuration(totalSec) {
  const totalMin = Math.round(totalSec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h} ч ${m} мин`;
  if (h > 0) return `${h} ч`;
  return `${m} мин`;
}

// Раскладка стартов по времени от начала сессии.
// starts: [{ disciplineName, categoryName, rounds, participants, diveTimeSec, warmupMin }]
// Возвращает { rows, totalSec, endTime }.
function buildSchedule(starts, sessionStart) {
  let cursorMin = timeToMinutes(sessionStart);
  const startCursor = cursorMin;
  const rows = starts.map((s) => {
    const dur = calcStartDuration(s);
    const beginMin = cursorMin;
    const warmupEndMin = beginMin + dur.warmupSec / 60;
    const endMin = beginMin + dur.totalSec / 60;
    cursorMin = endMin;
    return {
      ...s,
      beginTime: minutesToTime(beginMin),
      warmupEndTime: minutesToTime(warmupEndMin),
      endTime: minutesToTime(endMin),
      warmupSec: dur.warmupSec,
      divingSec: dur.divingSec,
      totalSec: dur.totalSec,
    };
  });
  const totalSec = (cursorMin - startCursor) * 60;
  return {
    rows,
    totalSec,
    endTime: minutesToTime(cursorMin),
  };
}

// Экспорт для использования в браузере и (при желании) в тестах.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calcStartDuration,
    timeToMinutes,
    minutesToTime,
    formatDuration,
    buildSchedule,
  };
}

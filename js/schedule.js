// Чистые функции расчёта тайминга и раскладки расписания.
// Никаких обращений к DOM или localStorage — только вычисления.

// Длительность прыжковой части этапа в секундах.
// Модель: 1 раунд = 1 прыжок каждого участника.
//   Прыжки = раунды × участники × среднее_время_прыжка
function calcStageDuration({ rounds, participants, diveTimeSec }) {
  const r = Math.max(0, Number(rounds) || 0);
  const p = Math.max(0, Number(participants) || 0);
  const t = Math.max(0, Number(diveTimeSec) || 0);
  return r * p * t;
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

// Длительность элемента расписания (сек) по его типу.
// ctx: { diveTimeOf(disciplineId) -> сек, eventOf(eventId) -> event, stageOf(event, stageId) -> stage }
function itemDuration(item, ctx) {
  if (item.type === 'stage') {
    const event = ctx.eventOf(item.eventId);
    if (!event) return 0;
    const stage = ctx.stageOf(event, item.stageId);
    if (!stage) return 0;
    return calcStageDuration({
      rounds: stage.rounds,
      participants: stage.participants,
      diveTimeSec: ctx.diveTimeOf(event.disciplineId),
    });
  }
  // warmup / activity — фиксированная длительность в минутах.
  return Math.max(0, Number(item.durationMin) || 0) * 60;
}

// Раскладка одной дорожки: последовательные времена от startMin.
// Возвращает { rows, endMin, lengthSec }.
function buildLaneSchedule(laneItems, startMin, ctx) {
  let cursor = startMin;
  const rows = laneItems.map((item) => {
    const durSec = itemDuration(item, ctx);
    const beginMin = cursor;
    const endMin = beginMin + durSec / 60;
    cursor = endMin;
    return {
      item,
      beginTime: minutesToTime(beginMin),
      endTime: minutesToTime(endMin),
      durationSec: durSec,
    };
  });
  return {
    rows,
    endMin: cursor,
    lengthSec: (cursor - startMin) * 60,
  };
}

// Раскладка сессии по дорожкам (дорожки идут параллельно от начала сессии).
// session: { start, lanes:[{id,name}] }
// itemsBySession: массив элементов этой сессии (с laneId, order).
// Возвращает { lanes:[{lane, rows, endTime, lengthSec}], sessionLengthSec, endTime }.
function buildSessionSchedule(session, sessionItems, ctx) {
  const startMin = timeToMinutes(session.start);
  const lanes = (session.lanes || []).map((lane) => {
    const laneItems = sessionItems
      .filter((it) => it.laneId === lane.id)
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const built = buildLaneSchedule(laneItems, startMin, ctx);
    return {
      lane,
      rows: built.rows,
      endTime: minutesToTime(built.endMin),
      endMin: built.endMin,
      lengthSec: built.lengthSec,
    };
  });
  const maxEndMin = lanes.reduce((mx, l) => Math.max(mx, l.endMin), startMin);
  return {
    lanes,
    sessionLengthSec: (maxEndMin - startMin) * 60,
    endTime: minutesToTime(maxEndMin),
  };
}

// Диапазон длины дорожки при разминках по мин / по макс (для показа "от … до …").
// Возвращает { minSec, maxSec } — общая длина, где warmup-элементы берутся по warmupMin / warmupMax.
function laneTimeRange(laneItems, ctx, warmupMinMin, warmupMaxMin) {
  let fixedSec = 0;
  let warmupCount = 0;
  laneItems.forEach((it) => {
    if (it.type === 'warmup') warmupCount += 1;
    else fixedSec += itemDuration(it, ctx);
  });
  return {
    minSec: fixedSec + warmupCount * warmupMinMin * 60,
    maxSec: fixedSec + warmupCount * warmupMaxMin * 60,
  };
}

// Гибкая разминка: подгонка длительностей warmup-элементов дорожки под целевое окончание.
// Возвращает { warmupDurations: Map(itemId->min), feasible, reason }.
// targetEndMin — целевое окончание (минуты от начала суток); startMin — начало сессии.
function fitWarmups(laneItems, startMin, targetEndMin, warmupMinMin, warmupMaxMin, ctx) {
  const warmups = laneItems.filter((it) => it.type === 'warmup');
  const fixedSec = laneItems
    .filter((it) => it.type !== 'warmup')
    .reduce((s, it) => s + itemDuration(it, ctx), 0);
  const availableSec = (targetEndMin - startMin) * 60 - fixedSec;
  const durations = new Map();

  if (warmups.length === 0) {
    return {
      warmupDurations: durations,
      feasible: availableSec >= -1e-6,
      reason: availableSec < 0 ? 'Даже без разминок не укладывается в целевое окончание.' : '',
    };
  }

  const minTotal = warmups.length * warmupMinMin * 60;
  const maxTotal = warmups.length * warmupMaxMin * 60;

  // Целевая суммарная длительность разминок, зажатая в [minTotal, maxTotal].
  const clampedSec = Math.max(minTotal, Math.min(maxTotal, availableSec));
  const perWarmupMin = clampedSec / warmups.length / 60;
  warmups.forEach((w) => durations.set(w.id, Math.round(perWarmupMin)));

  let feasible = true;
  let reason = '';
  if (availableSec < minTotal) {
    feasible = false;
    reason = 'Не укладывается: даже минимальные разминки превышают целевое окончание.';
  } else if (availableSec > maxTotal) {
    feasible = false;
    reason = 'Останется свободное время: даже максимальные разминки короче целевого окончания.';
  }
  return { warmupDurations: durations, feasible, reason };
}

// Среднее наблюдаемое время прыжка по дисциплинам из истории фактов.
// history: [{ disciplineId, rounds, participants, actualDivingSec }]
// Возвращает { [disciplineId]: { meanSec, n } }, где meanSec — среднее actual/(rounds×participants).
function observedDiveTimes(history) {
  const acc = {};
  (history || []).forEach((h) => {
    const dives = (Number(h.rounds) || 0) * (Number(h.participants) || 0);
    const actual = Number(h.actualDivingSec) || 0;
    if (dives <= 0 || actual <= 0) return;
    const per = actual / dives;
    if (!acc[h.disciplineId]) acc[h.disciplineId] = { sum: 0, n: 0 };
    acc[h.disciplineId].sum += per;
    acc[h.disciplineId].n += 1;
  });
  const result = {};
  Object.keys(acc).forEach((id) => {
    result[id] = { meanSec: acc[id].sum / acc[id].n, n: acc[id].n };
  });
  return result;
}

// Экспорт для браузера и тестов.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calcStageDuration,
    timeToMinutes,
    minutesToTime,
    formatDuration,
    itemDuration,
    buildLaneSchedule,
    buildSessionSchedule,
    laneTimeRange,
    fitWarmups,
    observedDiveTimes,
  };
}

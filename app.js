/* ==========================================================================
   Создание расписания соревнований по прыжкам в воду
   Vanilla JS, без сборки. Данные хранятся в localStorage.
   ========================================================================== */

'use strict';

const STORAGE_KEY = 'diving-schedule-v1';

/* --- Справочники --- */
const DISCIPLINES = [
  'Трамплин 1 м',
  'Трамплин 3 м',
  'Вышка 5 м',
  'Вышка 7,5 м',
  'Вышка 10 м',
  'Синхронные прыжки, трамплин 3 м',
  'Синхронные прыжки, вышка 10 м',
  'Смешанные синхронные, трамплин 3 м',
  'Смешанные синхронные, вышка 10 м',
];

const GENDERS = ['Мужчины', 'Женщины', 'Смешанные'];
const ROUNDS = ['Предварительные', 'Полуфинал', 'Финал', 'Финал «B»'];

/* ==========================================================================
   Состояние
   ========================================================================== */

function defaultState() {
  return {
    meta: { name: '', organizer: '', city: '', venue: '' },
    params: { perStart: 1.5, warmup: 30, break: 5, ceremony: 15 },
    days: [],
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) {
    console.warn('Не удалось прочитать сохранённые данные:', e);
  }
  return defaultState();
}

function migrate(s) {
  const base = defaultState();
  return {
    meta: Object.assign(base.meta, s.meta || {}),
    params: Object.assign(base.params, s.params || {}),
    days: Array.isArray(s.days) ? s.days : [],
  };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Не удалось сохранить данные:', e);
  }
}

let idCounter = Date.now();
function uid() { return 'id' + (idCounter++).toString(36); }

/* ==========================================================================
   Фабрики
   ========================================================================== */

function newEvent() {
  return {
    id: uid(),
    discipline: DISCIPLINES[1],
    gender: GENDERS[0],
    category: '',
    round: ROUNDS[0],
    participants: 12,
    dives: 6,
    ceremony: false,
  };
}

function newSession(index) {
  return {
    id: uid(),
    label: index === 0 ? 'Утренняя сессия' : 'Вечерняя сессия',
    startTime: index === 0 ? '10:00' : '17:00',
    warmup: state.params.warmup,
    events: [newEvent()],
  };
}

function newDay() {
  return {
    id: uid(),
    date: '',
    label: 'День ' + (state.days.length + 1),
    sessions: [newSession(0)],
  };
}

/* ==========================================================================
   Расчёт времени
   ========================================================================== */

function parseTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return null;
  const h = +m[1], min = +m[2];
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function formatTime(totalMin) {
  const t = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function eventDuration(ev) {
  const p = Math.max(0, +ev.participants || 0);
  const d = Math.max(0, +ev.dives || 0);
  const per = Math.max(0, +state.params.perStart || 0);
  return Math.round(p * d * per);
}

/* Строит рассчитанное расписание из состояния. */
function computeSchedule() {
  const perCeremony = Math.max(0, +state.params.ceremony || 0);
  const perBreak = Math.max(0, +state.params.break || 0);

  return state.days.map((day) => {
    const sessions = day.sessions.map((session) => {
      const rows = [];
      let cursor = parseTime(session.startTime);
      const hasStart = cursor !== null;
      if (!hasStart) cursor = 0;

      const warm = Math.max(0, +session.warmup || 0);
      if (warm > 0) {
        rows.push({
          type: 'warmup',
          start: cursor,
          end: cursor + warm,
          title: 'Разминка',
          duration: warm,
        });
        cursor += warm;
      }

      session.events.forEach((ev, i) => {
        const dur = eventDuration(ev);
        rows.push({
          type: 'event',
          start: cursor,
          end: cursor + dur,
          duration: dur,
          event: ev,
        });
        cursor += dur;

        if (ev.ceremony && perCeremony > 0) {
          rows.push({
            type: 'ceremony',
            start: cursor,
            end: cursor + perCeremony,
            title: 'Награждение — ' + eventTitle(ev),
            duration: perCeremony,
          });
          cursor += perCeremony;
        }
        if (i < session.events.length - 1 && perBreak > 0) {
          cursor += perBreak;
        }
      });

      return { session, rows, hasStart, end: cursor };
    });
    return { day, sessions };
  });
}

function eventTitle(ev) {
  const parts = [ev.discipline];
  if (ev.gender) parts.push(ev.gender.toLowerCase());
  if (ev.category) parts.push(ev.category);
  return parts.join(', ');
}

/* ==========================================================================
   Рендер редактора
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function renderMeta() {
  $('#meta-name').value = state.meta.name || '';
  $('#meta-organizer').value = state.meta.organizer || '';
  $('#meta-city').value = state.meta.city || '';
  $('#meta-venue').value = state.meta.venue || '';

  $('#param-perStart').value = state.params.perStart;
  $('#param-warmup').value = state.params.warmup;
  $('#param-break').value = state.params.break;
  $('#param-ceremony').value = state.params.ceremony;
}

function optionsHtml(list, selected) {
  return list.map((v) =>
    `<option value="${escapeAttr(v)}"${v === selected ? ' selected' : ''}>${escapeHtml(v)}</option>`
  ).join('');
}

function renderDays() {
  const container = $('#days-container');
  container.innerHTML = '';
  $('#days-empty').hidden = state.days.length > 0;

  state.days.forEach((day) => {
    const block = document.createElement('div');
    block.className = 'day-block';
    block.dataset.dayId = day.id;

    const sessionsHtml = day.sessions.map((s) => sessionHtml(day, s)).join('');

    block.innerHTML = `
      <div class="day-head">
        <input type="text" class="day-label-input" data-field="label" value="${escapeAttr(day.label)}" placeholder="Название дня">
        <input type="date" data-field="date" value="${escapeAttr(day.date)}">
        <button class="btn btn-sm" data-action="add-session">+ Сессия</button>
        <button class="btn btn-sm btn-danger btn-icon" data-action="del-day" title="Удалить день">✕</button>
      </div>
      <div class="day-body">${sessionsHtml}</div>
    `;
    container.appendChild(block);
  });
}

function sessionHtml(day, s) {
  const rows = s.events.map((ev) => eventRowHtml(ev)).join('');
  return `
    <div class="session-block" data-session-id="${s.id}">
      <div class="session-head">
        <label>Сессия
          <input type="text" data-field="label" value="${escapeAttr(s.label)}" placeholder="Название сессии">
        </label>
        <label>Начало
          <input type="time" data-field="startTime" value="${escapeAttr(s.startTime)}">
        </label>
        <label>Разминка, мин
          <input type="number" data-field="warmup" min="0" step="5" value="${escapeAttr(s.warmup)}">
        </label>
        <button class="btn btn-sm btn-danger btn-icon" data-action="del-session" title="Удалить сессию">✕</button>
      </div>
      <div class="col-heads">
        <span>Вид программы</span><span>Пол</span><span>Категория</span><span>Этап</span>
        <span>Участ.</span><span>Прыжки</span><span title="Награждение">🏅</span><span></span>
      </div>
      <div class="events-list">${rows}</div>
      <div class="session-foot">
        <button class="btn btn-sm" data-action="add-event">+ Вид программы</button>
      </div>
    </div>
  `;
}

function eventRowHtml(ev) {
  return `
    <div class="event-row" data-event-id="${ev.id}">
      <select data-field="discipline">${optionsHtml(DISCIPLINES, ev.discipline)}</select>
      <select data-field="gender">${optionsHtml(GENDERS, ev.gender)}</select>
      <input type="text" data-field="category" value="${escapeAttr(ev.category)}" placeholder="возр. группа">
      <select data-field="round">${optionsHtml(ROUNDS, ev.round)}</select>
      <input type="number" data-field="participants" min="0" value="${escapeAttr(ev.participants)}">
      <input type="number" data-field="dives" min="0" value="${escapeAttr(ev.dives)}">
      <span class="cer-cell"><input type="checkbox" data-field="ceremony"${ev.ceremony ? ' checked' : ''} title="Награждение после вида"></span>
      <button class="btn btn-sm btn-danger btn-icon" data-action="del-event" title="Удалить вид">✕</button>
    </div>
  `;
}

/* ==========================================================================
   Рендер расписания (вывод)
   ========================================================================== */

function renderSchedule() {
  const out = $('#schedule-output');
  const computed = computeSchedule();

  const hasAnyEvent = state.days.some((d) => d.sessions.some((s) => s.events.length > 0));
  if (state.days.length === 0 || !hasAnyEvent) {
    out.innerHTML = `<div class="empty-state">Добавьте день, сессию и хотя бы один вид программы — расписание появится здесь.</div>`;
    return;
  }

  let html = '';
  if (state.meta.name || state.meta.city || state.meta.venue) {
    const place = [state.meta.city, state.meta.venue].filter(Boolean).join(', ');
    html += `<div class="sched-meta">
      ${state.meta.name ? `<h3>${escapeHtml(state.meta.name)}</h3>` : ''}
      ${state.meta.organizer ? `<div class="place">${escapeHtml(state.meta.organizer)}</div>` : ''}
      ${place ? `<div class="place">${escapeHtml(place)}</div>` : ''}
    </div>`;
  }

  computed.forEach(({ day, sessions }) => {
    const dayTitle = [day.label, formatDate(day.date)].filter(Boolean).join(' — ');
    html += `<div class="sched-day"><h4>${escapeHtml(dayTitle || 'День')}</h4>`;

    sessions.forEach(({ session, rows }) => {
      html += `<div class="sched-session-title">${escapeHtml(session.label || 'Сессия')}` +
              `${session.startTime ? ' · начало ' + escapeHtml(session.startTime) : ''}</div>`;
      html += `<table class="sched"><thead><tr>
        <th>Время</th><th>Вид программы / этап</th><th>Участ.</th><th>Прыжки</th><th>Длит.</th>
      </tr></thead><tbody>`;

      rows.forEach((r) => {
        const time = `${formatTime(r.start)}–${formatTime(r.end)}`;
        if (r.type === 'warmup') {
          html += `<tr class="row-warmup"><td class="time">${time}</td>` +
                  `<td colspan="3">${escapeHtml(r.title)}</td><td class="dur">${r.duration} мин</td></tr>`;
        } else if (r.type === 'ceremony') {
          html += `<tr class="row-ceremony"><td class="time">${time}</td>` +
                  `<td colspan="3">${escapeHtml(r.title)}</td><td class="dur">${r.duration} мин</td></tr>`;
        } else {
          const ev = r.event;
          const name = `${escapeHtml(ev.discipline)}, ${escapeHtml(ev.gender.toLowerCase())}` +
                       `${ev.category ? ', ' + escapeHtml(ev.category) : ''} — ${escapeHtml(ev.round)}`;
          html += `<tr><td class="time">${time}</td><td>${name}</td>` +
                  `<td>${escapeHtml(ev.participants)}</td><td>${escapeHtml(ev.dives)}</td>` +
                  `<td class="dur">${r.duration} мин</td></tr>`;
        }
      });

      html += `</tbody></table>`;
    });

    html += `</div>`;
  });

  out.innerHTML = html;
}

/* ==========================================================================
   Поиск в состоянии
   ========================================================================== */

function findDay(id) { return state.days.find((d) => d.id === id); }
function findSession(day, id) { return day.sessions.find((s) => s.id === id); }
function findEvent(session, id) { return session.events.find((e) => e.id === id); }

function contextFromEl(el) {
  const dayEl = el.closest('[data-day-id]');
  const sessEl = el.closest('[data-session-id]');
  const evEl = el.closest('[data-event-id]');
  const day = dayEl ? findDay(dayEl.dataset.dayId) : null;
  const session = day && sessEl ? findSession(day, sessEl.dataset.sessionId) : null;
  const event = session && evEl ? findEvent(session, evEl.dataset.eventId) : null;
  return { day, session, event };
}

/* ==========================================================================
   Обработчики
   ========================================================================== */

function refresh(full) {
  if (full) renderDays();
  renderSchedule();
  saveState();
}

function bindMetaInputs() {
  const map = {
    'meta-name': ['meta', 'name'],
    'meta-organizer': ['meta', 'organizer'],
    'meta-city': ['meta', 'city'],
    'meta-venue': ['meta', 'venue'],
    'param-perStart': ['params', 'perStart'],
    'param-warmup': ['params', 'warmup'],
    'param-break': ['params', 'break'],
    'param-ceremony': ['params', 'ceremony'],
  };
  Object.entries(map).forEach(([id, [group, key]]) => {
    const el = document.getElementById(id);
    el.addEventListener('input', () => {
      const v = el.type === 'number' ? +el.value : el.value;
      state[group][key] = v;
      renderSchedule();
      saveState();
    });
  });
}

function bindEditorEvents() {
  const container = $('#days-container');

  // Изменение значений полей
  container.addEventListener('input', (e) => {
    const el = e.target;
    const field = el.dataset.field;
    if (!field) return;
    const { day, session, event } = contextFromEl(el);

    let value = el.type === 'checkbox' ? el.checked
              : el.type === 'number' ? +el.value
              : el.value;

    if (event) event[field] = value;
    else if (session) session[field] = value;
    else if (day) day[field] = value;

    renderSchedule();
    saveState();
  });

  // Кнопки действий
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const { day, session } = contextFromEl(btn);

    switch (action) {
      case 'del-day':
        state.days = state.days.filter((d) => d !== day);
        refresh(true);
        break;
      case 'add-session':
        day.sessions.push(newSession(day.sessions.length));
        refresh(true);
        break;
      case 'del-session':
        day.sessions = day.sessions.filter((s) => s !== session);
        refresh(true);
        break;
      case 'add-event':
        session.events.push(newEvent());
        refresh(true);
        break;
      case 'del-event': {
        const { event } = contextFromEl(btn);
        session.events = session.events.filter((ev) => ev !== event);
        refresh(true);
        break;
      }
    }
  });
}

function bindGlobalButtons() {
  $('#add-day').addEventListener('click', () => {
    state.days.push(newDay());
    refresh(true);
  });

  $('#reset-all').addEventListener('click', () => {
    if (!confirm('Очистить все данные расписания?')) return;
    state = defaultState();
    renderMeta();
    refresh(true);
  });

  $('#load-sample').addEventListener('click', () => {
    if (state.days.length && !confirm('Заменить текущие данные примером?')) return;
    state = sampleState();
    renderMeta();
    refresh(true);
  });

  $('#export-print').addEventListener('click', () => window.print());
  $('#export-csv').addEventListener('click', exportCsv);
  $('#export-excel').addEventListener('click', exportExcel);
}

/* ==========================================================================
   Экспорт
   ========================================================================== */

function scheduleRows() {
  // Плоский список строк для экспорта
  const rows = [];
  computeSchedule().forEach(({ day, sessions }) => {
    const dayLabel = [day.label, formatDate(day.date)].filter(Boolean).join(' — ');
    sessions.forEach(({ session, rows: srows }) => {
      srows.forEach((r) => {
        let name, participants = '', dives = '', round = '';
        if (r.type === 'event') {
          name = eventTitle(r.event);
          round = r.event.round;
          participants = r.event.participants;
          dives = r.event.dives;
        } else {
          name = r.title;
        }
        rows.push({
          day: dayLabel,
          session: session.label,
          time: `${formatTime(r.start)}–${formatTime(r.end)}`,
          name, round, participants, dives,
          duration: r.duration,
        });
      });
    });
  });
  return rows;
}

const EXPORT_HEADERS = ['День', 'Сессия', 'Время', 'Вид программы', 'Этап', 'Участники', 'Прыжки', 'Длительность (мин)'];

function rowToCells(r) {
  return [r.day, r.session, r.time, r.name, r.round, r.participants, r.dives, r.duration];
}

function exportCsv() {
  const rows = scheduleRows();
  if (!rows.length) { alert('Нет данных для экспорта.'); return; }
  const lines = [EXPORT_HEADERS].concat(rows.map(rowToCells));
  const csv = '﻿' + lines.map((cols) =>
    cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')
  ).join('\r\n');
  download(csv, 'raspisanie.csv', 'text/csv;charset=utf-8');
}

function exportExcel() {
  const rows = scheduleRows();
  if (!rows.length) { alert('Нет данных для экспорта.'); return; }
  const head = EXPORT_HEADERS.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map((r) =>
    '<tr>' + rowToCells(r).map((c) => `<td>${escapeHtml(c)}</td>`).join('') + '</tr>'
  ).join('');
  const title = escapeHtml(state.meta.name || 'Расписание соревнований');
  const html =
    `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8">` +
    `<style>table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px;font-family:Arial}` +
    `th{background:#dce6f1}</style></head><body>` +
    `<h3>${title}</h3><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>` +
    `</body></html>`;
  download('﻿' + html, 'raspisanie.xls', 'application/vnd.ms-excel;charset=utf-8');
}

function download(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==========================================================================
   Утилиты
   ========================================================================== */

function escapeHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeAttr(v) {
  return escapeHtml(v).replace(/"/g, '&quot;');
}

function formatDate(iso) {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

/* ==========================================================================
   Пример
   ========================================================================== */

function sampleState() {
  const s = defaultState();
  s.meta = {
    name: 'Первенство России по прыжкам в воду',
    organizer: 'Федерация прыжков в воду России',
    city: 'Казань',
    venue: 'Дворец водных видов спорта',
  };
  s.days = [
    {
      id: uid(), date: '2026-04-14', label: 'День 1',
      sessions: [
        {
          id: uid(), label: 'Утренняя сессия', startTime: '10:00', warmup: 30,
          events: [
            { id: uid(), discipline: 'Трамплин 1 м', gender: 'Женщины', category: 'группа А', round: 'Предварительные', participants: 16, dives: 5, ceremony: false },
            { id: uid(), discipline: 'Трамплин 1 м', gender: 'Женщины', category: 'группа А', round: 'Финал', participants: 12, dives: 5, ceremony: true },
          ],
        },
        {
          id: uid(), label: 'Вечерняя сессия', startTime: '17:00', warmup: 30,
          events: [
            { id: uid(), discipline: 'Вышка 10 м', gender: 'Мужчины', category: 'группа А', round: 'Предварительные', participants: 14, dives: 6, ceremony: false },
            { id: uid(), discipline: 'Вышка 10 м', gender: 'Мужчины', category: 'группа А', round: 'Финал', participants: 12, dives: 6, ceremony: true },
          ],
        },
      ],
    },
    {
      id: uid(), date: '2026-04-15', label: 'День 2',
      sessions: [
        {
          id: uid(), label: 'Утренняя сессия', startTime: '10:00', warmup: 30,
          events: [
            { id: uid(), discipline: 'Синхронные прыжки, трамплин 3 м', gender: 'Женщины', category: 'группа А', round: 'Финал', participants: 8, dives: 5, ceremony: true },
          ],
        },
      ],
    },
  ];
  return s;
}

/* ==========================================================================
   Инициализация
   ========================================================================== */

function init() {
  renderMeta();
  renderDays();
  renderSchedule();
  bindMetaInputs();
  bindEditorEvents();
  bindGlobalButtons();
}

document.addEventListener('DOMContentLoaded', init);

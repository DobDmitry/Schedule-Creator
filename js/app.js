// UI: связка настроек, структуры, видов/этапов, элементов расписания и фактов.

let settings = loadSettings();
let competition = loadCompetition();
let history = loadHistory();

// --- Утилиты ------------------------------------------------------------------

const el = (id) => document.getElementById(id);
const disciplineById = (id) => DISCIPLINES.find((d) => d.id === id);
const categoryById = (id) => CATEGORIES.find((c) => c.id === id);
const disciplineName = (id) => (disciplineById(id) || {}).name || id;
const categoryName = (id) => (categoryById(id) || {}).name || id;
const diveTimeOf = (id) => (settings.diveTimes[id] ?? DEFAULTS.diveTimeSec);
const eventOf = (id) => competition.events.find((e) => e.id === id);
const stageOf = (event, id) => (event ? event.stages.find((s) => s.id === id) : null);
const ctx = { diveTimeOf, eventOf, stageOf };

// Плоский список сессий с ярлыком дня.
function allSessions() {
  const list = [];
  competition.days.forEach((day) => {
    (day.sessions || []).forEach((s) => list.push({ day, session: s }));
  });
  return list;
}
function sessionById(id) {
  for (const day of competition.days) {
    const s = (day.sessions || []).find((x) => x.id === id);
    if (s) return s;
  }
  return null;
}

function makeBtn(text, onClick, cls) {
  const b = document.createElement('button');
  b.textContent = text;
  b.className = 'row-btn' + (cls ? ' ' + cls : '');
  b.addEventListener('click', onClick);
  return b;
}
function fillSelect(select, items, selectedId) {
  const prev = selectedId ?? select.value;
  select.innerHTML = '';
  items.forEach((it) => {
    const opt = document.createElement('option');
    opt.value = it.id;
    opt.textContent = it.name;
    select.appendChild(opt);
  });
  if (prev && items.some((i) => i.id === prev)) select.value = prev;
}

// Единая перерисовка после любых изменений.
function refreshAll() {
  saveCompetition(competition);
  renderStructure();
  renderEvents();
  populateItemForm();
  renderItems();
  renderSchedule();
}

// --- Вкладки ------------------------------------------------------------------

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      if (tab === 'schedule') renderSchedule();
      if (tab === 'facts') { renderObserved(); renderHistory(); }
    });
  });
}

// --- Структура: дни / сессии / дорожки ---------------------------------------

function renderStructure() {
  const c = el('structure-container');
  c.innerHTML = '';
  competition.days.forEach((day, di) => {
    const dayEl = document.createElement('div');
    dayEl.className = 'struct-day';

    const head = document.createElement('div');
    head.className = 'inline-row';
    head.appendChild(labeledInput('День', day.label, (v) => { day.label = v; refreshAll(); }));
    const addSession = makeBtn('+ Сессия', () => {
      day.sessions.push({ id: genId('sess'), name: `Сессия ${day.sessions.length + 1}`,
        start: settings.sessionStart, targetEnd: '', lanes: [{ id: genId('lane'), name: 'Дорожка 1' }] });
      refreshAll();
    }, 'secondary');
    head.appendChild(wrapEnd(addSession));
    if (competition.days.length > 1) {
      head.appendChild(wrapEnd(makeBtn('Удалить день', () => {
        competition.days.splice(di, 1);
        competition.items = competition.items.filter((it) => day.sessions.every((s) => s.id !== it.sessionId));
        refreshAll();
      }, 'danger')));
    }
    dayEl.appendChild(head);

    (day.sessions || []).forEach((s, si) => {
      const sEl = document.createElement('div');
      sEl.className = 'struct-session';
      const row = document.createElement('div');
      row.className = 'inline-row';
      row.appendChild(labeledInput('Сессия', s.name, (v) => { s.name = v; refreshAll(); }));
      row.appendChild(labeledInput('Начало', s.start, (v) => { s.start = v; refreshAll(); }, 'time'));
      row.appendChild(labeledInput('Целевое окончание', s.targetEnd || '', (v) => { s.targetEnd = v; refreshAll(); }, 'time'));
      row.appendChild(wrapEnd(makeBtn('+ Дорожка', () => {
        s.lanes.push({ id: genId('lane'), name: `Дорожка ${s.lanes.length + 1}` });
        refreshAll();
      }, 'secondary')));
      if (day.sessions.length > 1) {
        row.appendChild(wrapEnd(makeBtn('Удалить сессию', () => {
          day.sessions.splice(si, 1);
          competition.items = competition.items.filter((it) => it.sessionId !== s.id);
          refreshAll();
        }, 'danger')));
      }
      sEl.appendChild(row);

      const lanes = document.createElement('div');
      lanes.className = 'struct-lanes';
      s.lanes.forEach((lane, li) => {
        const chip = document.createElement('span');
        chip.className = 'lane-chip';
        const inp = document.createElement('input');
        inp.value = lane.name;
        inp.style.width = '120px';
        inp.addEventListener('change', () => { lane.name = inp.value; refreshAll(); });
        chip.appendChild(inp);
        if (s.lanes.length > 1) {
          chip.appendChild(makeBtn('×', () => {
            s.lanes.splice(li, 1);
            competition.items = competition.items.filter((it) => it.laneId !== lane.id);
            refreshAll();
          }, 'danger'));
        }
        lanes.appendChild(chip);
      });
      sEl.appendChild(lanes);
      dayEl.appendChild(sEl);
    });

    c.appendChild(dayEl);
  });
}

function labeledInput(label, value, onChange, type) {
  const l = document.createElement('label');
  l.textContent = label;
  const i = document.createElement('input');
  i.type = type || 'text';
  i.value = value;
  i.addEventListener('change', () => onChange(i.value));
  l.appendChild(i);
  return l;
}
function wrapEnd(node) {
  const d = document.createElement('div');
  d.style.display = 'flex';
  d.style.alignItems = 'flex-end';
  d.appendChild(node);
  return d;
}

// --- Виды программы и этапы ---------------------------------------------------

function renderEvents() {
  const c = el('events-container');
  c.innerHTML = '';
  el('events-empty').style.display = competition.events.length ? 'none' : 'block';

  competition.events.forEach((ev, ei) => {
    const block = document.createElement('div');
    block.className = 'event-block';
    const disc = disciplineById(ev.disciplineId);
    if (disc) block.style.borderLeft = `4px solid ${disc.color.ink}`;

    const title = document.createElement('div');
    title.className = 'event-title';
    const dSel = selectFromList(DISCIPLINES, ev.disciplineId, (v) => { ev.disciplineId = v; refreshAll(); });
    const cSel = selectFromList(CATEGORIES, ev.categoryId, (v) => { ev.categoryId = v; refreshAll(); });
    title.appendChild(dSel);
    title.appendChild(cSel);
    const addStage = makeBtn('+ Этап', () => {
      ev.stages.push({ id: genId('st'), name: STAGE_PRESETS[Math.min(ev.stages.length, STAGE_PRESETS.length - 1)], rounds: 6, participants: 10 });
      refreshAll();
    }, 'secondary');
    title.appendChild(addStage);
    title.appendChild(makeBtn('Удалить вид', () => {
      competition.events.splice(ei, 1);
      competition.items = competition.items.filter((it) => it.eventId !== ev.id);
      refreshAll();
    }, 'danger'));
    block.appendChild(title);

    ev.stages.forEach((st, si) => {
      const row = document.createElement('div');
      row.className = 'stage-row';
      row.appendChild(labeledInput('Этап', st.name, (v) => { st.name = v; refreshAll(); }));
      row.appendChild(labeledNumber('Раундов', st.rounds, (v) => { st.rounds = v; refreshAll(); }));
      row.appendChild(labeledNumber('Участников', st.participants, (v) => { st.participants = v; refreshAll(); }));
      const dur = calcStageDuration({ rounds: st.rounds, participants: st.participants, diveTimeSec: diveTimeOf(ev.disciplineId) });
      const durSpan = document.createElement('span');
      durSpan.className = 'dur';
      durSpan.textContent = `= ${formatDuration(dur)}`;
      row.appendChild(wrapEnd(durSpan));
      if (ev.stages.length > 1) {
        row.appendChild(wrapEnd(makeBtn('×', () => {
          ev.stages.splice(si, 1);
          competition.items = competition.items.filter((it) => !(it.eventId === ev.id && it.stageId === st.id));
          refreshAll();
        }, 'danger')));
      }
      block.appendChild(row);
    });

    c.appendChild(block);
  });
}

function selectFromList(list, selectedId, onChange) {
  const sel = document.createElement('select');
  list.forEach((it) => {
    const o = document.createElement('option');
    o.value = it.id; o.textContent = it.name;
    sel.appendChild(o);
  });
  sel.value = selectedId;
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}
function labeledNumber(label, value, onChange) {
  const l = document.createElement('label');
  l.textContent = label;
  const i = document.createElement('input');
  i.type = 'number'; i.min = '1'; i.value = value;
  i.addEventListener('change', () => onChange(Math.max(1, Number(i.value) || 1)));
  l.appendChild(i);
  return l;
}

// --- Форма добавления элемента -----------------------------------------------

function populateItemForm() {
  // Сессии
  const sessionItems = allSessions().map(({ day, session }) => ({ id: session.id, name: `${day.label} — ${session.name}` }));
  fillSelect(el('item-session'), sessionItems);
  updateItemLanes();
  // Виды программы
  const eventItems = competition.events.map((ev) => ({ id: ev.id, name: `${disciplineName(ev.disciplineId)} · ${categoryName(ev.categoryId)}` }));
  fillSelect(el('item-event'), eventItems);
  updateItemStages();
  // Пресеты мероприятий
  const dl = el('activity-presets');
  dl.innerHTML = '';
  ACTIVITY_PRESETS.forEach((p) => { const o = document.createElement('option'); o.value = p; dl.appendChild(o); });
  toggleItemFields();
  updateItemPreview();
}

function updateItemLanes() {
  const s = sessionById(el('item-session').value);
  fillSelect(el('item-lane'), (s && s.lanes) ? s.lanes : []);
}
function updateItemStages() {
  const ev = eventOf(el('item-event').value);
  fillSelect(el('item-stage'), (ev && ev.stages) ? ev.stages.map((st) => ({ id: st.id, name: st.name })) : []);
}

function toggleItemFields() {
  const type = el('item-type').value;
  el('wrap-item-event').style.display = type === 'stage' ? '' : 'none';
  el('wrap-item-stage').style.display = type === 'stage' ? '' : 'none';
  el('wrap-item-activity').style.display = type === 'activity' ? '' : 'none';
  el('wrap-item-duration').style.display = (type === 'warmup' || type === 'activity') ? '' : 'none';
  if (type === 'warmup') el('item-duration').value = settings.warmupDefaultMin;
  if (type === 'activity') el('item-duration').value = settings.activityDurationMin;
}

function updateItemPreview() {
  const type = el('item-type').value;
  let sec = 0;
  if (type === 'stage') {
    const ev = eventOf(el('item-event').value);
    const st = ev ? stageOf(ev, el('item-stage').value) : null;
    if (ev && st) sec = calcStageDuration({ rounds: st.rounds, participants: st.participants, diveTimeSec: diveTimeOf(ev.disciplineId) });
  } else {
    sec = (Number(el('item-duration').value) || 0) * 60;
  }
  el('item-preview').textContent = sec > 0 ? `Длительность: ${formatDuration(sec)}` : '';
}

function initItemForm() {
  ['item-type'].forEach((id) => el(id).addEventListener('change', () => { toggleItemFields(); updateItemPreview(); }));
  el('item-session').addEventListener('change', updateItemLanes);
  el('item-event').addEventListener('change', () => { updateItemStages(); updateItemPreview(); });
  ['item-stage', 'item-duration'].forEach((id) => el(id).addEventListener('input', updateItemPreview));

  el('btn-add-item').addEventListener('click', () => {
    const type = el('item-type').value;
    const sessionId = el('item-session').value;
    const laneId = el('item-lane').value;
    if (!sessionId || !laneId) { el('item-hint').textContent = 'Сначала создайте сессию и дорожку.'; return; }

    const laneItems = competition.items.filter((it) => it.sessionId === sessionId && it.laneId === laneId);
    const order = laneItems.reduce((mx, it) => Math.max(mx, it.order || 0), 0) + 1;
    const base = { id: genId('it'), type, sessionId, laneId, order };

    if (type === 'stage') {
      const eventId = el('item-event').value;
      const stageId = el('item-stage').value;
      if (!eventId || !stageId) { el('item-hint').textContent = 'Сначала создайте вид программы с этапом.'; return; }
      competition.items.push({ ...base, eventId, stageId });
    } else if (type === 'warmup') {
      competition.items.push({ ...base, durationMin: Math.max(0, Number(el('item-duration').value) || 0), refDisciplineId: null });
    } else {
      const title = (el('item-title').value || 'Мероприятие').trim();
      competition.items.push({ ...base, title, durationMin: Math.max(0, Number(el('item-duration').value) || 0) });
    }
    el('item-hint').textContent = '';
    refreshAll();
  });
}

// --- Список элементов ---------------------------------------------------------

function itemLabel(it) {
  if (it.type === 'stage') {
    const ev = eventOf(it.eventId);
    const st = ev ? stageOf(ev, it.stageId) : null;
    if (!ev || !st) return '(удалённый вид/этап)';
    return `${disciplineName(ev.disciplineId)} · ${categoryName(ev.categoryId)} — ${st.name}`;
  }
  if (it.type === 'warmup') return 'Разминка';
  return it.title || 'Мероприятие';
}

function moveItem(item, delta) {
  const siblings = competition.items
    .filter((it) => it.sessionId === item.sessionId && it.laneId === item.laneId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const idx = siblings.indexOf(item);
  const target = idx + delta;
  if (target < 0 || target >= siblings.length) return;
  const a = siblings[idx], b = siblings[target];
  const tmp = a.order; a.order = b.order; b.order = tmp;
  refreshAll();
}

function renderItems() {
  const c = el('items-container');
  c.innerHTML = '';
  el('items-empty').style.display = competition.items.length ? 'none' : 'block';

  allSessions().forEach(({ day, session }) => {
    (session.lanes || []).forEach((lane) => {
      const laneItems = competition.items
        .filter((it) => it.sessionId === session.id && it.laneId === lane.id)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      if (!laneItems.length) return;

      const h = document.createElement('div');
      h.className = 'lane-name';
      h.style.margin = '10px 0 4px';
      h.style.fontWeight = '600';
      h.textContent = `${day.label} — ${session.name} — ${lane.name}`;
      c.appendChild(h);

      laneItems.forEach((it) => {
        const row = document.createElement('div');
        row.className = 'stage-row';
        row.style.alignItems = 'center';
        const dur = itemDuration(it, ctx);
        const span = document.createElement('span');
        span.style.flex = '1 1 320px';
        span.innerHTML = `${colorDot(it)} ${itemLabel(it)} <span class="dur">— ${formatDuration(dur)}</span>`;
        row.appendChild(span);
        row.appendChild(makeBtn('↑', () => moveItem(it, -1)));
        row.appendChild(makeBtn('↓', () => moveItem(it, 1)));
        row.appendChild(makeBtn('Удалить', () => {
          competition.items = competition.items.filter((x) => x.id !== it.id);
          refreshAll();
        }, 'danger'));
        c.appendChild(row);
      });
    });
  });
}

function itemColor(it) {
  if (it.type === 'stage') {
    const ev = eventOf(it.eventId);
    const disc = ev ? disciplineById(ev.disciplineId) : null;
    if (disc) return disc.color;
  }
  if (it.type === 'warmup') {
    const disc = it.refDisciplineId ? disciplineById(it.refDisciplineId) : null;
    return disc ? disc.color : ITEM_TYPE_STYLE.warmup;
  }
  return ITEM_TYPE_STYLE.activity;
}
function colorDot(it) {
  const col = itemColor(it);
  return `<span class="legend-swatch" style="display:inline-block;vertical-align:middle;background:${col.bg};border-color:${col.ink}"></span>`;
}

// --- Расписание ---------------------------------------------------------------

// Чистый расчёт расписания: дни -> сессии -> дорожки -> строки (учёт гибкой разминки).
// Используется и отрисовкой, и экспортом (Excel).
function buildScheduleData() {
  const days = [];
  competition.days.forEach((day) => {
    const sessionsWithItems = (day.sessions || []).filter((s) => competition.items.some((it) => it.sessionId === s.id));
    if (!sessionsWithItems.length) return;

    const sessions = [];
    sessionsWithItems.forEach((session) => {
      const sessionItems = competition.items.filter((it) => it.sessionId === session.id);
      const startMin = timeToMinutes(session.start);
      const targetEndMin = session.targetEnd ? timeToMinutes(session.targetEnd) : null;
      const warnings = [];
      let sessionEndMin = startMin;

      const lanes = session.lanes.map((lane) => {
        let laneItems = sessionItems.filter((it) => it.laneId === lane.id).sort((a, b) => (a.order || 0) - (b.order || 0));
        if (targetEndMin != null) {
          const fit = fitWarmups(laneItems, startMin, targetEndMin, settings.warmupMinMin, settings.warmupMaxMin, ctx);
          if (!fit.feasible && fit.reason) warnings.push(`${lane.name}: ${fit.reason}`);
          laneItems = laneItems.map((it) => (it.type === 'warmup' && fit.warmupDurations.has(it.id))
            ? { ...it, durationMin: fit.warmupDurations.get(it.id) } : it);
        }
        const built = buildLaneSchedule(laneItems, startMin, ctx);
        sessionEndMin = Math.max(sessionEndMin, built.endMin);
        return { lane, built };
      });

      sessions.push({ session, startMin, sessionEndMin, warnings, lanes });
    });

    days.push({ day, sessions });
  });
  return days;
}

function renderSchedule() {
  el('schedule-title').textContent = competition.name ? `Расписание — ${competition.name}` : 'Расписание соревнования';
  const c = el('schedule-container');
  c.innerHTML = '';
  el('schedule-empty').style.display = competition.items.length ? 'none' : 'block';

  const usedDisciplines = new Set();
  let usedWarmup = false, usedActivity = false;

  buildScheduleData().forEach(({ day, sessions }) => {
    const dayEl = document.createElement('div');
    dayEl.className = 'day-block';
    const h3 = document.createElement('h3');
    h3.textContent = day.label;
    dayEl.appendChild(h3);

    sessions.forEach(({ session, startMin, sessionEndMin, warnings, lanes }) => {
      const block = document.createElement('div');
      block.className = 'session-block';

      const lanesGrid = document.createElement('div');
      lanesGrid.className = 'lanes-grid';
      lanesGrid.style.setProperty('--lane-count', lanes.length);

      lanes.forEach(({ lane, built }) => {
        const col = document.createElement('div');
        col.className = 'lane-col';
        const nm = document.createElement('div');
        nm.className = 'lane-name';
        nm.textContent = lane.name;
        col.appendChild(nm);

        built.rows.forEach((r) => {
          const it = r.item;
          if (it.type === 'stage') { const ev = eventOf(it.eventId); if (ev) usedDisciplines.add(ev.disciplineId); }
          if (it.type === 'warmup') usedWarmup = true;
          if (it.type === 'activity') usedActivity = true;

          const col2 = itemColor(it);
          const d = document.createElement('div');
          d.className = 'sched-item';
          d.style.background = col2.bg;
          d.style.borderLeftColor = col2.ink;

          const time = document.createElement('div');
          time.className = 't';
          time.textContent = `${r.beginTime}–${r.endTime}`;
          d.appendChild(time);

          const meta = document.createElement('div');
          meta.className = 'meta';
          meta.appendChild(metaMain(it));
          const dur = document.createElement('span');
          dur.className = 'dur';
          dur.textContent = formatDuration(r.durationSec);
          meta.appendChild(dur);
          d.appendChild(meta);
          col.appendChild(d);
        });

        const total = document.createElement('div');
        total.className = 'lane-total';
        total.textContent = `Итого дорожка: ${formatDuration(built.lengthSec)} · до ${minutesToTime(built.endMin)}`;
        col.appendChild(total);
        lanesGrid.appendChild(col);
      });

      const head = document.createElement('div');
      head.className = 'session-head';
      const left = document.createElement('div');
      left.innerHTML = `<strong>${session.name}</strong> · начало ${session.start}`
        + (session.targetEnd ? ` · цель ${session.targetEnd}` : '')
        + ` · длина ${formatDuration((sessionEndMin - startMin) * 60)} · окончание ${minutesToTime(sessionEndMin)}`;
      head.appendChild(left);
      if (warnings.length) {
        const w = document.createElement('div');
        w.className = 'warn';
        w.textContent = '⚠ ' + warnings.join(' | ');
        head.appendChild(w);
      }
      block.appendChild(head);
      block.appendChild(lanesGrid);
      dayEl.appendChild(block);
    });

    c.appendChild(dayEl);
  });

  renderLegend(usedDisciplines, usedWarmup, usedActivity);
}

// Экспорт расписания в .xlsx (плоская таблица).
function exportExcel() {
  const header = ['День', 'Сессия', 'Дорожка', 'Начало', 'Окончание', 'Тип',
    'Дисциплина', 'Категория', 'Этап', 'Раундов', 'Участников', 'Длительность, мин'];
  const aoa = [header];
  buildScheduleData().forEach(({ day, sessions }) => {
    sessions.forEach(({ session, lanes }) => {
      lanes.forEach(({ lane, built }) => {
        built.rows.forEach((r) => {
          const it = r.item;
          let typeLabel = '', disc = '', cat = '', stage = '', rounds = '', participants = '';
          if (it.type === 'stage') {
            typeLabel = 'Этап';
            const ev = eventOf(it.eventId);
            const st = ev ? stageOf(ev, it.stageId) : null;
            if (ev) { disc = disciplineName(ev.disciplineId); cat = categoryName(ev.categoryId); }
            if (st) { stage = st.name; rounds = st.rounds; participants = st.participants; }
          } else if (it.type === 'warmup') {
            typeLabel = 'Разминка';
            if (it.refDisciplineId) disc = disciplineName(it.refDisciplineId);
          } else {
            typeLabel = 'Мероприятие';
            stage = it.title || '';
          }
          aoa.push([day.label, session.name, lane.name, r.beginTime, r.endTime, typeLabel,
            disc, cat, stage, rounds, participants, Math.round(r.durationSec / 60)]);
        });
      });
    });
  });

  if (aoa.length === 1) { alert('Нет элементов расписания для экспорта.'); return; }
  const bytes = buildXlsx('Расписание', aoa);
  downloadBytes(bytes, `raspisanie-${new Date().toISOString().slice(0, 10)}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

function metaMain(it) {
  const wrap = document.createElement('span');
  if (it.type === 'stage') {
    const ev = eventOf(it.eventId);
    const st = ev ? stageOf(ev, it.stageId) : null;
    if (ev && st) {
      const disc = disciplineById(ev.disciplineId);
      wrap.innerHTML = `<strong style="color:${disc ? disc.color.ink : 'inherit'}">${disciplineName(ev.disciplineId)}</strong> `
        + `<span class="badge badge-cat">${categoryName(ev.categoryId)}</span> `
        + `<span class="badge badge-stage">${st.name}</span>`;
    } else {
      wrap.textContent = '(удалённый вид/этап)';
    }
  } else if (it.type === 'warmup') {
    wrap.innerHTML = `<strong>Разминка</strong>` + (it.refDisciplineId ? ` <span class="badge badge-cat">${disciplineName(it.refDisciplineId)}</span>` : '');
  } else {
    wrap.innerHTML = `<strong>${it.title || 'Мероприятие'}</strong>`;
  }
  return wrap;
}

function renderLegend(usedDisciplines, usedWarmup, usedActivity) {
  const c = el('schedule-legend');
  c.innerHTML = '';
  if (!usedDisciplines.size && !usedWarmup && !usedActivity) return;
  const add = (label, col) => {
    const item = document.createElement('span');
    item.className = 'legend-item';
    item.innerHTML = `<span class="legend-swatch" style="background:${col.bg};border-color:${col.ink}"></span>${label}`;
    c.appendChild(item);
  };
  DISCIPLINES.filter((d) => usedDisciplines.has(d.id)).forEach((d) => add(d.name, d.color));
  if (usedWarmup) add('Разминка', ITEM_TYPE_STYLE.warmup);
  if (usedActivity) add('Мероприятие', ITEM_TYPE_STYLE.activity);
}

function initScheduleActions() {
  el('btn-print').addEventListener('click', () => window.print());
  el('btn-excel').addEventListener('click', exportExcel);
  el('btn-export').addEventListener('click', () => exportConfig(settings, competition, history));
  el('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedConfig(reader.result);
        settings = imported.settings;
        competition = imported.competition;
        history = imported.history;
        saveSettings(settings); saveCompetition(competition); saveHistory(history);
        el('comp-name').value = competition.name || '';
        renderSettings(); renderObserved(); renderHistory();
        refreshAll();
        alert('Конфигурация импортирована.');
      } catch (err) {
        alert('Не удалось импортировать файл: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

// --- Факты --------------------------------------------------------------------

function initFacts() {
  fillSelect(el('fact-discipline'), DISCIPLINES);
  fillSelect(el('fact-category'), CATEGORIES);
  el('fact-date').value = new Date().toISOString().slice(0, 10);

  const preview = () => {
    const rounds = Number(el('fact-rounds').value), participants = Number(el('fact-participants').value);
    const min = Number(el('fact-diving-min').value);
    const dives = rounds * participants;
    el('fact-preview').textContent = (dives > 0 && min > 0)
      ? `Среднее по факту: ${(min * 60 / dives).toFixed(1)} сек/прыжок` : '';
  };
  ['fact-rounds', 'fact-participants', 'fact-diving-min'].forEach((id) => el(id).addEventListener('input', preview));
  preview();

  el('btn-add-fact').addEventListener('click', () => {
    history.push({
      id: genId('h'),
      date: el('fact-date').value,
      disciplineId: el('fact-discipline').value,
      categoryId: el('fact-category').value,
      rounds: Math.max(1, Number(el('fact-rounds').value) || 1),
      participants: Math.max(1, Number(el('fact-participants').value) || 1),
      actualDivingSec: Math.max(0, Number(el('fact-diving-min').value) || 0) * 60,
    });
    saveHistory(history);
    renderHistory(); renderObserved();
  });
}

function renderObserved() {
  const obs = observedDiveTimes(history);
  const tbody = el('observed-tbody');
  tbody.innerHTML = '';
  DISCIPLINES.forEach((d) => {
    const o = obs[d.id];
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${d.name}</td><td>${diveTimeOf(d.id)}</td>`
      + `<td>${o ? o.meanSec.toFixed(1) : '—'}</td><td>${o ? o.n : 0}</td><td></td>`;
    const cell = tr.children[4];
    if (o) {
      cell.appendChild(makeBtn('Применить', () => {
        settings.diveTimes[d.id] = Math.round(o.meanSec);
        saveSettings(settings);
        renderSettings(); renderObserved(); renderSchedule();
      }, 'secondary'));
    }
    tbody.appendChild(tr);
  });
}

function renderHistory() {
  const tbody = el('history-tbody');
  tbody.innerHTML = '';
  el('history-empty').style.display = history.length ? 'none' : 'block';
  history.slice().reverse().forEach((h) => {
    const dives = (h.rounds || 0) * (h.participants || 0);
    const per = dives > 0 ? (h.actualDivingSec / dives).toFixed(1) : '—';
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${h.date || ''}</td><td>${disciplineName(h.disciplineId)}</td>`
      + `<td>${categoryName(h.categoryId)}</td><td>${h.rounds} × ${h.participants}</td>`
      + `<td>${Math.round(h.actualDivingSec / 60)}</td><td>${per} сек</td><td></td>`;
    tr.children[6].appendChild(makeBtn('Удалить', () => {
      history = history.filter((x) => x.id !== h.id);
      saveHistory(history); renderHistory(); renderObserved();
    }, 'danger'));
    tbody.appendChild(tr);
  });
}

// --- Настройки ----------------------------------------------------------------

function renderSettings() {
  el('set-warmup-default').value = settings.warmupDefaultMin;
  el('set-warmup-min').value = settings.warmupMinMin;
  el('set-warmup-max').value = settings.warmupMaxMin;
  el('set-activity-duration').value = settings.activityDurationMin;
  el('set-session-start').value = settings.sessionStart;

  const tbody = el('settings-dive-tbody');
  tbody.innerHTML = '';
  DISCIPLINES.forEach((d) => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.innerHTML = `<span class="legend-swatch" style="display:inline-block;vertical-align:middle;background:${d.color.bg};border-color:${d.color.ink}"></span> ${d.name}`;
    const td2 = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'number'; input.min = '0'; input.step = '1';
    input.value = settings.diveTimes[d.id] ?? DEFAULTS.diveTimeSec;
    input.addEventListener('input', () => {
      settings.diveTimes[d.id] = Math.max(0, Number(input.value) || 0);
      saveSettings(settings);
      renderSchedule();
    });
    td2.appendChild(input);
    tr.appendChild(td1); tr.appendChild(td2);
    tbody.appendChild(tr);
  });
}

function initSettingsForm() {
  const bind = (id, key) => el(id).addEventListener('input', () => {
    settings[key] = Math.max(0, Number(el(id).value) || 0);
    saveSettings(settings);
  });
  bind('set-warmup-default', 'warmupDefaultMin');
  bind('set-warmup-min', 'warmupMinMin');
  bind('set-warmup-max', 'warmupMaxMin');
  bind('set-activity-duration', 'activityDurationMin');
  el('set-session-start').addEventListener('change', () => {
    settings.sessionStart = el('set-session-start').value;
    saveSettings(settings);
  });
  el('btn-reset-settings').addEventListener('click', () => {
    if (!confirm('Сбросить настройки к значениям по умолчанию?')) return;
    settings = resetSettings();
    renderSettings(); renderSchedule();
  });
  renderSettings();
}

// --- Инициализация ------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  el('comp-name').value = competition.name || '';
  el('comp-name').addEventListener('input', (e) => { competition.name = e.target.value; saveCompetition(competition); renderSchedule(); });

  el('btn-add-day').addEventListener('click', () => {
    const laneId = genId('lane'), sessionId = genId('sess');
    competition.days.push({
      id: genId('day'), label: `День ${competition.days.length + 1}`,
      sessions: [{ id: sessionId, name: 'Сессия 1', start: settings.sessionStart, targetEnd: '',
        lanes: [{ id: laneId, name: 'Дорожка 1' }] }],
    });
    refreshAll();
  });
  el('btn-add-event').addEventListener('click', () => {
    competition.events.push({
      id: genId('ev'), disciplineId: DISCIPLINES[0].id, categoryId: CATEGORIES[0].id,
      stages: [{ id: genId('st'), name: STAGE_PRESETS[0], rounds: 6, participants: 10 }],
    });
    refreshAll();
  });

  initTabs();
  initItemForm();
  initScheduleActions();
  initFacts();
  initSettingsForm();

  renderStructure();
  renderEvents();
  populateItemForm();
  renderItems();
  renderObserved();
  renderHistory();
});

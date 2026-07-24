// UI: связка настроек, конструктора стартов и расписания.

let settings = loadSettings();
let competition = loadCompetition();

// Утилиты поиска имён по id.
const disciplineName = (id) => (DISCIPLINES.find((d) => d.id === id) || {}).name || id;
const categoryName = (id) => (CATEGORIES.find((c) => c.id === id) || {}).name || id;
const el = (id) => document.getElementById(id);

// Собирает объект старта с подставленным временем прыжка из настроек.
function enrichStart(s) {
  return {
    ...s,
    disciplineName: disciplineName(s.disciplineId),
    categoryName: categoryName(s.categoryId),
    diveTimeSec: settings.diveTimes[s.disciplineId] ?? DEFAULTS.diveTimeSec,
  };
}

// --- Вкладки ------------------------------------------------------------------

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => {
        p.classList.toggle('active', p.id === `tab-${tab}`);
      });
      if (tab === 'schedule') renderSchedule();
    });
  });
}

// --- Параметры соревнования ---------------------------------------------------

function initCompetitionParams() {
  el('comp-name').value = competition.name || '';
  el('comp-session-start').value = competition.sessionStart || settings.sessionStart;

  el('comp-name').addEventListener('input', (e) => {
    competition.name = e.target.value;
    saveCompetition(competition);
  });
  el('comp-session-start').addEventListener('change', (e) => {
    competition.sessionStart = e.target.value;
    saveCompetition(competition);
  });
}

// --- Форма добавления старта --------------------------------------------------

function fillSelect(select, items) {
  select.innerHTML = '';
  items.forEach((it) => {
    const opt = document.createElement('option');
    opt.value = it.id;
    opt.textContent = it.name;
    select.appendChild(opt);
  });
}

function updateStartPreview() {
  const rounds = Number(el('start-rounds').value);
  const participants = Number(el('start-participants').value);
  const warmupMin = Number(el('start-warmup').value);
  const diveTimeSec = settings.diveTimes[el('start-discipline').value] ?? DEFAULTS.diveTimeSec;
  const dur = calcStartDuration({ rounds, participants, diveTimeSec, warmupMin });
  el('start-preview').textContent = `Длительность: ${formatDuration(dur.totalSec)} (прыжки ${formatDuration(dur.divingSec)} + разминка ${formatDuration(dur.warmupSec)})`;
}

function validateWarmup(warmupMin) {
  const min = Number(settings.warmupMinMin);
  const max = Number(settings.warmupMaxMin);
  if (warmupMin < min) return `Разминка меньше минимума (${min} мин).`;
  if (warmupMin > max) return `Разминка больше максимума (${max} мин).`;
  return '';
}

function initStartForm() {
  fillSelect(el('start-discipline'), DISCIPLINES);
  fillSelect(el('start-category'), CATEGORIES);
  el('start-warmup').value = settings.warmupDefaultMin;

  ['start-discipline', 'start-rounds', 'start-participants', 'start-warmup'].forEach((id) => {
    el(id).addEventListener('input', () => {
      updateStartPreview();
      el('start-hint').textContent = validateWarmup(Number(el('start-warmup').value));
    });
  });
  updateStartPreview();

  el('btn-add-start').addEventListener('click', () => {
    const warmupMin = Number(el('start-warmup').value);
    const warn = validateWarmup(warmupMin);
    el('start-hint').textContent = warn;
    if (warn) return;

    competition.starts.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      disciplineId: el('start-discipline').value,
      categoryId: el('start-category').value,
      rounds: Math.max(1, Number(el('start-rounds').value) || 1),
      participants: Math.max(1, Number(el('start-participants').value) || 1),
      warmupMin,
    });
    saveCompetition(competition);
    renderStarts();
  });
}

// --- Таблица стартов ----------------------------------------------------------

function moveStart(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= competition.starts.length) return;
  const arr = competition.starts;
  [arr[index], arr[target]] = [arr[target], arr[index]];
  saveCompetition(competition);
  renderStarts();
}

function removeStart(index) {
  competition.starts.splice(index, 1);
  saveCompetition(competition);
  renderStarts();
}

function renderStarts() {
  const tbody = el('starts-tbody');
  tbody.innerHTML = '';
  const hasStarts = competition.starts.length > 0;
  el('starts-empty').style.display = hasStarts ? 'none' : 'block';
  el('starts-table').style.display = hasStarts ? 'table' : 'none';

  competition.starts.forEach((s, i) => {
    const rich = enrichStart(s);
    const dur = calcStartDuration(rich);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${rich.disciplineName}</td>
      <td>${rich.categoryName}</td>
      <td>${s.rounds}</td>
      <td>${s.participants}</td>
      <td>${s.warmupMin} мин</td>
      <td>${formatDuration(dur.totalSec)}</td>
      <td class="no-print"></td>
    `;
    const actions = tr.querySelector('td.no-print');
    actions.appendChild(makeBtn('↑', () => moveStart(i, -1)));
    actions.appendChild(makeBtn('↓', () => moveStart(i, 1)));
    actions.appendChild(makeBtn('Удалить', () => removeStart(i), 'danger'));
    tbody.appendChild(tr);
  });
}

function makeBtn(text, onClick, cls) {
  const b = document.createElement('button');
  b.textContent = text;
  b.className = 'row-btn' + (cls ? ' ' + cls : '');
  b.addEventListener('click', onClick);
  return b;
}

// --- Расписание ---------------------------------------------------------------

function renderSchedule() {
  const starts = competition.starts.map(enrichStart);
  const sessionStart = competition.sessionStart || settings.sessionStart;
  const result = buildSchedule(starts, sessionStart);

  el('schedule-title').textContent = competition.name
    ? `Расписание — ${competition.name}`
    : 'Расписание соревнования';

  const tbody = el('schedule-tbody');
  tbody.innerHTML = '';
  const has = result.rows.length > 0;
  el('schedule-empty').style.display = has ? 'none' : 'block';

  result.rows.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.beginTime}</td>
      <td>${r.warmupEndTime}</td>
      <td>${r.endTime}</td>
      <td>${r.disciplineName}</td>
      <td>${r.categoryName}</td>
      <td>${r.rounds} × ${r.participants}</td>
      <td>${formatDuration(r.totalSec)}</td>
    `;
    tbody.appendChild(tr);
  });

  el('schedule-total').textContent = has
    ? `Итого: ${formatDuration(result.totalSec)} · начало ${sessionStart} · окончание ${result.endTime}`
    : '';
}

function initScheduleActions() {
  el('btn-print').addEventListener('click', () => window.print());
  el('btn-export').addEventListener('click', () => exportConfig(settings, competition));

  el('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedConfig(reader.result);
        settings = imported.settings;
        competition = imported.competition;
        saveSettings(settings);
        saveCompetition(competition);
        // Полная перерисовка.
        initCompetitionParamsValues();
        renderStarts();
        renderSettings();
        renderSchedule();
        alert('Конфигурация импортирована.');
      } catch (err) {
        alert('Не удалось импортировать файл: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

// Обновляет значения полей параметров соревнования (после импорта).
function initCompetitionParamsValues() {
  el('comp-name').value = competition.name || '';
  el('comp-session-start').value = competition.sessionStart || settings.sessionStart;
}

// --- Настройки ----------------------------------------------------------------

function renderSettings() {
  el('set-warmup-default').value = settings.warmupDefaultMin;
  el('set-warmup-min').value = settings.warmupMinMin;
  el('set-warmup-max').value = settings.warmupMaxMin;
  el('set-session-start').value = settings.sessionStart;

  const tbody = el('settings-dive-tbody');
  tbody.innerHTML = '';
  DISCIPLINES.forEach((d) => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.textContent = d.name;
    const td2 = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.value = settings.diveTimes[d.id] ?? DEFAULTS.diveTimeSec;
    input.addEventListener('input', () => {
      settings.diveTimes[d.id] = Math.max(0, Number(input.value) || 0);
      saveSettings(settings);
      updateStartPreview();
    });
    td2.appendChild(input);
    tr.appendChild(td1);
    tr.appendChild(td2);
    tbody.appendChild(tr);
  });
}

function initSettingsForm() {
  const bind = (id, key) => {
    el(id).addEventListener('input', () => {
      settings[key] = Math.max(0, Number(el(id).value) || 0);
      saveSettings(settings);
    });
  };
  bind('set-warmup-default', 'warmupDefaultMin');
  bind('set-warmup-min', 'warmupMinMin');
  bind('set-warmup-max', 'warmupMaxMin');

  el('set-session-start').addEventListener('change', () => {
    settings.sessionStart = el('set-session-start').value;
    saveSettings(settings);
  });

  el('btn-reset-settings').addEventListener('click', () => {
    if (!confirm('Сбросить настройки к значениям по умолчанию?')) return;
    settings = resetSettings();
    renderSettings();
    el('start-warmup').value = settings.warmupDefaultMin;
    updateStartPreview();
  });

  renderSettings();
}

// --- Инициализация ------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initCompetitionParams();
  initStartForm();
  initSettingsForm();
  initScheduleActions();
  renderStarts();
});

/* ==========================================================================
   Monitoria & Atendimento — Cursos Técnicos
   Lógica da Aplicação (100% Estática — Pronta para GitHub Pages)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'monitoria_tecnico_entries_v1';
  const META_KEY = 'monitoria_tecnico_meta_v1';

  const DAYS = [
    { id: 0, short: 'Seg', full: 'Segunda-feira' },
    { id: 1, short: 'Ter', full: 'Terça-feira' },
    { id: 2, short: 'Qua', full: 'Quarta-feira' },
    { id: 3, short: 'Qui', full: 'Quinta-feira' },
    { id: 4, short: 'Sex', full: 'Sexta-feira' },
  ];

  // Faixas de 30 minutos: 13:30 às 18:00 (9 blocos)
  const SLOTS = [
    { id: 0, start: '13:30', end: '14:00' },
    { id: 1, start: '14:00', end: '14:30' },
    { id: 2, start: '14:30', end: '15:00' },
    { id: 3, start: '15:00', end: '15:30' },
    { id: 4, start: '15:30', end: '16:00' },
    { id: 5, start: '16:00', end: '16:30' },
    { id: 6, start: '16:30', end: '17:00' },
    { id: 7, start: '17:00', end: '17:30' },
    { id: 8, start: '17:30', end: '18:00' },
  ];

  const COURSES = ['Administração', 'Agropecuária', 'Edificações', 'Teatro'];
  const YEARS = ['1º Ano', '2º Ano', '3º Ano'];

  // Estado da aplicação
  const state = {
    entries: [],
    meta: {
      school: 'IFTO — Campus Gurupi • Cursos Técnicos Integrados',
      title: 'Horário de Monitoria e Atendimento ao Estudante',
      period: '1º Semestre • 2026 | Contraturno (13:30 às 18:00)',
      footer: 'Atendimento presencial gratuito para alunos do 1º, 2º e 3º ano. Traga suas dúvidas e materiais!',
    },
    // Estado do formulário do professor
    editingId: null,
    selectedCourses: new Set(),
    selectedYears: new Set(),
    selectedSlots: new Set(), // chaves no formato "dayId-slotId"
    isDragging: false,
    dragMode: 'select', // 'select' | 'deselect'
    // Filtros da coordenação
    filterCourse: 'Todos',
    filterYear: 'Todos',
    viewMode: 'grid', // 'grid' | 'cards' | 'turmas'
    showEmptyTurmas: false,
    manageSearch: '',
    // Envio pendente via URL (?envio=...)
    pendingUrlEntry: null,
    lastSavedEntry: null,
  };

  /* ========================================================================
     UTILITÁRIOS
     ======================================================================== */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function uid() {
    return 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Base64 seguro para UTF-8 (acentos em português)
  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodePayload(str) {
    let b64 = str.trim().replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function loadStorage() {
    try {
      const rawEntries = localStorage.getItem(STORAGE_KEY);
      if (rawEntries) {
        const parsed = JSON.parse(rawEntries);
        if (Array.isArray(parsed)) state.entries = parsed;
      }
      const rawMeta = localStorage.getItem(META_KEY);
      if (rawMeta) {
        state.meta = { ...state.meta, ...JSON.parse(rawMeta) };
      }
    } catch (err) {
      console.warn('Erro ao ler armazenamento local:', err);
    }
  }

  function saveEntries() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
    $('#nav-entry-count').textContent = state.entries.length;
  }

  function saveMeta() {
    localStorage.setItem(META_KEY, JSON.stringify(state.meta));
  }

  // Agrupa slots contíguos por dia: ex. ["0-0", "0-1"] -> [{ day: 0, startSlot: 0, endSlot: 1, start: '13:30', end: '14:30' }]
  function groupSlotsToSessions(slotKeys) {
    const byDay = new Map();
    slotKeys.forEach((key) => {
      const [d, s] = key.split('-').map(Number);
      if (Number.isNaN(d) || Number.isNaN(s)) return;
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(s);
    });

    const sessions = [];
    Array.from(byDay.keys())
      .sort((a, b) => a - b)
      .forEach((day) => {
        const sorted = Array.from(new Set(byDay.get(day))).sort((a, b) => a - b);
        let runStart = sorted[0];
        let prev = sorted[0];
        for (let i = 1; i <= sorted.length; i++) {
          const curr = sorted[i];
          if (curr !== prev + 1) {
            sessions.push({
              day,
              startSlot: runStart,
              endSlot: prev,
              start: SLOTS[runStart].start,
              end: SLOTS[prev].end,
              count: prev - runStart + 1,
            });
            runStart = curr;
          }
          prev = curr;
        }
      });

    return sessions;
  }

  function formatHours(slotCount) {
    const totalMinutes = slotCount * 30;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h === 0 && m === 0) return '0h';
    if (m === 0) return `${h}h`;
    if (h === 0) return `${m}min`;
    return `${h}h${m}`;
  }

  function formatYears(years) {
    if (!years || years.length === 0) return '';
    if (years.length === YEARS.length) return '1º, 2º e 3º Ano';
    return years.join(', ');
  }

  function formatCourses(courses) {
    if (!courses || courses.length === 0) return '';
    if (courses.length === COURSES.length) return 'Todos os cursos';
    return courses.join(', ');
  }

  function getThemeClass(courses) {
    if (state.filterCourse !== 'Todos') {
      return courseToTheme(state.filterCourse);
    }
    if (!courses || courses.length !== 1) return 'theme-multi';
    return courseToTheme(courses[0]);
  }

  function courseToTheme(course) {
    switch (course) {
      case 'Administração': return 'theme-adm';
      case 'Agropecuária': return 'theme-agro';
      case 'Edificações': return 'theme-edif';
      case 'Teatro': return 'theme-teatro';
      default: return 'theme-multi';
    }
  }

  function courseToMiniClass(course) {
    switch (course) {
      case 'Administração': return 'mini-adm';
      case 'Agropecuária': return 'mini-agro';
      case 'Edificações': return 'mini-edif';
      case 'Teatro': return 'mini-teatro';
      default: return 'mini-gray';
    }
  }

  function buildShareUrl(entry) {
    const base = window.location.href.split('?')[0].split('#')[0];
    const encoded = encodePayload(entry);
    return `${base}?envio=${encoded}`;
  }

  /* ========================================================================
     NAVEGAÇÃO POR ABAS
     ======================================================================== */
  function switchTab(tabName) {
    $$('.nav-tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $$('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${tabName}`);
    });
    if (tabName === 'coordenador') {
      renderCoordinatorView();
    }
  }

  /* ========================================================================
     ÁREA DO PROFESSOR — GRADE CLICÁVEL E FORMULÁRIO
     ======================================================================== */
  function buildSlotPicker() {
    const tbody = $('#slot-picker-body');
    tbody.innerHTML = '';

    SLOTS.forEach((slot) => {
      const tr = document.createElement('tr');
      const tdTime = document.createElement('td');
      tdTime.className = 'time-label';
      tdTime.textContent = `${slot.start} – ${slot.end}`;
      tr.appendChild(tdTime);

      DAYS.forEach((day) => {
        const td = document.createElement('td');
        const key = `${day.id}-${slot.id}`;
        const cell = document.createElement('div');
        cell.className = 'slot-cell';
        cell.dataset.key = key;
        cell.setAttribute('role', 'checkbox');
        cell.setAttribute('aria-checked', 'false');
        cell.setAttribute('aria-label', `${day.full} ${slot.start} às ${slot.end}`);
        cell.textContent = '✓';

        cell.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          state.isDragging = true;
          state.dragMode = state.selectedSlots.has(key) ? 'deselect' : 'select';
          applySlotSelection(key, state.dragMode === 'select');
        });

        cell.addEventListener('pointerenter', () => {
          if (!state.isDragging) return;
          applySlotSelection(key, state.dragMode === 'select');
        });

        td.appendChild(cell);
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    window.addEventListener('pointerup', () => {
      state.isDragging = false;
    });
  }

  function applySlotSelection(key, shouldSelect) {
    if (shouldSelect) {
      state.selectedSlots.add(key);
    } else {
      state.selectedSlots.delete(key);
    }
    syncSlotPickerUI();
  }

  function syncSlotPickerUI() {
    $$('#slot-picker-body .slot-cell').forEach((cell) => {
      const isSelected = state.selectedSlots.has(cell.dataset.key);
      cell.classList.toggle('selected', isSelected);
      cell.setAttribute('aria-checked', String(isSelected));
    });
    renderSelectionSummary();
  }

  function renderSelectionSummary() {
    const count = state.selectedSlots.size;
    $('#selected-hours-badge').textContent = `${formatHours(count)} selecionadas`;
    const container = $('#selected-summary-pills');

    if (count === 0) {
      container.innerHTML = '<span class="muted-text">Nenhum horário marcado ainda. Clique ou arraste na grade acima.</span>';
      return;
    }

    const sessions = groupSlotsToSessions(Array.from(state.selectedSlots));
    container.innerHTML = sessions
      .map(
        (s) =>
          `<span class="summary-pill">${DAYS[s.day].short}: ${s.start} – ${s.end}</span>`
      )
      .join('');
  }

  function syncChipUI() {
    $$('#courses-chips .chip').forEach((chip) => {
      chip.classList.toggle('selected', state.selectedCourses.has(chip.dataset.course));
    });
    $$('#years-chips .chip').forEach((chip) => {
      chip.classList.toggle('selected', state.selectedYears.has(chip.dataset.year));
    });

    $('#btn-toggle-all-courses').textContent =
      state.selectedCourses.size === COURSES.length ? 'Desmarcar todos' : 'Marcar todos';
    $('#btn-toggle-all-years').textContent =
      state.selectedYears.size === YEARS.length ? 'Desmarcar todos' : 'Marcar todos';
  }

  function resetTeacherForm() {
    state.editingId = null;
    $('#teacher-form').reset();
    state.selectedCourses.clear();
    state.selectedYears.clear();
    state.selectedSlots.clear();
    syncChipUI();
    syncSlotPickerUI();
    $('#editing-indicator').classList.add('hidden');
    $('#btn-submit-label').textContent = 'Salvar e Enviar para Coordenação';
  }

  function loadEntryIntoForm(entry) {
    state.editingId = entry.id;
    $('#prof-name').value = entry.professor;
    $('#prof-subject').value = entry.subject;
    $('#prof-room').value = entry.room;
    $('#prof-type').value = entry.type || 'Monitoria';
    $('#prof-notes').value = entry.notes || '';

    state.selectedCourses = new Set(entry.courses || []);
    state.selectedYears = new Set(entry.years || []);
    state.selectedSlots = new Set(entry.slots || []);

    syncChipUI();
    syncSlotPickerUI();
    $('#editing-indicator').classList.remove('hidden');
    $('#btn-submit-label').textContent = 'Atualizar Horário';
    switchTab('professor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleTeacherSubmit(e) {
    e.preventDefault();

    const professor = $('#prof-name').value.trim();
    const subject = $('#prof-subject').value.trim();
    const room = $('#prof-room').value.trim();
    const type = $('#prof-type').value;
    const notes = $('#prof-notes').value.trim();

    if (!professor) {
      showToast('Informe o nome do(a) professor(a).');
      $('#prof-name').focus();
      return;
    }
    if (!subject) {
      showToast('Informe a disciplina ou componente.');
      $('#prof-subject').focus();
      return;
    }
    if (!room) {
      showToast('Informe a sala ou local do atendimento.');
      $('#prof-room').focus();
      return;
    }
    if (state.selectedCourses.size === 0) {
      showToast('Selecione pelo menos um curso técnico.');
      return;
    }
    if (state.selectedYears.size === 0) {
      showToast('Selecione pelo menos um ano (1º, 2º ou 3º).');
      return;
    }
    if (state.selectedSlots.size === 0) {
      showToast('Marque pelo menos um horário na grade (13:30 às 18:00).');
      return;
    }

    const entry = {
      id: state.editingId || uid(),
      professor,
      subject,
      room,
      type,
      notes,
      courses: COURSES.filter((c) => state.selectedCourses.has(c)),
      years: YEARS.filter((y) => state.selectedYears.has(y)),
      slots: Array.from(state.selectedSlots).sort(),
      updatedAt: new Date().toISOString(),
    };

    const existingIdx = state.entries.findIndex((item) => item.id === entry.id);
    const wasEditing = existingIdx >= 0;
    if (wasEditing) {
      state.entries[existingIdx] = entry;
    } else {
      state.entries.push(entry);
    }

    saveEntries();
    state.lastSavedEntry = entry;
    resetTeacherForm();
    openShareModal(entry, wasEditing);
  }

  function openShareModal(entry, wasEditing) {
    const sessions = groupSlotsToSessions(entry.slots);
    const scheduleLines = sessions.map(
      (s) => `${DAYS[s.day].short} (${s.start}–${s.end})`
    );
    const shareUrl = buildShareUrl(entry);

    $('#share-modal-title').textContent = wasEditing
      ? 'Horário atualizado com sucesso!'
      : 'Horário salvo com sucesso!';

    $('#share-preview-box').innerHTML = `
      <strong>${escapeHtml(entry.professor)}</strong> — ${escapeHtml(entry.subject)} (${escapeHtml(entry.type)})<br />
      <strong>Turmas:</strong> ${escapeHtml(formatYears(entry.years))} • ${escapeHtml(formatCourses(entry.courses))}<br />
      <strong>Local:</strong> ${escapeHtml(entry.room)}<br />
      <strong>Horários:</strong> ${escapeHtml(scheduleLines.join(' | '))}
    `;

    const waMessage = [
      `Olá! Segue meu horário de *${entry.type}*:`,
      `• *Professor(a):* ${entry.professor}`,
      `• *Disciplina:* ${entry.subject}`,
      `• *Turmas:* ${formatYears(entry.years)} — ${formatCourses(entry.courses)}`,
      `• *Local:* ${entry.room}`,
      `• *Horários:* ${scheduleLines.join(', ')}`,
      '',
      `Clique no link abaixo para importar automaticamente no quadro da coordenação:`,
      shareUrl,
    ].join('\n');

    $('#btn-share-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;
    $('#share-modal').classList.remove('hidden');
  }

  /* ========================================================================
     PAINEL DA COORDENAÇÃO — RENDERIZAÇÃO, CONFLITOS E FILTROS
     ======================================================================== */
  function detectRoomConflicts(entries) {
    const map = new Map(); // "day-slot|roomNorm" -> [entry, ...]
    entries.forEach((entry) => {
      const roomNorm = (entry.room || '').trim().toLowerCase();
      if (!roomNorm) return;
      (entry.slots || []).forEach((slotKey) => {
        const composite = `${slotKey}|${roomNorm}`;
        if (!map.has(composite)) map.set(composite, []);
        map.get(composite).push(entry);
      });
    });

    const conflicts = [];
    map.forEach((list, composite) => {
      if (list.length > 1) {
        const [slotKey] = composite.split('|');
        const [d, s] = slotKey.split('-').map(Number);
        const names = list.map((e) => `${e.professor} (${e.subject})`).join(' e ');
        conflicts.push({
          room: list[0].room,
          day: DAYS[d].full,
          time: `${SLOTS[s].start}–${SLOTS[s].end}`,
          names,
        });
      }
    });
    return conflicts;
  }

  function getFilteredEntries() {
    return state.entries.filter((entry) => {
      const matchCourse =
        state.filterCourse === 'Todos' || (entry.courses || []).includes(state.filterCourse);
      const matchYear =
        state.filterYear === 'Todos' || (entry.years || []).includes(state.filterYear);
      return matchCourse && matchYear;
    });
  }

  function renderCoordinatorView() {
    // Atualiza cabeçalho do poster
    $('#poster-school-display').textContent = state.meta.school;
    $('#poster-title-display').textContent = state.meta.title;
    $('#poster-period-display').textContent = state.meta.period;
    $('#poster-footer-display').textContent = state.meta.footer;

    const now = new Date();
    $('#poster-date-display').textContent = `Atualizado em ${now.toLocaleDateString('pt-BR')}`;

    const courseScope =
      state.filterCourse === 'Todos' ? 'Todos os Cursos' : `Curso: ${state.filterCourse}`;
    const yearScope =
      state.filterYear === 'Todos' ? '1º, 2º e 3º Ano' : state.filterYear;
    $('#poster-scope-badge').textContent = `${courseScope} • ${yearScope}`;

    // Estatísticas gerais
    const filtered = getFilteredEntries();
    let totalSlots = 0;
    let totalSessions = 0;
    filtered.forEach((e) => {
      totalSlots += (e.slots || []).length;
      totalSessions += groupSlotsToSessions(e.slots || []).length;
    });

    const conflicts = detectRoomConflicts(state.entries);
    $('#stat-teachers').textContent = filtered.length;
    $('#stat-sessions').textContent = totalSessions;
    $('#stat-hours').textContent = formatHours(totalSlots);
    $('#stat-conflicts').textContent = conflicts.length;

    const conflictCard = $('#stat-conflict-card');
    conflictCard.classList.toggle('has-conflict', conflicts.length > 0);

    const conflictAlert = $('#conflict-alert');
    if (conflicts.length > 0) {
      conflictAlert.classList.remove('hidden');
      $('#conflict-list').innerHTML = conflicts
        .slice(0, 8)
        .map(
          (c) =>
            `<li><strong>${escapeHtml(c.room)}</strong> — ${c.day} (${c.time}): ${escapeHtml(c.names)}</li>`
        )
        .join('');
    } else {
      conflictAlert.classList.add('hidden');
    }

    const isTurmasMode = state.viewMode === 'turmas';
    $('#single-poster-frame').classList.toggle('hidden', isTurmasMode);
    $('#turmas-posters-frame').classList.toggle('hidden', !isTurmasMode);
    $('#toggle-empty-turmas-wrap').classList.toggle('hidden', !isTurmasMode);

    if (isTurmasMode) {
      renderTurmasPosters();
    } else {
      renderPosterBody(filtered);
    }
    renderManageTable();
  }

  function buildWeeklyGridHTML(entries, forcedTheme = null) {
    const cellMap = new Map();
    entries.forEach((entry) => {
      const sessions = groupSlotsToSessions(entry.slots || []);
      sessions.forEach((session) => {
        const key = `${session.day}-${session.startSlot}`;
        if (!cellMap.has(key)) cellMap.set(key, []);
        cellMap.get(key).push({ entry, session });
      });
    });

    let html = `
      <div class="poster-table-wrap">
        <table class="poster-table">
          <thead>
            <tr>
              <th>Início</th>
              ${DAYS.map((d) => `<th>${d.full}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
    `;

    SLOTS.forEach((slot) => {
      html += `<tr>`;
      html += `<td class="poster-time">${slot.start}<br /><span style="font-weight:500;color:#64748b;font-size:0.7rem;">${slot.end}</span></td>`;

      DAYS.forEach((day) => {
        const items = cellMap.get(`${day.id}-${slot.id}`) || [];
        if (items.length === 0) {
          html += `<td></td>`;
        } else {
          const cards = items
            .map(({ entry, session }) => createEventCardHTML(entry, session, forcedTheme))
            .join('');
          html += `<td><div class="poster-cell-stack">${cards}</div></td>`;
        }
      });

      html += `</tr>`;
    });

    html += `</tbody></table></div>`;
    return html;
  }

  function renderTurmasPosters() {
    const container = $('#turmas-posters-container');
    const coursesToShow = state.filterCourse === 'Todos' ? COURSES : [state.filterCourse];
    const yearsToShow = state.filterYear === 'Todos' ? YEARS : [state.filterYear];
    const dateStr = `Atualizado em ${new Date().toLocaleDateString('pt-BR')}`;

    const turmas = [];
    coursesToShow.forEach((course) => {
      yearsToShow.forEach((year) => {
        const entries = state.entries.filter(
          (e) => (e.courses || []).includes(course) && (e.years || []).includes(year)
        );
        if (entries.length > 0 || state.showEmptyTurmas) {
          turmas.push({ course, year, entries });
        }
      });
    });

    if (turmas.length === 0) {
      container.innerHTML = `
        <div class="poster">
          <div class="empty-poster">
            <h3>Nenhum quadro de turma disponível ainda</h3>
            <p>Cadastre horários, clique em <strong>"Carregar Exemplo"</strong> ou marque <strong>"Mostrar turmas vazias"</strong> acima para visualizar os 12 quadros.</p>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = turmas
      .map((t, idx) => {
        const posterId = `turma-poster-${idx}`;
        const turmaTitle = `${t.year} — ${t.course}`;
        const slug = `${t.year}-${t.course}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-');
        const bodyHtml =
          t.entries.length === 0
            ? `<div class="empty-poster" style="padding:28px 16px;"><p>Nenhum horário de monitoria ou atendimento cadastrado para <strong>${escapeHtml(turmaTitle)}</strong>.</p></div>`
            : buildWeeklyGridHTML(t.entries, courseToTheme(t.course));

        return `
          <div class="turma-poster-wrapper">
            <div class="turma-poster-bar no-print">
              <span class="turma-poster-label">Quadro de Aviso: ${escapeHtml(turmaTitle)} (${t.entries.length} professor(es))</span>
              <button type="button" class="btn btn-success btn-sm" data-export-turma-id="${posterId}" data-export-turma-slug="${slug}">
                Baixar PNG — ${escapeHtml(turmaTitle)}
              </button>
            </div>
            <article id="${posterId}" class="poster">
              <header class="poster-header">
                <div class="poster-header-top">
                  <div>
                    <p class="poster-school">${escapeHtml(state.meta.school)}</p>
                    <h2 class="poster-title">${escapeHtml(state.meta.title)}</h2>
                    <p class="poster-period">${escapeHtml(state.meta.period)}</p>
                  </div>
                  <div class="turma-highlight-tag">
                    ${escapeHtml(turmaTitle.toUpperCase())}
                  </div>
                </div>
              </header>
              <div class="poster-body">
                ${bodyHtml}
              </div>
              <footer class="poster-footer">
                <span>${escapeHtml(state.meta.footer)}</span>
                <span class="poster-generated-at">${dateStr}</span>
              </footer>
            </article>
          </div>
        `;
      })
      .join('');
  }

  function createEventCardHTML(entry, session, forcedTheme = null) {
    const theme = forcedTheme || getThemeClass(entry.courses);
    const courseLabel =
      entry.courses.length === COURSES.length
        ? 'Todos os cursos'
        : entry.courses.join(' • ');
    const yearLabel = formatYears(entry.years);

    const turmaTags = forcedTheme
      ? ''
      : `<span class="event-tag">${escapeHtml(yearLabel)}</span><span class="event-tag">${escapeHtml(courseLabel)}</span>`;

    return `
      <div class="event-card ${theme}">
        <div class="event-top">
          <span class="event-subject">${escapeHtml(entry.subject)}</span>
          <span class="event-time-tag">${session.start}–${session.end}</span>
        </div>
        <div class="event-prof">${escapeHtml(entry.professor)}</div>
        <div class="event-meta">
          ${turmaTags}
          <span class="event-tag">📍 ${escapeHtml(entry.room)}</span>
          <span class="event-tag">${escapeHtml(entry.type)}</span>
        </div>
        ${entry.notes ? `<div class="event-note">${escapeHtml(entry.notes)}</div>` : ''}
      </div>
    `;
  }

  function renderPosterBody(entries) {
    const body = $('#poster-body');

    if (entries.length === 0) {
      body.innerHTML = `
        <div class="empty-poster">
          <h3>Nenhum horário encontrado para este filtro</h3>
          <p>Cadastre horários na aba <strong>"Sou Professor"</strong>, importe envios ou clique em <strong>"Carregar Exemplo"</strong> acima para visualizar o modelo completo.</p>
        </div>
      `;
      return;
    }

    if (state.viewMode === 'cards') {
      renderDayCardsPoster(body, entries);
    } else {
      renderWeeklyGridPoster(body, entries);
    }
  }

  function renderWeeklyGridPoster(container, entries) {
    container.innerHTML = buildWeeklyGridHTML(entries);
  }

  function renderDayCardsPoster(container, entries) {
    const byDay = DAYS.map(() => []);
    entries.forEach((entry) => {
      const sessions = groupSlotsToSessions(entry.slots || []);
      sessions.forEach((session) => {
        byDay[session.day].push({ entry, session });
      });
    });

    byDay.forEach((list) => {
      list.sort((a, b) => a.session.startSlot - b.session.startSlot);
    });

    const cols = DAYS.map((day, idx) => {
      const items = byDay[idx];
      const content =
        items.length === 0
          ? `<div class="empty-day">Sem atendimentos</div>`
          : items.map(({ entry, session }) => createEventCardHTML(entry, session)).join('');

      return `
        <div class="day-column">
          <div class="day-column-header">${day.full}</div>
          <div class="day-column-body">${content}</div>
        </div>
      `;
    }).join('');

    container.innerHTML = `<div class="day-cards-grid">${cols}</div>`;
  }

  function renderManageTable() {
    const tbody = $('#manage-tbody');
    const q = state.manageSearch.trim().toLowerCase();

    const list = state.entries.filter((e) => {
      if (!q) return true;
      return (
        e.professor.toLowerCase().includes(q) ||
        e.subject.toLowerCase().includes(q) ||
        e.room.toLowerCase().includes(q)
      );
    });

    $('#manage-count').textContent = state.entries.length;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center;color:#64748b;padding:24px;">
            Nenhum professor cadastrado ainda.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list
      .map((entry) => {
        const sessions = groupSlotsToSessions(entry.slots || []);
        const timesHtml = sessions
          .map((s) => `<span class="mini-badge mini-gray">${DAYS[s.day].short} ${s.start}–${s.end}</span>`)
          .join('');
        const coursesHtml = (entry.courses || [])
          .map((c) => `<span class="mini-badge ${courseToMiniClass(c)}">${escapeHtml(c)}</span>`)
          .join('');

        return `
          <tr>
            <td><strong>${escapeHtml(entry.professor)}</strong></td>
            <td>
              <div>${escapeHtml(entry.subject)}</div>
              <span class="mini-badge mini-gray">${escapeHtml(entry.type)}</span>
            </td>
            <td>
              <div>${coursesHtml}</div>
              <div style="font-size:0.78rem;color:#475569;margin-top:2px;">${escapeHtml(formatYears(entry.years))}</div>
            </td>
            <td>${escapeHtml(entry.room)}</td>
            <td>${timesHtml}</td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-edit-id="${entry.id}">Editar</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-delete-id="${entry.id}">Excluir</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  /* ========================================================================
     IMPORTAÇÃO & EXPORTAÇÃO (PNG, PDF, CSV, JSON, LINK)
     ======================================================================== */
  function upsertEntries(incomingList) {
    let added = 0;
    let updated = 0;

    incomingList.forEach((raw) => {
      if (!raw || !raw.professor || !raw.subject || !Array.isArray(raw.slots)) return;
      const entry = {
        id: raw.id || uid(),
        professor: String(raw.professor).trim(),
        subject: String(raw.subject).trim(),
        room: String(raw.room || 'A definir').trim(),
        type: String(raw.type || 'Monitoria'),
        notes: String(raw.notes || ''),
        courses: Array.isArray(raw.courses) ? raw.courses : [],
        years: Array.isArray(raw.years) ? raw.years : [],
        slots: raw.slots,
        updatedAt: raw.updatedAt || new Date().toISOString(),
      };

      const idx = state.entries.findIndex((e) => e.id === entry.id);
      if (idx >= 0) {
        state.entries[idx] = entry;
        updated++;
      } else {
        state.entries.push(entry);
        added++;
      }
    });

    if (added + updated > 0) {
      saveEntries();
      renderCoordinatorView();
    }
    return { added, updated };
  }

  function parseImportText(text) {
    const trimmed = text.trim();
    if (!trimmed) throw new Error('Cole um link ou código JSON.');

    // Tenta extrair ?envio=... de um link
    const match = trimmed.match(/[?&]envio=([A-Za-z0-9\-_]+)/);
    if (match) {
      const obj = decodePayload(match[1]);
      return Array.isArray(obj) ? obj : [obj];
    }

    // Tenta JSON puro
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed.entries)) return parsed.entries;
      return [parsed];
    }

    // Tenta base64 direto
    const obj = decodePayload(trimmed);
    return Array.isArray(obj) ? obj : [obj];
  }

  function checkUrlForIncomingEntry() {
    const params = new URLSearchParams(window.location.search);
    const envio = params.get('envio');
    if (!envio) return;

    try {
      const entry = decodePayload(envio);
      if (!entry || !entry.professor || !Array.isArray(entry.slots)) return;
      state.pendingUrlEntry = entry;
      const sessions = groupSlotsToSessions(entry.slots);
      const summary = `${entry.professor} — ${entry.subject} (${formatYears(entry.years)} • ${formatCourses(entry.courses)}) • ${sessions.map((s) => `${DAYS[s.day].short} ${s.start}–${s.end}`).join(', ')}`;
      $('#import-banner-summary').textContent = summary;
      $('#import-banner').classList.remove('hidden');
      switchTab('coordenador');
    } catch (err) {
      console.warn('Link de envio inválido:', err);
    }
  }

  async function exportElementAsPNG(el, filename, triggerBtn = null) {
    if (typeof window.html2canvas !== 'function') {
      showToast('Aguarde o carregamento da biblioteca de imagem ou use "Gerar PDF".');
      return;
    }

    const originalText = triggerBtn ? triggerBtn.innerHTML : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = 'Gerando imagem...';
    }

    try {
      const canvas = await window.html2canvas(el, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });

      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Imagem PNG baixada em alta resolução!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível gerar a imagem. Use "Gerar PDF / Imprimir".');
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.innerHTML = originalText;
      }
    }
  }

  async function exportPosterAsPNG() {
    const btn = $('#btn-export-png');
    if (state.viewMode === 'turmas') {
      const posters = $$('#turmas-posters-container .poster[id^="turma-poster-"]');
      if (posters.length === 0) {
        showToast('Nenhum quadro de turma para exportar.');
        return;
      }
      const originalText = btn.innerHTML;
      btn.disabled = true;
      for (let i = 0; i < posters.length; i++) {
        btn.textContent = `Gerando ${i + 1}/${posters.length}...`;
        const slugBtn = document.querySelector(`[data-export-turma-id="${posters[i].id}"]`);
        const slug = slugBtn ? slugBtn.dataset.exportTurmaSlug : `turma-${i + 1}`;
        await exportElementAsPNG(posters[i], `quadro-monitoria-${slug}.png`);
        await new Promise((r) => setTimeout(r, 250));
      }
      btn.disabled = false;
      btn.innerHTML = originalText;
      showToast(`${posters.length} imagens PNG baixadas (uma por turma)!`);
      return;
    }

    const scopeSlug =
      state.filterCourse === 'Todos'
        ? 'todos-cursos'
        : state.filterCourse
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    await exportElementAsPNG($('#schedule-poster'), `horario-monitoria-${scopeSlug}.png`, btn);
  }

  function exportCSV() {
    const filtered = getFilteredEntries();
    if (filtered.length === 0) {
      showToast('Não há horários para exportar.');
      return;
    }

    const header = ['Dia', 'Início', 'Fim', 'Professor', 'Disciplina', 'Modalidade', 'Cursos', 'Anos', 'Local', 'Observação'];
    const rows = [];

    filtered.forEach((entry) => {
      const sessions = groupSlotsToSessions(entry.slots || []);
      sessions.forEach((s) => {
        rows.push([
          DAYS[s.day].full,
          s.start,
          s.end,
          entry.professor,
          entry.subject,
          entry.type,
          entry.courses.join(' / '),
          entry.years.join(' / '),
          entry.room,
          entry.notes || '',
        ]);
      });
    });

    rows.sort((a, b) => {
      const dayDiff = DAYS.findIndex((d) => d.full === a[0]) - DAYS.findIndex((d) => d.full === b[0]);
      if (dayDiff !== 0) return dayDiff;
      return a[1].localeCompare(b[1]);
    });

    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvContent =
      '\uFEFF' +
      [header, ...rows].map((row) => row.map(csvEscape).join(';')).join('\r\n');

    downloadBlob(csvContent, 'horario-monitoria.csv', 'text/csv;charset=utf-8');
    showToast('Planilha CSV exportada (pronta para Excel)!');
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ========================================================================
     DADOS DE EXEMPLO (PARA TESTE E DEMONSTRAÇÃO IMEDIATA)
     ======================================================================== */
  function loadDemoData() {
    const demo = [
      {
        id: 'demo_1',
        professor: 'Prof. Mariana Costa',
        subject: 'Contabilidade e Gestão Financeira',
        room: 'Sala 04',
        type: 'Monitoria',
        notes: 'Trazer calculadora científica',
        courses: ['Administração'],
        years: ['2º Ano', '3º Ano'],
        slots: ['0-0', '0-1', '0-2', '2-4', '2-5'],
      },
      {
        id: 'demo_2',
        professor: 'Prof. Ricardo Mendes',
        subject: 'Zootecnia e Manejo de Solos',
        room: 'Lab. Agropecuária',
        type: 'Atendimento',
        notes: '',
        courses: ['Agropecuária'],
        years: ['1º Ano', '2º Ano', '3º Ano'],
        slots: ['1-0', '1-1', '1-2', '3-4', '3-5', '3-6'],
      },
      {
        id: 'demo_3',
        professor: 'Prof.ª Juliana Rocha',
        subject: 'Desenho Técnico e AutoCAD',
        room: 'Lab. Informática 02',
        type: 'Monitoria',
        notes: 'Apoio para projetos práticos',
        courses: ['Edificações'],
        years: ['1º Ano', '2º Ano'],
        slots: ['0-4', '0-5', '0-6', '3-0', '3-1'],
      },
      {
        id: 'demo_4',
        professor: 'Prof. André Vasconcelos',
        subject: 'Expressão Corporal e Dramaturgia',
        room: 'Sala de Ensaio / Auditório',
        type: 'Monitoria e Atendimento',
        notes: 'Usar roupas confortáveis',
        courses: ['Teatro'],
        years: ['1º Ano', '2º Ano', '3º Ano'],
        slots: ['2-0', '2-1', '2-2', '4-2', '4-3', '4-4'],
      },
      {
        id: 'demo_5',
        professor: 'Prof. Lucas Ferreira',
        subject: 'Matemática Aplicada',
        room: 'Sala 02',
        type: 'Plantão',
        notes: 'Aberto para dúvidas de provas e ENEM',
        courses: ['Administração', 'Agropecuária', 'Edificações', 'Teatro'],
        years: ['1º Ano', '2º Ano', '3º Ano'],
        slots: ['1-4', '1-5', '1-6', '4-0', '4-1'],
      },
      {
        id: 'demo_6',
        professor: 'Prof.ª Fernanda Alves',
        subject: 'Língua Portuguesa e Redação',
        room: 'Biblioteca',
        type: 'Atendimento',
        notes: 'Correção de redações',
        courses: ['Administração', 'Edificações', 'Teatro'],
        years: ['3º Ano'],
        slots: ['2-6', '2-7', '2-8'],
      },
      {
        id: 'demo_7',
        professor: 'Prof. Tiago Nogueira',
        subject: 'Topografia e Materiais de Construção',
        room: 'Sala 07',
        type: 'Monitoria',
        notes: '',
        courses: ['Edificações'],
        years: ['2º Ano', '3º Ano'],
        slots: ['4-5', '4-6', '4-7'],
      },
    ];

    upsertEntries(demo);
    showToast('Dados de exemplo carregados! Veja o quadro pronto para divulgação.');
  }

  /* ========================================================================
     EVENTOS E INICIALIZAÇÃO
     ======================================================================== */
  function bindEvents() {
    // Abas
    $$('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Chips de cursos
    $$('#courses-chips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const c = chip.dataset.course;
        if (state.selectedCourses.has(c)) state.selectedCourses.delete(c);
        else state.selectedCourses.add(c);
        syncChipUI();
      });
    });

    $('#btn-toggle-all-courses').addEventListener('click', () => {
      if (state.selectedCourses.size === COURSES.length) {
        state.selectedCourses.clear();
      } else {
        COURSES.forEach((c) => state.selectedCourses.add(c));
      }
      syncChipUI();
    });

    // Chips de anos
    $$('#years-chips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const y = chip.dataset.year;
        if (state.selectedYears.has(y)) state.selectedYears.delete(y);
        else state.selectedYears.add(y);
        syncChipUI();
      });
    });

    $('#btn-toggle-all-years').addEventListener('click', () => {
      if (state.selectedYears.size === YEARS.length) {
        state.selectedYears.clear();
      } else {
        YEARS.forEach((y) => state.selectedYears.add(y));
      }
      syncChipUI();
    });

    // Limpar grade / Cancelar edição
    $('#btn-clear-grid').addEventListener('click', () => {
      state.selectedSlots.clear();
      syncSlotPickerUI();
    });
    $('#btn-cancel-edit').addEventListener('click', resetTeacherForm);

    // Envio do formulário do professor
    $('#teacher-form').addEventListener('submit', handleTeacherSubmit);

    // Ações do Modal de Compartilhamento
    $('#btn-copy-share-link').addEventListener('click', async () => {
      if (!state.lastSavedEntry) return;
      const url = buildShareUrl(state.lastSavedEntry);
      try {
        await navigator.clipboard.writeText(url);
        showToast('Link de importação copiado! Cole no WhatsApp da coordenação.');
      } catch {
        prompt('Copie o link abaixo:', url);
      }
    });

    $('#btn-download-entry-json').addEventListener('click', () => {
      if (!state.lastSavedEntry) return;
      const slug = state.lastSavedEntry.professor
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-');
      downloadBlob(
        JSON.stringify(state.lastSavedEntry, null, 2),
        `monitoria-${slug}.json`,
        'application/json'
      );
      showToast('Arquivo .json baixado!');
    });

    // Banner de importação automática via link
    $('#btn-confirm-url-import').addEventListener('click', () => {
      if (!state.pendingUrlEntry) return;
      upsertEntries([state.pendingUrlEntry]);
      state.pendingUrlEntry = null;
      $('#import-banner').classList.add('hidden');
      // Limpa query string da URL sem recarregar
      window.history.replaceState({}, document.title, window.location.pathname);
      showToast('Horário do professor adicionado ao quadro!');
    });

    $('#btn-dismiss-url-import').addEventListener('click', () => {
      state.pendingUrlEntry = null;
      $('#import-banner').classList.add('hidden');
      window.history.replaceState({}, document.title, window.location.pathname);
    });

    // Cabeçalho editável do Poster
    const metaBindings = [
      ['#meta-school', 'school'],
      ['#meta-title', 'title'],
      ['#meta-period', 'period'],
      ['#meta-footer', 'footer'],
    ];
    metaBindings.forEach(([sel, key]) => {
      const input = $(sel);
      input.value = state.meta[key];
      input.addEventListener('input', () => {
        state.meta[key] = input.value;
        saveMeta();
        renderCoordinatorView();
      });
    });

    // Filtros da Coordenação
    $$('#filter-course-pills .pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.filterCourse = pill.dataset.filterCourse;
        $$('#filter-course-pills .pill').forEach((p) => p.classList.toggle('active', p === pill));
        renderCoordinatorView();
      });
    });

    $$('#filter-year-pills .pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.filterYear = pill.dataset.filterYear;
        $$('#filter-year-pills .pill').forEach((p) => p.classList.toggle('active', p === pill));
        renderCoordinatorView();
      });
    });

    $$('#view-mode-pills .pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.viewMode = pill.dataset.viewMode;
        $$('#view-mode-pills .pill').forEach((p) => p.classList.toggle('active', p === pill));
        renderCoordinatorView();
      });
    });

    $('#toggle-empty-turmas').addEventListener('change', (e) => {
      state.showEmptyTurmas = e.target.checked;
      renderCoordinatorView();
    });

    $('#turmas-posters-container').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-export-turma-id]');
      if (!btn) return;
      const el = document.getElementById(btn.dataset.exportTurmaId);
      if (el) {
        exportElementAsPNG(el, `quadro-monitoria-${btn.dataset.exportTurmaSlug}.png`, btn);
      }
    });

    // Busca na tabela de gerenciamento
    $('#manage-search').addEventListener('input', (e) => {
      state.manageSearch = e.target.value;
      renderManageTable();
    });

    // Editar / Excluir na tabela de gerenciamento
    $('#manage-tbody').addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-id]');
      if (editBtn) {
        const entry = state.entries.find((item) => item.id === editBtn.dataset.editId);
        if (entry) loadEntryIntoForm(entry);
        return;
      }
      const delBtn = e.target.closest('[data-delete-id]');
      if (delBtn) {
        const entry = state.entries.find((item) => item.id === delBtn.dataset.deleteId);
        if (entry && confirm(`Remover o horário de ${entry.professor} (${entry.subject})?`)) {
          state.entries = state.entries.filter((item) => item.id !== entry.id);
          saveEntries();
          renderCoordinatorView();
          showToast('Horário removido.');
        }
      }
    });

    // Botões de exportação
    $('#btn-print-pdf').addEventListener('click', () => {
      window.print();
    });
    $('#btn-export-png').addEventListener('click', exportPosterAsPNG);
    $('#btn-export-csv').addEventListener('click', exportCSV);

    // Backup / Exemplo / Limpar Tudo
    $('#btn-load-demo').addEventListener('click', loadDemoData);

    $('#btn-export-json').addEventListener('click', () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        meta: state.meta,
        entries: state.entries,
      };
      downloadBlob(
        JSON.stringify(payload, null, 2),
        'backup-monitoria-atendimento.json',
        'application/json'
      );
      showToast('Backup JSON exportado!');
    });

    $('#btn-clear-all').addEventListener('click', () => {
      if (state.entries.length === 0) return;
      if (confirm('Deseja apagar TODOS os horários cadastrados neste navegador?')) {
        state.entries = [];
        saveEntries();
        renderCoordinatorView();
        showToast('Todos os horários foram removidos.');
      }
    });

    // Modal de Importação
    $('#btn-open-import-modal').addEventListener('click', () => {
      $('#import-text-input').value = '';
      $('#import-file-input').value = '';
      $('#import-modal').classList.remove('hidden');
    });

    $('#btn-process-text-import').addEventListener('click', () => {
      try {
        const list = parseImportText($('#import-text-input').value);
        const { added, updated } = upsertEntries(list);
        if (added + updated === 0) {
          showToast('Nenhum horário válido encontrado nesse texto.');
          return;
        }
        $('#import-modal').classList.add('hidden');
        showToast(`Importação concluída: ${added} adicionado(s), ${updated} atualizado(s).`);
      } catch (err) {
        showToast('Link ou código inválido. Verifique e tente novamente.');
      }
    });

    $('#import-file-input').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      let totalAdded = 0;
      let totalUpdated = 0;

      for (const file of files) {
        try {
          const text = await file.text();
          const list = parseImportText(text);
          const res = upsertEntries(list);
          totalAdded += res.added;
          totalUpdated += res.updated;
        } catch (err) {
          console.warn('Erro ao importar arquivo:', file.name, err);
        }
      }

      $('#import-modal').classList.add('hidden');
      showToast(`Arquivos importados: ${totalAdded} adicionado(s), ${totalUpdated} atualizado(s).`);
    });

    // Fechar modais
    $$('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $(`#${btn.dataset.closeModal}`).classList.add('hidden');
      });
    });

    $$('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
  }

  function init() {
    loadStorage();
    buildSlotPicker();
    bindEvents();
    $('#nav-entry-count').textContent = state.entries.length;
    checkUrlForIncomingEntry();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

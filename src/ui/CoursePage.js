// ══════════════════════════════════════════════════════════════════════════════
// CoursePage.js — Lógica y Renderizado del Manual Teórico & Exámenes PNA
// ══════════════════════════════════════════════════════════════════════════════

import { COURSE_NOTES, COURSE_QUIZZES } from './CourseNotes.js';
import { EXAM_MODEL_QUESTIONS } from './ExamModelData.js';

const EXAM_MODEL_PASS = '5555';

export class CoursePage {
  constructor() {
    this.activeFilter = 'modulo1Nomenclatura';
    this.searchQuery = '';
    this.quizStatusFilter = 'all';
    this.quizModuleFilter = 'all';
    this.examModelStatusFilter = 'all';
    this.examModelUnlocked = sessionStorage.getItem('pna_exam_model_unlocked') === '1';
    this.answeredMap = this.loadAnswers();
    this.examModelAnswers = this.loadExamModelAnswers();
    this.examModelChoiceOrders = {};
    this.examModelMatchingOrders = {};
    this.initExamModelShuffles();
    this.init();
  }

  shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  initExamModelShuffles(onlyQid = null) {
    const targets = onlyQid
      ? EXAM_MODEL_QUESTIONS.filter(q => q.id === onlyQid)
      : EXAM_MODEL_QUESTIONS;

    targets.forEach(q => {
      if (q.type === 'choice' && Array.isArray(q.options)) {
        const indices = q.options.map((_, i) => i);
        this.examModelChoiceOrders[q.id] = q.fixedOrder ? indices : this.shuffleArray(indices);
      } else if (q.type === 'matching') {
        if (q.itemChoices) {
          const perItem = {};
          Object.keys(q.itemChoices).forEach(k => {
            perItem[k] = q.fixedOrder ? q.itemChoices[k].slice() : this.shuffleArray(q.itemChoices[k]);
          });
          this.examModelMatchingOrders[q.id] = perItem;
        } else if (Array.isArray(q.choices)) {
          this.examModelMatchingOrders[q.id] = q.fixedOrder ? q.choices.slice() : this.shuffleArray(q.choices);
        }
      }
    });
  }

  loadExamModelAnswers() {
    try {
      const saved = localStorage.getItem('pna_exam_model_answers');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.warn('No se pudo cargar progreso del modelo de examen:', e);
      return {};
    }
  }

  saveExamModelAnswers() {
    try {
      localStorage.setItem('pna_exam_model_answers', JSON.stringify(this.examModelAnswers));
    } catch (e) {
      console.warn('No se pudo guardar progreso del modelo de examen:', e);
    }
  }

  normalizeExamInput(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '')
      .trim();
  }

  evaluateExamModelQuestion(q) {
    const ans = this.examModelAnswers[q.id];
    if (ans === undefined || ans === null) return { answered: false, correct: false };
    if (q.type === 'choice') {
      return { answered: true, correct: ans === q.correctIndex };
    }
    if (q.type === 'input') {
      if (!ans.submitted) return { answered: false, correct: false };
      const norm = this.normalizeExamInput(ans.value);
      const isOk = q.acceptedAnswers.some(a => this.normalizeExamInput(a) === norm);
      return { answered: true, correct: isOk };
    }
    if (q.type === 'matching') {
      if (!ans.submitted) return { answered: false, correct: false };
      const allCorrect = q.items.every(it => (ans.values && ans.values[it.key]) === it.correct);
      return { answered: true, correct: allCorrect };
    }
    return { answered: false, correct: false };
  }

  getExamModelStats() {
    let total = EXAM_MODEL_QUESTIONS.length;
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    EXAM_MODEL_QUESTIONS.forEach(q => {
      const ev = this.evaluateExamModelQuestion(q);
      if (ev.answered) {
        answered++;
        if (ev.correct) correct++;
        else wrong++;
      }
    });
    return { total, answered, correct, wrong, unanswered: total - answered };
  }

  getModuleKeyByNumber(modNum) {
    for (const key in COURSE_NOTES) {
      if (COURSE_NOTES[key].moduleNumber === modNum) return key;
    }
    return null;
  }

  loadAnswers() {
    try {
      const saved = localStorage.getItem('pna_quiz_answers');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.warn('No se pudo cargar progreso guardado:', e);
      return {};
    }
  }

  saveAnswers() {
    try {
      localStorage.setItem('pna_quiz_answers', JSON.stringify(this.answeredMap));
    } catch (e) {
      console.warn('No se pudo guardar progreso:', e);
    }
  }

  resolveAssetUrl(url) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }
    const cleanPath = url.replace(/^(\.\/|\/)+/, '');
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const repoName = (pathParts.length > 0 && !pathParts[0].endsWith('.html')) ? pathParts[0] : '';

    if (repoName && !window.location.origin.includes('localhost') && !window.location.origin.includes('127.0.0.1')) {
      return `/${repoName}/${cleanPath}`;
    }
    return `./${cleanPath}`;
  }

  init() {
    this.createLightbox();
    this.bindNavigationDelegation();
    this.renderSidebar();
    this.renderMobilePills();
    this.renderContent();
    this.bindEvents();
    this.updateGlobalExamBadge();
  }

  createLightbox() {
    if (document.getElementById('sim-lightbox-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'sim-lightbox-modal';
    modal.className = 'sim-lightbox-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="sim-lightbox-backdrop"></div>
      <button class="sim-lightbox-close" id="btn-lightbox-close" aria-label="Cerrar imagen">✕</button>
      <div class="sim-lightbox-container">
        <img id="sim-lightbox-img" class="sim-lightbox-img" src="" alt="Lámina técnica en detalle" />
        <div id="sim-lightbox-caption" class="sim-lightbox-caption"></div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (!e.target.closest('#sim-lightbox-img') && !e.target.closest('#sim-lightbox-caption')) {
        this.closeLightbox();
      }
    });

    const closeBtn = modal.querySelector('#btn-lightbox-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeLightbox();
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeLightbox();
    });
  }

  closeLightbox() {
    const modal = document.getElementById('sim-lightbox-modal');
    if (modal) modal.classList.remove('open');
  }

  openLightbox(src, caption) {
    const modal = document.getElementById('sim-lightbox-modal');
    const img = document.getElementById('sim-lightbox-img');
    const cap = document.getElementById('sim-lightbox-caption');
    if (!modal || !img) return;

    img.dataset.retried = '';
    const resolved = this.resolveAssetUrl(src);
    img.src = resolved;
    img.alt = caption || 'Lámina técnica náutica';
    img.onerror = () => {
      if (!img.dataset.retried) {
        img.dataset.retried = '1';
        const f = resolved.split('/').pop();
        img.src = `./imagenes/curso/${f}`;
      }
    };
    if (cap) cap.innerHTML = `<strong>Lámina Oficial:</strong> ${caption || 'Esquema de estudio'}`;
    modal.classList.add('open');
  }

  bindNavigationDelegation() {
    const navContainer = document.getElementById('sidebar-modules-nav');
    if (navContainer && !navContainer.dataset.bound) {
      navContainer.dataset.bound = 'true';
      navContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.sidebar-nav-item');
        if (!btn) return;
        const filter = btn.getAttribute('data-filter');
        if (!filter) return;

        this.closeLightbox();
        this.activeFilter = filter;
        this.renderSidebar();
        this.renderMobilePills();
        window.scrollTo({ top: 0, behavior: 'instant' });
        this.renderContent();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    }

    const pillsContainer = document.getElementById('mobile-pills-bar');
    if (pillsContainer && !pillsContainer.dataset.bound) {
      pillsContainer.dataset.bound = 'true';
      pillsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.mobile-pill');
        if (!btn) return;
        const filter = btn.getAttribute('data-filter');
        if (!filter) return;

        this.closeLightbox();
        this.activeFilter = filter;
        this.renderSidebar();
        this.renderMobilePills();
        window.scrollTo({ top: 0, behavior: 'instant' });
        this.renderContent();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    }
  }

  renderSidebar() {
    const navContainer = document.getElementById('sidebar-modules-nav');
    if (!navContainer) return;

    let html = `
      <button class="sidebar-nav-item ${this.activeFilter === 'all' ? 'active' : ''}" data-filter="all">
        <span class="nav-item-icon">📚</span>
        <span class="nav-item-text">Ver Todo el Manual</span>
      </button>
      <div class="sidebar-nav-divider">MÓDULOS OFICIALES</div>
    `;

    for (const key in COURSE_NOTES) {
      const cat = COURSE_NOTES[key];
      const isExt = cat.moduleNumber === 'ext';
      const isActive = this.activeFilter === key;
      const qm = COURSE_QUIZZES.find(q => q.moduleNumber === cat.moduleNumber);

      let badge = '';
      if (qm) {
        let count = 0;
        let correct = 0;
        qm.questions.forEach(q => {
          if (this.answeredMap[q.id] !== undefined) {
            count++;
            if (this.answeredMap[q.id] === q.correctIndex) correct++;
          }
        });
        if (count === 10) {
          badge = correct >= 7 ? '<span class="nav-pill-badge ok">✓ 10/10</span>' : '<span class="nav-pill-badge warn">⚠️ Repasar</span>';
        } else if (count > 0) {
          badge = `<span class="nav-pill-badge in-progress">${count}/10</span>`;
        }
      }

      html += `
        <button class="sidebar-nav-item ${isActive ? 'active' : ''}" data-filter="${key}">
          <span class="nav-item-icon">${cat.icon}</span>
          <span class="nav-item-text">${cat.title.split('·')[0].trim()}</span>
          ${badge}
        </button>
      `;
    }

    const totalQ = COURSE_QUIZZES.reduce((acc, qm) => acc + qm.questions.length, 0);
    const emStats = this.getExamModelStats();
    const emBadgeText = this.examModelUnlocked ? `${emStats.correct}/${emStats.total}` : '🔒';

    html += `
      <div class="sidebar-nav-divider">EVALUACIONES</div>
      <button class="sidebar-nav-item highlight-exam ${this.activeFilter === 'quiz' ? 'active' : ''}" data-filter="quiz">
        <span class="nav-item-icon">📝</span>
        <span class="nav-item-text">Banco Oficial PNA (${totalQ} Q)</span>
        <span class="nav-pill-badge exam-badge" id="sidebar-exam-badge">0/${totalQ}</span>
      </button>
      <button class="sidebar-nav-item highlight-exam-model ${this.activeFilter === 'modelo-examen' ? 'active' : ''}" data-filter="modelo-examen">
        <span class="nav-item-icon">📋</span>
        <span class="nav-item-text">Modelo de Examen (${emStats.total} P)</span>
        <span class="nav-pill-badge exam-model-badge" id="sidebar-exam-model-badge">${emBadgeText}</span>
      </button>
    `;

    navContainer.innerHTML = html;
  }

  renderMobilePills() {
    const pillsContainer = document.getElementById('mobile-pills-bar');
    if (!pillsContainer) return;

    let html = `
      <button class="mobile-pill ${this.activeFilter === 'all' ? 'active' : ''}" data-filter="all">📚 Todos</button>
    `;

    for (const key in COURSE_NOTES) {
      const cat = COURSE_NOTES[key];
      const isActive = this.activeFilter === key;
      const shortName = cat.title.includes('·') ? cat.title.split('·')[0].replace('Módulo ', 'Mód ') : cat.title.split(' ')[0];
      html += `
        <button class="mobile-pill ${isActive ? 'active' : ''}" data-filter="${key}">
          ${cat.icon} ${shortName}
        </button>
      `;
    }

    const totalQ = COURSE_QUIZZES.reduce((acc, qm) => acc + qm.questions.length, 0);
    let totalCorrect = 0;
    COURSE_QUIZZES.forEach(qm => qm.questions.forEach(q => {
      if (this.answeredMap[q.id] === q.correctIndex) totalCorrect++;
    }));

    const emStats = this.getExamModelStats();
    const emPillLabel = this.examModelUnlocked ? `📋 Modelo (${emStats.correct}/${emStats.total})` : `🔒 Modelo Examen`;

    html += `
      <button class="mobile-pill pill-quiz ${this.activeFilter === 'quiz' ? 'active' : ''}" data-filter="quiz">
        📝 Examen (${totalCorrect}/${totalQ})
      </button>
      <button class="mobile-pill pill-exam-model ${this.activeFilter === 'modelo-examen' ? 'active' : ''}" data-filter="modelo-examen">
        ${emPillLabel}
      </button>
    `;

    pillsContainer.innerHTML = html;
  }

  renderContent() {
    this.closeLightbox();
    const mainContainer = document.getElementById('course-main-content');
    if (!mainContainer) return;

    // Check if viewing Quiz exclusively
    if (this.activeFilter === 'quiz') {
      this.renderFullQuizView(mainContainer);
      return;
    }

    // Check if viewing Modelo de Examen
    if (this.activeFilter === 'modelo-examen') {
      this.renderExamModelView(mainContainer);
      return;
    }

    let html = '';
    const query = this.searchQuery.trim().toLowerCase();

    const noteKeys = Object.keys(COURSE_NOTES);

    for (const key in COURSE_NOTES) {
      if (this.activeFilter !== 'all' && this.activeFilter !== key) continue;

      const cat = COURSE_NOTES[key];
      const filteredSections = cat.sections.filter(s => {
        if (!query) return true;
        return s.heading.toLowerCase().includes(query) || s.content.toLowerCase().includes(query) || cat.title.toLowerCase().includes(query);
      });

      if (filteredSections.length === 0) continue;

      const hasQuiz = cat.moduleNumber !== 'ext' && COURSE_QUIZZES.some(q => q.moduleNumber === cat.moduleNumber);
      const currentIdx = noteKeys.indexOf(key);
      const prevKey = currentIdx > 0 ? noteKeys[currentIdx - 1] : null;
      const nextKey = currentIdx >= 0 && currentIdx < noteKeys.length - 1 ? noteKeys[currentIdx + 1] : null;

      html += `
        <article class="module-card" id="mod-${key}">
          <header class="module-card-header">
            <span class="module-icon-large">${cat.icon}</span>
            <div class="module-header-main">
              <div class="module-eyebrow">PROGRAMA OFICIAL TIMONEL VELA Y MOTOR</div>
              <h2>${cat.title}</h2>
            </div>
            ${hasQuiz ? `<button class="btn-jump-quiz" data-jump-quiz="mod-quiz-${cat.moduleNumber}">📝 Ir al Test</button>` : ''}
          </header>

          <div class="module-sections-list">
            ${filteredSections.map((s, idx) => {
              const figs = s.figures || (s.image ? [{ src: s.image, caption: s.caption }] : []);
              return `
                <section class="chapter-card" id="chap-${key}-${idx}">
                  <h3 class="chapter-title">${s.heading}</h3>
                  <div class="chapter-body">
                    ${s.content.split('\n\n').map(p => `<p>${this.highlightText(p, query)}</p>`).join('')}
                  </div>
                  ${figs.length > 0 ? `
                    <div class="chapter-figures-grid">
                      ${figs.map(f => {
                        const resolvedSrc = this.resolveAssetUrl(f.src);
                        return `
                          <figure class="technical-figure" data-lightbox="${f.src}" data-caption="${(f.caption || s.heading).replace(/"/g, '&quot;')}">
                            <div class="figure-img-wrapper">
                              <img src="${resolvedSrc}" alt="${s.heading}" loading="lazy" onerror="if(!this.dataset.retried){this.dataset.retried=1; const fname=this.src.split('/').pop(); this.src='./imagenes/curso/'+fname;}" />
                              <div class="figure-zoom-overlay">
                                <span>🔍 Tocar para ampliar en alta definición</span>
                              </div>
                            </div>
                            <figcaption class="figure-caption">
                              <strong>Lámina Oficial:</strong> ${f.caption || s.heading}
                            </figcaption>
                          </figure>
                        `;
                      }).join('')}
                    </div>
                  ` : ''}
                </section>
              `;
            }).join('')}
          </div>

          ${cat.moduleNumber !== 'ext' ? this.renderModuleQuizSnippet(cat.moduleNumber) : ''}

          ${this.activeFilter !== 'all' ? `
            <nav class="module-footer-nav" aria-label="Navegación entre módulos">
              ${prevKey ? `<button class="btn-module-nav nav-prev" data-goto-mod="${prevKey}">← ${COURSE_NOTES[prevKey].icon} ${COURSE_NOTES[prevKey].title.split('·')[0].trim()}</button>` : ''}
              ${nextKey
                ? `<button class="btn-module-nav nav-next" data-goto-mod="${nextKey}">${COURSE_NOTES[nextKey].icon} ${COURSE_NOTES[nextKey].title.split('·')[0].trim()} →</button>`
                : `<button class="btn-module-nav nav-next" data-goto-mod="quiz">📝 Ir al Examen Integral →</button>`
              }
            </nav>
          ` : ''}
        </article>
      `;
    }

    if (!html) {
      html = `
        <div class="no-results-card">
          <div class="no-results-icon">🔍</div>
          <h3>No se encontraron resultados para "${this.searchQuery}"</h3>
          <p>Probá con términos náuticos como <em>ceñida</em>, <em>pampero</em>, <em>duodécimos</em>, <em>iala</em> o <em>luces</em>.</p>
          <button id="btn-clear-search-empty" class="btn-primary-action">Limpiar búsqueda</button>
        </div>
      `;
    }

    mainContainer.innerHTML = html;

    // Attach Lightbox triggers
    mainContainer.querySelectorAll('.technical-figure').forEach(fig => {
      fig.addEventListener('click', () => {
        const src = fig.getAttribute('data-lightbox');
        const cap = fig.getAttribute('data-caption');
        if (src) this.openLightbox(src, cap);
      });
    });

    const clearBtn = document.getElementById('btn-clear-search-empty');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.setSearchQuery('');
      });
    }

    mainContainer.querySelectorAll('[data-jump-quiz]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetEl = document.getElementById(btn.getAttribute('data-jump-quiz'));
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    mainContainer.querySelectorAll('[data-goto-mod]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.getAttribute('data-goto-mod');
        if (!nextFilter) return;
        this.activeFilter = nextFilter;
        this.renderSidebar();
        this.renderMobilePills();
        this.renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    this.bindQuizOptions(mainContainer);
  }

  highlightText(text, query) {
    if (!query) return text;
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark class="highlight">$1</mark>');
  }

  renderModuleQuizSnippet(modNumber) {
    const qm = COURSE_QUIZZES.find(q => q.moduleNumber === modNumber);
    if (!qm) return '';

    let answeredCount = 0;
    let correctCount = 0;
    qm.questions.forEach(q => {
      if (this.answeredMap[q.id] !== undefined) {
        answeredCount++;
        if (this.answeredMap[q.id] === q.correctIndex) correctCount++;
      }
    });

    const pct = answeredCount > 0 ? Math.round((correctCount / qm.questions.length) * 100) : 0;
    const isApproved = pct >= 70;

    return `
      <div class="module-quiz-box" id="mod-quiz-${qm.moduleNumber}" data-mod-quiz="${qm.moduleNumber}">
        <div class="module-quiz-header">
          <div>
            <div class="quiz-badge">AUTOEVALUACIÓN PNA</div>
            <h4>📝 Test Oficial · Módulo ${qm.moduleNumber}: ${qm.moduleTitle}</h4>
            <p class="quiz-desc">10 preguntas oficiales con justificación técnica inmediata. Aprobación: 70% o superior.</p>
          </div>
          <div class="module-quiz-stats">
            <span class="quiz-score-num" data-mod-score-num="${qm.moduleNumber}">${correctCount}/${qm.questions.length}</span>
            <span class="quiz-score-tag ${isApproved ? 'tag-approved' : 'tag-pending'}" data-mod-score-tag="${qm.moduleNumber}">
              ${answeredCount === 10 ? (isApproved ? '✓ APROBADO' : '⚠️ REPASAR') : `${answeredCount}/10 resp.`}
            </span>
            <button class="btn-reset-module-quiz" data-mod="${qm.moduleNumber}" title="Reiniciar este examen">🔄 Reiniciar</button>
          </div>
        </div>

        <div class="module-quiz-questions">
          ${qm.questions.map((q, qIdx) => this.renderQuestionItem(q, qIdx, qm, false)).join('')}
        </div>
      </div>
    `;
  }

  renderQuestionItem(q, qIdx, qm = null, showReviewBtn = false) {
    const userSel = this.answeredMap[q.id];
    const isAnswered = userSel !== undefined;
    const isCorrect = isAnswered && userSel === q.correctIndex;
    const resolvedFigure = q.figure ? this.resolveAssetUrl(q.figure) : null;
    const correctLetter = String.fromCharCode(65 + q.correctIndex);
    const userLetter = isAnswered ? String.fromCharCode(65 + userSel) : '';
    const modKey = qm ? this.getModuleKeyByNumber(qm.moduleNumber) : null;

    return `
      <div class="quiz-card-item ${isAnswered ? (isCorrect ? 'card-answered-correct' : 'card-answered-wrong') : ''}" id="q-box-${q.id}">
        <div class="quiz-card-top-meta">
          <span class="q-num">Pregunta ${qIdx + 1}</span>
          ${qm ? `<span class="q-mod-chip">${qm.icon} Mód ${qm.moduleNumber}</span>` : ''}
          ${isAnswered ? `<span class="q-status-chip ${isCorrect ? 'chip-ok' : 'chip-err'}">${isCorrect ? '✓ Correcta' : '✗ Incorrecta'}</span>` : ''}
        </div>
        <div class="quiz-card-prompt">
          <span class="q-text">${q.prompt}</span>
        </div>

        ${resolvedFigure ? `
          <div class="quiz-card-figure technical-figure" data-lightbox="${q.figure}" data-caption="Pregunta ${qIdx + 1}: ${q.prompt.replace(/"/g, '&quot;')}">
            <img src="${resolvedFigure}" alt="Figura de examen" loading="lazy" onerror="if(!this.dataset.retried){this.dataset.retried=1; const fname=this.src.split('/').pop(); this.src='./imagenes/curso/'+fname;}" />
            <div class="figure-zoom-overlay"><span>🔍 Tocar para ampliar lámina</span></div>
          </div>
        ` : ''}

        <div class="quiz-card-options">
          ${q.options.map((opt, optIdx) => {
            let btnClass = 'quiz-opt-btn';
            let statusIcon = '';
            if (isAnswered) {
              if (optIdx === q.correctIndex) {
                btnClass += ' correct';
                statusIcon = '<span class="opt-status-icon">✓</span>';
              } else if (optIdx === userSel) {
                btnClass += ' wrong';
                statusIcon = '<span class="opt-status-icon">✕</span>';
              } else {
                btnClass += ' dimmed';
              }
            }
            const disabled = isAnswered ? 'disabled' : '';
            return `
              <button class="${btnClass}" data-qid="${q.id}" data-idx="${optIdx}" ${disabled}>
                <span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span>
                <span class="opt-label">${opt}</span>
                ${statusIcon}
              </button>
            `;
          }).join('')}
        </div>

        ${isAnswered ? `
          <div class="quiz-card-expl ${isCorrect ? 'expl-correct' : 'expl-wrong'}">
            <div class="expl-header">
              <span class="expl-verdict">${isCorrect ? '✅ ¡Respuesta correcta!' : '❌ Respuesta incorrecta'}</span>
              ${qm ? `<span class="expl-topic-badge">${qm.icon} Módulo ${qm.moduleNumber}: ${qm.moduleTitle}</span>` : ''}
            </div>

            ${!isCorrect ? `
              <div class="expl-compare">
                <div class="expl-compare-row row-yours">
                  <span class="compare-label">Tu elección:</span>
                  <span><strong>${userLetter})</strong> ${q.options[userSel]}</span>
                </div>
                <div class="expl-compare-row row-right">
                  <span class="compare-label">Correcta:</span>
                  <span><strong>${correctLetter})</strong> ${q.options[q.correctIndex]}</span>
                </div>
              </div>
            ` : `
              <div class="expl-confirmed">
                <span class="compare-label">Opción confirmada:</span>
                <span><strong>${correctLetter})</strong> ${q.options[q.correctIndex]}</span>
              </div>
            `}

            <div class="expl-body">
              <div class="expl-section-label">${isCorrect ? '📚 Fundamentación reglamentaria' : '📚 Por qué es la respuesta correcta'}</div>
              <p>${q.explanation}</p>
            </div>

            ${q.tip ? `
              <div class="expl-tip-box">
                <span class="expl-tip-icon">💡</span>
                <div>
                  <div class="expl-tip-title">${isCorrect ? 'Para recordar a bordo y en el examen' : 'Dato clave para no fallarla'}</div>
                  <p>${q.tip}</p>
                </div>
              </div>
            ` : ''}

            <div class="expl-actions">
              <button class="btn-retry-question" data-qid="${q.id}" title="Borrar respuesta y volver a intentar esta pregunta">🔄 Reintentar pregunta</button>
              ${showReviewBtn && modKey ? `<button class="btn-goto-module" data-mod-key="${modKey}" title="Ir a repasar la teoría de este módulo">📖 Repasar Módulo ${qm.moduleNumber}</button>` : ''}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  renderFullQuizView(container) {
    let totalQuestions = 0;
    let totalAnswered = 0;
    let totalCorrect = 0;
    let totalWrong = 0;

    COURSE_QUIZZES.forEach(qm => {
      totalQuestions += qm.questions.length;
      qm.questions.forEach(q => {
        if (this.answeredMap[q.id] !== undefined) {
          totalAnswered++;
          if (this.answeredMap[q.id] === q.correctIndex) totalCorrect++;
          else totalWrong++;
        }
      });
    });

    const totalUnanswered = totalQuestions - totalAnswered;
    const totalPct = totalAnswered > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    const passingScore = Math.ceil(totalQuestions * 0.7);
    const isOverallPassed = totalCorrect >= passingScore && totalPct >= 70;

    const filteredModules = COURSE_QUIZZES.filter(qm =>
      this.quizModuleFilter === 'all' || qm.moduleNumber === this.quizModuleFilter
    );

    let visibleQuestionCount = 0;
    const modulesHtml = filteredModules.map(qm => {
      let modAns = 0;
      let modCorr = 0;
      qm.questions.forEach(q => {
        if (this.answeredMap[q.id] !== undefined) {
          modAns++;
          if (this.answeredMap[q.id] === q.correctIndex) modCorr++;
        }
      });
      const modPct = modAns > 0 ? Math.round((modCorr / qm.questions.length) * 100) : 0;

      const visibleQuestions = qm.questions
        .map((q, idx) => ({ q, idx }))
        .filter(({ q }) => {
          const sel = this.answeredMap[q.id];
          if (this.quizStatusFilter === 'unanswered') return sel === undefined;
          if (this.quizStatusFilter === 'wrong') return sel !== undefined && sel !== q.correctIndex;
          if (this.quizStatusFilter === 'correct') return sel !== undefined && sel === q.correctIndex;
          return true;
        });

      if (visibleQuestions.length === 0) return '';
      visibleQuestionCount += visibleQuestions.length;

      return `
        <div class="exam-module-section">
          <div class="exam-module-header">
            <h3>${qm.icon} Módulo ${qm.moduleNumber}: ${qm.moduleTitle}</h3>
            <div class="exam-mod-summary">
              <span class="exam-mod-score-pill ${modAns === qm.questions.length && modPct >= 70 ? 'score-pass' : ''}">${modCorr}/${qm.questions.length} correctas (${modPct}%)</span>
              <button class="btn-reset-module-quiz" data-mod="${qm.moduleNumber}" title="Reiniciar este módulo">🔄 Reiniciar</button>
            </div>
          </div>
          <div class="module-quiz-questions">
            ${visibleQuestions.map(({ q, idx }) => this.renderQuestionItem(q, idx, qm, true)).join('')}
          </div>
        </div>
      `;
    }).join('');

    let html = `
      <div class="exam-full-banner">
        <div class="exam-banner-top">
          <div>
            <div class="module-eyebrow">PREFECTURA NAVAL ARGENTINA · BANCO OFICIAL</div>
            <h2>📝 Examen Integral de Autoevaluación (${totalQuestions} Preguntas)</h2>
            <p>Simulación completa del examen teórico oficial para Timonel de Yate Vela y Motor. Se aprueba con el 70% (${passingScore} respuestas correctas o más).</p>
          </div>
          <div class="exam-score-box">
            <div class="exam-score-big">${totalCorrect} / ${totalQuestions}</div>
            <div class="exam-score-pct">${totalPct}% Aciertos</div>
            <div class="exam-score-status ${isOverallPassed ? 'stat-ok' : ''}">
              ${totalAnswered === totalQuestions ? (isOverallPassed ? '🏆 EXAMEN APROBADO' : '⚠️ DESAPROBADO') : `${totalAnswered}/${totalQuestions} respondidas`}
            </div>
            <button id="btn-reset-all-exam" class="btn-reset-all-exam">🔄 Reiniciar Todo el Examen</button>
          </div>
        </div>

        <div class="exam-progress-bar-container">
          <div class="exam-progress-bar-fill" style="width: ${(totalAnswered / totalQuestions) * 100}%"></div>
        </div>

        <div class="exam-controls-panel">
          <div class="exam-filter-group">
            <span class="exam-filter-label">Estado:</span>
            <div class="exam-status-pills">
              <button class="exam-filter-pill ${this.quizStatusFilter === 'all' ? 'active' : ''}" data-status-filter="all">Todas (${totalQuestions})</button>
              <button class="exam-filter-pill ${this.quizStatusFilter === 'unanswered' ? 'active' : ''}" data-status-filter="unanswered">Pendientes (${totalUnanswered})</button>
              <button class="exam-filter-pill pill-err ${this.quizStatusFilter === 'wrong' ? 'active' : ''}" data-status-filter="wrong">❌ A repasar (${totalWrong})</button>
              <button class="exam-filter-pill pill-ok ${this.quizStatusFilter === 'correct' ? 'active' : ''}" data-status-filter="correct">✅ Correctas (${totalCorrect})</button>
            </div>
          </div>

          <div class="exam-filter-group">
            <span class="exam-filter-label">Unidad:</span>
            <div class="exam-mod-pills">
              <button class="exam-mod-pill ${this.quizModuleFilter === 'all' ? 'active' : ''}" data-mod-filter="all">📚 Todas (13)</button>
              ${COURSE_QUIZZES.map(qm => {
                let mc = 0;
                let ma = 0;
                qm.questions.forEach(q => {
                  if (this.answeredMap[q.id] !== undefined) {
                    ma++;
                    if (this.answeredMap[q.id] === q.correctIndex) mc++;
                  }
                });
                const isDoneOk = ma === qm.questions.length && mc >= Math.ceil(qm.questions.length * 0.7);
                return `
                  <button class="exam-mod-pill ${this.quizModuleFilter === qm.moduleNumber ? 'active' : ''} ${isDoneOk ? 'mod-passed' : ''}" data-mod-filter="${qm.moduleNumber}">
                    ${qm.icon} Mód ${qm.moduleNumber} <span class="mod-pill-count">${mc}/${qm.questions.length}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="exam-modules-container">
        ${visibleQuestionCount > 0 ? modulesHtml : `
          <div class="empty-search-box">
            <div style="font-size:2.2rem; margin-bottom:10px;">${this.quizStatusFilter === 'wrong' ? '🎉' : '🧭'}</div>
            <h3>${this.quizStatusFilter === 'wrong' ? '¡Sin errores pendientes!' : 'No hay preguntas en este filtro'}</h3>
            <p>${this.quizStatusFilter === 'wrong' ? 'No tenés respuestas incorrectas para repasar en la selección actual.' : 'Probá cambiando el filtro de estado o seleccionando otra unidad.'}</p>
          </div>
        `}
      </div>
    `;

    container.innerHTML = html;

    const resetAllBtn = document.getElementById('btn-reset-all-exam');
    if (resetAllBtn) {
      resetAllBtn.addEventListener('click', () => {
        if (confirm('¿Estás seguro de que deseas borrar todas las respuestas del examen completo?')) {
          this.answeredMap = {};
          this.saveAnswers();
          this.renderSidebar();
          this.renderMobilePills();
          this.renderFullQuizView(container);
          this.updateGlobalExamBadge();
        }
      });
    }

    container.querySelectorAll('[data-status-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.quizStatusFilter = btn.getAttribute('data-status-filter');
        this.renderFullQuizView(container);
      });
    });

    container.querySelectorAll('[data-mod-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-mod-filter');
        this.quizModuleFilter = val === 'all' ? 'all' : parseInt(val, 10);
        this.renderFullQuizView(container);
      });
    });

    container.querySelectorAll('.technical-figure').forEach(fig => {
      fig.addEventListener('click', () => {
        const src = fig.getAttribute('data-lightbox');
        const cap = fig.getAttribute('data-caption');
        if (src) this.openLightbox(src, cap);
      });
    });

    this.bindQuizOptions(container);
  }

  findQuestionMeta(qid) {
    for (const qm of COURSE_QUIZZES) {
      const idx = qm.questions.findIndex(q => q.id === qid);
      if (idx !== -1) return { q: qm.questions[idx], qIdx: idx, qm };
    }
    return null;
  }

  updateQuestionPartial(qid) {
    const meta = this.findQuestionMeta(qid);
    const oldEl = document.getElementById(`q-box-${qid}`);
    if (!meta || !oldEl || (this.activeFilter === 'quiz' && this.quizStatusFilter !== 'all')) {
      const prevScroll = window.scrollY;
      this.renderSidebar();
      this.renderMobilePills();
      this.renderContent();
      this.updateGlobalExamBadge();
      requestAnimationFrame(() => window.scrollTo(0, prevScroll));
      return;
    }

    const showReviewBtn = this.activeFilter === 'quiz';
    const wrapper = document.createElement('div');
    wrapper.innerHTML = this.renderQuestionItem(meta.q, meta.qIdx, meta.qm, showReviewBtn).trim();
    const newEl = wrapper.firstElementChild;
    oldEl.replaceWith(newEl);

    // Re-bind lightbox & quiz listeners only on the updated card
    newEl.querySelectorAll('.technical-figure').forEach(fig => {
      fig.addEventListener('click', () => {
        const src = fig.getAttribute('data-lightbox');
        const cap = fig.getAttribute('data-caption');
        if (src) this.openLightbox(src, cap);
      });
    });
    this.bindQuizOptions(newEl);

    // Update module score badge in-place if present
    let answeredCount = 0;
    let correctCount = 0;
    meta.qm.questions.forEach(q => {
      if (this.answeredMap[q.id] !== undefined) {
        answeredCount++;
        if (this.answeredMap[q.id] === q.correctIndex) correctCount++;
      }
    });
    const pct = answeredCount > 0 ? Math.round((correctCount / meta.qm.questions.length) * 100) : 0;
    const isApproved = pct >= 70;
    const scoreNum = document.querySelector(`[data-mod-score-num="${meta.qm.moduleNumber}"]`);
    const scoreTag = document.querySelector(`[data-mod-score-tag="${meta.qm.moduleNumber}"]`);
    if (scoreNum) scoreNum.textContent = `${correctCount}/${meta.qm.questions.length}`;
    if (scoreTag) {
      scoreTag.className = `quiz-score-tag ${isApproved ? 'tag-approved' : 'tag-pending'}`;
      scoreTag.textContent = answeredCount === meta.qm.questions.length
        ? (isApproved ? '✓ APROBADO' : '⚠️ REPASAR')
        : `${answeredCount}/${meta.qm.questions.length} resp.`;
    }

    this.renderSidebar();
    this.renderMobilePills();
    this.updateGlobalExamBadge();

    // If inside full exam view with 'all' filter, update the top score banner cleanly
    if (this.activeFilter === 'quiz') {
      const mainContainer = document.getElementById('course-main-content');
      if (mainContainer) {
        let totalQ = 0, totalA = 0, totalC = 0;
        COURSE_QUIZZES.forEach(qm => {
          totalQ += qm.questions.length;
          qm.questions.forEach(q => {
            if (this.answeredMap[q.id] !== undefined) {
              totalA++;
              if (this.answeredMap[q.id] === q.correctIndex) totalC++;
            }
          });
        });
        const totalPct = totalA > 0 ? Math.round((totalC / totalQ) * 100) : 0;
        const big = mainContainer.querySelector('.exam-score-big');
        const pctEl = mainContainer.querySelector('.exam-score-pct');
        const bar = mainContainer.querySelector('.exam-progress-bar-fill');
        if (big) big.textContent = `${totalC} / ${totalQ}`;
        if (pctEl) pctEl.textContent = `${totalPct}% Aciertos`;
        if (bar) bar.style.width = `${(totalA / totalQ) * 100}%`;
      }
    }
  }

  bindQuizOptions(container) {
    container.querySelectorAll('.quiz-opt-btn:not(:disabled)').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        const optIdx = parseInt(btn.getAttribute('data-idx'), 10);
        this.answeredMap[qid] = optIdx;
        this.saveAnswers();
        this.updateQuestionPartial(qid);
      });
    });

    container.querySelectorAll('.btn-retry-question').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        delete this.answeredMap[qid];
        this.saveAnswers();
        this.updateQuestionPartial(qid);
      });
    });

    container.querySelectorAll('.btn-goto-module').forEach(btn => {
      btn.addEventListener('click', () => {
        const modKey = btn.getAttribute('data-mod-key');
        if (!modKey) return;
        this.activeFilter = modKey;
        this.renderSidebar();
        this.renderMobilePills();
        this.renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    container.querySelectorAll('.btn-reset-module-quiz').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevScroll = window.scrollY;
        const modId = parseInt(btn.getAttribute('data-mod'), 10);
        const qm = COURSE_QUIZZES.find(q => q.moduleNumber === modId);
        if (!qm) return;
        qm.questions.forEach(q => {
          delete this.answeredMap[q.id];
        });
        this.saveAnswers();
        this.renderSidebar();
        this.renderMobilePills();
        this.renderContent();
        this.updateGlobalExamBadge();
        requestAnimationFrame(() => window.scrollTo(0, prevScroll));
      });
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MODELO DE EXAMEN REAL (29 PREGUNTAS) CON ACCESO POR CONTRASEÑA
  // ══════════════════════════════════════════════════════════════════════════

  renderExamModelView(container) {
    if (!this.examModelUnlocked) {
      container.innerHTML = `
        <div class="em-lock-wrapper">
          <div class="em-lock-card">
            <div class="em-lock-icon">🔒</div>
            <div class="module-eyebrow">ACCESO RESTRINGIDO · TIMONEL VELA Y MOTOR</div>
            <h2>Modelo de Examen Real (29 Preguntas)</h2>
            <p class="em-lock-desc">Ingresá la contraseña de acceso para practicar con el modelo completo de examen oficial PNA (aparejos, nomenclatura, incendios, fondeo, mareas, RIPA, luces, IALA y navegación).</p>
            <form id="em-unlock-form" class="em-lock-form" autocomplete="off">
              <input
                type="password"
                id="em-pass-input"
                class="em-pass-input"
                placeholder="Ingresá la contraseña"
                inputmode="numeric"
                maxlength="12"
                required
                autofocus
              />
              <button type="submit" class="em-unlock-btn">🔓 Ingresar al Modelo de Examen</button>
            </form>
            <div id="em-pass-error" class="em-pass-error" role="alert" aria-live="polite"></div>
          </div>
        </div>
      `;

      const form = container.querySelector('#em-unlock-form');
      const input = container.querySelector('#em-pass-input');
      const errEl = container.querySelector('#em-pass-error');

      if (input) setTimeout(() => input.focus(), 50);

      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const val = (input ? input.value : '').trim();
          if (val === EXAM_MODEL_PASS) {
            this.examModelUnlocked = true;
            try {
              sessionStorage.setItem('pna_exam_model_unlocked', '1');
            } catch (_) {}
            this.renderSidebar();
            this.renderMobilePills();
            this.renderExamModelView(container);
            this.updateGlobalExamBadge();
          } else {
            if (errEl) errEl.textContent = '❌ Contraseña incorrecta. Intentá nuevamente.';
            if (input) {
              input.value = '';
              input.focus();
              input.classList.remove('em-shake');
              void input.offsetWidth;
              input.classList.add('em-shake');
            }
          }
        });
      }
      return;
    }

    const stats = this.getExamModelStats();
    const totalPct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const passingScore = Math.ceil(stats.total * 0.7);
    const isPassed = stats.correct >= passingScore && totalPct >= 70;

    const visibleQuestions = EXAM_MODEL_QUESTIONS.filter(q => {
      const ev = this.evaluateExamModelQuestion(q);
      if (this.examModelStatusFilter === 'unanswered') return !ev.answered;
      if (this.examModelStatusFilter === 'wrong') return ev.answered && !ev.correct;
      if (this.examModelStatusFilter === 'correct') return ev.answered && ev.correct;
      return true;
    });

    container.innerHTML = `
      <div class="exam-full-banner em-banner">
        <div class="exam-banner-top">
          <div>
            <div class="module-eyebrow">PREFECTURA NAVAL ARGENTINA · MODELO REAL DE EXAMEN</div>
            <h2>📋 Modelo de Examen Escrito (${stats.total} Preguntas)</h2>
            <p>Simulacro fiel con las 29 preguntas del examen modelo oficial: aparejos, partes del velero, dimensiones, incendios, fondeo, tabla de marea, RIPA, luces, boyado IALA B, declinación magnética y reglamentación. Aprobación: 70% (${passingScore}/${stats.total}).</p>
          </div>
          <div class="exam-score-box">
            <div class="exam-score-big">${stats.correct} / ${stats.total}</div>
            <div class="exam-score-pct">${totalPct}% Aciertos</div>
            <div class="exam-score-status ${isPassed ? 'stat-ok' : ''}">
              ${stats.answered === stats.total ? (isPassed ? '🏆 EXAMEN APROBADO' : '⚠️ A REPASAR') : `${stats.answered}/${stats.total} respondidas`}
            </div>
            <div class="em-banner-btns">
              <button id="btn-reset-exam-model" class="btn-reset-all-exam">🔄 Reiniciar Modelo</button>
              <button id="btn-lock-exam-model" class="em-btn-lock" title="Volver a bloquear con contraseña">🔒 Bloquear</button>
            </div>
          </div>
        </div>

        <div class="exam-progress-bar-container">
          <div class="exam-progress-bar-fill" style="width: ${(stats.answered / stats.total) * 100}%"></div>
        </div>

        <div class="exam-controls-panel">
          <div class="exam-filter-group">
            <span class="exam-filter-label">Estado:</span>
            <div class="exam-status-pills">
              <button class="exam-filter-pill ${this.examModelStatusFilter === 'all' ? 'active' : ''}" data-em-status="all">Todas (${stats.total})</button>
              <button class="exam-filter-pill ${this.examModelStatusFilter === 'unanswered' ? 'active' : ''}" data-em-status="unanswered">Pendientes (${stats.unanswered})</button>
              <button class="exam-filter-pill pill-err ${this.examModelStatusFilter === 'wrong' ? 'active' : ''}" data-em-status="wrong">❌ A repasar (${stats.wrong})</button>
              <button class="exam-filter-pill pill-ok ${this.examModelStatusFilter === 'correct' ? 'active' : ''}" data-em-status="correct">✅ Correctas (${stats.correct})</button>
            </div>
          </div>
        </div>
      </div>

      <div class="exam-modules-container">
        <div class="exam-module-section">
          <div class="exam-module-header">
            <h3>📋 Preguntas 01 a 29 · Modelo Oficial Completo</h3>
            <div class="exam-mod-summary">
              <span class="exam-mod-score-pill ${stats.answered === stats.total && totalPct >= 70 ? 'score-pass' : ''}">${stats.correct}/${stats.total} correctas (${totalPct}%)</span>
            </div>
          </div>
          <div class="module-quiz-questions">
            ${visibleQuestions.length > 0
              ? visibleQuestions.map(q => this.renderExamModelQuestion(q)).join('')
              : `
                <div class="empty-search-box">
                  <div style="font-size:2.2rem; margin-bottom:10px;">${this.examModelStatusFilter === 'wrong' ? '🎉' : '🧭'}</div>
                  <h3>${this.examModelStatusFilter === 'wrong' ? '¡Sin errores pendientes!' : 'No hay preguntas en este filtro'}</h3>
                  <p>${this.examModelStatusFilter === 'wrong' ? 'No tenés respuestas incorrectas para repasar en el Modelo de Examen.' : 'Probá cambiando el filtro de estado arriba.'}</p>
                </div>
              `
            }
          </div>
        </div>
      </div>
    `;

    this.bindExamModelEvents(container);
  }

  renderExamModelQuestion(q) {
    const ev = this.evaluateExamModelQuestion(q);
    const ans = this.examModelAnswers[q.id];
    const modKey = q.moduleNumber ? this.getModuleKeyByNumber(q.moduleNumber) : null;
    const numStr = String(q.number).padStart(2, '0');

    let bodyHtml = '';

    if (q.type === 'choice') {
      const order = this.examModelChoiceOrders[q.id] || q.options.map((_, i) => i);
      bodyHtml = `
        <div class="quiz-card-options">
          ${order.map((origIdx, displayIdx) => {
            const opt = q.options[origIdx];
            let btnClass = 'quiz-opt-btn em-choice-btn';
            let statusIcon = '';
            if (ev.answered) {
              if (origIdx === q.correctIndex) {
                btnClass += ' correct';
                statusIcon = '<span class="opt-status-icon">✓</span>';
              } else if (origIdx === ans) {
                btnClass += ' wrong';
                statusIcon = '<span class="opt-status-icon">✕</span>';
              } else {
                btnClass += ' dimmed';
              }
            }
            const disabled = ev.answered ? 'disabled' : '';
            return `
              <button class="${btnClass}" data-em-qid="${q.id}" data-em-idx="${origIdx}" ${disabled}>
                <span class="opt-letter">${String.fromCharCode(65 + displayIdx)}</span>
                <span class="opt-label">${opt}</span>
                ${statusIcon}
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else if (q.type === 'input') {
      const currentVal = (ans && ans.value) ? ans.value : '';
      bodyHtml = `
        <div class="em-input-row">
          <input
            type="text"
            class="em-text-input ${ev.answered ? (ev.correct ? 'em-input-ok' : 'em-input-err') : ''}"
            data-em-input="${q.id}"
            value="${currentVal.replace(/"/g, '&quot;')}"
            placeholder="${q.placeholder || 'Escribí tu respuesta...'}"
            ${ev.answered ? 'disabled' : ''}
          />
          ${!ev.answered ? `<button class="em-verify-btn" data-em-verify-input="${q.id}">✓ Verificar</button>` : ''}
        </div>
      `;
    } else if (q.type === 'matching') {
      const savedVals = (ans && ans.values) ? ans.values : {};
      bodyHtml = `
        <div class="em-matching-list">
          ${q.items.map(it => {
            const shuffledMap = this.examModelMatchingOrders[q.id];
            const choices = (q.itemChoices && q.itemChoices[it.key])
              ? ((shuffledMap && shuffledMap[it.key]) || q.itemChoices[it.key])
              : (Array.isArray(shuffledMap) ? shuffledMap : q.choices);
            const selVal = savedVals[it.key] || '';
            const itemOk = ev.answered && selVal === it.correct;
            const itemErr = ev.answered && selVal !== it.correct;
            return `
              <div class="em-matching-row ${itemOk ? 'row-ok' : ''} ${itemErr ? 'row-err' : ''}">
                <label class="em-matching-label" for="em-sel-${q.id}-${it.key}">${it.label}</label>
                <div class="em-matching-control">
                  <select
                    id="em-sel-${q.id}-${it.key}"
                    class="em-select"
                    data-em-match-qid="${q.id}"
                    data-em-match-key="${it.key}"
                    ${ev.answered ? 'disabled' : ''}
                  >
                    <option value="">— Elegir respuesta —</option>
                    ${choices.map(c => `<option value="${c.replace(/"/g, '&quot;')}" ${selVal === c ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                  ${itemOk ? '<span class="em-row-badge ok">✓</span>' : ''}
                  ${itemErr ? `<span class="em-row-badge err" title="Correcta: ${it.correct}">✕ ${it.correct}</span>` : ''}
                </div>
              </div>
            `;
          }).join('')}
          ${!ev.answered ? `
            <div class="em-matching-actions">
              <button class="em-verify-btn" data-em-verify-match="${q.id}">✓ Verificar respuestas</button>
            </div>
          ` : ''}
        </div>
      `;
    }

    let answerCompareHtml = '';
    if (ev.answered) {
      if (q.type === 'choice') {
        const order = this.examModelChoiceOrders[q.id] || q.options.map((_, i) => i);
        const correctPos = order.indexOf(q.correctIndex);
        const userPos = order.indexOf(ans);
        const correctLetter = String.fromCharCode(65 + (correctPos >= 0 ? correctPos : q.correctIndex));
        const userLetter = String.fromCharCode(65 + (userPos >= 0 ? userPos : ans));
        answerCompareHtml = !ev.correct ? `
          <div class="expl-compare">
            <div class="expl-compare-row row-yours">
              <span class="compare-label">Tu elección:</span>
              <span><strong>${userLetter})</strong> ${q.options[ans]}</span>
            </div>
            <div class="expl-compare-row row-right">
              <span class="compare-label">Correcta:</span>
              <span><strong>${correctLetter})</strong> ${q.options[q.correctIndex]}</span>
            </div>
          </div>
        ` : `
          <div class="expl-confirmed">
            <span class="compare-label">Opción confirmada:</span>
            <span><strong>${correctLetter})</strong> ${q.options[q.correctIndex]}</span>
          </div>
        `;
      } else if (q.type === 'input') {
        answerCompareHtml = !ev.correct ? `
          <div class="expl-compare">
            <div class="expl-compare-row row-yours">
              <span class="compare-label">Tu respuesta:</span>
              <span>${ans.value || '(vacío)'}</span>
            </div>
            <div class="expl-compare-row row-right">
              <span class="compare-label">Respuesta esperada:</span>
              <span><strong>${q.displayAnswer}</strong></span>
            </div>
          </div>
        ` : `
          <div class="expl-confirmed">
            <span class="compare-label">Respuesta correcta:</span>
            <span><strong>${q.displayAnswer}</strong></span>
          </div>
        `;
      } else if (q.type === 'matching') {
        const rightCount = q.items.filter(it => (ans.values && ans.values[it.key]) === it.correct).length;
        answerCompareHtml = `
          <div class="expl-confirmed">
            <span class="compare-label">Resultado por ítems:</span>
            <span><strong>${rightCount} / ${q.items.length}</strong> coincidencias correctas</span>
          </div>
        `;
      }
    }

    return `
      <div class="quiz-card-item ${ev.answered ? (ev.correct ? 'card-answered-correct' : 'card-answered-wrong') : ''}" id="em-box-${q.id}">
        <div class="quiz-card-top-meta">
          <span class="q-num">Pregunta ${numStr}</span>
          <span class="q-mod-chip">📋 ${q.section}</span>
          ${ev.answered ? `<span class="q-status-chip ${ev.correct ? 'chip-ok' : 'chip-err'}">${ev.correct ? '✓ Correcta' : '✗ Incorrecta'}</span>` : ''}
        </div>
        <div class="quiz-card-prompt">
          <span class="q-text">${q.prompt}</span>
        </div>

        ${q.customVisual ? `<div class="em-visual-block">${q.customVisual}</div>` : ''}

        ${bodyHtml}

        ${ev.answered ? `
          <div class="quiz-card-expl ${ev.correct ? 'expl-correct' : 'expl-wrong'}">
            <div class="expl-header">
              <span class="expl-verdict">${ev.correct ? '✅ ¡Respuesta correcta!' : '❌ Revisá los detalles'}</span>
              <span class="expl-topic-badge">📋 ${q.section}</span>
            </div>

            ${answerCompareHtml}

            <div class="expl-body">
              <div class="expl-section-label">${ev.correct ? '📚 Fundamentación reglamentaria' : '📚 Por qué es la respuesta correcta'}</div>
              <p>${q.explanation}</p>
            </div>

            ${q.tip ? `
              <div class="expl-tip-box">
                <span class="expl-tip-icon">💡</span>
                <div>
                  <div class="expl-tip-title">${ev.correct ? 'Para recordar a bordo y en el examen' : 'Dato clave para no fallarla'}</div>
                  <p>${q.tip}</p>
                </div>
              </div>
            ` : ''}

            <div class="expl-actions">
              <button class="btn-retry-question em-retry-btn" data-em-retry="${q.id}" title="Borrar respuesta y volver a intentar esta pregunta">🔄 Reintentar pregunta</button>
              ${modKey ? `<button class="btn-goto-module" data-mod-key="${modKey}" title="Ir a repasar la teoría de este módulo">📖 Repasar Módulo ${q.moduleNumber}</button>` : ''}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  bindExamModelEvents(container) {
    const rerenderPreserveScroll = () => {
      const prevScroll = window.scrollY;
      this.renderSidebar();
      this.renderMobilePills();
      this.renderExamModelView(container);
      this.updateGlobalExamBadge();
      requestAnimationFrame(() => window.scrollTo(0, prevScroll));
    };

    // Filtros de estado
    container.querySelectorAll('[data-em-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.examModelStatusFilter = btn.getAttribute('data-em-status');
        this.renderExamModelView(container);
      });
    });

    // Reiniciar todo el modelo
    const resetBtn = container.querySelector('#btn-reset-exam-model');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('¿Estás seguro de que deseas borrar todas las respuestas del Modelo de Examen?')) {
          this.examModelAnswers = {};
          this.initExamModelShuffles();
          this.saveExamModelAnswers();
          this.renderSidebar();
          this.renderMobilePills();
          this.renderExamModelView(container);
          this.updateGlobalExamBadge();
        }
      });
    }

    // Bloquear nuevamente
    const lockBtn = container.querySelector('#btn-lock-exam-model');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        this.examModelUnlocked = false;
        try {
          sessionStorage.removeItem('pna_exam_model_unlocked');
        } catch (_) {}
        this.renderSidebar();
        this.renderMobilePills();
        this.renderExamModelView(container);
      });
    }

    // Choice buttons
    container.querySelectorAll('.em-choice-btn:not(:disabled)').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-em-qid');
        const idx = parseInt(btn.getAttribute('data-em-idx'), 10);
        this.examModelAnswers[qid] = idx;
        this.saveExamModelAnswers();
        rerenderPreserveScroll();
      });
    });

    // Input verify buttons + Enter key
    const submitInputQuestion = (qid) => {
      const inputEl = container.querySelector(`[data-em-input="${qid}"]`);
      if (!inputEl) return;
      const val = inputEl.value.trim();
      if (!val) {
        inputEl.focus();
        return;
      }
      this.examModelAnswers[qid] = { value: val, submitted: true };
      this.saveExamModelAnswers();
      rerenderPreserveScroll();
    };

    container.querySelectorAll('[data-em-verify-input]').forEach(btn => {
      btn.addEventListener('click', () => {
        submitInputQuestion(btn.getAttribute('data-em-verify-input'));
      });
    });

    container.querySelectorAll('[data-em-input]').forEach(inp => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitInputQuestion(inp.getAttribute('data-em-input'));
        }
      });
    });

    // Matching select change (save draft) & verify button
    container.querySelectorAll('[data-em-match-qid]').forEach(sel => {
      sel.addEventListener('change', () => {
        const qid = sel.getAttribute('data-em-match-qid');
        const key = sel.getAttribute('data-em-match-key');
        if (!this.examModelAnswers[qid] || typeof this.examModelAnswers[qid] !== 'object') {
          this.examModelAnswers[qid] = { values: {}, submitted: false };
        }
        if (!this.examModelAnswers[qid].values) this.examModelAnswers[qid].values = {};
        this.examModelAnswers[qid].values[key] = sel.value;
        this.saveExamModelAnswers();
      });
    });

    container.querySelectorAll('[data-em-verify-match]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-em-verify-match');
        const q = EXAM_MODEL_QUESTIONS.find(x => x.id === qid);
        if (!q) return;
        const values = {};
        let allFilled = true;
        q.items.forEach(it => {
          const sel = container.querySelector(`[data-em-match-qid="${qid}"][data-em-match-key="${it.key}"]`);
          const v = sel ? sel.value : '';
          values[it.key] = v;
          if (!v) allFilled = false;
        });
        if (!allFilled) {
          alert('Completá todos los ítems de esta pregunta antes de verificar.');
          return;
        }
        this.examModelAnswers[qid] = { values, submitted: true };
        this.saveExamModelAnswers();
        rerenderPreserveScroll();
      });
    });

    // Reintentar pregunta individual
    container.querySelectorAll('[data-em-retry]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-em-retry');
        delete this.examModelAnswers[qid];
        this.initExamModelShuffles(qid);
        this.saveExamModelAnswers();
        rerenderPreserveScroll();
      });
    });

    // Ir a repasar módulo
    container.querySelectorAll('.btn-goto-module').forEach(btn => {
      btn.addEventListener('click', () => {
        const modKey = btn.getAttribute('data-mod-key');
        if (!modKey) return;
        this.activeFilter = modKey;
        this.renderSidebar();
        this.renderMobilePills();
        this.renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  updateGlobalExamBadge() {
    let totalQuestions = 0;
    let totalCorrect = 0;
    let totalAnswered = 0;

    COURSE_QUIZZES.forEach(qm => {
      totalQuestions += qm.questions.length;
      qm.questions.forEach(q => {
        if (this.answeredMap[q.id] !== undefined) {
          totalAnswered++;
          if (this.answeredMap[q.id] === q.correctIndex) totalCorrect++;
        }
      });
    });

    const badge = document.getElementById('sidebar-exam-badge');
    if (badge) {
      badge.textContent = `${totalCorrect}/${totalQuestions}`;
    }

    const emBadge = document.getElementById('sidebar-exam-model-badge');
    if (emBadge) {
      const emStats = this.getExamModelStats();
      emBadge.textContent = this.examModelUnlocked ? `${emStats.correct}/${emStats.total}` : '🔒';
    }

    const headerPill = document.getElementById('header-exam-progress');
    if (headerPill) {
      const pct = Math.round((totalCorrect / totalQuestions) * 100);
      headerPill.innerHTML = `📝 Examen: <strong>${totalCorrect}/${totalQuestions}</strong> (${pct}%)`;
    }
  }

  setSearchQuery(val) {
    this.searchQuery = val;
    const desktopInput = document.getElementById('notes-global-search');
    const desktopClear = document.getElementById('notes-search-clear-btn');
    const mobileInput = document.getElementById('notes-mobile-search');
    const mobileClear = document.getElementById('notes-mobile-search-clear-btn');

    if (desktopInput && desktopInput.value !== val) desktopInput.value = val;
    if (mobileInput && mobileInput.value !== val) mobileInput.value = val;
    if (desktopClear) desktopClear.style.display = val ? 'block' : 'none';
    if (mobileClear) mobileClear.style.display = val ? 'block' : 'none';

    if (val && this.activeFilter === 'quiz') {
      this.activeFilter = 'all';
      this.renderSidebar();
      this.renderMobilePills();
    }
    this.renderContent();
  }

  bindEvents() {
    const desktopInput = document.getElementById('notes-global-search');
    const desktopClear = document.getElementById('notes-search-clear-btn');
    const mobileInput = document.getElementById('notes-mobile-search');
    const mobileClear = document.getElementById('notes-mobile-search-clear-btn');

    if (desktopInput) {
      desktopInput.addEventListener('input', () => this.setSearchQuery(desktopInput.value));
    }
    if (mobileInput) {
      mobileInput.addEventListener('input', () => this.setSearchQuery(mobileInput.value));
    }
    if (desktopClear && desktopInput) {
      desktopClear.addEventListener('click', () => {
        this.setSearchQuery('');
        desktopInput.focus();
      });
    }
    if (mobileClear && mobileInput) {
      mobileClear.addEventListener('click', () => {
        this.setSearchQuery('');
        mobileInput.focus();
      });
    }
  }
}

// Inicializar al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
  window.courseApp = new CoursePage();
});

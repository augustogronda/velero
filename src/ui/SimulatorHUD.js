import * as THREE from 'three';
import { COURSE_NOTES, COURSE_QUIZZES } from './CourseNotes.js';
import { RIPA_SCENARIOS } from '../simulation/RipaEngine.js';
import { WEATHER_PRESETS } from '../simulation/WeatherSystem.js';
import { IalaGame2D } from '../simulation/IalaGame2D.js';

// ══════════════════════════════════════════════════════════════════════════════
// PanelManager — Sistema de paneles con 3 estados snap: collapsed | normal | expanded
// Persistencia en localStorage, doble-tap para toggle, transiciones suaves CSS
// ══════════════════════════════════════════════════════════════════════════════
class PanelManager {
  /**
   * @param {HTMLElement} el  — El elemento panel
   * @param {string} id       — Identificador único para localStorage
   * @param {string[]} sizes  — Orden de tamaños: ['collapsed','normal','expanded']
   */
  constructor(el, id, sizes = ['collapsed', 'normal', 'expanded']) {
    this.el = el;
    this.id = id;
    this.sizes = sizes;
    this.storageKey = `panel-size-${id}`;

    // Restaurar estado guardado o usar 'normal'
    const saved = localStorage.getItem(this.storageKey);
    this.currentSize = sizes.includes(saved) ? saved : 'normal';
    this._apply(this.currentSize, false);

    // Doble-tap para toggle collapsed/normal
    this._setupDoubleTap();
  }

  /** Cambia al tamaño indicado con animación */
  setSize(size) {
    if (!this.sizes.includes(size)) return;
    this.currentSize = size;
    this._apply(size, true);
    try { localStorage.setItem(this.storageKey, size); } catch(e) {}
  }

  /** Cicla al siguiente tamaño */
  cycleNext() {
    const idx = this.sizes.indexOf(this.currentSize);
    const next = this.sizes[(idx + 1) % this.sizes.length];
    this.setSize(next);
  }

  _apply(size, animate = true) {
    if (!animate) this.el.style.transition = 'none';
    this.el.setAttribute('data-size', size);
    if (!animate) requestAnimationFrame(() => { this.el.style.transition = ''; });
  }

  _setupDoubleTap() {
    let lastTap = 0;
    const header = this.el.querySelector('.compass-header, .tel-header-row, .panel-double-tap-zone');
    const target = header || this.el;

    target.addEventListener('pointerdown', (e) => {
      // Solo actuar sobre el header, no sobre botones internos
      if (e.target.closest('button, input, select')) return;
      const now = Date.now();
      if (now - lastTap < 300) {
        // Doble-tap: toggle entre collapsed y normal
        const next = this.currentSize === 'collapsed' ? 'normal' : 'collapsed';
        this.setSize(next);
        e.preventDefault();
      }
      lastTap = now;
    });
  }

  /** Registra los botones S/M/L del panel */
  bindSizeButtons(container) {
    if (!container) return;
    const btns = container.querySelectorAll('.panel-size-btn');
    btns.forEach(btn => {
      const size = btn.getAttribute('data-size');
      btn.classList.toggle('active-size', size === this.currentSize);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setSize(size);
        btns.forEach(b => b.classList.toggle('active-size', b.getAttribute('data-size') === size));
      });
    });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// MobileBottomSheetController — Hoja inferior deslizable táctil tipo iOS
// 3 estados de snap: 'collapsed' (44px) | 'mid' (36dvh) | 'full' (78dvh)
// Arrastre 1:1, elasticidad rubber-band, inercia flick y elevación de cámara 3D
// ══════════════════════════════════════════════════════════════════════════════
class MobileBottomSheetController {
  constructor(panel, handle, options = {}) {
    this.panel = panel;
    this.handle = handle || panel;
    this.options = options;
    this.engine = options.engine || null;
    this.currentState = options.initialState || 'collapsed';
    this.isTouchDragging = false;
    this.dragStartY = 0;
    this.dragStartTime = 0;
    this.dragInitialTranslateY = 0;
    this.dragLastY = 0;
    this.dragLastTime = 0;
    this.dragVelocityY = 0;

    this._init();
  }

  isMobilePortrait() {
    return window.innerWidth <= 767 && window.innerHeight > 520;
  }

  getSnapTranslate(state) {
    if (!this.panel) return 0;
    const panelH = this.panel.offsetHeight || Math.round(window.innerHeight * 0.78);
    if (state === 'full') {
      return 0;
    } else if (state === 'mid') {
      const visibleH = Math.round(window.innerHeight * 0.36);
      return Math.max(0, panelH - visibleH);
    } else {
      // 'collapsed'
      const visibleH = 44;
      return Math.max(0, panelH - visibleH);
    }
  }

  snapTo(state, animate = true) {
    if (!this.panel) return;
    if (!this.isMobilePortrait()) return;

    this.currentState = state;

    this.panel.classList.remove('sheet-collapsed', 'sheet-mid', 'sheet-full', 'drawer-open', 'is-dragging');

    if (state === 'collapsed') {
      this.panel.classList.add('sheet-collapsed');
      if (this.engine && typeof this.engine.setCameraOffset === 'function') {
        this.engine.setCameraOffset(false);
      }
    } else if (state === 'mid') {
      this.panel.classList.add('sheet-mid');
      if (this.engine && typeof this.engine.setCameraOffset === 'function') {
        this.engine.setCameraOffset(true);
      }
    } else if (state === 'full') {
      this.panel.classList.add('sheet-full');
      if (this.engine && typeof this.engine.setCameraOffset === 'function') {
        this.engine.setCameraOffset(true);
      }
    }

    this.panel.style.transform = '';
    if (!animate) {
      this.panel.style.transition = 'none';
    } else {
      this.panel.style.transition = 'transform 0.32s cubic-bezier(0.32, 0.72, 0, 1)';
    }

    if (this.options.onStateChange) {
      this.options.onStateChange(state);
    }
  }

  toggle() {
    if (!this.isMobilePortrait()) return;
    if (this.currentState === 'collapsed') {
      this.snapTo('mid');
    } else if (this.currentState === 'mid') {
      this.snapTo('full');
    } else {
      this.snapTo('collapsed');
    }
  }

  _init() {
    if (!this.panel) return;

    if (this.handle) {
      this.handle.addEventListener('click', () => {
        if (!this.isMobilePortrait()) return;
        if (this.isTouchDragging) return;
        this.toggle();
      });
    }

    const onTouchStart = (e) => {
      if (!this.isMobilePortrait()) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const target = e.target;
      const isHandle = this.handle && (target === this.handle || this.handle.contains(target));
      const isContent = this.panel.contains(target);

      if (!isHandle && !isContent) return;

      // Permitir scroll normal si está expandido al 100% y no se arrastra la manija
      if (this.currentState === 'full' && !isHandle && this.panel.scrollTop > 4) {
        return;
      }

      this.isTouchDragging = true;
      this.dragStartY = touch.clientY;
      this.dragLastY = touch.clientY;
      this.dragStartTime = performance.now();
      this.dragLastTime = this.dragStartTime;
      this.dragVelocityY = 0;

      this.dragInitialTranslateY = this.getSnapTranslate(this.currentState);

      this.panel.classList.add('is-dragging');
      this.panel.style.transition = 'none';
      this.panel.style.transform = `translateY(${this.dragInitialTranslateY}px)`;
    };

    const onTouchMove = (e) => {
      if (!this.isTouchDragging) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const now = performance.now();
      const dy = touch.clientY - this.dragStartY;

      const dt = now - this.dragLastTime;
      if (dt > 8) {
        this.dragVelocityY = (touch.clientY - this.dragLastY) / dt;
        this.dragLastY = touch.clientY;
        this.dragLastTime = now;
      }

      if (this.currentState === 'full' && dy < 0 && this.panel.scrollTop > 0) {
        return;
      }

      let targetTranslateY = this.dragInitialTranslateY + dy;
      const minTranslateY = 0;
      const maxTranslateY = this.getSnapTranslate('collapsed');

      // Resistencia elástica amortiguada (Rubber-band)
      if (targetTranslateY < minTranslateY) {
        targetTranslateY = minTranslateY + (targetTranslateY - minTranslateY) * 0.35;
      } else if (targetTranslateY > maxTranslateY) {
        targetTranslateY = maxTranslateY + (targetTranslateY - maxTranslateY) * 0.35;
      }

      this.panel.style.transform = `translateY(${targetTranslateY}px)`;

      if (e.cancelable && ((this.handle && this.handle.contains(e.target)) || dy > 0)) {
        e.preventDefault();
      }
    };

    const onTouchEnd = (e) => {
      if (!this.isTouchDragging) return;
      this.isTouchDragging = false;

      this.panel.classList.remove('is-dragging');

      const touch = e.changedTouches[0];
      const totalDy = touch.clientY - this.dragStartY;
      const totalDt = performance.now() - this.dragStartTime;

      const midTranslateY = this.getSnapTranslate('mid');
      const collapsedTranslateY = this.getSnapTranslate('collapsed');
      const currentY = this.dragInitialTranslateY + totalDy;

      // 1. Inercia rápida (Flick / Swipe)
      if (Math.abs(this.dragVelocityY) > 0.4 || (Math.abs(totalDy) > 45 && totalDt < 320)) {
        if (totalDy < 0) {
          if (this.dragInitialTranslateY >= collapsedTranslateY - 15) {
            this.snapTo('mid');
          } else {
            this.snapTo('full');
          }
        } else {
          if (this.dragInitialTranslateY <= 20) {
            this.snapTo('mid');
          } else {
            this.snapTo('collapsed');
          }
        }
        return;
      }

      // 2. Acople magnético por distancia
      const distToFull = Math.abs(currentY - 0);
      const distToMid = Math.abs(currentY - midTranslateY);
      const distToCollapsed = Math.abs(currentY - collapsedTranslateY);

      if (distToFull <= distToMid && distToFull <= distToCollapsed) {
        this.snapTo('full');
      } else if (distToMid <= distToFull && distToMid <= distToCollapsed) {
        this.snapTo('mid');
      } else {
        this.snapTo('collapsed');
      }
    };

    this.panel.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// PWA Install Banner — Toast para "Add to Home Screen" en iOS/iPadOS
// ══════════════════════════════════════════════════════════════════════════════
class PWAInstallBanner {
  constructor() {
    // Solo mostrar en iOS/iPadOS standalone-capable y si no fue descartado
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.userAgent.includes('Mac') && 'ontouchend' in document);
    const isStandalone = window.navigator.standalone === true;
    const wasDismissed = localStorage.getItem('pwa-banner-dismissed') === '1';

    if (!isIos || isStandalone || wasDismissed) return;

    this._build();
    // Mostrar 3s después de la carga
    setTimeout(() => this._show(), 3000);
  }

  _build() {
    this.el = document.createElement('div');
    this.el.className = 'pwa-install-banner';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.el.innerHTML = `
      <div class="pwa-banner-icon">⚓</div>
      <div class="pwa-banner-text">
        <div class="pwa-banner-title">Instalar como App</div>
        <div class="pwa-banner-desc">
          Tocá <strong>Compartir</strong> (□↑) y luego<br>
          <strong>"Agregar al inicio"</strong> para usar sin internet
        </div>
      </div>
      <button class="pwa-banner-close" aria-label="Cerrar">✕</button>
    `;
    document.body.appendChild(this.el);

    this.el.querySelector('.pwa-banner-close').addEventListener('click', () => {
      this._dismiss();
    });

    // Auto-cerrar después de 12s
    setTimeout(() => this._dismiss(), 12000);
  }

  _show() {
    if (this.el) this.el.classList.add('visible');
  }

  _dismiss() {
    if (!this.el) return;
    this.el.classList.remove('visible');
    try { localStorage.setItem('pwa-banner-dismissed', '1'); } catch(e) {}
    setTimeout(() => this.el?.remove(), 400);
  }
}

export class SimulatorHUD {
  constructor(windSystem, boat, environment, otherVessel, ripaEngine, ialaSystem, anchorSystem, weatherSystem, engine = null, windVisualizer = null) {
    this.wind = windSystem;
    this.boat = boat;
    this.env = environment;
    this.otherVessel = otherVessel;
    this.ripa = ripaEngine;
    this.iala = ialaSystem;
    this.anchor = anchorSystem;
    this.weather = weatherSystem;
    this.engine = engine;
    this.windVis = windVisualizer;

    this.currentMode = 'wind'; // 'wind', 'ripa', 'iala', 'anchor'
    this.ialaGame2D = new IalaGame2D();

    // ── Optimización Three.js para iPad: limitar DPR a 2x ───────────
    if (this.engine && this.engine.renderer) {
      const dpr = Math.min(window.devicePixelRatio, 2);
      this.engine.renderer.setPixelRatio(dpr);
    }

    // ── Throttle del loop cuando app está en background ──────────────
    this._setupVisibilityThrottle();

    this.initDOM();
    this.populateRipaNavigation();
    this.bindEvents();

    // ── Inicializar sistema de paneles redimensionables ───────────────
    this._initPanelManagers();

    // ── Banner de instalación PWA ─────────────────────────────────────
    new PWAInstallBanner();

    // ── Registrar Service Worker ──────────────────────────────────────
    this._registerServiceWorker();

    this.update();
  }

  /** Registra el Service Worker para soporte offline y auto-actualización */
  _registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });

      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' })
          .then(reg => {
            if (import.meta.env?.DEV) console.log('⚓ SW registrado:', reg.scope);
            if (reg.waiting) {
              reg.waiting.postMessage('SKIP_WAITING');
            }
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                  if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    newWorker.postMessage('SKIP_WAITING');
                  }
                });
              }
            });
          })
          .catch(err => {
            if (import.meta.env?.DEV) console.warn('SW no disponible:', err);
          });
      });
    }
  }

  /** Throttle del game loop cuando la pestaña está en background */
  _setupVisibilityThrottle() {
    if (!this.engine) return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        // Pausar o reducir FPS a 1fps cuando está en background
        this.engine.setThrottled(true);
      } else {
        this.engine.setThrottled(false);
      }
    });
  }

  /** Inicializa PanelManagers para brújula y telemetría */
  _initPanelManagers() {
    // Brújula
    if (this.compassWidget) {
      this.compassPM = new PanelManager(this.compassWidget, 'compass');
      const sizeCtrl = this.compassWidget.querySelector('.panel-size-controls');
      this.compassPM.bindSizeButtons(sizeCtrl);
    }
    // Telemetría
    if (this.telemetryCard) {
      this.telemetryPM = new PanelManager(this.telemetryCard, 'telemetry');
      const sizeCtrl = this.telemetryCard.querySelector('.panel-size-controls');
      this.telemetryPM.bindSizeButtons(sizeCtrl);
    }
  }

  initDOM() {
    // 1. Barra superior unificada con los 4 grandes ejes temáticos del curso PNA
    this.header = document.createElement('header');
    this.header.className = 'sim-header';
    this.header.innerHTML = `
      <div class="sim-header-top-row">
        <div class="sim-brand">
          <div class="sim-badge">⚓ CURSO DE TIMONEL PNA</div>
          <h1>Simulador Náutico 3D</h1>
        </div>

        <nav class="app-global-nav" aria-label="Secciones principales de la plataforma">
          <a href="index.html" class="app-nav-btn" title="Exploración 3D de piezas, casco, jarcias y aparejos">
            <span class="nav-btn-icon">⛵</span> <span class="nav-btn-text">Partes 3D</span>
          </a>
          <a href="simulador.html" class="app-nav-btn active" title="Simulador interactivo 3D de navegación, viento real/aparente y RIPA">
            <span class="nav-btn-icon">🧭</span> <span class="nav-btn-text">Simulador 3D</span>
          </a>
          <a href="apuntes.html" class="app-nav-btn" title="Manual teórico oficial completo y banco de exámenes PNA">
            <span class="nav-btn-icon">📖</span> <span class="nav-btn-text">Apuntes & Examen</span>
          </a>
        </nav>

        <div class="sim-header-actions">
          <button id="btn-env-settings" class="sim-btn" title="Ajustar brillo del sol, agua y viento 3D">☀️ <span class="btn-text">Luz</span></button>
          <button id="btn-night-toggle" class="sim-btn sim-btn-night" title="Alternar modo noche y luces reglamentarias de navegación">🌙 <span class="btn-text">Noche</span></button>
          <button id="btn-notes-toggle" class="sim-btn" title="Abrir apuntes rápidos del tema actual">📖 <span class="btn-text">Guía</span></button>
          <button id="btn-shortcuts-help" class="sim-btn" title="Atajos de teclado (Desktop)" aria-label="Atajos de teclado">⌨️</button>
          <button id="btn-toggle-hud" class="sim-btn" title="Ocultar interfaz para vista panorámica 3D (Atajo: H)" aria-label="Ocultar interfaz visual">👁️ <span class="btn-text">HUD</span></button>
        </div>
      </div>

      <div class="sim-mode-selector" role="tablist" aria-label="Ejes temáticos del simulador">
        <button class="mode-tab active" role="tab" id="tab-wind" aria-selected="true" aria-controls="sim-controls-panel" data-mode="wind" title="Física de viento real, aparente y trimado">🧭 Viento & Clima</button>
        <button class="mode-tab" role="tab" id="tab-ripa" aria-selected="false" data-mode="ripa" title="Reglamento Internacional para Prevenir Abordajes: 10 ejercicios interactivos">⚖️ RIPA (10 Cruces)</button>
        <button class="mode-tab" role="tab" id="tab-iala" aria-selected="false" data-mode="iala" title="Navegación 2D Pixel-Art · Carta Náutica del Río de la Plata, Balizamiento IALA Región B y Viento">🗺️ Navegación 2D & IALA B</button>
        <button class="mode-tab" role="tab" id="tab-anchor" aria-selected="false" data-mode="anchor" title="Reglas y física de fondeo, filado y círculo de borneo">⚓ Fondeo & Borneo</button>
      </div>
    `;
    document.body.appendChild(this.header);

    // 1c. Backdrop para cerrar telemetría móvil al tocar fondo
    this.mobBackdrop = document.createElement('div');
    this.mobBackdrop.className = 'mob-telemetry-backdrop';
    this.mobBackdrop.id = 'mob-telemetry-backdrop';
    this.mobBackdrop.setAttribute('aria-label', 'Cerrar detalle de telemetría');
    document.body.appendChild(this.mobBackdrop);

    // 1d. Pastilla Náutica Móvil Unificada (Smartphones < 768px)
    this.mobilePill = document.createElement('div');
    this.mobilePill.className = 'sim-mobile-pill';
    this.mobilePill.id = 'sim-mobile-pill';
    this.mobilePill.setAttribute('role', 'button');
    this.mobilePill.setAttribute('tabindex', '0');
    this.mobilePill.setAttribute('aria-label', 'Toca para ver o cerrar detalle de telemetría y rosa náutica');
    this.mobilePill.innerHTML = `
      <div class="mob-pill-content">
        <span class="mob-pill-item"><span class="mob-pill-icon">🧭</span> <strong id="mob-hdg">0°</strong></span>
        <span class="mob-pill-sep">·</span>
        <span class="mob-pill-item"><span class="mob-pill-icon">⛵</span> <strong id="mob-speed">0.0</strong> <small>kts</small></span>
        <span class="mob-pill-sep">·</span>
        <span class="mob-pill-badge" id="mob-point">Ceñida</span>
        <span class="mob-pill-expand-icon">ℹ️</span>
      </div>
    `;
    document.body.appendChild(this.mobilePill);

    // 1b. Panel de Ajustes de Luz y Agua (Brillo solar, posición y transparencia de oleaje)
    this.envCard = document.createElement('div');
    this.envCard.className = 'sim-env-card sheet-collapsed';
    this.envCard.setAttribute('role', 'dialog');
    this.envCard.setAttribute('aria-label', 'Ajustes de Luz, Agua y Viento');
    this.envCard.style.display = 'none';
    this.envCard.innerHTML = `
      <div class="ctrl-drawer-handle sheet-drag-handle" id="env-drawer-toggle" role="button" tabindex="0" aria-label="Deslizar ajustes de luz y agua">
        <div class="drawer-pill"></div>
        <div class="drawer-bar-info">
          <span class="dbi-badge">☀️ Luz y Agua</span>
          <span class="dbi-val">Entorno 3D</span>
          <span class="dbi-arrow" id="env-dbi-arrow">▲</span>
        </div>
      </div>
      <div class="env-card-header">
        <span>☀️ Ajustes de Luz, Agua y Viento</span>
        <button id="btn-env-close" class="btn-env-close" aria-label="Cerrar ajustes de luz">✕</button>
      </div>
      <div class="env-card-body">
        <div class="env-section">
          <div class="env-section-title">☀️ Iluminación Solar Diurna</div>
          <div class="env-row">
            <label>Brillo Solar: <strong id="lbl-sun-brightness">1.6x</strong></label>
            <input type="range" id="slider-sun-brightness" min="0.5" max="2.5" step="0.1" value="1.6" aria-label="Brillo solar">
          </div>
          <div class="env-row">
            <label>Posición / Altura del Sol: <strong id="lbl-sun-elevation">42°</strong></label>
            <input type="range" id="slider-sun-elevation" min="15" max="80" step="1" value="42" aria-label="Altura del sol en grados">
          </div>
        </div>

        <div class="env-section">
          <div class="env-section-title">🌊 Simulación del Agua</div>
          <div class="env-row">
            <label>Transparencia / Opacidad: <strong id="lbl-water-opacity">65%</strong></label>
            <input type="range" id="slider-water-opacity" min="0.15" max="0.95" step="0.05" value="0.65" aria-label="Transparencia del agua">
          </div>
          <div class="env-row">
            <label>Animación de Oleaje:</label>
            <div class="env-toggle-group">
              <button id="btn-waves-on" class="env-toggle-btn active">🌊 Ondulante</button>
              <button id="btn-waves-off" class="env-toggle-btn">🧊 Calma (0% CPU)</button>
            </div>
          </div>
          <div class="env-row" id="row-wave-height">
            <label>Altura de Olas: <strong id="lbl-wave-height">0.07 m</strong></label>
            <input type="range" id="slider-wave-height" min="0.02" max="0.20" step="0.01" value="0.07" aria-label="Altura de olas en metros">
          </div>
        </div>

        <div class="env-section">
          <div class="env-section-title">💨 Flujo de Viento 3D (Aerodinámica)</div>
          <div class="env-row">
            <label>Animación de Viento:</label>
            <div class="env-toggle-group">
              <button id="btn-wind-lines-on" class="env-toggle-btn active">💨 Activo</button>
              <button id="btn-wind-lines-off" class="env-toggle-btn">🚫 Oculto (0% CPU)</button>
            </div>
          </div>
          <div class="env-row" id="row-wind-opacity">
            <label>Visibilidad / Opacidad: <strong id="lbl-wind-opacity">70%</strong></label>
            <input type="range" id="slider-wind-opacity" min="0.2" max="1.0" step="0.05" value="0.7" aria-label="Opacidad de líneas de viento">
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(this.envCard);

    // 2. Widget de Rosa Náutica y Viento (Modo Viento)
    this.compassWidget = document.createElement('div');
    this.compassWidget.className = 'sim-compass-card';
    this.compassWidget.innerHTML = `
      <div class="compass-header">
        <span class="compass-title" title="Rosa de los Vientos">🧭 Rosa<span class="compass-title-long"> de los Vientos</span></span>
        <span class="compass-legend-tws" id="compass-tws">14 kts</span>
        <div class="panel-size-controls" title="Cambiar tamaño del panel">
          <button class="panel-size-btn" data-size="collapsed" title="Colapsar panel de rosa" aria-label="Colapsar panel brújula">−</button>
          <button class="panel-size-btn active-size" data-size="normal" title="Tamaño normal" aria-label="Tamaño normal brújula">□</button>
          <button class="panel-size-btn" data-size="expanded" title="Expandir panel" aria-label="Expandir panel brújula">+</button>
        </div>
      </div>
      <div class="compass-dial-container">
        <svg viewBox="0 0 200 200" class="compass-svg" role="img" aria-label="Rosa de los vientos indicando viento real y rumbo de proa">
          <circle cx="100" cy="100" r="90" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
          <circle cx="100" cy="100" r="75" fill="none" stroke="rgba(56,189,248,0.15)" stroke-width="1" stroke-dasharray="2,4"/>
          
          <text x="100" y="24" text-anchor="middle" class="c-cardinal north">N (0°)</text>
          <text x="182" y="104" text-anchor="middle" class="c-cardinal">E (90°)</text>
          <text x="100" y="186" text-anchor="middle" class="c-cardinal">S (180°)</text>
          <text x="20" y="104" text-anchor="middle" class="c-cardinal">W (270°)</text>

          <!-- Zona muerta (no go zone) sombreada -->
          <path d="M 100 100 L 70 28 A 90 90 0 0 1 130 28 Z" fill="rgba(239,68,68,0.18)"/>

          <!-- Aguja de Viento Real (Cian) -->
          <g id="needle-wind" transform="rotate(0 100 100)">
            <line x1="100" y1="26" x2="100" y2="100" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
            <polygon points="100,14 94,30 106,30" fill="#38bdf8"/>
            <circle cx="100" cy="100" r="4" fill="#38bdf8"/>
          </g>

          <!-- Aguja de Rumbo de Proa del Barco (Dorado) -->
          <g id="needle-boat" transform="rotate(0 100 100)">
            <polygon points="100,32 93,115 107,115" fill="rgba(245,158,11,0.3)" stroke="#f59e0b" stroke-width="2"/>
            <polygon points="100,22 95,36 105,36" fill="#f59e0b"/>
            <circle cx="100" cy="100" r="5" fill="#f59e0b"/>
          </g>
        </svg>
      </div>
      <div class="compass-footer">
        <div class="compass-legend-item" title="Dirección de donde sopla el viento">
          <span class="legend-dot cyan"></span> Viento: <strong id="val-twd">0°</strong>
        </div>
        <div class="compass-legend-item" title="Rumbo hacia donde apunta la proa">
          <span class="legend-dot gold"></span> Rumbo: <strong id="val-hdg">0°</strong>
        </div>
      </div>
      <div class="compass-subtext">Sector rojo = Zona prohibida / Barco enfachado</div>
    `;
    document.body.appendChild(this.compassWidget);

    // 3. Tarjeta de Telemetría Dinámica Náutica
    this.telemetryCard = document.createElement('div');
    this.telemetryCard.className = 'sim-telemetry-card';
    this.telemetryCard.innerHTML = `
      <div class="tel-header-row panel-double-tap-zone">
        <span class="tel-label" style="color:var(--accent-cyan);font-size:0.78rem;">📊 Telemetría</span>
        <div class="panel-size-controls" title="Cambiar tamaño del panel">
          <button class="panel-size-btn" data-size="collapsed" title="Colapsar" aria-label="Colapsar panel telemetría">−</button>
          <button class="panel-size-btn active-size" data-size="normal" title="Normal" aria-label="Tamaño normal telemetría">□</button>
          <button class="panel-size-btn" data-size="expanded" title="Expandir" aria-label="Expandir panel telemetría">+</button>
        </div>
      </div>
      <div class="tel-row-point">
        <span class="tel-label">Punto de la Vela:</span>
        <span class="tel-point-badge" id="tel-point">Calculando rumbo...</span>
      </div>
      <div class="tel-metrics-grid">
        <div class="metric-box" title="Velocidad sobre el agua calculada con diagrama polar del velero">
          <span class="m-val" id="tel-speed">0.0</span>
          <span class="m-unit">NUDOS (VELOCIDAD)</span>
        </div>
        <div class="metric-box" title="Inclinación lateral del casco por fuerza escorante del viento">
          <span class="m-val" id="tel-heel">0°</span>
          <span class="m-unit">ESCORA</span>
        </div>
        <div class="metric-box" title="Viento resultante a bordo combinando viento real con la marcha del barco">
          <span class="m-val" id="tel-app-wind">14.0</span>
          <span class="m-unit">VIENTO APARENTE</span>
        </div>
        <div class="metric-box" title="Banda por donde ingresa el viento según RIPA regla 12">
          <span class="m-val" id="tel-tack">Estribor</span>
          <span class="m-unit" id="tel-tack-rule">🟢 PREFERENCIA (RIPA 12)</span>
        </div>
      </div>
      <div class="tel-eval-box" id="tel-eval">
        Ajustando trimado aerodinámico...
      </div>
    `;
    document.body.appendChild(this.telemetryCard);


    const isTabletOrDesktop = window.innerWidth >= 768;

    // 4. Tarjeta interactiva para ejercicios RIPA (Modo RIPA)
    this.ripaCard = document.createElement('div');
    this.ripaCard.className = `sim-ripa-card${isTabletOrDesktop ? '' : ' sheet-collapsed'}`;
    this.ripaCard.style.display = 'none';
    this.ripaCard.innerHTML = `
      <div class="ctrl-drawer-handle sheet-drag-handle" id="ripa-drawer-toggle" role="button" tabindex="0" aria-label="Abrir o cerrar panel RIPA">
        <div class="drawer-pill"></div>
        <div class="drawer-bar-info">
          <span class="dbi-badge">⚖️ Maniobras RIPA</span>
          <span class="dbi-val" id="ripa-drawer-summary">Reglas de cruce & preferencia</span>
          <span class="dbi-arrow" id="ripa-dbi-arrow">▲</span>
        </div>
      </div>
      <div class="ripa-header">
        <div class="ripa-top-bar">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="ripa-badge" id="ripa-badge">⚖️ EJERCICIO 1 DE 10</span>
            <span id="ripa-progress-badge" style="font-size:0.68rem;font-weight:800;color:var(--accent-emerald);background:rgba(16,185,129,0.15);padding:2px 7px;border-radius:6px;border:1px solid rgba(16,185,129,0.3);">0/10 ✓</span>
          </div>
          <div class="ripa-nav-actions">
            <button id="btn-ripa-prev" class="ripa-nav-btn" title="Ejercicio anterior" aria-label="Ejercicio anterior">◀ Ant</button>
            <button id="btn-ripa-next" class="ripa-nav-btn" title="Siguiente ejercicio" aria-label="Siguiente ejercicio">Sig ▶</button>
            <button id="btn-ripa-reset" class="ripa-nav-btn" title="Reiniciar posiciones de los barcos" aria-label="Reiniciar simulación de cruce">🔄 Repetir</button>
          </div>
        </div>

        <div class="ripa-pills-bar" id="ripa-pills-bar"></div>

        <select id="select-ripa-scenario" class="ripa-select" aria-label="Seleccionar caso de colisión RIPA"></select>
      </div>

      <div class="ripa-tactical-banner role-privilegiado" id="ripa-tactical-banner">
        🟢 TU BARCO: TIENE PREFERENCIA (Mantiene Rumbo)
      </div>

      <p class="ripa-desc" id="ripa-desc">Cargando situación...</p>

      <div class="ripa-quiz-box">
        <div class="ripa-question" id="ripa-question">¿Quién tiene derecho de paso?</div>
        <div class="ripa-options-group" id="ripa-options"></div>
        <div class="ripa-feedback" id="ripa-feedback"></div>
      </div>
    `;
    document.body.appendChild(this.ripaCard);

    // 5. Tarjeta informativa de Boyado IALA B (Modo IALA)
    this.ialaCard = document.createElement('div');
    this.ialaCard.className = `sim-iala-card${isTabletOrDesktop ? '' : ' sheet-collapsed'}`;
    this.ialaCard.style.display = 'none';
    this.ialaCard.innerHTML = `
      <div class="ctrl-drawer-handle sheet-drag-handle" id="iala-drawer-toggle" role="button" tabindex="0" aria-label="Abrir o cerrar panel IALA">
        <div class="drawer-pill"></div>
        <div class="drawer-bar-info">
          <span class="dbi-badge">📍 Boyado IALA B</span>
          <span class="dbi-val">Señalización marítima (Argentina)</span>
          <span class="dbi-arrow" id="iala-dbi-arrow">▲</span>
        </div>
      </div>
      <div class="iala-header">
        <span class="iala-badge">📍 SISTEMA IALA B (ARGENTINA)</span>
      </div>
      <div class="iala-rules-content">
        <p class="iala-motto"><strong>Regla de Oro en Región B:</strong> Al ingresar de mar a puerto, se deja <span style="color:#ef4444;font-weight:700;">ROJO A BABOR</span> y <span style="color:#22c55e;font-weight:700;">VERDE A ESTRIBOR</span>.</p>
        <div class="iala-buoy-pills">
          <div class="buoy-pill green">
            <span class="bp-icon">▲</span>
            <div><strong>Canal Estribor</strong>: Verde, cónica, destello Fl G. Número impar.</div>
          </div>
          <div class="buoy-pill red">
            <span class="bp-icon">■</span>
            <div><strong>Canal Babor</strong>: Roja, cilíndrica, destello Fl R. Número par.</div>
          </div>
          <div class="buoy-pill black">
            <span class="bp-icon">●●</span>
            <div><strong>Peligro Aislado</strong>: Negra con franjas rojas, dos esferas. Fl(2) W 5s.</div>
          </div>
          <div class="buoy-pill safe">
            <span class="bp-icon">⚪</span>
            <div><strong>Aguas Seguras</strong>: Franjas rojas/blancas, una esfera. Recalada.</div>
          </div>
        </div>
        <div class="iala-tips">
          Observa los destellos de luz nocturnos sobre el agua y la geometría de las marcas de tope.
        </div>
      </div>
    `;
    document.body.appendChild(this.ialaCard);

    // 6. Tarjeta interactiva de Fondeo y Círculo de Borneo (Modo Fondeo)
    this.anchorCard = document.createElement('div');
    this.anchorCard.className = `sim-anchor-card${isTabletOrDesktop ? '' : ' sheet-collapsed'}`;
    this.anchorCard.style.display = 'none';
    this.anchorCard.innerHTML = `
      <div class="ctrl-drawer-handle sheet-drag-handle" id="anchor-drawer-toggle" role="button" tabindex="0" aria-label="Abrir o cerrar panel de Fondeo">
        <div class="drawer-pill"></div>
        <div class="drawer-bar-info">
          <span class="dbi-badge">⚓ Fondeo & Borneo</span>
          <span class="dbi-val" id="anchor-drawer-summary">Cálculo de filado PNA</span>
          <span class="dbi-arrow" id="anchor-dbi-arrow">▲</span>
        </div>
      </div>
      <div class="anchor-header">
        <span class="anchor-badge">⚓ MANIOBRA DE FONDEO Y BORNEO (PNA)</span>
      </div>
      <div class="anchor-status-banner success" id="anchor-status-banner">
        🟢 FONDEO SEGURO Y REGLAMENTARIO (PNA)
      </div>
      <div class="anchor-scope-box">
        <div>
          <div class="scope-val" id="anchor-scope-val">6.0:1</div>
          <div class="scope-desc">Relación de Filado (Scope)</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:1.1rem;font-weight:700;color:#38bdf8;" id="anchor-radius-val">29 m</div>
          <div class="scope-desc">Radio de Borneo</div>
        </div>
      </div>
      <div class="anchor-sliders-group">
        <div class="anchor-slider-row" title="Profundidad de la columna de agua bajo el casco">
          <label>Profundidad (Sonda): <strong id="lbl-anchor-depth">4.0 m</strong></label>
          <input type="range" id="slider-anchor-depth" min="2" max="10" step="0.5" value="4" aria-label="Profundidad de sonda en metros">
        </div>
        <div class="anchor-slider-row" title="Longitud de cadena y cabo arrojada al fondo marino">
          <label>Cadena/Cabo Filado: <strong id="lbl-anchor-rode">24 m</strong></label>
          <input type="range" id="slider-anchor-rode" min="6" max="50" step="1" value="24" aria-label="Cadena o cabo filado en metros">
        </div>
        <div class="anchor-slider-row" title="Dirección de donde sopla el viento que ejerce fuerza de arrastre">
          <label>Dirección del Viento: <strong id="lbl-anchor-wind">90°</strong></label>
          <input type="range" id="slider-anchor-wind" min="0" max="359" value="90" aria-label="Dirección del viento de fondeo en grados">
        </div>
        <div class="anchor-slider-row" title="Rumbo y velocidad de la corriente de marea en el fondeadero">
          <label>Corriente de Marea: <strong id="lbl-anchor-curr">120° (1.2 kts)</strong></label>
          <input type="range" id="slider-anchor-curr" min="0" max="359" value="120" aria-label="Dirección de corriente de marea en grados">
        </div>
      </div>
      <p class="anchor-advice" id="anchor-advice">
        Catenaria óptima. La tracción horizontal clava las uñas Danforth profundamente en el fango.
      </p>
    `;
    document.body.appendChild(this.anchorCard);

    // 7. Panel de Control Táctil Inferior: Rumbos, Clima Rioplatense, Rizos y Sliders
    this.controlsCard = document.createElement('div');
    this.controlsCard.className = `sim-controls-panel${isTabletOrDesktop ? ' drawer-open' : ' sheet-collapsed'}`;
    this.controlsCard.id = 'sim-controls-panel';
    this.controlsCard.innerHTML = `
      <div class="ctrl-drawer-handle" id="ctrl-drawer-toggle" role="button" tabindex="0" aria-label="Abrir o cerrar panel de controles náuticos">
        <div class="drawer-pill"></div>
        <div class="drawer-bar-info">
          <span class="dbi-badge">🎮 Controles</span>
          <span class="dbi-val" id="dbi-summary">0° · 15 kts · 0.0 kts</span>
          <span class="dbi-arrow" id="dbi-arrow">${isTabletOrDesktop ? '▼' : '▲'}</span>
        </div>
      </div>

      <div class="ctrl-drawer-content" id="ctrl-drawer-content">
        <div class="sim-mission-bar" id="sim-mission-bar">
          <span class="mission-text" id="mission-text">🎯 <strong>Práctica 1/3:</strong> Poné el velero en <strong>Ceñida</strong> y cazá las escotas hasta superar <strong>4.5 nudos</strong>.</span>
          <div class="mission-actions">
            <button id="btn-mission-next" class="btn-mission-next" style="display:none;">Siguiente ▶</button>
            <button id="btn-mission-dismiss" class="btn-mission-dismiss" title="Ocultar guía práctica" aria-label="Ocultar práctica">✕</button>
          </div>
        </div>

        <div class="ctrl-row-presets">
          <span class="ctrl-label">Rumbos de Examen:</span>
          <div class="ctrl-preset-btns">
            <button class="btn-preset" data-heading="0" title="0°: Proa al ojo del viento (Zona de exclusión)">Proa Viento</button>
            <button class="btn-preset active" data-heading="45" title="45°: Navegación cerrada contra el viento">Ceñida</button>
            <button class="btn-preset" data-heading="90" title="90°: Viento entra perpendicular por el costado">Través</button>
            <button class="btn-preset" data-heading="135" title="135°: Viento entra por la aleta (rumbo franco)">Un Largo</button>
            <button class="btn-preset" data-heading="180" title="180°: Viento entra directo por el espejo de popa">Popa</button>
          </div>
          <button id="btn-auto-trim" class="btn-auto-trim" title="Cazar/filar automáticamente para máximo rendimiento según el rumbo actual (Atajo: T)">🎯 Trimado Óptimo</button>
          <button id="btn-toggle-wind-lines" class="btn-toggle-wind-lines active" title="Alternar líneas de flujo aerodinámico de viento 3D">💨 Viento 3D: ON</button>
          <button id="btn-toggle-advanced" class="btn-advanced-toggle active" title="Mostrar u ocultar controles manuales detallados">🎚️ Sliders</button>
        </div>

        <div class="ctrl-row-weather">
          <span class="ctrl-label">Clima:</span>
          <div class="ctrl-weather-btns">
            <button class="btn-weather-quick active" data-preset="virazon" title="Brisa térmica estival del Este">🌊 Virazón (E 15k)</button>
            <button class="btn-weather-quick" data-preset="sudestada" title="Viento húmedo con crecida y oleaje corto">🌪️ Sudestada (SE 26k)</button>
            <button class="btn-weather-quick" data-preset="pampero" title="Frente frío del SW con ráfagas violentas">⚡ Pampero (SW 34k)</button>
            <button class="btn-weather-quick" data-preset="calma_norte" title="Viento suave del Norte y río calmo">☀️ Calma Norte</button>
            <button class="btn-weather-quick" data-preset="custom" id="btn-weather-custom" title="Ajuste manual libre">⚙️ Personalizado</button>
          </div>
          <span class="ctrl-label" style="margin-left:6px;">Rizos:</span>
          <div class="ctrl-reef-btns">
            <button class="btn-reef-quick active" data-reef="0" title="100% paño completo">100%</button>
            <button class="btn-reef-quick" data-reef="1" title="1er Rizo: reduce 30% la superficie mayor">1° Rizo</button>
            <button class="btn-reef-quick" data-reef="2" title="2do Rizo: reduce 60% la superficie para vientos duros">2° Rizo</button>
          </div>
        </div>

        <div class="weather-info-box" id="weather-info-box">
          🌊 <strong>Virazón Costera:</strong> Brisa térmica regular de la tarde desde el Este (15 kts). Condiciones ideales con aparejo completo.
        </div>

        <div class="ctrl-row-sliders">
          <div class="slider-card" title="Rumbo de proa en grados sexagesimales (0° a 359°)">
            <label>Rumbo Barco: <strong id="lbl-hdg">0°</strong></label>
            <input type="range" id="slider-hdg" min="0" max="359" value="0" aria-label="Rumbo de proa en grados">
          </div>
          <div class="slider-card" title="Dirección de donde sopla el viento real (0° = Norte, 90° = Este)">
            <label>Dirección Viento: <strong id="lbl-wind-dir">90°</strong></label>
            <input type="range" id="slider-wind-dir" min="0" max="359" value="90" aria-label="Dirección del viento real en grados">
          </div>
          <div class="slider-card" title="Intensidad o fuerza del viento real medida en nudos náuticos (kts)">
            <label>Intensidad Viento: <strong id="lbl-wind-spd">15 kts</strong></label>
            <input type="range" id="slider-wind-spd" min="4" max="35" value="15" aria-label="Intensidad del viento en nudos">
          </div>
          <div class="slider-card" title="Cabo de control de la vela mayor: cazá (baja %) en ceñida o filá (sube %) en rumbos francos">
            <label>Escota Mayor: <strong id="lbl-main-sheet">25%</strong></label>
            <input type="range" id="slider-main-sheet" min="0" max="100" value="25" aria-label="Tensión de escota de vela mayor">
          </div>
          <div class="slider-card" title="Cabo de control del foque de proa: cazá o filá para equilibrar el centro vélico con el timón">
            <label>Escota Foque: <strong id="lbl-jib-sheet">25%</strong></label>
            <input type="range" id="slider-jib-sheet" min="0" max="100" value="25" aria-label="Tensión de escota de foque">
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(this.controlsCard);

    // 8. Drawer de Apuntes
    this.notesDrawer = document.createElement('aside');
    this.notesDrawer.className = 'sim-notes-drawer';
    this.notesDrawer.setAttribute('role', 'dialog');
    this.notesDrawer.setAttribute('aria-label', 'Cuaderno de Estudio Náutico PNA');
    this.notesDrawer.innerHTML = `
      <div class="notes-header">
        <h3>📖 Guía Rápida · Timonel PNA</h3>
        <button id="btn-notes-close" class="btn-notes-close" aria-label="Cerrar cuaderno de apuntes">✕</button>
      </div>
      <a href="apuntes.html" class="notes-full-portal-link">📚 Abrir Manual Completo y Examen Oficial (130 Q) →</a>
      <div class="notes-search-container">
        <input type="text" id="notes-search-input" class="notes-search-input" placeholder="🔍 Buscar temas, maniobras, boyas, luces, mareas..." autocomplete="off" />
        <button id="btn-notes-search-clear" class="notes-search-clear" title="Borrar búsqueda" style="display:none;">✕</button>
      </div>
      <div class="notes-filter-bar" id="notes-filter-bar">
        <button class="notes-pill active" data-filter="all">Todos</button>
        <button class="notes-pill" data-filter="modulo1Nomenclatura">⛵ Mód 1</button>
        <button class="notes-pill" data-filter="modulo2EstabilidadViento">💨 Mód 2</button>
        <button class="notes-pill" data-filter="modulo3Coordenadas">🧭 Mód 3</button>
        <button class="notes-pill" data-filter="modulo4BoyadoIala">🔴 Mód 4</button>
        <button class="notes-pill" data-filter="modulo5LucesMarcasRipa">💡 Mód 5</button>
        <button class="notes-pill" data-filter="modulo6SenalesMareas">🌊 Mód 6</button>
        <button class="notes-pill" data-filter="modulo7Fondeo">⚓ Mód 7</button>
        <button class="notes-pill" data-filter="modulo8Meteorologia">🌦️ Mód 8</button>
        <button class="notes-pill" data-filter="modulo9BarcosRippa">⚖️ Mód 9</button>
        <button class="notes-pill" data-filter="modulo10MalTiempo">⛈️ Mód 10</button>
        <button class="notes-pill" data-filter="modulo11AbatimientoDeriva">📐 Mód 11</button>
        <button class="notes-pill" data-filter="modulo12Averias">🛠️ Mód 12</button>
        <button class="notes-pill" data-filter="modulo13ComunicacionesReglamentacion">📻 Mód 13</button>
        <button class="notes-pill" data-filter="fondeoBorneo">⚓ Fondeo</button>
        <button class="notes-pill" data-filter="meteorologia">🌩️ Meteo</button>
        <button class="notes-pill pill-quiz" data-filter="quiz">📝 Exámenes (${COURSE_QUIZZES.reduce((a, qm) => a + qm.questions.length, 0)} Q)</button>
        <button class="notes-pill" data-filter="glosario">📖 Glosario</button>
      </div>
      <div class="notes-body" id="notes-content"></div>
    `;
    document.body.appendChild(this.notesDrawer);

    // 9. Toast informativo y Modal de Atajos de Teclado (Desktop)
    this.hudToast = document.createElement('div');
    this.hudToast.className = 'hud-toast';
    this.hudToast.setAttribute('role', 'status');
    this.hudToast.setAttribute('aria-live', 'polite');
    document.body.appendChild(this.hudToast);

    this.shortcutsModal = document.createElement('div');
    this.shortcutsModal.className = 'sim-shortcuts-modal';
    this.shortcutsModal.id = 'sim-shortcuts-modal';
    this.shortcutsModal.setAttribute('role', 'dialog');
    this.shortcutsModal.setAttribute('aria-modal', 'true');
    this.shortcutsModal.setAttribute('aria-label', 'Atajos de teclado del simulador');
    this.shortcutsModal.innerHTML = `
      <div class="shortcuts-card">
        <div class="env-card-header">
          <span>⌨️ Atajos de Teclado (Desktop)</span>
          <button id="btn-shortcuts-close" class="btn-env-close" aria-label="Cerrar atajos">✕</button>
        </div>
        <div class="shortcuts-list">
          <div class="shortcut-row"><span>Virar a Babor / Estribor (±5°)</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>
          <div class="shortcut-row"><span>Cazar / Filar Escota Mayor</span><span><kbd>A</kbd> <kbd>D</kbd></span></div>
          <div class="shortcut-row"><span>Cazar / Filar Escota Foque</span><span><kbd>Q</kbd> <kbd>E</kbd></span></div>
          <div class="shortcut-row"><span>Trimado Óptimo Automático</span><span><kbd>T</kbd></span></div>
          <div class="shortcut-row"><span>Alternar Modo Día / Noche</span><span><kbd>N</kbd></span></div>
          <div class="shortcut-row"><span>Ocultar / Mostrar Interfaz (HUD)</span><span><kbd>H</kbd></span></div>
          <div class="shortcut-row"><span>Abrir / Cerrar esta ayuda</span><span><kbd>?</kbd></span></div>
        </div>
      </div>
    `;
    document.body.appendChild(this.shortcutsModal);

    this.createLightbox();
    this.populateNotes();
  }

  showToast(msg, duration = 2600) {
    if (!this.hudToast) return;
    this.hudToast.textContent = msg;
    this.hudToast.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.hudToast.classList.remove('visible');
    }, duration);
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
      if (e.key === 'Escape' && modal.classList.contains('open')) this.closeLightbox();
    });
  }

  closeLightbox() {
    const modal = document.getElementById('sim-lightbox-modal');
    if (modal) modal.classList.remove('open');
  }

  resolveAssetUrl(url) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }
    const cleanPath = url.replace(/^(\.\/|\/)+/, '');
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const repoName = (pathParts.length > 0 && pathParts[0] !== 'simulador.html' && pathParts[0] !== 'index.html') ? pathParts[0] : '';

    if (repoName && !window.location.origin.includes('localhost') && !window.location.origin.includes('127.0.0.1')) {
      return `/${repoName}/${cleanPath}`;
    }
    return `./${cleanPath}`;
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

  populateRipaNavigation() {
    const pillsContainer = document.getElementById('ripa-pills-bar');
    const select = document.getElementById('select-ripa-scenario');
    if (!pillsContainer || !select) return;

    const list = this.ripa.getScenarioList();
    pillsContainer.innerHTML = '';
    select.innerHTML = '';

    list.forEach(scen => {
      const pill = document.createElement('button');
      pill.className = 'ripa-pill';
      pill.setAttribute('data-key', scen.id);
      pill.setAttribute('title', `${scen.number}. ${scen.badge} - ${scen.title}`);
      pill.textContent = scen.number;
      pillsContainer.appendChild(pill);

      const opt = document.createElement('option');
      opt.value = scen.id;
      opt.textContent = `${scen.number}. ${scen.badge} — ${scen.title}`;
      select.appendChild(opt);
    });
  }

  populateNotes() {
    const container = document.getElementById('notes-content');
    if (!container) return;

    let html = '';

    // Render course notes cards
    for (const key in COURSE_NOTES) {
      const cat = COURSE_NOTES[key];
      html += `
        <div class="note-card" data-category="${key}">
          <h4>${cat.icon} ${cat.title}</h4>
          <div class="note-items">
            ${cat.sections.map(s => {
              const figs = s.figures || (s.image ? [{ src: s.image, caption: s.caption }] : []);
              return `
                <div class="note-item">
                  <strong>${s.heading}</strong>
                  <p>${s.content}</p>
                  ${figs.length > 0 ? `
                    <div class="note-figures-grid">
                      ${figs.map(f => {
                        const resolvedSrc = this.resolveAssetUrl(f.src);
                        return `
                          <div class="note-figure" data-lightbox="${f.src}" data-caption="${(f.caption || s.heading).replace(/"/g, '&quot;')}">
                            <img src="${resolvedSrc}" alt="${s.heading}" loading="lazy" onerror="if(!this.dataset.retried){this.dataset.retried=1; const fname=this.src.split('/').pop(); this.src='./imagenes/curso/'+fname;}" />
                            <div class="note-figure-caption">🔍 <strong>Lámina:</strong> ${f.caption || s.heading}</div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // Render interactive Quiz card
    if (typeof COURSE_QUIZZES !== 'undefined' && COURSE_QUIZZES.length > 0) {
      const totalQuizQ = COURSE_QUIZZES.reduce((acc, qm) => acc + qm.questions.length, 0);
      html += `
        <div class="note-card note-card-quiz" data-category="quiz">
          <h4>📝 Banco Oficial de Autoevaluación PNA (${totalQuizQ} Preguntas)</h4>
          <p style="font-size:0.73rem; color:#94a3b8; margin-bottom:12px; line-height:1.4;">
            Preguntas oficiales de examen con corrección instantánea y fundamentación reglamentaria. Exigencia de aprobación oficial PNA: 70% o superior.
          </p>
          <div class="quiz-modules-selector" id="quiz-modules-selector">
            ${COURSE_QUIZZES.map((qm, qmIdx) => `
              <button class="quiz-mod-btn ${qmIdx === 0 ? 'active' : ''}" data-mod="${qm.moduleNumber}">
                ${qm.icon} Mód ${qm.moduleNumber}: ${qm.moduleTitle}
              </button>
            `).join('')}
          </div>
          <div id="quiz-score-banner" class="quiz-score-banner">
            <div class="quiz-score-info">
              <span id="quiz-mod-title">Módulo 1: Nomenclatura</span>
              <span id="quiz-score-text">0 / 10 respondidas</span>
            </div>
            <button id="btn-quiz-reset-mod" class="quiz-reset-btn" title="Borrar respuestas de este módulo para practicar de nuevo">🔄 Reiniciar examen</button>
          </div>
          <div id="quiz-active-questions"></div>
        </div>
      `;
    }

    container.innerHTML = html;

    // Attach lightbox listeners to figures
    const figElements = container.querySelectorAll('.note-figure');
    figElements.forEach(fig => {
      fig.addEventListener('click', () => {
        const src = fig.getAttribute('data-lightbox');
        const cap = fig.getAttribute('data-caption');
        if (src) this.openLightbox(src, cap);
      });
    });

    this.initNotesFiltering();
    this.initQuizSystem();
  }

  initNotesFiltering() {
    const pills = this.notesDrawer.querySelectorAll('.notes-pill');
    const cards = this.notesDrawer.querySelectorAll('.note-card');
    const searchInput = document.getElementById('notes-search-input');
    const clearSearchBtn = document.getElementById('btn-notes-search-clear');

    let currentFilter = 'all';

    const applyFilter = () => {
      const query = (searchInput ? searchInput.value.trim().toLowerCase() : '');

      if (clearSearchBtn) {
        clearSearchBtn.style.display = query ? 'block' : 'none';
      }

      cards.forEach(card => {
        const cat = card.getAttribute('data-category');
        const isQuiz = cat === 'quiz';

        // Filter by category pill first
        let matchesPill = false;
        if (currentFilter === 'all') {
          matchesPill = true;
        } else if (currentFilter === 'quiz') {
          matchesPill = isQuiz;
        } else {
          matchesPill = (cat === currentFilter);
        }

        if (!matchesPill) {
          card.style.display = 'none';
          return;
        }

        // Now filter by search query
        if (!query) {
          card.style.display = 'block';
          const items = card.querySelectorAll('.note-item');
          items.forEach(it => it.style.display = '');
          return;
        }

        if (isQuiz) {
          // If searching text, hide quiz card unless query includes 'examen' or 'quiz'
          card.style.display = (query.includes('examen') || query.includes('quiz') || query.includes('test')) ? 'block' : 'none';
          return;
        }

        const items = card.querySelectorAll('.note-item');
        let cardHasMatch = false;

        items.forEach(it => {
          const itemText = it.textContent.toLowerCase();
          if (itemText.includes(query)) {
            it.style.display = 'block';
            cardHasMatch = true;
          } else {
            it.style.display = 'none';
          }
        });

        // Also check card header
        const cardHeader = card.querySelector('h4')?.textContent.toLowerCase() || '';
        if (cardHeader.includes(query)) {
          cardHasMatch = true;
          items.forEach(it => it.style.display = 'block');
        }

        card.style.display = cardHasMatch ? 'block' : 'none';
      });
    };

    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        currentFilter = pill.getAttribute('data-filter');
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
    }

    if (clearSearchBtn && searchInput) {
      clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        applyFilter();
        searchInput.focus();
      });
    }
  }

  initQuizSystem() {
    if (typeof COURSE_QUIZZES === 'undefined' || COURSE_QUIZZES.length === 0) return;

    let activeModNum = 1;
    let answeredMap = {};
    try {
      const saved = localStorage.getItem('pna_quiz_answers');
      if (saved) answeredMap = JSON.parse(saved);
    } catch (e) { /* ignore */ }
    const saveQuizAnswers = () => {
      try { localStorage.setItem('pna_quiz_answers', JSON.stringify(answeredMap)); } catch (e) { /* ignore */ }
    };

    const modButtons = this.notesDrawer.querySelectorAll('.quiz-mod-btn');
    const container = document.getElementById('quiz-active-questions');
    const bannerTitle = document.getElementById('quiz-mod-title');
    const bannerScore = document.getElementById('quiz-score-text');
    const resetBtn = document.getElementById('btn-quiz-reset-mod');

    const updateScore = () => {
      const qm = COURSE_QUIZZES.find(m => m.moduleNumber === activeModNum);
      if (!qm) return;

      let answeredCount = 0;
      let correctCount = 0;

      qm.questions.forEach(q => {
        if (answeredMap[q.id] !== undefined) {
          answeredCount++;
          if (answeredMap[q.id] === q.correctIndex) {
            correctCount++;
          }
        }
      });

      if (bannerScore) {
        if (answeredCount === 0) {
          bannerScore.textContent = '0 / 10 respondidas';
        } else {
          const pct = Math.round((correctCount / qm.questions.length) * 100);
          const status = pct >= 70 ? '🎉 APROBADO (≥70%)' : '⚠️ En curso / Desaprobado (<70%)';
          bannerScore.textContent = `${correctCount}/${qm.questions.length} correctas (${pct}%) — ${status}`;
        }
      }

      // Update module button badges
      modButtons.forEach(btn => {
        const modId = parseInt(btn.getAttribute('data-mod'), 10);
        const modObj = COURSE_QUIZZES.find(m => m.moduleNumber === modId);
        if (modObj) {
          let modAnswered = 0;
          let modCorrect = 0;
          modObj.questions.forEach(q => {
            if (answeredMap[q.id] !== undefined) {
              modAnswered++;
              if (answeredMap[q.id] === q.correctIndex) modCorrect++;
            }
          });
          const badge = modAnswered === 10 ? (modCorrect >= 7 ? ' ✓' : ' ⚠️') : '';
          btn.textContent = `${modObj.icon} Mód ${modObj.moduleNumber}: ${modObj.moduleTitle}${badge}`;
        }
      });
    };

    const renderActiveModule = () => {
      const qm = COURSE_QUIZZES.find(m => m.moduleNumber === activeModNum);
      if (!qm || !container) return;

      if (bannerTitle) {
        bannerTitle.textContent = `${qm.icon} Módulo ${qm.moduleNumber}: ${qm.moduleTitle}`;
      }

      container.innerHTML = qm.questions.map((q, qIdx) => {
        const userSel = answeredMap[q.id];
        const isAnswered = userSel !== undefined;

        return `
          <div class="quiz-q-card" id="q-card-${q.id}">
            <div class="quiz-q-header">
              <strong>${qIdx + 1}.</strong> ${q.prompt}
            </div>
            ${q.figure ? `
              <div class="note-figure" data-lightbox="${q.figure}" data-caption="Pregunta ${qIdx + 1}: ${q.prompt.replace(/"/g, '&quot;')}" style="margin-bottom:8px;">
                <img src="${this.resolveAssetUrl(q.figure)}" alt="Ilustración de la pregunta" loading="lazy" onerror="if(!this.dataset.retried){this.dataset.retried=1; const fname=this.src.split('/').pop(); this.src='./imagenes/curso/'+fname;}" />
                <div class="note-figure-caption">🔍 <strong>Lámina de examen:</strong> Click para ampliar</div>
              </div>
            ` : ''}
            <div class="quiz-options">
              ${q.options.map((opt, optIdx) => {
                let btnClass = 'quiz-opt-btn';
                if (isAnswered) {
                  if (optIdx === q.correctIndex) btnClass += ' correct';
                  else if (optIdx === userSel) btnClass += ' wrong';
                }
                const disabled = isAnswered ? 'disabled' : '';
                return `
                  <button class="${btnClass}" data-qid="${q.id}" data-idx="${optIdx}" ${disabled}>
                    ${String.fromCharCode(65 + optIdx)}) ${opt}
                  </button>
                `;
              }).join('')}
            </div>
            ${isAnswered ? `
              <div class="quiz-expl" style="display:flex; flex-direction:column; gap:6px; padding:10px 12px; border-radius:8px; border-left:3px solid ${userSel === q.correctIndex ? '#22c55e' : '#ef4444'}; background:${userSel === q.correctIndex ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)'};">
                <div>
                  <strong>${userSel === q.correctIndex ? '✅ ¡Correcto!' : '❌ Incorrecto.'}</strong>
                  ${userSel !== q.correctIndex ? `<div style="margin-top:4px; color:#86efac; font-size:0.75rem;"><strong>Respuesta correcta:</strong> ${String.fromCharCode(65 + q.correctIndex)}) ${q.options[q.correctIndex]}</div>` : ''}
                </div>
                <div style="color:#e2e8f0;">${q.explanation}</div>
                ${q.tip ? `<div style="background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.28); border-radius:6px; padding:7px 9px; color:#e0f2fe; font-size:0.74rem;"><strong style="color:#38bdf8;">💡 Dato útil:</strong> ${q.tip}</div>` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('');

      // Add click listeners to question figures for lightbox
      const quizFigures = container.querySelectorAll('.note-figure');
      quizFigures.forEach(fig => {
        fig.addEventListener('click', () => {
          const src = fig.getAttribute('data-lightbox');
          const cap = fig.getAttribute('data-caption');
          if (src) this.openLightbox(src, cap);
        });
      });

      // Add click listeners to option buttons
      const optBtns = container.querySelectorAll('.quiz-opt-btn:not(:disabled)');
      optBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const qid = btn.getAttribute('data-qid');
          const optIdx = parseInt(btn.getAttribute('data-idx'), 10);
          answeredMap[qid] = optIdx;
          saveQuizAnswers();
          renderActiveModule();
          updateScore();
        });
      });

      updateScore();
    };

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const qm = COURSE_QUIZZES.find(m => m.moduleNumber === activeModNum);
        if (!qm) return;
        qm.questions.forEach(q => {
          delete answeredMap[q.id];
        });
        saveQuizAnswers();
        renderActiveModule();
        updateScore();
      });
    }

    modButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        modButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeModNum = parseInt(btn.getAttribute('data-mod'), 10);
        renderActiveModule();
      });
    });

    renderActiveModule();
  }

  bindEvents() {
    // Mode switcher
    const modeTabs = document.querySelectorAll('.mode-tab');
    modeTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        modeTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.setMode(tab.getAttribute('data-mode'));
      });
    });

    // Drawer colapsable inferior para móviles (Bottom Sheet) y desktop
    const drawerToggle = document.getElementById('ctrl-drawer-toggle');
    const drawerArrow = document.getElementById('dbi-arrow');

    // Toggle en desktop/tablet
    if (drawerToggle && this.controlsCard) {
      drawerToggle.addEventListener('click', () => {
        if (window.innerWidth >= 768) {
          const isOpen = this.controlsCard.classList.toggle('drawer-open');
          if (drawerArrow) drawerArrow.textContent = isOpen ? '▼' : '▲';
        }
      });
    }

    // Inicializar controladores Bottom Sheet táctiles para móviles
    this.controlsBS = new MobileBottomSheetController(this.controlsCard, drawerToggle, {
      engine: this.engine,
      initialState: window.innerWidth >= 768 ? 'full' : 'collapsed'
    });

    const ripaToggle = document.getElementById('ripa-drawer-toggle');
    this.ripaBS = new MobileBottomSheetController(this.ripaCard, ripaToggle, {
      engine: this.engine,
      initialState: 'collapsed'
    });

    const ialaToggle = document.getElementById('iala-drawer-toggle');
    this.ialaBS = new MobileBottomSheetController(this.ialaCard, ialaToggle, {
      engine: this.engine,
      initialState: 'collapsed'
    });

    const anchorToggle = document.getElementById('anchor-drawer-toggle');
    this.anchorBS = new MobileBottomSheetController(this.anchorCard, anchorToggle, {
      engine: this.engine,
      initialState: 'collapsed'
    });

    const envToggle = document.getElementById('env-drawer-toggle');
    this.envBS = new MobileBottomSheetController(this.envCard, envToggle, {
      engine: this.engine,
      initialState: 'collapsed'
    });

    this.activeBottomSheet = this.controlsBS;

    // Toque en el lienzo 3D o fuera de las fichas: en smartphones, colapsar el panel inferior para ver el barco libremente
    let canvasTapStart = 0;
    let canvasTapPos = { x: 0, y: 0 };

    window.addEventListener('pointerdown', (e) => {
      // Ignorar si el toque se origina dentro de un bottom sheet, header o drawer lateral
      if (e.target.closest('.sim-controls-panel, .sim-ripa-card, .sim-anchor-card, .sim-iala-card, .sim-env-card, .sim-header, .sim-mode-selector, .sim-quick-actions, .sim-notes-drawer, button, select, input')) {
        return;
      }
      canvasTapStart = Date.now();
      canvasTapPos = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointerup', (e) => {
      if (!canvasTapStart) return;
      const dist = Math.hypot(e.clientX - canvasTapPos.x, e.clientY - canvasTapPos.y);
      const duration = Date.now() - canvasTapStart;
      canvasTapStart = 0;
      if (duration < 320 && dist < 15) {
        if (window.innerWidth <= 767 && this.activeBottomSheet) {
          if (this.activeBottomSheet.currentState !== 'collapsed') {
            this.activeBottomSheet.snapTo('collapsed');
          }
        }
      }
    });

    // Botón para ocultar/mostrar toda la interfaz (HUD)
    const btnToggleHud = document.getElementById('btn-toggle-hud');
    const updateHudButtonUI = (isHidden) => {
      if (btnToggleHud) {
        btnToggleHud.classList.toggle('hud-off', isHidden);
        btnToggleHud.innerHTML = isHidden
          ? '👁️ <span class="btn-text">Ver HUD</span>'
          : '👁️ <span class="btn-text">HUD</span>';
      }
    };

    if (btnToggleHud) {
      btnToggleHud.addEventListener('click', () => {
        const isHidden = document.body.classList.toggle('hud-hidden');
        updateHudButtonUI(isHidden);
        if (isHidden) {
          this.showToast('HUD oculto · Tocá "Ver HUD" (o tecla H) para volver');
        }
      });
    }

    // Toggle de telemetría y rosa náutica completa en smartphones
    const mobPill = document.getElementById('sim-mobile-pill');
    if (mobPill) {
      mobPill.addEventListener('click', (e) => {
        e.stopPropagation();
        document.body.classList.toggle('mobile-telemetry-active');
      });
    }

    // Cerrar telemetría móvil al tocar el fondo desenfocado
    const mobBackdrop = document.getElementById('mob-telemetry-backdrop');
    if (mobBackdrop) {
      mobBackdrop.addEventListener('click', () => {
        document.body.classList.remove('mobile-telemetry-active');
      });
    }

    // Doble-clic (solo mouse/desktop) en el lienzo 3D para alternar HUD limpio sin disparos accidentales en touch
    const webglContainer = document.getElementById('webgl-container');
    if (webglContainer) {
      let lastTapTime = 0;
      webglContainer.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch') return;
        if (e.target.tagName !== 'CANVAS') return;
        const now = Date.now();
        if (now - lastTapTime < 320) {
          const isHidden = document.body.classList.toggle('hud-hidden');
          updateHudButtonUI(isHidden);
          if (isHidden) this.showToast('HUD oculto · Doble clic o tecla H para volver');
        }
        lastTapTime = now;
      });
    }

    // Panel de Ajustes de Luz y Agua
    const btnEnvSettings = document.getElementById('btn-env-settings');
    const btnEnvClose = document.getElementById('btn-env-close');
    if (btnEnvSettings && this.envCard) {
      btnEnvSettings.addEventListener('click', () => {
        const isClosed = this.envCard.style.display === 'none';
        this.envCard.style.display = isClosed ? 'flex' : 'none';
        if (isClosed && this.envBS && window.innerWidth <= 767) {
          this.envBS.snapTo('mid');
          this.activeBottomSheet = this.envBS;
        }
      });
    }
    if (btnEnvClose && this.envCard) {
      btnEnvClose.addEventListener('click', () => {
        this.envCard.style.display = 'none';
      });
    }

    // Toggle Controles Avanzados (Sliders)
    const btnToggleAdv = document.getElementById('btn-toggle-advanced');
    if (btnToggleAdv && this.controlsCard) {
      btnToggleAdv.addEventListener('click', () => {
        const isCollapsed = this.controlsCard.classList.toggle('ctrl-advanced-collapsed');
        btnToggleAdv.classList.toggle('active', !isCollapsed);
      });
    }

    // Misiones educativas guiadas (Modo Viento)
    this._initGuidedMissions();

    // Modal y atajos de teclado (Desktop)
    const btnShortcuts = document.getElementById('btn-shortcuts-help');
    const btnShortcutsClose = document.getElementById('btn-shortcuts-close');
    if (btnShortcuts && this.shortcutsModal) {
      btnShortcuts.addEventListener('click', () => this.shortcutsModal.classList.toggle('open'));
    }
    if (btnShortcutsClose && this.shortcutsModal) {
      btnShortcutsClose.addEventListener('click', () => this.shortcutsModal.classList.remove('open'));
    }
    if (this.shortcutsModal) {
      this.shortcutsModal.addEventListener('click', (e) => {
        if (e.target === this.shortcutsModal) this.shortcutsModal.classList.remove('open');
      });
    }
    this._bindKeyboardShortcuts(updateHudButtonUI);

    // Sliders de Brillo Solar y Posición
    const sliderSunBrt = document.getElementById('slider-sun-brightness');
    const lblSunBrt = document.getElementById('lbl-sun-brightness');
    if (sliderSunBrt) {
      sliderSunBrt.addEventListener('input', (e) => {
        const val = +e.target.value;
        this.env.setSunBrightness(val);
        if (lblSunBrt) lblSunBrt.textContent = val.toFixed(1) + 'x';
      });
    }

    const sliderSunElev = document.getElementById('slider-sun-elevation');
    const lblSunElev = document.getElementById('lbl-sun-elevation');
    if (sliderSunElev) {
      sliderSunElev.addEventListener('input', (e) => {
        const val = +e.target.value;
        this.env.setSunElevation(val);
        if (lblSunElev) lblSunElev.textContent = val + '°';
      });
    }

    // Slider de Transparencia del Agua
    const sliderWaterOp = document.getElementById('slider-water-opacity');
    const lblWaterOp = document.getElementById('lbl-water-opacity');
    if (sliderWaterOp) {
      sliderWaterOp.addEventListener('input', (e) => {
        const val = +e.target.value;
        this.env.setWaterTransparency(val);
        if (lblWaterOp) lblWaterOp.textContent = Math.round(val * 100) + '%';
      });
    }

    // Botones de Animación de Olas (Activar / Desactivar 0% CPU)
    const btnWavesOn = document.getElementById('btn-waves-on');
    const btnWavesOff = document.getElementById('btn-waves-off');
    const rowWaveHeight = document.getElementById('row-wave-height');
    if (btnWavesOn && btnWavesOff) {
      btnWavesOn.addEventListener('click', () => {
        btnWavesOn.classList.add('active');
        btnWavesOff.classList.remove('active');
        this.env.setWavesEnabled(true);
        if (rowWaveHeight) rowWaveHeight.style.display = 'flex';
      });
      btnWavesOff.addEventListener('click', () => {
        btnWavesOff.classList.add('active');
        btnWavesOn.classList.remove('active');
        this.env.setWavesEnabled(false);
        if (rowWaveHeight) rowWaveHeight.style.display = 'none';
      });
    }

    // Slider de Altura de Olas
    const sliderWaveH = document.getElementById('slider-wave-height');
    const lblWaveH = document.getElementById('lbl-wave-height');
    if (sliderWaveH) {
      sliderWaveH.addEventListener('input', (e) => {
        const val = +e.target.value;
        this.env.setWaveIntensity(val);
        if (lblWaveH) lblWaveH.textContent = val.toFixed(2) + ' m';
      });
    }

    // Control de Líneas de Viento 3D (Streamlines aerodinámicas)
    const btnQuickWindLines = document.getElementById('btn-toggle-wind-lines');
    const btnWindLinesOn = document.getElementById('btn-wind-lines-on');
    const btnWindLinesOff = document.getElementById('btn-wind-lines-off');
    const rowWindOp = document.getElementById('row-wind-opacity');
    const sliderWindOp = document.getElementById('slider-wind-opacity');
    const lblWindOp = document.getElementById('lbl-wind-opacity');

    const updateWindLinesState = (enabled) => {
      if (this.windVis) this.windVis.setEnabled(enabled);
      if (btnQuickWindLines) {
        btnQuickWindLines.classList.toggle('active', enabled);
        btnQuickWindLines.textContent = enabled ? '💨 Viento 3D: ON' : '💨 Viento 3D: OFF';
      }
      if (btnWindLinesOn) btnWindLinesOn.classList.toggle('active', enabled);
      if (btnWindLinesOff) btnWindLinesOff.classList.toggle('active', !enabled);
      if (rowWindOp) rowWindOp.style.display = enabled ? 'flex' : 'none';
    };

    if (btnQuickWindLines) {
      btnQuickWindLines.addEventListener('click', () => {
        const next = this.windVis ? !this.windVis.enabled : false;
        updateWindLinesState(next);
      });
    }

    if (btnWindLinesOn && btnWindLinesOff) {
      btnWindLinesOn.addEventListener('click', () => updateWindLinesState(true));
      btnWindLinesOff.addEventListener('click', () => updateWindLinesState(false));
    }

    if (sliderWindOp) {
      sliderWindOp.addEventListener('input', (e) => {
        const val = +e.target.value;
        if (this.windVis) this.windVis.setOpacity(val);
        if (lblWindOp) lblWindOp.textContent = Math.round(val * 100) + '%';
      });
    }

    // Night mode
    const btnNight = document.getElementById('btn-night-toggle');
    if (btnNight) {
      btnNight.addEventListener('click', () => {
        const night = !this.env.isNight;
        this.env.setNightMode(night);
        this.boat.setNavigationLights(night, false);
        if (this.otherVessel) this.otherVessel.setNightLights(night);
        btnNight.innerHTML = night ? '☀️ <span class="btn-text">Día</span>' : '🌙 <span class="btn-text">Noche</span>';
        btnNight.classList.toggle('active', night);
      });
    }

    // Sliders de viento, rumbo y escotas con desactivación automática de preset climático
    const sliderHdg = document.getElementById('slider-hdg');
    const sliderWindDir = document.getElementById('slider-wind-dir');
    const sliderWindSpd = document.getElementById('slider-wind-spd');
    const sliderMain = document.getElementById('slider-main-sheet');
    const sliderJib = document.getElementById('slider-jib-sheet');

    const activateCustomWeather = () => {
      document.querySelectorAll('.btn-weather-quick').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-preset') === 'custom');
      });
      const info = document.getElementById('weather-info-box');
      if (info) {
        info.innerHTML = `⚙️ <strong>Ajuste Personalizado:</strong> Viento a ${this.wind.trueWindSpeed} kts desde ${this.wind.trueWindDirection}°. Parámetros ajustados manualmente por el timonel.`;
      }
    };

    if (sliderHdg) {
      sliderHdg.addEventListener('input', (e) => {
        this.wind.setBoatHeading(+e.target.value);
        this.update();
      });
    }
    if (sliderWindDir) {
      sliderWindDir.addEventListener('input', (e) => {
        this.wind.setTrueWind(+e.target.value, this.wind.trueWindSpeed);
        activateCustomWeather();
        this.update();
      });
    }
    if (sliderWindSpd) {
      sliderWindSpd.addEventListener('input', (e) => {
        this.wind.setTrueWind(this.wind.trueWindDirection, +e.target.value);
        activateCustomWeather();
        this.update();
      });
    }
    if (sliderMain) {
      sliderMain.addEventListener('input', (e) => {
        this.wind.setSheetTrim(+e.target.value / 100, this.wind.jibSheetTrim);
        this.update();
      });
    }
    if (sliderJib) {
      sliderJib.addEventListener('input', (e) => {
        this.wind.setSheetTrim(this.wind.mainSheetTrim, +e.target.value / 100);
        this.update();
      });
    }

    // Presets de rumbo
    const presetBtns = document.querySelectorAll('.btn-preset');
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        presetBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const h = +btn.getAttribute('data-heading');
        if (sliderHdg) sliderHdg.value = h;
        this.wind.setBoatHeading(h);
        this.applyAutoTrim();
        this.update();
      });
    });

    // Auto-trim
    const btnAutoTrim = document.getElementById('btn-auto-trim');
    if (btnAutoTrim) {
      btnAutoTrim.addEventListener('click', () => {
        this.applyAutoTrim();
        this.update();
      });
    }

    // Notes drawer (contextual al modo activo)
    const btnNotesToggle = document.getElementById('btn-notes-toggle');
    const btnNotesClose = document.getElementById('btn-notes-close');
    if (btnNotesToggle && this.notesDrawer) {
      btnNotesToggle.addEventListener('click', () => {
        const willOpen = !this.notesDrawer.classList.contains('open');
        this.notesDrawer.classList.toggle('open', willOpen);
        if (willOpen) {
          const modeToFilter = {
            wind: 'modulo2EstabilidadViento',
            ripa: 'modulo9BarcosRippa',
            iala: 'modulo4BoyadoIala',
            anchor: 'modulo7Fondeo'
          };
          const targetFilter = modeToFilter[this.currentMode];
          if (targetFilter) {
            const pill = this.notesDrawer.querySelector(`.notes-pill[data-filter="${targetFilter}"]`);
            if (pill) {
              pill.click();
              pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
          }
        }
      });
    }
    if (btnNotesClose && this.notesDrawer) btnNotesClose.addEventListener('click', () => this.notesDrawer.classList.remove('open'));

    // RIPA controls
    const selRipa = document.getElementById('select-ripa-scenario');
    if (selRipa) {
      selRipa.addEventListener('change', (e) => {
        this.loadRipaScenario(e.target.value);
      });
    }

    const pillsBar = document.getElementById('ripa-pills-bar');
    if (pillsBar) {
      pillsBar.addEventListener('click', (e) => {
        const pill = e.target.closest('.ripa-pill');
        if (pill) {
          this.loadRipaScenario(pill.getAttribute('data-key'));
        }
      });
    }

    const btnPrev = document.getElementById('btn-ripa-prev');
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        const currIdx = this.ripa.getCurrentIndex();
        const keys = this.ripa.getScenarioKeys();
        const nextIdx = (currIdx - 1 + keys.length) % keys.length;
        this.loadRipaScenario(keys[nextIdx]);
      });
    }

    const btnNext = document.getElementById('btn-ripa-next');
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        const currIdx = this.ripa.getCurrentIndex();
        const keys = this.ripa.getScenarioKeys();
        const nextIdx = (currIdx + 1) % keys.length;
        this.loadRipaScenario(keys[nextIdx]);
      });
    }

    const btnReset = document.getElementById('btn-ripa-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (this.otherVessel) this.otherVessel.resetPosition();
        this.loadRipaScenario(this.ripa.currentScenarioKey);
      });
    }

    // Anchor sliders
    const sDepth = document.getElementById('slider-anchor-depth');
    const sRode = document.getElementById('slider-anchor-rode');
    const sWind = document.getElementById('slider-anchor-wind');
    const sCurr = document.getElementById('slider-anchor-curr');

    if (sDepth) sDepth.addEventListener('input', (e) => {
      this.anchor.setParameters(+e.target.value, this.anchor.rodeLength);
      this.updateAnchorUI();
    });
    if (sRode) sRode.addEventListener('input', (e) => {
      this.anchor.setParameters(this.anchor.depth, +e.target.value);
      this.updateAnchorUI();
    });
    if (sWind) sWind.addEventListener('input', (e) => {
      this.anchor.setEnvironmentForces(+e.target.value, this.anchor.currentDir, this.anchor.currentSpeed);
      this.updateAnchorUI();
    });
    if (sCurr) sCurr.addEventListener('input', (e) => {
      this.anchor.setEnvironmentForces(this.anchor.windDir, +e.target.value, this.anchor.currentSpeed);
      this.updateAnchorUI();
    });

    // Manejador de Clima Rioplatense integrado en la sección Viento
    const handleWeatherPreset = (pKey) => {
      document.querySelectorAll('.btn-weather-quick').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-preset') === pKey);
      });

      if (pKey === 'custom') {
        activateCustomWeather();
        return;
      }

      const preset = this.weather.setPreset(pKey);
      if (preset) {
        if (sliderWindDir) sliderWindDir.value = preset.windDir;
        if (sliderWindSpd) sliderWindSpd.value = preset.windSpd;
        this.applyAutoTrim();

        const info = document.getElementById('weather-info-box');
        if (info) {
          const reefNote = this.weather.reefingLevel === 1 
            ? ' <em>[1° Rizo Tomado: Área reducida y escora aminorada]</em>'
            : (this.weather.reefingLevel === 2 ? ' <em>[2° Rizo Tomado: Tormentín y máxima estabilidad]</em>' : '');
          info.innerHTML = `🌪️ <strong>${preset.name}:</strong> ${preset.description} 💡 <strong>Consejo Timonel:</strong> ${preset.nauticalAdvice}${reefNote}`;
        }
      }
      this.update();
    };

    document.querySelectorAll('.btn-weather-quick').forEach(btn => {
      btn.addEventListener('click', () => {
        handleWeatherPreset(btn.getAttribute('data-preset'));
      });
    });

    // Manejador de Rizado de Velas (Mayor y Foque)
    const handleReefing = (rLevel) => {
      document.querySelectorAll('.btn-reef-quick').forEach(b => {
        b.classList.toggle('active', +b.getAttribute('data-reef') === rLevel);
      });
      this.weather.setReefing(rLevel);

      const info = document.getElementById('weather-info-box');
      if (info) {
        const reefText = rLevel === 0 
          ? '⛵ <strong>Velas desplegadas al 100%:</strong> Superficie vélica completa para vientos moderados.'
          : (rLevel === 1 
              ? '⚙️ <strong>1° Rizo Tomado (-30% superficie):</strong> Centro vélico más bajo, menor brazo de palanca y reducción inmediata de escora.'
              : '⛈️ <strong>2° Rizo Tomado (-60% superficie):</strong> Aparejo de temporal para vientos duros (Pampero/Sudestada). Máxima seguridad.');
        info.innerHTML = reefText;
      }

      this.update();
    };

    document.querySelectorAll('.btn-reef-quick').forEach(btn => {
      btn.addEventListener('click', () => {
        handleReefing(+btn.getAttribute('data-reef'));
      });
    });
  }

  _showPanel(panel, displayType = 'flex') {
    if (!panel) return;
    panel.style.display = displayType;
    panel.classList.remove('panel-entering');
    void panel.offsetWidth; // Forzar reflow para reiniciar animación CSS
    panel.classList.add('panel-entering');
  }

  setMode(mode) {
    this.currentMode = mode;

    // Actualizar tabs accesibles
    const modeTabs = document.querySelectorAll('.mode-tab');
    modeTabs.forEach(t => {
      const isActive = t.getAttribute('data-mode') === mode;
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    // Ocultar todas las tarjetas antes de mostrar el modo activo
    [this.compassWidget, this.telemetryCard, this.ripaCard, this.ialaCard, this.anchorCard, this.controlsCard].forEach(c => {
      if (c) c.style.display = 'none';
    });

    // Desactivar subsistemas especializados defensivamente
    if (this.otherVessel && typeof this.otherVessel.setupScenario === 'function') {
      this.otherVessel.setupScenario({ active: false });
    }
    if (this.iala && typeof this.iala.setActive === 'function') {
      this.iala.setActive(false);
    }
    if (this.ialaGame2D && typeof this.ialaGame2D.setActive === 'function') {
      this.ialaGame2D.setActive(false);
    }
    if (this.anchor && typeof this.anchor.setActive === 'function') {
      this.anchor.setActive(false);
    }

    // Restablecer bottom sheet activo previo en móviles
    if (this.activeBottomSheet && window.innerWidth <= 767) {
      this.activeBottomSheet.snapTo('collapsed', false);
    }

    if (mode === 'wind') {
      this._showPanel(this.compassWidget, 'block');
      this._showPanel(this.telemetryCard, 'flex');
      this._showPanel(this.controlsCard, 'flex');
      this.activeBottomSheet = this.controlsBS;
      if (window.innerWidth <= 767 && this.controlsBS) {
        this.controlsBS.snapTo('mid');
      }
      this.boat.group.position.set(0, 0, 0);
      this.env.setNightMode(false);
      this.boat.setNavigationLights(false, false);
      if (this.engine) {
        this.engine.camera.position.set(12, 7, 16);
        this.engine.controls.target.set(0, 1.8, 0);
      }
    } else if (mode === 'ripa') {
      this._showPanel(this.ripaCard, 'flex');
      this.activeBottomSheet = this.ripaBS;
      if (window.innerWidth <= 767 && this.ripaBS) {
        this.ripaBS.snapTo('mid');
      }
      this.loadRipaScenario(this.ripa.currentScenarioKey);
    } else if (mode === 'iala') {
      // Modo 2D Pixel-Art del Río de la Plata (reemplaza la vista 3D de IALA B)
      if (this.ialaGame2D) {
        this.ialaGame2D.setActive(true);
      }
    } else if (mode === 'anchor') {
      this._showPanel(this.anchorCard, 'flex');
      this.activeBottomSheet = this.anchorBS;
      if (window.innerWidth <= 767 && this.anchorBS) {
        this.anchorBS.snapTo('mid');
      }
      if (this.anchor) this.anchor.setActive(true);
      this.updateAnchorUI();
      if (this.engine) {
        this.engine.camera.position.set(18, 16, 26);
        this.engine.controls.target.set(0, 0, 8);
      }
    }
  }

  updateRipaProgress() {
    const badge = document.getElementById('ripa-progress-badge');
    if (!badge || !this.ripa) return;
    const list = this.ripa.getScenarioList();
    const completedCount = list.filter(s => this.ripa.isCompleted(s.id)).length;
    badge.textContent = `${completedCount}/${list.length} resueltos ✓`;
    if (completedCount === list.length) {
      badge.textContent = '🏆 10/10 ¡Aprobado PNA!';
      badge.style.background = 'rgba(16, 185, 129, 0.3)';
    }
  }

  loadRipaScenario(key) {
    const scen = this.ripa.loadScenario(key);
    if (!scen) return;

    this.boat.group.position.set(0, 0, 0);

    const badge = document.getElementById('ripa-badge');
    const banner = document.getElementById('ripa-tactical-banner');
    const desc = document.getElementById('ripa-desc');
    const question = document.getElementById('ripa-question');
    const optionsGroup = document.getElementById('ripa-options');
    const feedback = document.getElementById('ripa-feedback');
    const select = document.getElementById('select-ripa-scenario');

    if (badge) badge.textContent = `⚖️ EJERCICIO ${scen.number} DE 10 — ${scen.badge}`;
    if (select) select.value = key;

    if (banner) {
      const alreadyDone = this.ripa.isCompleted(key);
      if (alreadyDone) {
        banner.textContent = scen.ownBoat.roleLabel;
        banner.className = `ripa-tactical-banner role-${scen.ownBoat.role}`;
      } else {
        banner.textContent = '🧭 Analizá el cruce en 3D y elegí la maniobra reglamentaria';
        banner.className = 'ripa-tactical-banner role-pending';
      }
    }

    if (desc) desc.textContent = scen.description;
    if (question) question.textContent = scen.question;
    if (feedback) {
      feedback.textContent = '';
      feedback.className = 'ripa-feedback';
      feedback.style.display = 'none';
    }

    this.updateRipaProgress();

    const list = this.ripa.getScenarioList();
    const pills = document.querySelectorAll('.ripa-pill');
    pills.forEach(p => {
      const pKey = p.getAttribute('data-key');
      p.classList.toggle('active', pKey === key);
      const isDone = this.ripa.isCompleted(pKey);
      p.classList.toggle('completed', isDone);
      if (isDone) {
        p.textContent = '✓';
      } else {
        const found = list.find(s => s.id === pKey);
        p.textContent = found ? found.number : p.textContent;
      }
    });

    if (scen.wind) {
      this.wind.setTrueWind(scen.wind.directionDeg, scen.wind.speedKts);
    }
    if (scen.ownBoat) {
      this.wind.setBoatHeading(scen.ownBoat.headingDeg);
      this.boat.setNavigationLights(scen.nightMode || false, scen.ownBoat.underEngine || false);
    }
    this.applyAutoTrim();

    const isNight = !!scen.nightMode;
    this.env.setNightMode(isNight);
    const btnNight = document.getElementById('btn-night-toggle');
    if (btnNight) {
      btnNight.innerHTML = isNight ? '☀️ <span class="btn-text">Día</span>' : '🌙 <span class="btn-text">Noche</span>';
      btnNight.classList.toggle('active', isNight);
    }

    if (this.engine && scen.camera) {
      this.engine.camera.position.set(...scen.camera.position);
      this.engine.controls.target.set(...scen.camera.target);
    }

    if (optionsGroup && scen.options) {
      optionsGroup.innerHTML = scen.options.map((opt, idx) => `
        <button class="ripa-opt-btn" data-idx="${idx}" aria-label="Opción ${idx + 1}">${opt.text}</button>
      `).join('');

      // Delegación de eventos en optionsGroup para evitar múltiples listeners acumulados
      optionsGroup.onclick = (e) => {
        const btn = e.target.closest('.ripa-opt-btn');
        if (!btn) return;
        const idx = +btn.getAttribute('data-idx');
        const opt = scen.options[idx];
        if (!opt) return;

        optionsGroup.querySelectorAll('.ripa-opt-btn').forEach(b => {
          b.classList.remove('opt-correct', 'opt-wrong');
        });

        if (opt.correct) {
          btn.classList.add('opt-correct');
          if (banner) {
            banner.textContent = scen.ownBoat.roleLabel;
            banner.className = `ripa-tactical-banner role-${scen.ownBoat.role}`;
          }
          if (feedback) {
            feedback.textContent = opt.feedback;
            feedback.className = 'ripa-feedback feedback-correct';
          }
          this.ripa.markCompleted(key);

          const activePill = document.querySelector(`.ripa-pill[data-key="${key}"]`);
          if (activePill) {
            activePill.classList.add('completed');
            activePill.textContent = '✓';
          }
          this.updateRipaProgress();
        } else {
          btn.classList.add('opt-wrong');
          if (feedback) {
            feedback.textContent = opt.feedback;
            feedback.className = 'ripa-feedback feedback-wrong';
          }
        }
      };
    }

    this.update();
  }


  updateAnchorUI() {
    if (!this.anchor) return;
    const status = this.anchor.getStatus();

    const banner = document.getElementById('anchor-status-banner');
    const scopeVal = document.getElementById('anchor-scope-val');
    const radiusVal = document.getElementById('anchor-radius-val');
    const advice = document.getElementById('anchor-advice');
    const lblDepth = document.getElementById('lbl-anchor-depth');
    const lblRode = document.getElementById('lbl-anchor-rode');
    const lblWind = document.getElementById('lbl-anchor-wind');
    const lblCurr = document.getElementById('lbl-anchor-curr');

    if (banner) {
      banner.textContent = status.statusText;
      banner.className = `anchor-status-banner ${status.statusClass}`;
    }
    if (scopeVal) scopeVal.textContent = `${status.scope}:1`;
    if (radiusVal) radiusVal.textContent = `${status.swingRadius} m`;
    if (advice) advice.textContent = status.explanation;

    if (lblDepth) lblDepth.textContent = `${this.anchor.depth.toFixed(1)} m`;
    if (lblRode) lblRode.textContent = `${this.anchor.rodeLength} m`;
    if (lblWind) lblWind.textContent = `${this.anchor.windDir}°`;
    if (lblCurr) lblCurr.textContent = `${this.anchor.currentDir}° (${this.anchor.currentSpeed} kts)`;
  }

  applyAutoTrim() {
    const ideal = this.wind.optimalMainTrim;
    this.wind.setSheetTrim(ideal, ideal);
    const sliderMain = document.getElementById('slider-main-sheet');
    const sliderJib = document.getElementById('slider-jib-sheet');
    if (sliderMain) sliderMain.value = Math.round(ideal * 100);
    if (sliderJib) sliderJib.value = Math.round(ideal * 100);
  }

  update() {
    const headingRad = THREE.MathUtils.degToRad(-this.wind.boatHeading);
    this.boat.setHeading(headingRad);
    this.boat.setHeel(this.wind.heelingAngle);

    const side = this.wind.tackSide === 'estribor' ? 1 : -1;
    this.boat.sails.setSailTrim(
      this.wind.mainSheetTrim,
      this.wind.jibSheetTrim,
      side,
      this.wind.flutterIntensity,
      this.wind.trueWindSpeed,
      this.wind.relativeWindAngle
    );

    const needleWind = document.getElementById('needle-wind');
    const needleBoat = document.getElementById('needle-boat');
    if (needleWind) needleWind.setAttribute('transform', `rotate(${this.wind.trueWindDirection} 100 100)`);
    if (needleBoat) needleBoat.setAttribute('transform', `rotate(${this.wind.boatHeading} 100 100)`);

    const valTwd = document.getElementById('val-twd');
    const valHdg = document.getElementById('val-hdg');
    const compassTws = document.getElementById('compass-tws');
    if (valTwd) valTwd.textContent = `${this.wind.trueWindDirection}°`;
    if (valHdg) valHdg.textContent = `${this.wind.boatHeading}°`;
    if (compassTws) compassTws.textContent = `${this.wind.trueWindSpeed} kts`;

    const telPoint = document.getElementById('tel-point');
    const telSpeed = document.getElementById('tel-speed');
    const telHeel = document.getElementById('tel-heel');
    const telAppWind = document.getElementById('tel-app-wind');
    const telTack = document.getElementById('tel-tack');
    const telTackRule = document.getElementById('tel-tack-rule');
    const telEval = document.getElementById('tel-eval');

    if (telPoint) {
      telPoint.textContent = this.wind.pointOfSail;
      telPoint.className = `tel-point-badge ${this.wind.pointOfSail.includes('Zona Muerta') ? 'danger' : 'active'}`;
    }
    if (telSpeed) telSpeed.textContent = this.wind.boatSpeed.toFixed(1);
    if (telHeel) telHeel.textContent = `${Math.abs(Math.round(THREE.MathUtils.radToDeg(this.wind.heelingAngle)))}°`;
    if (telAppWind) telAppWind.textContent = this.wind.apparentWindSpeed.toFixed(1);

    if (telTack) {
      telTack.textContent = this.wind.tackSide === 'estribor' ? 'Estribor Amurado' : 'Babor Amurado';
    }
    if (telTackRule) {
      if (this.wind.tackSide === 'estribor') {
        telTackRule.textContent = '🟢 PREFERENCIA (RIPA Regla 12)';
        telTackRule.style.color = '#34d399';
      } else {
        telTackRule.textContent = '🔴 CEDE EL PASO (RIPA Regla 12)';
        telTackRule.style.color = '#f87171';
      }
    }
    if (telEval) {
      if (this.weather && this.weather.reefingLevel > 0) {
        telEval.textContent = `Vela rizada (${this.weather.reefingLevel === 1 ? '1° Rizo -30%' : '2° Rizo -60%'}): Escora reducida y adrizamiento de seguridad. ${this.wind.trimEvaluation}`;
      } else {
        telEval.textContent = this.wind.trimEvaluation;
      }
      telEval.className = `tel-eval-box ${this.wind.flutterIntensity > 0.3 ? 'eval-warning' : 'eval-good'}`;
    }

    const lblHdg = document.getElementById('lbl-hdg');
    const lblWindDir = document.getElementById('lbl-wind-dir');
    const lblWindSpd = document.getElementById('lbl-wind-spd');
    const lblMainSheet = document.getElementById('lbl-main-sheet');
    const lblJibSheet = document.getElementById('lbl-jib-sheet');

    if (lblHdg) lblHdg.textContent = `${this.wind.boatHeading}°`;
    if (lblWindDir) lblWindDir.textContent = `${this.wind.trueWindDirection}°`;
    if (lblWindSpd) lblWindSpd.textContent = `${this.wind.trueWindSpeed} kts`;
    if (lblMainSheet) lblMainSheet.textContent = `${Math.round(this.wind.mainSheetTrim * 100)}%`;
    if (lblJibSheet) lblJibSheet.textContent = `${Math.round(this.wind.jibSheetTrim * 100)}%`;

    const sliderHdg = document.getElementById('slider-hdg');
    if (sliderHdg && document.activeElement !== sliderHdg) sliderHdg.value = this.wind.boatHeading;

    const dbiSummary = document.getElementById('dbi-summary');
    if (dbiSummary) {
      dbiSummary.textContent = `${this.wind.boatHeading}° · ${this.wind.trueWindSpeed} kts · ${this.wind.boatSpeed.toFixed(1)} kts`;
    }

    // Actualizar datos de la Pastilla Náutica Móvil
    const mobHdg = document.getElementById('mob-hdg');
    const mobSpeed = document.getElementById('mob-speed');
    const mobPoint = document.getElementById('mob-point');
    if (mobHdg) mobHdg.textContent = `${this.wind.boatHeading}°`;
    if (mobSpeed) mobSpeed.textContent = this.wind.boatSpeed.toFixed(1);
    if (mobPoint) {
      mobPoint.textContent = this.wind.pointOfSail;
      mobPoint.className = `mob-pill-badge ${this.wind.pointOfSail.includes('Zona Muerta') ? 'danger' : 'active'}`;
    }

    this._checkGuidedMission();
  }

  _initGuidedMissions() {
    this._missions = [
      {
        text: '🎯 <strong>Práctica 1/3:</strong> Poné el velero en <strong>Ceñida</strong> y cazá las escotas hasta superar <strong>4.5 nudos</strong>.',
        doneText: '✅ <strong>¡Excelente ceñida!</strong> Lograste buena velocidad contra el viento con velas bien cazadas.',
        check: () => this.wind.pointOfSail.toLowerCase().includes('ceñida') && this.wind.boatSpeed >= 4.5
      },
      {
        text: '🎯 <strong>Práctica 2/3:</strong> Cambiá a <strong>Través</strong> o <strong>Un Largo</strong> y filá las escotas hasta lograr <strong>≥ 6.0 nudos</strong>.',
        doneText: '✅ <strong>¡Rumbo franco dominado!</strong> Al filar escotas aprovechaste la máxima potencia del viento.',
        check: () => (this.wind.pointOfSail.toLowerCase().includes('través') || this.wind.pointOfSail.toLowerCase().includes('largo')) && this.wind.boatSpeed >= 6.0
      },
      {
        text: '🎯 <strong>Práctica 3/3:</strong> Activá el clima <strong>⚡ Pampero</strong> y tomá <strong>2° Rizo</strong> para navegar con seguridad.',
        doneText: '🏆 <strong>¡Práctica completada!</strong> Redujiste el paño en temporal para bajar escora y mantener el control.',
        check: () => this.wind.trueWindSpeed >= 28 && this.weather && this.weather.reefingLevel === 2
      }
    ];
    this._missionIdx = 0;
    this._missionCompleted = false;

    const bar = document.getElementById('sim-mission-bar');
    const btnNext = document.getElementById('btn-mission-next');
    const btnDismiss = document.getElementById('btn-mission-dismiss');

    if (localStorage.getItem('sim-missions-dismissed') === '1' && bar) {
      bar.style.display = 'none';
    }

    if (btnNext) {
      btnNext.addEventListener('click', () => {
        if (this._missionIdx < this._missions.length - 1) {
          this._missionIdx++;
          this._missionCompleted = false;
          this._renderGuidedMission();
        } else if (bar) {
          bar.style.display = 'none';
          try { localStorage.setItem('sim-missions-dismissed', '1'); } catch (e) {}
          this.showToast('🏆 ¡Completaste las 3 prácticas de navegación!');
        }
      });
    }

    if (btnDismiss && bar) {
      btnDismiss.addEventListener('click', () => {
        bar.style.display = 'none';
        try { localStorage.setItem('sim-missions-dismissed', '1'); } catch (e) {}
      });
    }

    this._renderGuidedMission();
  }

  _renderGuidedMission() {
    const bar = document.getElementById('sim-mission-bar');
    const txt = document.getElementById('mission-text');
    const btnNext = document.getElementById('btn-mission-next');
    if (!bar || !txt || !this._missions) return;

    const m = this._missions[this._missionIdx];
    bar.classList.toggle('mission-done', this._missionCompleted);
    txt.innerHTML = this._missionCompleted ? m.doneText : m.text;
    if (btnNext) {
      btnNext.style.display = this._missionCompleted ? 'inline-block' : 'none';
      btnNext.textContent = this._missionIdx < this._missions.length - 1 ? 'Siguiente ▶' : 'Finalizar ✓';
    }
  }

  _checkGuidedMission() {
    if (!this._missions || this._missionCompleted || this.currentMode !== 'wind') return;
    const bar = document.getElementById('sim-mission-bar');
    if (!bar || bar.style.display === 'none') return;
    const m = this._missions[this._missionIdx];
    if (m && m.check()) {
      this._missionCompleted = true;
      this._renderGuidedMission();
    }
  }

  _bindKeyboardShortcuts(updateHudButtonUI) {
    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && this.shortcutsModal?.classList.contains('open')) {
        this.shortcutsModal.classList.remove('open');
        return;
      }
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        this.shortcutsModal?.classList.toggle('open');
        return;
      }

      const key = e.key.toLowerCase();
      if (this.currentMode === 'iala') return;
      if (key === 'h') {
        const isHidden = document.body.classList.toggle('hud-hidden');
        updateHudButtonUI(isHidden);
        if (isHidden) this.showToast('HUD oculto · Presioná H para volver');
      } else if (key === 'n') {
        document.getElementById('btn-night-toggle')?.click();
      } else if (key === 't' && this.currentMode === 'wind') {
        this.applyAutoTrim();
        this.update();
        this.showToast('🎯 Trimado óptimo aplicado');
      } else if (e.key === 'ArrowLeft' && this.currentMode === 'wind') {
        e.preventDefault();
        const next = (this.wind.boatHeading - 5 + 360) % 360;
        this.wind.setBoatHeading(next);
        this.update();
      } else if (e.key === 'ArrowRight' && this.currentMode === 'wind') {
        e.preventDefault();
        const next = (this.wind.boatHeading + 5) % 360;
        this.wind.setBoatHeading(next);
        this.update();
      } else if ((key === 'a' || key === 'd') && this.currentMode === 'wind') {
        const delta = key === 'a' ? -0.05 : 0.05;
        const next = Math.min(1, Math.max(0, this.wind.mainSheetTrim + delta));
        this.wind.setSheetTrim(next, this.wind.jibSheetTrim);
        const s = document.getElementById('slider-main-sheet');
        if (s) s.value = Math.round(next * 100);
        this.update();
      } else if ((key === 'q' || key === 'e') && this.currentMode === 'wind') {
        const delta = key === 'q' ? -0.05 : 0.05;
        const next = Math.min(1, Math.max(0, this.wind.jibSheetTrim + delta));
        this.wind.setSheetTrim(this.wind.mainSheetTrim, next);
        const s = document.getElementById('slider-jib-sheet');
        if (s) s.value = Math.round(next * 100);
        this.update();
      }
    });
  }
}

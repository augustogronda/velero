// ══════════════════════════════════════════════════════════════════════════════
// ExamModelData.js — Modelo de Examen Real (29 Preguntas · Timonel Vela y Motor)
// Reproducción fiel de las 29 preguntas del examen modelo oficial PNA
// ══════════════════════════════════════════════════════════════════════════════

const SVG_Q01_APAREJOS = `
<div class="em-svg-grid em-grid-5">
  <div class="em-svg-cell">
    <div class="em-svg-tag">Figura A</div>
    <svg viewBox="0 0 140 110" class="em-svg">
      <!-- Casco -->
      <path d="M25,88 L115,88 L108,96 L32,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
      <!-- Palo bien a proa (Cat) -->
      <line x1="42" y1="88" x2="42" y2="14" stroke="#f8fafc" stroke-width="2.2"/>
      <!-- Botavara -->
      <line x1="42" y1="82" x2="98" y2="82" stroke="#94a3b8" stroke-width="2"/>
      <!-- Vela única -->
      <path d="M44,18 L96,80 L44,80 Z" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="1.6"/>
      <line x1="15" y1="97" x2="125" y2="97" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Figura B</div>
    <svg viewBox="0 0 140 110" class="em-svg">
      <!-- Casco -->
      <path d="M20,88 L118,88 L110,96 L28,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
      <!-- Palo único (Sloop) -->
      <line x1="62" y1="88" x2="62" y2="14" stroke="#f8fafc" stroke-width="2.2"/>
      <!-- Botavara -->
      <line x1="62" y1="82" x2="108" y2="82" stroke="#94a3b8" stroke-width="2"/>
      <!-- Mayor -->
      <path d="M64,18 L106,80 L64,80 Z" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="1.6"/>
      <!-- 1 Foque -->
      <path d="M60,20 L22,86 L60,82 Z" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.6"/>
      <line x1="12" y1="97" x2="128" y2="97" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Figura C</div>
    <svg viewBox="0 0 140 110" class="em-svg">
      <!-- Casco -->
      <path d="M22,88 L118,88 L110,96 L28,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
      <!-- Bauprés -->
      <line x1="10" y1="85" x2="26" y2="88" stroke="#94a3b8" stroke-width="2"/>
      <!-- Palo único (Cutter) -->
      <line x1="70" y1="88" x2="70" y2="14" stroke="#f8fafc" stroke-width="2.2"/>
      <!-- Botavara -->
      <line x1="70" y1="82" x2="112" y2="82" stroke="#94a3b8" stroke-width="2"/>
      <!-- Mayor -->
      <path d="M72,18 L110,80 L72,80 Z" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="1.6"/>
      <!-- 2 Velas de proa (Foque + Trinquetilla) -->
      <path d="M68,18 L14,84 L42,84 Z" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.5"/>
      <path d="M68,32 L36,84 L68,82 Z" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.5"/>
      <line x1="10" y1="97" x2="128" y2="97" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Figura D</div>
    <svg viewBox="0 0 140 110" class="em-svg">
      <!-- Casco -->
      <path d="M18,88 L120,88 L112,96 L26,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
      <!-- Palo Mayor adelante (alto) -->
      <line x1="56" y1="88" x2="56" y2="14" stroke="#f8fafc" stroke-width="2.2"/>
      <!-- Palo Mesana atrás (más bajo, a proa del timón) -->
      <line x1="94" y1="88" x2="94" y2="34" stroke="#f8fafc" stroke-width="2"/>
      <!-- Foque -->
      <path d="M54,18 L20,86 L54,82 Z" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.5"/>
      <!-- Mayor -->
      <path d="M58,18 L90,80 L58,80 Z" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="1.5"/>
      <!-- Mesana -->
      <path d="M96,38 L120,80 L96,80 Z" fill="rgba(34,197,94,0.2)" stroke="#22c55e" stroke-width="1.5"/>
      <line x1="12" y1="97" x2="128" y2="97" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Figura E</div>
    <svg viewBox="0 0 140 110" class="em-svg">
      <!-- Casco -->
      <path d="M16,88 L122,88 L114,96 L24,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
      <!-- Palo Trinquete adelante (igual o más bajo) -->
      <line x1="48" y1="88" x2="48" y2="22" stroke="#f8fafc" stroke-width="2"/>
      <!-- Palo Mayor atrás (más alto) -->
      <line x1="86" y1="88" x2="86" y2="14" stroke="#f8fafc" stroke-width="2.2"/>
      <!-- Foque -->
      <path d="M46,24 L18,86 L46,82 Z" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="1.5"/>
      <!-- Vela Trinquete -->
      <path d="M50,24 L82,80 L50,80 Z" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.5"/>
      <!-- Vela Mayor (popa) -->
      <path d="M88,18 L122,80 L88,80 Z" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="1.5"/>
      <line x1="12" y1="97" x2="128" y2="97" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    </svg>
  </div>
</div>`;

const SVG_Q02_PARTES_VELERO = `
<div class="em-svg-single">
  <svg viewBox="0 0 420 270" class="em-svg em-svg-lg">
    <!-- Línea de agua -->
    <line x1="40" y1="212" x2="380" y2="212" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.6"/>
    <!-- Casco -->
    <path d="M120,192 L315,192 L310,214 L145,214 Z" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
    <!-- Cabina / Carroza -->
    <path d="M175,192 L195,180 L265,180 L272,192 Z" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
    <!-- Cockpit / Bañera -->
    <rect x="272" y="186" width="34" height="6" fill="#334155" stroke="#94a3b8" stroke-width="1"/>
    <!-- Quillote -->
    <path d="M198,214 L236,214 L244,248 L212,248 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
    <!-- Timón -->
    <path d="M294,214 L305,214 L306,240 L297,236 Z" fill="#0f172a" stroke="#fbbf24" stroke-width="1.8"/>
    <!-- Palo / Mástil -->
    <line x1="205" y1="192" x2="205" y2="20" stroke="#f8fafc" stroke-width="3.2"/>
    <!-- Botavara -->
    <line x1="205" y1="176" x2="296" y2="176" stroke="#fbbf24" stroke-width="2.6"/>
    <!-- Estay de proa -->
    <line x1="205" y1="22" x2="122" y2="192" stroke="#94a3b8" stroke-width="1.3"/>
    <!-- Estay de popa (Popel) -->
    <line x1="205" y1="22" x2="314" y2="192" stroke="#f97316" stroke-width="1.4" stroke-dasharray="3 2"/>
    <!-- Foque (Vela de proa) -->
    <path d="M203,28 L126,188 L200,178 Z" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.5"/>
    <!-- Vela Mayor -->
    <path d="M208,26 L293,174 L208,174 Z" fill="rgba(34,211,238,0.18)" stroke="#22d3ee" stroke-width="1.5"/>

    <!-- Callouts numerados (1 al 8) -->
    <!-- 1: Mástil / Palo -->
    <line x1="110" y1="45" x2="201" y2="55" stroke="#22d3ee" stroke-width="1.4"/>
    <circle cx="96" cy="45" r="12" fill="#0f172a" stroke="#22d3ee" stroke-width="1.8"/>
    <text x="96" y="49" text-anchor="middle" fill="#22d3ee" font-size="11" font-weight="700">1</text>

    <!-- 2: Foque / Vela de proa -->
    <line x1="78" y1="125" x2="156" y2="125" stroke="#fbbf24" stroke-width="1.4"/>
    <circle cx="64" cy="125" r="12" fill="#0f172a" stroke="#fbbf24" stroke-width="1.8"/>
    <text x="64" y="129" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700">2</text>

    <!-- 3: Estay de popa / Popel -->
    <line x1="335" y1="95" x2="262" y2="112" stroke="#f97316" stroke-width="1.4"/>
    <circle cx="349" cy="95" r="12" fill="#0f172a" stroke="#f97316" stroke-width="1.8"/>
    <text x="349" y="99" text-anchor="middle" fill="#f97316" font-size="11" font-weight="700">3</text>

    <!-- 4: Botavara -->
    <line x1="348" y1="148" x2="294" y2="174" stroke="#fbbf24" stroke-width="1.4"/>
    <circle cx="362" cy="148" r="12" fill="#0f172a" stroke="#fbbf24" stroke-width="1.8"/>
    <text x="362" y="152" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700">4</text>

    <!-- 5: Cockpit / Bañera -->
    <line x1="358" y1="178" x2="290" y2="188" stroke="#38bdf8" stroke-width="1.4"/>
    <circle cx="372" cy="178" r="12" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
    <text x="372" y="182" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="700">5</text>

    <!-- 6: Espejo / Popa -->
    <line x1="364" y1="205" x2="315" y2="202" stroke="#a78bfa" stroke-width="1.4"/>
    <circle cx="378" cy="205" r="12" fill="#0f172a" stroke="#a78bfa" stroke-width="1.8"/>
    <text x="378" y="209" text-anchor="middle" fill="#a78bfa" font-size="11" font-weight="700">6</text>

    <!-- 7: Quillote -->
    <line x1="158" y1="242" x2="208" y2="236" stroke="#38bdf8" stroke-width="1.4"/>
    <circle cx="144" cy="242" r="12" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
    <text x="144" y="246" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="700">7</text>

    <!-- 8: Timón -->
    <line x1="335" y1="242" x2="306" y2="232" stroke="#fbbf24" stroke-width="1.4"/>
    <circle cx="349" cy="242" r="12" fill="#0f172a" stroke="#fbbf24" stroke-width="1.8"/>
    <text x="349" y="246" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700">8</text>
  </svg>
</div>`;

const SVG_Q03_EMBARCACION = `
<div class="em-svg-grid em-grid-3">
  <div class="em-svg-cell">
    <div class="em-svg-tag">Vista superior (1–4)</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Barco apuntando arriba -->
      <path d="M90,26 C112,55 116,105 112,148 L68,148 C64,105 68,55 90,26 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
      <rect x="77" y="68" width="26" height="58" rx="4" fill="#0f172a" stroke="#64748b" stroke-width="1.2"/>
      <!-- 1: Proa -->
      <circle cx="90" cy="14" r="10" fill="#0f172a" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="90" y="18" text-anchor="middle" fill="#22d3ee" font-size="10" font-weight="700">1</text>
      <!-- 2: Popa -->
      <circle cx="90" cy="166" r="10" fill="#0f172a" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="90" y="170" text-anchor="middle" fill="#22d3ee" font-size="10" font-weight="700">2</text>
      <!-- 3: Babor (izq) -->
      <circle cx="32" cy="92" r="10" fill="#0f172a" stroke="#ef4444" stroke-width="1.6"/>
      <text x="32" y="96" text-anchor="middle" fill="#ef4444" font-size="10" font-weight="700">3</text>
      <line x1="44" y1="92" x2="64" y2="92" stroke="#ef4444" stroke-width="1.2"/>
      <!-- 4: Estribor (der) -->
      <circle cx="148" cy="92" r="10" fill="#0f172a" stroke="#22c55e" stroke-width="1.6"/>
      <text x="148" y="96" text-anchor="middle" fill="#22c55e" font-size="10" font-weight="700">4</text>
      <line x1="116" y1="92" x2="136" y2="92" stroke="#22c55e" stroke-width="1.2"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Sectores del casco (5–7)</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Barco apuntando izquierda -->
      <path d="M22,95 C48,74 96,72 156,78 L156,112 C96,118 48,116 22,95 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
      <line x1="66" y1="74" x2="66" y2="116" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2"/>
      <line x1="114" y1="74" x2="114" y2="116" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2"/>
      <text x="16" y="132" fill="#94a3b8" font-size="9">PROA</text>
      <text x="136" y="132" fill="#94a3b8" font-size="9">POPA</text>
      <!-- 5: Amura -->
      <circle cx="48" cy="40" r="10" fill="#0f172a" stroke="#fbbf24" stroke-width="1.6"/>
      <text x="48" y="44" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="700">5</text>
      <line x1="48" y1="52" x2="48" y2="75" stroke="#fbbf24" stroke-width="1.3"/>
      <!-- 6: Través -->
      <circle cx="90" cy="40" r="10" fill="#0f172a" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="90" y="44" text-anchor="middle" fill="#22d3ee" font-size="10" font-weight="700">6</text>
      <line x1="90" y1="52" x2="90" y2="72" stroke="#22d3ee" stroke-width="1.3"/>
      <!-- 7: Aleta -->
      <circle cx="134" cy="40" r="10" fill="#0f172a" stroke="#a78bfa" stroke-width="1.6"/>
      <text x="134" y="44" text-anchor="middle" fill="#a78bfa" font-size="10" font-weight="700">7</text>
      <line x1="134" y1="52" x2="134" y2="76" stroke="#a78bfa" stroke-width="1.3"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Perfil y Obras (8–9)</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Línea de flotación -->
      <line x1="12" y1="108" x2="168" y2="108" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5 3"/>
      <!-- Obra muerta (arriba del agua) -->
      <path d="M24,108 L36,84 L62,84 L78,72 L134,72 L156,92 L150,108 Z" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/>
      <!-- Obra viva (debajo del agua) -->
      <path d="M24,108 L150,108 L140,122 L38,122 Z" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="1.8"/>
      <!-- 8: Obra Muerta -->
      <circle cx="92" cy="42" r="10" fill="#0f172a" stroke="#fbbf24" stroke-width="1.6"/>
      <text x="92" y="46" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="700">8</text>
      <line x1="92" y1="54" x2="92" y2="72" stroke="#fbbf24" stroke-width="1.3"/>
      <!-- 9: Obra Viva -->
      <circle cx="92" cy="150" r="10" fill="#0f172a" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="92" y="154" text-anchor="middle" fill="#22d3ee" font-size="10" font-weight="700">9</text>
      <line x1="92" y1="138" x2="92" y2="122" stroke="#22d3ee" stroke-width="1.3"/>
    </svg>
  </div>
</div>`;

const SVG_Q11_ANCLAS = `
<div class="em-svg-grid em-grid-2">
  <div class="em-svg-cell">
    <div class="em-svg-tag">Ancla Tipo Danforth</div>
    <svg viewBox="0 0 180 110" class="em-svg">
      <!-- Caña inclinada -->
      <line x1="145" y1="22" x2="55" y2="80" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Arganeo -->
      <circle cx="150" cy="19" r="5" fill="none" stroke="#22d3ee" stroke-width="2"/>
      <!-- Cepo en la cruz -->
      <line x1="36" y1="68" x2="72" y2="92" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
      <!-- Uñas planas articuladas -->
      <polygon points="55,80 118,74 106,86 58,86" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="1.8"/>
      <polygon points="48,74 108,58 102,68 54,78" fill="rgba(34,211,238,0.18)" stroke="#38bdf8" stroke-width="1.5"/>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Ancla de Almirantazgo</div>
    <svg viewBox="0 0 180 110" class="em-svg">
      <!-- Caña -->
      <line x1="48" y1="42" x2="128" y2="76" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Cepo perpendicular cerca del arganeo -->
      <line x1="66" y1="22" x2="50" y2="66" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
      <circle cx="42" cy="40" r="5" fill="none" stroke="#fbbf24" stroke-width="2"/>
      <!-- Brazos curvos con uñas -->
      <path d="M110,28 C142,45 148,75 112,96" fill="none" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="110,28 104,38 118,36" fill="#94a3b8"/>
      <polygon points="112,96 105,86 119,88" fill="#94a3b8"/>
    </svg>
  </div>
</div>`;

const HTML_Q14_MAREA = `
<div class="em-data-box">
  <div class="em-data-col">
    <div class="em-data-title">📊 Datos de la Embarcación</div>
    <ul class="em-data-list">
      <li><span>Punto crítico (sondaje):</span> <strong>0,30 mts</strong></li>
      <li><span>Calado de la embarcación:</span> <strong>0,70 mts</strong></li>
      <li><span>Margen de seguridad:</span> <strong>0,30 mts</strong></li>
      <li><span>Corrección meteorológica (viento):</span> <strong class="text-warn">-0,30 mts</strong></li>
    </ul>
  </div>
  <div class="em-data-col">
    <div class="em-data-title">🌊 Tabla de Marea</div>
    <table class="em-tide-table">
      <thead><tr><th>Hora</th><th>Alt. (m)</th></tr></thead>
      <tbody>
        <tr><td>00:06</td><td>1,15</td></tr>
        <tr><td>06:34</td><td>0,43</td></tr>
        <tr><td>12:00</td><td>1,30</td></tr>
        <tr><td>19:35</td><td>0,70</td></tr>
      </tbody>
    </table>
  </div>
</div>`;

const SVG_Q15_MOTOR_VELA = `
<div class="em-svg-grid em-grid-3">
  <div class="em-svg-cell">
    <div class="em-svg-tag">Motor: Cruce A, B, C y D</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Barco A (arriba, apunta abajo) -->
      <path d="M80,14 L100,14 L100,48 L90,68 L80,48 Z" fill="#1e293b" stroke="#22d3ee" stroke-width="1.8"/>
      <text x="90" y="42" text-anchor="middle" fill="#22d3ee" font-size="13" font-weight="700">A</text>
      <!-- Barco B (derecha, apunta izquierda) -->
      <path d="M166,80 L166,100 L132,100 L112,90 L132,80 Z" fill="#1e293b" stroke="#fbbf24" stroke-width="1.8"/>
      <text x="142" y="95" text-anchor="middle" fill="#fbbf24" font-size="13" font-weight="700">B</text>
      <!-- Barco C (abajo, apunta arriba) -->
      <path d="M80,166 L100,166 L100,132 L90,112 L80,132 Z" fill="#1e293b" stroke="#22c55e" stroke-width="1.8"/>
      <text x="90" y="148" text-anchor="middle" fill="#22c55e" font-size="13" font-weight="700">C</text>
      <!-- Barco D (izquierda, apunta derecha) -->
      <path d="M14,80 L14,100 L48,100 L68,90 L48,80 Z" fill="#1e293b" stroke="#a78bfa" stroke-width="1.8"/>
      <text x="38" y="95" text-anchor="middle" fill="#a78bfa" font-size="13" font-weight="700">D</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Vela: A vs B (Misma amura)</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Flecha VIENTO hacia abajo -->
      <text x="90" y="18" text-anchor="middle" fill="#38bdf8" font-size="10" font-weight="700">VIENTO ↓</text>
      <path d="M90,24 L90,50 M83,43 L90,52 L97,43" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Velero A (arriba-izq, apunta derecha, vela a estribor/abajo) -->
      <path d="M22,74 L68,74 L84,82 L68,90 L22,90 Z" fill="#1e293b" stroke="#22d3ee" stroke-width="1.8"/>
      <path d="M56,82 Q44,96 24,95" fill="none" stroke="#22d3ee" stroke-width="2.2"/>
      <text x="46" y="114" text-anchor="middle" fill="#22d3ee" font-size="14" font-weight="700">A</text>
      <!-- Velero B (abajo-der, apunta NE, vela a estribor/abajo-der) -->
      <g transform="translate(122,126) rotate(-55)">
        <path d="M-26,-8 L18,-8 L34,0 L18,8 L-26,8 Z" fill="#1e293b" stroke="#fbbf24" stroke-width="1.8"/>
        <path d="M6,0 Q-6,14 -24,13" fill="none" stroke="#fbbf24" stroke-width="2.2"/>
      </g>
      <text x="148" y="156" text-anchor="middle" fill="#fbbf24" font-size="14" font-weight="700">B</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Vela: C vs D (Amuras contrarias)</div>
    <svg viewBox="0 0 180 180" class="em-svg">
      <!-- Flecha VIENTO hacia abajo -->
      <text x="90" y="18" text-anchor="middle" fill="#38bdf8" font-size="10" font-weight="700">VIENTO ↓</text>
      <path d="M90,24 L90,50 M83,43 L90,52 L97,43" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Velero C (izq, apunta derecha, amurado a babor) -->
      <path d="M16,96 L60,96 L76,104 L60,112 L16,112 Z" fill="#1e293b" stroke="#ef4444" stroke-width="1.8"/>
      <path d="M48,104 Q36,118 18,116" fill="none" stroke="#ef4444" stroke-width="2.2"/>
      <text x="44" y="142" text-anchor="middle" fill="#ef4444" font-size="14" font-weight="700">C</text>
      <!-- Velero D (der, apunta izquierda, amurado a estribor) -->
      <path d="M164,96 L120,96 L104,104 L120,112 L164,112 Z" fill="#1e293b" stroke="#22c55e" stroke-width="1.8"/>
      <path d="M132,104 Q144,118 162,116" fill="none" stroke="#22c55e" stroke-width="2.2"/>
      <text x="136" y="142" text-anchor="middle" fill="#22c55e" font-size="14" font-weight="700">D</text>
    </svg>
  </div>
</div>`;

const SVG_Q16_LUCES = `
<div class="em-svg-single">
  <svg viewBox="0 0 380 190" class="em-svg em-svg-md">
    <!-- Sector Estribor (arriba, ya que proa apunta a la izquierda) -->
    <path d="M120,95 L50,95 A90,90 0 0,1 225,36 Z" fill="rgba(34,197,94,0.14)" stroke="#22c55e" stroke-width="1.4" stroke-dasharray="4 3"/>
    <!-- Sector Babor (abajo) -->
    <path d="M120,95 L50,95 A90,90 0 0,0 225,154 Z" fill="rgba(239,68,68,0.14)" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="4 3"/>
    <!-- Sector Estela / Alcance (derecha / popa) -->
    <path d="M250,95 L302,48 A70,70 0 0,1 302,142 Z" fill="rgba(248,250,252,0.14)" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="4 3"/>

    <!-- Casco apuntando a la izquierda (igual que el examen) -->
    <path d="M90,95 C118,68 175,66 252,72 L252,118 C175,124 118,122 90,95 Z" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
    <rect x="160" y="79" width="62" height="32" rx="6" fill="#0f172a" stroke="#64748b" stroke-width="1.3"/>
    <text x="122" y="99" fill="#94a3b8" font-size="10" font-weight="700">PROA</text>

    <!-- Etiquetas -->
    <text x="175" y="24" text-anchor="middle" fill="#22c55e" font-size="12" font-weight="700">Luz de ESTRIBOR ( ? )</text>
    <text x="175" y="176" text-anchor="middle" fill="#ef4444" font-size="12" font-weight="700">Luz de BABOR ( ? )</text>
    <text x="334" y="99" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">ESTELA ( ? )</text>
  </svg>
</div>`;

const SVG_Q20_BOYAS = `
<div class="em-svg-grid em-grid-5">
  <div class="em-svg-cell">
    <div class="em-svg-tag">Boya A</div>
    <svg viewBox="0 0 100 115" class="em-svg">
      <!-- 2 esferas negras -->
      <circle cx="50" cy="14" r="5.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
      <circle cx="50" cy="27" r="5.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="50" y1="33" x2="50" y2="42" stroke="#94a3b8" stroke-width="2"/>
      <!-- Cuerpo Negra-Roja-Negra -->
      <rect x="36" y="42" width="28" height="14" fill="#111827" stroke="#64748b"/>
      <rect x="34" y="56" width="32" height="14" fill="#dc2626" stroke="#64748b"/>
      <rect x="28" y="70" width="44" height="16" fill="#111827" stroke="#64748b"/>
      <line x1="14" y1="88" x2="86" y2="88" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="50" y="103" text-anchor="middle" fill="#cbd5e1" font-size="9" font-weight="600">NEGRA-ROJA-NEGRA</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Boya B</div>
    <svg viewBox="0 0 100 115" class="em-svg">
      <!-- 1 esfera roja -->
      <circle cx="50" cy="20" r="6" fill="#dc2626" stroke="#fca5a5" stroke-width="1.2"/>
      <line x1="50" y1="26" x2="50" y2="40" stroke="#94a3b8" stroke-width="2"/>
      <!-- Franjas verticales Roja y Blanca -->
      <rect x="34" y="40" width="8" height="46" fill="#dc2626"/>
      <rect x="42" y="40" width="8" height="46" fill="#f8fafc"/>
      <rect x="50" y="40" width="8" height="46" fill="#dc2626"/>
      <rect x="58" y="40" width="8" height="46" fill="#f8fafc"/>
      <rect x="34" y="40" width="32" height="46" fill="none" stroke="#64748b"/>
      <line x1="14" y1="88" x2="86" y2="88" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="50" y="103" text-anchor="middle" fill="#cbd5e1" font-size="9" font-weight="600">ROJA Y BLANCA</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Boya C</div>
    <svg viewBox="0 0 100 115" class="em-svg">
      <!-- Cono rojo -->
      <polygon points="50,14 41,28 59,28" fill="#dc2626" stroke="#fca5a5" stroke-width="1.2"/>
      <line x1="50" y1="28" x2="50" y2="42" stroke="#94a3b8" stroke-width="2"/>
      <!-- Cuerpo rojo -->
      <polygon points="38,42 62,42 70,86 30,86" fill="#dc2626" stroke="#fca5a5" stroke-width="1.2"/>
      <line x1="14" y1="88" x2="86" y2="88" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="50" y="103" text-anchor="middle" fill="#fca5a5" font-size="9" font-weight="700">ROJA (Cónica)</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Boya D</div>
    <svg viewBox="0 0 100 115" class="em-svg">
      <!-- Cruz de San Andrés amarilla -->
      <line x1="42" y1="14" x2="58" y2="28" stroke="#facc15" stroke-width="2.6"/>
      <line x1="58" y1="14" x2="42" y2="28" stroke="#facc15" stroke-width="2.6"/>
      <line x1="50" y1="28" x2="50" y2="42" stroke="#94a3b8" stroke-width="2"/>
      <!-- Cuerpo amarillo -->
      <polygon points="38,42 62,42 70,86 30,86" fill="#eab308" stroke="#fef08a" stroke-width="1.2"/>
      <line x1="14" y1="88" x2="86" y2="88" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="50" y="103" text-anchor="middle" fill="#fde047" font-size="9" font-weight="700">AMARILLA</text>
    </svg>
  </div>
  <div class="em-svg-cell">
    <div class="em-svg-tag">Boya E</div>
    <svg viewBox="0 0 100 115" class="em-svg">
      <!-- Cilindro verde -->
      <rect x="42" y="15" width="16" height="13" fill="#16a34a" stroke="#86efac" stroke-width="1.2"/>
      <line x1="50" y1="28" x2="50" y2="42" stroke="#94a3b8" stroke-width="2"/>
      <!-- Cuerpo verde -->
      <polygon points="36,42 64,42 70,86 30,86" fill="#16a34a" stroke="#86efac" stroke-width="1.2"/>
      <line x1="14" y1="88" x2="86" y2="88" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="50" y="103" text-anchor="middle" fill="#86efac" font-size="9" font-weight="700">VERDE (Cilíndrica)</text>
    </svg>
  </div>
</div>`;

export const EXAM_MODEL_QUESTIONS = [
  {
    id: 'em01',
    number: 1,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'matching',
    prompt: 'Tipos de aparejo — Enumere cada figura según el tipo de aparejo (1- CAT, 2- GOLETA, 3- SLOOP, 4- QUECHE, 5- CUTTER):',
    customVisual: SVG_Q01_APAREJOS,
    items: [
      { key: 'a', label: 'Figura A (1 palo a proa, 1 sola vela)', correct: '1 - CAT' },
      { key: 'b', label: 'Figura B (1 palo, mayor + 1 foque)', correct: '3 - SLOOP' },
      { key: 'c', label: 'Figura C (1 palo, mayor + 2 velas de proa)', correct: '5 - CUTTER' },
      { key: 'd', label: 'Figura D (2 palos: mayor alto adelante, mesana atrás)', correct: '4 - QUECHE' },
      { key: 'e', label: 'Figura E (2 palos: trinquete adelante, mayor igual o más alto atrás)', correct: '2 - GOLETA' }
    ],
    choices: ['1 - CAT', '2 - GOLETA', '3 - SLOOP', '4 - QUECHE', '5 - CUTTER'],
    fixedOrder: true,
    explanation: 'El aparejo Cat lleva un solo palo muy a proa y una única vela; el Sloop lleva 1 palo con mayor y 1 vela de proa; el Cutter lleva 1 palo con mayor y 2 o más velas de proa; el Queche (Ketch) tiene 2 palos con el mayor adelante y el de mesana más pequeño a popa (pero a proa de la mecha del timón); y la Goleta tiene 2 o más palos siendo el de proa (trinquete) de menor o igual altura que el mayor.',
    tip: 'Regla rápida: 1 vela = Cat; 1 palo + 1 foque = Sloop; 1 palo + 2 foques = Cutter; palo chico atrás = Queche; palo alto atrás = Goleta.'
  },
  {
    id: 'em02',
    number: 2,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'matching',
    prompt: 'Partes del velero — Identifique cada una de las 8 partes señaladas en el esquema:',
    customVisual: SVG_Q02_PARTES_VELERO,
    items: [
      { key: 'p1', label: '1 (Estructura vertical que sostiene las velas)', correct: 'Mástil / Palo' },
      { key: 'p2', label: '2 (Vela triangular ubicada a proa del palo)', correct: 'Foque / Vela de proa' },
      { key: 'p3', label: '3 (Cable que sujeta el palo hacia popa)', correct: 'Estay de popa / Popel' },
      { key: 'p4', label: '4 (Percha horizontal del borde inferior de la mayor)', correct: 'Botavara' },
      { key: 'p5', label: '5 (Espacio abierto a popa donde gobierna la tripulación)', correct: 'Cockpit / Bañera' },
      { key: 'p6', label: '6 (Parte trasera plana del casco)', correct: 'Espejo / Popa' },
      { key: 'p7', label: '7 (Aleta lastrada bajo el casco que da estabilidad)', correct: 'Quillote' },
      { key: 'p8', label: '8 (Pala sumergida a popa para gobernar el rumbo)', correct: 'Timón' }
    ],
    choices: [
      'Quillote',
      'Botavara',
      'Espejo / Popa',
      'Foque / Vela de proa',
      'Timón',
      'Mástil / Palo',
      'Cockpit / Bañera',
      'Estay de popa / Popel'
    ],
    explanation: 'Conocer las partes esenciales del velero (palo/mástil, velas, jarcia firme como el estay de popa/popel, botavara, cockpit/bañera, espejo de popa, quillote y timón) es base de toda maniobra y comunicación segura a bordo.',
    tip: 'Distinguí bien: el Quillote está al centro bajo el casco (contrarresta escora y abatimiento) y el Timón está bien a popa (gobierna la dirección).'
  },
  {
    id: 'em03',
    number: 3,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'matching',
    prompt: 'Partes, bandas, dimensiones y obras de la embarcación — Complete cada referencia:',
    customVisual: SVG_Q03_EMBARCACION,
    items: [
      { key: 's1', label: '1 · Extremo delantero de la embarcación', correct: 'Proa' },
      { key: 's2', label: '2 · Extremo trasero de la embarcación', correct: 'Popa' },
      { key: 's3', label: '3 · Banda izquierda mirando hacia proa', correct: 'Babor' },
      { key: 's4', label: '4 · Banda derecha mirando hacia proa', correct: 'Estribor' },
      { key: 's5', label: '5 · Tercio delantero del costado del casco', correct: 'Amura' },
      { key: 's6', label: '6 · Tercio medio del costado del casco', correct: 'Través' },
      { key: 's7', label: '7 · Tercio trasero del costado del casco', correct: 'Aleta' },
      { key: 'largo', label: 'Largo de la embarcación', correct: 'Eslora' },
      { key: 'ancho', label: 'Ancho de la embarcación', correct: 'Manga' },
      { key: 's8', label: '8 · Obra por encima de la línea de flotación', correct: 'Obra Muerta' },
      { key: 's9', label: '9 · Obra sumergida debajo de la línea de flotación', correct: 'Obra Viva' }
    ],
    choices: [
      'Través', 'Obra Viva', 'Estribor', 'Eslora',
      'Popa', 'Amura', 'Obra Muerta', 'Babor',
      'Aleta', 'Proa', 'Manga'
    ],
    explanation: 'Mirando de popa hacia proa: Babor queda a la izquierda y Estribor a la derecha. Cada banda se divide en Amura (proa), Través (centro) y Aleta (popa). El largo es la Eslora, el ancho es la Manga; lo sumergido es la Obra Viva (carena) y lo que emerge sobre la línea de flotación es la Obra Muerta.',
    tip: 'Truco para no confundir: la Obra VIVA es la que "vive" dentro del agua.'
  },
  {
    id: 'em04',
    number: 4,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'choice',
    prompt: '¿A qué se llama Puntal?',
    options: [
      'A la medida que va desde el Bao de proa hasta la Roda',
      'A la medida que va desde la cara superior de la Quilla a la inferior de la Cubierta',
      'A la medida que va desde la Proa a la Popa'
    ],
    correctIndex: 1,
    explanation: 'El Puntal es la medida vertical interior del casco: va desde la cara superior de la quilla hasta la cara inferior de la cubierta principal (o línea recta del bao) en la sección media.',
    tip: 'Eslora = largo · Manga = ancho · Puntal = alto del casco · Calado = profundidad sumergida.'
  },
  {
    id: 'em05',
    number: 5,
    section: 'Seguridad y Navegación',
    moduleNumber: 7,
    type: 'input',
    prompt: '¿De cuánto debe ser el margen mínimo de seguridad para navegar?',
    placeholder: 'Escribí tu respuesta (en metros o cm)...',
    acceptedAnswers: ['0.30', '0,30', '0.3', '0,3', '0.30m', '0,30m', '0.30mts', '0,30mts', '0.30metros', '0,30metros', '30cm', '30centimetros', '0.3m', '0,3m', '0.3mts', '0,3mts'],
    displayAnswer: '0,30 mts (30 cm)',
    explanation: 'El margen mínimo de seguridad (agua bajo la quilla) exigido en los cálculos de navegación costera y paso por canales en el Río de la Plata es de 0,30 metros (30 cm), tal como se aplica también en el problema de mareas de la pregunta 14.',
    tip: 'Recordalo siempre para los problemas de tabla de marea: Profundidad necesaria = Calado + 0,30 m.'
  },
  {
    id: 'em06',
    number: 6,
    section: 'Teoría de la Navegación a Vela',
    moduleNumber: 4,
    type: 'choice',
    prompt: 'Para izar velas debo:',
    options: [
      'Enfachar el barco',
      'Cazar escotas',
      'Derivar'
    ],
    correctIndex: 0,
    explanation: 'Para izar (o arriar) la vela mayor debemos enfachar el barco, es decir, poner la proa al viento con las escotas filadas para que la vela flamee sin presión y suba suavemente por la relinga del mástil sin trabarse.',
    tip: 'Enfachar = proa al viento. Nunca se iza la mayor con escotas cazadas ni derivando.'
  },
  {
    id: 'em07',
    number: 7,
    section: 'Teoría de la Navegación a Vela',
    moduleNumber: 4,
    type: 'choice',
    prompt: 'A medida que derivo con mi embarcación:',
    options: [
      'Filo escotas',
      'Cazo escotas',
      'Filo drizas'
    ],
    correctIndex: 0,
    explanation: 'Al derivar (alejar la proa del viento, pasando de ceñida hacia través, aleta o popa), debemos filar (soltar) escotas progresivamente para mantener el ángulo óptimo de ataque de la vela respecto del viento.',
    tip: 'Regla de oro a vela: Orzo → Cazo escotas · Derivo → Filo escotas.'
  },
  {
    id: 'em08',
    number: 8,
    section: 'Lucha contra Incendios',
    moduleNumber: 12,
    type: 'matching',
    prompt: 'Indique los tipos de Incendios que existen y clasifique los ejemplos:',
    items: [
      { key: 'def', label: 'Clasificación correcta de tipos de incendios', correct: 'A: Tipo sólidos, B: Tipo líquidos y C: Tipo eléctricos' },
      { key: 'telas', label: 'Telas, maderas y cortinados corresponden a la categoría:', correct: 'Categoría A (Sólidos)' },
      { key: 'aceites', label: 'Aceites y combustibles corresponden a la categoría:', correct: 'Categoría B (Líquidos inflamables)' }
    ],
    itemChoices: {
      def: [
        'A: sólidos, B: gaseosos',
        'A: Tipo sólidos, B: Tipo líquidos y C: Tipo eléctricos',
        'A: grasas, B: eléctricos'
      ],
      telas: ['Categoría B (Líquidos inflamables)', 'Categoría C (Eléctricos)', 'Categoría A (Sólidos)'],
      aceites: ['Categoría C (Eléctricos)', 'Categoría A (Sólidos)', 'Categoría B (Líquidos inflamables)']
    },
    explanation: 'Los fuegos reglamentarios de a bordo se clasifican en: Clase A (combustibles sólidos que dejan brasas: madera, telas, cortinados, papel), Clase B (líquidos inflamables y grasas: nafta, gasoil, aceites) y Clase C (instalaciones y equipos eléctricos bajo tensión).',
    tip: 'A = Arde dejando cenizas (sólidos) · B = Bencina/combustibles (líquidos) · C = Corriente (eléctricos).'
  },
  {
    id: 'em09',
    number: 9,
    section: 'Lucha contra Incendios',
    moduleNumber: 12,
    type: 'input',
    prompt: 'El Matafuego de polvo químico sirve para extinguir fuegos de qué tipo:',
    placeholder: 'Escribí tu respuesta...',
    acceptedAnswers: ['abc', 'aybyc', 'abyc', 'a,byc', 'tipoabc', 'clasesabc', 'claseabc', 'solidos,liquidosyelectricos', 'solidosliquidosyelectricos'],
    displayAnswer: 'Tipo A, B y C (Triclase ABC)',
    explanation: 'El matafuego de polvo químico seco triclase (ABC) es el exigido a bordo por Prefectura Naval Argentina porque apaga eficazmente fuegos Clase A (sólidos), Clase B (líquidos inflamables) y Clase C (eléctricos, ya que no conduce la electricidad).',
    tip: 'El polvo químico triclase ABC cubre los 3 tipos principales de incendio a bordo.'
  },
  {
    id: 'em10',
    number: 10,
    section: 'Maniobras y Fondeo',
    moduleNumber: 3,
    type: 'choice',
    prompt: '¿En la Maniobra de fondeo cuánto cabo o cadena hay que filar con buen tiempo?',
    options: [
      'De 3 a 5 veces la máxima profundidad del lugar',
      'De 5 a 7 veces la máxima profundidad del lugar',
      'De 7 a 12 veces la máxima profundidad del lugar'
    ],
    correctIndex: 0,
    explanation: 'Con buen tiempo (viento calmo o moderado) se debe filar entre 3 y 5 veces la máxima profundidad del lugar (considerando la pleamar), para que la caña del ancla trabaje horizontal al fondo y sus uñas se claven correctamente.',
    tip: 'Buen tiempo: 3 a 5 veces la profundidad. Mal tiempo o temporal: 5 a 7 veces (o más).'
  },
  {
    id: 'em11',
    number: 11,
    section: 'Maniobras y Fondeo',
    moduleNumber: 3,
    type: 'choice',
    prompt: '¿Cuál de estas dos anclas es más efectiva para fondear en fondos blandos como: lodo, arcilla y arena?',
    customVisual: SVG_Q11_ANCLAS,
    options: [
      'Ancla Tipo Danforth',
      'Ancla de Almirantazgo'
    ],
    correctIndex: 0,
    explanation: 'El ancla tipo Danforth (de uñas planas, largas y articuladas) tiene una excelente relación peso/agarre y se entierra profundamente en fondos blandos de arena, fango/lodo y arcilla, siendo la más utilizada en el Río de la Plata.',
    tip: 'Danforth = reina de fondos blandos (arena, lodo, arcilla). En piedra/alga puede patinar.'
  },
  {
    id: 'em12',
    number: 12,
    section: 'Mareas y Corrientes',
    moduleNumber: 7,
    type: 'choice',
    prompt: '¿Cuándo se producen las Mareas Vivas y cuándo las Mareas Muertas?',
    options: [
      'Las Vivas con Luna Llena y Nueva / las Muertas con C. Creciente y Menguante',
      'Las Vivas con Cuarto Creciente',
      'Las Vivas con Cuarto Menguante'
    ],
    correctIndex: 0,
    explanation: 'En Luna Llena y Luna Nueva (sizigias), el Sol, la Tierra y la Luna están alineados y sus fuerzas gravitatorias se suman, generando Mareas Vivas (mayor amplitud). En Cuarto Creciente y Cuarto Menguante (cuadraturas), forman 90° y sus atracciones se contrarrestan, produciendo Mareas Muertas (menor amplitud).',
    tip: 'Alineados (Llena / Nueva) = Mareas Vivas. En ángulo recto (Cuartos) = Mareas Muertas.'
  },
  {
    id: 'em13',
    number: 13,
    section: 'Mareas y Corrientes',
    moduleNumber: 7,
    type: 'choice',
    prompt: 'Indique qué símbolos lleva la información de una carta sobre los flujos de mareas.',
    options: [
      'Unas Flechas con números',
      'Unas flechas con Flecos para las Crecientes y sin Flecos para las Bajantes',
      'Unas Flechas con letras'
    ],
    correctIndex: 1,
    explanation: 'En las cartas náuticas oficiales, la corriente de marea creciente (flujo) se representa mediante una flecha con "flecos" o plumas en su cola, mientras que la corriente bajante (reflujo) se indica con una flecha lisa (sin flecos).',
    tip: 'Flecha CON flecos = Creciente · Flecha SIN flecos = Bajante.'
  },
  {
    id: 'em14',
    number: 14,
    section: 'Cálculo de Mareas',
    moduleNumber: 7,
    type: 'choice',
    prompt: 'Queremos cruzar el canal E. Mitre por la boya Km 36,5, pero existe un punto crítico de profundidad de 0,30 mts. ¿En qué momento del día podremos cruzar con seguridad: la mañana, al mediodía o a la tarde?',
    customVisual: HTML_Q14_MAREA,
    options: [
      'A la mañana (06:34 hs)',
      'Al mediodía (12:00 hs)',
      'A la tarde (19:35 hs)'
    ],
    correctIndex: 1,
    fixedOrder: true,
    explanation: 'Profundidad necesaria = Calado (0,70 m) + Margen de seguridad (0,30 m) = 1,00 m. Profundidad real disponible = Punto crítico (0,30 m) + Altura de marea + Corrección meteorológica (-0,30 m) = Altura de marea. • Mañana (06:34): 0,43 m (insuficiente ❌) • Mediodía (12:00): 1,30 m (≥ 1,00 m ✅, sobran 0,30 m) • Tarde (19:35): 0,70 m (insuficiente ❌).',
    tip: 'Fórmula clave: Sondaje + Marea ± Corrección viento ≥ Calado + Margen de seguridad.'
  },
  {
    id: 'em15',
    number: 15,
    section: 'RIPA · Derecho de Paso',
    moduleNumber: 8,
    type: 'matching',
    prompt: 'Derecho de paso entre buques a motor (¿quién pasa?) y entre buques a vela (¿quién debe maniobrar para apartarse?):',
    customVisual: SVG_Q15_MOTOR_VELA,
    items: [
      { key: 'ab', label: 'Motor · Entre A y B pasa =', correct: 'Pasa A' },
      { key: 'bc', label: 'Motor · Entre B y C pasa =', correct: 'Pasa B' },
      { key: 'cd', label: 'Motor · Entre C y D pasa =', correct: 'Pasa C' },
      { key: 'da', label: 'Motor · Entre D y A pasa =', correct: 'Pasa D' },
      { key: 'vela_ab', label: 'Vela · Entre A y B, ¿quién debe maniobrar para apartarse?', correct: 'A (está a barlovento)' },
      { key: 'vela_cd', label: 'Vela · Entre C y D, ¿quién debe maniobrar para apartarse?', correct: 'C (recibe el viento por babor)' }
    ],
    itemChoices: {
      ab: ['Pasa B', 'Pasa A'],
      bc: ['Pasa C', 'Pasa B'],
      cd: ['Pasa C', 'Pasa D'],
      da: ['Pasa A', 'Pasa D'],
      vela_ab: ['B (está a sotavento)', 'A (está a barlovento)'],
      vela_cd: ['D (recibe el viento por estribor)', 'C (recibe el viento por babor)']
    },
    explanation: '• Buques a motor (RIPA Regla 15): quien ve al otro por su costado de estribor debe ceder el paso. B ve a A por estribor (pasa A); C ve a B por estribor (pasa B); D ve a C por estribor (pasa C); A ve a D por estribor (pasa D). • Buques a vela (RIPA Regla 12): Entre A y B ambos reciben el viento por babor (misma amura), por lo que maniobra A por estar a barlovento. Entre C y D reciben el viento por bandas contrarias, por lo que maniobra C por estar amurado a babor.',
    tip: 'Motor: el que viene por tu ESTRIBOR tiene paso. Vela: distinta amura → maniobra BABOR; misma amura → maniobra BARLOVENTO.'
  },
  {
    id: 'em16',
    number: 16,
    section: 'RIPA · Luces de Navegación',
    moduleNumber: 9,
    type: 'matching',
    prompt: 'Luces de navegación — Completar los colores de las luces laterales y de estela y sus respectivos ángulos con respecto al horizonte:',
    customVisual: SVG_Q16_LUCES,
    items: [
      { key: 'estribor', label: 'Luz de Estribor (color y ángulo)', correct: 'Verde · 112,5°' },
      { key: 'babor', label: 'Luz de Babor (color y ángulo)', correct: 'Roja · 112,5°' },
      { key: 'estela', label: 'Luz de Estela / Alcance (color y ángulo)', correct: 'Blanca · 135°' }
    ],
    choices: ['Blanca · 225°', 'Roja · 112,5°', 'Amarilla · 135°', 'Verde · 112,5°', 'Blanca · 135°'],
    explanation: 'Según el RIPA (Regla 21): la luz de costado de Estribor es VERDE con un sector de 112,5°; la de Babor es ROJA con un sector de 112,5°; y la luz de alcance o estela a popa es BLANCA con un sector de 135°. Sumados completan los 360° del horizonte (112,5° + 112,5° + 135° = 360°).',
    tip: 'Verificá siempre la suma: 112,5° (verde) + 112,5° (roja) + 135° (blanca) = 360°.'
  },
  {
    id: 'em17',
    number: 17,
    section: 'RIPA · Luces de Navegación',
    moduleNumber: 9,
    type: 'choice',
    prompt: '¿Qué luz debe encender un barco que navega a motor de entre 12 y 50 mts de eslora en la noche, además de las luces de Navegación?',
    options: [
      'Una luz Amarilla que ilumina 360°',
      'Una luz Blanca que ilumina 225° hacia Proa llamada luz De Tope',
      'Una luz Blanca que ilumina 360°'
    ],
    correctIndex: 1,
    explanation: 'Un buque de propulsión mecánica de entre 12 y 50 metros de eslora debe exhibir, además de las luces de costado (roja y verde) y de alcance (blanca 135°), una luz de tope blanca a proa con un arco de visibilidad de 225° (desde proa hasta 22,5° a popa del través de cada banda).',
    tip: 'Luz de Tope = Blanca de 225° hacia proa. (225° tope + 135° alcance = 360°).'
  },
  {
    id: 'em18',
    number: 18,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'choice',
    prompt: '¿Qué nombre recibe el puño de la vela que conecta con la Driza?',
    options: [
      'Puño de Amura',
      'Puño de Escota',
      'Ninguno de los mencionados'
    ],
    correctIndex: 2,
    fixedOrder: true,
    explanation: 'El puño superior de la vela donde se afirma la driza para izarla se llama "Puño de Driza" (o de pena). Como las opciones solo mencionan Puño de Amura y Puño de Escota, la respuesta correcta es "Ninguno de los mencionados".',
    tip: 'Los 3 puños de una vela triangular: Driza (arriba), Amura (adelante-abajo) y Escota (atrás-abajo).'
  },
  {
    id: 'em19',
    number: 19,
    section: 'Sistema de Boyado IALA',
    moduleNumber: 10,
    type: 'choice',
    prompt: 'SISTEMA DE BOYADO I.A.L.A. — Argentina pertenece a la región "A" o "B":',
    options: [
      'Región "A"',
      'Región "B"'
    ],
    correctIndex: 1,
    fixedOrder: true,
    explanation: 'Toda América (incluida la República Argentina), Japón, Corea y Filipinas pertenecen al Sistema IALA Región "B", donde al entrar desde el mar hacia puerto las boyas ROJAS (cónicas, pares) quedan a ESTRIBOR y las VERDES (cilíndricas, impares) quedan a BABOR.',
    tip: 'Argentina = IALA Región B ("Rojo a Estribor al entrar de mar a puerto").'
  },
  {
    id: 'em20',
    number: 20,
    section: 'Sistema de Boyado IALA',
    moduleNumber: 10,
    type: 'matching',
    prompt: 'Enumere las siguientes boyas según su nombre (Región IALA B: 1- Veril de babor, 2- Veril de estribor, 3- Aguas seguras, 4- Señales Especiales, 5- Peligro aislado):',
    customVisual: SVG_Q20_BOYAS,
    items: [
      { key: 'b1', label: 'Boya A (Negra - Roja - Negra · 2 esferas)', correct: '5 - Peligro aislado' },
      { key: 'b2', label: 'Boya B (Franjas verticales Roja y Blanca · 1 esfera)', correct: '3 - Aguas seguras' },
      { key: 'b3', label: 'Boya C (Roja · marca de tope cónica)', correct: '2 - Veril de estribor' },
      { key: 'b4', label: 'Boya D (Amarilla · cruz en X)', correct: '4 - Señales Especiales' },
      { key: 'b5', label: 'Boya E (Verde · marca de tope cilíndrica)', correct: '1 - Veril de babor' }
    ],
    choices: [
      '1 - Veril de babor',
      '2 - Veril de estribor',
      '3 - Aguas seguras',
      '4 - Señales Especiales',
      '5 - Peligro aislado'
    ],
    fixedOrder: true,
    explanation: 'En IALA Región B (Argentina): Negra-Roja-Negra con 2 esferas = Peligro Aislado; Roja y Blanca vertical con 1 esfera = Aguas Seguras; Roja cónica = Veril de Estribor; Amarilla con aspa = Señal Especial; Verde cilíndrica = Veril de Babor.',
    tip: 'No caigas en la trampa de Región A: en Argentina (Región B) la ROJA es Estribor y la VERDE es Babor.'
  },
  {
    id: 'em21',
    number: 21,
    section: 'Sistema de Boyado IALA',
    moduleNumber: 10,
    type: 'choice',
    prompt: 'Usted se encuentra navegando con Rumbo Verdadero: 270° y observa por su proa una boya Cardinal Sur, ¿su embarcación hacia dónde debe caer?',
    options: [
      'A Estribor',
      'Dar marcha atrás',
      'A Babor'
    ],
    correctIndex: 2,
    explanation: 'Una boya Cardinal Sur indica que las aguas navegables (seguras) se encuentran al SUR (180°) de la boya. Como navegamos con rumbo 270° (hacia el Oeste), el Sur queda a nuestra izquierda, es decir, debemos caer a BABOR para dejar la boya por estribor y pasar al Sur de ella.',
    tip: 'Dibujá la rosa de los vientos mentalmente: mirando al Oeste (270°), el Sur (180°) está a tu izquierda (Babor).'
  },
  {
    id: 'em22',
    number: 22,
    section: 'Navegación y Compás',
    moduleNumber: 6,
    type: 'input',
    prompt: 'Si deseo navegar a un rumbo verdadero de 130° en una zona donde la declinación magnética es de 8° al W, ¿cuál será mi rumbo magnético?',
    placeholder: 'Escribí tu respuesta (en grados)...',
    acceptedAnswers: ['138', '138°', '138grados', '138deg'],
    displayAnswer: '138°',
    explanation: 'La relación entre rumbos es Rv = Rm + Dm (siendo W negativo y E positivo). Despejando: Rm = Rv − Dm = 130° − (−8°) = 130° + 8° = 138°. Al pasar de Rumbo Verdadero a Rumbo Magnético, la declinación Oeste (W) se SUMA.',
    tip: 'Regla nemotécnica: de Verdadero a Magnético, "W se suma, E se resta" (130° + 8° = 138°).'
  },
  {
    id: 'em23',
    number: 23,
    section: 'Navegación y Compás',
    moduleNumber: 6,
    type: 'choice',
    prompt: '¿A qué se llama Declinación Magnética?',
    options: [
      'A la diferencia de Latitudes',
      'Al ángulo de diferencia que hay entre el Polo Norte Verdadero y el Polo Magnético',
      'A la distancia entre ambos Polos'
    ],
    correctIndex: 1,
    explanation: 'La Declinación Magnética (Dm) es el ángulo horizontal formado entre la dirección del Norte Verdadero (geográfico) y el Norte Magnético en un lugar y año determinados. Se indica en la rosa de los vientos de las cartas náuticas.',
    tip: 'La declinación magnética siempre es un ÁNGULO (en grados E u W), no una distancia ni diferencia de latitudes.'
  },
  {
    id: 'em24',
    number: 24,
    section: 'Seguridad y Reglamentación PNA',
    moduleNumber: 12,
    type: 'choice',
    prompt: '¿Qué Elementos de Seguridad son exigidos a bordo por la Prefectura Naval Argentina, dentro de su habilitación?',
    options: [
      'Cartas Náuticas, Cabos, Salvavidas, Matafuego, Señales de auxilio, Bichero',
      'Telas, Maderas, Plásticos',
      'Balsa Salvavidas, Prismáticos, Sextante'
    ],
    correctIndex: 0,
    explanation: 'Para la habilitación de Timonel de Yate (navegación fluvial y lacustre / Río de la Plata interior), la PNA exige elementos básicos de seguridad como chalecos salvavidas aprobados, matafuego, bengalas/señales de auxilio, bichero, cabos de amarre/remolque y cartas náuticas de la zona.',
    tip: 'La balsa salvavidas y el sextante corresponden a navegación oceánica/piloto, no a Timonel.'
  },
  {
    id: 'em25',
    number: 25,
    section: 'Seguridad y Reglamentación PNA',
    moduleNumber: 12,
    type: 'choice',
    prompt: '¿Qué Documentos debe haber en un barco al navegar?',
    options: [
      'Matrícula del barco, DNI, Carnet Habilitante',
      'Comprobante de pago de Impuestos',
      'Se puede salir sin documentación'
    ],
    correctIndex: 0,
    explanation: 'Al salir a navegar es obligatorio llevar a bordo: Certificado de Matrícula de la embarcación, DNI y Carnet Habilitante (Brevet de Timonel/Conductor) vigente. (Nota: el antiguo Certificado de Elementos de Seguridad físico fue suprimido por PNA, aunque los elementos siguen siendo obligatorios).',
    tip: 'Trío obligatorio a bordo: Matrícula + DNI + Carnet Habilitante.'
  },
  {
    id: 'em26',
    number: 26,
    section: 'Nomenclatura Marinera',
    moduleNumber: 1,
    type: 'choice',
    prompt: 'El borde inferior de la vela recibe el nombre de:',
    options: [
      'Pie o Pujamen',
      'Baluma',
      'Gratil'
    ],
    correctIndex: 0,
    explanation: 'Los tres lados (bordes) de una vela triangular son: Gratil (borde de proa, donde entra el viento), Baluma (borde de popa o fuga) y Pujamen o Pie (borde inferior, junto a la botavara en la vela mayor).',
    tip: 'Gratil = proa · Baluma = popa · Pujamen (o pie) = borde inferior.'
  },
  {
    id: 'em27',
    number: 27,
    section: 'Navegación Costera',
    moduleNumber: 6,
    type: 'choice',
    prompt: '¿Qué es una Línea de Posición?',
    options: [
      'Una línea que me indica dónde estoy',
      'Una línea que me da una posición',
      'Una línea que me indica por distintos métodos que estoy en algún punto de la misma'
    ],
    correctIndex: 2,
    explanation: 'Una Línea de Posición (LOP) es el lugar geométrico de todos los puntos posibles donde puede encontrarse la embarcación (obtenida por marcación, enfilación, distancia o isobata). Para fijar un punto exacto hacen falta al menos dos líneas de posición simultáneas que se corten.',
    tip: 'Una sola línea NO da un punto exacto, solo asegura que estás en algún punto sobre ella.'
  },
  {
    id: 'em28',
    number: 28,
    section: 'Meteorología y Mal Tiempo',
    moduleNumber: 11,
    type: 'choice',
    prompt: '¿Qué significa Capear un temporal?',
    options: [
      'Que enfrento el Temporal con la embarcación',
      'Que me dejo llevar por el temporal'
    ],
    correctIndex: 0,
    explanation: 'Capear un temporal consiste en enfrentar el viento y las olas recibiéndolos por la amura (con poca máquina o velas de capa) para mantener el control y evitar atravesarse al oleaje. Dejarse llevar por el temporal recibiendo el viento por la popa/aleta se denomina "correr el temporal".',
    tip: 'Capear = enfrentar el temporal (por la amura). Correr = dejarse llevar con el viento por popa.'
  },
  {
    id: 'em29',
    number: 29,
    section: 'Teoría de la Navegación a Vela',
    moduleNumber: 4,
    type: 'choice',
    prompt: '¿Es cierto que mi Viento Aparente será menor con Viento Real de popa que con vientos de Proa?',
    options: [
      'Sí',
      'No',
      'Será igual'
    ],
    correctIndex: 0,
    fixedOrder: true,
    explanation: 'Sí, es cierto. El Viento Aparente es la suma vectorial del Viento Real más el Viento Propio (generado por el avance del barco). Navegando con viento real de popa, el viento propio se opone y se RESTA al viento real (se siente menos viento); navegando contra vientos de proa (ceñida), ambos se SUMAN (se siente mucho más viento).',
    tip: 'Ceñida (proa) → Viento Aparente = Real + Propio (más fuerte). Popa → Aparente = Real − Propio (más suave).'
  }
];

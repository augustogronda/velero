// ══════════════════════════════════════════════════════════════════════════════
// IalaGame2D.js — Simulador 2D Pixel-Art del Río de la Plata (Balizamiento IALA B)
// Carta náutica viva (3400x2400) con boyas IALA Región B (laterales, cardinales,
// bifurcaciones de canal preferido a estribor y babor, peligro aislado, aguas
// seguras, especiales), detalles cartográficos SHN y física configurable.
// ══════════════════════════════════════════════════════════════════════════════

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normalizeDeg(d) {
  return ((d % 360) + 360) % 360;
}

function angleDiffDeg(a, b) {
  return ((b - a + 540) % 360) - 180;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ── Mapa Ampliado del Río de la Plata (3400 x 2400 px mundo) ──────────────────
// Norte = arriba (0°), Este = derecha (90°), Sur = abajo (180°), Oeste = izq (270°)
// Rango geográfico aproximado: 34°26'S a 34°37'S · 58°31'W a 58°14'W
const WORLD_W = 3400;
const WORLD_H = 2400;
const PIXEL_TILE = 16;

// Línea de costa argentina (Oeste) desde San Isidro (NW) hasta Dársena Norte (SW)
function getCoastX(y) {
  const t = y / WORLD_H;
  let x = 260 + Math.sin(t * Math.PI * 2.4) * 58 + t * 260;

  // Dársena / Acceso Clubes San Isidro (y = 280..440)
  if (y > 260 && y < 440) {
    x -= Math.sin(((y - 260) / 180) * Math.PI) * 115;
  }
  // Bahía / Puerto Olivos (y = 780..980)
  if (y > 760 && y < 980) {
    x -= Math.sin(((y - 760) / 220) * Math.PI) * 140;
  }
  // Dársena Norte / Puerto Bs. As. (y = 1820..2040)
  if (y > 1800 && y < 2040) {
    x -= Math.sin(((y - 1800) / 240) * Math.PI) * 150;
  }
  return x;
}

// Escolleras de los puertos
const BREAKWATERS = [
  // San Isidro
  { x1: 195, y1: 280, x2: 375, y2: 310, w: 17 },
  { x1: 205, y1: 425, x2: 390, y2: 400, w: 17 },
  // Puerto Olivos
  { x1: 235, y1: 780, x2: 455, y2: 815, w: 19 },
  { x1: 250, y1: 960, x2: 470, y2: 925, w: 19 },
  // Dársena Norte
  { x1: 350, y1: 1820, x2: 590, y2: 1855, w: 20 },
  { x1: 370, y1: 2020, x2: 610, y2: 1975, w: 20 }
];

// 3 Canales dragados conectados:
// 1) Canal Principal / Mitre (desde Recalada SE hasta Puerto Olivos)
const CHANNEL_MAIN = [
  { x: 340, y: 870 },    // Boca Puerto Olivos
  { x: 760, y: 920 },
  { x: 1240, y: 1030 },  // Bifurcación Norte (hacia San Isidro)
  { x: 1760, y: 1220 },
  { x: 2260, y: 1460 },  // Bifurcación Sur (hacia Dársena Norte)
  { x: 2740, y: 1720 },
  { x: 3080, y: 1920 }   // Recalada
];

// 2) Ramal Canal Costanero (desde Bifurcación Norte hacia San Isidro)
const CHANNEL_COSTANERO = [
  { x: 290, y: 355 },    // Boca San Isidro
  { x: 640, y: 460 },
  { x: 960, y: 690 },
  { x: 1240, y: 1030 }   // Empalme con Canal Principal
];

// 3) Ramal Acceso Dársena Norte (desde Bifurcación Sur hacia Dársena Norte)
const CHANNEL_DARSENA = [
  { x: 480, y: 1915 },   // Boca Dársena Norte
  { x: 1020, y: 1880 },
  { x: 1620, y: 1730 },
  { x: 2260, y: 1460 }   // Empalme con Canal Principal
];

const ALL_CHANNELS = [
  { pts: CHANNEL_MAIN, halfW: 86, depth: 5.2 },
  { pts: CHANNEL_COSTANERO, halfW: 66, depth: 3.6 },
  { pts: CHANNEL_DARSENA, halfW: 74, depth: 4.4 }
];

// Bancos de arena / bajos del Río de la Plata
const SHOALS = [
  { name: 'Banco Playa Honda', cx: 2150, cy: 490, rx: 460, ry: 220, minDepth: 0.45, bottom: 'A' },
  { name: 'Banco del Medio', cx: 1640, cy: 1490, rx: 165, ry: 120, minDepth: 0.35, bottom: 'A.F' },
  { name: 'Banco San Isidro', cx: 1120, cy: 360, rx: 230, ry: 130, minDepth: 0.50, bottom: 'F' },
  { name: 'Bajo Núñez', cx: 790, cy: 1320, rx: 210, ry: 150, minDepth: 0.55, bottom: 'F' },
  { name: 'Banco Ortiz Sur', cx: 2560, cy: 2090, rx: 320, ry: 150, minDepth: 0.48, bottom: 'A' },
  { name: 'Restinga Costera', cx: 920, cy: 2200, rx: 240, ry: 110, minDepth: 0.55, bottom: 'P' }
];

// Cascos a pique / peligros aislados
const WRECKS = [
  { name: 'Casco a Pique "Norma"', x: 2660, y: 1060, r: 30 },
  { name: 'Restos Náufragos', x: 1310, cy: 2050, y: 2050, r: 28 }
];

// Zonas especiales (regatas / cables / toma de agua)
const SPECIAL_ZONES = [
  { name: 'CANCHA DE REGATAS', cx: 2950, cy: 690, rx: 190, ry: 120 },
  { name: 'CABLES SUBMARINOS', cx: 690, cy: 1630, rx: 130, ry: 75 }
];

// Fondeaderos recomendados en carta
const ANCHORAGES = [
  { name: 'Fondeadero Olivos', x: 760, y: 740 },
  { name: 'Fondeadero Norte', x: 1560, y: 810 }
];

// Etiquetas de calidad de fondo en carta (F=Fango, A=Arena, A.F=Arena y Fango, P=Piedra)
const BOTTOM_LABELS = [
  { x: 640, y: 660, code: 'F' },
  { x: 1020, y: 1160, code: 'F' },
  { x: 1350, y: 660, code: 'A.F' },
  { x: 2080, y: 840, code: 'A.F' },
  { x: 2420, y: 1260, code: 'A' },
  { x: 2860, y: 1420, code: 'A' },
  { x: 1950, y: 1940, code: 'A.F' },
  { x: 1180, y: 1640, code: 'F' },
  { x: 860, y: 2140, code: 'P' },
  { x: 2160, y: 490, code: 'A' }
];

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function getPolylineDist(x, y, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (d < minD) minD = d;
  }
  return minD;
}

// Profundidad base de carta (al cero de marea) en metros
function getBaseDepth(x, y) {
  for (const bw of BREAKWATERS) {
    if (distToSegment(x, y, bw.x1, bw.y1, bw.x2, bw.y2) < bw.w) {
      return -2.0;
    }
  }
  const coastX = getCoastX(y);
  if (x < coastX) return -2.0;

  for (const w of WRECKS) {
    if (Math.hypot(x - w.x, y - w.y) < w.r) return 0.2;
  }

  // Profundidad base del estuario (aumenta hacia el Este)
  const distCoast = x - coastX;
  let depth = 1.2 + Math.min(distCoast / 240, 1) * 1.95;

  // Bancos de arena
  for (const s of SHOALS) {
    const nx = (x - s.cx) / s.rx;
    const ny = (y - s.cy) / s.ry;
    const d = Math.hypot(nx, ny);
    if (d < 1.25) {
      const k = clamp((1.25 - d) / 1.25, 0, 1);
      const shoalD = s.minDepth + (1 - k) * 1.45;
      depth = Math.min(depth, shoalD);
    }
  }

  // Canales dragados
  for (const ch of ALL_CHANNELS) {
    const chDist = getPolylineDist(x, y, ch.pts);
    if (chDist < ch.halfW + 38) {
      const k = clamp(1 - Math.max(0, chDist - ch.halfW) / 38, 0, 1);
      const chDepth = ch.depth * k + depth * (1 - k);
      depth = Math.max(depth, chDepth);
    }
  }

  // Dársenas interiores de los 3 puertos
  if (x >= coastX && x < 420 && y > 290 && y < 415) depth = Math.max(depth, 3.2);
  if (x >= coastX && x < 470 && y > 795 && y < 945) depth = Math.max(depth, 3.8);
  if (x >= coastX && x < 600 && y > 1835 && y < 2005) depth = Math.max(depth, 4.2);

  return depth;
}

// ── Ritmos de Luz IALA Reales (0..1) ──────────────────────────────────────────
function evalLightRhythm(rhythm, t) {
  switch (rhythm) {
    case 'Fl_4s':
      return (t % 4.0) < 0.7 ? 1 : 0;
    case 'Iso_4s':
      return (t % 4.0) < 2.0 ? 1 : 0;
    case 'Fl2_5s': {
      const p = t % 5.0;
      return (p < 0.45) || (p >= 0.9 && p < 1.35) ? 1 : 0;
    }
    case 'Q_N':
      return (t % 0.8) < 0.35 ? 1 : 0;
    case 'Q3_10s': {
      const p = t % 6.0;
      for (let i = 0; i < 3; i++) {
        if (p >= i * 0.65 && p < i * 0.65 + 0.3) return 1;
      }
      return 0;
    }
    case 'Q6_LFl_15s': {
      const p = t % 8.5;
      for (let i = 0; i < 6; i++) {
        if (p >= i * 0.55 && p < i * 0.55 + 0.25) return 1;
      }
      if (p >= 3.5 && p < 5.0) return 1;
      return 0;
    }
    case 'Q9_15s': {
      const p = t % 8.0;
      for (let i = 0; i < 9; i++) {
        if (p >= i * 0.52 && p < i * 0.52 + 0.24) return 1;
      }
      return 0;
    }
    case 'Fl2p1_8s': {
      const p = t % 6.5;
      return (p < 0.4) || (p >= 0.8 && p < 1.2) || (p >= 2.0 && p < 2.4) ? 1 : 0;
    }
    default:
      return (t % 3.0) < 0.6 ? 1 : 0;
  }
}

// Helper para muestrear puntos a lo largo de una polilínea de canal
function samplePolyline(pts, t) {
  const segs = pts.length - 1;
  const f = clamp(t, 0, 1) * segs;
  const idx = Math.min(Math.floor(f), segs - 1);
  const local = f - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  const x = a.x + (b.x - a.x) * local;
  const y = a.y + (b.y - a.y) * local;
  // Dirección ENTRANDO a puerto es de b -> a (índice mayor -> menor)
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const len = Math.hypot(dx, dy) || 1;
  // Vector normal a ESTRIBOR entrando (derecha de (dx, dy) en pantalla Y-abajo): (dy, -dx)
  return { x, y, stbdX: dy / len, stbdY: -dx / len };
}

// ── Generación Completa de Boyas IALA Región B ────────────────────────────────
function buildBuoys() {
  const buoys = [];

  // 1. Boya de Recalada / Aguas Seguras (inicio del Canal Principal)
  buoys.push({
    id: 'recalada',
    type: 'safe_water',
    label: 'RECALADA (Aguas Seguras)',
    shortLabel: 'RW',
    x: 3165,
    y: 1965,
    lightColor: '#ffffff',
    rhythm: 'Iso_4s',
    rhythmText: 'Iso W 4s (Blanca isofásica)',
    topmark: '1 esfera roja',
    rule: 'Marca de Aguas Seguras / Recalada: indica aguas navegables alrededor y el punto de recalada al Canal de Acceso.',
    tip: 'Franjas verticales rojas y blancas. Entrando hacia puerto, dejá las ROJAS a estribor y las VERDES a babor.'
  });

  // 2. Pares de Boyas Laterales del Canal Principal (8 pares: 1-2 hasta 15-16!)
  const mainPairs = [
    { t: 0.92, numPort: 1, numStbd: 2 },
    { t: 0.80, numPort: 3, numStbd: 4 },
    { t: 0.67, numPort: 5, numStbd: 6 },
    { t: 0.54, numPort: 7, numStbd: 8 },
    { t: 0.42, numPort: 9, numStbd: 10 },
    { t: 0.29, numPort: 11, numStbd: 12 },
    { t: 0.17, numPort: 13, numStbd: 14 },
    { t: 0.06, numPort: 15, numStbd: 16 }
  ];

  const mainOff = 92;
  mainPairs.forEach(p => {
    const s = samplePolyline(CHANNEL_MAIN, p.t);
    buoys.push({
      id: `m_stbd_${p.numStbd}`,
      type: 'lateral_starboard',
      label: `Veril Estribor Nº ${p.numStbd} (Canal Principal)`,
      shortLabel: `R${p.numStbd}`,
      x: Math.round(s.x + s.stbdX * mainOff),
      y: Math.round(s.y + s.stbdY * mainOff),
      lightColor: '#ff3b3b',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl R 4s (Destellos rojos)',
      topmark: 'Cono rojo (vértice arriba) · Par',
      rule: 'IALA Región B: Boya lateral de ESTRIBOR entrando de río abierto a puerto (se deja por tu derecha al entrar).',
      tip: 'Regla de oro IALA B: "Rojo a estRibor entrando a pueRto" (números pares, marca cónica).'
    });

    buoys.push({
      id: `m_port_${p.numPort}`,
      type: 'lateral_port',
      label: `Veril Babor Nº ${p.numPort} (Canal Principal)`,
      shortLabel: `V${p.numPort}`,
      x: Math.round(s.x - s.stbdX * mainOff),
      y: Math.round(s.y - s.stbdY * mainOff),
      lightColor: '#22c55e',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl G 4s (Destellos verdes)',
      topmark: 'Cilindro verde · Impar',
      rule: 'IALA Región B: Boya lateral de BABOR entrando de río abierto a puerto (se deja por tu izquierda al entrar).',
      tip: 'En IALA B las boyas verdes son cilíndricas y llevan numeración impar.'
    });
  });

  // 3. Pares de Boyas Laterales del Canal Costanero (hacia San Isidro)
  const costPairs = [
    { t: 0.72, numPort: 'C1', numStbd: 'C2' },
    { t: 0.44, numPort: 'C3', numStbd: 'C4' },
    { t: 0.16, numPort: 'C5', numStbd: 'C6' }
  ];
  costPairs.forEach(p => {
    const s = samplePolyline(CHANNEL_COSTANERO, p.t);
    buoys.push({
      id: `c_stbd_${p.numStbd}`,
      type: 'lateral_starboard',
      label: `Canal Costanero Estribor ${p.numStbd}`,
      shortLabel: p.numStbd,
      x: Math.round(s.x + s.stbdX * 72),
      y: Math.round(s.y + s.stbdY * 72),
      lightColor: '#ff3b3b',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl R 4s (Destellos rojos)',
      topmark: 'Cono rojo',
      rule: 'Veril de Estribor del Canal Costanero entrando hacia San Isidro.',
      tip: 'Al salir de San Isidro hacia el río abierto, las rojas pasan a quedar por tu BABOR.'
    });
    buoys.push({
      id: `c_port_${p.numPort}`,
      type: 'lateral_port',
      label: `Canal Costanero Babor ${p.numPort}`,
      shortLabel: p.numPort,
      x: Math.round(s.x - s.stbdX * 72),
      y: Math.round(s.y - s.stbdY * 72),
      lightColor: '#22c55e',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl G 4s (Destellos verdes)',
      topmark: 'Cilindro verde',
      rule: 'Veril de Babor del Canal Costanero entrando hacia San Isidro.',
      tip: 'Mantenete entre las rojas y verdes: el Banco San Isidro está justo al Norte.'
    });
  });

  // 4. Pares de Boyas Laterales del Ramal Dársena Norte
  const darPairs = [
    { t: 0.74, numPort: 'D1', numStbd: 'D2' },
    { t: 0.45, numPort: 'D3', numStbd: 'D4' },
    { t: 0.16, numPort: 'D5', numStbd: 'D6' }
  ];
  darPairs.forEach(p => {
    const s = samplePolyline(CHANNEL_DARSENA, p.t);
    buoys.push({
      id: `d_stbd_${p.numStbd}`,
      type: 'lateral_starboard',
      label: `Acceso Dársena Estribor ${p.numStbd}`,
      shortLabel: p.numStbd,
      x: Math.round(s.x + s.stbdX * 80),
      y: Math.round(s.y + s.stbdY * 80),
      lightColor: '#ff3b3b',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl R 4s (Destellos rojos)',
      topmark: 'Cono rojo',
      rule: 'Veril de Estribor entrando hacia Dársena Norte.',
      tip: 'Dejala a estribor al ingresar hacia Buenos Aires.'
    });
    buoys.push({
      id: `d_port_${p.numPort}`,
      type: 'lateral_port',
      label: `Acceso Dársena Babor ${p.numPort}`,
      shortLabel: p.numPort,
      x: Math.round(s.x - s.stbdX * 80),
      y: Math.round(s.y - s.stbdY * 80),
      lightColor: '#22c55e',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl G 4s (Destellos verdes)',
      topmark: 'Cilindro verde',
      rule: 'Veril de Babor entrando hacia Dársena Norte.',
      tip: 'Dejala a babor al ingresar hacia Dársena Norte.'
    });
  });

  // 5. DOS BIFURCACIONES DE CANAL PREFERIDO (Estribor y Babor!)
  // Bifurcación Sur (en la división entre Canal Principal a Estribor y Ramal Dársena a Babor)
  buoys.push({
    id: 'bif_stbd',
    type: 'preferred_starboard',
    label: 'Bifurcación · Canal Preferido a ESTRIBOR',
    shortLabel: 'CP-E',
    x: 2150,
    y: 1525,
    lightColor: '#22c55e',
    rhythm: 'Fl2p1_8s',
    rhythmText: 'Fl(2+1) G 8s (2+1 destellos verdes)',
    topmark: 'Cilindro verde (cuerpo verde con franja roja)',
    rule: 'Canal Preferido a ESTRIBOR (IALA B): cuerpo VERDE con franja horizontal ROJA. Para seguir por el canal principal (a estribor), dejá esta boya por tu BABOR (como una verde).',
    tip: 'Regla fácil: el color principal (VERDE) te indica por qué banda dejarla para ir al canal preferido. Luz verde Fl(2+1).'
  });

  // Bifurcación Norte (en la división entre Canal Principal a Babor hacia Olivos y Canal Costanero a Estribor hacia San Isidro)
  buoys.push({
    id: 'bif_port',
    type: 'preferred_port',
    label: 'Bifurcación · Canal Preferido a BABOR',
    shortLabel: 'CP-B',
    x: 1185,
    y: 940,
    lightColor: '#ff3b3b',
    rhythm: 'Fl2p1_8s',
    rhythmText: 'Fl(2+1) R 8s (2+1 destellos rojos)',
    topmark: 'Cono rojo (cuerpo rojo con franja verde)',
    rule: 'Canal Preferido a BABOR (IALA B): cuerpo ROJO con franja horizontal VERDE. Para seguir por el canal principal (hacia Puerto Olivos, a babor), dejá esta boya por tu ESTRIBOR (como una roja).',
    tip: 'Cuerpo ROJO con franja VERDE = dejala a Estribor para tomar el canal principal (a babor). Si querés el ramal secundario (Costanero a San Isidro), dejala a Babor.'
  });

  // 6. Juego completo de 4 Boyas Cardinales rodeando el Banco del Medio (cx: 1640, cy: 1490)
  buoys.push({
    id: 'card_n',
    type: 'cardinal_n',
    label: 'Cardinal NORTE (Banco del Medio)',
    shortLabel: 'CN',
    x: 1640,
    y: 1320,
    lightColor: '#ffffff',
    rhythm: 'Q_N',
    rhythmText: 'Q W (Destellos blancos continuos)',
    topmark: '2 conos negros ▲▲ (ambos arriba)',
    rule: 'Marca Cardinal NORTE: aguas navegables al NORTE (arriba) de la boya.',
    tip: 'Negra arriba / Amarilla abajo. Conos hacia arriba. Luz continua rápida (las 12 del reloj).'
  });
  buoys.push({
    id: 'card_e',
    type: 'cardinal_e',
    label: 'Cardinal ESTE (Banco del Medio)',
    shortLabel: 'CE',
    x: 1855,
    y: 1490,
    lightColor: '#ffffff',
    rhythm: 'Q3_10s',
    rhythmText: 'Q(3) W 10s (3 destellos blancos)',
    topmark: '2 conos negros ◆ (base con base)',
    rule: 'Marca Cardinal ESTE: aguas navegables al ESTE (derecha) de la boya.',
    tip: 'Negra-Amarilla-Negra. Conos formando un rombo (Este). 3 destellos = las 3 del reloj.'
  });
  buoys.push({
    id: 'card_s',
    type: 'cardinal_s',
    label: 'Cardinal SUR (Banco del Medio)',
    shortLabel: 'CS',
    x: 1640,
    y: 1660,
    lightColor: '#ffffff',
    rhythm: 'Q6_LFl_15s',
    rhythmText: 'Q(6)+LFl W 15s (6 cortos + 1 largo)',
    topmark: '2 conos negros ▼▼ (ambos abajo)',
    rule: 'Marca Cardinal SUR: aguas navegables al SUR (abajo) de la boya.',
    tip: 'Amarilla arriba / Negra abajo. Conos hacia abajo. 6 destellos + 1 largo = las 6 del reloj.'
  });
  buoys.push({
    id: 'card_w',
    type: 'cardinal_w',
    label: 'Cardinal OESTE (Banco del Medio)',
    shortLabel: 'CW',
    x: 1425,
    y: 1490,
    lightColor: '#ffffff',
    rhythm: 'Q9_15s',
    rhythmText: 'Q(9) W 15s (9 destellos blancos)',
    topmark: '2 conos negros ⧗ (punta con punta)',
    rule: 'Marca Cardinal OESTE: aguas navegables al OESTE (izquierda) de la boya.',
    tip: 'Amarilla-Negra-Amarilla. Conos como copa de vino (W = West). 9 destellos = las 9 del reloj.'
  });

  // Cardinales adicionales protegiendo Banco Playa Honda y Banco Ortiz Sur
  buoys.push({
    id: 'card_s_honda',
    type: 'cardinal_s',
    label: 'Cardinal SUR (Banco Playa Honda)',
    shortLabel: 'CS',
    x: 2150,
    y: 770,
    lightColor: '#ffffff',
    rhythm: 'Q6_LFl_15s',
    rhythmText: 'Q(6)+LFl W 15s (6 cortos + 1 largo)',
    topmark: '2 conos negros ▼▼',
    rule: 'Protege el veril sur del Banco Playa Honda. Pasá siempre al SUR de esta marca.',
    tip: 'Si navegás al 270° (Oeste) y la ves por proa, caé a BABOR hacia el Sur.'
  });
  buoys.push({
    id: 'card_w_honda',
    type: 'cardinal_w',
    label: 'Cardinal OESTE (Banco Playa Honda)',
    shortLabel: 'CW',
    x: 1610,
    y: 500,
    lightColor: '#ffffff',
    rhythm: 'Q9_15s',
    rhythmText: 'Q(9) W 15s (9 destellos blancos)',
    topmark: '2 conos negros ⧗',
    rule: 'Protege el veril oeste del Banco Playa Honda. Aguas seguras al OESTE.',
    tip: '9 destellos blancos rápidos.'
  });
  buoys.push({
    id: 'card_n_ortiz',
    type: 'cardinal_n',
    label: 'Cardinal NORTE (Banco Ortiz Sur)',
    shortLabel: 'CN',
    x: 2560,
    y: 1895,
    lightColor: '#ffffff',
    rhythm: 'Q_N',
    rhythmText: 'Q W (Destellos blancos continuos)',
    topmark: '2 conos negros ▲▲',
    rule: 'Protege el borde norte del Banco Ortiz Sur. Aguas navegables al NORTE.',
    tip: 'Mantenete siempre al Norte de esta boya al aproximarte a Recalada.'
  });

  // 7. Dos Peligros Aislados (Cascos a Pique)
  buoys.push({
    id: 'peligro_1',
    type: 'isolated_danger',
    label: 'Peligro Aislado (Casco "Norma")',
    shortLabel: 'PA',
    x: 2660,
    y: 1060,
    lightColor: '#ffffff',
    rhythm: 'Fl2_5s',
    rhythmText: 'Fl(2) W 5s (2 destellos blancos)',
    topmark: '2 esferas negras ●●',
    rule: 'Peligro Aislado sobre el casco a pique "Norma". Hay aguas navegables alrededor: rodeala con amplio resguardo.',
    tip: 'Negra-Roja-Negra con 2 esferas negras. Luz blanca en grupos de 2 destellos.'
  });
  buoys.push({
    id: 'peligro_2',
    type: 'isolated_danger',
    label: 'Peligro Aislado (Restos Náufragos)',
    shortLabel: 'PA',
    x: 1310,
    y: 2050,
    lightColor: '#ffffff',
    rhythm: 'Fl2_5s',
    rhythmText: 'Fl(2) W 5s (2 destellos blancos)',
    topmark: '2 esferas negras ●●',
    rule: 'Peligro Aislado sobre restos náufragos sumergidos al sur del ramal Dársena Norte.',
    tip: 'Dale siempre resguardo por cualquier banda.'
  });

  // 8. Señales Especiales (Cancha de Regatas + Cables Submarinos)
  buoys.push({
    id: 'esp_1',
    type: 'special',
    label: 'Señal Especial (Cancha de Regatas)',
    shortLabel: 'ES',
    x: 2800,
    y: 630,
    lightColor: '#facc15',
    rhythm: 'Fl_4s',
    rhythmText: 'Fl Y 4s (Destellos amarillos)',
    topmark: 'Aspa / Cruz amarilla (X)',
    rule: 'Señal Especial: delimita la cancha de regatas del Río de la Plata.',
    tip: 'Siempre amarilla con marca en X amarilla y luz amarilla.'
  });
  buoys.push({
    id: 'esp_2',
    type: 'special',
    label: 'Señal Especial (Cancha de Regatas)',
    shortLabel: 'ES',
    x: 3100,
    y: 750,
    lightColor: '#facc15',
    rhythm: 'Fl_4s',
    rhythmText: 'Fl Y 4s (Destellos amarillos)',
    topmark: 'Aspa / Cruz amarilla (X)',
    rule: 'Señal Especial amarilla que delimita el sector este de regatas.',
    tip: 'Consultá siempre la carta náutica para conocer el tipo de área especial.'
  });
  buoys.push({
    id: 'esp_3',
    type: 'special',
    label: 'Señal Especial (Cables Submarinos)',
    shortLabel: 'ES',
    x: 690,
    y: 1630,
    lightColor: '#facc15',
    rhythm: 'Fl_4s',
    rhythmText: 'Fl Y 4s (Destellos amarillos)',
    topmark: 'Aspa / Cruz amarilla (X)',
    rule: 'Zona de cables submarinos / fondeo prohibido frente a Costanera.',
    tip: 'Prohibido fondear en inmediaciones de cables o tuberías submarinas.'
  });

  return buoys;
}

// ── Misiones Educativas (5 modos: Libre + 4 misiones) ─────────────────────────
const MISSIONS = [
  {
    id: 'free',
    title: '🌊 Navegación Libre · Río de la Plata',
    short: 'Libre',
    desc: 'Explorá los 3 puertos (San Isidro, Olivos, Dársena Norte), canales, bifurcaciones y bancos. Tocá cualquier boya para abrir su ficha IALA B.',
    start: { x: 2960, y: 1850, hdg: 300 },
    env: null,
    waypoints: []
  },
  {
    id: 'm1_channel',
    title: '🔴🟢 Misión 1 · Canal Principal (IALA B)',
    short: 'M1: Canal',
    desc: 'Desde Recalada, ingresá hasta Puerto Olivos dejando las boyas ROJAS (pares) a estribor y las VERDES (impares) a babor, respetando las bifurcaciones.',
    start: { x: 3060, y: 1910, hdg: 302 },
    env: { isNight: false, fog: false, showLabels: true, showShoals: true, windSpeed: 10, windDir: 115, current: 0, tide: 0.2 },
    waypoints: [
      { x: 2740, y: 1720, r: 90, label: 'Pares 1-2 / 3-4' },
      { x: 2260, y: 1460, r: 90, label: 'Bifurcación Sur (CP-E a babor)' },
      { x: 1240, y: 1030, r: 90, label: 'Bifurcación Norte (CP-B a estribor)' },
      { x: 360, y: 870, r: 75, label: '⚓ Puerto Olivos' }
    ]
  },
  {
    id: 'm2_bifurc',
    title: '🔀 Misión 2 · Bifurcaciones y Canales Secundarios',
    short: 'M2: Bifurc.',
    desc: 'Salí de Dársena Norte por su ramal, incorporáte al Canal Principal en la Bifurcación Sur y tomá el Canal Costanero en la Bifurcación Norte hasta San Isidro.',
    start: { x: 640, y: 1905, hdg: 85 },
    env: { isNight: false, fog: false, showLabels: true, showShoals: true, windSpeed: 11, windDir: 75, current: 0.2, tide: 0.2 },
    waypoints: [
      { x: 1620, y: 1730, r: 88, label: 'Ramal Dársena' },
      { x: 2260, y: 1460, r: 92, label: 'Bifurcación Sur (CP-E)' },
      { x: 1240, y: 1030, r: 92, label: 'Bifurcación Norte (CP-B)' },
      { x: 640, y: 460, r: 80, label: 'Canal Costanero' },
      { x: 310, y: 355, r: 70, label: '⚓ Puerto San Isidro' }
    ]
  },
  {
    id: 'm3_cardinals',
    title: '🧭 Misión 3 · Cardinales y Peligros Aislados',
    short: 'M3: Cardinales',
    desc: 'Con los bancos ocultos en la carta, rodeá el Banco del Medio guiándote por sus 4 Cardinales y pasá con resguardo por el Casco a Pique "Norma".',
    start: { x: 1980, y: 1700, hdg: 270 },
    env: { isNight: false, fog: false, showLabels: true, showShoals: false, windSpeed: 12, windDir: 50, current: 0.4, tide: 0.0 },
    waypoints: [
      { x: 1640, y: 1755, r: 85, label: 'Al Sur de Cardinal Sur' },
      { x: 1320, y: 1490, r: 85, label: 'Al Oeste de Cardinal Oeste' },
      { x: 1640, y: 1230, r: 85, label: 'Al Norte de Cardinal Norte' },
      { x: 2480, y: 1120, r: 90, label: 'Resguardo Peligro Aislado' }
    ]
  },
  {
    id: 'm4_night',
    title: '🌙 Misión 4 · Navegación Nocturna (Ritmos)',
    short: 'M4: Noche',
    desc: 'De noche y sin etiquetas: reconocé los destellos reales (Fl R/G, Fl(2+1), Q(6)+LFl) y navegá el Canal Principal hasta Puerto Olivos.',
    start: { x: 2560, y: 1620, hdg: 300 },
    env: { isNight: true, fog: false, showLabels: false, showShoals: false, windSpeed: 9, windDir: 140, current: 0, tide: 0.1 },
    waypoints: [
      { x: 1760, y: 1220, r: 95, label: 'Mitad del Canal' },
      { x: 760, y: 920, r: 90, label: 'Acceso Puerto Olivos' },
      { x: 360, y: 870, r: 75, label: '⚓ Puerto Olivos' }
    ]
  }
];

const WIND_PRESETS = {
  calma:     { label: 'Calma',     windDir: 90,  windSpeed: 4,  gusts: 5,  tide: 0.2,  current: 0.0 },
  virazon:   { label: 'Virazón E', windDir: 85,  windSpeed: 13, gusts: 20, tide: 0.3,  current: 0.4 },
  sudestada: { label: 'Sudestada', windDir: 135, windSpeed: 24, gusts: 55, tide: 0.85, current: 1.4 },
  pampero:   { label: 'Pampero',   windDir: 225, windSpeed: 26, gusts: 65, tide: -0.35, current: -1.2 },
  nortazo:   { label: 'Nortazo',   windDir: 10,  windSpeed: 18, gusts: 35, tide: -0.5, current: -1.0 }
};

export class IalaGame2D {
  constructor() {
    this.active = false;
    this.rafId = null;
    this.lastTs = 0;
    this.elapsed = 0;

    this.buoys = buildBuoys();
    this.currentMissionId = 'free';
    this.waypointIndex = 0;
    this.missionDone = false;
    this.groundings = 0;
    this.selectedBuoy = null;

    // Estado configurable de velocidad, viento, marea y detalles de carta
    this.config = {
      propulsion: 'sail',  // 'sail' | 'motor'
      simSpeed: 0.55,      // Escala de velocidad general (0.25x .. 1.5x) — más tranquilo por defecto
      autoTrim: true,
      sailTrim: 0.5,
      windDir: 120,
      windSpeed: 13,
      gusts: 15,
      leewayFactor: 0.9,
      current: 0.3,        // + Creciente NW (flechas con flecos), - Bajante SE (flechas lisas)
      tide: 0.2,           // -0.6 .. +1.2 m
      isNight: false,
      fog: false,
      showVectors: true,
      showLabels: true,
      showShoals: true,
      showChartDetails: true // Sondajes, isobatas, calidad de fondo, rosa de los vientos y flechas de marea
    };

    this.liveWindDir = this.config.windDir;
    this.liveWindSpeed = this.config.windSpeed;

    this.boat = {
      x: 2960,
      y: 1850,
      hdg: 300,
      speed: 0,
      sog: 0,
      cog: 300,
      throttle: 0.5,
      rudder: 0,
      heel: 0,
      luffing: false,
      pointOfSail: 'Través',
      depth: 4.5,
      draft: 1.4,
      grounded: false,
      groundedTimer: 0,
      lastSafeX: 2960,
      lastSafeY: 1850,
      wake: []
    };

    this.camera = {
      x: this.boat.x,
      y: this.boat.y,
      zoom: 0.92
    };

    // Partículas de viento distribuidas por el mapa ampliado
    this.windParticles = [];
    for (let i = 0; i < 110; i++) {
      this.windParticles.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        len: 16 + Math.random() * 24,
        alpha: 0.18 + Math.random() * 0.38
      });
    }

    // Sondajes precalculados para la carta náutica (grilla ordenada cada 170 px)
    this.soundings = [];
    for (let y = 120; y < WORLD_H - 80; y += 170) {
      for (let x = 120; x < WORLD_W - 80; x += 170) {
        const jx = x + (((x * 13 + y * 7) % 41) - 20);
        const jy = y + (((x * 5 + y * 19) % 41) - 20);
        const d = getBaseDepth(jx, jy);
        if (d > 0.25) {
          this.soundings.push({ x: jx, y: jy, baseDepth: d });
        }
      }
    }

    this.keys = {};
    this.touch = { left: false, right: false, up: false, down: false };

    this.mapCanvasShoals = null;
    this.mapCanvasClean = null;
    this.buildPixelMaps();

    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.createDOM();
    this.bindEvents();
    this.loadMission('free');
  }

  // ── Pre-renderizado Pixel-Art del Río de la Plata + Isobata ─────────────────
  buildPixelMaps() {
    const cols = Math.ceil(WORLD_W / PIXEL_TILE);
    const rows = Math.ceil(WORLD_H / PIXEL_TILE);

    const renderMap = (showShoals) => {
      const c = document.createElement('canvas');
      c.width = cols;
      c.height = rows;
      const g = c.getContext('2d');

      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const wx = col * PIXEL_TILE + PIXEL_TILE * 0.5;
          const wy = r * PIXEL_TILE + PIXEL_TILE * 0.5;
          const d = getBaseDepth(wx, wy);

          const hash = Math.sin(col * 12.9898 + r * 78.233) * 43758.5453;
          const n = hash - Math.floor(hash);

          let color;
          if (d < -1.0) {
            const coastX = getCoastX(wy);
            if (wx >= coastX - 2) {
              color = n > 0.5 ? '#64748b' : '#475569';
            } else if (coastX - wx < 24) {
              color = n > 0.5 ? '#d4b483' : '#c2a06c';
            } else if (coastX - wx < 85) {
              color = n > 0.65 ? '#2d6a4f' : (n > 0.3 ? '#3a7d5c' : '#245840');
            } else {
              color = ((col + r) % 3 === 0) ? '#334155' : (n > 0.5 ? '#3b4a62' : '#2c3a4f');
            }
          } else {
            const effD = showShoals ? d : Math.max(d, 2.2);
            if (effD < 0.85) {
              color = n > 0.5 ? '#b59a63' : '#a88c55';
            } else if (effD < 1.35) {
              color = n > 0.5 ? '#5c8c82' : '#517e76';
            } else if (effD < 2.15) {
              color = n > 0.55 ? '#226587' : '#1e5b7a';
            } else if (effD < 3.4) {
              color = n > 0.6 ? '#144c72' : '#124568';
            } else {
              color = n > 0.6 ? '#0c3659' : '#0a2f4f';
            }
          }

          g.fillStyle = color;
          g.fillRect(col, r, 1, 1);
        }
      }
      return c;
    };

    this.mapCanvasShoals = renderMap(true);
    this.mapCanvasClean = renderMap(false);
  }

  // ── Creación del DOM (HUD de Puente de Mando + Leyenda + Consola SVG) ───────
  createDOM() {
    this.root = document.createElement('div');
    this.root.id = 'iala-game-2d-root';
    this.root.className = 'iala2d-root';
    this.root.style.display = 'none';

    const headerActionsHost = document.getElementById('nav2d-header-actions');
    const actionsHtml = `
      <button class="iala2d-icon-btn active" id="iala2d-btn-prop" title="Cambiar entre Vela y Motor (M)">⛵ Vela</button>
      <button class="iala2d-icon-btn" id="iala2d-btn-night" title="Alternar Día / Noche (N)">☀️ Día</button>
      <button class="iala2d-icon-btn" id="iala2d-btn-legend" title="Leyenda rápida IALA B y símbolos de carta SHN">📘 Leyenda</button>
      <button class="iala2d-icon-btn" id="iala2d-btn-cfg" title="Configurar Velocidad, Viento, Corriente y Carta">⚙️ Viento</button>
      <button class="iala2d-icon-btn" id="iala2d-btn-reset" title="Reiniciar posición">🔄</button>
    `;

    if (headerActionsHost) {
      headerActionsHost.innerHTML = actionsHtml;
    }

    this.root.innerHTML = `
      <canvas id="iala2d-canvas" class="iala2d-canvas"></canvas>

      <!-- Dock Izquierdo: Barra compacta colapsable en mobile + Selector de Misiones -->
      <div class="iala2d-mission-dock" id="iala2d-mission-dock">
        <button class="iala2d-mission-compact" id="iala2d-mission-toggle" aria-expanded="false" title="Mostrar u ocultar misiones">
          <span class="iala2d-mc-text" id="iala2d-mc-text">🌊 Libre · Elegir misión</span>
          <span class="iala2d-mc-arrow" id="iala2d-mc-arrow">▾</span>
        </button>

        <div class="iala2d-mission-body" id="iala2d-mission-body">
          <div class="iala2d-mission-pills" id="iala2d-mission-pills">
            ${MISSIONS.map(m => `
              <button class="iala2d-pill ${m.id === 'free' ? 'active' : ''}" data-mission="${m.id}" title="${m.title}">${m.short}</button>
            `).join('')}
          </div>

          <div class="iala2d-mission-banner" id="iala2d-mission-banner">
            <div class="iala2d-mb-top">
              <div class="iala2d-mb-title" id="iala2d-mb-title">🌊 Navegación Libre</div>
            </div>
            <div class="iala2d-mb-desc" id="iala2d-mb-desc"></div>
            <div class="iala2d-wp-tracker" id="iala2d-wp-tracker" style="display:none;">
              <span id="iala2d-wp-name">🎯 Próximo punto</span>
              <span id="iala2d-wp-dist">0.00 MN · 000°</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Consola de Puente Inferior (Brújula SVG + Instrumentos + Escala Velocidad) -->
      <div class="iala2d-bridge-console" id="iala2d-instruments">
        <div class="iala2d-compass-wrap" title="Compás: Proa (blanco), Viento TWD (celeste) y COG (ámbar)">
          <svg viewBox="0 0 80 80" width="100%" height="100%">
            <circle cx="40" cy="40" r="36" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6" stroke-opacity="0.55" />
            <circle cx="40" cy="40" r="28" fill="none" stroke="#334155" stroke-width="1" stroke-dasharray="2 3" />
            <text x="40" y="13" text-anchor="middle" fill="#38bdf8" font-size="9" font-weight="700" font-family="monospace">N</text>
            <text x="69" y="43" text-anchor="middle" fill="#94a3b8" font-size="8" font-weight="700" font-family="monospace">E</text>
            <text x="40" y="73" text-anchor="middle" fill="#94a3b8" font-size="8" font-weight="700" font-family="monospace">S</text>
            <text x="11" y="43" text-anchor="middle" fill="#94a3b8" font-size="8" font-weight="700" font-family="monospace">W</text>
            <!-- Vector Viento (desde TWD hacia el centro) -->
            <g id="iala2d-svg-wind" transform="rotate(120 40 40)">
              <line x1="40" y1="8" x2="40" y2="23" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" />
              <polygon points="40,26 36,19 44,19" fill="#38bdf8" />
            </g>
            <!-- Vector COG -->
            <g id="iala2d-svg-cog" transform="rotate(300 40 40)">
              <line x1="40" y1="40" x2="40" y2="16" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="3 2" />
            </g>
            <!-- Aguja de Proa (HDG) -->
            <g id="iala2d-svg-hdg" transform="rotate(300 40 40)">
              <polygon points="40,17 45,44 40,39 35,44" fill="#f8fafc" stroke="#0f172a" stroke-width="0.8" />
            </g>
            <circle cx="40" cy="40" r="2.8" fill="#38bdf8" />
          </svg>
        </div>

        <div class="iala2d-bridge-gauges">
          <div class="iala2d-inst-item">
            <span class="iala2d-inst-lbl">RUMBO</span>
            <span class="iala2d-inst-val" id="iala2d-val-hdg">300° NW</span>
          </div>
          <div class="iala2d-inst-item" title="Velocidad sobre el fondo (SOG) en nudos">
            <span class="iala2d-inst-lbl">VELOCIDAD</span>
            <span class="iala2d-inst-val" id="iala2d-val-sog">0.0 nudos</span>
          </div>
          <div class="iala2d-inst-item" id="iala2d-inst-depth">
            <span class="iala2d-inst-lbl">SONDA</span>
            <span class="iala2d-inst-val" id="iala2d-val-depth">4.50 m</span>
            <div class="iala2d-depth-bar"><div class="iala2d-depth-fill" id="iala2d-depth-fill"></div></div>
          </div>
          <div class="iala2d-inst-item">
            <span class="iala2d-inst-lbl">VIENTO</span>
            <span class="iala2d-inst-val" id="iala2d-val-wind">13 kt SE</span>
          </div>
          <div class="iala2d-inst-item">
            <span class="iala2d-inst-lbl">AMURA</span>
            <span class="iala2d-inst-val" id="iala2d-val-pos">Través</span>
          </div>
          <div class="iala2d-inst-item">
            <span class="iala2d-inst-lbl">RITMO SIM</span>
            <div class="iala2d-spd-stepper">
              <button class="iala2d-mini-btn" id="iala2d-spd-dec" title="Más lento">−</button>
              <span class="iala2d-inst-val" id="iala2d-val-simspd">0.55x</span>
              <button class="iala2d-mini-btn" id="iala2d-spd-inc" title="Más rápido">+</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Panel Leyenda Rápida IALA B + Carta Náutica SHN (Izquierda) -->
      <aside class="iala2d-legend-panel" id="iala2d-legend-panel">
        <div class="iala2d-cfg-header">
          <span>📘 Leyenda · IALA Región B & Carta SHN</span>
          <button class="iala2d-cfg-close" id="iala2d-legend-close" aria-label="Cerrar leyenda">✕</button>
        </div>
        <div class="iala2d-cfg-body">
          <div class="iala2d-legend-list">
            <div class="iala2d-legend-item">
              <strong>🔴 Veril Estribor (Pares · Cónica):</strong> Entrando de río/mar a puerto va por tu <em>Estribor (derecha)</em>. Luz <code>Fl R</code>.
            </div>
            <div class="iala2d-legend-item">
              <strong>🟢 Veril Babor (Impares · Cilíndrica):</strong> Entrando a puerto va por tu <em>Babor (izquierda)</em>. Luz <code>Fl G</code>.
            </div>
            <div class="iala2d-legend-item">
              <strong>🔀 Bifurcaciones (Canal Preferido):</strong><br/>
              • <code>CP-E</code> (Verde-Roja-Verde, <code>Fl(2+1) G</code>): canal principal a Estribor (dejala a babor).<br/>
              • <code>CP-B</code> (Roja-Verde-Roja, <code>Fl(2+1) R</code>): canal principal a Babor (dejala a estribor).
            </div>
            <div class="iala2d-legend-item">
              <strong>🧭 Cardinales (reloj de destellos blancos):</strong><br/>
              • <strong>N</strong> ▲▲ (Negra/Amarilla): <code>Q</code> continuo (12h)<br/>
              • <strong>E</strong> ◆ (N-A-N): <code>Q(3)</code> (3h)<br/>
              • <strong>S</strong> ▼▼ (Amarilla/Negra): <code>Q(6)+LFl</code> (6h)<br/>
              • <strong>W</strong> ⧗ (A-N-A): <code>Q(9)</code> (9h)
            </div>
            <div class="iala2d-legend-item">
              <strong>⚫🔴 Peligro Aislado (2 esferas):</strong> <code>Fl(2) W</code> · rodear con resguardo.<br/>
              <strong>🔴⚪ Recalada / Aguas Seguras:</strong> <code>Iso W</code> · inicio de canal.<br/>
              <strong>🟡 Especial (X amarilla):</strong> <code>Fl Y</code> · regatas / cables.
            </div>
            <div class="iala2d-legend-item">
              <strong>🗺️ Símbolos de Carta SHN:</strong><br/>
              • Flecha <strong>con flecos</strong> = Marea Creciente · <strong>lisa</strong> = Bajante.<br/>
              • Fondo: <code>F</code> Fango · <code>A</code> Arena · <code>A.F</code> Arena/Fango · <code>P</code> Piedra.<br/>
              • <code>⚓</code> Fondeadero · <code>☩</code> Casco a pique · Rosa magenta <code>Dm 9° W</code>.
            </div>
          </div>
        </div>
      </aside>

      <!-- Panel Configurable de Velocidad, Viento, Corriente, Marea y Carta (Derecha) -->
      <aside class="iala2d-config-panel" id="iala2d-config-panel">
        <div class="iala2d-cfg-header">
          <span>⚙️ Condiciones · Viento y Carta</span>
          <button class="iala2d-cfg-close" id="iala2d-cfg-close" aria-label="Cerrar panel">✕</button>
        </div>

        <div class="iala2d-cfg-body">
          <div class="iala2d-cfg-row">
            <label>🐢 Velocidad Simulación <strong id="iala2d-lbl-simspd">0.55x (Tranquilo)</strong></label>
            <input type="range" id="iala2d-sl-simspd" min="0.25" max="1.5" step="0.05" value="0.55" />
          </div>

          <div class="iala2d-cfg-section-title">Presets del Río de la Plata</div>
          <div class="iala2d-presets">
            ${Object.entries(WIND_PRESETS).map(([k, p]) => `
              <button class="iala2d-preset-btn" data-preset="${k}">${p.label}</button>
            `).join('')}
          </div>

          <div class="iala2d-cfg-row">
            <label>Dirección Viento (TWD) <strong id="iala2d-lbl-wdir">120°</strong></label>
            <input type="range" id="iala2d-sl-wdir" min="0" max="355" step="5" value="120" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Intensidad Viento (TWS) <strong id="iala2d-lbl-wspd">13 kt</strong></label>
            <input type="range" id="iala2d-sl-wspd" min="0" max="35" step="1" value="13" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Rachas y Roles <strong id="iala2d-lbl-gusts">15%</strong></label>
            <input type="range" id="iala2d-sl-gusts" min="0" max="100" step="5" value="15" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Abatimiento (Leeway) <strong id="iala2d-lbl-leeway">0.9x</strong></label>
            <input type="range" id="iala2d-sl-leeway" min="0" max="2" step="0.1" value="0.9" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Corriente Marea <strong id="iala2d-lbl-curr">+0.3 kt (Crec.)</strong></label>
            <input type="range" id="iala2d-sl-curr" min="-2.5" max="2.5" step="0.1" value="0.3" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Altura de Marea <strong id="iala2d-lbl-tide">+0.2 m</strong></label>
            <input type="range" id="iala2d-sl-tide" min="-0.6" max="1.2" step="0.1" value="0.2" />
          </div>

          <div class="iala2d-cfg-toggles">
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-chart" checked /> Detalles de carta náutica (SHN)</label>
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-autotrim" checked /> Auto-trimado de velas</label>
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-vectors" checked /> Vectores (Viento y COG)</label>
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-labels" checked /> Etiquetas de boyas</label>
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-shoals" checked /> Mostrar bancos en carta</label>
            <label class="iala2d-chk"><input type="checkbox" id="iala2d-chk-fog" /> Neblina (baja visibilidad)</label>
          </div>

          <div class="iala2d-cfg-row" id="iala2d-row-trim" style="display:none;">
            <label>Escota (Manual) <strong id="iala2d-lbl-trim">50%</strong></label>
            <input type="range" id="iala2d-sl-trim" min="0" max="100" step="2" value="50" />
          </div>
        </div>
      </aside>

      <!-- Inspector de Boya -->
      <div class="iala2d-buoy-popup" id="iala2d-buoy-popup" style="display:none;">
        <div class="iala2d-bp-header">
          <span id="iala2d-bp-title">Boya IALA B</span>
          <button id="iala2d-bp-close" aria-label="Cerrar ficha">✕</button>
        </div>
        <div class="iala2d-bp-meta" id="iala2d-bp-meta"></div>
        <p class="iala2d-bp-rule" id="iala2d-bp-rule"></p>
        <div class="iala2d-bp-tip" id="iala2d-bp-tip"></div>
      </div>

      <!-- Toast / Alerta -->
      <div class="iala2d-alert" id="iala2d-alert" style="display:none;"></div>

      <!-- Controles táctiles en esquinas -->
      <div class="iala2d-touch-steer">
        <button class="iala2d-tbtn" id="iala2d-t-left" aria-label="Caer a Babor">◀ Babor</button>
        <button class="iala2d-tbtn" id="iala2d-t-right" aria-label="Caer a Estribor">Estribor ▶</button>
      </div>

      <div class="iala2d-touch-speed">
        <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-t-down" aria-label="Reducir potencia" style="display:none;">Motor −</button>
        <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-t-up" aria-label="Aumentar potencia" style="display:none;">Motor +</button>
        <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-btn-map" title="Ver carta completa y tu posición">🗺️</button>
        <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-zoom-out" title="Alejar mapa">🔍−</button>
        <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-zoom-in" title="Acercar mapa">🔍+</button>
      </div>

      <!-- Modal de Carta Completa (ideal para mobile y vista general) -->
      <div class="iala2d-map-modal" id="iala2d-map-modal" style="display:none;">
        <div class="iala2d-map-card">
          <div class="iala2d-cfg-header">
            <span>🗺️ Carta Completa · Río de la Plata</span>
            <button class="iala2d-cfg-close" id="iala2d-map-close" aria-label="Cerrar mapa">✕</button>
          </div>
          <div class="iala2d-map-canvas-wrap">
            <canvas id="iala2d-map-canvas" width="680" height="480"></canvas>
          </div>
          <div class="iala2d-map-legend">
            <span><i class="dot-you"></i> Tu posición</span>
            <span><i class="dot-wp"></i> Próximo objetivo</span>
            <span><i class="dot-red"></i> Roja / <i class="dot-green"></i> Verde / <i class="dot-white"></i> Cardinal</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(this.root);
    this.canvas = this.root.querySelector('#iala2d-canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  // ── Eventos ─────────────────────────────────────────────────────────────────
  bindEvents() {
    // Colapsar / expandir panel de misiones (especialmente útil en mobile)
    const missionDock = this.root.querySelector('#iala2d-mission-dock');
    const missionToggle = this.root.querySelector('#iala2d-mission-toggle');
    if (missionDock && missionToggle) {
      // En mobile arranca colapsado para no tapar el mapa
      if (window.innerWidth <= 860) {
        missionDock.classList.add('collapsed');
      }
      missionToggle.addEventListener('click', () => {
        const isCollapsed = missionDock.classList.toggle('collapsed');
        missionToggle.setAttribute('aria-expanded', String(!isCollapsed));
      });
    }

    this.root.querySelectorAll('[data-mission]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.loadMission(btn.getAttribute('data-mission'));
        // En mobile, cerrar automáticamente al elegir misión para despejar el mapa
        if (window.innerWidth <= 860 && missionDock) {
          missionDock.classList.add('collapsed');
          if (missionToggle) missionToggle.setAttribute('aria-expanded', 'false');
        }
      });
    });

    const btnProp = document.getElementById('iala2d-btn-prop');
    if (btnProp) {
      btnProp.addEventListener('click', () => {
        this.config.propulsion = this.config.propulsion === 'sail' ? 'motor' : 'sail';
        this.syncConfigUI();
        this.showAlert(
          this.config.propulsion === 'sail'
            ? '⛵ Modo VELA activo: aprovechá el viento (evitá proa al viento)'
            : '🚤 Modo MOTOR activo: regulá potencia con ↑/↓',
          'info',
          2500
        );
      });
    }

    const btnNight = document.getElementById('iala2d-btn-night');
    if (btnNight) {
      btnNight.addEventListener('click', () => {
        this.config.isNight = !this.config.isNight;
        this.syncConfigUI();
      });
    }

    const legendPanel = this.root.querySelector('#iala2d-legend-panel');
    const btnLegend = document.getElementById('iala2d-btn-legend');
    if (btnLegend && legendPanel) {
      btnLegend.addEventListener('click', () => {
        legendPanel.classList.toggle('open');
        btnLegend.classList.toggle('active', legendPanel.classList.contains('open'));
      });
    }
    const btnLegendClose = this.root.querySelector('#iala2d-legend-close');
    if (btnLegendClose && legendPanel) {
      btnLegendClose.addEventListener('click', () => {
        legendPanel.classList.remove('open');
        if (btnLegend) btnLegend.classList.remove('active');
      });
    }

    const cfgPanel = this.root.querySelector('#iala2d-config-panel');
    const btnCfg = document.getElementById('iala2d-btn-cfg');
    if (btnCfg && cfgPanel) {
      btnCfg.addEventListener('click', () => {
        cfgPanel.classList.toggle('open');
        btnCfg.classList.toggle('active', cfgPanel.classList.contains('open'));
      });
    }
    this.root.querySelector('#iala2d-cfg-close').addEventListener('click', () => {
      cfgPanel.classList.remove('open');
      if (btnCfg) btnCfg.classList.remove('active');
    });

    const btnReset = document.getElementById('iala2d-btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.loadMission(this.currentMissionId);
      });
    }

    // Steppers rápidos de velocidad de simulación en la consola inferior
    const btnSpdDec = this.root.querySelector('#iala2d-spd-dec');
    const btnSpdInc = this.root.querySelector('#iala2d-spd-inc');
    if (btnSpdDec) {
      btnSpdDec.addEventListener('click', () => {
        this.config.simSpeed = clamp(Math.round((this.config.simSpeed - 0.1) * 20) / 20, 0.25, 1.5);
        this.syncConfigUI();
      });
    }
    if (btnSpdInc) {
      btnSpdInc.addEventListener('click', () => {
        this.config.simSpeed = clamp(Math.round((this.config.simSpeed + 0.1) * 20) / 20, 0.25, 1.5);
        this.syncConfigUI();
      });
    }

    this.root.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = WIND_PRESETS[btn.getAttribute('data-preset')];
        if (!p) return;
        Object.assign(this.config, {
          windDir: p.windDir,
          windSpeed: p.windSpeed,
          gusts: p.gusts,
          tide: p.tide,
          current: p.current
        });
        this.syncConfigUI();
        this.showAlert(`💨 ${p.label}: ${p.windSpeed} kt · marea ${p.tide >= 0 ? '+' : ''}${p.tide}m`, 'info', 2200);
      });
    });

    const bindSlider = (id, key, transform = Number) => {
      const el = this.root.querySelector(id);
      if (!el) return;
      el.addEventListener('input', () => {
        this.config[key] = transform(el.value);
        this.syncConfigUI();
      });
    };
    bindSlider('#iala2d-sl-simspd', 'simSpeed');
    bindSlider('#iala2d-sl-wdir', 'windDir');
    bindSlider('#iala2d-sl-wspd', 'windSpeed');
    bindSlider('#iala2d-sl-gusts', 'gusts');
    bindSlider('#iala2d-sl-leeway', 'leewayFactor');
    bindSlider('#iala2d-sl-curr', 'current');
    bindSlider('#iala2d-sl-tide', 'tide');
    bindSlider('#iala2d-sl-trim', 'sailTrim', v => Number(v) / 100);

    const bindChk = (id, key) => {
      const el = this.root.querySelector(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.config[key] = el.checked;
        this.syncConfigUI();
      });
    };
    bindChk('#iala2d-chk-chart', 'showChartDetails');
    bindChk('#iala2d-chk-autotrim', 'autoTrim');
    bindChk('#iala2d-chk-vectors', 'showVectors');
    bindChk('#iala2d-chk-labels', 'showLabels');
    bindChk('#iala2d-chk-shoals', 'showShoals');
    bindChk('#iala2d-chk-fog', 'fog');

    this.root.querySelector('#iala2d-bp-close').addEventListener('click', () => {
      this.selectedBuoy = null;
      this.root.querySelector('#iala2d-buoy-popup').style.display = 'none';
    });

    this.root.querySelector('#iala2d-zoom-in').addEventListener('click', () => {
      this.camera.zoom = clamp(this.camera.zoom * 1.2, 0.42, 2.2);
    });
    this.root.querySelector('#iala2d-zoom-out').addEventListener('click', () => {
      this.camera.zoom = clamp(this.camera.zoom / 1.2, 0.42, 2.2);
    });

    // Modal de Carta Completa (mobile / desktop)
    this.mapModalOpen = false;
    const mapModal = this.root.querySelector('#iala2d-map-modal');
    const btnMap = this.root.querySelector('#iala2d-btn-map');
    const btnMapClose = this.root.querySelector('#iala2d-map-close');
    const setMapOpen = (open) => {
      this.mapModalOpen = open;
      if (mapModal) mapModal.style.display = open ? 'flex' : 'none';
      if (btnMap) btnMap.classList.toggle('active', open);
      if (open) this.renderFullMapModal();
    };
    if (btnMap) btnMap.addEventListener('click', () => setMapOpen(!this.mapModalOpen));
    if (btnMapClose) btnMapClose.addEventListener('click', () => setMapOpen(false));
    if (mapModal) {
      mapModal.addEventListener('click', (e) => {
        if (e.target === mapModal) setMapOpen(false);
      });
    }
    this.canvas.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.camera.zoom = clamp(this.camera.zoom * factor, 0.42, 2.2);
    }, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = this.camera.x + (sx - rect.width * 0.5) / this.camera.zoom;
      const wy = this.camera.y + (sy - rect.height * 0.5) / this.camera.zoom;

      let closest = null;
      let bestDist = 38 / this.camera.zoom;
      for (const b of this.buoys) {
        const d = Math.hypot(b.x - wx, b.y - wy);
        if (d < bestDist) {
          bestDist = d;
          closest = b;
        }
      }
      if (closest) this.openBuoyInspector(closest);
    });

    const bindHold = (id, key) => {
      const el = this.root.querySelector(id);
      if (!el) return;
      const start = (e) => { e.preventDefault(); this.touch[key] = true; el.classList.add('pressed'); };
      const end = () => { this.touch[key] = false; el.classList.remove('pressed'); };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointerleave', end);
      el.addEventListener('pointercancel', end);
    };
    bindHold('#iala2d-t-left', 'left');
    bindHold('#iala2d-t-right', 'right');
    bindHold('#iala2d-t-up', 'up');
    bindHold('#iala2d-t-down', 'down');

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }
      this.keys[k] = true;
      if (k === 'm') {
        this.config.propulsion = this.config.propulsion === 'sail' ? 'motor' : 'sail';
        this.syncConfigUI();
      } else if (k === 'n') {
        this.config.isNight = !this.config.isNight;
        this.syncConfigUI();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('resize', () => {
      if (this.active) this.resizeCanvas();
    });

    // Bloquear doble-tap zoom y pinch-zoom nativo de Safari en iPad / iOS
    let lastTouchEnd = 0;
    this.root.addEventListener('touchend', (e) => {
      if (!this.active) return;
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    this.root.addEventListener('dblclick', (e) => {
      if (!this.active) return;
      e.preventDefault();
    });

    document.addEventListener('gesturestart', (e) => {
      if (this.active) e.preventDefault();
    }, { passive: false });
  }

  openBuoyInspector(b) {
    this.selectedBuoy = b;
    const pop = this.root.querySelector('#iala2d-buoy-popup');
    this.root.querySelector('#iala2d-bp-title').textContent = `📍 ${b.label}`;
    this.root.querySelector('#iala2d-bp-meta').innerHTML = `
      <span><strong>Tope:</strong> ${b.topmark}</span>
      <span><strong>Luz nocturna:</strong> ${b.rhythmText}</span>
    `;
    this.root.querySelector('#iala2d-bp-rule').textContent = b.rule;
    this.root.querySelector('#iala2d-bp-tip').textContent = `💡 ${b.tip}`;
    pop.style.display = 'block';
  }

  showAlert(msg, type = 'info', duration = 3000) {
    const el = this.root.querySelector('#iala2d-alert');
    if (!el) return;
    el.textContent = msg;
    el.className = `iala2d-alert alert-${type}`;
    el.style.display = 'block';
    clearTimeout(this._alertTimer);
    this._alertTimer = setTimeout(() => { el.style.display = 'none'; }, duration);
  }

  syncConfigUI() {
    const c = this.config;
    const setTxt = (id, txt) => { const el = this.root.querySelector(id); if (el) el.textContent = txt; };
    const setVal = (id, v) => { const el = this.root.querySelector(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = this.root.querySelector(id); if (el) el.checked = v; };

    const btnProp = document.getElementById('iala2d-btn-prop');
    if (btnProp) {
      btnProp.textContent = c.propulsion === 'sail' ? '⛵ Vela' : '🚤 Motor';
      btnProp.classList.toggle('active', c.propulsion === 'sail');
    }
    const btnNight = document.getElementById('iala2d-btn-night');
    if (btnNight) {
      btnNight.textContent = c.isNight ? '🌙 Noche' : '☀️ Día';
      btnNight.classList.toggle('active', c.isNight);
    }

    const spdLabel = c.simSpeed <= 0.4 ? 'Muy lento' : (c.simSpeed <= 0.7 ? 'Tranquilo' : (c.simSpeed <= 1.1 ? 'Normal' : 'Rápido'));
    setVal('#iala2d-sl-simspd', c.simSpeed);
    setTxt('#iala2d-lbl-simspd', `${c.simSpeed.toFixed(2)}x (${spdLabel})`);
    setTxt('#iala2d-val-simspd', `${c.simSpeed.toFixed(2)}x`);

    setVal('#iala2d-sl-wdir', c.windDir);
    setTxt('#iala2d-lbl-wdir', `${Math.round(c.windDir)}° (${this.degToCardinal(c.windDir)})`);

    setVal('#iala2d-sl-wspd', c.windSpeed);
    setTxt('#iala2d-lbl-wspd', `${c.windSpeed} kt`);

    setVal('#iala2d-sl-gusts', c.gusts);
    setTxt('#iala2d-lbl-gusts', `${c.gusts}%`);

    setVal('#iala2d-sl-leeway', c.leewayFactor);
    setTxt('#iala2d-lbl-leeway', `${c.leewayFactor.toFixed(1)}x`);

    setVal('#iala2d-sl-curr', c.current);
    const currTag = c.current > 0.05 ? 'Crec. NW' : (c.current < -0.05 ? 'Baj. SE' : 'Estoa');
    setTxt('#iala2d-lbl-curr', `${c.current >= 0 ? '+' : ''}${c.current.toFixed(1)} kt (${currTag})`);

    setVal('#iala2d-sl-tide', c.tide);
    setTxt('#iala2d-lbl-tide', `${c.tide >= 0 ? '+' : ''}${c.tide.toFixed(1)} m`);

    setVal('#iala2d-sl-trim', Math.round(c.sailTrim * 100));
    setTxt('#iala2d-lbl-trim', `${Math.round(c.sailTrim * 100)}%`);

    setChk('#iala2d-chk-chart', c.showChartDetails);
    setChk('#iala2d-chk-autotrim', c.autoTrim);
    setChk('#iala2d-chk-vectors', c.showVectors);
    setChk('#iala2d-chk-labels', c.showLabels);
    setChk('#iala2d-chk-shoals', c.showShoals);
    setChk('#iala2d-chk-fog', c.fog);

    const trimRow = this.root.querySelector('#iala2d-row-trim');
    if (trimRow) trimRow.style.display = (c.propulsion === 'sail' && !c.autoTrim) ? 'flex' : 'none';

    // Mostrar botones contextuales de Motor o Escota solo cuando aplican (con etiqueta clara)
    const btnDown = this.root.querySelector('#iala2d-t-down');
    const btnUp = this.root.querySelector('#iala2d-t-up');
    if (btnDown && btnUp) {
      if (c.propulsion === 'motor') {
        btnDown.style.display = 'inline-flex';
        btnUp.style.display = 'inline-flex';
        btnDown.textContent = 'Motor −';
        btnUp.textContent = 'Motor +';
        btnDown.title = 'Reducir potencia de motor (↓ / S)';
        btnUp.title = 'Aumentar potencia de motor (↑ / W)';
      } else if (!c.autoTrim) {
        btnDown.style.display = 'inline-flex';
        btnUp.style.display = 'inline-flex';
        btnDown.textContent = 'Filar';
        btnUp.textContent = 'Cazar';
        btnDown.title = 'Filar / soltar escota (↓ / S)';
        btnUp.title = 'Cazar / tensar escota (↑ / W)';
      } else {
        btnDown.style.display = 'none';
        btnUp.style.display = 'none';
      }
    }
  }

  loadMission(id) {
    const m = MISSIONS.find(x => x.id === id) || MISSIONS[0];
    this.currentMissionId = m.id;
    this.waypointIndex = 0;
    this.missionDone = false;
    this.groundings = 0;

    if (m.env) Object.assign(this.config, m.env);

    this.boat.x = m.start.x;
    this.boat.y = m.start.y;
    this.boat.hdg = m.start.hdg;
    this.boat.speed = 2.0;
    this.boat.throttle = 0.5;
    this.boat.grounded = false;
    this.boat.groundedTimer = 0;
    this.boat.lastSafeX = m.start.x;
    this.boat.lastSafeY = m.start.y;
    this.boat.wake = [];

    this.camera.x = this.boat.x;
    this.camera.y = this.boat.y;

    this.root.querySelectorAll('[data-mission]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-mission') === m.id);
    });
    this.root.querySelector('#iala2d-mb-title').textContent = m.title;
    this.root.querySelector('#iala2d-mb-desc').textContent = m.desc;

    this.syncConfigUI();
  }

  degToCardinal(d) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(normalizeDeg(d) / 45) % 8];
  }

  setActive(active) {
    this.active = active;
    if (active) {
      this.root.style.display = 'block';
      this.resizeCanvas();
      this.syncConfigUI();
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.active) return;
        const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
        this.lastTs = ts;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    } else {
      this.root.style.display = 'none';
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.keys = {};
      this.touch = { left: false, right: false, up: false, down: false };
    }
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ── Física 2D con Escala de Velocidad Coherente ─────────────────────────────
  update(dt) {
    // Los destellos de luz mantienen tiempo real; el movimiento usa dtSim escalado!
    this.elapsed += dt;
    const c = this.config;
    const b = this.boat;
    const simScale = clamp(c.simSpeed, 0.25, 1.5);
    const dtSim = dt * simScale;

    // 1. Viento dinámico con rachas suaves
    const gustAmt = c.gusts / 100;
    const gustWave = Math.sin(this.elapsed * 0.42) * 0.6 + Math.sin(this.elapsed * 1.05) * 0.4;
    const shiftWave = Math.sin(this.elapsed * 0.25) * 0.7 + Math.cos(this.elapsed * 0.68) * 0.3;
    this.liveWindSpeed = Math.max(0, c.windSpeed * (1 + gustWave * 0.3 * gustAmt));
    this.liveWindDir = normalizeDeg(c.windDir + shiftWave * 11 * gustAmt);

    // 2. Timón (suavizado y proporcional para maniobrar sin pasarse de largo)
    const turnLeft = this.keys['arrowleft'] || this.keys['a'] || this.touch.left;
    const turnRight = this.keys['arrowright'] || this.keys['d'] || this.touch.right;
    const accelUp = this.keys['arrowup'] || this.keys['w'] || this.touch.up;
    const accelDown = this.keys['arrowdown'] || this.keys['s'] || this.touch.down;

    let steer = 0;
    if (turnLeft) steer -= 1;
    if (turnRight) steer += 1;
    b.rudder += (steer - b.rudder) * Math.min(1, dt * 7);

    // Giro ligeramente más suave cuando simSpeed es bajo para que sea fácil alinear en canal
    const baseTurn = c.propulsion === 'motor' ? 66 : 58;
    const turnRate = baseTurn * (0.45 + 0.55 * clamp(Math.abs(b.speed) / 4, 0, 1)) * (0.65 + 0.35 * simScale);
    b.hdg = normalizeDeg(b.hdg + b.rudder * turnRate * dt);

    // 3. Ángulo relativo del viento (TWA)
    const twa = angleDiffDeg(b.hdg, this.liveWindDir);
    const absTwa = Math.abs(twa);

    if (absTwa < 36) b.pointOfSail = '⚠️ Enfachado (Zona Muerta)';
    else if (absTwa < 65) b.pointOfSail = `Ceñida (${twa > 0 ? 'Am. Estribor' : 'Am. Babor'})`;
    else if (absTwa < 110) b.pointOfSail = `Través (${twa > 0 ? 'Am. Estribor' : 'Am. Babor'})`;
    else if (absTwa < 155) b.pointOfSail = 'Aleta / Largo';
    else b.pointOfSail = 'Popa Redonda';

    // 4. Propulsión: Vela vs Motor
    let targetSpeed = 0;
    b.luffing = false;

    if (c.propulsion === 'sail') {
      if (!c.autoTrim) {
        if (accelUp) c.sailTrim = clamp(c.sailTrim - dt * 0.55, 0, 1);
        if (accelDown) c.sailTrim = clamp(c.sailTrim + dt * 0.55, 0, 1);
      }

      const optimalTrim = clamp((absTwa - 35) / 145, 0.05, 1.0);
      if (c.autoTrim) c.sailTrim = optimalTrim;

      let polar = 0;
      if (absTwa < 36) {
        polar = 0;
        b.luffing = true;
      } else if (absTwa < 60) {
        polar = 0.55 + ((absTwa - 36) / 24) * 0.25;
      } else if (absTwa < 115) {
        polar = 0.85 + Math.sin(((absTwa - 60) / 55) * Math.PI) * 0.15;
      } else if (absTwa < 160) {
        polar = 0.92 - ((absTwa - 115) / 45) * 0.18;
      } else {
        polar = 0.72;
      }

      const trimErr = Math.abs(c.sailTrim - optimalTrim);
      const trimEff = c.autoTrim ? 1.0 : clamp(1 - trimErr * 1.1, 0.3, 1.0);
      const windFactor = clamp(this.liveWindSpeed / 16, 0, 1.3);
      targetSpeed = 6.2 * polar * windFactor * trimEff;
      b.heel = (twa > 0 ? -1 : 1) * clamp((this.liveWindSpeed / 25) * (absTwa < 120 ? 1 : 0.4), 0, 1) * (b.luffing ? 0.15 : 1);
    } else {
      if (accelUp) b.throttle = clamp(b.throttle + dt * 0.65, -0.35, 1.0);
      if (accelDown) b.throttle = clamp(b.throttle - dt * 0.65, -0.35, 1.0);
      targetSpeed = b.throttle * 6.8;
      b.heel = 0;
    }

    const accelRate = c.propulsion === 'motor' ? 2.0 : 1.15;
    b.speed += (targetSpeed - b.speed) * Math.min(1, dt * accelRate);

    // 5. Vectores de velocidad (escala más realista: 11.5 px/kt * simScale)
    const PX_PER_KT = 11.5;
    const hdgRad = b.hdg * DEG2RAD;
    let vx = Math.sin(hdgRad) * b.speed * PX_PER_KT;
    let vy = -Math.cos(hdgRad) * b.speed * PX_PER_KT;

    // Abatimiento (Leeway) proporcional
    const downwindRad = (this.liveWindDir + 180) * DEG2RAD;
    const beamComponent = Math.abs(Math.sin(twa * DEG2RAD));
    const leewayKt = (this.liveWindSpeed * 0.042) * beamComponent * c.leewayFactor * (c.propulsion === 'sail' ? 1.0 : 0.42);
    vx += Math.sin(downwindRad) * leewayKt * PX_PER_KT;
    vy += -Math.cos(downwindRad) * leewayKt * PX_PER_KT;

    // Corriente de marea (Creciente NW 315° / Bajante SE 135°)
    const currRad = (c.current >= 0 ? 315 : 135) * DEG2RAD;
    const currMag = Math.abs(c.current);
    vx += Math.sin(currRad) * currMag * PX_PER_KT;
    vy += -Math.cos(currRad) * currMag * PX_PER_KT;

    const speedPx = Math.hypot(vx, vy);
    b.sog = speedPx / PX_PER_KT;
    b.cog = speedPx > 1 ? normalizeDeg(Math.atan2(vx, -vy) * RAD2DEG) : b.hdg;

    // 6. Movimiento y chequeo de profundidad / varadura
    if (b.groundedTimer > 0) {
      b.groundedTimer -= dt;
      b.speed *= 0.85;
    } else {
      const nextX = clamp(b.x + vx * dtSim, 45, WORLD_W - 45);
      const nextY = clamp(b.y + vy * dtSim, 45, WORLD_H - 45);
      const nextDepth = getBaseDepth(nextX, nextY) + c.tide;

      if (nextDepth < b.draft) {
        this.groundings++;
        b.grounded = true;
        b.groundedTimer = 1.4;
        b.speed = 0;
        b.x = b.lastSafeX;
        b.y = b.lastSafeY;

        let reason = '¡Varaste en un banco de arena!';
        if (nextDepth < 0) reason = '¡Chocaste contra la costa o escollera!';
        else if (WRECKS.some(w => Math.hypot(nextX - w.x, nextY - w.y) < w.r + 14)) {
          reason = '¡Chocaste un Casco a Pique! Respetá la boya de Peligro Aislado.';
        }
        this.showAlert(`⚠️ ${reason} (Sonda: ${Math.max(0, nextDepth).toFixed(2)}m < calado ${b.draft}m). Reflotando...`, 'danger', 3400);
      } else {
        b.grounded = false;
        b.x = nextX;
        b.y = nextY;
        b.depth = nextDepth;
        if (nextDepth >= b.draft + 0.35) {
          b.lastSafeX = b.x;
          b.lastSafeY = b.y;
        }
      }
    }

    // Estela
    if (b.sog > 0.5 && Math.floor(this.elapsed * 16) !== this._lastWakeTick) {
      this._lastWakeTick = Math.floor(this.elapsed * 16);
      b.wake.push({ x: b.x, y: b.y, life: 1.0 });
      if (b.wake.length > 48) b.wake.shift();
    }
    b.wake.forEach(w => { w.life -= dt * 0.25 * simScale; });
    b.wake = b.wake.filter(w => w.life > 0);

    // 7. Partículas de viento (también suavizadas con simScale)
    const windMoveX = Math.sin(downwindRad) * (20 + this.liveWindSpeed * 6.2) * dtSim;
    const windMoveY = -Math.cos(downwindRad) * (20 + this.liveWindSpeed * 6.2) * dtSim;
    for (const p of this.windParticles) {
      p.x = (p.x + windMoveX + WORLD_W) % WORLD_W;
      p.y = (p.y + windMoveY + WORLD_H) % WORLD_H;
    }

    // 8. Cámara suave
    this.camera.x += (b.x - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (b.y - this.camera.y) * Math.min(1, dt * 6);

    // 9. Progreso de Misión
    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (mission && mission.waypoints.length > 0 && !this.missionDone) {
      const wp = mission.waypoints[this.waypointIndex];
      if (wp && Math.hypot(b.x - wp.x, b.y - wp.y) < wp.r) {
        this.waypointIndex++;
        if (this.waypointIndex >= mission.waypoints.length) {
          this.missionDone = true;
          const stars = this.groundings === 0 ? '⭐⭐⭐' : (this.groundings <= 1 ? '⭐⭐' : '⭐');
          this.showAlert(`🏆 ¡${mission.short} COMPLETADA! ${stars} (Varaduras: ${this.groundings})`, 'success', 5500);
        } else {
          this.showAlert(`✅ Punto alcanzado: ${wp.label} (${this.waypointIndex}/${mission.waypoints.length})`, 'success', 2200);
        }
      }
    }

    if (!this._lastHudUpdate || this.elapsed - this._lastHudUpdate > 0.08) {
      this._lastHudUpdate = this.elapsed;
      this.updateHUD();
    }
  }

  updateHUD() {
    const b = this.boat;
    const setTxt = (id, txt) => { const el = this.root.querySelector(id); if (el) el.textContent = txt; };
    setTxt('#iala2d-val-hdg', `${String(Math.round(b.hdg)).padStart(3, '0')}° ${this.degToCardinal(b.hdg)}`);
    setTxt('#iala2d-val-sog', `${b.sog.toFixed(1)} nudos`);
    setTxt('#iala2d-val-depth', `${b.depth.toFixed(2)} m`);
    setTxt('#iala2d-val-wind', `${Math.round(this.liveWindSpeed)} kt ${this.degToCardinal(this.liveWindDir)}`);
    setTxt('#iala2d-val-pos', this.config.propulsion === 'sail' ? b.pointOfSail : `Motor ${Math.round(b.throttle * 100)}%`);

    // Brújula SVG viva (proa, viento TWD, COG)
    const svgHdg = this.root.querySelector('#iala2d-svg-hdg');
    const svgWind = this.root.querySelector('#iala2d-svg-wind');
    const svgCog = this.root.querySelector('#iala2d-svg-cog');
    if (svgHdg) svgHdg.setAttribute('transform', `rotate(${b.hdg.toFixed(1)} 40 40)`);
    if (svgWind) svgWind.setAttribute('transform', `rotate(${this.liveWindDir.toFixed(1)} 40 40)`);
    if (svgCog) svgCog.setAttribute('transform', `rotate(${b.cog.toFixed(1)} 40 40)`);

    // Barra visual de ecosonda
    const depthEl = this.root.querySelector('#iala2d-inst-depth');
    const depthFill = this.root.querySelector('#iala2d-depth-fill');
    const isWarn = b.depth < b.draft + 0.35 && b.depth >= b.draft;
    const isDanger = b.depth < b.draft + 0.1;
    if (depthEl) {
      depthEl.classList.toggle('depth-warn', isWarn);
      depthEl.classList.toggle('depth-danger', isDanger);
    }
    if (depthFill) {
      depthFill.style.width = `${clamp((b.depth / 5.5) * 100, 6, 100)}%`;
      depthFill.style.backgroundColor = isDanger ? '#ef4444' : (isWarn ? '#f59e0b' : '#22c55e');
    }

    // Tracker de próximo Waypoint (distancia en MN y marcación) + barra compacta mobile
    const wpBox = this.root.querySelector('#iala2d-wp-tracker');
    const mcText = this.root.querySelector('#iala2d-mc-text');
    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (wpBox) {
      if (mission && mission.waypoints.length > 0 && !this.missionDone) {
        const wp = mission.waypoints[this.waypointIndex];
        if (wp) {
          const dx = wp.x - b.x;
          const dy = wp.y - b.y;
          const distNm = Math.hypot(dx, dy) / 1040;
          const brg = normalizeDeg(Math.atan2(dx, -dy) * RAD2DEG);
          const brgStr = `${String(Math.round(brg)).padStart(3, '0')}°`;
          setTxt('#iala2d-wp-name', `🎯 ${wp.label} (${this.waypointIndex + 1}/${mission.waypoints.length})`);
          setTxt('#iala2d-wp-dist', `${distNm.toFixed(2)} MN · ${brgStr}`);
          if (mcText) mcText.textContent = `🎯 ${wp.label} (${this.waypointIndex + 1}/${mission.waypoints.length}) · ${distNm.toFixed(2)} MN ${brgStr}`;
          wpBox.style.display = 'flex';
        }
      } else if (mission && this.missionDone) {
        setTxt('#iala2d-wp-name', `🏆 Misión completada`);
        setTxt('#iala2d-wp-dist', `Varaduras: ${this.groundings}`);
        if (mcText) mcText.textContent = `🏆 ${mission.short} completada · Varaduras: ${this.groundings}`;
        wpBox.style.display = 'flex';
      } else {
        if (mcText) mcText.textContent = `🌊 Libre · Elegir misión`;
        wpBox.style.display = 'none';
      }
    }
  }

  // ── Renderizado 2D Pixel-Art + Carta Náutica SHN ────────────────────────────
  render() {
    const ctx = this.ctx;
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    const c = this.config;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = c.isNight ? '#05111f' : '#0a2f4f';
    ctx.fillRect(0, 0, w, h);

    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Mapa pixel-art pre-renderizado
    const mapImg = c.showShoals ? this.mapCanvasShoals : this.mapCanvasClean;
    ctx.drawImage(mapImg, 0, 0, WORLD_W, WORLD_H);

    // 2. Detalles de Carta Náutica SHN (grilla Lat/Lon, sondajes, calidad de fondo, rosa magnética, flechas de marea)
    this.drawNauticalChartDetails(ctx);

    // 3. Zonas especiales y cascos a pique
    this.drawSpecialZones(ctx);

    // 4. Waypoints de misión
    this.drawMissionWaypoints(ctx);

    // 5. Estela del barco
    for (const wk of this.boat.wake) {
      ctx.fillStyle = `rgba(224, 242, 254, ${wk.life * 0.45})`;
      const s = 4 + (1 - wk.life) * 5;
      ctx.fillRect(Math.round(wk.x - s * 0.5), Math.round(wk.y - s * 0.5), Math.round(s), Math.round(s));
    }

    // 6. Partículas de viento
    if (c.showVectors && this.liveWindSpeed > 1) {
      this.drawWindStreaks(ctx);
    }

    // 7. Boyas IALA B
    for (const buoy of this.buoys) {
      this.drawBuoy(ctx, buoy);
    }

    // 8. Velero
    this.drawBoat(ctx);

    // 9. Capa nocturna / neblina + destellos reales
    if (c.isNight || c.fog) {
      this.drawNightAndFog(ctx, w, h);
    }

    ctx.restore();

    // 10. Minimapa y escala en Millas Náuticas (MN)
    this.drawMinimap(ctx, w, h);

    // 11. Si el modal de carta completa está abierto, actualizarlo en vivo
    if (this.mapModalOpen) {
      this.renderFullMapModal();
    }
  }

  renderFullMapModal() {
    const mc = this.root.querySelector('#iala2d-map-canvas');
    if (!mc) return;
    const g = mc.getContext('2d');
    const mw = mc.width;
    const mh = mc.height;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    g.save();
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, mw, mh);

    // Mapa base pixel-art
    const mapImg = this.config.showShoals ? this.mapCanvasShoals : this.mapCanvasClean;
    g.drawImage(mapImg, 0, 0, mw, mh);

    // Ejes de los canales
    g.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    g.setLineDash([5, 4]);
    g.lineWidth = 1.5;
    for (const ch of ALL_CHANNELS) {
      g.beginPath();
      ch.pts.forEach((pt, i) => i === 0 ? g.moveTo(pt.x * sx, pt.y * sy) : g.lineTo(pt.x * sx, pt.y * sy));
      g.stroke();
    }
    g.setLineDash([]);

    // Nombres de puertos y bancos
    g.font = 'bold 11px monospace';
    g.fillStyle = 'rgba(248, 250, 252, 0.9)';
    g.textAlign = 'left';
    g.fillText('SAN ISIDRO', 12, 355 * sy);
    g.fillText('PTO. OLIVOS', 12, 875 * sy);
    g.fillText('DÁRSENA N.', 12, 1920 * sy);

    if (this.config.showShoals) {
      g.font = 'bold 9px monospace';
      g.fillStyle = 'rgba(254, 240, 138, 0.85)';
      g.textAlign = 'center';
      for (const s of SHOALS) {
        g.fillText(s.name, s.cx * sx, s.cy * sy);
      }
    }

    // Boyas IALA B
    for (const buoy of this.buoys) {
      g.fillStyle = buoy.lightColor;
      g.beginPath();
      g.arc(buoy.x * sx, buoy.y * sy, 3.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      g.lineWidth = 1;
      g.stroke();
    }

    // Waypoint actual pulsante
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 5);
    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (mission && mission.waypoints[this.waypointIndex] && !this.missionDone) {
      const wp = mission.waypoints[this.waypointIndex];
      const wx = wp.x * sx;
      const wy = wp.y * sy;
      g.strokeStyle = `rgba(56, 189, 248, ${0.6 + pulse * 0.4})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(wx, wy, 10 + pulse * 5, 0, Math.PI * 2);
      g.stroke();
      g.font = 'bold 10px monospace';
      g.fillStyle = '#38bdf8';
      g.textAlign = 'center';
      g.fillText(`🎯 ${wp.label}`, wx, wy - 16);
    }

    // Tu posición actual (halo pulsante + flecha de rumbo)
    const bx = this.boat.x * sx;
    const by = this.boat.y * sy;
    g.fillStyle = `rgba(56, 189, 248, ${0.25 + pulse * 0.25})`;
    g.beginPath();
    g.arc(bx, by, 12 + pulse * 6, 0, Math.PI * 2);
    g.fill();

    g.save();
    g.translate(bx, by);
    g.rotate(this.boat.hdg * DEG2RAD);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#0f172a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(6, 7);
    g.lineTo(0, 4);
    g.lineTo(-6, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    // Norte
    g.font = 'bold 12px monospace';
    g.fillStyle = '#38bdf8';
    g.textAlign = 'right';
    g.fillText('N ↑', mw - 12, 20);

    g.restore();
  }

  drawNauticalChartDetails(ctx) {
    const c = this.config;

    // Grilla de meridianos y paralelos (Latitud / Longitud Río de la Plata)
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
    ctx.lineWidth = 1;
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.58)';

    for (let x = 200; x < WORLD_W; x += 400) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke();
      if (c.showChartDetails) {
        const lonMin = (31 - (x / WORLD_W) * 17).toFixed(1);
        ctx.textAlign = 'left';
        ctx.fillText(`58°${lonMin}'W`, x + 5, 22);
        ctx.fillText(`58°${lonMin}'W`, x + 5, WORLD_H - 12);
      }
    }
    for (let y = 200; y < WORLD_H; y += 300) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
      if (c.showChartDetails) {
        const latMin = (26 + (y / WORLD_H) * 11).toFixed(1);
        ctx.textAlign = 'left';
        ctx.fillText(`34°${latMin}'S`, 12, y - 5);
      }
    }

    // Líneas de eje de canal (línea punteada sutil de derrota recomendada)
    if (c.showChartDetails) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 1.5;
      for (const ch of ALL_CHANNELS) {
        ctx.beginPath();
        ch.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Sondajes en metros (al cero de carta, como en cartas SHN)
    if (c.showChartDetails && c.showShoals) {
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      for (const s of this.soundings) {
        const val = s.baseDepth.toFixed(1).replace('.', ',');
        ctx.fillStyle = s.baseDepth < 1.4
          ? 'rgba(254, 240, 138, 0.72)'
          : (s.baseDepth > 3.8 ? 'rgba(186, 230, 253, 0.55)' : 'rgba(203, 213, 225, 0.45)');
        ctx.fillText(val, s.x, s.y);
      }
    }

    // Calidad de fondo (F=Fango, A=Arena, A.F=Arena y Fango, P=Piedra)
    if (c.showChartDetails) {
      ctx.font = 'italic bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.52)';
      for (const b of BOTTOM_LABELS) {
        ctx.fillText(b.code, b.x, b.y);
      }

      // Fondeaderos (⚓)
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
      for (const a of ANCHORAGES) {
        ctx.fillText('⚓', a.x, a.y);
        ctx.font = '10px monospace';
        ctx.fillText(a.name, a.x, a.y + 14);
        ctx.font = 'bold 13px sans-serif';
      }

      // Flechas oficiales de corriente de marea (CON flecos = Creciente, SIN flecos = Bajante!)
      if (Math.abs(c.current) > 0.05) {
        const isFlood = c.current > 0; // Creciente hacia NW (315°)
        const angleRad = (isFlood ? 315 : 135) * DEG2RAD;
        const spots = [
          { x: 2450, y: 1260 },
          { x: 1480, y: 840 },
          { x: 1960, y: 1860 }
        ];
        for (const sp of spots) {
          this.drawTidalArrow(ctx, sp.x, sp.y, angleRad, isFlood, Math.abs(c.current));
        }
      }

      // Rosa de los Vientos náutica con Declinación Magnética (Dm 9° W)
      this.drawChartCompassRose(ctx, 2760, 1400, 95);
    }

    // Etiquetas geográficas principales del Río de la Plata
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.fillText('SAN ISIDRO', 175, 360);
    ctx.fillText('PUERTO OLIVOS', 210, 875);
    ctx.fillText('NÚÑEZ / COSTANERA', 280, 1400);
    ctx.fillText('DÁRSENA NORTE', 310, 1920);

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.fillText('CANAL PRINCIPAL / ACCESO MITRE', 1960, 1285);
    ctx.fillText('CANAL COSTANERO', 770, 565);
    ctx.fillText('RAMAL DÁRSENA NORTE', 1320, 1825);

    if (c.showShoals) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      for (const s of SHOALS) {
        ctx.fillText(s.name.toUpperCase(), s.cx, s.cy + 4);
      }
    }

    ctx.restore();
  }

  // Flecha oficial de corriente de marea (Pregunta 13 del examen PNA!)
  drawTidalArrow(ctx, x, y, angleRad, isFlood, knots) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2;

    // Cuerpo de la flecha (apunta hacia -Y en coords locales)
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(0, -28);
    ctx.stroke();

    // Punta
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(-6, -20);
    ctx.lineTo(6, -20);
    ctx.closePath();
    ctx.fill();

    // Flecos / plumas en la cola SOLO para marea CRECIENTE!
    if (isFlood) {
      for (let fy = 10; fy <= 26; fy += 6) {
        ctx.beginPath();
        ctx.moveTo(0, fy);
        ctx.lineTo(9, fy + 6);
        ctx.moveTo(0, fy);
        ctx.lineTo(-9, fy + 6);
        ctx.stroke();
      }
    }

    ctx.rotate(-angleRad);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.fillText(`${isFlood ? 'Crec.' : 'Baj.'} ${knots.toFixed(1)} kt`, 0, 44);
    ctx.restore();
  }

  // Rosa de los Vientos de carta náutica con Declinación Magnética (Dm 9° W)
  drawChartCompassRose(ctx, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)'; // Magenta náutico clásico de cartas SHN!
    ctx.fillStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1.2;

    // Círculo exterior (Norte Verdadero)
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Círculo interior (Norte Magnético)
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Marcas cada 30° en círculo exterior
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = deg * DEG2RAD;
      ctx.beginPath();
      ctx.moveTo(Math.sin(rad) * (r - 6), -Math.cos(rad) * (r - 6));
      ctx.lineTo(Math.sin(rad) * r, -Math.cos(rad) * r);
      ctx.stroke();
      const lbl = deg === 0 ? 'N' : (deg === 90 ? 'E' : (deg === 180 ? 'S' : (deg === 270 ? 'W' : String(deg))));
      ctx.fillText(lbl, Math.sin(rad) * (r + 12), -Math.cos(rad) * (r + 12));
    }

    // Eje Norte Verdadero (0°)
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.lineTo(0, -r);
    ctx.stroke();

    // Eje Norte Magnético (-9° W)
    const dmRad = -9 * DEG2RAD;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(dmRad) * r * 0.72, -Math.cos(dmRad) * r * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 9px monospace';
    ctx.fillText('Dm 9° W (2026)', 0, 18);
    ctx.restore();
  }

  drawSpecialZones(ctx) {
    // Zonas especiales
    for (const z of SPECIAL_ZONES) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(z.cx, z.cy, z.rx, z.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.07)';
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.name, z.cx, z.cy);
      ctx.restore();
    }

    // Cascos a pique (símbolo oficial de carta náutica)
    if (this.config.showShoals || this.config.showChartDetails) {
      for (const wr of WRECKS) {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Símbolo de casco a pique
        ctx.beginPath();
        ctx.moveTo(wr.x - 14, wr.y); ctx.lineTo(wr.x + 14, wr.y);
        ctx.moveTo(wr.x - 6, wr.y - 6); ctx.lineTo(wr.x - 6, wr.y + 6);
        ctx.moveTo(wr.x, wr.y - 8); ctx.lineTo(wr.x, wr.y + 8);
        ctx.moveTo(wr.x + 6, wr.y - 6); ctx.lineTo(wr.x + 6, wr.y + 6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawMissionWaypoints(ctx) {
    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (!mission || mission.waypoints.length === 0) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.5);
    mission.waypoints.forEach((wp, idx) => {
      if (idx < this.waypointIndex) return;
      const isCurrent = idx === this.waypointIndex;
      ctx.save();
      ctx.strokeStyle = isCurrent
        ? `rgba(56, 189, 248, ${0.55 + pulse * 0.45})`
        : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = isCurrent ? 3 : 1.5;
      ctx.setLineDash(isCurrent ? [8, 5] : [4, 6]);
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, wp.r, 0, Math.PI * 2);
      ctx.stroke();

      if (isCurrent) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.fill();
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`🎯 ${wp.label}`, wp.x, wp.y - wp.r - 8);
      }
      ctx.restore();
    });
  }

  drawWindStreaks(ctx) {
    const downwindRad = (this.liveWindDir + 180) * DEG2RAD;
    const dx = Math.sin(downwindRad);
    const dy = -Math.cos(downwindRad);

    ctx.save();
    ctx.lineWidth = 2;
    for (const p of this.windParticles) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha * (this.config.isNight ? 0.35 : 0.65)})`;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + dx * p.len, p.y + dy * p.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBuoy(ctx, b) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    const isSelected = this.selectedBuoy && this.selectedBuoy.id === b.id;

    ctx.save();
    ctx.translate(x, y);

    if (isSelected) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(-9, 6, 18, 5);

    if (b.type === 'lateral_starboard') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(9, 7); ctx.lineTo(-9, 7); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (b.type === 'lateral_port') {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-8, -10, 16, 17);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-8, -10, 16, 17);
    } else if (b.type === 'safe_water') {
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-9, -8, 6, 15);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-3, -8, 6, 15);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(3, -8, 6, 15);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.strokeRect(-9, -8, 18, 15);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, -14, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'isolated_danger') {
      ctx.fillStyle = '#111827'; ctx.fillRect(-8, -9, 16, 5);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-8, -4, 16, 5);
      ctx.fillStyle = '#111827'; ctx.fillRect(-8, 1, 16, 6);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.strokeRect(-8, -9, 16, 16);
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, -13, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -20, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (b.type === 'special') {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-7, -8, 14, 15);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.4; ctx.strokeRect(-7, -8, 14, 15);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.lineTo(4, -11);
      ctx.moveTo(4, -18); ctx.lineTo(-4, -11);
      ctx.stroke();
    } else if (b.type === 'preferred_starboard') {
      // Verde con franja horizontal roja (cilíndrica)
      ctx.fillStyle = '#16a34a'; ctx.fillRect(-8, -10, 16, 17);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-8, -4, 16, 5);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.3; ctx.strokeRect(-8, -10, 16, 17);
    } else if (b.type === 'preferred_port') {
      // Roja con franja horizontal verde (cónica)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(9, 7); ctx.lineTo(-9, 7); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-6, -3, 12, 5);
      ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(9, 7); ctx.lineTo(-9, 7); ctx.closePath();
      ctx.stroke();
    } else if (b.type.startsWith('cardinal_')) {
      const dir = b.type.split('_')[1];
      if (dir === 'n') {
        ctx.fillStyle = '#111827'; ctx.fillRect(-7, -9, 14, 8);
        ctx.fillStyle = '#facc15'; ctx.fillRect(-7, -1, 14, 8);
      } else if (dir === 's') {
        ctx.fillStyle = '#facc15'; ctx.fillRect(-7, -9, 14, 8);
        ctx.fillStyle = '#111827'; ctx.fillRect(-7, -1, 14, 8);
      } else if (dir === 'e') {
        ctx.fillStyle = '#111827'; ctx.fillRect(-7, -9, 14, 5);
        ctx.fillStyle = '#facc15'; ctx.fillRect(-7, -4, 14, 6);
        ctx.fillStyle = '#111827'; ctx.fillRect(-7, 2, 14, 5);
      } else {
        ctx.fillStyle = '#facc15'; ctx.fillRect(-7, -9, 14, 5);
        ctx.fillStyle = '#111827'; ctx.fillRect(-7, -4, 14, 6);
        ctx.fillStyle = '#facc15'; ctx.fillRect(-7, 2, 14, 5);
      }
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; ctx.strokeRect(-7, -9, 14, 16);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 0.9;
      const drawTri = (cy, up) => {
        ctx.beginPath();
        if (up) {
          ctx.moveTo(0, cy - 4); ctx.lineTo(4.5, cy + 2); ctx.lineTo(-4.5, cy + 2);
        } else {
          ctx.moveTo(0, cy + 4); ctx.lineTo(4.5, cy - 2); ctx.lineTo(-4.5, cy - 2);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      };
      if (dir === 'n') { drawTri(-14, true); drawTri(-21, true); }
      else if (dir === 's') { drawTri(-14, false); drawTri(-21, false); }
      else if (dir === 'e') { drawTri(-14, false); drawTri(-21, true); }
      else { drawTri(-14, true); drawTri(-21, false); }
    }

    const lit = evalLightRhythm(b.rhythm, this.elapsed);
    if (lit > 0.5) {
      ctx.fillStyle = b.lightColor;
      ctx.beginPath();
      ctx.arc(0, -12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.config.showLabels) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const tw = Math.max(30, b.shortLabel.length * 7 + 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-tw * 0.5, 10, tw, 13);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(b.shortLabel, 0, 20);
    }

    ctx.restore();
  }

  drawBoat(ctx) {
    const b = this.boat;
    const c = this.config;

    ctx.save();
    ctx.translate(b.x, b.y);

    if (c.showVectors && b.sog > 0.3) {
      const cogRad = b.cog * DEG2RAD;
      const len = 34 + b.sog * 6;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(cogRad) * len, -Math.cos(cogRad) * len);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(b.hdg * DEG2RAD);

    // Casco pixel-art
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(10, -8, 8, 16);
    ctx.lineTo(-8, 16);
    ctx.quadraticCurveTo(-10, -8, 0, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-5, -6, 10, 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 6, 8, 8);

    // Bandas Babor (Roja) y Estribor (Verde)
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-8, -10, 2.5, 5);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(5.5, -10, 2.5, 5);

    if (c.propulsion === 'sail') {
      const twa = angleDiffDeg(b.hdg, this.liveWindDir);
      const side = twa >= 0 ? -1 : 1;
      const boomAngle = side * (0.12 + c.sailTrim * 1.15);
      const flutter = b.luffing ? Math.sin(this.elapsed * 26) * 0.16 : 0;

      ctx.save();
      ctx.translate(0, -4);
      ctx.rotate(boomAngle + flutter);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 20);
      ctx.stroke();

      ctx.fillStyle = b.luffing ? 'rgba(251, 191, 36, 0.78)' : 'rgba(248, 250, 252, 0.94)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * (b.luffing ? 2 : 7), 10, 0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-4, -9, 8, 9);
    }

    ctx.restore();
  }

  drawNightAndFog(ctx, viewW, viewH) {
    const c = this.config;
    const b = this.boat;

    const halfW = (viewW * 0.65) / this.camera.zoom;
    const halfH = (viewH * 0.65) / this.camera.zoom;
    const minX = this.camera.x - halfW;
    const minY = this.camera.y - halfH;

    if (c.isNight) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.74)';
      ctx.fillRect(minX, minY, halfW * 2, halfH * 2);
    }

    if (c.fog) {
      const grad = ctx.createRadialGradient(b.x, b.y, 110, b.x, b.y, 350);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0)');
      grad.addColorStop(1, c.isNight ? 'rgba(15, 23, 42, 0.92)' : 'rgba(203, 213, 225, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(minX, minY, halfW * 2, halfH * 2);
    }

    if (c.isNight) {
      for (const buoy of this.buoys) {
        const lit = evalLightRhythm(buoy.rhythm, this.elapsed);
        if (lit > 0.5) {
          const dist = Math.hypot(buoy.x - b.x, buoy.y - b.y);
          if (c.fog && dist > 380) continue;

          const glow = ctx.createRadialGradient(buoy.x, buoy.y - 10, 2, buoy.x, buoy.y - 10, 34);
          glow.addColorStop(0, buoy.lightColor);
          glow.addColorStop(0.35, buoy.lightColor + '99');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(buoy.x, buoy.y - 10, 34, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.hdg * DEG2RAD);
      const drawNavGlow = (gx, gy, col) => {
        const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, 18);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(gx, gy, 18, 0, Math.PI * 2); ctx.fill();
      };
      drawNavGlow(-8, -9, 'rgba(239, 68, 68, 0.85)');
      drawNavGlow(8, -9, 'rgba(34, 197, 94, 0.85)');
      drawNavGlow(0, 16, 'rgba(248, 250, 252, 0.75)');
      ctx.restore();
    }
  }

  drawMinimap(ctx, w, h) {
    if (w < 640) return;
    const mw = 176;
    const mh = 124;
    const mx = w - mw - 16;
    const my = h - mh - 74;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
    ctx.strokeRect(mx - 3, my - 3, mw + 6, mh + 6);

    const mapImg = this.config.showShoals ? this.mapCanvasShoals : this.mapCanvasClean;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mapImg, mx, my, mw, mh);

    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    for (const buoy of this.buoys) {
      ctx.fillStyle = buoy.lightColor;
      ctx.fillRect(mx + buoy.x * sx - 1.5, my + buoy.y * sy - 1.5, 3, 3);
    }

    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (mission && mission.waypoints[this.waypointIndex] && !this.missionDone) {
      const wp = mission.waypoints[this.waypointIndex];
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + wp.x * sx, my + wp.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + this.boat.x * sx, my + this.boat.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText('N ↑', mx + 5, my + 12);

    // Barra de escala en Millas Náuticas (0.5 MN) debajo del minimapa
    const barPx = 52;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(mx - 3, my - 22, mw + 6, 17);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx + 6, my - 11);
    ctx.lineTo(mx + 6 + barPx, my - 11);
    ctx.moveTo(mx + 6, my - 15);
    ctx.lineTo(mx + 6, my - 8);
    ctx.moveTo(mx + 6 + barPx, my - 15);
    ctx.lineTo(mx + 6 + barPx, my - 8);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '9px monospace';
    ctx.fillText('0.5 MN · SHN H-118', mx + 64, my - 9);

    ctx.restore();
  }
}

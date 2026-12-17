// ══════════════════════════════════════════════════════════════════════════════
// IalaGame2D.js — Simulador 2D Pixel-Art del Río de la Plata (Balizamiento IALA B)
// Vista superior interactiva con boyas IALA Región B (día y noche con ritmos
// reales de luz), cartas batimétricas, misiones y física de viento/deriva.
// ══════════════════════════════════════════════════════════════════════════════

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normalizeDeg(d) {
  return ((d % 360) + 360) % 360;
}

function angleDiffDeg(a, b) {
  let d = ((b - a + 540) % 360) - 180;
  return d;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ── Definición del Mapa del Río de la Plata (2200 x 1500 px mundo) ────────────
const WORLD_W = 2200;
const WORLD_H = 1500;
const PIXEL_TILE = 16; // Tamaño de celda pixel-art para el mapa de fondo

// Polígonos / zonas de batimetría y costa (Norte = arriba = Y menor)
// Costa argentina a la izquierda/oeste (X bajo), río abierto al este (X alto)
function getCoastX(y) {
  // Línea de costa estilizada de Zona Norte (San Isidro -> Olivos -> Núñez -> Costanera)
  const t = y / WORLD_H;
  let x = 230 + Math.sin(t * Math.PI * 2.1) * 55 + t * 140;
  // Bahía / entrada de Puerto Olivos alrededor de y = 300..440
  if (y > 260 && y < 440) {
    const bay = Math.sin(((y - 260) / 180) * Math.PI);
    x -= bay * 125;
  }
  return x;
}

// Escolleras de Puerto Olivos (protegen la boca del puerto)
const BREAKWATERS = [
  { x1: 165, y1: 270, x2: 330, y2: 295, w: 18 }, // Escollera Norte
  { x1: 175, y1: 425, x2: 345, y2: 395, w: 18 }  // Escollera Sur
];

// Canal de Acceso (eje central desde Recalada en SE hasta Puerto Olivos en NW)
const CHANNEL_POINTS = [
  { x: 250, y: 345 },   // Boca Puerto Olivos
  { x: 520, y: 390 },
  { x: 840, y: 500 },
  { x: 1180, y: 690 },
  { x: 1520, y: 920 },
  { x: 1860, y: 1140 }  // Boya de Recalada / Aguas Seguras
];

// Bancos de arena / bajos (elipses)
const SHOALS = [
  // Banco Playa Honda (NE)
  { name: 'Banco Playa Honda', cx: 1420, cy: 310, rx: 320, ry: 170, minDepth: 0.45 },
  // Banco del Medio (protegido por las 4 boyas cardinales!)
  { name: 'Banco del Medio', cx: 1120, cy: 1080, rx: 145, ry: 115, minDepth: 0.35 },
  // Bajo costero sur (frente a Costanera)
  { name: 'Bajo Costero Sur', cx: 580, cy: 1180, rx: 190, ry: 130, minDepth: 0.55 },
  // Bajo Norte del Canal
  { name: 'Banco Norte Canal', cx: 790, cy: 230, rx: 185, ry: 95, minDepth: 0.55 }
];

// Casco a pique / obstáculo puntual (marcado por Peligro Aislado)
const WRECKS = [
  { name: 'Casco a Pique', x: 1620, y: 640, r: 28 }
];

// Zona especial (regata / cables submarinos)
const SPECIAL_ZONE = { cx: 1870, cy: 460, rx: 130, ry: 95 };

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function getChannelDist(x, y) {
  let minD = Infinity;
  for (let i = 0; i < CHANNEL_POINTS.length - 1; i++) {
    const a = CHANNEL_POINTS[i];
    const b = CHANNEL_POINTS[i + 1];
    const d = distToSegment(x, y, a.x, a.y, b.x, b.y);
    if (d < minD) minD = d;
  }
  return minD;
}

// Profundidad base de carta (al cero de marea) en metros
function getBaseDepth(x, y) {
  // Escolleras
  for (const bw of BREAKWATERS) {
    if (distToSegment(x, y, bw.x1, bw.y1, bw.x2, bw.y2) < bw.w) {
      return -2.0;
    }
  }
  // Tierra firme (costa argentina)
  const coastX = getCoastX(y);
  if (x < coastX) {
    return -2.0;
  }

  // Casco a pique
  for (const w of WRECKS) {
    if (Math.hypot(x - w.x, y - w.y) < w.r) {
      return 0.2;
    }
  }

  // Profundidad general del río (aumenta suavemente alejándose de la costa)
  const distCoast = x - coastX;
  let depth = 1.15 + Math.min(distCoast / 190, 1) * 1.85; // 1.15m cerca costa -> 3.0m río abierto

  // Bajos / bancos de arena
  for (const s of SHOALS) {
    const nx = (x - s.cx) / s.rx;
    const ny = (y - s.cy) / s.ry;
    const d = Math.hypot(nx, ny);
    if (d < 1.25) {
      const k = clamp((1.25 - d) / 1.25, 0, 1);
      const shoalD = s.minDepth + (1 - k) * 1.4;
      depth = Math.min(depth, shoalD);
    }
  }

  // Canal dragado (siempre más profundo dentro del veril)
  const chDist = getChannelDist(x, y);
  const channelHalfW = 78;
  if (chDist < channelHalfW + 35) {
    const k = clamp(1 - Math.max(0, chDist - channelHalfW) / 35, 0, 1);
    const chDepth = 4.8 * k + depth * (1 - k);
    depth = Math.max(depth, chDepth);
  }

  // Dársena interior de Puerto Olivos
  if (x >= coastX && x < 340 && y > 285 && y < 405) {
    depth = Math.max(depth, 3.4);
  }

  return depth;
}

// ── Ritmos de Luz IALA Reales (devuelve 0..1 intensidad según tiempo en s) ────
function evalLightRhythm(rhythm, t) {
  switch (rhythm) {
    case 'Fl_4s': {
      // Destello simple cada 4s (0.7s encendido)
      const p = t % 4.0;
      return p < 0.7 ? 1 : 0;
    }
    case 'Iso_4s': {
      // Isofásica: 2s luz, 2s oscuridad
      return (t % 4.0) < 2.0 ? 1 : 0;
    }
    case 'Fl2_5s': {
      // Peligro Aislado: 2 destellos blancos cada 5s
      const p = t % 5.0;
      return (p < 0.45) || (p >= 0.9 && p < 1.35) ? 1 : 0;
    }
    case 'Q_N': {
      // Cardinal Norte: destellos rápidos continuos (Q)
      return (t % 0.8) < 0.35 ? 1 : 0;
    }
    case 'Q3_10s': {
      // Cardinal Este: 3 destellos rápidos cada 10s
      const p = t % 6.0; // levemente acelerado para mejor lectura en juego
      for (let i = 0; i < 3; i++) {
        if (p >= i * 0.65 && p < i * 0.65 + 0.3) return 1;
      }
      return 0;
    }
    case 'Q6_LFl_15s': {
      // Cardinal Sur: 6 destellos rápidos + 1 largo
      const p = t % 8.5;
      for (let i = 0; i < 6; i++) {
        if (p >= i * 0.55 && p < i * 0.55 + 0.25) return 1;
      }
      if (p >= 3.5 && p < 5.0) return 1; // destello largo
      return 0;
    }
    case 'Q9_15s': {
      // Cardinal Oeste: 9 destellos rápidos
      const p = t % 8.0;
      for (let i = 0; i < 9; i++) {
        if (p >= i * 0.52 && p < i * 0.52 + 0.24) return 1;
      }
      return 0;
    }
    case 'Fl2p1_8s': {
      // Bifurcación: grupo de 2 + 1 destellos
      const p = t % 6.5;
      return (p < 0.4) || (p >= 0.8 && p < 1.2) || (p >= 2.0 && p < 2.4) ? 1 : 0;
    }
    default:
      return (t % 3.0) < 0.6 ? 1 : 0;
  }
}

// ── Generación de Boyas IALA Región B en el Mapa ──────────────────────────────
function buildBuoys() {
  const buoys = [];

  // 1. Boya de Recalada / Aguas Seguras (inicio del canal desde el SE)
  buoys.push({
    id: 'recalada',
    type: 'safe_water',
    label: 'RECALADA',
    shortLabel: 'RW',
    x: 1930,
    y: 1185,
    lightColor: '#ffffff',
    rhythm: 'Iso_4s',
    rhythmText: 'Iso W 4s (Blanca isofásica)',
    topmark: '1 esfera roja',
    rule: 'Marca de Aguas Seguras / Recalada: indica aguas navegables alrededor y el inicio del canal de acceso.',
    tip: 'Franjas verticales rojas y blancas. Entrando hacia puerto desde aquí, dejá las ROJAS a estribor y las VERDES a babor.'
  });

  // 2. Pares de Boyas Laterales del Canal (IALA B: entrando hacia NW -> Estribor = NE = ROJA PAR, Babor = SW = VERDE IMPAR)
  const channelPairs = [
    { t: 0.16, numPort: 9, numStbd: 10 },
    { t: 0.34, numPort: 7, numStbd: 8 },
    { t: 0.52, numPort: 5, numStbd: 6 },
    { t: 0.70, numPort: 3, numStbd: 4 },
    { t: 0.88, numPort: 1, numStbd: 2 }
  ];

  // Helper para interpolar a lo largo de CHANNEL_POINTS
  function sampleChannel(t) {
    // t=0 es boca puerto, t=1 es recalada
    const segs = CHANNEL_POINTS.length - 1;
    const f = clamp(t, 0, 1) * segs;
    const idx = Math.min(Math.floor(f), segs - 1);
    const local = f - idx;
    const a = CHANNEL_POINTS[idx];
    const b = CHANNEL_POINTS[idx + 1];
    const x = a.x + (b.x - a.x) * local;
    const y = a.y + (b.y - a.y) * local;
    // Dirección ENTRANDO a puerto es de b -> a
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const len = Math.hypot(dx, dy) || 1;
    // Vector normal a ESTRIBOR (derecha de vector dirección (dx, dy) en pantalla Y-abajo): (dy, -dx)
    const stbdX = dy / len;
    const stbdY = -dx / len;
    return { x, y, stbdX, stbdY };
  }

  const offset = 84;
  channelPairs.forEach(p => {
    const s = sampleChannel(p.t);
    // Estribor entrando = ROJA (cónica, par)
    buoys.push({
      id: `stbd_${p.numStbd}`,
      type: 'lateral_starboard',
      label: `Veril Estribor Nº ${p.numStbd}`,
      shortLabel: `R${p.numStbd}`,
      x: Math.round(s.x + s.stbdX * offset),
      y: Math.round(s.y + s.stbdY * offset),
      lightColor: '#ff3b3b',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl R 4s (Destellos rojos)',
      topmark: 'Cono rojo (vértice arriba) · Par',
      rule: 'IALA Región B: Boya lateral de ESTRIBOR al entrar de río/mar a puerto. Se deja por tu derecha al entrar (y por tu izquierda al salir).',
      tip: 'Regla de oro IALA B: "Rojo a estRibor entrando a pueRto" (números pares, marca cónica).'
    });

    // Babor entrando = VERDE (cilíndrica, impar)
    buoys.push({
      id: `port_${p.numPort}`,
      type: 'lateral_port',
      label: `Veril Babor Nº ${p.numPort}`,
      shortLabel: `V${p.numPort}`,
      x: Math.round(s.x - s.stbdX * offset),
      y: Math.round(s.y - s.stbdY * offset),
      lightColor: '#22c55e',
      rhythm: 'Fl_4s',
      rhythmText: 'Fl G 4s (Destellos verdes)',
      topmark: 'Cilindro verde · Impar',
      rule: 'IALA Región B: Boya lateral de BABOR al entrar de río/mar a puerto. Se deja por tu izquierda al entrar (y por tu derecha al salir).',
      tip: 'En IALA B las boyas verdes son cilíndricas y llevan numeración impar.'
    });
  });

  // 3. Cuatro Boyas Cardinales rodeando el Banco del Medio (cx: 1120, cy: 1080)
  buoys.push({
    id: 'card_n',
    type: 'cardinal_n',
    label: 'Cardinal NORTE',
    shortLabel: 'CN',
    x: 1120,
    y: 920,
    lightColor: '#ffffff',
    rhythm: 'Q_N',
    rhythmText: 'Q W (Destellos blancos continuos)',
    topmark: '2 conos negros ▲▲ (ambos arriba)',
    rule: 'Marca Cardinal NORTE: las aguas navegables están al NORTE (arriba) de la boya. ¡Pasá al Norte de ella!',
    tip: 'Negra arriba / Amarilla abajo. Conos apuntando al Norte. Luz blanca rápida ininterrumpida (como las 12 del reloj).'
  });

  buoys.push({
    id: 'card_e',
    type: 'cardinal_e',
    label: 'Cardinal ESTE',
    shortLabel: 'CE',
    x: 1310,
    y: 1080,
    lightColor: '#ffffff',
    rhythm: 'Q3_10s',
    rhythmText: 'Q(3) W 10s (3 destellos blancos)',
    topmark: '2 conos negros ◆ (base con base)',
    rule: 'Marca Cardinal ESTE: las aguas navegables están al ESTE (derecha) de la boya. ¡Pasá al Este de ella!',
    tip: 'Negra-Amarilla-Negra. Conos formando un rombo (como un huevo: Este). 3 destellos = las 3 del reloj.'
  });

  buoys.push({
    id: 'card_s',
    type: 'cardinal_s',
    label: 'Cardinal SUR',
    shortLabel: 'CS',
    x: 1120,
    y: 1240,
    lightColor: '#ffffff',
    rhythm: 'Q6_LFl_15s',
    rhythmText: 'Q(6)+LFl W 15s (6 cortos + 1 largo)',
    topmark: '2 conos negros ▼▼ (ambos abajo)',
    rule: 'Marca Cardinal SUR: las aguas navegables están al SUR (abajo) de la boya. ¡Pasá al Sur de ella!',
    tip: 'Amarilla arriba / Negra abajo. Conos apuntando al Sur. 6 destellos + 1 largo = las 6 del reloj.'
  });

  buoys.push({
    id: 'card_w',
    type: 'cardinal_w',
    label: 'Cardinal OESTE',
    shortLabel: 'CW',
    x: 930,
    y: 1080,
    lightColor: '#ffffff',
    rhythm: 'Q9_15s',
    rhythmText: 'Q(9) W 15s (9 destellos blancos)',
    topmark: '2 conos negros ⧗ (punta con punta)',
    rule: 'Marca Cardinal OESTE: las aguas navegables están al OESTE (izquierda) de la boya. ¡Pasá al Oeste de ella!',
    tip: 'Amarilla-Negra-Amarilla. Conos como copa de vino (W = Wine / West). 9 destellos = las 9 del reloj.'
  });

  // 4. Cardinal Sur adicional protegiendo el borde sur de Banco Playa Honda
  buoys.push({
    id: 'card_s_honda',
    type: 'cardinal_s',
    label: 'Cardinal SUR (Playa Honda)',
    shortLabel: 'CS',
    x: 1420,
    y: 525,
    lightColor: '#ffffff',
    rhythm: 'Q6_LFl_15s',
    rhythmText: 'Q(6)+LFl W 15s (6 cortos + 1 largo)',
    topmark: '2 conos negros ▼▼',
    rule: 'Protege el veríl sur del Banco Playa Honda. Mantenete siempre al SUR de esta boya para no varar.',
    tip: 'Si navegás al 270° (Oeste) y la ves por proa, debés caer a BABOR (hacia el Sur).'
  });

  // 5. Peligro Aislado (sobre el casco a pique)
  buoys.push({
    id: 'peligro_1',
    type: 'isolated_danger',
    label: 'Peligro Aislado',
    shortLabel: 'PA',
    x: 1620,
    y: 640,
    lightColor: '#ffffff',
    rhythm: 'Fl2_5s',
    rhythmText: 'Fl(2) W 5s (Grupo de 2 destellos blancos)',
    topmark: '2 esferas negras ●●',
    rule: 'Peligro Aislado: colocada justo sobre un peligro puntual (casco a pique / piedra) rodeado de aguas navegables. Dale buen resguardo.',
    tip: 'Negra con franja horizontal roja y 2 esferas negras arriba. Luz blanca de 2 destellos.'
  });

  // 6. Señales Especiales (zona de regata / cables)
  buoys.push({
    id: 'esp_1',
    type: 'special',
    label: 'Señal Especial (Zona Regata)',
    shortLabel: 'ES',
    x: 1760,
    y: 430,
    lightColor: '#facc15',
    rhythm: 'Fl_4s',
    rhythmText: 'Fl Y 4s (Destellos amarillos)',
    topmark: 'Aspa / Cruz amarilla (X)',
    rule: 'Señal Especial: delimita un área especial indicada en la carta (zona de regata, cables submarinos, área de ejercicios o boya oceanográfica).',
    tip: 'Siempre amarilla, con marca de tope en X amarilla y luz amarilla.'
  });

  buoys.push({
    id: 'esp_2',
    type: 'special',
    label: 'Señal Especial (Cables)',
    shortLabel: 'ES',
    x: 1960,
    y: 510,
    lightColor: '#facc15',
    rhythm: 'Fl_4s',
    rhythmText: 'Fl Y 4s (Destellos amarillos)',
    topmark: 'Aspa / Cruz amarilla (X)',
    rule: 'Señal Especial amarilla: zona de fondeo prohibido por cables submarinos o área especial.',
    tip: 'No indica canal lateral; consultá siempre la carta náutica.'
  });

  // 7. Bifurcación (Canal Preferido a Estribor entrando -> Verde con franja Roja)
  buoys.push({
    id: 'bif_1',
    type: 'preferred_starboard',
    label: 'Bifurcación (Canal pref. a Estribor)',
    shortLabel: 'BF',
    x: 1460,
    y: 1015,
    lightColor: '#22c55e',
    rhythm: 'Fl2p1_8s',
    rhythmText: 'Fl(2+1) G 8s (2+1 destellos verdes)',
    topmark: 'Cilindro verde (franja roja)',
    rule: 'Bifurcación en IALA B: cuerpo verde con franja horizontal roja indica que el canal principal está a ESTRIBOR (dejando esta boya por babor, como una verde).',
    tip: 'El color predominante (verde) te dice por qué banda dejarla para tomar el canal preferido.'
  });

  return buoys;
}

// ── Misiones Educativas ───────────────────────────────────────────────────────
const MISSIONS = [
  {
    id: 'free',
    title: '🌊 Navegación Libre',
    short: 'Libre',
    desc: 'Explorá el Río de la Plata con total libertad. Tocá cualquier boya para ver su ficha IALA B y probá distintos vientos, corrientes y mareas.',
    start: { x: 1820, y: 1120, hdg: 300 },
    env: null, // No sobreescribe ajustes del usuario
    waypoints: []
  },
  {
    id: 'm1_channel',
    title: '🔴🟢 Misión 1 · Entrando a Puerto (IALA B)',
    short: 'M1: Canal',
    desc: 'Partiendo desde la Boya de Recalada, ingresá a Puerto Olivos dejando las boyas ROJAS a estribor y las VERDES a babor sin varar.',
    start: { x: 1870, y: 1145, hdg: 302 },
    env: { isNight: false, fog: false, showLabels: true, showShoals: true, windSpeed: 10, windDir: 110, current: 0, tide: 0.2 },
    waypoints: [
      { x: 1500, y: 905, r: 78, label: 'Par 1-2' },
      { x: 1160, y: 680, r: 78, label: 'Par 5-6' },
      { x: 660, y: 440, r: 78, label: 'Par 9-10' },
      { x: 255, y: 345, r: 65, label: '⚓ Puerto Olivos' }
    ]
  },
  {
    id: 'm2_cardinals',
    title: '🧭 Misión 2 · Campo de Cardinales y Peligro',
    short: 'M2: Cardinales',
    desc: 'Rodeá el Banco del Medio respetando las boyas Cardinales (Sur → Oeste → Norte) y esquivá el Peligro Aislado hasta llegar al Norte del canal.',
    start: { x: 1450, y: 1260, hdg: 270 },
    env: { isNight: false, fog: false, showLabels: true, showShoals: false, windSpeed: 12, windDir: 60, current: 0.4, tide: 0.0 },
    waypoints: [
      { x: 1120, y: 1325, r: 75, label: 'Al Sur de Cardinal Sur' },
      { x: 830, y: 1080, r: 75, label: 'Al Oeste de Cardinal Oeste' },
      { x: 1120, y: 840, r: 75, label: 'Al Norte de Cardinal Norte' },
      { x: 1480, y: 690, r: 75, label: 'Resguardo Peligro Aislado' }
    ]
  },
  {
    id: 'm3_night',
    title: '🌙 Misión 3 · Navegación Nocturna (Ritmos)',
    short: 'M3: Noche',
    desc: '¡Cayó la noche! Sin etiquetas visibles, identificá las boyas solo por sus destellos reales (Iso W, Fl R/G, Q(6)+LFl) y llegá a la boca del puerto.',
    start: { x: 1620, y: 985, hdg: 304 },
    env: { isNight: true, fog: false, showLabels: false, showShoals: false, windSpeed: 8, windDir: 140, current: 0, tide: 0.1 },
    waypoints: [
      { x: 1180, y: 690, r: 82, label: 'Mitad del Canal' },
      { x: 540, y: 395, r: 80, label: 'Acceso Puerto' },
      { x: 255, y: 345, r: 65, label: '⚓ Puerto Olivos' }
    ]
  },
  {
    id: 'm4_sudestada',
    title: '💨 Misión 4 · Vela con Sudestada y Abatimiento',
    short: 'M4: Vela SE',
    desc: 'A pura VELA con Sudestada (20 kt SE), rachas y corriente creciente. Salí de Puerto Olivos hacia la Boya de Recalada bordejeando (ceñida) sin varar.',
    start: { x: 350, y: 365, hdg: 115 },
    env: { propulsion: 'sail', isNight: false, fog: false, showLabels: true, showShoals: true, windSpeed: 20, windDir: 135, gusts: 45, leewayFactor: 1.2, current: 1.0, tide: 0.4 },
    waypoints: [
      { x: 840, y: 500, r: 88, label: 'Canal Medio' },
      { x: 1360, y: 810, r: 90, label: 'Salida Canal' },
      { x: 1860, y: 1140, r: 85, label: 'Boya de Recalada' }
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

    // Estado configurable de viento y condiciones
    this.config = {
      propulsion: 'sail', // 'sail' | 'motor'
      autoTrim: true,
      sailTrim: 0.5,      // 0 = cazada a tope, 1 = filada a tope
      windDir: 120,       // Grados desde donde viene el viento (0=N, 90=E, 180=S, 270=W)
      windSpeed: 14,      // Nudos (TWS)
      gusts: 20,          // % variabilidad
      leewayFactor: 1.0,  // Multiplicador abatimiento (0..2)
      current: 0.3,       // Nudos (+ creciente hacia NW, - bajante hacia SE)
      tide: 0.2,          // Metros sobre el cero (-0.6 .. +1.2)
      isNight: false,
      fog: false,
      showVectors: true,
      showLabels: true,
      showShoals: true
    };

    // Estado dinámico del viento con rachas
    this.liveWindDir = this.config.windDir;
    this.liveWindSpeed = this.config.windSpeed;

    // Estado del barco
    this.boat = {
      x: 1820,
      y: 1120,
      hdg: 300,       // Rumbo proa en grados (0=N, 90=E, 180=S, 270=W)
      speed: 0,       // Nudos a través del agua
      sog: 0,         // Velocidad sobre el fondo (nudos)
      cog: 300,       // Rumbo efectivo sobre el fondo
      throttle: 0.55, // 0..1 en modo motor (o -0.3 marcha atrás)
      rudder: 0,      // -1 babor .. +1 estribor
      heel: 0,        // Escora visual (-1..1)
      luffing: false,
      pointOfSail: 'Través',
      depth: 3.5,
      draft: 1.4,
      grounded: false,
      groundedTimer: 0,
      lastSafeX: 1820,
      lastSafeY: 1120,
      wake: []
    };

    // Cámara
    this.camera = {
      x: this.boat.x,
      y: this.boat.y,
      zoom: 1.0
    };

    // Partículas de viento
    this.windParticles = [];
    for (let i = 0; i < 65; i++) {
      this.windParticles.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        len: 18 + Math.random() * 26,
        alpha: 0.2 + Math.random() * 0.4
      });
    }

    // Inputs teclado y táctil
    this.keys = {};
    this.touch = { left: false, right: false, up: false, down: false };

    // Canvas pre-renderizado del mapa pixel-art (con y sin bajos)
    this.mapCanvasShoals = null;
    this.mapCanvasClean = null;
    this.buildPixelMaps();

    // DOM raíz
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.createDOM();
    this.bindEvents();
    this.loadMission('free');
  }

  // ── Pre-renderizado Pixel-Art del Río de la Plata ───────────────────────────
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

          // Ruido determinista sutil para textura pixel-art
          const hash = Math.sin(col * 12.9898 + r * 78.233) * 43758.5453;
          const n = hash - Math.floor(hash);

          let color;
          if (d < -1.0) {
            // Escolleras o tierra
            const coastX = getCoastX(wy);
            if (wx >= coastX - 2) {
              // Escollera de piedra
              color = n > 0.5 ? '#64748b' : '#475569';
            } else if (coastX - wx < 22) {
              // Playa / ribera
              color = n > 0.5 ? '#d4b483' : '#c2a06c';
            } else if (coastX - wx < 70) {
              // Costa verde / parques (Vicente López / San Isidro)
              color = n > 0.65 ? '#2d6a4f' : (n > 0.3 ? '#3a7d5c' : '#245840');
            } else {
              // Trama urbana pixelada
              color = ((col + r) % 3 === 0) ? '#334155' : (n > 0.5 ? '#3b4a62' : '#2c3a4f');
            }
          } else {
            // Agua
            const effD = showShoals ? d : Math.max(d, 2.2);
            if (effD < 0.85) {
              // Banco muy playo (arena visible)
              color = n > 0.5 ? '#b59a63' : '#a88c55';
            } else if (effD < 1.35) {
              // Bajo peligroso (ocre verdoso)
              color = n > 0.5 ? '#5c8c82' : '#517e76';
            } else if (effD < 2.2) {
              // Agua media costera
              color = n > 0.55 ? '#226587' : '#1e5b7a';
            } else if (effD < 3.6) {
              // Río abierto navegable
              color = n > 0.6 ? '#144c72' : '#124568';
            } else {
              // Canal dragado profundo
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

  // ── Creación del DOM (Overlay completo sobre el área del simulador) ─────────
  createDOM() {
    this.root = document.createElement('div');
    this.root.id = 'iala-game-2d-root';
    this.root.className = 'iala2d-root';
    this.root.style.display = 'none';

    this.root.innerHTML = `
      <canvas id="iala2d-canvas" class="iala2d-canvas"></canvas>

      <!-- Barra superior de Misiones y Acciones rápidas -->
      <div class="iala2d-topbar">
        <div class="iala2d-mission-pills" id="iala2d-mission-pills">
          ${MISSIONS.map(m => `
            <button class="iala2d-pill ${m.id === 'free' ? 'active' : ''}" data-mission="${m.id}" title="${m.title}">${m.short}</button>
          `).join('')}
        </div>

        <div class="iala2d-top-actions">
          <button class="iala2d-icon-btn active" id="iala2d-btn-prop" title="Cambiar entre Vela y Motor (M)">⛵ Vela</button>
          <button class="iala2d-icon-btn" id="iala2d-btn-night" title="Alternar Día / Noche (N)">☀️ Día</button>
          <button class="iala2d-icon-btn" id="iala2d-btn-cfg" title="Configurar Viento, Corriente y Marea">⚙️ Viento y Río</button>
          <button class="iala2d-icon-btn" id="iala2d-btn-reset" title="Reiniciar posición">🔄</button>
        </div>
      </div>

      <!-- Banner de Objetivo de Misión -->
      <div class="iala2d-mission-banner" id="iala2d-mission-banner">
        <div class="iala2d-mb-title" id="iala2d-mb-title">🌊 Navegación Libre</div>
        <div class="iala2d-mb-desc" id="iala2d-mb-desc"></div>
      </div>

      <!-- Panel de Instrumentos (Compás, Viento, Sonda, Velocidad) -->
      <div class="iala2d-instruments" id="iala2d-instruments">
        <div class="iala2d-inst-item">
          <span class="iala2d-inst-lbl">RUMBO</span>
          <span class="iala2d-inst-val" id="iala2d-val-hdg">300°</span>
        </div>
        <div class="iala2d-inst-item">
          <span class="iala2d-inst-lbl">SOG</span>
          <span class="iala2d-inst-val" id="iala2d-val-sog">0.0 kt</span>
        </div>
        <div class="iala2d-inst-item" id="iala2d-inst-depth">
          <span class="iala2d-inst-lbl">SONDA</span>
          <span class="iala2d-inst-val" id="iala2d-val-depth">3.5 m</span>
        </div>
        <div class="iala2d-inst-item">
          <span class="iala2d-inst-lbl">VIENTO</span>
          <span class="iala2d-inst-val" id="iala2d-val-wind">14 kt SE</span>
        </div>
        <div class="iala2d-inst-item iala2d-inst-wide">
          <span class="iala2d-inst-lbl">AMURA / ESTADO</span>
          <span class="iala2d-inst-val" id="iala2d-val-pos">Través</span>
        </div>
      </div>

      <!-- Panel Configurable de Viento, Corriente, Marea y Ayudas -->
      <aside class="iala2d-config-panel" id="iala2d-config-panel">
        <div class="iala2d-cfg-header">
          <span>⚙️ Condiciones · Viento y Río</span>
          <button class="iala2d-cfg-close" id="iala2d-cfg-close" aria-label="Cerrar panel">✕</button>
        </div>

        <div class="iala2d-cfg-body">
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
            <label>Intensidad Viento (TWS) <strong id="iala2d-lbl-wspd">14 kt</strong></label>
            <input type="range" id="iala2d-sl-wspd" min="0" max="35" step="1" value="14" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Rachas y Roles <strong id="iala2d-lbl-gusts">20%</strong></label>
            <input type="range" id="iala2d-sl-gusts" min="0" max="100" step="5" value="20" />
          </div>

          <div class="iala2d-cfg-row">
            <label>Abatimiento (Leeway) <strong id="iala2d-lbl-leeway">1.0x</strong></label>
            <input type="range" id="iala2d-sl-leeway" min="0" max="2" step="0.2" value="1.0" />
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

      <!-- Inspector de Boya (al tocar/hacer clic en cualquier boya) -->
      <div class="iala2d-buoy-popup" id="iala2d-buoy-popup" style="display:none;">
        <div class="iala2d-bp-header">
          <span id="iala2d-bp-title">Boya IALA B</span>
          <button id="iala2d-bp-close" aria-label="Cerrar ficha">✕</button>
        </div>
        <div class="iala2d-bp-meta" id="iala2d-bp-meta"></div>
        <p class="iala2d-bp-rule" id="iala2d-bp-rule"></p>
        <div class="iala2d-bp-tip" id="iala2d-bp-tip"></div>
      </div>

      <!-- Toast / Alerta de varadura o misión completada -->
      <div class="iala2d-alert" id="iala2d-alert" style="display:none;"></div>

      <!-- Controles táctiles y ayuda de teclado -->
      <div class="iala2d-controls-bar">
        <div class="iala2d-touch-steer">
          <button class="iala2d-tbtn" id="iala2d-t-left" aria-label="Caer a Babor">◀ Babor</button>
          <button class="iala2d-tbtn" id="iala2d-t-right" aria-label="Caer a Estribor">Estribor ▶</button>
        </div>

        <div class="iala2d-kbd-hint">
          <span><strong>← → / A D</strong> Timón</span>
          <span><strong>↑ ↓ / W S</strong> Vel./Escota</span>
          <span><strong>Clic en boya</strong> Ver ficha IALA</span>
          <span><strong>Rueda</strong> Zoom</span>
        </div>

        <div class="iala2d-touch-speed">
          <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-t-down" aria-label="Reducir">−</button>
          <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-t-up" aria-label="Aumentar">+</button>
          <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-zoom-out" title="Alejar">🔍−</button>
          <button class="iala2d-tbtn iala2d-tbtn-sm" id="iala2d-zoom-in" title="Acercar">🔍+</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.root);
    this.canvas = this.root.querySelector('#iala2d-canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  // ── Eventos de UI, Teclado, Ratón y Táctil ──────────────────────────────────
  bindEvents() {
    // Misiones
    this.root.querySelectorAll('[data-mission]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.loadMission(btn.getAttribute('data-mission'));
      });
    });

    // Propulsión (Vela / Motor)
    const btnProp = this.root.querySelector('#iala2d-btn-prop');
    btnProp.addEventListener('click', () => {
      this.config.propulsion = this.config.propulsion === 'sail' ? 'motor' : 'sail';
      this.syncConfigUI();
      this.showAlert(
        this.config.propulsion === 'sail'
          ? '⛵ Modo VELA activo: navegá aprovechando el viento (evitá la zona muerta de proa)'
          : '🚤 Modo MOTOR activo: usá ↑/↓ para acelerar (el viento aún genera abatimiento)',
        'info',
        2600
      );
    });

    // Día / Noche
    const btnNight = this.root.querySelector('#iala2d-btn-night');
    btnNight.addEventListener('click', () => {
      this.config.isNight = !this.config.isNight;
      this.syncConfigUI();
    });

    // Panel de configuración
    const cfgPanel = this.root.querySelector('#iala2d-config-panel');
    const btnCfg = this.root.querySelector('#iala2d-btn-cfg');
    const btnCfgClose = this.root.querySelector('#iala2d-cfg-close');
    btnCfg.addEventListener('click', () => {
      cfgPanel.classList.toggle('open');
      btnCfg.classList.toggle('active', cfgPanel.classList.contains('open'));
    });
    btnCfgClose.addEventListener('click', () => {
      cfgPanel.classList.remove('open');
      btnCfg.classList.remove('active', false);
    });

    // Reiniciar
    this.root.querySelector('#iala2d-btn-reset').addEventListener('click', () => {
      this.loadMission(this.currentMissionId);
    });

    // Presets de viento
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
        this.showAlert(`💨 Condición aplicada: ${p.label} (${p.windSpeed} kt, marea ${p.tide >= 0 ? '+' : ''}${p.tide}m)`, 'info', 2200);
      });
    });

    // Sliders de configuración
    const bindSlider = (id, key, transform = Number) => {
      const el = this.root.querySelector(id);
      if (!el) return;
      el.addEventListener('input', () => {
        this.config[key] = transform(el.value);
        this.syncConfigUI();
      });
    };
    bindSlider('#iala2d-sl-wdir', 'windDir');
    bindSlider('#iala2d-sl-wspd', 'windSpeed');
    bindSlider('#iala2d-sl-gusts', 'gusts');
    bindSlider('#iala2d-sl-leeway', 'leewayFactor');
    bindSlider('#iala2d-sl-curr', 'current');
    bindSlider('#iala2d-sl-tide', 'tide');
    bindSlider('#iala2d-sl-trim', 'sailTrim', v => Number(v) / 100);

    // Checkboxes
    const bindChk = (id, key) => {
      const el = this.root.querySelector(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.config[key] = el.checked;
        this.syncConfigUI();
      });
    };
    bindChk('#iala2d-chk-autotrim', 'autoTrim');
    bindChk('#iala2d-chk-vectors', 'showVectors');
    bindChk('#iala2d-chk-labels', 'showLabels');
    bindChk('#iala2d-chk-shoals', 'showShoals');
    bindChk('#iala2d-chk-fog', 'fog');

    // Popup de boya
    this.root.querySelector('#iala2d-bp-close').addEventListener('click', () => {
      this.selectedBuoy = null;
      this.root.querySelector('#iala2d-buoy-popup').style.display = 'none';
    });

    // Zoom botones y rueda
    this.root.querySelector('#iala2d-zoom-in').addEventListener('click', () => {
      this.camera.zoom = clamp(this.camera.zoom * 1.2, 0.55, 2.2);
    });
    this.root.querySelector('#iala2d-zoom-out').addEventListener('click', () => {
      this.camera.zoom = clamp(this.camera.zoom / 1.2, 0.55, 2.2);
    });
    this.canvas.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.camera.zoom = clamp(this.camera.zoom * factor, 0.55, 2.2);
    }, { passive: false });

    // Clic en canvas para inspeccionar boyas
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = this.camera.x + (sx - rect.width * 0.5) / this.camera.zoom;
      const wy = this.camera.y + (sy - rect.height * 0.5) / this.camera.zoom;

      let closest = null;
      let bestDist = 36 / this.camera.zoom;
      for (const b of this.buoys) {
        const d = Math.hypot(b.x - wx, b.y - wy);
        if (d < bestDist) {
          bestDist = d;
          closest = b;
        }
      }
      if (closest) {
        this.openBuoyInspector(closest);
      }
    });

    // Botones táctiles (hold)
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

    // Teclado global (solo cuando activo)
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
    this._alertTimer = setTimeout(() => {
      el.style.display = 'none';
    }, duration);
  }

  syncConfigUI() {
    const c = this.config;
    const setTxt = (id, txt) => {
      const el = this.root.querySelector(id);
      if (el) el.textContent = txt;
    };
    const setVal = (id, v) => {
      const el = this.root.querySelector(id);
      if (el) el.value = v;
    };
    const setChk = (id, v) => {
      const el = this.root.querySelector(id);
      if (el) el.checked = v;
    };

    const btnProp = this.root.querySelector('#iala2d-btn-prop');
    if (btnProp) {
      btnProp.textContent = c.propulsion === 'sail' ? '⛵ Vela' : '🚤 Motor';
      btnProp.classList.toggle('active', c.propulsion === 'sail');
    }
    const btnNight = this.root.querySelector('#iala2d-btn-night');
    if (btnNight) {
      btnNight.textContent = c.isNight ? '🌙 Noche' : '☀️ Día';
      btnNight.classList.toggle('active', c.isNight);
    }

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

    setChk('#iala2d-chk-autotrim', c.autoTrim);
    setChk('#iala2d-chk-vectors', c.showVectors);
    setChk('#iala2d-chk-labels', c.showLabels);
    setChk('#iala2d-chk-shoals', c.showShoals);
    setChk('#iala2d-chk-fog', c.fog);

    const trimRow = this.root.querySelector('#iala2d-row-trim');
    if (trimRow) {
      trimRow.style.display = (c.propulsion === 'sail' && !c.autoTrim) ? 'flex' : 'none';
    }
  }

  loadMission(id) {
    const m = MISSIONS.find(x => x.id === id) || MISSIONS[0];
    this.currentMissionId = m.id;
    this.waypointIndex = 0;
    this.missionDone = false;
    this.groundings = 0;

    if (m.env) {
      Object.assign(this.config, m.env);
    }

    this.boat.x = m.start.x;
    this.boat.y = m.start.y;
    this.boat.hdg = m.start.hdg;
    this.boat.speed = 2.5;
    this.boat.throttle = 0.55;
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

  // ── Activar / Desactivar al cambiar pestaña en SimulatorHUD ─────────────────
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

  // ── Física de Navegación 2D (Vela, Motor, Viento, Rachas, Abatimiento, Marea)
  update(dt) {
    this.elapsed += dt;
    const c = this.config;
    const b = this.boat;

    // 1. Viento dinámico con rachas suaves (perlin-like con senos)
    const gustAmt = c.gusts / 100;
    const gustWave = Math.sin(this.elapsed * 0.45) * 0.6 + Math.sin(this.elapsed * 1.13) * 0.4;
    const shiftWave = Math.sin(this.elapsed * 0.27) * 0.7 + Math.cos(this.elapsed * 0.71) * 0.3;
    this.liveWindSpeed = Math.max(0, c.windSpeed * (1 + gustWave * 0.32 * gustAmt));
    this.liveWindDir = normalizeDeg(c.windDir + shiftWave * 12 * gustAmt);

    // 2. Inputs de timón y velocidad/escota
    const turnLeft = this.keys['arrowleft'] || this.keys['a'] || this.touch.left;
    const turnRight = this.keys['arrowright'] || this.keys['d'] || this.touch.right;
    const accelUp = this.keys['arrowup'] || this.keys['w'] || this.touch.up;
    const accelDown = this.keys['arrowdown'] || this.keys['s'] || this.touch.down;

    let steer = 0;
    if (turnLeft) steer -= 1;
    if (turnRight) steer += 1;
    b.rudder += (steer - b.rudder) * Math.min(1, dt * 8);

    // Radio de giro (gira mejor con arrancada)
    const turnRate = (c.propulsion === 'motor' ? 78 : 68) * (0.45 + 0.55 * clamp(Math.abs(b.speed) / 4, 0, 1));
    b.hdg = normalizeDeg(b.hdg + b.rudder * turnRate * dt);

    // 3. Ángulo relativo del viento (TWA: -180..+180; + = viento por estribor, - = por babor)
    const twa = angleDiffDeg(b.hdg, this.liveWindDir);
    const absTwa = Math.abs(twa);

    // Nombre de la amura / rumbo respecto al viento
    if (absTwa < 36) b.pointOfSail = '⚠️ Enfachado (Zona Muerta)';
    else if (absTwa < 65) b.pointOfSail = `Ceñida (${twa > 0 ? 'Am. Estribor' : 'Am. Babor'})`;
    else if (absTwa < 110) b.pointOfSail = `Través (${twa > 0 ? 'Am. Estribor' : 'Am. Babor'})`;
    else if (absTwa < 155) b.pointOfSail = `Aleta / Largo`;
    else b.pointOfSail = 'Popa Redonda';

    // 4. Propulsión: Vela vs Motor
    let targetSpeed = 0;
    b.luffing = false;

    if (c.propulsion === 'sail') {
      // Escota manual si autoTrim está apagado
      if (!c.autoTrim) {
        if (accelUp) c.sailTrim = clamp(c.sailTrim - dt * 0.6, 0, 1);
        if (accelDown) c.sailTrim = clamp(c.sailTrim + dt * 0.6, 0, 1);
      }

      const optimalTrim = clamp((absTwa - 35) / 145, 0.05, 1.0);
      if (c.autoTrim) c.sailTrim = optimalTrim;

      // Polar de velocidad simplificada pero realista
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

      // Eficiencia de trimado
      const trimErr = Math.abs(c.sailTrim - optimalTrim);
      const trimEff = c.autoTrim ? 1.0 : clamp(1 - trimErr * 1.1, 0.3, 1.0);

      // Velocidad máxima del velero ~7.5 kt (escala suavemente con TWS)
      const windFactor = clamp(this.liveWindSpeed / 16, 0, 1.35);
      targetSpeed = 6.8 * polar * windFactor * trimEff;
      b.heel = (twa > 0 ? -1 : 1) * clamp((this.liveWindSpeed / 25) * (absTwa < 120 ? 1 : 0.4), 0, 1) * (b.luffing ? 0.15 : 1);
    } else {
      // Modo Motor
      if (accelUp) b.throttle = clamp(b.throttle + dt * 0.75, -0.35, 1.0);
      if (accelDown) b.throttle = clamp(b.throttle - dt * 0.75, -0.35, 1.0);
      targetSpeed = b.throttle * 7.5;
      b.heel = 0;
    }

    // Inercia del casco
    const accelRate = c.propulsion === 'motor' ? 2.2 : 1.3;
    b.speed += (targetSpeed - b.speed) * Math.min(1, dt * accelRate);

    // 5. Vectores de movimiento (1 nudo = ~14 px/s en el mapa para buena jugabilidad)
    const PX_PER_KT = 14.5;
    const hdgRad = b.hdg * DEG2RAD;
    let vx = Math.sin(hdgRad) * b.speed * PX_PER_KT;
    let vy = -Math.cos(hdgRad) * b.speed * PX_PER_KT;

    // Abatimiento (Leeway): empuje lateral hacia sotavento (en dirección opuesta a TWD)
    const downwindRad = (this.liveWindDir + 180) * DEG2RAD;
    const beamComponent = Math.abs(Math.sin(twa * DEG2RAD));
    const leewayKt = (this.liveWindSpeed * 0.045) * beamComponent * c.leewayFactor * (c.propulsion === 'sail' ? 1.0 : 0.45);
    vx += Math.sin(downwindRad) * leewayKt * PX_PER_KT;
    vy += -Math.cos(downwindRad) * leewayKt * PX_PER_KT;

    // Corriente de marea (eje del Río de la Plata: Creciente = NW 315°, Bajante = SE 135°)
    const currRad = (c.current >= 0 ? 315 : 135) * DEG2RAD;
    const currMag = Math.abs(c.current);
    vx += Math.sin(currRad) * currMag * PX_PER_KT;
    vy += -Math.cos(currRad) * currMag * PX_PER_KT;

    // SOG y COG reales
    const speedPx = Math.hypot(vx, vy);
    b.sog = speedPx / PX_PER_KT;
    if (speedPx > 1) {
      b.cog = normalizeDeg(Math.atan2(vx, -vy) * RAD2DEG);
    } else {
      b.cog = b.hdg;
    }

    // 6. Aplicar movimiento y verificar profundidad / varadura
    if (b.groundedTimer > 0) {
      b.groundedTimer -= dt;
      b.speed *= 0.85;
    } else {
      const nextX = clamp(b.x + vx * dt, 40, WORLD_W - 40);
      const nextY = clamp(b.y + vy * dt, 40, WORLD_H - 40);
      const nextDepth = getBaseDepth(nextX, nextY) + c.tide;

      if (nextDepth < b.draft) {
        // ¡VARADURA o COLISIÓN!
        this.groundings++;
        b.grounded = true;
        b.groundedTimer = 1.4;
        b.speed = 0;
        // Retroceder suavemente al último punto seguro
        b.x = b.lastSafeX;
        b.y = b.lastSafeY;

        let reason = '¡Varaste en un banco de arena!';
        if (nextDepth < 0) reason = '¡Chocaste contra la costa o escollera!';
        else if (WRECKS.some(w => Math.hypot(nextX - w.x, nextY - w.y) < w.r + 12)) {
          reason = '¡Chocaste el Casco a Pique! Respetá la boya de Peligro Aislado.';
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

    // Estela del barco
    if (b.sog > 0.6 && Math.floor(this.elapsed * 20) !== this._lastWakeTick) {
      this._lastWakeTick = Math.floor(this.elapsed * 20);
      b.wake.push({ x: b.x, y: b.y, life: 1.0 });
      if (b.wake.length > 42) b.wake.shift();
    }
    b.wake.forEach(w => { w.life -= dt * 0.32; });
    b.wake = b.wake.filter(w => w.life > 0);

    // 7. Partículas de viento
    const windMoveX = Math.sin(downwindRad) * (25 + this.liveWindSpeed * 7.5) * dt;
    const windMoveY = -Math.cos(downwindRad) * (25 + this.liveWindSpeed * 7.5) * dt;
    for (const p of this.windParticles) {
      p.x = (p.x + windMoveX + WORLD_W) % WORLD_W;
      p.y = (p.y + windMoveY + WORLD_H) % WORLD_H;
    }

    // 8. Cámara suave siguiendo al velero
    this.camera.x += (b.x - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (b.y - this.camera.y) * Math.min(1, dt * 6);

    // 9. Progreso de Misión (Waypoints)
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
          this.showAlert(`✅ Punto alcanzado: ${wp.label} (${this.waypointIndex}/${mission.waypoints.length})`, 'success', 2000);
        }
      }
    }

    // 10. Actualizar instrumentos del HUD (a ~12Hz para no sobrecargar DOM)
    if (!this._lastHudUpdate || this.elapsed - this._lastHudUpdate > 0.08) {
      this._lastHudUpdate = this.elapsed;
      this.updateHUD();
    }
  }

  updateHUD() {
    const b = this.boat;
    const setTxt = (id, txt) => {
      const el = this.root.querySelector(id);
      if (el) el.textContent = txt;
    };
    setTxt('#iala2d-val-hdg', `${String(Math.round(b.hdg)).padStart(3, '0')}° ${this.degToCardinal(b.hdg)}`);
    setTxt('#iala2d-val-sog', `${b.sog.toFixed(1)} kt`);
    setTxt('#iala2d-val-depth', `${b.depth.toFixed(2)} m`);
    setTxt('#iala2d-val-wind', `${Math.round(this.liveWindSpeed)} kt ${this.degToCardinal(this.liveWindDir)}`);
    setTxt('#iala2d-val-pos', this.config.propulsion === 'sail' ? b.pointOfSail : `Motor ${Math.round(b.throttle * 100)}%`);

    const depthEl = this.root.querySelector('#iala2d-inst-depth');
    if (depthEl) {
      depthEl.classList.toggle('depth-warn', b.depth < b.draft + 0.35 && b.depth >= b.draft);
      depthEl.classList.toggle('depth-danger', b.depth < b.draft + 0.1);
    }
  }

  // ── Renderizado 2D Pixel-Art ────────────────────────────────────────────────
  render() {
    const ctx = this.ctx;
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    const c = this.config;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Fondo océano
    ctx.fillStyle = c.isNight ? '#05111f' : '#0a2f4f';
    ctx.fillRect(0, 0, w, h);

    // Transformación de cámara
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Mapa pixel-art pre-renderizado
    const mapImg = c.showShoals ? this.mapCanvasShoals : this.mapCanvasClean;
    ctx.drawImage(mapImg, 0, 0, WORLD_W, WORLD_H);

    // 2. Cuadrícula náutica sutil + etiquetas geográficas
    this.drawChartGridAndLabels(ctx);

    // 3. Zona especial (regata) y casco a pique
    this.drawSpecialZones(ctx);

    // 4. Waypoints de misión
    this.drawMissionWaypoints(ctx);

    // 5. Estela del velero
    for (const wk of this.boat.wake) {
      ctx.fillStyle = `rgba(224, 242, 254, ${wk.life * 0.45})`;
      const s = 4 + (1 - wk.life) * 5;
      ctx.fillRect(Math.round(wk.x - s * 0.5), Math.round(wk.y - s * 0.5), Math.round(s), Math.round(s));
    }

    // 6. Partículas de viento (si vectores activos)
    if (c.showVectors && this.liveWindSpeed > 1) {
      this.drawWindStreaks(ctx);
    }

    // 7. Boyas IALA B (cuerpo + marca de tope + etiqueta)
    for (const buoy of this.buoys) {
      this.drawBuoy(ctx, buoy);
    }

    // 8. Velero (casco, velas o motor, vectores HDG/COG)
    this.drawBoat(ctx);

    // 9. Capa nocturna / neblina + luces reales de boyas y barco
    if (c.isNight || c.fog) {
      this.drawNightAndFog(ctx, w, h);
    }

    ctx.restore();

    // 10. Rosa de los vientos / Minimap en pantalla (esquina inferior derecha / arriba)
    this.drawMinimap(ctx, w, h);
  }

  drawChartGridAndLabels(ctx) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_W; x += 200) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 200) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
    }

    // Etiquetas geográficas del Río de la Plata
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.fillText('PUERTO OLIVOS', 155, 348);
    ctx.fillText('CANAL DE ACCESO (IALA B)', 960, 560);

    if (this.config.showShoals) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.fillText('BANCO PLAYA HONDA', 1420, 315);
      ctx.fillText('BANCO DEL MEDIO', 1120, 1085);
      ctx.fillText('BAJO COSTERO', 580, 1185);
    }
  }

  drawSpecialZones(ctx) {
    // Zona Especial (regata / cables)
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(SPECIAL_ZONE.cx, SPECIAL_ZONE.cy, SPECIAL_ZONE.rx, SPECIAL_ZONE.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA ESPECIAL', SPECIAL_ZONE.cx, SPECIAL_ZONE.cy);
    ctx.restore();

    // Casco a pique (si showShoals está activo)
    if (this.config.showShoals) {
      for (const wr of WRECKS) {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2);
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
        : 'rgba(148, 163, 184, 0.3)';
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
      ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha * (this.config.isNight ? 0.35 : 0.7)})`;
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

    // Anillo de selección
    if (isSelected) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sombra en el agua (pixel-art)
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(-9, 6, 18, 5);

    // Cuerpo de la boya según tipo IALA B
    if (b.type === 'lateral_starboard') {
      // Roja cónica
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(9, 7); ctx.lineTo(-9, 7); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (b.type === 'lateral_port') {
      // Verde cilíndrica
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-8, -10, 16, 17);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-8, -10, 16, 17);
    } else if (b.type === 'safe_water') {
      // Franjas verticales roja y blanca + esfera roja
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-9, -8, 6, 15);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-3, -8, 6, 15);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(3, -8, 6, 15);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.strokeRect(-9, -8, 18, 15);
      // Esfera roja de tope
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, -14, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'isolated_danger') {
      // Negra-Roja-Negra + 2 esferas negras
      ctx.fillStyle = '#111827'; ctx.fillRect(-8, -9, 16, 5);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-8, -4, 16, 5);
      ctx.fillStyle = '#111827'; ctx.fillRect(-8, 1, 16, 6);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.strokeRect(-8, -9, 16, 16);
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, -13, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -20, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (b.type === 'special') {
      // Amarilla + aspa X
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-7, -8, 14, 15);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.4; ctx.strokeRect(-7, -8, 14, 15);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.lineTo(4, -11);
      ctx.moveTo(4, -18); ctx.lineTo(-4, -11);
      ctx.stroke();
    } else if (b.type === 'preferred_starboard') {
      // Verde con franja roja
      ctx.fillStyle = '#16a34a'; ctx.fillRect(-8, -10, 16, 17);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-8, -4, 16, 5);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.2; ctx.strokeRect(-8, -10, 16, 17);
    } else if (b.type.startsWith('cardinal_')) {
      // Cuerpo amarillo/negro según cardinal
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

      // Conos de tope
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

    // Destello de luz en día (chiquito) y noche (se refuerza en drawNightAndFog)
    const lit = evalLightRhythm(b.rhythm, this.elapsed);
    if (lit > 0.5) {
      ctx.fillStyle = b.lightColor;
      ctx.beginPath();
      ctx.arc(0, -12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Etiqueta opcional
    if (this.config.showLabels) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(-16, 10, 32, 13);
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

    // Vectores de Rumbo (HDG) y Derrota Efectiva (COG)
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

    // Rotar al rumbo del barco (0° = Norte = -Y)
    ctx.rotate(b.hdg * DEG2RAD);

    // Casco pixel-art del velero
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -22);          // Proa
    ctx.quadraticCurveTo(10, -8, 8, 16);
    ctx.lineTo(-8, 16);          // Espejo de popa
    ctx.quadraticCurveTo(-10, -8, 0, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cubierta / Cockpit
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-5, -6, 10, 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 6, 8, 8);

    // Bandas Babor (Roja) y Estribor (Verde) en proa para referencia visual rápida
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-8, -10, 2.5, 5);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(5.5, -10, 2.5, 5);

    // Velas si está en modo Vela
    if (c.propulsion === 'sail') {
      const twa = angleDiffDeg(b.hdg, this.liveWindDir);
      const side = twa >= 0 ? -1 : 1; // La vela se abre hacia sotavento
      const boomAngle = side * (0.12 + c.sailTrim * 1.15);
      const flutter = b.luffing ? Math.sin(this.elapsed * 28) * 0.16 : 0;

      ctx.save();
      ctx.translate(0, -4); // Mástil
      ctx.rotate(boomAngle + flutter);
      // Botavara
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 20);
      ctx.stroke();
      // Vela mayor inflada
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

      // Mástil (punto central)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Motor: pequeña cabina
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-4, -9, 8, 9);
    }

    ctx.restore();
  }

  drawNightAndFog(ctx, viewW, viewH) {
    const c = this.config;
    const b = this.boat;

    // Oscurecer escena (en coordenadas mundo alrededor de la cámara)
    const halfW = (viewW * 0.6) / this.camera.zoom;
    const halfH = (viewH * 0.6) / this.camera.zoom;
    const minX = this.camera.x - halfW;
    const minY = this.camera.y - halfH;

    if (c.isNight) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.74)';
      ctx.fillRect(minX, minY, halfW * 2, halfH * 2);
    }

    if (c.fog) {
      const grad = ctx.createRadialGradient(b.x, b.y, 110, b.x, b.y, 340);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0)');
      grad.addColorStop(1, c.isNight ? 'rgba(15, 23, 42, 0.92)' : 'rgba(203, 213, 225, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(minX, minY, halfW * 2, halfH * 2);
    }

    // Halos luminosos reales de boyas encendidas (visibles incluso de noche!)
    if (c.isNight) {
      for (const buoy of this.buoys) {
        const lit = evalLightRhythm(buoy.rhythm, this.elapsed);
        if (lit > 0.5) {
          const dist = Math.hypot(buoy.x - b.x, buoy.y - b.y);
          if (c.fog && dist > 360) continue;

          const glow = ctx.createRadialGradient(buoy.x, buoy.y - 10, 2, buoy.x, buoy.y - 10, 32);
          glow.addColorStop(0, buoy.lightColor);
          glow.addColorStop(0.35, buoy.lightColor + '99');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(buoy.x, buoy.y - 10, 32, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Luces de navegación del propio velero (Roja Babor, Verde Estribor, Blanca Estela)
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
    if (w < 640) return; // En celulares muy chicos priorizamos espacio de mapa
    const mw = 154;
    const mh = 105;
    const mx = w - mw - 16;
    const my = h - mh - 74;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
    ctx.strokeRect(mx - 3, my - 3, mw + 6, mh + 6);

    const mapImg = this.config.showShoals ? this.mapCanvasShoals : this.mapCanvasClean;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mapImg, mx, my, mw, mh);

    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    // Boyas en minimapa
    for (const buoy of this.buoys) {
      ctx.fillStyle = buoy.lightColor;
      ctx.fillRect(mx + buoy.x * sx - 1.5, my + buoy.y * sy - 1.5, 3, 3);
    }

    // Waypoint actual
    const mission = MISSIONS.find(m => m.id === this.currentMissionId);
    if (mission && mission.waypoints[this.waypointIndex] && !this.missionDone) {
      const wp = mission.waypoints[this.waypointIndex];
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + wp.x * sx, my + wp.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Barco en minimapa
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + this.boat.x * sx, my + this.boat.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Mini flecha de Norte y Viento en la esquina del minimapa
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText('N ↑', mx + 5, my + 12);

    ctx.restore();
  }
}

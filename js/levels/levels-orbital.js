"use strict";
/* Sectores orbitales a pie (OrbitalMode, js/modes/orbital-mode.js). Sustituyen a los antiguos
   niveles de vuelo en nave (S06 · S12 · S17): plataformas 2.5D con trampolines de impulso,
   corrientes ascendentes, anillos de impulso, plataformas móviles, frágiles y barreras láser.

   La geometría se compone de "tramos" deterministas encadenados de izquierda a derecha
   (mismo nivel en cada partida). Suelo en y = 540; los fosos caen a pitY = 655.
   · S06 → longitud estándar de los sectores 1-10 (un acto).
   · S12 / S17 → longitud doble, dos actos separados por una Holo-Bandera.
   Se carga ANTES de levels-expansion*.js, que llaman a estas funciones en su sitio de LEVELS. */

const ORBITAL_G = 540; // cara superior del suelo

function buildOrbitalSector(spec) {
  const G = ORBITAL_G;
  const S = (x, y, w, h, extra) => Object.assign({ x, y, w, h, kind: "solid" }, extra || {});
  const b = { x: 0, i: 0, P: [], E: [], HZ: [], AS: [], LB: [], rings: [], spots: [], checkpoints: [], d: spec.difficulty || 1 };
  const ground = (x, w) => b.P.push(S(x, G, w, 90));
  // y = cara superior de la superficie que patrulla (por defecto el suelo; en pilares, su techo)
  const crawler = (x0, w, y = G) => b.E.push({ type: "crawler-01", x: x0 + w / 2, y, minX: x0 + 16, maxX: x0 + w - 46, speed: 72 + b.d * 9 });
  const eye = (x, y) => b.E.push({ type: "hover-eye", x, y, ampY: 26, speed: 2.1 + b.d * 0.15, phase: b.i * 0.7 });

  const T = {
    // Pista de despegue: la CosmoPad deja aquí a CosmoBot
    start(w = 440) {
      ground(b.x, w);
      b.x += w;
    },
    // Tramo llano con un enemigo de patrulla
    run(w = 420) {
      ground(b.x, w);
      if (b.d >= 2 && b.i % 3 === 0) b.E.push({ type: "kamikaze-circuit", x: b.x + w / 2, y: G, minX: b.x + 20, maxX: b.x + w - 40 });
      else crawler(b.x, w);
      b.x += w;
    },
    // Foso con dos plataformas flotantes
    floatGap() {
      const x = b.x;
      b.P.push(S(x + 60, G - 70, 100, 18, { kind: "floating" }));
      b.P.push(S(x + 195, G - 110, 100, 18, { kind: "floating" }));
      ground(x + 330, 230);
      eye(x + 160, G - 250);
      if (b.d >= 3) b.E.push({ type: "glitch-mimic", x: x + 420, y: G, disguise: "bit" });
      b.x = x + 560;
    },
    // Trampolín de impulso enrasado + foso ancho + pilar alto
    tramp() {
      const x = b.x;
      ground(x, 130);
      b.P.push(S(x + 130, G, 80, 90, { trampoline: true, bounce: 1010, customDraw: true, noRespawn: true }));
      b.P.push(S(x + 520, G - 200, 260, 290));
      b.spots.push({ x: x + 360, y: G - 372 });
      if (b.d >= 2) b.E.push({ type: "prism-turret", x: x + 730, y: G - 200, mount: "floor", facing: -1, offset: b.i * 0.3 });
      else crawler(x + 520, 260, G - 200); // sobre el pilar, no dentro
      b.x = x + 780;
    },
    // Corriente ascendente en mitad de un foso hasta una plataforma elevada
    updraft() {
      const x = b.x;
      b.AS.push({ x: x + 140, y: G - 300, w: 100, h: 420, liftSpeed: 430 });
      b.P.push(S(x + 380, G - 220, 260, 310));
      b.spots.push({ x: x + 178, y: G - 372 });
      if (b.d >= 2) eye(x + 520, G - 360);
      b.x = x + 640;
    },
    // Plataforma móvil horizontal sobre un foso
    moving() {
      const x = b.x;
      b.P.push(S(x + 40, G - 20, 120, 18, { kind: "moving", moveAxis: "x", range: 220, speed: 78 + b.d * 10, phase: b.i, noRespawn: true }));
      ground(x + 400, 240);
      if (b.d >= 2) eye(x + 200, G - 230);
      b.x = x + 640;
    },
    // Barreras láser intermitentes (ciclos de 2 s)
    lasers() {
      const x = b.x;
      ground(x, 560);
      b.LB.push({ x: x + 180, y: G - 130, w: 14, h: 130, cycle: 2.0, offset: (b.i * 0.37) % 2 });
      b.LB.push({ x: x + 390, y: G - 130, w: 14, h: 130, cycle: 2.0, offset: (b.i * 0.37 + 1) % 2 });
      if (b.d >= 2) crawler(x + 200, 190);
      b.x = x + 560;
    },
    // Puente de plataformas frágiles (caen 1 s después de pisarlas)
    fragile() {
      const x = b.x;
      for (let k = 0; k < 3; k++) b.P.push(S(x + 50 + k * 130, G - 40, 90, 20, { kind: "fragile" }));
      ground(x + 440, 220);
      if (b.d >= 2) eye(x + 240, G - 260);
      b.x = x + 660;
    },
    // Escalera de plataformas flotantes hasta un pilar
    steps() {
      const x = b.x;
      b.P.push(S(x + 60, G - 60, 100, 18, { kind: "floating" }));
      b.P.push(S(x + 200, G - 130, 100, 18, { kind: "floating" }));
      b.P.push(S(x + 340, G - 200, 100, 18, { kind: "floating" }));
      b.P.push(S(x + 480, G - 200, 220, 290));
      b.spots.push({ x: x + 395, y: G - 300 });
      if (b.d >= 3) b.E.push({ type: "prism-turret", x: x + 650, y: G - 200, mount: "floor", facing: -1, offset: b.i * 0.4 });
      else crawler(x + 480, 220, G - 200); // sobre el pilar, no dentro
      b.x = x + 700;
    },
    // Ascensor de luz hasta una pasarela alta (ruta baja con pinchos de plasma)
    elevator() {
      const x = b.x;
      ground(x, 200);
      b.P.push(S(x + 200, G - 280, 120, 18, { kind: "moving", moveAxis: "y", range: 280, speed: 70, phase: b.i, noRespawn: true }));
      b.P.push(S(x + 320, G - 280, 440, 26));
      ground(x + 320, 440);
      b.HZ.push({ type: "plasma-spikes", x: x + 470, y: G - 18, w: 120, h: 18 });
      b.spots.push({ x: x + 700, y: G - 330 });
      crawler(x + 340, 400, G - 280);
      if (b.d >= 2) eye(x + 560, G - 400);
      b.x = x + 760;
    },
    // Pinchos de plasma con plataforma flotante encima
    spikes() {
      const x = b.x;
      ground(x, 500);
      b.HZ.push({ type: "plasma-spikes", x: x + 190, y: G - 18, w: 120, h: 18 });
      b.P.push(S(x + 170, G - 115, 160, 18, { kind: "floating" }));
      if (b.d >= 2) b.E.push({ type: "glitch-mimic", x: x + 400, y: G, disguise: "bit" });
      b.x = x + 500;
    },
    // Anillo de impulso que lanza a CosmoBot por encima de un foso ancho
    ring() {
      const x = b.x;
      ground(x, 160);
      b.rings.push({ x: x + 230, y: G - 50, r: 30, power: 780, push: 300 });
      b.P.push(S(x + 470, G - 130, 260, 220));
      b.spots.push({ x: x + 375, y: G - 270 });
      if (b.d >= 2) eye(x + 600, G - 330);
      b.x = x + 730;
    },
    // Torreta prisma en cubierta, con parapeto flotante para cubrirse
    turret() {
      const x = b.x;
      ground(x, 560);
      b.P.push(S(x + 200, G - 100, 120, 18, { kind: "floating" }));
      b.E.push({ type: "prism-turret", x: x + 500, y: G, mount: "floor", facing: -1, offset: b.i * 0.5 });
      b.x = x + 560;
    },
    // Estación de la Holo-Bandera (fin del acto 1)
    station(act = 2) {
      ground(b.x, 600);
      b.checkpoints.push({ x: b.x + 260, y: G, act });
      b.x += 600;
    },
    // Muelle de extracción: portal de salida y CosmoPad aparcada
    end() {
      ground(b.x, 520);
      b.goal = { x: b.x + 400, y: G, w: 54, h: 82 };
      b.x += 520;
    }
  };

  for (const step of spec.layout) {
    const [name, arg] = Array.isArray(step) ? step : [step];
    T[name](arg);
    b.i++;
  }

  // Piezas de Hardware en los rincones elevados: primera, central y última posición secreta
  const sp = b.spots;
  const pick = (f) => sp[Math.min(sp.length - 1, Math.max(0, Math.round(f * (sp.length - 1))))];
  const hardware = sp.length >= 3
    ? [{ type: "chip", ...pick(0) }, { type: "stick", ...pick(0.5) }, { type: "memory", ...pick(1) }]
    : [];

  const W = b.x;
  b.P.push(S(W, 0, 40, 630, { noVolume: true }));
  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    mode: "orbital",
    objective: spec.objective,
    musicMood: spec.musicMood || "orbital",
    lighting: "night",
    worldWidth: W,
    pitY: 655,
    spawn: { x: 120, y: G - 70 },
    acts: spec.acts,
    checkpoints: b.checkpoints,
    orbital: { rings: b.rings, planet: spec.planet },
    theme: spec.theme,
    platforms: b.P,
    airStreams: b.AS,
    laserBarriers: b.LB,
    hazards: b.HZ,
    enemies: b.E,
    hints: spec.hints,
    hardware,
    goal: b.goal
  };
}

/* ======================= S06 · MUELLE ORBITAL COSMOPAD ======================= */
function buildOrbitalS06() {
  return buildOrbitalSector({
    id: 6,
    name: "Nivel 6: Muelle Orbital CosmoPad",
    shortName: "Muelle Orbital",
    objective: "OBJETIVO: CRUZA EL MUELLE HASTA LA COSMOPAD DE EXTRACCIÓN",
    difficulty: 1,
    planet: { color: "#38BDF8", glow: "rgba(56, 189, 248, 0.22)", r: 150, x: 830, y: 180 },
    layout: ["start", "floatGap", "tramp", "updraft", "moving", "lasers", "ring", "fragile", "steps", "end"],
    theme: {
      style: "orbital",
      skyTop: "#030712",
      skyBottom: "#1E1B4B",
      circuitLine: "rgba(0, 240, 255, 0.25)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(0, 240, 255, 0.55)",
      platformTop: "#F8FAFC",
      platformBody: "#1E293B",
      platformTrim: "#00F0FF",
      platformBorder: "#38BDF8"
    },
    hints: [
      { x: 230, y: 360, title: "MUELLE ORBITAL", text: "La CosmoPad te deja aquí: el resto del muelle se cruza a pie" },
      { x: 1170, y: 330, title: "TRAMPOLÍN DE IMPULSO", text: "Písalo corriendo: te lanza al pilar del otro lado" },
      { x: 1970, y: 200, title: "CORRIENTE ASCENDENTE", text: "Déjate caer en ella: sube sin gastar láser plantar" },
      { x: 3850, y: 330, title: "ANILLO 昇", text: "Atraviésalo: impulso hacia arriba y adelante" }
    ]
  });
}

/* ======================= S12 · ASTILLERO ORBITAL MK-II ======================= */
function buildOrbitalS12() {
  return buildOrbitalSector({
    id: 12,
    name: "Nivel 12: Astillero Orbital MK-II",
    shortName: "Astillero MK-II",
    objective: "OBJETIVO: CRUZA EL ASTILLERO Y LLEGA A LA RAMPA DE LANZAMIENTO",
    difficulty: 2,
    acts: ["Grúas del astillero", "Rampa de lanzamiento"],
    planet: { color: "#F472B6", glow: "rgba(244, 114, 182, 0.2)", r: 130, x: 300, y: 170 },
    layout: [
      "start", "floatGap", "elevator", "tramp", "lasers", "updraft", "turret", "steps",
      "station",
      "ring", "spikes", "tramp", "moving", "updraft", "elevator", "fragile", "end"
    ],
    theme: {
      style: "orbital",
      skyTop: "#020617",
      skyBottom: "#2A0A3D",
      circuitLine: "rgba(255, 43, 214, 0.25)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(255, 120, 40, 0.5)",
      platformTop: "#F8FAFC",
      platformBody: "#1E293B",
      platformTrim: "#FF2BD6",
      platformBorder: "#FB923C"
    },
    hints: [
      { x: 230, y: 360, title: "ASTILLERO MK-II", text: "Acto 1: grúas, ascensores de luz y trampolines" },
      { x: 1100, y: 200, title: "ASCENSOR DE LUZ", text: "Ruta alta segura · ruta baja con pinchos de plasma" },
      { x: 5180, y: 360, title: "HOLO-BANDERA", text: "Acto 2: la rampa de lanzamiento te espera" }
    ]
  });
}

/* ======================= S17 · ANILLO ORBITAL SATURNO-NET ======================= */
function buildOrbitalS17() {
  return buildOrbitalSector({
    id: 17,
    name: "Nivel 17: Anillo Orbital Saturno-Net",
    shortName: "Anillo Saturno-Net",
    objective: "OBJETIVO: RECORRE EL ANILLO A PIE HASTA EL MUELLE DE EXTRACCIÓN",
    difficulty: 3,
    acts: ["Cinturón de anillos", "Tormenta de plasma"],
    planet: { color: "#FBBF24", glow: "rgba(251, 191, 36, 0.22)", r: 140, x: 860, y: 200, ring: "rgba(253, 230, 138, 0.55)" },
    layout: [
      "start", "floatGap", "ring", "moving", "tramp", "updraft", "fragile", "steps",
      "station",
      "tramp", "ring", "turret", "updraft", "lasers", "elevator", "fragile", "spikes", "end"
    ],
    theme: {
      style: "orbital",
      skyTop: "#05010F",
      skyBottom: "#3B1A08",
      circuitLine: "rgba(251, 191, 36, 0.25)",
      orbitalStructure: "rgba(41, 28, 20, 0.72)",
      orbitalAccent: "rgba(251, 191, 36, 0.5)",
      platformTop: "#F8FAFC",
      platformBody: "#1E293B",
      platformTrim: "#FBBF24",
      platformBorder: "#F97316"
    },
    hints: [
      { x: 230, y: 360, title: "SATURNO-NET", text: "Acto 1: anillos de impulso y trampolines sobre el vacío" },
      { x: 5330, y: 360, title: "HOLO-BANDERA", text: "Acto 2: la tormenta de plasma castiga cada error" }
    ]
  });
}

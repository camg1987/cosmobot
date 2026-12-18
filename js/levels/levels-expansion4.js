"use strict";
/* Sectores 21-30: ala "Horizonte" del Hub. Niveles de física clásica (sin modo especial), así que el
   validador (js/core/level-validator.js) simula cada uno entero y comprueba que la meta, las Holo-
   Banderas y las 3 piezas de hardware se alcanzan con la física base de CosmoBot.
   Presentan los dos enemigos nuevos (js/expansion/enemies-neo2.js):
   · Saltachispas ("spark-hopper") desde S21 · Cometa Bombardera ("bomb-kite") desde S22.
   Reutilizan los cinco estilos de escenario clásicos con paletas nuevas:
   S21 Viveros de Silicio · S22 Refinería de Plasma · S23 Autopista Estelar · S24 Faro de Señales
   S25 Muelles Orbitales · S26 Invernadero Nocturno · S27 Crisol Profundo · S28 Red de Tránsito
   S29 Aguja del Horizonte · S30 Umbral del Horizonte (final, tres actos). */

(function () {
  const BOTTOM = 630;
  // Bloque macizo hasta el borde inferior (o con alto explícito)
  const S = (x, y, w, h) => ({ x, y, w, h: h != null ? h : BOTTOM - y, kind: "solid" });
  const F = (x, y, w) => ({ x, y, w, h: 22, kind: "floating" });
  const FR = (x, y, w) => ({ x, y, w, h: 22, kind: "fragile" });
  const MX = (x, y, w, range, speed, phase) => ({ x, y, w, h: 22, kind: "moving", moveAxis: "x", range, speed, phase: phase || 0 });
  const MY = (x, y, w, range, speed, phase) => ({ x, y, w, h: 22, kind: "moving", moveAxis: "y", range, speed, phase: phase || 0 });
  const SPK = (x, y, w) => ({ type: "plasma-spikes", x, y: y - 18, w, h: 18 });   // y = suelo
  const LASER = (x, y, h, cycle, offset) => ({ x, y: y - h, w: 14, h, cycle, offset: offset || 0 }); // y = suelo
  const GOAL = (x, y) => ({ x, y, w: 54, h: 82 });

  const THEMES = {
    gardens: {
      style: "synthetic-gardens", skyTop: "#04211F", skyBottom: "#145A4A",
      circuitLine: "rgba(94, 234, 212, 0.3)", orbitalStructure: "rgba(6, 78, 59, 0.55)", orbitalAccent: "rgba(45, 212, 191, 0.6)",
      platformTop: "#F0FDFA", platformBody: "#134E4A", platformTrim: "#2DD4BF", platformBorder: "#5EEAD4"
    },
    gardensNight: {
      style: "synthetic-gardens", skyTop: "#020617", skyBottom: "#1E1B4B",
      circuitLine: "rgba(167, 139, 250, 0.3)", orbitalStructure: "rgba(30, 27, 75, 0.6)", orbitalAccent: "rgba(167, 139, 250, 0.6)",
      platformTop: "#F5F3FF", platformBody: "#1E1B4B", platformTrim: "#A78BFA", platformBorder: "#C4B5FD"
    },
    foundry: {
      style: "foundry", skyTop: "#1C0A0A", skyBottom: "#4C1D1D",
      circuitLine: "rgba(244, 63, 94, 0.25)", orbitalStructure: "rgba(39, 39, 42, 0.78)", orbitalAccent: "rgba(244, 63, 94, 0.55)",
      platformTop: "#FFF1F2", platformBody: "#2A1215", platformTrim: "#F43F5E", platformBorder: "#FB7185"
    },
    foundryDeep: {
      style: "foundry", skyTop: "#120B02", skyBottom: "#422006",
      circuitLine: "rgba(250, 204, 21, 0.25)", orbitalStructure: "rgba(41, 37, 36, 0.8)", orbitalAccent: "rgba(250, 204, 21, 0.5)",
      platformTop: "#FEFCE8", platformBody: "#292524", platformTrim: "#FACC15", platformBorder: "#FDE047"
    },
    highway: {
      style: "data-highway", skyTop: "#0A0A23", skyBottom: "#312E81",
      circuitLine: "rgba(129, 140, 248, 0.28)", orbitalStructure: "rgba(30, 27, 75, 0.72)", orbitalAccent: "rgba(129, 140, 248, 0.55)",
      platformTop: "#EEF2FF", platformBody: "#312E81", platformTrim: "#818CF8", platformBorder: "#A5B4FC"
    },
    highwayTransit: {
      style: "data-highway", skyTop: "#03141A", skyBottom: "#0E4F5C",
      circuitLine: "rgba(34, 211, 238, 0.28)", orbitalStructure: "rgba(8, 47, 73, 0.72)", orbitalAccent: "rgba(251, 146, 60, 0.5)",
      platformTop: "#ECFEFF", platformBody: "#164E63", platformTrim: "#FB923C", platformBorder: "#22D3EE"
    },
    tower: {
      style: "tower", skyTop: "#0B0718", skyBottom: "#3B0764",
      circuitLine: "rgba(232, 121, 249, 0.28)", orbitalStructure: "rgba(46, 16, 101, 0.72)", orbitalAccent: "rgba(232, 121, 249, 0.5)",
      platformTop: "#FDF4FF", platformBody: "#3B0764", platformTrim: "#E879F9", platformBorder: "#F0ABFC"
    },
    towerDawn: {
      style: "tower", skyTop: "#1F0A1A", skyBottom: "#9A3412",
      circuitLine: "rgba(251, 191, 36, 0.3)", orbitalStructure: "rgba(67, 20, 7, 0.7)", orbitalAccent: "rgba(251, 191, 36, 0.55)",
      platformTop: "#FFFBEB", platformBody: "#431407", platformTrim: "#FBBF24", platformBorder: "#FCD34D"
    },
    orbital: {
      style: "orbital", skyTop: "#60A5FA", skyBottom: "#DBEAFE",
      circuitLine: "rgba(255, 255, 255, 0.45)", orbitalStructure: "rgba(255, 255, 255, 0.6)", orbitalAccent: "rgba(59, 130, 246, 0.4)",
      platformTop: "#FFFFFF", platformBody: "#DBEAFE", platformTrim: "#3B82F6", platformBorder: "#93C5FD"
    },
    orbitalDusk: {
      style: "orbital", skyTop: "#F472B6", skyBottom: "#FDE68A",
      circuitLine: "rgba(255, 255, 255, 0.45)", orbitalStructure: "rgba(255, 255, 255, 0.55)", orbitalAccent: "rgba(250, 204, 21, 0.45)",
      platformTop: "#FFFFFF", platformBody: "#FCE7F3", platformTrim: "#FACC15", platformBorder: "#F9A8D4"
    }
  };

  /* Muros laterales y suelo de los niveles verticales (torres) */
  function towerShell(P, H) {
    P.push(S(0, 80, 36, H - 80));
    P.push(S(1164, 80, 36, H - 80));
  }

  /* ======================= S21 · VIVEROS DE SILICIO ======================= */
  const S21 = {
    id: 21,
    name: "Nivel 21: Viveros de Silicio",
    shortName: "Viveros de Silicio",
    objective: "OBJETIVO: CRUZA LOS VIVEROS Y ESQUIVA LAS ONDAS DE LOS SALTACHISPAS",
    musicMood: "gardens",
    worldWidth: 4600,
    pitY: 655,
    parTime: 80,
    spawn: { x: 80, y: 460 },
    theme: THEMES.gardens,
    platforms: [
      S(0, 540, 520),
      S(640, 500, 300),
      F(1010, 420, 140),
      S(1220, 540, 520),
      S(1840, 480, 260),
      MX(2180, 470, 140, 200, 80),
      S(2600, 520, 480),
      F(2700, 400, 140),
      S(3180, 460, 200),
      S(3480, 520, 560),
      S(4140, 500, 400)
    ],
    hazards: [SPK(2900, 520, 100)],
    enemies: [
      { type: "crawler-01", x: 760, y: 500, minX: 650, maxX: 930, speed: 70 },
      { type: "spark-hopper", x: 1500, y: 540, minX: 1240, maxX: 1730 },
      { type: "hover-eye", x: 2000, y: 360, ampY: 26, speed: 2.1, phase: 0 },
      { type: "spark-hopper", x: 2700, y: 520, minX: 2610, maxX: 2890 },
      { type: "crawler-01", x: 3700, y: 520, minX: 3500, maxX: 4020, speed: 82 },
      { type: "spark-hopper", x: 3900, y: 520, minX: 3500, maxX: 4030 },
      { type: "glitch-mimic", x: 4300, y: 500, disguise: "bit" }
    ],
    hints: [
      { x: 200, y: 420, title: "VIVEROS DE SILICIO", text: "Bienvenido al ala Horizonte: enemigos nuevos te esperan" },
      { x: 1260, y: 420, title: "SALTACHISPAS", text: "Se agacha y salta hacia ti · al caer suelta ondas por el suelo: ¡salta!" },
      { x: 2180, y: 380, title: "PLATAFORMA MÓVIL", text: "Espera a que vuelva si la pierdes" }
    ],
    hardware: [
      { type: "chip", x: 1080, y: 370 },
      { type: "stick", x: 2770, y: 350 },
      { type: "memory", x: 3280, y: 330 }
    ],
    goal: GOAL(4440, 500)
  };

  /* ======================= S22 · REFINERÍA DE PLASMA ======================= */
  const S22 = {
    id: 22,
    name: "Nivel 22: Refinería de Plasma",
    shortName: "Refinería de Plasma",
    objective: "OBJETIVO: ATRAVIESA LA REFINERÍA BAJO EL FUEGO DE LAS COMETAS",
    musicMood: "foundry",
    worldWidth: 4800,
    pitY: 655,
    parTime: 90,
    spawn: { x: 80, y: 450 },
    theme: THEMES.foundry,
    platforms: [
      S(0, 530, 440),
      FR(540, 500, 110),
      FR(740, 470, 110),
      FR(940, 500, 110),
      S(1140, 520, 600),
      S(1840, 460, 220),
      S(2160, 520, 700),
      MY(2960, 420, 130, 100, 70),
      S(3200, 440, 240),
      FR(3540, 460, 110),
      FR(3740, 430, 110),
      S(3940, 500, 760)
    ],
    laserBarriers: [LASER(1420, 520, 140, 1.8, 0), LASER(4200, 500, 140, 1.6, 0.6)],
    hazards: [SPK(2400, 520, 120), SPK(4400, 500, 80)],
    enemies: [
      { type: "bomb-kite", x: 1300, y: 250, minX: 1160, maxX: 1720, speed: 80 },
      { type: "crawler-01", x: 1600, y: 520, minX: 1440, maxX: 1730, speed: 85 },
      { type: "spark-hopper", x: 2650, y: 520, minX: 2530, maxX: 2850 },
      { type: "bomb-kite", x: 2300, y: 240, minX: 2160, maxX: 2860, speed: 95 },
      { type: "hover-eye", x: 3320, y: 330, ampY: 28, speed: 2.3, phase: 1 },
      { type: "spark-hopper", x: 4000, y: 500, minX: 3950, maxX: 4190 },
      { type: "bomb-kite", x: 4300, y: 250, minX: 3960, maxX: 4680, speed: 100 },
      { type: "crawler-01", x: 4500, y: 500, minX: 4220, maxX: 4690, speed: 90 }
    ],
    hints: [
      { x: 200, y: 410, title: "REFINERÍA DE PLASMA", text: "Las plataformas frágiles caen 1 s después de pisarlas" },
      { x: 1180, y: 400, title: "COMETA BOMBARDERA", text: "Suelta bombas cuando pasas por debajo: no te pares bajo ella" },
      { x: 3220, y: 330, title: "PLASMA", text: "Barrera láser intermitente al final: espera su ciclo" }
    ],
    hardware: [
      { type: "chip", x: 795, y: 400 },
      { type: "stick", x: 1950, y: 330 },
      { type: "memory", x: 3795, y: 360 }
    ],
    goal: GOAL(4620, 500)
  };

  /* ======================= S23 · AUTOPISTA ESTELAR ======================= */
  const S23 = {
    id: 23,
    name: "Nivel 23: Autopista Estelar",
    shortName: "Autopista Estelar",
    objective: "OBJETIVO: RECORRE LA AUTOPISTA DE DATOS SOBRE EL VACÍO",
    musicMood: "cyber",
    worldWidth: 5400,
    pitY: 655,
    parTime: 100,
    spawn: { x: 80, y: 440 },
    theme: THEMES.highway,
    platforms: [
      S(0, 520, 500),
      MX(600, 480, 140, 200, 85),
      S(1080, 500, 400),
      F(1560, 420, 120),
      F(1760, 360, 120),
      F(1960, 420, 120),
      S(2160, 520, 640),
      MX(2900, 460, 140, 220, 90, 1.2),
      S(3420, 480, 300),
      S(3820, 520, 520),
      MY(4440, 420, 130, 110, 75),
      S(4680, 480, 640)
    ],
    hazards: [SPK(4000, 520, 120)],
    enemies: [
      { type: "crawler-01", x: 1250, y: 500, minX: 1100, maxX: 1460, speed: 85 },
      { type: "hover-eye", x: 1820, y: 260, ampY: 30, speed: 2.4, phase: 0 },
      { type: "bomb-kite", x: 2400, y: 250, minX: 2180, maxX: 2780, speed: 90 },
      { type: "spark-hopper", x: 2600, y: 520, minX: 2420, maxX: 2790 },
      { type: "prism-turret", x: 3600, y: 480, mount: "floor", facing: -1, offset: 0.5 },
      { type: "spark-hopper", x: 4200, y: 520, minX: 4130, maxX: 4330 },
      { type: "kamikaze-circuit", x: 3880, y: 520, minX: 3830, maxX: 3990 },
      { type: "bomb-kite", x: 4900, y: 260, minX: 4700, maxX: 5300, speed: 100 },
      { type: "crawler-01", x: 4950, y: 480, minX: 4700, maxX: 5150, speed: 95 }
    ],
    hints: [
      { x: 220, y: 400, title: "AUTOPISTA ESTELAR", text: "Plataformas móviles sobre el vacío: súbete en el momento justo" },
      { x: 2200, y: 400, title: "HOLO-BANDERA", text: "Si caes, volverás aquí" },
      { x: 3440, y: 360, title: "TORRETA PRISMA", text: "Atácala por detrás o durante su enfriamiento" }
    ],
    hardware: [
      { type: "chip", x: 1820, y: 300 },
      { type: "stick", x: 3570, y: 300 },
      { type: "memory", x: 4505, y: 350 }
    ],
    checkpoints: [{ x: 2300, y: 520, act: 2 }],
    acts: ["Carriles de entrada", "Enlace exterior"],
    goal: GOAL(5220, 480)
  };

  /* ======================= S24 · FARO DE SEÑALES (vertical) ======================= */
  function buildFaro() {
    const H = 2400;
    const P = [];
    towerShell(P, H);
    P.push(S(36, 2260, 1128, 140));
    // Tramo 1: zigzag de repisas
    P.push(S(840, 2170, 220, 24), S(520, 2080, 200, 24), S(200, 1990, 220, 24));
    // Corriente ascendente pegada al muro izquierdo
    P.push(S(200, 1580, 260, 24));
    // Tramo 2
    P.push(S(560, 1490, 200, 24), S(880, 1400, 240, 24), S(560, 1310, 180, 24), S(240, 1220, 200, 24));
    P.push(FR(560, 1130, 140));
    P.push(S(860, 1040, 270, 24));
    // Segunda corriente junto al muro derecho
    P.push(S(760, 640, 230, 24));
    // Tramo 3 hacia la antena
    P.push(S(460, 550, 200, 24), S(140, 460, 220, 24), MX(420, 370, 140, 160, 70), S(780, 280, 384, 28));
    return {
      id: 24,
      name: "Nivel 24: Faro de Señales",
      shortName: "Faro de Señales",
      objective: "OBJETIVO: SUBE HASTA LA LINTERNA DEL FARO",
      musicMood: "tower",
      worldWidth: 1200,
      worldHeight: H,
      pitY: H + 40,
      parTime: 95,
      spawn: { x: 110, y: 2170 },
      theme: THEMES.tower,
      platforms: P,
      airStreams: [
        { x: 66, y: 1540, w: 110, h: 450, liftSpeed: 440 },
        { x: 1040, y: 600, w: 110, h: 440, liftSpeed: 450 }
      ],
      hazards: [SPK(400, 2260, 120)],
      enemies: [
        { type: "spark-hopper", x: 700, y: 2260, minX: 560, maxX: 1150 },
        { type: "hover-eye", x: 620, y: 1880, ampY: 24, speed: 2.2, phase: 0 },
        { type: "hover-eye", x: 700, y: 1350, ampY: 26, speed: 2.4, phase: 1 },
        { type: "bomb-kite", x: 500, y: 1150, minX: 300, maxX: 1100, speed: 70 },
        { type: "crawler-01", x: 950, y: 1040, minX: 870, maxX: 1120, speed: 70 },
        { type: "hover-eye", x: 560, y: 760, ampY: 24, speed: 2.5, phase: 2 },
        { type: "bomb-kite", x: 600, y: 160, minX: 360, maxX: 1100, speed: 85 },
        { type: "spark-hopper", x: 900, y: 280, minX: 790, maxX: 1150 }
      ],
      hints: [
        { x: 260, y: 2150, title: "FARO DE SEÑALES", text: "Sube por el faro: un fallo y vuelves abajo" },
        { x: 230, y: 1900, title: "CORRIENTE", text: "Entra en la corriente pegada al muro y sal hacia la derecha" },
        { x: 900, y: 960, title: "SEGUNDA CORRIENTE", text: "Al otro lado del faro · planea para clavar el aterrizaje" }
      ],
      hardware: [
        { type: "chip", x: 300, y: 1930 },
        { type: "stick", x: 1000, y: 1340 },
        { type: "memory", x: 240, y: 400 }
      ],
      checkpoints: [{ x: 960, y: 1040, act: 2 }],
      acts: ["Base del faro", "Linterna"],
      goal: GOAL(1060, 280)
    };
  }

  /* ======================= S25 · MUELLES ORBITALES ======================= */
  const S25 = {
    id: 25,
    name: "Nivel 25: Muelles Orbitales",
    shortName: "Muelles Orbitales",
    objective: "OBJETIVO: PLANEA ENTRE LOS MUELLES DE LA ESTACIÓN",
    musicMood: "orbital",
    worldWidth: 5300,
    pitY: 655,
    parTime: 95,
    spawn: { x: 80, y: 440 },
    theme: THEMES.orbital,
    platforms: [
      S(0, 520, 420),
      F(520, 440, 150),
      F(780, 380, 150),
      F(1040, 440, 150),
      S(1300, 520, 420),
      S(2060, 500, 360),
      MX(2520, 440, 140, 240, 85),
      S(3100, 480, 300),
      F(3500, 400, 130),
      F(3740, 330, 130),
      S(3980, 500, 520),
      F(4600, 430, 140),
      S(4840, 500, 420)
    ],
    hazards: [SPK(2200, 500, 90)],
    enemies: [
      { type: "hover-eye", x: 840, y: 270, ampY: 26, speed: 2.2, phase: 0 },
      { type: "spark-hopper", x: 1500, y: 520, minX: 1320, maxX: 1710 },
      { type: "bomb-kite", x: 1700, y: 300, minX: 1360, maxX: 2380, speed: 90 },
      { type: "crawler-01", x: 2320, y: 500, minX: 2300, maxX: 2410, speed: 70 },
      { type: "hover-eye", x: 2900, y: 330, ampY: 30, speed: 2.4, phase: 1 },
      { type: "spark-hopper", x: 3250, y: 480, minX: 3110, maxX: 3390 },
      { type: "bomb-kite", x: 4200, y: 260, minX: 4000, maxX: 4480, speed: 95 },
      { type: "crawler-01", x: 4300, y: 500, minX: 4000, maxX: 4490, speed: 90 },
      { type: "glitch-mimic", x: 4660, y: 430, disguise: "bit" }
    ],
    hints: [
      { x: 200, y: 400, title: "MUELLES ORBITALES", text: "Mantén pulsado salto en el aire: el láser plantar te hace planear" },
      { x: 1520, y: 400, title: "GRAN SALTO", text: "Coge carrerilla y planea hasta el siguiente muelle" },
      { x: 3120, y: 360, title: "ESCALERA ESTELAR", text: "Arriba espera una pieza de hardware" }
    ],
    hardware: [
      { type: "chip", x: 855, y: 320 },
      { type: "stick", x: 3805, y: 250 },
      { type: "memory", x: 4670, y: 330 }
    ],
    goal: GOAL(5160, 500)
  };

  /* ======================= S26 · INVERNADERO NOCTURNO ======================= */
  const S26 = {
    id: 26,
    name: "Nivel 26: Invernadero Nocturno",
    shortName: "Invernadero Nocturno",
    objective: "OBJETIVO: CRUZA EL INVERNADERO Y SUBE POR LA CORRIENTE DE ROCÍO",
    musicMood: "gardens",
    lighting: "night",
    worldWidth: 6400,
    pitY: 655,
    parTime: 115,
    spawn: { x: 80, y: 460 },
    theme: THEMES.gardensNight,
    platforms: [
      S(0, 540, 600),
      S(700, 480, 240),
      S(1040, 420, 240),
      S(1380, 540, 700),
      F(2180, 450, 140),
      F(2420, 390, 140),
      S(2660, 500, 600),
      FR(3360, 470, 110),
      FR(3560, 440, 110),
      FR(3760, 470, 110),
      S(3960, 520, 520),
      S(4680, 220, 300, 24),
      F(5080, 280, 160),
      S(5340, 360, 260, 24),
      S(5700, 460, 640)
    ],
    airStreams: [{ x: 4520, y: 140, w: 110, h: 380, liftSpeed: 440 }],
    hazards: [SPK(1700, 540, 100), SPK(4200, 520, 90)],
    enemies: [
      { type: "spark-hopper", x: 1500, y: 540, minX: 1390, maxX: 1690 },
      { type: "spark-hopper", x: 1900, y: 540, minX: 1810, maxX: 2070 },
      { type: "hover-eye", x: 2300, y: 300, ampY: 26, speed: 2.3, phase: 0 },
      { type: "bomb-kite", x: 2900, y: 280, minX: 2680, maxX: 3240, speed: 90 },
      { type: "crawler-01", x: 3100, y: 500, minX: 2980, maxX: 3250, speed: 85 },
      { type: "glitch-mimic", x: 4050, y: 520, disguise: "bit" },
      { type: "spark-hopper", x: 4380, y: 520, minX: 4300, maxX: 4470 },
      { type: "hover-eye", x: 5200, y: 160, ampY: 22, speed: 2.6, phase: 1 },
      { type: "bomb-kite", x: 6000, y: 260, minX: 5720, maxX: 6320, speed: 100 },
      { type: "spark-hopper", x: 5950, y: 460, minX: 5800, maxX: 6150 }
    ],
    hints: [
      { x: 200, y: 420, title: "INVERNADERO NOCTURNO", text: "Las flores de neón iluminan el camino" },
      { x: 2700, y: 400, title: "HOLO-BANDERA", text: "Acto 2: el puente de cristal se rompe bajo tus pies" },
      { x: 4100, y: 400, title: "CORRIENTE DE ROCÍO", text: "Salta a la corriente sobre el foso: te sube a la ruta alta" }
    ],
    hardware: [
      { type: "chip", x: 1110, y: 360 },
      { type: "stick", x: 2490, y: 320 },
      { type: "memory", x: 5160, y: 220 }
    ],
    checkpoints: [{ x: 2900, y: 500, act: 2 }],
    acts: ["Bancales", "Cúpula de cristal"],
    goal: GOAL(6240, 460)
  };

  /* ======================= S27 · CRISOL PROFUNDO ======================= */
  const S27 = {
    id: 27,
    name: "Nivel 27: Crisol Profundo",
    shortName: "Crisol Profundo",
    objective: "OBJETIVO: DESCIENDE AL CRISOL Y SAL ANTES DE QUE TE ALCANCE EL PLASMA",
    musicMood: "foundry",
    worldWidth: 6800,
    pitY: 655,
    parTime: 125,
    spawn: { x: 80, y: 450 },
    theme: THEMES.foundryDeep,
    platforms: [
      S(0, 530, 480),
      S(580, 470, 200),
      S(880, 530, 620),
      FR(1600, 490, 110),
      FR(1800, 450, 110),
      S(2000, 500, 300),
      MX(2400, 470, 140, 240, 90),
      S(2900, 520, 700),
      S(3700, 450, 200),
      S(4000, 380, 200),
      S(4300, 450, 200),
      S(4600, 530, 800),
      FR(5500, 480, 110),
      MY(5700, 400, 130, 110, 70),
      FR(5950, 470, 110),
      S(6150, 520, 600)
    ],
    laserBarriers: [LASER(1180, 530, 140, 1.7, 0), LASER(4850, 530, 140, 1.5, 0.3), LASER(5200, 530, 140, 1.5, 1.2)],
    hazards: [SPK(1300, 530, 100), SPK(3300, 520, 100), SPK(5020, 530, 80)],
    enemies: [
      { type: "crawler-01", x: 1000, y: 530, minX: 900, maxX: 1170, speed: 85 },
      { type: "bomb-kite", x: 1700, y: 260, minX: 1500, maxX: 2280, speed: 90 },
      { type: "spark-hopper", x: 2100, y: 500, minX: 2010, maxX: 2290 },
      { type: "spark-hopper", x: 3050, y: 520, minX: 2920, maxX: 3290 },
      { type: "spark-hopper", x: 3450, y: 520, minX: 3410, maxX: 3590 },
      { type: "bomb-kite", x: 4000, y: 200, minX: 3700, maxX: 4500, speed: 95 },
      { type: "hover-eye", x: 4150, y: 260, ampY: 24, speed: 2.5, phase: 1 },
      { type: "crawler-01", x: 4700, y: 530, minX: 4620, maxX: 4840, speed: 90 },
      { type: "kamikaze-circuit", x: 5300, y: 530, minX: 5220, maxX: 5390 },
      { type: "bomb-kite", x: 5800, y: 240, minX: 5480, maxX: 6100, speed: 100 },
      { type: "spark-hopper", x: 6350, y: 520, minX: 6170, maxX: 6560 },
      { type: "prism-turret", x: 6500, y: 520, mount: "floor", facing: -1, offset: 0.8 }
    ],
    hints: [
      { x: 200, y: 410, title: "CRISOL PROFUNDO", text: "Plasma, láseres y frágiles: mide cada salto" },
      { x: 2940, y: 400, title: "HOLO-BANDERA", text: "Acto 2: la pirámide de enfriamiento" },
      { x: 4620, y: 410, title: "DOBLE LÁSER", text: "Dos barreras desfasadas: cruza de una en una" }
    ],
    hardware: [
      { type: "chip", x: 680, y: 400 },
      { type: "stick", x: 4100, y: 300 },
      { type: "memory", x: 5765, y: 330 }
    ],
    checkpoints: [{ x: 3000, y: 520, act: 2 }],
    acts: ["Canales de colada", "Pirámide de enfriamiento"],
    goal: GOAL(6660, 520)
  };

  /* ======================= S28 · RED DE TRÁNSITO ======================= */
  const S28 = {
    id: 28,
    name: "Nivel 28: Red de Tránsito",
    shortName: "Red de Tránsito",
    objective: "OBJETIVO: SALTA ENTRE LOS NODOS DE LA RED DE TRÁNSITO",
    musicMood: "cyber",
    worldWidth: 7100,
    pitY: 655,
    parTime: 130,
    spawn: { x: 80, y: 440 },
    theme: THEMES.highwayTransit,
    platforms: [
      S(0, 520, 520),
      S(620, 460, 180),
      S(900, 400, 180),
      S(1180, 460, 180),
      S(1460, 520, 600),
      MX(2160, 480, 140, 260, 95),
      S(2760, 500, 500),
      F(3360, 420, 140),
      S(3600, 520, 600),
      F(4300, 440, 120),
      F(4520, 380, 120),
      F(4740, 320, 120),
      F(4960, 380, 120),
      F(5180, 440, 120),
      S(5400, 520, 600),
      MX(6100, 460, 140, 200, 90, 0.8),
      S(6560, 500, 500)
    ],
    hazards: [SPK(1700, 520, 100), SPK(3000, 500, 90), SPK(5640, 520, 110)],
    enemies: [
      { type: "hover-eye", x: 980, y: 290, ampY: 26, speed: 2.3, phase: 0 },
      { type: "spark-hopper", x: 1550, y: 520, minX: 1470, maxX: 1690 },
      { type: "bomb-kite", x: 1800, y: 260, minX: 1480, maxX: 2040, speed: 90 },
      { type: "crawler-01", x: 1900, y: 520, minX: 1810, maxX: 2050, speed: 90 },
      { type: "spark-hopper", x: 2850, y: 500, minX: 2770, maxX: 2990 },
      { type: "prism-turret", x: 3200, y: 500, mount: "floor", facing: -1, offset: 0.4 },
      { type: "kamikaze-circuit", x: 3900, y: 520, minX: 3700, maxX: 4190 },
      { type: "bomb-kite", x: 4600, y: 160, minX: 4300, maxX: 5300, speed: 95 },
      { type: "hover-eye", x: 4850, y: 230, ampY: 24, speed: 2.6, phase: 1.5 },
      { type: "spark-hopper", x: 5480, y: 520, minX: 5410, maxX: 5630 },
      { type: "spark-hopper", x: 5850, y: 520, minX: 5760, maxX: 5990 },
      { type: "bomb-kite", x: 6700, y: 280, minX: 6560, maxX: 7040, speed: 100 },
      { type: "crawler-01", x: 6800, y: 500, minX: 6580, maxX: 6900, speed: 95 }
    ],
    hints: [
      { x: 220, y: 400, title: "RED DE TRÁNSITO", text: "Nodos flotantes y vías móviles" },
      { x: 3640, y: 400, title: "HOLO-BANDERA", text: "Acto 2: el arco de nodos" },
      { x: 4320, y: 330, title: "ARCO DE NODOS", text: "Cinco nodos en arco bajo una Cometa: no te detengas" }
    ],
    hardware: [
      { type: "chip", x: 990, y: 340 },
      { type: "stick", x: 3430, y: 360 },
      { type: "memory", x: 4800, y: 260 }
    ],
    checkpoints: [{ x: 3760, y: 520, act: 2 }],
    acts: ["Nodos de cercanías", "Arco exterior"],
    goal: GOAL(6960, 500)
  };

  /* ======================= S29 · AGUJA DEL HORIZONTE (vertical) ======================= */
  function buildAguja() {
    const H = 2800;
    const P = [];
    towerShell(P, H);
    P.push(S(36, 2660, 1128, 140));
    // Tramo 1
    P.push(S(820, 2570, 200, 24), FR(520, 2480, 140), S(200, 2390, 200, 24));
    P.push(MX(480, 2300, 140, 260, 75));
    P.push(S(900, 2210, 220, 24), S(600, 2120, 180, 24), S(300, 2030, 180, 24));
    // Corriente izquierda
    P.push(S(220, 1580, 240, 24));
    // Tramo 2
    P.push(S(560, 1490, 180, 24), S(860, 1400, 270, 24), FR(600, 1310, 140), S(300, 1220, 180, 24));
    P.push(MX(480, 1130, 140, 300, 80, 1));
    P.push(S(900, 1040, 220, 24), S(600, 950, 160, 24), S(300, 860, 180, 24));
    // Corriente izquierda superior
    P.push(S(220, 420, 240, 24));
    // Cima
    P.push(S(560, 330, 200, 24), S(820, 240, 344, 28));
    return {
      id: 29,
      name: "Nivel 29: Aguja del Horizonte",
      shortName: "Aguja del Horizonte",
      objective: "OBJETIVO: ESCALA LA AGUJA HASTA EL HORIZONTE",
      musicMood: "tower",
      lighting: "night",
      worldWidth: 1200,
      worldHeight: H,
      pitY: H + 40,
      parTime: 120,
      spawn: { x: 110, y: 2570 },
      theme: THEMES.towerDawn,
      platforms: P,
      airStreams: [
        { x: 66, y: 1540, w: 110, h: 490, liftSpeed: 450 },
        { x: 66, y: 380, w: 110, h: 480, liftSpeed: 450 }
      ],
      hazards: [SPK(500, 2660, 140), SPK(860, 1400, 80)],
      enemies: [
        { type: "spark-hopper", x: 900, y: 2660, minX: 700, maxX: 1150 },
        { type: "hover-eye", x: 700, y: 2380, ampY: 24, speed: 2.3, phase: 0 },
        { type: "bomb-kite", x: 700, y: 2060, minX: 300, maxX: 1120, speed: 75 },
        { type: "hover-eye", x: 760, y: 1800, ampY: 26, speed: 2.5, phase: 1 },
        { type: "spark-hopper", x: 1020, y: 1400, minX: 950, maxX: 1125 },
        { type: "bomb-kite", x: 600, y: 1150, minX: 300, maxX: 1100, speed: 85 },
        { type: "hover-eye", x: 700, y: 760, ampY: 26, speed: 2.6, phase: 2 },
        { type: "crawler-01", x: 980, y: 1040, minX: 910, maxX: 1110, speed: 80 },
        { type: "bomb-kite", x: 700, y: 120, minX: 400, maxX: 1120, speed: 95 },
        { type: "spark-hopper", x: 1000, y: 240, minX: 830, maxX: 1150 }
      ],
      hints: [
        { x: 260, y: 2550, title: "AGUJA DEL HORIZONTE", text: "La subida más alta de la estación" },
        { x: 260, y: 1950, title: "CORRIENTE", text: "Súbete y sal hacia la derecha en lo alto" },
        { x: 980, y: 960, title: "HOLO-BANDERA", text: "Última corriente arriba a la izquierda" }
      ],
      hardware: [
        { type: "chip", x: 590, y: 2420 },
        { type: "stick", x: 670, y: 1250 },
        { type: "memory", x: 320, y: 360 }
      ],
      checkpoints: [{ x: 1000, y: 1040, act: 2 }],
      acts: ["Fuste", "Horizonte"],
      goal: GOAL(1080, 240)
    };
  }

  /* ======================= S30 · UMBRAL DEL HORIZONTE (final) ======================= */
  const S30 = {
    id: 30,
    name: "Nivel 30: Umbral del Horizonte",
    shortName: "Umbral del Horizonte",
    objective: "OBJETIVO: CRUZA EL UMBRAL Y CIERRA EL HYPER CIRCUIT",
    musicMood: "orbital",
    worldWidth: 8300,
    pitY: 655,
    parTime: 160,
    spawn: { x: 80, y: 440 },
    theme: THEMES.orbitalDusk,
    platforms: [
      // Acto 1
      S(0, 520, 480),
      F(580, 450, 140),
      F(820, 390, 140),
      F(1060, 450, 140),
      S(1300, 520, 640),
      FR(2040, 480, 110),
      FR(2240, 440, 110),
      S(2440, 500, 500),
      // Acto 2
      MX(3040, 460, 140, 220, 90),
      S(3500, 480, 300),
      S(4140, 500, 560),
      F(4800, 420, 140),
      F(5040, 360, 140),
      S(5280, 440, 500),
      // Acto 3
      S(5980, 180, 320, 24),
      F(6400, 240, 140),
      MX(6640, 260, 140, 240, 85, 0.5),
      S(7140, 320, 260, 24),
      S(7500, 500, 760)
    ],
    airStreams: [{ x: 5820, y: 120, w: 110, h: 400, liftSpeed: 450 }],
    laserBarriers: [LASER(4400, 500, 140, 1.6, 0)],
    hazards: [SPK(1600, 520, 100), SPK(4560, 500, 80), SPK(7700, 500, 100)],
    enemies: [
      { type: "hover-eye", x: 880, y: 280, ampY: 26, speed: 2.3, phase: 0 },
      { type: "spark-hopper", x: 1400, y: 520, minX: 1310, maxX: 1590 },
      { type: "spark-hopper", x: 1800, y: 520, minX: 1710, maxX: 1930 },
      { type: "bomb-kite", x: 1700, y: 280, minX: 1320, maxX: 2300, speed: 95 },
      { type: "crawler-01", x: 2700, y: 500, minX: 2460, maxX: 2920, speed: 95 },
      { type: "hover-eye", x: 3260, y: 330, ampY: 30, speed: 2.5, phase: 1 },
      { type: "prism-turret", x: 3700, y: 480, mount: "floor", facing: -1, offset: 0.3 },
      { type: "bomb-kite", x: 4300, y: 260, minX: 4150, maxX: 4690, speed: 100 },
      { type: "spark-hopper", x: 4200, y: 500, minX: 4150, maxX: 4390 },
      { type: "kamikaze-circuit", x: 4620, y: 500, minX: 4580, maxX: 4690 },
      { type: "bomb-kite", x: 5400, y: 220, minX: 5290, maxX: 5770, speed: 100 },
      { type: "spark-hopper", x: 5500, y: 440, minX: 5300, maxX: 5770 },
      { type: "hover-eye", x: 6500, y: 120, ampY: 22, speed: 2.7, phase: 2 },
      { type: "spark-hopper", x: 7250, y: 320, minX: 7150, maxX: 7390 },
      { type: "bomb-kite", x: 7900, y: 280, minX: 7520, maxX: 8240, speed: 105 },
      { type: "spark-hopper", x: 7900, y: 500, minX: 7820, maxX: 8100 },
      { type: "crawler-01", x: 7560, y: 500, minX: 7510, maxX: 7690, speed: 100 },
      { type: "glitch-mimic", x: 8000, y: 500, disguise: "bit" }
    ],
    hints: [
      { x: 200, y: 400, title: "UMBRAL DEL HORIZONTE", text: "El último sector del Hyper Circuit: todo lo aprendido" },
      { x: 2480, y: 380, title: "HOLO-BANDERA", text: "Acto 2: el gran salto · planea hasta el muelle" },
      { x: 5320, y: 330, title: "HOLO-BANDERA", text: "Acto 3: corriente al cielo y descenso final" }
    ],
    hardware: [
      { type: "chip", x: 890, y: 330 },
      { type: "stick", x: 5110, y: 290 },
      { type: "memory", x: 6470, y: 180 }
    ],
    checkpoints: [{ x: 2600, y: 500, act: 2 }, { x: 5420, y: 440, act: 3 }],
    acts: ["Rompeolas", "Muelle del umbral", "Cielo del horizonte"],
    goal: GOAL(8160, 500)
  };

  // Se insertan ANTES del sector secreto (que debe ir siempre al final de LEVELS)
  const secretAt = LEVELS.findIndex((lv) => lv.secret);
  const block = [S21, S22, S23, buildFaro(), S25, S26, S27, S28, buildAguja(), S30];
  if (secretAt >= 0) LEVELS.splice(secretAt, 0, ...block);
  else LEVELS.push(...block);
})();

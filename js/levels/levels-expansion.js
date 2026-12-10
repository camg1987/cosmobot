"use strict";
/* Datos de los sectores 6-10 (cada uno con un "modo" de juego propio, ver js/modes/) */

LEVELS.push(
  // S06 · Muelle Orbital CosmoPad: sector de plataformas a pie (js/levels/levels-orbital.js)
  buildOrbitalS06(),

  {
    id: 7,
    name: "Nivel 7: Núcleo Magnético",
    shortName: "Núcleo Magnético",
    mode: "magnet",
    objective: "OBJETIVO: DESCIENDE AL FONDO DEL POZO",
    musicMood: "magnet",
    worldWidth: 1200,
    worldHeight: 2800,
    pitY: 2900,
    spawn: { x: 90, y: 356 },
    theme: {
      style: "magnet-core",
      skyTop: "#070B1A",
      skyBottom: "#1A0B24",
      circuitLine: "rgba(56, 189, 248, 0.25)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(244, 63, 94, 0.5)",
      platformTop: "#F8FAFC",
      platformBody: "#1E1B2E",
      platformTrim: "#38BDF8",
      platformBorder: "#818CF8"
    },
    platforms: [
      // Fuste del pozo
      { x: 0, y: 0, w: 36, h: 2800, kind: "solid" },
      { x: 1164, y: 0, w: 36, h: 2800, kind: "solid" },
      { x: 36, y: 0, w: 1128, h: 40, kind: "solid" },
      // Sala 1 (hueco a la derecha)
      { x: 36, y: 400, w: 904, h: 30, kind: "solid" },
      // Sala 2 (hueco a la izquierda)
      { x: 260, y: 800, w: 904, h: 30, kind: "solid" },
      // Sala 3 (hueco derecho sellado por compuerta de Pilón 1)
      { x: 36, y: 1200, w: 864, h: 30, kind: "solid" },
      { x: 900, y: 1200, w: 264, h: 30, kind: "gate", gateId: 1, customDraw: true, noRespawn: true },
      // Sala 4 (hueco a la izquierda) + plataforma móvil
      { x: 300, y: 1600, w: 864, h: 30, kind: "solid" },
      { x: 560, y: 1440, w: 120, h: 20, kind: "moving", moveAxis: "x", range: 220, speed: 90, phase: 0 },
      // Sala 5 (hueco derecho sellado por compuerta de Pilón 2)
      { x: 36, y: 2000, w: 844, h: 30, kind: "solid" },
      { x: 880, y: 2000, w: 284, h: 30, kind: "gate", gateId: 2, customDraw: true, noRespawn: true },
      // Sala 6 (fondo del núcleo)
      { x: 36, y: 2760, w: 1128, h: 40, kind: "solid" },
      { x: 200, y: 2500, w: 160, h: 24, kind: "solid" },
      { x: 780, y: 2420, w: 180, h: 24, kind: "solid" }
    ],
    hazards: [
      { type: "plasma-spikes", x: 420, y: 382, w: 280, h: 18 },
      { type: "plasma-spikes", x: 420, y: 1582, w: 460, h: 18 },
      { type: "plasma-spikes", x: 360, y: 2742, w: 200, h: 18 }
    ],
    airStreams: [
      { x: 600, y: 2300, w: 90, h: 460, liftSpeed: 380 }
    ],
    magBlocks: [
      { x: 250, y: 990, pol: "north" },
      { x: 420, y: 1820, pol: "south" }
    ],
    magArcs: [
      { x: 740, y: 40, w: 36, h: 360, pol: "north" },
      { x: 210, y: 1230, w: 36, h: 370, pol: "north" }
    ],
    enemies: [
      { type: "crawler-01", x: 820, y: 400, minX: 760, maxX: 930, speed: 80 },
      { type: "prism-turret", x: 640, y: 800, mount: "floor", offset: 0, facing: 1 },
      { type: "prism-turret", x: 600, y: 830, mount: "ceiling", offset: 1.4, facing: -1 },
      { type: "pylon-battery", x: 820, y: 1200, mount: "floor", gateId: 1 },
      { type: "hover-eye", x: 700, y: 1340, ampY: 26, speed: 2.2, phase: 0 },
      { type: "hover-eye", x: 1000, y: 1300, ampY: 22, speed: 2.5, phase: 1.2 },
      { type: "pylon-battery", x: 860, y: 1630, mount: "ceiling", gateId: 2 },
      { type: "hover-eye", x: 560, y: 1760, ampY: 24, speed: 2.4, phase: 0.6 },
      { type: "prism-turret", x: 900, y: 2760, mount: "floor", offset: 0.6, facing: 1 },
      { type: "kamikaze-circuit", x: 500, y: 2760, minX: 380, maxX: 760 },
      { type: "hover-eye", x: 450, y: 2440, ampY: 26, speed: 2.3, phase: 2.0 },
      { type: "crawler-01", x: 700, y: 2760, minX: 580, maxX: 800, speed: 85 }
    ],
    hints: [
      { x: 230, y: 120, title: "GRAVEDAD INVERTIDA", text: "E / C / ◎ invierte la gravedad: camina por el techo" },
      { x: 900, y: 600, title: "TORRETA PRISMA", text: "Esquiva su láser por el techo y cae encima para aplastarla" },
      { x: 500, y: 900, title: "RAYO MAGNÉTICO", text: "F (táctil: toca el bloque) lo engancha · F / toca el blanco para lanzarlo" },
      { x: 520, y: 1290, title: "BATERÍA PILÓN", text: "Inmune al blaster: lánzale un bloque para abrir la compuerta" }
    ],
    hardware: [
      { type: "chip", x: 1110, y: 62 },
      { type: "stick", x: 90, y: 1255 },
      { type: "memory", x: 645, y: 2330 }
    ],
    goal: { x: 1060, y: 2760, w: 54, h: 82 }
  },

  {
    id: 8,
    name: "Nivel 8: Fábrica de Ritmo",
    shortName: "Fábrica de Ritmo",
    mode: "beat",
    objective: "OBJETIVO: SIGUE EL COMPÁS HASTA EL PORTAL",
    musicMood: "beat",
    worldWidth: 4920,
    pitY: 655,
    spawn: { x: 80, y: 496 },
    beat: { bpm: 120 },
    theme: {
      style: "beat-factory",
      skyTop: "#12051F",
      skyBottom: "#2A0A3D",
      circuitLine: "rgba(244, 114, 182, 0.3)",
      orbitalStructure: "rgba(39, 20, 60, 0.78)",
      orbitalAccent: "rgba(244, 114, 182, 0.55)",
      platformTop: "#F8FAFC",
      platformBody: "#2E1065",
      platformTrim: "#F472B6",
      platformBorder: "#C084FC"
    },
    platforms: [
      { x: 0, y: 540, w: 540, h: 90, kind: "solid" },
      { x: 620, y: 500, w: 150, h: 22, kind: "beat", color: "red", customDraw: true, noRespawn: true },
      { x: 840, y: 470, w: 150, h: 22, kind: "beat", color: "blue", customDraw: true, noRespawn: true },
      { x: 1060, y: 500, w: 150, h: 22, kind: "beat", color: "red", customDraw: true, noRespawn: true },
      { x: 1280, y: 530, w: 440, h: 100, kind: "solid" },
      { x: 1800, y: 540, w: 600, h: 90, kind: "solid" },
      { x: 2480, y: 500, w: 140, h: 22, kind: "beat", color: "blue", customDraw: true, noRespawn: true },
      { x: 2690, y: 450, w: 140, h: 22, kind: "beat", color: "red", customDraw: true, noRespawn: true },
      { x: 2900, y: 410, w: 140, h: 22, kind: "beat", color: "blue", customDraw: true, noRespawn: true },
      { x: 3110, y: 450, w: 140, h: 22, kind: "beat", color: "red", customDraw: true, noRespawn: true },
      { x: 3320, y: 500, w: 140, h: 22, kind: "beat", color: "blue", customDraw: true, noRespawn: true },
      { x: 3540, y: 530, w: 420, h: 100, kind: "solid" },
      { x: 4040, y: 500, w: 160, h: 22, kind: "beat", color: "red", customDraw: true, noRespawn: true },
      { x: 4270, y: 480, w: 160, h: 22, kind: "beat", color: "blue", customDraw: true, noRespawn: true },
      { x: 4500, y: 520, w: 420, h: 110, kind: "solid" }
    ],
    pistons: [
      { x: 1380, w: 64, topY: 200, bottomY: 530 },
      { x: 1560, w: 64, topY: 200, bottomY: 530 },
      { x: 3640, w: 64, topY: 200, bottomY: 530 },
      { x: 3800, w: 64, topY: 200, bottomY: 530 }
    ],
    beatLasers: [
      { x: 1940, y: 390, w: 14, h: 150 },
      { x: 2090, y: 390, w: 14, h: 150 },
      { x: 2240, y: 390, w: 14, h: 150 }
    ],
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 300, y: 540, minX: 220, maxX: 520, speed: 80 },
      { type: "glitch-mimic", x: 1500, y: 530, disguise: "bit" },
      { type: "glitch-mimic", x: 2120, y: 540, disguise: "bit" },
      { type: "kamikaze-circuit", x: 3700, y: 530, minX: 3560, maxX: 3940 },
      { type: "hover-eye", x: 2950, y: 290, ampY: 26, speed: 2.4, phase: 0.4 },
      { type: "glitch-mimic", x: 3200, y: 330, disguise: "platform" },
      { type: "glitch-mimic", x: 4680, y: 420, disguise: "platform" }
    ],
    hints: [
      { x: 270, y: 400, title: "FÁBRICA DE RITMO", text: "Plataformas ROJAS y AZULES cambian cada 4 tiempos" },
      { x: 900, y: 330, title: "EN EL BEAT = OVERDRIVE", text: "Salta / dispara / dash (E) justo en el golpe: 4 seguidos" },
      { x: 1500, y: 140, title: "PISTONES", text: "Golpean en los tiempos 1 y 3 del compás" },
      { x: 2090, y: 300, title: "GLITCH-MIMIC", text: "Su imagen engaña, pero siempre obedece al audio" }
    ],
    hardware: [
      { type: "chip", x: 915, y: 430 },
      { type: "stick", x: 2970, y: 370 },
      { type: "memory", x: 4350, y: 440 }
    ],
    goal: { x: 4820, y: 520, w: 54, h: 82 }
  },

  {
    id: 9,
    name: "Nivel 9: Tren de Datos",
    shortName: "Tren de Datos",
    mode: "train",
    objective: "OBJETIVO: ¡HUYE DEL MURO DE BORRADO!",
    musicMood: "train",
    worldWidth: 7320,
    pitY: 655,
    spawn: { x: 140, y: 476 },
    theme: {
      style: "data-train",
      skyTop: "#1A0B1E",
      skyBottom: "#4A1A2C",
      circuitLine: "rgba(251, 113, 133, 0.25)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(251, 113, 133, 0.5)",
      platformTop: "#F8FAFC",
      platformBody: "#1E293B",
      platformTrim: "#FB7185",
      platformBorder: "#F43F5E"
    },
    platforms: [
      { x: 0, y: 520, w: 430, h: 110, kind: "solid" },
      { x: 480, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 790, y: 520, w: 320, h: 62, kind: "wagon", wagonType: "ice", customDraw: true },
      { x: 1160, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 1470, y: 520, w: 160, h: 62, kind: "wagon", wagonType: "bouncy", bounce: 1000, customDraw: true, noRespawn: true },
      { x: 1680, y: 520, w: 200, h: 62, kind: "wagon", wagonType: "cargo", customDraw: true, noRespawn: true },
      { x: 2240, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 2550, y: 520, w: 350, h: 62, kind: "wagon", wagonType: "ice", customDraw: true },
      { x: 2950, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 3260, y: 520, w: 200, h: 62, kind: "wagon", wagonType: "cargo", customDraw: true, noRespawn: true },
      { x: 3510, y: 520, w: 160, h: 62, kind: "wagon", wagonType: "bouncy", bounce: 1000, customDraw: true, noRespawn: true },
      { x: 4050, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 4360, y: 520, w: 360, h: 62, kind: "wagon", wagonType: "ice", customDraw: true },
      { x: 4770, y: 520, w: 200, h: 62, kind: "wagon", wagonType: "cargo", customDraw: true, noRespawn: true },
      { x: 5020, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 5640, y: 520, w: 160, h: 62, kind: "wagon", wagonType: "bouncy", bounce: 1000, customDraw: true, noRespawn: true },
      { x: 5850, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      { x: 6160, y: 520, w: 360, h: 62, kind: "wagon", wagonType: "ice", customDraw: true },
      { x: 6570, y: 520, w: 260, h: 62, kind: "wagon", wagonType: "normal", customDraw: true },
      // Holo-plataformas flotantes sobre los huecos (sustituyen a los antiguos ganchos de balanceo)
      { x: 1990, y: 455, w: 140, h: 18, kind: "floating", noRespawn: true },
      { x: 3790, y: 455, w: 140, h: 18, kind: "floating", noRespawn: true },
      { x: 5390, y: 455, w: 140, h: 18, kind: "floating", noRespawn: true },
      { x: 6880, y: 520, w: 440, h: 110, kind: "solid" }
    ],
    train: {
      wallStart: -340,
      wallSpeed: 138,
      wallMax: 200,
      heliStart: 1500,
      heliRetireX: 6450,
      signs: [1300, 2380, 4180, 4600, 5990]
    },
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 600, y: 520, minX: 490, maxX: 730, speed: 70 },
      { type: "hover-eye", x: 2700, y: 380, ampY: 26, speed: 2.2, phase: 0.3 },
      { type: "crawler-01", x: 3050, y: 520, minX: 2960, maxX: 3200, speed: 75 },
      { type: "hover-eye", x: 4520, y: 360, ampY: 24, speed: 2.5, phase: 1.1 },
      { type: "crawler-01", x: 5100, y: 520, minX: 5030, maxX: 5270, speed: 80 },
      { type: "hover-eye", x: 6300, y: 380, ampY: 26, speed: 2.4, phase: 2.2 },
      { type: "crawler-01", x: 6650, y: 520, minX: 6580, maxX: 6820, speed: 80 }
    ],
    hints: [
      { x: 230, y: 380, title: "TREN DE DATOS", text: "¡Corre! El muro de borrado te persigue" },
      { x: 950, y: 380, title: "VAGÓN DE HIELO", text: "Poca fricción: ideal para ganar impulso" },
      { x: 1300, y: 230, title: "SEÑAL DE AVISO", text: "Deslízate con E / C / ◎ en el suelo" },
      { x: 1560, y: 400, title: "VAGONES ELÁSTICOS Y DE CARGA", text: "Los elásticos te lanzan · los de carga se desprenden" },
      { x: 2060, y: 330, title: "HOLO-PLATAFORMAS", text: "Plataformas flotantes sobre los huecos entre vagones" }
    ],
    hardware: [
      { type: "chip", x: 1550, y: 230 },
      { type: "stick", x: 3860, y: 430 },
      { type: "memory", x: 5720, y: 230 }
    ],
    goal: { x: 7200, y: 520, w: 54, h: 82 }
  },

  {
    id: 10,
    name: "Nivel 10: Dimensión Espejo",
    shortName: "Dimensión Espejo",
    mode: "mirror",
    objective: "OBJETIVO: ALTERNA DIMENSIONES CON EL CARTUCHO",
    musicMood: "mirror",
    worldWidth: 5200,
    pitY: 655,
    spawn: { x: 90, y: 496 },
    theme: {
      style: "mirror-cartridge",
      skyTop: "#0B1026",
      skyBottom: "#24124A",
      circuitLine: "rgba(167, 139, 250, 0.3)",
      orbitalStructure: "rgba(30, 27, 75, 0.72)",
      orbitalAccent: "rgba(167, 139, 250, 0.55)",
      platformTop: "#F8FAFC",
      platformBody: "#1E1B4B",
      platformTrim: "#A78BFA",
      platformBorder: "#818CF8"
    },
    platforms: [
      { x: 0, y: 540, w: 600, h: 90, kind: "solid" },
      // Abismo infranqueable en HD: puente pixelado sólo en 8-BITS
      { x: 600, y: 540, w: 1000, h: 24, kind: "solid", dim: "retro", customDraw: true, noRespawn: true },
      { x: 1600, y: 540, w: 500, h: 90, kind: "solid" },
      { x: 1700, y: 430, w: 110, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      { x: 1880, y: 340, w: 110, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      // Cristales HD sobre el hueco
      { x: 2170, y: 480, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      { x: 2350, y: 440, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      // Pasillo del Pilón con techo bajo y zócalo
      { x: 2500, y: 540, w: 500, h: 90, kind: "solid" },
      { x: 2560, y: 250, w: 520, h: 200, kind: "solid" },
      { x: 3000, y: 588, w: 52, h: 42, kind: "solid", socket: true, noRespawn: true },
      { x: 3052, y: 540, w: 348, h: 90, kind: "solid" },
      // Puente retro con láseres / ruta alta HD
      { x: 3400, y: 540, w: 500, h: 24, kind: "solid", dim: "retro", customDraw: true, noRespawn: true },
      { x: 3480, y: 420, w: 110, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      { x: 3660, y: 380, w: 110, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      { x: 3810, y: 430, w: 90, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true },
      { x: 3900, y: 540, w: 400, h: 90, kind: "solid" },
      // Muro alto: sólo se escala usando el Pilón como escalón en 8-BITS
      { x: 4300, y: 400, w: 80, h: 140, kind: "solid" },
      { x: 4300, y: 540, w: 900, h: 90, kind: "solid" }
    ],
    laserBarriers: [
      { x: 2305, y: 300, w: 14, h: 150, cycle: 1.5, offset: 0 },
      { x: 3560, y: 400, w: 14, h: 140, cycle: 1.6, offset: 0.5 },
      { x: 3760, y: 400, w: 14, h: 140, cycle: 1.6, offset: 1.3 }
    ],
    mirror: {
      pylons: [
        { x: 2760, y: 540 },
        { x: 4060, y: 540 }
      ]
    },
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 300, y: 540, minX: 160, maxX: 580, speed: 80 },
      { type: "crawler-01", x: 1000, y: 540, minX: 700, maxX: 1500, speed: 95, dim: "retro" },
      { type: "hover-eye", x: 1150, y: 380, ampY: 30, speed: 2.2, phase: 0, dim: "hd" },
      { type: "crawler-01", x: 1800, y: 540, minX: 1620, maxX: 2080, speed: 85 },
      { type: "crawler-01", x: 3200, y: 540, minX: 3070, maxX: 3380, speed: 85 },
      { type: "pylon-battery", x: 3330, y: 540, mount: "floor", dim: "hd", hp: 3 },
      { type: "kamikaze-circuit", x: 4100, y: 540, minX: 3920, maxX: 4280 },
      { type: "crawler-01", x: 3650, y: 540, minX: 3420, maxX: 3880, speed: 90, dim: "retro" },
      { type: "hover-eye", x: 3700, y: 290, ampY: 22, speed: 2.5, phase: 0.8, dim: "hd" },
      { type: "crawler-01", x: 4700, y: 540, minX: 4420, maxX: 4950, speed: 90 },
      { type: "hover-eye", x: 4820, y: 380, ampY: 26, speed: 2.4, phase: 1.6 }
    ],
    hints: [
      { x: 300, y: 400, title: "CARTUCHO SELECTOR", text: "E / C / ◎ alterna 8-BITS ⇄ HD" },
      { x: 1100, y: 300, title: "PUENTE PIXELADO", text: "Este abismo sólo se cruza en 8-BITS" },
      { x: 2760, y: 130, title: "BATERÍA PILÓN", text: "En HD es un escudo · en 8-BITS un bloque: empújalo al zócalo" },
      { x: 4140, y: 280, title: "MURO ALTO", text: "Empuja el Pilón contra el muro y úsalo de escalón" }
    ],
    hardware: [
      { type: "chip", x: 1100, y: 515 },
      { type: "stick", x: 1935, y: 315 },
      { type: "memory", x: 4340, y: 375 }
    ],
    goal: { x: 5050, y: 540, w: 54, h: 82 }
  }
);

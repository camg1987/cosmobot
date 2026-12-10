"use strict";
/* Sector Ω secreto: "Archivo Prohibido".
   No forma parte de la campaña lineal (secret: true, siempre al final de LEVELS). Su portal
   aparece al final del ala Neo-Tokio del Hub y se abre al reunir las piezas de hardware que
   pide HardwareRewards.secretRequirement(). Recorrido clásico (sin modo especial) que mezcla
   lo aprendido: plataformas frágiles y móviles, barreras láser, corrientes ascendentes,
   torretas, pinchos de plasma, Kamikaze y Glitch-Mimics. No tiene hardware propio. */

LEVELS.push({
  id: SECRET_LEVEL_ID,
  secret: true,
  name: "Sector Ω: Archivo Prohibido",
  shortName: "Archivo Prohibido",
  objective: "OBJETIVO: ATRAVIESA EL ARCHIVO Y RECUPERA EL PROTOTIPO Ω",
  musicMood: "cyber",
  worldWidth: 5600,
  pitY: 655,
  parTime: 110,
  spawn: { x: 75, y: 470 },
  theme: {
    style: "data-highway",
    skyTop: "#05010F",
    skyBottom: "#2E1065",
    circuitLine: "rgba(232, 121, 249, 0.28)",
    orbitalStructure: "rgba(46, 16, 101, 0.75)",
    orbitalAccent: "rgba(74, 222, 128, 0.45)",
    platformTop: "#F5F3FF",
    platformBody: "#2E1065",
    platformTrim: "#E879F9",
    platformBorder: "#A855F7"
  },
  platforms: [
    // Zona 1: entrada y escalera de plataformas frágiles
    { x: 0, y: 540, w: 460, h: 90, kind: "solid" },
    { x: 560, y: 510, w: 110, h: 22, kind: "fragile" },
    { x: 760, y: 470, w: 110, h: 22, kind: "fragile" },
    { x: 960, y: 500, w: 110, h: 22, kind: "fragile" },
    { x: 1140, y: 530, w: 420, h: 100, kind: "solid" },

    // Zona 2: galería láser sobre el vacío
    { x: 1660, y: 500, w: 130, h: 22, kind: "moving", moveAxis: "x", range: 140, speed: 100, phase: 0 },
    { x: 1980, y: 480, w: 160, h: 150, kind: "solid" },
    { x: 2230, y: 450, w: 130, h: 22, kind: "moving", moveAxis: "y", range: 120, speed: 90, phase: Math.PI },
    { x: 2460, y: 520, w: 540, h: 110, kind: "solid" },
    { x: 2560, y: 230, w: 160, h: 36, kind: "solid" },

    // Zona 3: corriente ascendente y ruta alta
    { x: 3060, y: 200, w: 220, h: 24, kind: "solid" },
    { x: 3380, y: 240, w: 160, h: 24, kind: "solid" },
    { x: 3640, y: 200, w: 200, h: 24, kind: "solid" },

    // Zona 4: pasillo de pinchos con doble torreta
    { x: 3880, y: 500, w: 1000, h: 130, kind: "solid" },
    { x: 4250, y: 250, w: 46, h: 140, kind: "solid" },

    // Zona 5: salto final y portal
    { x: 4980, y: 470, w: 110, h: 22, kind: "fragile" },
    { x: 5160, y: 440, w: 120, h: 22, kind: "moving", moveAxis: "x", range: 100, speed: 110, phase: 0 },
    { x: 5340, y: 500, w: 260, h: 130, kind: "solid" }
  ],
  airStreams: [{ x: 2890, y: 160, w: 100, h: 360, liftSpeed: 440 }],
  laserBarriers: [
    { x: 2060, y: 340, w: 14, h: 140, cycle: 1.8, offset: 0 },
    { x: 4600, y: 360, w: 14, h: 140, cycle: 1.6, offset: 0.5 }
  ],
  hazards: [
    { type: "plasma-spikes", x: 1300, y: 512, w: 80, h: 18 },
    { type: "plasma-spikes", x: 4040, y: 482, w: 120, h: 18 },
    { type: "plasma-spikes", x: 4380, y: 482, w: 120, h: 18 }
  ],
  enemies: [
    { type: "crawler-01", x: 1200, y: 530, minX: 1150, maxX: 1540, speed: 96 },
    { type: "hover-eye", x: 1870, y: 380, ampY: 30, speed: 2.6, phase: 0.3 },
    { type: "turret-x", x: 2626, y: 266, mount: "ceiling" },
    { type: "hover-eye", x: 2780, y: 400, ampY: 26, speed: 2.5, phase: 1.2 },
    { type: "hover-eye", x: 3300, y: 120, ampY: 22, speed: 2.7, phase: 0.6 },
    { type: "glitch-mimic", x: 3450, y: 210, disguise: "bit" },
    { type: "hover-eye", x: 3570, y: 150, ampY: 24, speed: 2.8, phase: 2.0 },
    { type: "crawler-01", x: 4100, y: 500, minX: 3900, maxX: 4230, speed: 104 },
    { type: "turret-x", x: 4218, y: 320, mount: "wall-left" },
    { type: "turret-x", x: 4296, y: 320, mount: "wall-right" },
    { type: "kamikaze-circuit", x: 4700, y: 500, minX: 4620, maxX: 4860 },
    { type: "hover-eye", x: 5250, y: 330, ampY: 28, speed: 2.9, phase: 1.7 },
    { type: "glitch-mimic", x: 5420, y: 470, disguise: "bit" }
  ],
  hints: [
    { x: 200, y: 420, title: "ARCHIVO PROHIBIDO Ω", text: "Todo lo aprendido, sin red: un fallo y al vacío" },
    { x: 2700, y: 140, title: "CORRIENTE DE DATOS", text: "Súbete a la corriente: la ruta alta es la única" },
    { x: 3980, y: 380, title: "PASILLO DE CONTENCIÓN", text: "Torretas dobles · pinchos · láser intermitente" }
  ],
  hardware: [],
  goal: { x: 5500, y: 500, w: 54, h: 82 }
});

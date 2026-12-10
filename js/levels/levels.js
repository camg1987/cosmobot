"use strict";
/* Datos de los sectores 1-5 (clásicos). Los sectores 6-10 están en levels-expansion.js */

/* =======================================================================
   3. DEFINICIÓN DE NIVELES (Niveles 1, 2 y 3 para 1120x630)
   ======================================================================= */
const LEVELS = [
  {
    id: 1,
    name: "Nivel 1: Bahía de Calibración",
    shortName: "Bahía de Calibración",
    musicMood: "orbital",
    worldWidth: 3420,
    pitY: 655,
    spawn: { x: 75, y: 480 },
    theme: {
      style: "orbital",
      skyTop: "#7DD3FC",
      skyBottom: "#E0F2FE",
      circuitLine: "rgba(255, 255, 255, 0.48)",
      orbitalStructure: "rgba(255, 255, 255, 0.65)",
      orbitalAccent: "rgba(0, 240, 255, 0.35)",
      platformTop: "#FFFFFF",
      platformBody: "#E2E8F0",
      platformTrim: "#00F0FF",
      platformBorder: "#94A3B8"
    },
    platforms: [
      { x: 0, y: 550, w: 420, h: 80, kind: "solid" },
      { x: 510, y: 520, w: 340, h: 110, kind: "solid" },
      { x: 945, y: 550, w: 500, h: 80, kind: "solid" },
      { x: 1085, y: 465, w: 185, h: 22, kind: "floating" },
      { x: 1530, y: 510, w: 210, h: 120, kind: "solid" },
      { x: 2020, y: 520, w: 460, h: 110, kind: "solid" },
      { x: 2590, y: 480, w: 280, h: 150, kind: "solid" },
      { x: 2730, y: 395, w: 165, h: 22, kind: "floating" },
      { x: 2980, y: 520, w: 440, h: 110, kind: "solid" }
    ],
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 1160, y: 550, minX: 980, maxX: 1410, speed: 78 },
      { type: "crawler-01", x: 2220, y: 520, minX: 2055, maxX: 2445, speed: 85 },
      { type: "crawler-01", x: 2700, y: 480, minX: 2610, maxX: 2845, speed: 82 },
      { type: "crawler-01", x: 3110, y: 520, minX: 3005, maxX: 3220, speed: 90 }
    ],
    hints: [
      { x: 150, y: 430, title: "¡HOLA, COSMOBOT!", text: "A / D o Flechas para calibrar tus motores" },
      { x: 465, y: 415, title: "SALTO BÁSICO", text: "Espacio / W / ↑ para saltar" },
      { x: 1015, y: 365, title: "BLASTER Y SÚPER ATAQUE", text: "Dispara (J/Z) para cargar el Súper (K/X)" },
      { x: 1635, y: 405, title: "LÁSER PLANTAR COSMO", text: "Mantén Espacio en el aire: tu antena-bobina lo nota" }
    ],
    goal: { x: 3305, y: 520, w: 54, h: 82 }
  },

  {
    id: 2,
    name: "Nivel 2: Puente de Datos",
    shortName: "Puente de Datos",
    musicMood: "cyber",
    worldWidth: 3960,
    pitY: 655,
    spawn: { x: 70, y: 470 },
    theme: {
      style: "data-highway",
      skyTop: "#0B1530",
      skyBottom: "#1E3A5F",
      circuitLine: "rgba(0, 240, 255, 0.25)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(0, 240, 255, 0.55)",
      platformTop: "#F8FAFC",
      platformBody: "#334155",
      platformTrim: "#00F0FF",
      platformBorder: "#0284C7"
    },
    platforms: [
      { x: 0, y: 540, w: 360, h: 90, kind: "solid" },
      { x: 460, y: 520, w: 280, h: 110, kind: "solid" },
      { x: 800, y: 510, w: 130, h: 22, kind: "moving", moveAxis: "x", range: 130, speed: 95, phase: 0 },
      { x: 1120, y: 480, w: 130, h: 22, kind: "moving", moveAxis: "x", range: 130, speed: 105, phase: Math.PI },
      { x: 1420, y: 520, w: 320, h: 110, kind: "solid" },
      { x: 2030, y: 520, w: 160, h: 24, kind: "floating" },
      { x: 2500, y: 500, w: 340, h: 130, kind: "solid" },
      { x: 2900, y: 480, w: 140, h: 22, kind: "moving", moveAxis: "x", range: 220, speed: 115, phase: 0 },
      { x: 3340, y: 510, w: 620, h: 120, kind: "solid" }
    ],
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 560, y: 520, minX: 480, maxX: 720, speed: 88 },
      { type: "hover-eye", x: 1090, y: 405, ampY: 28, speed: 2.2, phase: 0 },
      { type: "crawler-01", x: 1520, y: 520, minX: 1445, maxX: 1715, speed: 92 },
      { type: "hover-eye", x: 1885, y: 420, ampY: 32, speed: 2.5, phase: 1.4 },
      { type: "crawler-01", x: 2630, y: 500, minX: 2525, maxX: 2815, speed: 95 },
      { type: "hover-eye", x: 3145, y: 380, ampY: 26, speed: 2.4, phase: 2.1 },
      { type: "crawler-01", x: 3480, y: 510, minX: 3375, maxX: 3670, speed: 98 },
      { type: "hover-eye", x: 3620, y: 390, ampY: 30, speed: 2.6, phase: 0.7 }
    ],
    hints: [
      { x: 185, y: 420, title: "PUENTE DE DATOS", text: "Súbete a las plataformas móviles" },
      { x: 1080, y: 300, title: "HOVER-EYE", text: "Resiste 2 impactos y dispara cada 3s" },
      { x: 1620, y: 405, title: "COMBATE AÉREO", text: "Combina Láser Plantar + Blaster o Súper (K)" }
    ],
    goal: { x: 3830, y: 510, w: 54, h: 82 }
  },

  {
    id: 3,
    name: "Nivel 3: Jardines Sintéticos",
    shortName: "Jardines Sintéticos",
    musicMood: "gardens",
    worldWidth: 4240,
    pitY: 655,
    spawn: { x: 75, y: 460 },
    theme: {
      style: "synthetic-gardens",
      skyTop: "#062C2B",
      skyBottom: "#0F4C4A",
      circuitLine: "rgba(52, 211, 153, 0.3)",
      orbitalStructure: "rgba(6, 78, 59, 0.55)",
      orbitalAccent: "rgba(16, 185, 129, 0.65)",
      platformTop: "#F8FAFC",
      platformBody: "#1E3A3A",
      platformTrim: "#10B981",
      platformBorder: "#34D399"
    },
    platforms: [
      // Zona 1: Entrada a la cúpula con primeros pinchos de plasma
      { x: 0, y: 530, w: 460, h: 100, kind: "solid" },
      { x: 545, y: 530, w: 420, h: 100, kind: "solid" },

      // Zona 2: Primer elevador vertical hacia terraza superior
      { x: 1070, y: 360, w: 120, h: 22, kind: "moving", moveAxis: "y", range: 165, speed: 75, phase: Math.PI },
      { x: 1320, y: 370, w: 260, h: 260, kind: "solid" },

      // Zona 3: Valle bajo de pinchos de plasma + plataformas flotantes de precisión
      { x: 1580, y: 575, w: 680, h: 55, kind: "solid" },
      { x: 1680, y: 450, w: 95, h: 20, kind: "floating" },
      { x: 1885, y: 410, w: 95, h: 20, kind: "floating" },
      { x: 2090, y: 440, w: 95, h: 20, kind: "floating" },
      { x: 2260, y: 480, w: 320, h: 150, kind: "solid" },

      // Zona 4: Elevador vertical + puente móvil horizontal con acoso aéreo
      { x: 2680, y: 330, w: 115, h: 22, kind: "moving", moveAxis: "y", range: 170, speed: 85, phase: Math.PI },
      { x: 2920, y: 345, w: 120, h: 22, kind: "moving", moveAxis: "x", range: 160, speed: 95, phase: 0 },
      { x: 3310, y: 450, w: 240, h: 180, kind: "solid" },

      // Zona 5: Recta final con pinchos, guardia y portal del jardín
      { x: 3660, y: 480, w: 580, h: 150, kind: "solid" }
    ],
    hazards: [
      { type: "plasma-spikes", x: 685, y: 512, w: 84, h: 18 },
      { type: "plasma-spikes", x: 1600, y: 557, w: 640, h: 18 },
      { type: "plasma-spikes", x: 3790, y: 462, w: 76, h: 18 }
    ],
    enemies: [
      { type: "crawler-01", x: 810, y: 530, minX: 780, maxX: 945, speed: 88 },
      { type: "hover-eye", x: 1255, y: 335, ampY: 26, speed: 2.3, phase: 0.4 },
      { type: "crawler-01", x: 1410, y: 370, minX: 1340, maxX: 1555, speed: 90 },
      { type: "hover-eye", x: 1995, y: 315, ampY: 25, speed: 2.5, phase: 1.5 },
      { type: "crawler-01", x: 2380, y: 480, minX: 2285, maxX: 2555, speed: 92 },
      { type: "hover-eye", x: 2875, y: 265, ampY: 28, speed: 2.4, phase: 2.1 },
      { type: "hover-eye", x: 3220, y: 270, ampY: 24, speed: 2.6, phase: 0.8 },
      { type: "crawler-01", x: 3920, y: 480, minX: 3885, maxX: 4050, speed: 96 },
      { type: "hover-eye", x: 3960, y: 355, ampY: 28, speed: 2.7, phase: 1.1 }
    ],
    hints: [
      { x: 205, y: 410, title: "JARDINES SINTÉTICOS", text: "Salta sobre los pinchos de plasma naranjas" },
      { x: 1125, y: 260, title: "ELEVADOR VERTICAL", text: "Sube con la plataforma y vigila al Hover-Eye" },
      { x: 1820, y: 295, title: "SALTOS DE PRECISIÓN", text: "No caigas al foso de plasma inferior" }
    ],
    goal: { x: 4105, y: 480, w: 54, h: 82 }
  },

  {
    id: 4,
    name: "Nivel 4: Fundición de Microchips",
    shortName: "Fundición de Microchips",
    musicMood: "foundry",
    worldWidth: 4400,
    pitY: 655,
    spawn: { x: 75, y: 460 },
    theme: {
      style: "foundry",
      skyTop: "#1A1418",
      skyBottom: "#3D1C0E",
      circuitLine: "rgba(255, 107, 0, 0.25)",
      orbitalStructure: "rgba(39, 39, 42, 0.78)",
      orbitalAccent: "rgba(255, 107, 0, 0.55)",
      platformTop: "#F8FAFC",
      platformBody: "#27272A",
      platformTrim: "#FF6B00",
      platformBorder: "#F97316",
      moltenPlasma: true
    },
    platforms: [
      // Zona 1: Entrada y primeras plataformas frágiles (caen en 1s, reaparecen en 3s)
      { x: 0, y: 530, w: 380, h: 100, kind: "solid" },
      { x: 470, y: 520, w: 110, h: 22, kind: "fragile" },
      { x: 675, y: 490, w: 110, h: 22, kind: "fragile" },
      { x: 880, y: 510, w: 380, h: 120, kind: "solid" },

      // Zona 2: Barreras láser intermitentes + Turret-X en pared superior
      { x: 1350, y: 510, w: 540, h: 120, kind: "solid" },
      { x: 1520, y: 240, w: 46, h: 150, kind: "solid" },
      { x: 1830, y: 210, w: 50, h: 170, kind: "solid" },

      // Zona 3: Puente de plataformas frágiles sobre foso de plasma fundido
      { x: 1980, y: 500, w: 115, h: 22, kind: "fragile" },
      { x: 2195, y: 470, w: 115, h: 22, kind: "fragile" },
      { x: 2425, y: 490, w: 115, h: 22, kind: "fragile" },
      { x: 2640, y: 500, w: 420, h: 130, kind: "solid" },
      { x: 2770, y: 220, w: 160, h: 36, kind: "solid" },

      // Zona 4: Plataforma móvil bajo barrera láser + plataforma frágil
      { x: 3120, y: 490, w: 130, h: 22, kind: "moving", moveAxis: "x", range: 165, speed: 95, phase: 0 },
      { x: 3500, y: 480, w: 115, h: 22, kind: "fragile" },

      // Zona 5: Pasillo final de la fundición con doble Turret-X y portal
      { x: 3710, y: 500, w: 690, h: 130, kind: "solid" },
      { x: 3960, y: 230, w: 46, h: 145, kind: "solid" }
    ],
    laserBarriers: [
      { x: 1536, y: 390, w: 14, h: 120, cycle: 2.0, offset: 0.0 },
      { x: 2355, y: 320, w: 14, h: 190, cycle: 2.0, offset: 1.0 },
      { x: 3270, y: 300, w: 14, h: 185, cycle: 2.0, offset: 0.4 },
      { x: 3976, y: 375, w: 14, h: 125, cycle: 2.0, offset: 1.2 }
    ],
    hazards: [],
    enemies: [
      { type: "crawler-01", x: 960, y: 510, minX: 900, maxX: 1235, speed: 90 },
      { type: "crawler-01", x: 1650, y: 510, minX: 1575, maxX: 1865, speed: 95 },
      { type: "turret-x", x: 1798, y: 320, mount: "wall-left" },
      { type: "crawler-01", x: 2740, y: 500, minX: 2665, maxX: 3035, speed: 98 },
      { type: "turret-x", x: 2834, y: 256, mount: "ceiling" },
      { type: "turret-x", x: 3928, y: 315, mount: "wall-left" },
      { type: "turret-x", x: 4006, y: 315, mount: "wall-right" },
      { type: "crawler-01", x: 3790, y: 500, minX: 3735, maxX: 3945, speed: 98 },
      { type: "crawler-01", x: 4085, y: 500, minX: 4030, maxX: 4230, speed: 102 }
    ],
    hints: [
      { x: 220, y: 410, title: "FUNDICIÓN DE MICROCHIPS", text: "Las plataformas frágiles caen 1s tras pisarlas" },
      { x: 1410, y: 310, title: "BARRERAS LÁSER", text: "Cruza en los ciclos de 2s cuando se apaguen" },
      { x: 2730, y: 350, title: "TORRETAS TURRET-X", text: "Disparan ráfagas en ángulo (2 HP)" }
    ],
    goal: { x: 4285, y: 500, w: 54, h: 82 }
  },

  {
    id: 5,
    name: "Nivel 5: Torre de Comunicaciones",
    shortName: "Torre de Comunicaciones",
    musicMood: "tower",
    worldWidth: 1200,
    worldHeight: 2380,
    pitY: 2420,
    spawn: { x: 110, y: 2150 },
    theme: {
      style: "tower",
      skyTop: "#090D1F",
      skyBottom: "#13294B",
      circuitLine: "rgba(56, 189, 248, 0.28)",
      orbitalStructure: "rgba(30, 41, 59, 0.72)",
      orbitalAccent: "rgba(0, 240, 255, 0.5)",
      platformTop: "#F8FAFC",
      platformBody: "#1E293B",
      platformTrim: "#38BDF8",
      platformBorder: "#00F0FF"
    },
    platforms: [
      // Muros laterales del fuste de la torre
      { x: 0, y: 80, w: 36, h: 2300, kind: "solid" },
      { x: 1164, y: 80, w: 36, h: 2300, kind: "solid" },

      // Tramo 1: Base de la torre (y = 2240 -> 2065)
      { x: 36, y: 2240, w: 460, h: 140, kind: "solid" },
      { x: 630, y: 2240, w: 534, h: 140, kind: "solid" },
      { x: 860, y: 2150, w: 220, h: 24, kind: "solid" },
      { x: 560, y: 2065, w: 210, h: 24, kind: "solid" },
      { x: 240, y: 2070, w: 150, h: 24, kind: "solid" },

      // Tramo 2: Nivel intermedio inferior (y = 1710 -> 1365)
      { x: 430, y: 1710, w: 250, h: 24, kind: "solid" },
      { x: 760, y: 1630, w: 280, h: 24, kind: "solid" },
      { x: 350, y: 1545, w: 220, h: 24, kind: "solid" },
      { x: 110, y: 1455, w: 130, h: 22, kind: "moving", moveAxis: "x", range: 130, speed: 85, phase: 0 },
      { x: 36, y: 1365, w: 140, h: 24, kind: "solid" },

      // Tramo 3: Sección central con segunda corriente (y = 1280 -> 950)
      { x: 250, y: 1280, w: 220, h: 24, kind: "solid" },
      { x: 560, y: 1290, w: 150, h: 24, kind: "solid" },
      { x: 290, y: 960, w: 220, h: 24, kind: "solid" },
      { x: 750, y: 950, w: 230, h: 24, kind: "solid" },

      // Tramo 4: Ascenso rápido con elevador y ajuste láser (y = 865 -> 580)
      { x: 990, y: 865, w: 174, h: 24, kind: "solid" },
      { x: 820, y: 650, w: 125, h: 22, kind: "moving", moveAxis: "y", range: 155, speed: 80, phase: Math.PI },
      { x: 520, y: 655, w: 220, h: 24, kind: "solid" },
      { x: 260, y: 580, w: 180, h: 24, kind: "solid" },
      { x: 75, y: 590, w: 150, h: 24, kind: "solid" },

      // Tramo 5: Cima de transmisiones y portal (y = 315 -> 245)
      { x: 260, y: 315, w: 230, h: 24, kind: "solid" },
      { x: 565, y: 275, w: 190, h: 24, kind: "solid" },
      { x: 830, y: 245, w: 334, h: 28, kind: "solid" }
    ],
    airStreams: [
      { x: 265, y: 1680, w: 100, h: 390, liftSpeed: 430 },
      { x: 585, y: 920, w: 100, h: 370, liftSpeed: 440 },
      { x: 100, y: 245, w: 100, h: 345, liftSpeed: 450 }
    ],
    hazards: [],
    enemies: [
      { type: "hover-eye", x: 455, y: 1965, ampY: 24, speed: 2.2, phase: 0 },
      { type: "turret-x", x: 1132, y: 1545, mount: "wall-left" },
      { type: "hover-eye", x: 640, y: 1485, ampY: 24, speed: 2.3, phase: 0.9 },
      { type: "turret-x", x: 36, y: 1080, mount: "wall-right" },
      { type: "hover-eye", x: 455, y: 1090, ampY: 26, speed: 2.4, phase: 1.4 },
      { type: "turret-x", x: 1132, y: 710, mount: "wall-left" },
      { type: "hover-eye", x: 625, y: 535, ampY: 24, speed: 2.5, phase: 0.5 },
      { type: "turret-x", x: 36, y: 380, mount: "wall-right" },
      { type: "hover-eye", x: 380, y: 205, ampY: 22, speed: 2.6, phase: 1.8 },
      { type: "hover-eye", x: 775, y: 165, ampY: 20, speed: 2.5, phase: 0.3 }
    ],
    hints: [
      { x: 260, y: 2115, title: "TORRE DE COMUNICACIONES", text: "Sube por la torre hasta la antena superior" },
      { x: 315, y: 1960, title: "CORRIENTES ASCENDENTES", text: "Te elevan sin gastar energía láser" },
      { x: 625, y: 585, title: "AJUSTE FINO", text: "Usa el láser plantar para clavar los aterrizajes" }
    ],
    goal: { x: 1045, y: 245, w: 54, h: 82 }
  },

];

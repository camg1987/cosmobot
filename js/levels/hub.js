"use strict";
/* Hub orbital: estación de enlace con un portal por sector y la terminal de la Armería.
   Se carga con engine.loadLevel(-1). No tiene enemigos ni meta: se sale por los portales.
   · Ala 1 (suelo): portales S01-S10.
   · Ala 2 "Neo-Tokio" (pasarela elevada, y = 300): portales S11-S20. Se sube con el ascensor
     de luz (plataforma móvil vertical) o por la escalera de plataformas flotantes.
   · Ala 3 "Horizonte" (continúa la pasarela, x ≥ 6900): portales S21-S30.
   · Ala 4 "Eclipse" (x ≥ 10100): portales S31-S40.
   · Ala 5 "Génesis" (x ≥ 13200): portales S41-S50 y, al final de la pasarela, el Sector Ω y el
     portal dorado de los créditos finales (js/levels/credits.js).
   · Nodos de salto (ジャンプ): al principio de cada ala hay dos plataformas de teletransporte,
     ◀ ala anterior y ala siguiente ▶ (el ala 1 y el ala 5 se enlazan en anillo). Se llega
     encima de la plataforma de la misma dirección en el ala de destino, así que pulsar E
     varias veces encadena saltos de 10 en 10 sectores. Lógica y dibujo en HubMode. */

const HUB_WING2 = { x: 3480, deckX: 3600, deckY: 300, elevatorX: 3460, portalX: 3800 };
const HUB_WING3 = { x: 6900, portalX: 7100 };
const HUB_WING4 = { x: 10100, portalX: 10300 };
const HUB_WING5 = { x: 13200, portalX: 13400 };
/* Nodos de salto: x de la plataforma ◀ y de la ▶ en cada ala (y = suelo o pasarela) */
const HUB_JUMP_W = 64;
const HUB_JUMP_NODES = [
  { wing: 1, y: 540, back: 14, fwd: 344, name: "Estación", range: "S01-S10", color: "#00F0FF" },
  { wing: 2, y: 300, back: HUB_WING2.deckX + 8, fwd: HUB_WING2.deckX + 100, name: "Neo-Tokio", range: "S11-S20", color: "#FF2BD6" },
  { wing: 3, y: 300, back: HUB_WING3.x + 8, fwd: HUB_WING3.x + 100, name: "Horizonte", range: "S21-S30", color: "#FACC15" },
  { wing: 4, y: 300, back: HUB_WING4.x + 8, fwd: HUB_WING4.x + 100, name: "Eclipse", range: "S31-S40", color: "#A3E635" },
  { wing: 5, y: 300, back: HUB_WING5.x + 8, fwd: HUB_WING5.x + 100, name: "Génesis", range: "S41-S50 · Ω", color: "#38BDF8" }
];
/* Plataforma de aterrizaje de la CosmoPad (entre el ala 1 y el ascensor) */
const HUB_PAD = { x: 3196, y: 508, w: 228 };

const HUB_LEVEL = (function () {
  const portals = [];
  const W = 17350;
  const platforms = [
    { x: 0, y: 540, w: W, h: 90, kind: "solid" },
    { x: -40, y: 0, w: 40, h: 630, kind: "solid", noVolume: true },
    { x: W, y: 0, w: 40, h: 630, kind: "solid", noVolume: true }
  ];
  for (let i = 0; i < 10; i++) {
    const x = 430 + i * 290;
    portals.push({ level: i, x, y: 540, w: 124, h: 156 });
    // Plataformas flotantes entre portales (para saltar mientras eliges sector)
    if (i < 9) platforms.push({ x: x + 150, y: i % 2 === 0 ? 410 : 360, w: 110, h: 20, kind: "solid" });
  }
  // Plataforma de aterrizaje con la CosmoPad aparcada (decorativa e interactiva).
  // padTop es el lomo de la nave: invisible (la dibuja HubMode) pero se puede pisar.
  platforms.push({ x: HUB_PAD.x, y: HUB_PAD.y, w: HUB_PAD.w, h: 30, kind: "solid", landingPad: true });
  platforms.push({ x: HUB_PAD.x + HUB_PAD.w / 2 - 46, y: HUB_PAD.y - 54, w: 108, h: 10, kind: "solid", customDraw: true, noVolume: true, noRim: true, padTop: true });
  // Ala 2: ascensor de luz + pasarela elevada con los portales S11-S20
  platforms.push({ x: HUB_WING2.elevatorX, y: 300, w: 120, h: 18, kind: "moving", moveAxis: "y", range: 222, speed: 95, phase: 0, elevator: true, noRespawn: true });
  platforms.push({ x: 3600, y: HUB_WING2.deckY, w: W - 3600, h: 24, kind: "solid", deck: true });
  // Escalera alternativa (saltos) al final del ala
  platforms.push({ x: W - 220, y: 450, w: 110, h: 20, kind: "solid" });
  platforms.push({ x: W - 380, y: 380, w: 110, h: 20, kind: "solid" });
  const campaign = CAMPAIGN_LENGTH();
  for (let i = 0; i < Math.min(10, campaign - 10); i++) {
    portals.push({ level: 10 + i, x: HUB_WING2.portalX + i * 300, y: HUB_WING2.deckY, w: 124, h: 156, wing: 2 });
  }
  // Ala 3: sigue la misma pasarela tras el ala Neo-Tokio
  for (let i = 0; i < Math.min(10, campaign - 20); i++) {
    portals.push({ level: 20 + i, x: HUB_WING3.portalX + i * 300, y: HUB_WING2.deckY, w: 124, h: 156, wing: 3 });
  }
  // Alas 4 y 5: la pasarela sigue hacia el este
  for (let i = 0; i < Math.min(10, campaign - 30); i++) {
    portals.push({ level: 30 + i, x: HUB_WING4.portalX + i * 300, y: HUB_WING2.deckY, w: 124, h: 156, wing: 4 });
  }
  for (let i = 0; i < campaign - 40; i++) {
    portals.push({ level: 40 + i, x: HUB_WING5.portalX + i * 300, y: HUB_WING2.deckY, w: 124, h: 156, wing: 5 });
  }
  // Portal del Sector Ω secreto al final de la pasarela (se abre con piezas de hardware)
  const secretIdx = secretLevelIndex();
  if (secretIdx >= 0) portals.push({ level: secretIdx, x: W - 950, y: HUB_WING2.deckY, w: 124, h: 156, wing: 5, secret: true });
  // Portal dorado de los créditos finales (se abre al completar la campaña: js/levels/credits.js)
  portals.push({ level: CREDITS_INDEX, x: W - 470, y: HUB_WING2.deckY, w: 124, h: 156, wing: 5, credits: true });
  // Plataformas de salto entre alas (anillo 1 ↔ 2 ↔ 3 ↔ 4 ↔ 5 ↔ 1)
  const wings = HUB_JUMP_NODES.length;
  const jumpPads = [];
  for (const n of HUB_JUMP_NODES) {
    jumpPads.push({ wing: n.wing, dir: -1, to: ((n.wing - 2 + wings) % wings) + 1, x: n.back, y: n.y, w: HUB_JUMP_W });
    jumpPads.push({ wing: n.wing, dir: 1, to: (n.wing % wings) + 1, x: n.fwd, y: n.y, w: HUB_JUMP_W });
  }
  return {
    id: "hub",
    name: "Hub Orbital · Estación de Enlace",
    shortName: "Hub Orbital",
    mode: "hub",
    objective: "ELIGE UN SECTOR",
    musicMood: "orbital",
    lighting: "night",
    worldWidth: W,
    pitY: 900,
    spawn: { x: 120, y: 470 },
    theme: {
      style: "orbital",
      skyTop: "#0B1338",
      skyBottom: "#3B2A7A",
      circuitLine: "rgba(125, 211, 252, 0.3)",
      orbitalStructure: "rgba(148, 163, 184, 0.35)",
      orbitalAccent: "rgba(0, 240, 255, 0.4)",
      platformTop: "#E2E8F0",
      platformBody: "#1E293B",
      platformTrim: "#00F0FF",
      platformBorder: "#64748B"
    },
    platforms,
    portals,
    jumpPads,
    terminal: { x: 220, y: 540, w: 96, h: 92 },
    hazards: [],
    enemies: [],
    hints: [
      { x: 150, y: 330, title: "BIENVENIDO, COSMOBOT", text: "Portal abierto + E (táctil: botón ⏎) para entrar · completa cada sector para abrir el siguiente" },
      { x: 330, y: 250, title: "NODO DE SALTO", text: "Ponte sobre ◀ o ▶ y pulsa E: saltas de ala en ala, de 10 en 10 sectores" },
      { x: 3310, y: 250, title: "ALA NEO-TOKIO (S11-S20) · COSMOPAD", text: "Salta sobre la CosmoPad y sube al ascensor de luz →" },
      { x: HUB_WING3.x + 20, y: 210, title: "ALA HORIZONTE (S21-S30)", text: "Saltachispas y Cometas Bombarderas te esperan" },
      { x: HUB_WING4.x + 20, y: 210, title: "ALA ECLIPSE (S31-S40)", text: "Sectores el triple de largos, en tres actos · Escarabajos Escudo y Orbes Nova" },
      { x: HUB_WING5.x + 20, y: 210, title: "ALA GÉNESIS (S41-S50)", text: "El final del Hyper Circuit · el Sector Ω está al final de la pasarela" },
      { x: W - 310, y: 120, title: "🎬 CRÉDITOS FINALES", text: "El portal dorado se abre al completar S50 · vuelve siempre que quieras" }
    ],
    hardware: [],
    goal: { x: -400, y: 540, w: 10, h: 10 }
  };
})();

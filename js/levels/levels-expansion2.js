"use strict";
/* Datos de los sectores 11-15: niveles LARGOS (≈2× la longitud media de S1-S10) en dos actos.
   Acto 1 = exploración / mecánica / rutas alta-baja y secretos.  Holo-Bandera (checkpoint).
   Acto 2 = clímax a alta velocidad / huida / jefe con todos los arquetipos mezclados.
   La geometría repetitiva se genera con bucles deterministas (mismo nivel en cada partida). */

(function () {
  const S = (x, y, w, h, extra) => Object.assign({ x, y, w, h, kind: "solid" }, extra || {});

  /* ======================= S11 · SANTUARIO CIBERNÉTICO SHIBUYA ======================= */
  function buildShibuya() {
    const P = [];
    const E = [];
    const pads = [];
    // ---- Acto 1: ascenso vertical por azoteas bajo la lluvia ----
    P.push(S(0, 2540, 1900, 60));
    P.push(S(0, 2140, 64, 22, { kind: "floating" })); // repisa secreta (chip)
    // Ruta baja (izquierda): azoteas sólidas en zigzag, 95 px por planta
    const xs = [100, 360, 620, 360];
    for (let k = 1; k <= 19; k++) P.push(S(xs[k % 4], 2540 - 95 * k, 220, 26));
    // Ruta alta (derecha): letreros de neón temporales + anillos de impulso (más rápida y arriesgada)
    for (let j = 1; j <= 9; j++) {
      const y = 2540 - 190 * j;
      const x = j % 2 ? 1150 : 1470;
      P.push({ x, y, w: 180, h: 14, kind: "neon", customDraw: true, noRespawn: true, cycle: 3.4, duty: 0.7, offset: j * 0.45 });
      pads.push({ x: j % 2 ? 1420 : 1240, y: y + 120, power: 800 });
    }
    pads.push({ x: 1300, y: 760, power: 760 });
    // Pasarela del cielo (fin del acto 1) y azotea de la torre central
    P.push(S(600, 650, 1250, 30));
    P.push(S(1850, 640, 450, 60));

    // ---- Acto 2: dirigibles publicitarios entre pilares de antenas ----
    const ads = ["ネオ東京 · COSMO COLA · ", "電脳ラーメン 24H · ", "カラオケ · BIT-POP · ", "未来 EXPRESS · ", "ゲームセンター · "];
    const adCols = ["#FF2BD6", "#00F0FF", "#FFE14D", "#4ADE80", "#A78BFA"];
    const px = [];
    for (let i = 0; i < 7; i++) px.push(2400 + i * 720);
    px.forEach((x, i) => {
      P.push(S(x, 640, 240, 150));
      // Dirigible que cruza el hueco (plataforma móvil)
      P.push({ x: x + 250, y: 624, w: 230, h: 18, kind: "moving", moveAxis: "x", range: 230, speed: 72 + i * 7, phase: i * 1.1, airship: true, customDraw: true, noRespawn: true, ad: ads[i % 5], adColor: adCols[i % 5] });
      // Ruta alta: letrero de neón sobre el hueco + anillo de impulso
      P.push({ x: x + 300, y: 470, w: 170, h: 14, kind: "neon", customDraw: true, noRespawn: true, cycle: 2.8, duty: 0.68, offset: i * 0.6 });
      pads.push({ x: x + 210, y: 575, power: 640, push: 180 });
    });
    P.push(S(7440, 640, 560, 160)); // azotea final

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 400, y: 2540, minX: 220, maxX: 900, speed: 80 });
    E.push({ type: "prism-turret", x: 1820, y: 2540, mount: "floor", facing: -1, offset: 0.4 });
    [3, 8, 13, 17].forEach((k) => {
      const x = xs[k % 4];
      E.push({ type: "crawler-01", x: x + 60, y: 2540 - 95 * k, minX: x + 6, maxX: x + 200, speed: 70 + k * 2 });
    });
    [2200, 1720, 1240, 900].forEach((y, i) => E.push({ type: "hover-eye", x: 905, y, ampY: 26, speed: 2.2 + i * 0.1, phase: i }));
    E.push({ type: "glitch-mimic", x: 470, y: 2540 - 95 * 10, disguise: "bit" });
    E.push({ type: "glitch-mimic", x: 730, y: 2540 - 95 * 15, disguise: "bit" });
    E.push({ type: "kamikaze-circuit", x: 1200, y: 650, minX: 900, maxX: 1700 });
    E.push({ type: "prism-turret", x: 1780, y: 650, mount: "floor", facing: -1, offset: 1.2 });
    px.forEach((x, i) => {
      if (i % 2 === 1) E.push({ type: "prism-turret", x: x + 190, y: 640, mount: "floor", facing: -1, offset: i * 0.5 });
      else if (i > 0) E.push({ type: "kamikaze-circuit", x: x + 120, y: 640, minX: x + 10, maxX: x + 230 });
      if (i % 3 === 0) E.push({ type: "hover-eye", x: x + 600, y: 520, ampY: 30, speed: 2.4, phase: i });
    });
    E.push({ type: "crawler-01", x: 7700, y: 640, minX: 7460, maxX: 7820, speed: 95 });
    E.push({ type: "glitch-mimic", x: 6100, y: 640, disguise: "bit" });

    return {
      id: 11,
      name: "Nivel 11: Santuario Cibernético Shibuya",
      shortName: "Santuario Shibuya",
      mode: "shibuya",
      objective: "OBJETIVO: ESCALA LA TORRE CENTRAL Y CRUZA LOS DIRIGIBLES",
      musicMood: "neotokyo",
      lighting: "night",
      worldWidth: 8000,
      worldHeight: 2600,
      pitY: 2700,
      spawn: { x: 160, y: 2470 },
      acts: ["Tejados bajo la lluvia", "Carrera entre dirigibles"],
      checkpoints: [{ x: 2010, y: 640, act: 2 }],
      shibuya: { act2X: 2320, act2PitY: 1150, boostPads: pads },
      theme: {
        style: "neo-shibuya",
        skyTop: "#07021A",
        skyBottom: "#4A0F4F",
        circuitLine: "rgba(255, 43, 214, 0.25)",
        orbitalStructure: "rgba(30, 16, 60, 0.75)",
        orbitalAccent: "rgba(0, 240, 255, 0.5)",
        platformTop: "#F8FAFC",
        platformBody: "#1E1B3A",
        platformTrim: "#FF2BD6",
        platformBorder: "#A78BFA"
      },
      platforms: P,
      hazards: [],
      enemies: E,
      hints: [
        { x: 300, y: 2400, title: "SANTUARIO SHIBUYA", text: "Sube por las azoteas (ruta baja) o los letreros de neón (ruta alta)" },
        { x: 1310, y: 2420, title: "ANILLOS 昇", text: "Atraviésalos: impulso aéreo y planeo recargado" },
        { x: 1200, y: 540, title: "TORRE CENTRAL", text: "La Holo-Bandera guarda tu progreso" },
        { x: 2650, y: 500, title: "DIRIGIBLES", text: "Acto 2: corre más rápido · salta en el momento justo" }
      ],
      hardware: [
        { type: "chip", x: 18, y: 2100 },
        { type: "stick", x: 1630, y: 1300 },
        { type: "memory", x: 5300 + 360, y: 425 }
      ],
      goal: { x: 7880, y: 640, w: 54, h: 82 }
    };
  }

  /* S12 · Astillero Orbital MK-II: sector de plataformas a pie (js/levels/levels-orbital.js) */

  /* ======================= S13 · TEMPLO DEL PÉNDULO Y LA GRAVEDAD DUAL ======================= */
  function buildTemple() {
    const P = [];
    const E = [];
    const HZ = [];
    const pend = [];
    // ---- Acto 1: laberinto de 4 salas (gravedad invertida, bloques magnéticos, compuertas con Pilón) ----
    P.push(S(0, 0, 36, 1900));
    P.push(S(36, 0, 2564, 40));
    P.push(S(2564, 40, 36, 1440));
    P.push(S(36, 380, 2300, 30));                                   // Sala 1 (hueco a la derecha)
    P.push(S(300, 760, 2264, 30));                                  // Sala 2 (hueco a la izquierda)
    P.push(S(36, 1140, 2000, 30));                                  // Sala 3
    P.push({ x: 2036, y: 1140, w: 528, h: 30, kind: "gate", gateId: 1, customDraw: true, noRespawn: true });
    P.push(S(400, 1500, 2164, 30));                                 // Sala 4a
    P.push({ x: 36, y: 1500, w: 364, h: 30, kind: "gate", gateId: 2, customDraw: true, noRespawn: true });
    P.push(S(36, 1860, 2564, 40));                                  // Sala 4b (suelo)
    P.push(S(1100, 1290, 160, 22, { kind: "floating" }));
    P.push(S(1600, 1680, 180, 22, { kind: "moving", moveAxis: "x", range: 260, speed: 90 }));
    HZ.push({ type: "plasma-spikes", x: 1100, y: 362, w: 320, h: 18 });
    HZ.push({ type: "plasma-spikes", x: 600, y: 742, w: 300, h: 18 });
    HZ.push({ type: "plasma-spikes", x: 1300, y: 1122, w: 260, h: 18 });
    HZ.push({ type: "plasma-spikes", x: 900, y: 1842, w: 360, h: 18 });
    pend.push({ x: 850, y: 40, len: 210, amp: 0.9, speed: 1.6 });
    pend.push({ x: 1700, y: 40, len: 210, amp: 0.9, speed: 1.4, phase: 1.5 });
    pend.push({ x: 1000, y: 410, len: 200, amp: 1.0, speed: 1.7, phase: 0.6 });
    pend.push({ x: 800, y: 790, len: 210, amp: 0.85, speed: 1.5, phase: 2.2 });
    pend.push({ x: 1400, y: 1530, len: 200, amp: 1.0, speed: 1.6, phase: 0.3 });

    // ---- Acto 2: corredor de 6 km con pulso de gravedad cada 4 s ----
    const C0 = 2600;
    for (let i = 0; i < 12; i++) {
      const sx = C0 + i * 500;
      // Suelo (y 1860) con hueco en segmentos impares
      if (i % 2 === 1) {
        P.push(S(sx, 1860, 180, 40));
        P.push(S(sx + 400, 1860, 100, 40));
      } else {
        P.push(S(sx, 1860, 500, 40));
      }
      // Techo (y 1440) con hueco en segmentos pares
      if (i % 2 === 0 && i > 0) {
        P.push(S(sx, 1440, 200, 40));
        P.push(S(sx + 420, 1440, 80, 40));
      } else {
        P.push(S(sx, 1440, 500, 40));
      }
      if (i % 3 === 0) pend.push({ x: sx + 420, y: 1480, len: 170, amp: 0.95, speed: 1.8, phase: i * 0.7 });
      if (i % 3 === 2) pend.push({ x: sx + 120, y: 1860, len: 170, amp: 0.95, speed: 1.8, phase: i * 0.7, up: true });
      if (i % 4 === 1) HZ.push({ type: "plasma-spikes", x: sx + 40, y: 1842, w: 120, h: 18 });
      if (i % 4 === 3) HZ.push({ type: "plasma-spikes", x: sx + 40, y: 1480, w: 120, h: 18 });
      if (i === 1 || i === 5 || i === 9) E.push({ type: "prism-turret", x: sx + 450, y: 1860, mount: "floor", facing: -1, offset: i * 0.3 });
      if (i === 3 || i === 7) E.push({ type: "prism-turret", x: sx + 300, y: 1480, mount: "ceiling", facing: -1, offset: i * 0.3 });
      if (i === 2 || i === 6 || i === 10) E.push({ type: "kamikaze-circuit", x: sx + 100, y: 1860, minX: sx + 10, maxX: sx + 480 });
      if (i === 4 || i === 8) E.push({ type: "hover-eye", x: sx + 250, y: 1650, ampY: 40, speed: 2.4, phase: i });
    }
    P.push(S(8600, 1440, 36, 460));

    // ---- Enemigos del laberinto ----
    E.push({ type: "crawler-01", x: 500, y: 380, minX: 300, maxX: 1050, speed: 80 });
    E.push({ type: "hover-eye", x: 1500, y: 220, ampY: 30, speed: 2.2, phase: 0 });
    E.push({ type: "prism-turret", x: 2100, y: 40, mount: "ceiling", facing: -1, offset: 0.8 });
    E.push({ type: "kamikaze-circuit", x: 1500, y: 760, minX: 1200, maxX: 2200 });
    E.push({ type: "glitch-mimic", x: 400, y: 760, disguise: "bit" });
    E.push({ type: "hover-eye", x: 1900, y: 600, ampY: 24, speed: 2.5, phase: 1.2 });
    E.push({ type: "pylon-battery", x: 1960, y: 1140, mount: "floor", gateId: 1 });
    E.push({ type: "prism-turret", x: 1150, y: 790, mount: "ceiling", facing: 1, offset: 1.6 });
    E.push({ type: "crawler-01", x: 700, y: 1140, minX: 400, maxX: 1250, speed: 85 });
    E.push({ type: "pylon-battery", x: 470, y: 1500, mount: "floor", gateId: 2 });
    E.push({ type: "hover-eye", x: 1100, y: 1380, ampY: 26, speed: 2.4, phase: 2 });
    E.push({ type: "crawler-01", x: 1800, y: 1500, minX: 1300, maxX: 2500, speed: 90 });
    E.push({ type: "kamikaze-circuit", x: 1700, y: 1860, minX: 1300, maxX: 2400 });
    E.push({ type: "prism-turret", x: 500, y: 1860, mount: "floor", facing: 1, offset: 0.2 });

    return {
      id: 13,
      name: "Nivel 13: Templo del Péndulo y la Gravedad Dual",
      shortName: "Templo del Péndulo",
      mode: "temple",
      objective: "OBJETIVO: CRUZA EL LABERINTO Y SOBREVIVE AL PULSO DE GRAVEDAD",
      musicMood: "magnet",
      lighting: "dark",
      worldWidth: 8600,
      worldHeight: 1900,
      pitY: 2000,
      spawn: { x: 90, y: 330 },
      acts: ["Laberinto magnético", "Pulso de gravedad (4 s)"],
      checkpoints: [{ x: 2440, y: 1860, act: 2 }],
      temple: { autoFlipFrom: 2620, period: 4, corridorTop: 1140, corridorBottom: 1990, pendulums: pend },
      theme: {
        style: "magnet-core",
        skyTop: "#0C0A09",
        skyBottom: "#1C0F24",
        circuitLine: "rgba(245, 158, 11, 0.25)",
        orbitalStructure: "rgba(41, 37, 36, 0.75)",
        orbitalAccent: "rgba(244, 63, 94, 0.5)",
        platformTop: "#FAFAF9",
        platformBody: "#292524",
        platformTrim: "#F59E0B",
        platformBorder: "#A8A29E"
      },
      platforms: P,
      hazards: HZ,
      magBlocks: [
        { x: 520, y: 1080, pol: "north" },
        { x: 1900, y: 1440, pol: "south" },
        { x: 6400, y: 1800, pol: "north" }
      ],
      magArcs: [
        { x: 1450, y: 40, w: 36, h: 340, pol: "north" },
        { x: 1800, y: 410, w: 36, h: 350, pol: "south" }
      ],
      enemies: E,
      hints: [
        { x: 300, y: 120, title: "TEMPLO DEL PÉNDULO", text: "E / C / ◎ invierte la gravedad · los péndulos 振 no perdonan" },
        { x: 1250, y: 120, title: "RUTA DEL TECHO", text: "Camina por el techo para esquivar los pinchos (y un secreto)" },
        { x: 1400, y: 880, title: "COMPUERTA + PILÓN", text: "Lánzale un bloque magnético (J) al Pilón para abrir el paso" },
        { x: 2900, y: 1560, title: "ACTO 2 · PULSO 反転", text: "La gravedad se invierte sola cada 4 s: cruza los huecos a tiempo" }
      ],
      hardware: [
        { type: "chip", x: 1260, y: 52 },
        { type: "stick", x: 2300, y: 1100 },
        { type: "memory", x: 6120, y: 1500 }
      ],
      goal: { x: 8480, y: 1860, w: 54, h: 82 }
    };
  }

  /* ======================= S14 · EXPRESO BALA SHINKANSEN-09 ======================= */
  function buildShinkansen() {
    const P = [];
    const E = [];
    const lasers = [];
    // ---- Acto 1: interior de los vagones (cartucho 8-BITS ⇄ HD) ----
    P.push(S(0, 170, 5200, 60, { noVolume: true })); // techo del vagón
    for (let k = 0; k < 8; k++) {
      const x0 = k * 650;
      P.push(S(x0, 540, k % 2 ? 470 : 530, 90));
      // Enganche entre vagones: hueco (impar = ancho, sólo HD planeando o puente 8-BITS)
      if (k % 2) P.push({ x: x0 + 470, y: 540, w: 180, h: 22, kind: "solid", dim: "retro", customDraw: true, noRespawn: true });
      // Puertas: láser HD (pasa en 8-BITS) o tabique 8-BITS (pasa en HD), nunca ambos juntos
      if (k % 2 === 0) lasers.push({ x: x0 + 300, y: 230, w: 18, h: 310, dim: "hd" });
      else P.push({ x: x0 + 300, y: 230, w: 30, h: 310, kind: "solid", dim: "retro", customDraw: true, noRespawn: true });
      // Repisas portaequipajes (ruta alta, sólo en HD)
      P.push({ x: x0 + 90, y: 410, w: 120, h: 18, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    }
    P.push(S(5200, 520, 300, 110)); // escotilla al techo

    // ---- Acto 2: techo del tren a 500 km/h ----
    const kinds = ["normal", "ice", "normal", "cargo", "bouncy", "normal", "ice", "cargo", "normal", "bouncy"];
    let x = 5560;
    let n = 0;
    while (x < 11300) {
      const kind = kinds[n % kinds.length];
      const w = kind === "bouncy" ? 160 : kind === "cargo" ? 200 : kind === "ice" ? 340 : 260;
      const extra = { wagonType: kind, customDraw: true };
      if (kind === "bouncy") extra.bounce = 1000;
      if (kind === "bouncy" || kind === "cargo") extra.noRespawn = true;
      P.push({ x, y: 520, w, h: 62, kind: "wagon", ...extra });
      x += w + (n % 4 === 3 ? 110 : 50);
      n++;
    }
    P.push(S(11380, 520, 420, 110));
    // Holo-plataformas flotantes sobre el tren (sustituyen a los antiguos ganchos de balanceo)
    [6720, 8320, 9900].forEach((hx) => P.push({ x: hx - 70, y: 455, w: 140, h: 18, kind: "floating", noRespawn: true }));

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 420, y: 540, minX: 330, maxX: 520, speed: 70 }); // lejos de la aparición (validador)
    E.push({ type: "glitch-mimic", x: 560, y: 540, disguise: "bit" });
    E.push({ type: "hover-eye", x: 900, y: 360, ampY: 30, speed: 2.2, phase: 0, dim: "hd" });
    E.push({ type: "crawler-01", x: 1500, y: 540, minX: 1320, maxX: 1760, speed: 90, dim: "retro" });
    E.push({ type: "glitch-mimic", x: 1900, y: 540, disguise: "platform" });
    E.push({ type: "kamikaze-circuit", x: 2100, y: 540, minX: 1970, maxX: 2420 });
    E.push({ type: "glitch-mimic", x: 2700, y: 540, disguise: "bit" });
    E.push({ type: "prism-turret", x: 3080, y: 540, mount: "floor", facing: -1, offset: 0.5 });
    E.push({ type: "hover-eye", x: 3400, y: 340, ampY: 28, speed: 2.5, phase: 1, dim: "hd" });
    E.push({ type: "crawler-01", x: 3700, y: 540, minX: 3610, maxX: 3880, speed: 90, dim: "retro" });
    E.push({ type: "glitch-mimic", x: 4050, y: 540, disguise: "platform" });
    E.push({ type: "kamikaze-circuit", x: 4400, y: 540, minX: 4250, maxX: 4500 });
    E.push({ type: "glitch-mimic", x: 4800, y: 540, disguise: "bit" });
    for (let i = 0; i < 7; i++) {
      const ex = 6000 + i * 780;
      if (i % 2 === 0) E.push({ type: "crawler-01", x: ex, y: 520, minX: ex - 60, maxX: ex + 140, speed: 75 });
      else E.push({ type: "hover-eye", x: ex, y: 380, ampY: 26, speed: 2.4, phase: i });
    }

    return {
      id: 14,
      name: "Nivel 14: Expreso Bala Shinkansen-09",
      shortName: "Expreso Shinkansen-09",
      mode: "composite",
      objective: "OBJETIVO: CRUZA LOS VAGONES Y HUYE POR EL TECHO",
      musicMood: "neotokyo",
      lighting: "night",
      worldWidth: 11800,
      pitY: 655,
      spawn: { x: 90, y: 480 },
      acts: ["Interior de los vagones", "Techo a 500 km/h"],
      checkpoints: [{ x: 5260, y: 520, act: 2 }],
      composite: {
        zones: [
          { from: -1e9, to: 5440, mode: "mirror", bg: "shinkansen-interior", mood: "neotokyo" },
          {
            from: 5440, to: 1e9, mode: "train", lazy: true, bg: "sub", mood: "shinkansen", speedLines: 0.55,
            label: "TECHO DEL TREN · 500 KM/H", kana: "屋根!", hint: "¡El muro de borrado viene detrás!", color: "#FB7185"
          }
        ]
      },
      dimLasers: lasers,
      mirror: { pylons: [] },
      train: {
        wallRelative: true,
        wallStart: -700,
        wallSpeed: 140,
        wallMax: 205,
        heliStart: 6300,
        heliRetireX: 10900,
        heliName: "¡DRON GIGANTE DE BOMBARDEO!",
        signs: [6150, 7300, 7900, 8900, 9500, 10500]
      },
      theme: {
        style: "data-train",
        skyTop: "#0B0420",
        skyBottom: "#4A0F4F",
        circuitLine: "rgba(251, 113, 133, 0.25)",
        orbitalStructure: "rgba(30, 41, 59, 0.72)",
        orbitalAccent: "rgba(251, 113, 133, 0.5)",
        platformTop: "#F8FAFC",
        platformBody: "#1E293B",
        platformTrim: "#38BDF8",
        platformBorder: "#F43F5E"
      },
      platforms: P,
      hazards: [],
      enemies: E,
      hints: [
        { x: 200, y: 300, title: "SHINKANSEN-09", text: "Láser HD → pasa en 8-BITS · tabique 8-BITS → pasa en HD" },
        { x: 1150, y: 300, title: "ENGANCHES", text: "Hueco ancho: planea en HD o cruza el puente pixelado en 8-BITS" },
        { x: 5320, y: 300, title: "ESCOTILLA", text: "Holo-Bandera · después, ¡al techo!" },
        { x: 6150, y: 300, title: "500 KM/H", text: "Deslízate (E / SLIDE) bajo las señales · salta a las holo-plataformas" }
      ],
      hardware: [
        { type: "chip", x: 1320, y: 360 },
        { type: "stick", x: 3640, y: 500 },
        { type: "memory", x: 8320, y: 400 }
      ],
      goal: { x: 11660, y: 520, w: 54, h: 82 }
    };
  }

  /* ======================= S15 · LA TORRE DEL CARTUCHO INFINITO ======================= */
  function buildTower() {
    const P = [];
    const E = [];
    const G = 2300; // suelo del acto 1
    // ---- Acto 1 · Zona 1: Beat-Sync ----
    P.push(S(0, G, 500, 100), S(1100, G, 400, 100), S(2100, G, 500, 100));
    [[560, 2260, "red"], [760, 2220, "blue"], [960, 2260, "red"], [1560, 2250, "blue"], [1760, 2210, "red"], [1960, 2250, "blue"]].forEach(([x, y, c]) => {
      P.push({ x, y, w: 140, h: 22, kind: "beat", color: c, customDraw: true, noRespawn: true });
    });
    // ---- Zona 2: gravedad invertida (techo transitable) ----
    P.push(S(2600, 1900, 2400, 40));
    P.push(S(2600, G, 600, 100), S(3500, G, 600, 100), S(4400, G, 600, 100));
    P.push({ x: 4900, y: 1940, w: 40, h: 360, kind: "gate", gateId: 3, customDraw: true, noRespawn: true });
    // ---- Zona 3: dimensión espejo ----
    P.push(S(5000, G, 500, 100));
    P.push({ x: 5500, y: G, w: 600, h: 24, kind: "solid", dim: "retro", customDraw: true, noRespawn: true });
    P.push(S(6100, G, 400, 100));
    P.push({ x: 6520, y: 2210, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    P.push({ x: 6720, y: 2150, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    P.push(S(6900, G, 500, 100));

    // ---- Acto 2: ascenso vertical por el fuste de la torre ----
    P.push(S(7360, 0, 40, 2180, { noVolume: true }));
    P.push(S(8760, 0, 40, 2400, { noVolume: true }));
    P.push(S(7400, G, 1360, 100));
    const lx = [7800, 8150, 8450, 8150, 7800, 7450];
    for (let k = 1; k <= 15; k++) {
      const y = G - 95 * k;
      const xk = lx[k % 6];
      if (k % 3 === 1 && k > 1) P.push({ x: xk, y, w: 220, h: 22, kind: "beat", color: k % 2 ? "red" : "blue", customDraw: true, noRespawn: true });
      else P.push(S(xk, y, 240, 24));
    }
    // Remate del fuste. Antes el peldaño 16 (y 780) quedaba a sólo 100 px bajo el suelo de la arena
    // (cara inferior y 680) y el de entrada (y 720) exigía subir 60 px sin sitio para la cabeza.
    // Ahora: rellano en y 850 (170 px libres) y una corriente ascendente en el hueco de entrada
    // (x 7400-7600, sin nada encima) que sube a CosmoBot por encima del suelo de la arena.
    P.push(S(7760, 850, 240, 24));
    // Arena del Overlord
    P.push(S(7600, 640, 1160, 40));
    P.push(S(7400, 40, 1360, 40));
    P.push(S(7720, 470, 170, 20, { kind: "floating" }));
    P.push(S(8320, 470, 170, 20, { kind: "floating" }));
    P.push(S(8000, 300, 200, 20, { kind: "floating" }));

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 380, y: G, minX: 270, maxX: 480, speed: 80 }); // lejos de la aparición (validador)
    E.push({ type: "glitch-mimic", x: 1300, y: G, disguise: "bit" });
    E.push({ type: "hover-eye", x: 1800, y: 2100, ampY: 26, speed: 2.3, phase: 0 });
    E.push({ type: "kamikaze-circuit", x: 2300, y: G, minX: 2120, maxX: 2580 });
    E.push({ type: "prism-turret", x: 3000, y: 1940, mount: "ceiling", facing: -1, offset: 0.4 });
    E.push({ type: "crawler-01", x: 3700, y: G, minX: 3520, maxX: 4080, speed: 85 });
    E.push({ type: "pylon-battery", x: 4800, y: G, mount: "floor", gateId: 3 });
    E.push({ type: "hover-eye", x: 4000, y: 2120, ampY: 30, speed: 2.4, phase: 1.4 });
    E.push({ type: "glitch-mimic", x: 4500, y: G, disguise: "platform" });
    E.push({ type: "crawler-01", x: 5250, y: G, minX: 5020, maxX: 5480, speed: 85 });
    E.push({ type: "crawler-01", x: 5800, y: G, minX: 5520, maxX: 6080, speed: 95, dim: "retro" });
    E.push({ type: "hover-eye", x: 6600, y: 2050, ampY: 26, speed: 2.5, phase: 0.6, dim: "hd" });
    E.push({ type: "kamikaze-circuit", x: 7100, y: G, minX: 6920, maxX: 7340 });
    E.push({ type: "hover-eye", x: 8000, y: 1900, ampY: 30, speed: 2.4, phase: 0 });
    E.push({ type: "prism-turret", x: 8300, y: G - 95 * 9, mount: "floor", facing: -1, offset: 0.9 });
    E.push({ type: "hover-eye", x: 7700, y: 1300, ampY: 30, speed: 2.2, phase: 2 });
    E.push({ type: "glitch-mimic", x: 7900, y: G - 95 * 6, disguise: "bit" });
    E.push({ type: "hover-eye", x: 8300, y: 900, ampY: 26, speed: 2.6, phase: 1 });

    return {
      id: 15,
      name: "Nivel 15: La Torre del Cartucho Infinito",
      shortName: "Torre del Cartucho Infinito",
      mode: "composite",
      objective: "OBJETIVO FINAL: CORONA LA TORRE Y DERROTA AL OVERLORD GLITCH",
      musicMood: "beat",
      lighting: "night",
      worldWidth: 8800,
      worldHeight: 2400,
      pitY: 2500,
      spawn: { x: 80, y: 2230 },
      beat: { bpm: 120 },
      acts: ["Maratón de dimensiones", "Ascenso y Overlord Glitch"],
      checkpoints: [{ x: 7200, y: G, act: 2 }],
      composite: {
        zones: [
          { from: 7360, to: 1e9, maxY: 700, mode: "beat", bg: "tower", mood: "neotokyo", label: "ARENA DEL OVERLORD", kana: "決戦!", hint: "El jefe cambia la dimensión en cada fase", color: "#FF2BD6" },
          { from: 7360, to: 1e9, mode: "beat", bg: "tower", mood: "neotokyo", label: "ASCENSO VERTICAL", kana: "上昇!", hint: "Peldaños de ritmo: suben con el compás", color: "#A78BFA" },
          { from: -1e9, to: 2600, mode: "beat", bg: "sub", mood: "beat" },
          { from: 2600, to: 5000, mode: "magnet", bg: "sub", mood: "magnet", label: "ZONA GRAVEDAD", kana: "重力!", hint: "E: invierte la gravedad · el techo es tu suelo", color: "#38BDF8" },
          { from: 5000, to: 7360, mode: "mirror", bg: "sub", mood: "mirror", label: "ZONA 8-BITS", kana: "次元!", hint: "E: cartucho 8-BITS ⇄ HD", color: "#4ADE80" }
        ],
        boss: {
          arena: { x: 7400, y: 80, w: 1360, h: 560 },
          seal: { x: 7400, y: 640, w: 200, h: 40 }
        }
      },
      pistons: [
        { x: 1200, w: 64, topY: 2000, bottomY: G },
        { x: 1360, w: 64, topY: 2000, bottomY: G }
      ],
      beatLasers: [
        { x: 2250, y: 2150, w: 14, h: 150 },
        { x: 2420, y: 2150, w: 14, h: 150 }
      ],
      magArcs: [
        { x: 3120, y: 1940, w: 36, h: 360, pol: "south" },
        { x: 4200, y: 1940, w: 36, h: 360, pol: "south" }
      ],
      magBlocks: [{ x: 4550, y: 2266, pol: "north" }],
      mirror: { pylons: [] },
      laserBarriers: [
        { x: 5800, y: 2150, w: 14, h: 150, cycle: 1.6, offset: 0 },
        { x: 7000, y: 2150, w: 14, h: 150, cycle: 1.5, offset: 0.7 }
      ],
      airStreams: [
        { x: 7990, y: 1350, w: 90, h: 480, liftSpeed: 430 },
        { x: 7420, y: 640, w: 160, h: 360, liftSpeed: 500 } // entrada a la arena
      ],
      theme: {
        style: "mirror-cartridge",
        skyTop: "#0B0226",
        skyBottom: "#2E1065",
        circuitLine: "rgba(255, 43, 214, 0.3)",
        orbitalStructure: "rgba(30, 27, 75, 0.72)",
        orbitalAccent: "rgba(0, 240, 255, 0.55)",
        platformTop: "#F8FAFC",
        platformBody: "#1E1B4B",
        platformTrim: "#FF2BD6",
        platformBorder: "#818CF8"
      },
      platforms: P,
      hazards: [
        { type: "plasma-spikes", x: 3600, y: 1940, w: 160, h: 18 },
        { type: "plasma-spikes", x: 3850, y: 2282, w: 200, h: 18 }
      ],
      enemies: E,
      hints: [
        { x: 260, y: 2130, title: "LA TORRE DEL CARTUCHO", text: "Ritmo → gravedad → 8-bits: cada zona cambia tu habilidad (E)" },
        { x: 2900, y: 2080, title: "ARCOS MAGNÉTICOS", text: "Te pegan al techo: cruza los fosos por arriba" },
        { x: 4600, y: 2080, title: "PILÓN Y COMPUERTA", text: "Rayo magnético (F / toca el bloque) · lánzalo al Pilón" },
        { x: 7600, y: 2120, title: "ASCENSO", text: "Sube por el fuste: la corriente de aire te ayuda" },
        { x: 7880, y: 780, title: "ENTRADA A LA ARENA", text: "Salta a la corriente de la izquierda: te sube hasta el Overlord" }
      ],
      hardware: [
        { type: "chip", x: 1290, y: 1950 },
        { type: "stick", x: 4000, y: 1950 },
        { type: "memory", x: 8020, y: 1125 } // sobre el peldaño (antes quedaba incrustada en él)
      ],
      goal: { x: 8620, y: 640, w: 54, h: 82 }
    };
  }

  LEVELS.push(buildShibuya(), buildOrbitalS12(), buildTemple(), buildShinkansen(), buildTower());
})();

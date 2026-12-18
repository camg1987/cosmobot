"use strict";
/* Datos de los sectores 16-20 (tercer bloque): niveles LARGOS en dos actos, a la escala de S11-S15
   (≈2× la longitud media de S1-S10). Reutilizan los modos existentes con geometría nueva:
   · S16 Puerto de Neón Odaiba        → ShibuyaMode (muelles + dirigibles sobre la bahía)
   · S17 Anillo Orbital Saturno-Net   → OrbitalMode, a pie (levels-orbital.js: trampolines, corrientes, anillos)
   · S18 Fortaleza Kurogane           → PendulumTempleMode (salones de gravedad dual + pulso de 3,5 s)
   · S19 Línea Maglev Yamanote        → CompositeMode (ritmo → gravedad → techo del maglev)
   · S20 Núcleo de la Singularidad    → CompositeMode (8-bits → gravedad → ritmo → ascenso + Overlord Ω)
   La geometría repetitiva se genera con bucles deterministas (mismo nivel en cada partida). */

(function () {
  const S = (x, y, w, h, extra) => Object.assign({ x, y, w, h, kind: "solid" }, extra || {});
  const NEON = (x, y, w, cycle, duty, offset) => ({ x, y, w, h: 14, kind: "neon", customDraw: true, noRespawn: true, cycle, duty, offset });

  /* ======================= S16 · PUERTO DE NEÓN ODAIBA ======================= */
  function buildOdaiba() {
    const P = [];
    const E = [];
    const pads = [];
    const G = 1300; // muelle
    // ---- Acto 1: muelles de contenedores con grúas y canales de agua ----
    P.push(S(0, G, 700, 100));
    P.push(S(1180, G - 280, 70, 22, { kind: "floating" })); // repisa secreta (chip), desde la pila de contenedores
    for (let i = 0; i < 7; i++) {
      const x0 = 700 + i * 560;
      // Canal (140 px) + muelle (420 px)
      P.push(S(x0 + 140, G, 420, 100));
      // Grúa: plataforma móvil vertical sobre el canal (ruta baja)
      P.push({ x: x0 + 10, y: G - 150, w: 120, h: 18, kind: "moving", moveAxis: "y", range: 110, speed: 70 + i * 6, phase: i * 0.9, noRespawn: true });
      // Pila de contenedores (escalera) en los muelles pares; contenedor suelto en los impares
      if (i % 2 === 0) {
        P.push(S(x0 + 260, G - 90, 150, 90));
        P.push(S(x0 + 330, G - 180, 110, 90));
      } else {
        P.push(S(x0 + 300, G - 90, 160, 90));
      }
      // Ruta alta: letreros de neón temporales + anillos de impulso
      P.push(NEON(x0 + 120, G - 330 - (i % 2) * 60, 170, 3.2, 0.7, i * 0.5));
      if (i % 2 === 1) pads.push({ x: x0 + 70, y: G - 230, power: 760, push: 120 });
    }
    // Plataforma de la Holo-Bandera (fin del acto 1) y escalera hacia el puente de los dirigibles
    P.push(S(4620, G, 520, 100));
    P.push(S(4980, G - 90, 130, 24));
    P.push(S(5120, G - 180, 130, 24), S(5260, G - 260, 120, 24));

    // ---- Acto 2: dirigibles publicitarios sobre la bahía, entre pilares del puente ----
    const top = 1000;
    const ads = ["お台場 · NEON PORT · ", "COSMO COLA ゼロ · ", "湾岸 EXPRESS · ", "ロボ寿司 24H · ", "ゲーム 天国 · "];
    const adCols = ["#00F0FF", "#FF2BD6", "#FFE14D", "#4ADE80", "#A78BFA"];
    const px = [];
    for (let i = 0; i < 7; i++) px.push(5380 + i * 600);
    px.forEach((x, i) => {
      P.push(S(x, top, 200, 150));
      P.push({ x: x + 215, y: top - 16, w: 200, h: 18, kind: "moving", moveAxis: "x", range: 170, speed: 70 + i * 8, phase: i * 1.3, airship: true, customDraw: true, noRespawn: true, ad: ads[i % 5], adColor: adCols[i % 5] });
      P.push(NEON(x + 260, top - 170, 160, 2.8, 0.66, i * 0.55));
      pads.push({ x: x + 190, y: top - 60, power: 640, push: 190 });
    });
    P.push(S(9580, top, 620, 150)); // muelle final

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 380, y: G, minX: 120, maxX: 680, speed: 80 });
    for (let i = 0; i < 7; i++) {
      const x0 = 700 + i * 560;
      if (i % 3 === 0) E.push({ type: "crawler-01", x: x0 + 200, y: G, minX: x0 + 150, maxX: x0 + 540, speed: 85 + i * 3 });
      if (i % 3 === 1) E.push({ type: "prism-turret", x: x0 + 520, y: G, mount: "floor", facing: -1, offset: i * 0.4 });
      if (i % 3 === 2) E.push({ type: "kamikaze-circuit", x: x0 + 180, y: G, minX: x0 + 150, maxX: x0 + 540 });
      if (i % 2 === 0) E.push({ type: "hover-eye", x: x0 + 220, y: G - 450, ampY: 30, speed: 2.2 + i * 0.05, phase: i });
    }
    E.push({ type: "glitch-mimic", x: 2050, y: G, disguise: "bit" });
    E.push({ type: "glitch-mimic", x: 3720, y: G - 90, disguise: "bit" });
    E.push({ type: "crawler-01", x: 4800, y: G, minX: 4640, maxX: 5100, speed: 90 });
    px.forEach((x, i) => {
      if (i % 2 === 0 && i > 0) E.push({ type: "prism-turret", x: x + 170, y: top, mount: "floor", facing: -1, offset: i * 0.5 });
      else if (i % 2 === 1) E.push({ type: "kamikaze-circuit", x: x + 100, y: top, minX: x + 10, maxX: x + 190 });
      if (i % 3 === 1) E.push({ type: "hover-eye", x: x + 330, y: top - 260, ampY: 30, speed: 2.5, phase: i });
    });
    E.push({ type: "glitch-mimic", x: 7800, y: top, disguise: "bit" });
    E.push({ type: "crawler-01", x: 9850, y: top, minX: 9600, maxX: 10050, speed: 100 });

    return {
      id: 16,
      name: "Nivel 16: Puerto de Neón Odaiba",
      shortName: "Puerto de Neón Odaiba",
      mode: "shibuya",
      objective: "OBJETIVO: CRUZA LOS MUELLES Y SALTA ENTRE LOS DIRIGIBLES DE LA BAHÍA",
      musicMood: "neotokyo",
      lighting: "night",
      worldWidth: 10200,
      worldHeight: 1400,
      pitY: 1460,
      spawn: { x: 120, y: G - 70 },
      acts: ["Muelles de contenedores", "Dirigibles sobre la bahía"],
      checkpoints: [{ x: 4760, y: G, act: 2 }],
      shibuya: { act2X: 5300, act2PitY: 1200, boostPads: pads },
      theme: {
        style: "neo-shibuya",
        skyTop: "#020B1F",
        skyBottom: "#0F3A4F",
        circuitLine: "rgba(0, 240, 255, 0.25)",
        orbitalStructure: "rgba(12, 30, 60, 0.75)",
        orbitalAccent: "rgba(255, 43, 214, 0.5)",
        platformTop: "#F8FAFC",
        platformBody: "#12263A",
        platformTrim: "#00F0FF",
        platformBorder: "#38BDF8"
      },
      platforms: P,
      hazards: [],
      enemies: E,
      hints: [
        { x: 300, y: G - 160, title: "PUERTO DE ODAIBA", text: "Ruta baja: grúas sobre los canales · ruta alta: letreros de neón" },
        { x: 1340, y: G - 380, title: "ANILLOS 昇", text: "Te lanzan hacia arriba y recargan el planeo" },
        { x: 4800, y: G - 200, title: "HOLO-BANDERA", text: "Sube la escalera: el puente de dirigibles te espera" },
        { x: 5600, y: top - 220, title: "BAHÍA DE NEÓN", text: "Acto 2: corre, salta en el momento justo · el agua no perdona" }
      ],
      hardware: [
        { type: "chip", x: 1200, y: G - 330 },
        { type: "stick", x: 3060, y: G - 420 },
        { type: "memory", x: 8100, y: top - 240 }
      ],
      goal: { x: 10080, y: top, w: 54, h: 82 }
    };
  }

  /* ======================= S18 · FORTALEZA GRAVITATORIA KUROGANE ======================= */
  function buildKurogane() {
    const P = [];
    const E = [];
    const HZ = [];
    const pend = [];
    const C = 40;   // cara inferior del techo
    const F = 560;  // cara superior del suelo
    // ---- Acto 1: salones de gravedad dual (x 0-5200) ----
    P.push(S(-40, 0, 40, 700));
    // Tramos de 400: los pares tienen foso en el suelo (cruza por el techo), los impares hueco en el
    // techo con pinchos en el suelo (cruza por el suelo saltando). Nunca coinciden.
    for (let i = 0; i < 13; i++) {
      const x = i * 400;
      if (i > 0 && i % 2 === 0) {
        P.push(S(x, F, 120, 140));
        P.push(S(x + 300, F, 100, 140));
        P.push(S(x, 0, 400, C));
      } else if (i % 2 === 1) {
        P.push(S(x, F, 400, 140));
        P.push(S(x, 0, 140, C));
        P.push(S(x + 280, 0, 120, C));
        if (i % 4 === 3) HZ.push({ type: "plasma-spikes", x: x + 160, y: F - 18, w: 100, h: 18 });
      } else {
        P.push(S(x, F, 400, 140));
        P.push(S(x, 0, 400, C));
      }
      if (i % 3 === 1) pend.push({ x: x + 200, y: C, len: 200, amp: 0.95, speed: 1.5 + (i % 2) * 0.2, phase: i * 0.8 });
      if (i % 3 === 2) pend.push({ x: x + 200, y: F, len: 200, amp: 0.95, speed: 1.6, phase: i * 0.8, up: true });
    }
    // Compuerta con Pilón (bloque magnético lanzado con el Rayo Magnético)
    P.push({ x: 4800, y: C, w: 40, h: F - C, kind: "gate", gateId: 4, customDraw: true, noRespawn: true });
    // Sala de la Holo-Bandera
    P.push(S(5200, F, 400, 140), S(5200, 0, 400, C));

    // ---- Acto 2: corredor del pulso de gravedad (3,5 s), x 5600-10600 ----
    for (let i = 0; i < 10; i++) {
      const x = 5600 + i * 500;
      if (i % 2 === 1) {
        P.push(S(x, F, 160, 140), S(x + 380, F, 120, 140));
        P.push(S(x + 200, F + 40, 120, 18, { kind: "moving", moveAxis: "x", range: 120, speed: 80, noRespawn: true }));
      } else {
        P.push(S(x, F, 500, 140));
      }
      if (i % 2 === 0 && i > 0) {
        P.push(S(x, 0, 180, C), S(x + 400, 0, 100, C));
      } else {
        P.push(S(x, 0, 500, C));
      }
      if (i % 3 === 0) pend.push({ x: x + 400, y: C, len: 170, amp: 0.95, speed: 1.8, phase: i * 0.6 });
      if (i % 3 === 2) pend.push({ x: x + 120, y: F, len: 170, amp: 0.95, speed: 1.8, phase: i * 0.6, up: true });
      if (i % 4 === 1) HZ.push({ type: "plasma-spikes", x: x + 40, y: F - 18, w: 100, h: 18 });
      if (i % 4 === 3) HZ.push({ type: "plasma-spikes", x: x + 40, y: C, w: 100, h: 18 });
      if (i === 1 || i === 5 || i === 9) E.push({ type: "prism-turret", x: x + 440, y: F, mount: "floor", facing: -1, offset: i * 0.3 });
      if (i === 3 || i === 7) E.push({ type: "prism-turret", x: x + 260, y: C, mount: "ceiling", facing: -1, offset: i * 0.3 });
      if (i === 2 || i === 6) E.push({ type: "kamikaze-circuit", x: x + 100, y: F, minX: x + 10, maxX: x + 480 });
      if (i === 4 || i === 8) E.push({ type: "hover-eye", x: x + 250, y: 300, ampY: 40, speed: 2.4, phase: i });
    }
    P.push(S(10600, F, 400, 140), S(10600, 0, 400, C), S(11000, 0, 40, 700));

    // ---- Enemigos del acto 1 ----
    E.push({ type: "crawler-01", x: 330, y: F, minX: 270, maxX: 390, speed: 75 }); // lejos de la aparición (validador)
    E.push({ type: "hover-eye", x: 900, y: 300, ampY: 40, speed: 2.2, phase: 0 });
    E.push({ type: "prism-turret", x: 1250, y: C, mount: "ceiling", facing: -1, offset: 0.6 });
    E.push({ type: "crawler-01", x: 1910, y: F, minX: 1900, maxX: 2000, speed: 85 }); // sobre el suelo (antes nacía encima del foso)
    E.push({ type: "glitch-mimic", x: 2150, y: F, disguise: "bit" });
    E.push({ type: "kamikaze-circuit", x: 2720, y: F, minX: 2700, maxX: 2800 }); // sobre el suelo (antes nacía encima del foso)
    E.push({ type: "hover-eye", x: 3000, y: 260, ampY: 50, speed: 2.5, phase: 1.3 });
    E.push({ type: "prism-turret", x: 3380, y: C, mount: "ceiling", facing: -1, offset: 1.1 }); // en el techo (bajo ella hay foso)
    E.push({ type: "crawler-01", x: 3900, y: F, minX: 3610, maxX: 3990, speed: 90 });
    E.push({ type: "pylon-battery", x: 4600, y: F, mount: "floor", gateId: 4 });
    E.push({ type: "hover-eye", x: 4400, y: 300, ampY: 36, speed: 2.4, phase: 2 });

    return {
      id: 18,
      name: "Nivel 18: Fortaleza Gravitatoria Kurogane",
      shortName: "Fortaleza Kurogane",
      mode: "temple",
      objective: "OBJETIVO: DOMINA LOS SALONES DE GRAVEDAD DUAL Y SOBREVIVE AL PULSO",
      musicMood: "magnet",
      lighting: "dark",
      worldWidth: 11000,
      worldHeight: 700,
      pitY: 780,
      spawn: { x: 120, y: F - 70 },
      acts: ["Salones de gravedad dual", "Pulso de gravedad (3,5 s)"],
      checkpoints: [{ x: 5330, y: F, act: 2 }],
      temple: { autoFlipFrom: 5640, period: 3.5, corridorTop: -150, corridorBottom: 680, pendulums: pend },
      theme: {
        style: "magnet-core",
        skyTop: "#0A0A0F",
        skyBottom: "#2A0A12",
        circuitLine: "rgba(244, 63, 94, 0.25)",
        orbitalStructure: "rgba(38, 20, 28, 0.75)",
        orbitalAccent: "rgba(251, 113, 133, 0.5)",
        platformTop: "#FAFAF9",
        platformBody: "#1F1A24",
        platformTrim: "#F43F5E",
        platformBorder: "#A8A29E"
      },
      platforms: P,
      hazards: HZ,
      magBlocks: [
        { x: 4240, y: F - 34, pol: "north" },
        { x: 8300, y: F - 34, pol: "south" }
      ],
      magArcs: [
        { x: 1500, y: C, w: 36, h: 300, pol: "north" },
        { x: 3100, y: C, w: 36, h: 300, pol: "south" }
      ],
      enemies: E,
      hints: [
        { x: 260, y: 180, title: "FORTALEZA KUROGANE", text: "E / C / ◎ invierte la gravedad · el techo también es suelo" },
        { x: 850, y: 180, title: "FOSOS Y PINCHOS", text: "Foso abajo → cruza por el techo · hueco arriba → cruza por el suelo" },
        { x: 4300, y: 180, title: "COMPUERTA + PILÓN", text: "Rayo magnético (F / toca el bloque) · lánzalo al Pilón para abrir" },
        { x: 5800, y: 180, title: "ACTO 2 · PULSO 反転", text: "La gravedad se invierte sola cada 3,5 s: cruza a tiempo" }
      ],
      hardware: [
        { type: "chip", x: 2000, y: 70 },
        { type: "stick", x: 4060, y: 300 },
        { type: "memory", x: 8760, y: 300 }
      ],
      goal: { x: 10880, y: F, w: 54, h: 82 }
    };
  }

  /* ======================= S19 · LÍNEA MAGLEV YAMANOTE ======================= */
  function buildMaglev() {
    const P = [];
    const E = [];
    const G = 540;
    // ---- Acto 1a: andén de ritmo (x 0-3300) ----
    P.push(S(0, G, 600, 90));
    const beatRows = [
      [640, 500, "red"], [820, 470, "blue"], [1000, 500, "red"],
      [1840, 490, "blue"], [2020, 450, "red"], [2200, 490, "blue"]
    ];
    beatRows.forEach(([x, y, c]) => P.push({ x, y, w: 140, h: 22, kind: "beat", color: c, customDraw: true, noRespawn: true }));
    P.push(S(1180, G, 620, 90));
    P.push(S(2380, G, 920, 90));
    // ---- Acto 1b: túnel magnético (x 3300-6400): techo y suelo alternan huecos ----
    for (let i = 0; i < 6; i++) {
      const x = 3300 + i * 500;
      if (i % 2 === 1) {
        P.push(S(x, G, 140, 90), S(x + 360, G, 140, 90));
        P.push(S(x, 100, 500, 40));
      } else {
        P.push(S(x, G, 500, 90));
        if (i > 0) P.push(S(x, 100, 160, 40), S(x + 340, 100, 160, 40));
        else P.push(S(x, 100, 500, 40));
      }
    }
    P.push(S(6300, G, 480, 90)); // andén de la Holo-Bandera
    P.push(S(6640, G - 20, 160, 110)); // escalón hacia el techo del maglev

    // ---- Acto 2: techo del maglev a 600 km/h (x 6800-12800) ----
    const kinds = ["normal", "ice", "normal", "cargo", "bouncy", "normal", "ice", "cargo", "normal", "bouncy", "normal"];
    let x = 6860;
    let n = 0;
    while (x < 12600) {
      const kind = kinds[n % kinds.length];
      const w = kind === "bouncy" ? 160 : kind === "cargo" ? 200 : kind === "ice" ? 340 : 260;
      const extra = { wagonType: kind, customDraw: true };
      if (kind === "bouncy") extra.bounce = 1000;
      if (kind === "bouncy" || kind === "cargo") extra.noRespawn = true;
      P.push({ x, y: 520, w, h: 62, kind: "wagon", ...extra });
      x += w + (n % 4 === 3 ? 115 : 55);
      n++;
    }
    P.push(S(12680, 520, 420, 110));
    // Holo-plataformas flotantes sobre el maglev (sustituyen a los antiguos ganchos de balanceo)
    [7900, 9500, 11100].forEach((hx) => P.push({ x: hx - 70, y: 455, w: 140, h: 18, kind: "floating", noRespawn: true }));

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 300, y: G, minX: 60, maxX: 580, speed: 75 });
    E.push({ type: "hover-eye", x: 900, y: 330, ampY: 30, speed: 2.2, phase: 0 });
    E.push({ type: "kamikaze-circuit", x: 1500, y: G, minX: 1200, maxX: 1780 });
    E.push({ type: "glitch-mimic", x: 1700, y: G, disguise: "bit" });
    E.push({ type: "hover-eye", x: 2100, y: 320, ampY: 30, speed: 2.4, phase: 1 });
    E.push({ type: "prism-turret", x: 3150, y: G, mount: "floor", facing: -1, offset: 0.4 });
    E.push({ type: "crawler-01", x: 2700, y: G, minX: 2400, maxX: 3000, speed: 90 });
    E.push({ type: "prism-turret", x: 3700, y: 140, mount: "ceiling", facing: -1, offset: 0.8 });
    E.push({ type: "crawler-01", x: 4300, y: G, minX: 4020, maxX: 4480, speed: 85 });
    E.push({ type: "hover-eye", x: 4800, y: 330, ampY: 40, speed: 2.4, phase: 2 });
    E.push({ type: "kamikaze-circuit", x: 5300, y: G, minX: 5020, maxX: 5480 });
    E.push({ type: "prism-turret", x: 5900, y: 140, mount: "ceiling", facing: -1, offset: 1.4 });
    for (let i = 0; i < 7; i++) {
      const ex = 7300 + i * 760 + (i === 6 ? 100 : 0); // el último, sobre el vagón 11900-12160 (antes nacía en un hueco)
      if (i % 2 === 0) E.push({ type: "crawler-01", x: ex, y: 520, minX: ex - 60, maxX: ex + 140, speed: 80 });
      else E.push({ type: "hover-eye", x: ex, y: 380, ampY: 26, speed: 2.5, phase: i });
    }

    return {
      id: 19,
      name: "Nivel 19: Línea Maglev Yamanote",
      shortName: "Maglev Yamanote",
      mode: "composite",
      objective: "OBJETIVO: CRUZA LA ESTACIÓN Y HUYE POR EL TECHO DEL MAGLEV",
      musicMood: "beat",
      lighting: "night",
      worldWidth: 13100,
      pitY: 680,
      spawn: { x: 90, y: 480 },
      beat: { bpm: 126 },
      acts: ["Estación de ritmo y túnel magnético", "Techo del maglev a 600 km/h"],
      checkpoints: [{ x: 6420, y: G, act: 2 }],
      composite: {
        zones: [
          { from: -1e9, to: 3300, mode: "beat", bg: "sub", mood: "beat" },
          { from: 3300, to: 6780, mode: "magnet", bg: "sub", mood: "magnet", label: "TÚNEL MAGNÉTICO", kana: "重力!", hint: "E: invierte la gravedad · techo y suelo se turnan los huecos", color: "#38BDF8" },
          {
            from: 6780, to: 1e9, mode: "train", lazy: true, bg: "sub", mood: "shinkansen", speedLines: 0.6,
            label: "TECHO DEL MAGLEV · 600 KM/H", kana: "屋根!", hint: "¡El muro de borrado viene detrás!", color: "#FB7185"
          }
        ]
      },
      pistons: [
        { x: 1350, w: 64, topY: 380, bottomY: G },
        { x: 1560, w: 64, topY: 380, bottomY: G },
        { x: 2700, w: 64, topY: 380, bottomY: G }
      ],
      beatLasers: [
        { x: 2550, y: 390, w: 14, h: 150 },
        { x: 2950, y: 390, w: 14, h: 150 }
      ],
      magArcs: [
        { x: 3800, y: 140, w: 36, h: 400, pol: "south" },
        { x: 4800, y: 140, w: 36, h: 400, pol: "south" },
        { x: 5800, y: 140, w: 36, h: 400, pol: "south" }
      ],
      magBlocks: [],
      train: {
        wallRelative: true,
        wallStart: -700,
        wallSpeed: 150,
        wallMax: 215,
        heliStart: 7400,
        heliRetireX: 12200,
        heliName: "¡DRON GIGANTE DE BOMBARDEO!",
        signs: [7250, 8400, 9000, 10000, 10600, 11600]
      },
      theme: {
        style: "data-train",
        skyTop: "#04101A",
        skyBottom: "#0F3B2E",
        circuitLine: "rgba(74, 222, 128, 0.25)",
        orbitalStructure: "rgba(20, 41, 39, 0.72)",
        orbitalAccent: "rgba(74, 222, 128, 0.5)",
        platformTop: "#F8FAFC",
        platformBody: "#14231F",
        platformTrim: "#4ADE80",
        platformBorder: "#38BDF8"
      },
      platforms: P,
      hazards: [
        { type: "plasma-spikes", x: 3480, y: 140, w: 120, h: 18 },
        { type: "plasma-spikes", x: 5340, y: G - 18, w: 100, h: 18 }
      ],
      enemies: E,
      hints: [
        { x: 240, y: 330, title: "MAGLEV YAMANOTE", text: "Andenes de ritmo: las plataformas rojas / azules siguen el compás" },
        { x: 3420, y: 300, title: "TÚNEL MAGNÉTICO", text: "Foso abajo → camina por el techo (E) · hueco arriba → vuelve al suelo" },
        { x: 6450, y: 300, title: "HOLO-BANDERA", text: "Después, ¡salta al techo del maglev!" },
        { x: 7250, y: 300, title: "600 KM/H", text: "Deslízate (E / SLIDE) bajo las señales · salta a las holo-plataformas" }
      ],
      hardware: [
        { type: "chip", x: 1060, y: 400 },
        { type: "stick", x: 4050, y: 160 },
        { type: "memory", x: 9500, y: 400 }
      ],
      goal: { x: 12960, y: 520, w: 54, h: 82 }
    };
  }

  /* ======================= S20 · NÚCLEO DE LA SINGULARIDAD ======================= */
  function buildSingularity() {
    const P = [];
    const E = [];
    const G = 2300;
    // ---- Acto 1 · Zona 1: dimensión espejo (x 0-3000) ----
    P.push(S(0, G, 600, 100));
    P.push({ x: 600, y: G, w: 500, h: 24, kind: "solid", dim: "retro", customDraw: true, noRespawn: true });
    P.push(S(1100, G, 500, 100));
    P.push({ x: 1620, y: 2220, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    P.push({ x: 1820, y: 2150, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    P.push({ x: 2020, y: 2220, w: 120, h: 20, kind: "solid", dim: "hd", customDraw: true, noRespawn: true });
    P.push(S(2200, G, 500, 100));
    P.push({ x: 2700, y: G, w: 300, h: 24, kind: "solid", dim: "retro", customDraw: true, noRespawn: true });
    // ---- Zona 2: gravedad invertida (x 3000-5600) ----
    P.push(S(3000, 1900, 2600, 40));
    P.push(S(3000, G, 500, 100), S(3900, G, 500, 100), S(4800, G, 500, 100));
    P.push({ x: 5500, y: 1940, w: 40, h: 360, kind: "gate", gateId: 5, customDraw: true, noRespawn: true });
    P.push(S(5300, G, 300, 100));
    // ---- Zona 3: ritmo (x 5600-8300) ----
    P.push(S(5600, G, 400, 100));
    [[6040, 2260, "red"], [6240, 2220, "blue"], [6440, 2260, "red"], [7060, 2250, "blue"], [7260, 2210, "red"], [7460, 2250, "blue"]].forEach(([x, y, c]) => {
      P.push({ x, y, w: 140, h: 22, kind: "beat", color: c, customDraw: true, noRespawn: true });
    });
    P.push(S(6600, G, 420, 100));
    P.push(S(7620, G, 820, 100));

    // ---- Acto 2: ascenso por el fuste del núcleo + arena del Overlord Ω ----
    const A = 8440; // pared izquierda del fuste
    P.push(S(A - 40, 0, 40, 2180, { noVolume: true }));
    P.push(S(A + 1400, 0, 40, 2400, { noVolume: true }));
    P.push(S(A, G, 1400, 100));
    const lx = [A + 400, A + 750, A + 1050, A + 750, A + 400, A + 60];
    for (let k = 1; k <= 15; k++) {
      const y = G - 95 * k;
      const xk = lx[k % 6];
      if (k % 3 === 2) P.push({ x: xk, y, w: 220, h: 22, kind: "beat", color: k % 2 ? "red" : "blue", customDraw: true, noRespawn: true });
      else if (k % 4 === 0) P.push(S(xk, y, 200, 22, { kind: "moving", moveAxis: "x", range: 90, speed: 60, noRespawn: true }));
      else P.push(S(xk, y, 240, 24));
    }
    // Remate del fuste (mismo arreglo que S15): rellano con 170 px libres bajo la arena y
    // corriente ascendente en el hueco de entrada (A … A+200) en lugar del peldaño encajonado.
    P.push(S(A + 360, 850, 240, 24));
    // Arena
    P.push(S(A + 200, 640, 1200, 40));
    P.push(S(A, 40, 1400, 40));
    P.push(S(A + 320, 470, 170, 20, { kind: "floating" }));
    P.push(S(A + 920, 470, 170, 20, { kind: "floating" }));
    P.push(S(A + 600, 300, 200, 20, { kind: "floating" }));

    // ---- Enemigos ----
    E.push({ type: "crawler-01", x: 300, y: G, minX: 60, maxX: 580, speed: 80 });
    E.push({ type: "crawler-01", x: 800, y: G, minX: 620, maxX: 1080, speed: 90, dim: "retro" });
    E.push({ type: "glitch-mimic", x: 1300, y: G, disguise: "platform" });
    E.push({ type: "hover-eye", x: 1880, y: 2040, ampY: 26, speed: 2.5, phase: 0.6, dim: "hd" });
    E.push({ type: "kamikaze-circuit", x: 2400, y: G, minX: 2220, maxX: 2680 });
    E.push({ type: "prism-turret", x: 3300, y: 1940, mount: "ceiling", facing: -1, offset: 0.4 });
    E.push({ type: "crawler-01", x: 4100, y: G, minX: 3920, maxX: 4380, speed: 85 });
    E.push({ type: "hover-eye", x: 4600, y: 2120, ampY: 30, speed: 2.4, phase: 1.4 });
    E.push({ type: "prism-turret", x: 4500, y: 1940, mount: "ceiling", facing: -1, offset: 1.2 });
    E.push({ type: "pylon-battery", x: 5400, y: G, mount: "floor", gateId: 5 });
    E.push({ type: "glitch-mimic", x: 5050, y: G, disguise: "bit" });
    E.push({ type: "crawler-01", x: 5800, y: G, minX: 5620, maxX: 5980, speed: 90 });
    E.push({ type: "hover-eye", x: 6800, y: 2080, ampY: 30, speed: 2.3, phase: 0 });
    E.push({ type: "kamikaze-circuit", x: 7900, y: G, minX: 7640, maxX: 8360 });
    E.push({ type: "glitch-mimic", x: 8200, y: G, disguise: "bit" });
    E.push({ type: "hover-eye", x: A + 600, y: 1900, ampY: 30, speed: 2.4, phase: 0 });
    E.push({ type: "prism-turret", x: A + 900, y: G - 95 * 9, mount: "floor", facing: -1, offset: 0.9 });
    E.push({ type: "hover-eye", x: A + 300, y: 1300, ampY: 30, speed: 2.2, phase: 2 });
    E.push({ type: "glitch-mimic", x: A + 500, y: G - 95 * 6, disguise: "bit" });
    E.push({ type: "hover-eye", x: A + 900, y: 900, ampY: 26, speed: 2.6, phase: 1 });

    return {
      id: 20,
      name: "Nivel 20: Núcleo de la Singularidad",
      shortName: "Núcleo de la Singularidad",
      mode: "composite",
      objective: "OBJETIVO FINAL: ATRAVIESA LAS TRES DIMENSIONES Y DERROTA AL OVERLORD Ω",
      musicMood: "mirror",
      lighting: "night",
      worldWidth: 9900,
      worldHeight: 2400,
      pitY: 2500,
      spawn: { x: 80, y: 2230 },
      beat: { bpm: 132 },
      acts: ["Tres dimensiones", "Ascenso y Overlord Ω"],
      checkpoints: [{ x: 8200, y: G, act: 2 }],
      composite: {
        zones: [
          { from: A, to: 1e9, maxY: 700, mode: "beat", bg: "tower", mood: "neotokyo", label: "ARENA DEL OVERLORD Ω", kana: "最終決戦!", hint: "El Overlord ha vuelto: cambia la dimensión en cada fase", color: "#FF2BD6" },
          { from: A, to: 1e9, mode: "beat", bg: "tower", mood: "neotokyo", label: "FUSTE DEL NÚCLEO", kana: "上昇!", hint: "Peldaños de ritmo y plataformas móviles: ¡arriba!", color: "#A78BFA" },
          { from: -1e9, to: 3000, mode: "mirror", bg: "sub", mood: "mirror" },
          { from: 3000, to: 5600, mode: "magnet", bg: "sub", mood: "magnet", label: "ZONA GRAVEDAD", kana: "重力!", hint: "E: invierte la gravedad · el techo es tu suelo", color: "#38BDF8" },
          { from: 5600, to: A, mode: "beat", bg: "sub", mood: "beat", label: "ZONA RITMO", kana: "リズム!", hint: "Pistones y plataformas al compás", color: "#FACC15" }
        ],
        boss: {
          title: "覇王 OVERLORD Ω",
          arena: { x: A, y: 80, w: 1400, h: 560 },
          seal: { x: A, y: 640, w: 200, h: 40 }
        }
      },
      pistons: [
        { x: 6700, w: 64, topY: 2000, bottomY: G },
        { x: 6880, w: 64, topY: 2000, bottomY: G }
      ],
      beatLasers: [
        { x: 7800, y: 2150, w: 14, h: 150 },
        { x: 8000, y: 2150, w: 14, h: 150 }
      ],
      magArcs: [
        { x: 3600, y: 1940, w: 36, h: 360, pol: "south" },
        { x: 4500, y: 1940, w: 36, h: 360, pol: "south" }
      ],
      magBlocks: [{ x: 5150, y: 2266, pol: "north" }],
      mirror: { pylons: [] },
      laserBarriers: [
        { x: 1400, y: 2150, w: 14, h: 150, cycle: 1.6, offset: 0 },
        { x: 2500, y: 2150, w: 14, h: 150, cycle: 1.4, offset: 0.6 }
      ],
      airStreams: [
        { x: A + 680, y: 1350, w: 90, h: 480, liftSpeed: 430 },
        { x: A + 20, y: 640, w: 160, h: 360, liftSpeed: 500 } // entrada a la arena
      ],
      theme: {
        style: "mirror-cartridge",
        skyTop: "#020014",
        skyBottom: "#3B0A45",
        circuitLine: "rgba(0, 240, 255, 0.3)",
        orbitalStructure: "rgba(30, 10, 60, 0.72)",
        orbitalAccent: "rgba(255, 43, 214, 0.55)",
        platformTop: "#F8FAFC",
        platformBody: "#1A0B33",
        platformTrim: "#00F0FF",
        platformBorder: "#C084FC"
      },
      platforms: P,
      hazards: [
        { type: "plasma-spikes", x: 3600, y: 2282, w: 200, h: 18 },
        { type: "plasma-spikes", x: 4450, y: 2282, w: 300, h: 18 },
        { type: "plasma-spikes", x: 4100, y: 1940, w: 160, h: 18 }
      ],
      enemies: E,
      hints: [
        { x: 260, y: 2130, title: "NÚCLEO DE LA SINGULARIDAD", text: "8-bits → gravedad → ritmo: cada zona cambia tu habilidad (E)" },
        { x: 3150, y: 2080, title: "ARCOS MAGNÉTICOS", text: "Te pegan al techo: cruza los fosos de pinchos por arriba" },
        { x: 5050, y: 2080, title: "PILÓN Y COMPUERTA", text: "Rayo magnético (F / toca el bloque) · lánzalo al Pilón" },
        { x: A + 200, y: 2120, title: "ASCENSO FINAL", text: "Sube por el fuste: la corriente de aire te ayuda" }
      ],
      hardware: [
        { type: "chip", x: 1870, y: 2080 },
        { type: "stick", x: 4300, y: 1950 },
        { type: "memory", x: A + 720, y: 1180 }
      ],
      goal: { x: A + 1240, y: 640, w: 54, h: 82 }
    };
  }

  LEVELS.push(buildOdaiba(), buildOrbitalS17(), buildKurogane(), buildMaglev(), buildSingularity());
})();

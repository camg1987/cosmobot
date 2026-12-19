"use strict";
/* Sectores 31-50: alas "Eclipse" (S31-S40) y "Génesis" (S41-S50) del Hub. El tramo final del
   Hyper Circuit: cada sector dura el TRIPLE que los anteriores (≈ 14.000-18.000 px de recorrido, o
   torres de ≈ 7.000 px de alto) y se divide en tres actos con dos Holo-Banderas.

   Física clásica (sin modo especial): el validador (js/core/level-validator.js) simula cada sector
   entero y comprueba que la meta, las dos Holo-Banderas y las 3 piezas de hardware se alcanzan.

   Los sectores se montan con un constructor de TRAMOS (como buildOrbitalSector): cada tramo es un
   trozo de recorrido con medidas probadas para la física base de CosmoBot (salto ≈ 110 px de alto y
   ≈ 210 px de largo; planeo ≈ 600 px más). Cada sector fija su semilla, su paleta, su mezcla de
   tramos, su enemigo o mecánica de presentación y sus actos, así que siempre se genera igual.

   Novedades:
   · Escarabajo Escudo ("shield-beetle", S31) y Orbe Nova ("nova-orb", S33): js/expansion/enemies-neo3.js
   · Trampolín de plasma (S32): plataforma con `bounce` + `spring` (dibujo en drawSpringPad, render.js)
   · Torres de tres actos: S34, S39, S44 y S48 (verticales, el triple de altas que S24/S29). */

(function () {
  const BOTTOM = 630;
  const S = (x, y, w, h) => ({ x, y, w, h: h != null ? h : BOTTOM - y, kind: "solid" });
  const F = (x, y, w) => ({ x, y, w, h: 22, kind: "floating" });
  const FR = (x, y, w) => ({ x, y, w, h: 22, kind: "fragile" });
  const MX = (x, y, w, range, speed, phase) => ({ x, y, w, h: 22, kind: "moving", moveAxis: "x", range, speed, phase: phase || 0 });
  const MY = (x, y, w, range, speed, phase) => ({ x, y, w, h: 22, kind: "moving", moveAxis: "y", range, speed, phase: phase || 0 });
  const SPRING = (x, y, w, h, bounce) => ({ x, y, w, h: h != null ? h : BOTTOM - y, kind: "solid", bounce: bounce || 900, spring: true, volColor: "#701A75" });
  const SPK = (x, y, w) => ({ type: "plasma-spikes", x, y: y - 18, w, h: 18 });   // y = suelo
  const LASER = (x, y, h, cycle, offset) => ({ x, y: y - h, w: 14, h, cycle, offset: offset || 0 }); // y = suelo
  const GOAL = (x, y) => ({ x, y, w: 54, h: 82 });
  // utils.js se carga después de los datos de nivel: utilidades propias
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Generador pseudoaleatorio con semilla (mulberry32): el mismo sector siempre sale igual */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const THEME = (style, skyTop, skyBottom, trim, border, body, top, line, struct) => ({
    style, skyTop, skyBottom,
    circuitLine: line, orbitalStructure: struct, orbitalAccent: line.replace(/0\.\d+\)$/, "0.55)"),
    platformTop: top, platformBody: body, platformTrim: trim, platformBorder: border
  });

  const THEMES = {
    reef: THEME("synthetic-gardens", "#021B2E", "#0E5E6F", "#22D3EE", "#67E8F9", "#0C4A6E", "#ECFEFF", "rgba(34, 211, 238, 0.3)", "rgba(8, 47, 73, 0.6)"),
    springForge: THEME("foundry", "#1A0B1F", "#5B1A3A", "#E879F9", "#F0ABFC", "#3B0A2A", "#FDF4FF", "rgba(232, 121, 249, 0.26)", "rgba(46, 16, 40, 0.8)"),
    nova: THEME("orbital", "#0B1026", "#3730A3", "#38BDF8", "#7DD3FC", "#1E1B4B", "#F0F9FF", "rgba(125, 211, 252, 0.35)", "rgba(165, 180, 252, 0.45)"),
    eclipseTower: THEME("tower", "#05030F", "#3F1D5C", "#A3E635", "#BEF264", "#1A1033", "#F7FEE7", "rgba(163, 230, 53, 0.26)", "rgba(46, 16, 101, 0.72)"),
    swamp: THEME("synthetic-gardens", "#020A06", "#14352A", "#4ADE80", "#86EFAC", "#052E16", "#F0FDF4", "rgba(74, 222, 128, 0.28)", "rgba(5, 46, 22, 0.6)"),
    penumbra: THEME("data-highway", "#050510", "#1E1B4B", "#F472B6", "#F9A8D4", "#2E1065", "#FDF2F8", "rgba(244, 114, 182, 0.26)", "rgba(30, 27, 75, 0.75)"),
    umbral: THEME("foundry", "#0A0A0A", "#3F2A0E", "#FB923C", "#FDBA74", "#27170A", "#FFF7ED", "rgba(251, 146, 60, 0.25)", "rgba(28, 25, 23, 0.82)"),
    antennas: THEME("synthetic-gardens", "#1A0626", "#6B2161", "#F9A8D4", "#FBCFE8", "#4A0D3F", "#FDF2F8", "rgba(249, 168, 212, 0.3)", "rgba(74, 13, 63, 0.55)"),
    abyss: THEME("tower", "#010409", "#0C2A43", "#22D3EE", "#67E8F9", "#082F49", "#ECFEFF", "rgba(34, 211, 238, 0.26)", "rgba(8, 47, 73, 0.75)"),
    corona: THEME("orbital", "#120A1E", "#7C2D12", "#FDE047", "#FEF08A", "#431407", "#FEFCE8", "rgba(253, 224, 71, 0.4)", "rgba(254, 215, 170, 0.45)"),
    delta: THEME("data-highway", "#021614", "#115E59", "#2DD4BF", "#5EEAD4", "#134E4A", "#F0FDFA", "rgba(45, 212, 191, 0.28)", "rgba(19, 78, 74, 0.72)"),
    crystal: THEME("synthetic-gardens", "#06122B", "#1D4ED8", "#C4B5FD", "#DDD6FE", "#1E3A8A", "#F5F3FF", "rgba(196, 181, 253, 0.3)", "rgba(30, 58, 138, 0.55)"),
    furnace: THEME("foundry", "#1F0505", "#7F1D1D", "#FDE047", "#FEF08A", "#450A0A", "#FEFCE8", "rgba(253, 224, 71, 0.26)", "rgba(69, 10, 10, 0.8)"),
    spiral: THEME("tower", "#0A0620", "#1E3A8A", "#38BDF8", "#7DD3FC", "#172554", "#F0F9FF", "rgba(56, 189, 248, 0.28)", "rgba(23, 37, 84, 0.72)"),
    aurora: THEME("orbital", "#052E2B", "#7E22CE", "#5EEAD4", "#99F6E4", "#134E4A", "#F0FDFA", "rgba(94, 234, 212, 0.4)", "rgba(216, 180, 254, 0.45)"),
    quantum: THEME("data-highway", "#0B0B0F", "#3B0764", "#A78BFA", "#C4B5FD", "#2E1065", "#F5F3FF", "rgba(167, 139, 250, 0.3)", "rgba(46, 16, 101, 0.72)"),
    stellarGreen: THEME("synthetic-gardens", "#030712", "#312E81", "#FACC15", "#FDE047", "#1E1B4B", "#FEFCE8", "rgba(250, 204, 21, 0.28)", "rgba(30, 27, 75, 0.6)"),
    chimney: THEME("tower", "#140303", "#7C2D12", "#FB7185", "#FDA4AF", "#4C0519", "#FFF1F2", "rgba(251, 113, 133, 0.28)", "rgba(76, 5, 25, 0.72)"),
    dawn: THEME("tower", "#1E0B2E", "#F59E0B", "#FFFFFF", "#FDE68A", "#7C2D12", "#FFFBEB", "rgba(255, 255, 255, 0.3)", "rgba(124, 45, 18, 0.6)"),
    genesis: THEME("orbital", "#020617", "#0EA5E9", "#F0ABFC", "#FBCFE8", "#1E1B4B", "#FFFFFF", "rgba(240, 171, 252, 0.4)", "rgba(255, 255, 255, 0.5)")
  };

  /* Añade una pista sin pisar a otra: si hay una a menos de 420 px (en x) y a la misma altura
     aproximada, la desplaza hacia delante */
  function addHint(list, h, vertical) {
    for (let k = 0; k < 6 && list.some((o) => Math.abs(o.x - h.x) < 420 && Math.abs(o.y - h.y) < 160); k++) {
      if (vertical) h.y -= 170; // torres: se aparta hacia arriba (no hay sitio a los lados)
      else h.x += 420;
    }
    list.push(h);
  }

  /* Textos de ayuda que aparecen la primera vez que sale cada tramo o enemigo en un sector */
  const TIPS = {
    spring: ["TRAMPOLÍN DE PLASMA", "Písalo y sal disparado · muévete en el aire para caer sobre el pilar"],
    springTower: ["TRAMPOLÍN DE PLASMA", "Súbete de un saltito y dirígete en el aire a la repisa de enfrente"],
    springGap: ["TRAMPOLÍN EN EL FOSO", "Déjate caer sobre el trampolín: te lanza al otro lado"],
    glide: ["GRAN SALTO", "Coge carrerilla y mantén salto para planear hasta el otro lado"],
    lift: ["ASCENSOR DE LUZ", "Súbete cuando baje · arriba hay una repisa"],
    stream: ["CORRIENTE", "Entra en la corriente sobre el foso y sal por arriba a la derecha"],
    fragile: ["PUENTE FRÁGIL", "Cada losa cae 1 s después de pisarla: no te pares"],
    laser: ["BARRERA LÁSER", "Espera a que se apague y cruza"],
    mover: ["PLATAFORMA MÓVIL", "Espera a que vuelva si la pierdes"],
    "shield-beetle": ["ESCARABAJO ESCUDO", "Su escudo desvía los disparos de frente: písalo o dispárale por la espalda"],
    "nova-orb": ["ORBE NOVA", "Se carga y dispara en estrella: aléjate o acércate entre ráfagas"]
  };

  /* ================================================================================
     CONSTRUCTOR DE SECTORES HORIZONTALES (tres actos)
     ================================================================================ */
  function buildRun(spec) {
    const r = rng(spec.id * 7919 + 101);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const d = spec.d;
    const b = { x: 560, G: 520, P: [S(0, 520, 560)], E: [], HZ: [], LB: [], AS: [], spots: [], cps: [], hints: [{ x: 200, y: 400, title: spec.title.toUpperCase(), text: spec.intro_text }], act: 1 };
    const seen = {};
    let introFoes = spec.introFoe ? 2 : 0;
    let introFlyers = spec.introFlyer ? 2 : 0;

    const setG = (y) => (b.G = clampN(y, 420, 540));
    const ground = (x, w, y) => b.P.push(S(x, y != null ? y : b.G, w));
    const gap = () => ri(110, 140 + Math.min(30, d * 2));
    const spot = (x, y) => b.spots.push({ x, y, act: b.act });
    const tip = (key, x, y) => {
      if (seen[key] || !TIPS[key] || b.hints.length >= 8) return;
      seen[key] = true;
      addHint(b.hints, { x, y, title: TIPS[key][0], text: TIPS[key][1] });
    };

    // Enemigo terrestre que patrulla la superficie [x0, x0 + w] de altura y
    function foe(x0, w, y) {
      if (w < 170) return;
      let t = pick(spec.ground);
      if (introFoes > 0) {
        t = spec.introFoe;
        if (introFoes === 2) tip(t, x0 + 20, y - 130);
        introFoes--;
      }
      const cx = x0 + w / 2;
      if (t === "prism-turret") b.E.push({ type: t, x: x0 + w - 70, y, mount: "floor", facing: -1, offset: r() });
      else if (t === "glitch-mimic") b.E.push({ type: t, x: cx, y, disguise: "bit" });
      else if (t === "crawler-01") b.E.push({ type: t, x: cx - 20, y, minX: x0 + 14, maxX: x0 + w - 14, speed: 72 + d * 2 });
      else if (t === "kamikaze-circuit") b.E.push({ type: t, x: cx - 20, y, minX: x0 + 14, maxX: x0 + w - 14 });
      else b.E.push({ type: t, x: cx - 20, y, minX: x0 + 14, maxX: x0 + w - 14 });
    }
    // Enemigo aéreo centrado en x (span = tramo que recorre la Cometa)
    function flyer(x, y, span) {
      let t = pick(spec.air);
      if (introFlyers > 0) {
        t = spec.introFlyer;
        if (introFlyers === 2) tip(t, x - 160, y + 60);
        introFlyers--;
      }
      if (t === "bomb-kite") b.E.push({ type: t, x, y: y - 40, minX: x - span / 2, maxX: x + span / 2, speed: 85 + d * 1.5 });
      else if (t === "nova-orb") b.E.push({ type: t, x, y });
      else b.E.push({ type: "hover-eye", x, y, ampY: 26, speed: 2.1 + d * 0.03, phase: r() * 6 });
    }
    const flyChance = 0.5 + d * 0.02;

    const CH = {
      flat() {
        const g = gap();
        setG(b.G + ri(-2, 2) * 25);
        const x0 = b.x + g;
        const w = ri(480, 680);
        ground(x0, w);
        // Rectas largas: uno o dos enemigos (el segundo, más probable en los sectores finales)
        if (w >= 560 && r() < 0.45 + d * 0.02) {
          foe(x0, w / 2 - 20, b.G);
          foe(x0 + w / 2 + 20, w / 2 - 20, b.G);
        } else if (r() < 0.9) foe(x0, w, b.G);
        if (r() < flyChance) flyer(x0 + w / 2, b.G - 200, w);
        b.x = x0 + w;
      },
      arena() {
        const g = gap();
        const x0 = b.x + g;
        const w = 960;
        ground(x0, w);
        foe(x0, 440, b.G);
        foe(x0 + 480, 480, b.G);
        flyer(x0 + w / 2, b.G - 210, 820);
        b.x = x0 + w;
      },
      spikes() {
        const g = gap();
        const x0 = b.x + g;
        const w = 760;
        ground(x0, w);
        const sw = ri(80, 110);
        b.HZ.push(SPK(x0 + 340, b.G, sw));
        foe(x0, 320, b.G);
        if (r() < 0.5) foe(x0 + 360 + sw, w - 360 - sw, b.G);
        b.x = x0 + w;
      },
      laser() {
        tip("laser", b.x + 140, b.G - 130);
        const g = gap();
        const x0 = b.x + g;
        const w = 780;
        ground(x0, w);
        b.LB.push(LASER(x0 + 390, b.G, 140, 1.5 + r() * 0.4, r() * 1.5));
        foe(x0, 360, b.G);
        if (r() < 0.5) foe(x0 + 420, 360, b.G);
        b.x = x0 + w;
      },
      steps() {
        const x0 = b.x;
        const G = b.G;
        b.P.push(F(x0 + 140, G - 60, 130), F(x0 + 400, G - 125, 130), F(x0 + 660, G - 60, 130));
        spot(x0 + 465, G - 175);
        if (r() < flyChance) flyer(x0 + 465, G - 300, 640);
        ground(x0 + 920, 400);
        foe(x0 + 920, 400, G);
        b.x = x0 + 1320;
      },
      fragile() {
        tip("fragile", b.x - 60, b.G - 130);
        const x0 = b.x;
        const G = b.G;
        b.P.push(FR(x0 + 120, G - 20, 110), FR(x0 + 320, G - 40, 110), FR(x0 + 520, G - 20, 110));
        if (r() < 0.6) flyer(x0 + 380, G - 240, 540);
        ground(x0 + 740, 440);
        foe(x0 + 740, 440, G);
        b.x = x0 + 1180;
      },
      mover() {
        tip("mover", b.x - 60, b.G - 130);
        const x0 = b.x;
        const G = b.G;
        b.P.push(MX(x0 + 140, G - 30, 140, 260, 80 + d * 1.5, r() * 3));
        if (r() < flyChance) flyer(x0 + 400, G - 230, 500);
        ground(x0 + 670, 480);
        foe(x0 + 670, 480, G);
        b.x = x0 + 1150;
      },
      lift() {
        tip("lift", b.x - 60, b.G - 130);
        const x0 = b.x;
        const G = b.G;
        b.P.push(MY(x0 + 60, G - 240, 140, 220, 70 + d, r() * 3));
        b.P.push(S(x0 + 360, G - 250, 240, 24));
        spot(x0 + 480, G - 300);
        ground(x0 + 320, 540);
        foe(x0 + 600, 260, G);
        b.x = x0 + 860;
      },
      stream() {
        tip("stream", b.x - 80, b.G - 130);
        const x0 = b.x;
        const G = b.G;
        b.AS.push({ x: x0 + 60, y: G - 390, w: 110, h: 390, liftSpeed: 440 });
        b.P.push(S(x0 + 220, G - 310, 280, 24), F(x0 + 600, G - 250, 150), S(x0 + 850, G - 170, 240, 24));
        spot(x0 + 675, G - 300);
        if (r() < 0.6) flyer(x0 + 760, G - 380, 520);
        ground(x0 + 1190, 520);
        foe(x0 + 1190, 520, G);
        b.x = x0 + 1710;
      },
      spring() {
        const g = gap();
        const x0 = b.x + g;
        const G = b.G;
        tip("spring", x0 + 40, G - 130);
        ground(x0, 320);
        b.P.push(SPRING(x0 + 320, G, 140, null, 900));
        b.P.push(S(x0 + 460, G - 230, 220));
        spot(x0 + 570, G - 285);
        ground(x0 + 680, 440);
        foe(x0 + 680, 440, G);
        b.x = x0 + 1120;
      },
      springGap() {
        const x0 = b.x;
        const G = b.G;
        tip("springGap", x0 - 80, G - 130);
        b.P.push(SPRING(x0 + 200, G + 40, 120, null, 900));
        spot(x0 + 260, G - 190);
        setG(G - 80);
        ground(x0 + 520, 520);
        foe(x0 + 520, 520, b.G);
        b.x = x0 + 1040;
      },
      glide() {
        const g = ri(280, 310 + Math.min(30, d * 2));
        tip("glide", b.x - 120, b.G - 130);
        setG(b.G + 30);
        const x0 = b.x + g;
        ground(x0, 520);
        foe(x0 + 40, 480, b.G);
        b.x = x0 + 520;
      },
      pillars() {
        const x0 = b.x;
        const G = b.G;
        b.P.push(S(x0 + 120, G - 70, 130), S(x0 + 330, G - 140, 130), S(x0 + 540, G - 70, 130));
        if (r() < flyChance) flyer(x0 + 395, G - 320, 520);
        ground(x0 + 760, 440);
        foe(x0 + 760, 440, G);
        b.x = x0 + 1200;
      }
    };

    // Rellano con la Holo-Bandera que abre cada acto
    function rest(act) {
      const g = ri(110, 140);
      const x0 = b.x + g;
      ground(x0, 600);
      b.cps.push({ x: x0 + 200, y: b.G, act });
      addHint(b.hints, { x: x0 + 140, y: b.G - 130, title: `HOLO-BANDERA · ACTO ${act}`, text: spec.acts[act - 1] });
      b.x = x0 + 600;
    }

    const target = spec.length / 3;
    let last = "";
    for (let act = 1; act <= 3; act++) {
      b.act = act;
      if (act > 1) rest(act);
      const queue = act === 1 && spec.intro ? spec.intro.slice() : [];
      while (b.x < target * act - 700) {
        let name = queue.length ? queue.shift() : null;
        if (!name) {
          // Sorteo ponderado sin repetir el tramo anterior
          const total = Object.values(spec.mix).reduce((n, v) => n + v, 0);
          for (let k = 0; k < 6; k++) {
            let roll = r() * total;
            for (const [key, wgt] of Object.entries(spec.mix)) {
              roll -= wgt;
              if (roll <= 0) { name = key; break; }
            }
            if (name !== last) break;
          }
        }
        CH[name]();
        last = name;
        // Patrulla aérea extra sobre el final del tramo (más frecuente en los últimos sectores)
        if (r() < 0.3 + d * 0.015) flyer(b.x - 240, b.G - 210, 460);
      }
      if (!b.spots.some((s) => s.act === act)) { CH.steps(); last = "steps"; }
    }

    // Recta final con el portal de salida
    const g = gap();
    const x0 = b.x + g;
    ground(x0, 680);
    foe(x0, 360, b.G);
    const goal = GOAL(x0 + 680 - 170, b.G);
    const worldWidth = x0 + 680 + 40;

    // Una pieza de hardware por acto: la más cercana al centro de su acto
    const hardware = [];
    ["chip", "stick", "memory"].forEach((type, i) => {
      const act = i + 1;
      const list = b.spots.filter((s) => s.act === act);
      const mid = target * (act - 0.5);
      list.sort((p, q) => Math.abs(p.x - mid) - Math.abs(q.x - mid));
      if (list[0]) hardware.push({ type, x: list[0].x, y: list[0].y });
    });

    return {
      id: spec.id,
      name: `Nivel ${spec.id}: ${spec.title}`,
      shortName: spec.title,
      objective: spec.objective,
      musicMood: spec.mood,
      lighting: spec.night ? "night" : undefined,
      worldWidth,
      pitY: 655,
      parTime: Math.round(worldWidth / 56 / 5) * 5,
      spawn: { x: 80, y: 440 },
      theme: spec.theme,
      platforms: b.P,
      airStreams: b.AS,
      laserBarriers: b.LB,
      hazards: b.HZ,
      enemies: b.E,
      hints: b.hints,
      hardware,
      checkpoints: b.cps,
      acts: spec.acts,
      goal
    };
  }

  /* ================================================================================
     CONSTRUCTOR DE TORRES (verticales, tres actos)
     Repisas laterales: L = x 120-420 · centro C = x 520-700 · R = x 780-1080.
     ================================================================================ */
  function buildTower(spec) {
    const r = rng(spec.id * 4111 + 7);
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const d = spec.d;
    const RISE = { zig: 180, stream: 410, mover: 160, fragile: 180, spring: 300 };

    // 1) Plan de patrones (se sabe la altura total antes de colocar nada)
    const plan = [];
    let rise = 0;
    let last = "";
    let lastStreamSide = null;
    let side = "L";
    const queue = spec.intro ? spec.intro.slice() : [];
    while (rise < spec.rise) {
      let name = queue.length ? queue.shift() : null;
      if (!name) {
        const total = Object.values(spec.mix).reduce((n, v) => n + v, 0);
        for (let k = 0; k < 8; k++) {
          let roll = r() * total;
          for (const [key, wgt] of Object.entries(spec.mix)) {
            roll -= wgt;
            if (roll <= 0) { name = key; break; }
          }
          // Dos corrientes seguidas en el mismo muro no encajan (la repisa de llegada no toca la corriente)
          if (name === "stream" && (last === "stream" || lastStreamSide === side)) continue;
          if (name !== last) break;
        }
        if (name === "stream" && (last === "stream" || lastStreamSide === side)) name = "zig";
      }
      plan.push({ name, side });
      rise += RISE[name];
      if (name === "stream") lastStreamSide = side;
      else lastStreamSide = null;
      if (name !== "stream") side = side === "L" ? "R" : "L";
      last = name;
    }
    plan.push({ name: "zig", side }); // remate hasta la repisa de la meta
    rise += RISE.zig;

    const H = rise + 440;
    const floorY = H - 140;
    const P = [S(0, 80, 36, H - 80), S(1164, 80, 36, H - 80), S(36, floorY, 1128, 140)];
    const E = [];
    const AS = [];
    const HZ = [];
    const cps = [];
    const hints = [{ x: 260, y: floorY - 120, title: spec.title.toUpperCase(), text: spec.intro_text }];
    const ledges = [];
    const seen = {};
    const tip = (key, x, y) => {
      if (seen[key] || !TIPS[key]) return;
      seen[key] = true;
      addHint(hints, { x, y, title: TIPS[key][0], text: TIPS[key][1] }, true);
    };
    const sideLedge = (s, y, wide) => {
      const pl = s === "L" ? S(120, y, wide ? 340 : 300, 24) : S(wide ? 740 : 780, y, wide ? 340 : 300, 24);
      P.push(pl);
      ledges.push({ pl, side: s });
      return pl;
    };
    const foeOn = (pl) => {
      const t = pick(spec.ground);
      E.push({ type: t, x: pl.x + pl.w / 2 - 20, y: pl.y, minX: pl.x + 12, maxX: pl.x + pl.w - 12, speed: t === "crawler-01" ? 70 + d * 2 : undefined });
    };
    // Enemigo aéreo en el hueco libre del lado contrario a la repisa recién colocada
    const flyAt = (x, y) => {
      const t = pick(spec.air);
      if (t === "bomb-kite") E.push({ type: t, x: 600, y: y - 60, minX: 160, maxX: 1040, speed: 75 + d * 1.5 });
      else if (t === "nova-orb") E.push({ type: t, x, y });
      else E.push({ type: "hover-eye", x, y, ampY: 24, speed: 2.2 + d * 0.03, phase: r() * 6 });
    };

    // 2) Colocación de abajo arriba
    let y = floorY;
    let riseDone = 0;
    let act = 1;
    let lastPl = null;
    plan.forEach((st, i) => {
      const s = st.side;
      const startY = y;
      if (st.name === "zig") {
        P.push(S(520, y - 90, 180, 24));
        lastPl = sideLedge(s === "L" ? "R" : "L", y - 180);
        y -= 180;
      } else if (st.name === "stream") {
        tip("stream", s === "L" ? 220 : 760, y - 120);
        AS.push({ x: s === "L" ? 60 : 1030, y: y - 450, w: 110, h: 450, liftSpeed: 450 });
        lastPl = s === "L" ? S(190, y - 410, 230, 24) : S(780, y - 410, 230, 24);
        P.push(lastPl);
        ledges.push({ pl: lastPl, side: s });
        y -= 410;
      } else if (st.name === "mover") {
        tip("mover", s === "L" ? 260 : 820, y - 120);
        P.push(MX(470, y - 80, 140, 150, 60 + d, r() * 3));
        lastPl = sideLedge(s === "L" ? "R" : "L", y - 160);
        y -= 160;
      } else if (st.name === "fragile") {
        tip("fragile", s === "L" ? 260 : 820, y - 120);
        P.push(FR(s === "L" ? 530 : 520, y - 90, 150));
        lastPl = sideLedge(s === "L" ? "R" : "L", y - 180);
        y -= 180;
      } else if (st.name === "spring") {
        tip("springTower", s === "L" ? 220 : 800, y - 120);
        // Plataforma elástica a 22 px sobre la repisa (o el suelo): se sube de un saltito y rebota
        P.push(s === "L" ? SPRING(430, y - 22, 90, 22, 1050) : SPRING(690, y - 22, 90, 22, 1050));
        lastPl = sideLedge(s === "L" ? "R" : "L", y - 300, true);
        y -= 300;
      }
      riseDone += startY - y;
      // Enemigos: repisas laterales y aire del centro
      if (i > 1 && i < plan.length - 1) {
        if (r() < 0.45 && lastPl.w >= 230) foeOn(lastPl);
        if (r() < 0.35 + d * 0.015) flyAt(lastPl.x < 600 ? 900 : 300, y + 40);
      }
      // Holo-Banderas al pasar 1/3 y 2/3 de la altura
      if (act < 3 && riseDone >= (rise * act) / 3 && i < plan.length - 2) {
        act++;
        cps.push({ x: lastPl.x + Math.min(120, lastPl.w / 2), y: lastPl.y, act });
        hints.push({ x: lastPl.x + 40, y: lastPl.y - 120, title: `HOLO-BANDERA · ACTO ${act}`, text: spec.acts[act - 1] });
      }
    });

    // Repisa final de la meta (la última repisa lateral, ensanchada)
    const top = lastPl;
    if (top.x < 600) top.w = 380;
    else { top.x = 700; top.w = 380; }
    const goal = GOAL(top.x < 600 ? top.x + 40 : top.x + top.w - 110, top.y);

    // Hardware: extremo exterior de tres repisas repartidas por los tres actos
    const hardware = [];
    const sideOnly = ledges.filter((l) => l.pl !== top && l.pl.y < floorY - 200);
    ["chip", "stick", "memory"].forEach((type, k) => {
      const l = sideOnly[Math.floor((sideOnly.length * (k * 2 + 1)) / 6)];
      if (!l) return;
      hardware.push({ type, x: l.side === "L" ? l.pl.x + 40 : l.pl.x + l.pl.w - 40, y: l.pl.y - 50 });
    });

    return {
      id: spec.id,
      name: `Nivel ${spec.id}: ${spec.title}`,
      shortName: spec.title,
      objective: spec.objective,
      musicMood: "tower",
      lighting: spec.night ? "night" : undefined,
      worldWidth: 1200,
      worldHeight: H,
      pitY: H + 40,
      parTime: Math.round(rise / 30 / 5) * 5,
      spawn: { x: 110, y: floorY - 90 },
      theme: spec.theme,
      platforms: P,
      airStreams: AS,
      hazards: HZ,
      enemies: E,
      hints,
      hardware,
      checkpoints: cps,
      acts: spec.acts,
      goal
    };
  }

  /* ================================================================================
     LOS 20 SECTORES
     ================================================================================ */
  const BASIC_AIR = ["hover-eye", "bomb-kite"];
  const NOVA_AIR = ["hover-eye", "bomb-kite", "nova-orb"];
  const G1 = ["crawler-01", "spark-hopper", "shield-beetle"];
  const G2 = ["crawler-01", "spark-hopper", "shield-beetle", "kamikaze-circuit", "prism-turret"];
  const G3 = ["spark-hopper", "shield-beetle", "kamikaze-circuit", "prism-turret", "glitch-mimic", "shield-beetle"];

  const SPECS = [
    // ---------------- ALA ECLIPSE (S31-S40) ----------------
    {
      id: 31, kind: "run", title: "Arrecife de Fibra", theme: THEMES.reef, mood: "gardens", length: 14000,
      objective: "OBJETIVO: BUCEA ENTRE LOS CORALES DE FIBRA ÓPTICA Y SUPERA A LOS ESCARABAJOS",
      intro_text: "Ala Eclipse: sectores el triple de largos, en tres actos con dos Holo-Banderas",
      acts: ["Bajíos de luz", "Jardín de coral", "Fosa de fibra"],
      introFoe: "shield-beetle", intro: ["flat", "flat", "steps"],
      ground: G1, air: BASIC_AIR,
      mix: { flat: 3, steps: 2, mover: 2, fragile: 1, spikes: 2, arena: 1, stream: 1, pillars: 1 }
    },
    {
      id: 32, kind: "run", title: "Forja de Resortes", theme: THEMES.springForge, mood: "foundry", length: 14200,
      objective: "OBJETIVO: SALTA DE TRAMPOLÍN EN TRAMPOLÍN POR LA FORJA",
      intro_text: "Aquí se fabrican los trampolines de plasma de la estación",
      acts: ["Taller de muelles", "Prensa de plasma", "Horno de resortes"],
      intro: ["spring", "flat", "springGap"],
      ground: G1, air: BASIC_AIR,
      mix: { spring: 3, springGap: 2, laser: 2, flat: 2, fragile: 1, pillars: 1, arena: 1, steps: 1 }
    },
    {
      id: 33, kind: "run", title: "Constelación Nova", theme: THEMES.nova, mood: "orbital", length: 14400,
      objective: "OBJETIVO: PLANEA ENTRE LAS ESTRELLAS SIN CRUZARTE CON LOS ORBES NOVA",
      intro_text: "Muelles flotantes bajo una lluvia de estrellas",
      acts: ["Cinturón de muelles", "Nebulosa", "Supernova"],
      introFlyer: "nova-orb", intro: ["flat", "steps", "glide"],
      ground: G1, air: NOVA_AIR,
      mix: { glide: 2, steps: 2, mover: 2, flat: 2, springGap: 1, arena: 1, lift: 1, stream: 1 }
    },
    {
      id: 34, kind: "tower", title: "Torre del Eclipse", theme: THEMES.eclipseTower, rise: 6600, night: true,
      objective: "OBJETIVO: SUBE A LA CIMA DE LA TORRE ANTES DEL ECLIPSE TOTAL",
      intro_text: "La torre más alta de la estación: tres actos hacia la oscuridad",
      acts: ["Base de la torre", "Penumbra", "Eclipse total"],
      intro: ["zig", "stream", "zig", "spring"],
      ground: ["spark-hopper", "shield-beetle", "crawler-01"], air: NOVA_AIR,
      mix: { zig: 4, stream: 2, mover: 2, fragile: 2, spring: 2 }
    },
    {
      id: 35, kind: "run", title: "Pantano de Neón", theme: THEMES.swamp, mood: "gardens", length: 14600, night: true,
      objective: "OBJETIVO: CRUZA EL PANTANO SOBRE LOSAS QUE SE HUNDEN",
      intro_text: "Losas frágiles y ascensores entre la niebla de neón",
      acts: ["Orilla", "Ciénaga", "Corazón del pantano"],
      ground: G2, air: NOVA_AIR,
      mix: { fragile: 3, lift: 2, stream: 1, spikes: 2, flat: 2, springGap: 1, mover: 1, arena: 1 }
    },
    {
      id: 36, kind: "run", title: "Autovía Penumbra", theme: THEMES.penumbra, mood: "cyber", length: 14800,
      objective: "OBJETIVO: RECORRE LA AUTOVÍA EN SOMBRAS DE CARRIL EN CARRIL",
      intro_text: "Carriles móviles sobre el vacío, sin farolas",
      acts: ["Peaje", "Viaducto", "Salida de emergencia"],
      ground: G2, air: NOVA_AIR, night: true,
      mix: { mover: 3, lift: 2, laser: 2, flat: 2, glide: 1, arena: 1, steps: 1, pillars: 1 }
    },
    {
      id: 37, kind: "run", title: "Fundición Umbría", theme: THEMES.umbral, mood: "foundry", length: 15000,
      objective: "OBJETIVO: ATRAVIESA LA FUNDICIÓN ENTRE LÁSERES Y TRAMPOLINES",
      intro_text: "Hornos apagados... casi todos",
      acts: ["Coladas frías", "Sala de moldes", "Crisol umbrío"],
      ground: G2, air: NOVA_AIR,
      mix: { laser: 3, fragile: 2, spring: 2, spikes: 2, pillars: 1, flat: 2, arena: 1, springGap: 1 }
    },
    {
      id: 38, kind: "run", title: "Jardín de Antenas", theme: THEMES.antennas, mood: "gardens", length: 15000,
      objective: "OBJETIVO: SUBE CON LAS CORRIENTES ENTRE LAS ANTENAS FLORECIDAS",
      intro_text: "Las antenas soplan corrientes de aire hacia el cielo",
      acts: ["Semillero", "Bosque de antenas", "Copa de la señal"],
      ground: G2, air: NOVA_AIR,
      mix: { stream: 3, springGap: 2, glide: 1, steps: 2, flat: 2, mover: 1, arena: 1, lift: 1 }
    },
    {
      id: 39, kind: "tower", title: "Faro Abismal", theme: THEMES.abyss, rise: 6800, night: true,
      objective: "OBJETIVO: ENCIENDE LA LINTERNA DEL FARO MÁS PROFUNDO",
      intro_text: "Un faro hundido en el abismo de datos: sube sin mirar abajo",
      acts: ["Cimientos", "Fuste abismal", "Linterna"],
      ground: ["spark-hopper", "shield-beetle", "crawler-01"], air: NOVA_AIR,
      mix: { zig: 3, stream: 2, mover: 2, fragile: 3, spring: 2 }
    },
    {
      id: 40, kind: "run", title: "Corona del Eclipse", theme: THEMES.corona, mood: "orbital", length: 16000,
      objective: "OBJETIVO: CRUZA LA CORONA SOLAR Y CIERRA EL ALA ECLIPSE",
      intro_text: "El final del ala Eclipse: todo lo aprendido, bajo la corona del sol",
      acts: ["Fotosfera", "Cromosfera", "Corona"],
      ground: G3, air: NOVA_AIR,
      mix: { flat: 1, arena: 2, spring: 1, springGap: 1, glide: 1, laser: 1, fragile: 1, mover: 1, lift: 1, stream: 1, steps: 1, pillars: 1, spikes: 1 }
    },
    // ---------------- ALA GÉNESIS (S41-S50) ----------------
    {
      id: 41, kind: "run", title: "Delta de Datos", theme: THEMES.delta, mood: "cyber", length: 15200,
      objective: "OBJETIVO: NAVEGA POR EL DELTA DONDE NACEN LOS DATOS",
      intro_text: "Ala Génesis: aquí empezó el Hyper Circuit",
      acts: ["Desembocadura", "Brazos del delta", "Manantial"],
      ground: G3, air: NOVA_AIR,
      mix: { mover: 2, lift: 2, laser: 2, flat: 2, steps: 1, arena: 1, glide: 1, stream: 1 }
    },
    {
      id: 42, kind: "run", title: "Bosque de Cristal Líquido", theme: THEMES.crystal, mood: "gardens", length: 15400,
      objective: "OBJETIVO: CRUZA EL BOSQUE DE PANTALLAS SIN QUE SE QUIEBRE EL CRISTAL",
      intro_text: "Árboles de cristal líquido que se rompen al pisarlos",
      acts: ["Linde", "Espesura", "Claro de píxeles"],
      ground: G3, air: NOVA_AIR,
      mix: { fragile: 3, springGap: 2, stream: 2, flat: 2, spikes: 1, arena: 1, steps: 1 }
    },
    {
      id: 43, kind: "run", title: "Altos Hornos Génesis", theme: THEMES.furnace, mood: "foundry", length: 15600,
      objective: "OBJETIVO: SOBREVIVE A LOS ALTOS HORNOS DONDE SE FORJÓ COSMOBOT",
      intro_text: "Aquí se fundió tu primer chasis",
      acts: ["Tolvas", "Altos hornos", "Colada final"],
      ground: G3, air: NOVA_AIR,
      mix: { laser: 3, spring: 2, pillars: 2, spikes: 2, fragile: 1, arena: 1, flat: 1, springGap: 1 }
    },
    {
      id: 44, kind: "tower", title: "Espiral Génesis", theme: THEMES.spiral, rise: 7000,
      objective: "OBJETIVO: ASCIENDE POR LA ESPIRAL DE CÓDIGO ORIGINAL",
      intro_text: "La espiral donde se escribió la primera línea del circuito",
      acts: ["Bucle inicial", "Recursión", "Retorno"],
      ground: ["spark-hopper", "shield-beetle", "crawler-01", "kamikaze-circuit"], air: NOVA_AIR,
      mix: { zig: 3, stream: 2, mover: 3, fragile: 2, spring: 2 }
    },
    {
      id: 45, kind: "run", title: "Muelle de Auroras", theme: THEMES.aurora, mood: "orbital", length: 15800,
      objective: "OBJETIVO: PLANEA BAJO LAS AURORAS HASTA EL ÚLTIMO MUELLE",
      intro_text: "Las auroras iluminan los muelles más lejanos de la estación",
      acts: ["Amarras", "Cortina de luz", "Polo magnético"],
      ground: G3, air: NOVA_AIR,
      mix: { glide: 2, steps: 2, mover: 2, springGap: 1, lift: 1, flat: 2, arena: 1, stream: 1 }
    },
    {
      id: 46, kind: "run", title: "Metro Cuántico", theme: THEMES.quantum, mood: "cyber", length: 16000, night: true,
      objective: "OBJETIVO: CRUZA LA RED DE METRO QUE ESTÁ EN TODAS PARTES A LA VEZ",
      intro_text: "Andenes que aparecen y desaparecen: no pierdas el tren",
      acts: ["Andén cero", "Túnel superpuesto", "Estación terminal"],
      ground: G3, air: NOVA_AIR,
      mix: { mover: 3, lift: 2, arena: 2, laser: 2, fragile: 1, flat: 1, spring: 1 }
    },
    {
      id: 47, kind: "run", title: "Invernadero Estelar", theme: THEMES.stellarGreen, mood: "gardens", length: 16200, night: true,
      objective: "OBJETIVO: SUBE POR EL INVERNADERO DONDE CRECEN LAS ESTRELLAS",
      intro_text: "Semillas de estrella bajo una cúpula de cristal",
      acts: ["Semilleros", "Cúpula", "Floración"],
      ground: G3, air: NOVA_AIR,
      mix: { stream: 2, fragile: 2, springGap: 2, flat: 2, steps: 1, glide: 1, arena: 1, lift: 1 }
    },
    {
      id: 48, kind: "tower", title: "Chimenea Estelar", theme: THEMES.chimney, rise: 7200,
      objective: "OBJETIVO: ESCALA LA CHIMENEA DE LA FORJA ESTELAR",
      intro_text: "La chimenea por la que escapa el calor de las estrellas",
      acts: ["Hogar", "Tiro", "Boca de la chimenea"],
      ground: ["spark-hopper", "shield-beetle", "kamikaze-circuit"], air: NOVA_AIR,
      mix: { zig: 3, stream: 2, mover: 2, fragile: 3, spring: 3 }
    },
    {
      id: 49, kind: "run", title: "Ciudadela del Alba", theme: THEMES.dawn, mood: "tower", length: 16600,
      objective: "OBJETIVO: TOMA LA CIUDADELA ANTES DE QUE SALGA EL SOL",
      intro_text: "La última defensa antes del Génesis",
      acts: ["Murallas", "Patio de armas", "Torre del homenaje"],
      ground: G3, air: NOVA_AIR,
      mix: { pillars: 2, spring: 2, laser: 2, arena: 2, spikes: 1, fragile: 1, mover: 1, springGap: 1 }
    },
    {
      id: 50, kind: "run", title: "Génesis: El Último Circuito", theme: THEMES.genesis, mood: "orbital", length: 18000,
      objective: "OBJETIVO FINAL: RECORRE EL ÚLTIMO CIRCUITO Y CIERRA EL HYPER CIRCUIT",
      intro_text: "El final del viaje: cada mecánica, cada enemigo, un último circuito",
      acts: ["Memoria", "Todo a la vez", "Génesis"],
      intro: ["flat", "spring", "glide"],
      ground: G3, air: NOVA_AIR,
      mix: { arena: 2, spring: 1, springGap: 1, glide: 1, laser: 1, fragile: 1, mover: 1, lift: 1, stream: 1, steps: 1, pillars: 1, spikes: 1, flat: 1 }
    }
  ];

  const block = SPECS.map((spec, i) => {
    spec.d = i + 1;
    return spec.kind === "tower" ? buildTower(spec) : buildRun(spec);
  });

  // Se insertan ANTES del sector secreto (que debe ir siempre al final de LEVELS)
  const secretAt = LEVELS.findIndex((lv) => lv.secret);
  if (secretAt >= 0) LEVELS.splice(secretAt, 0, ...block);
  else LEVELS.push(...block);
})();

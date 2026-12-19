"use strict";
/* Holo-Puzles: las piezas de hardware de los sectores S06-S50 (chip, stick y memoria) son piezas de
   15 puzles de 3×3. Cada sector rellena una fila de su puzle (columna = tipo de pieza).
   Completar los 15 cobra además el Gran Mural (PUZZLE_MURAL_REWARD).

   · Sin estado propio: el progreso se deduce de saveData.hardware. Sólo se guarda qué
     recompensas se han cobrado (saveData.puzzleRewards = [ids]).
   · Ilustraciones procedurales (lienzo fuera de pantalla, se generan una vez y se cachean) con
     los personajes del propio juego. Las piezas se recortan con forma de pieza de puzle.
   · Galería: pestaña «🧩 Puzles» del panel de Extras (js/ui/extras-overlay.js).
   · Aviso al recoger una pieza y recompensa al completar un puzle: GameEngine.collectHardware. */

const PUZZLES = [
  {
    id: "launch",
    name: "Despegue de la CosmoPad",
    kana: "発進",
    sectors: [6, 7, 8],
    reward: 250,
    color: "#38BDF8"
  },
  {
    id: "neon",
    name: "Neo-Tokio bajo la lluvia",
    kana: "ネオン",
    sectors: [9, 10, 11],
    reward: 250,
    color: "#FF2BD6"
  },
  {
    id: "fuji",
    name: "Monte Fuji Digital",
    kana: "富士",
    sectors: [12, 13, 14],
    reward: 300,
    color: "#FB923C"
  },
  {
    id: "saturn",
    name: "Anillos de Saturno-Net",
    kana: "土星",
    sectors: [15, 16, 17],
    reward: 300,
    color: "#FBBF24"
  },
  {
    id: "duel",
    name: "Duelo contra el Overlord",
    kana: "決戦",
    sectors: [18, 19, 20],
    reward: 500,
    color: "#A78BFA"
  },
  // Ala Horizonte (S21-S29)
  { id: "highway", name: "Autopista hacia el Horizonte", kana: "地平線", sectors: [21, 22, 23], reward: 350, color: "#FACC15" },
  { id: "beacon", name: "Faro de los Muelles Orbitales", kana: "灯台", sectors: [24, 25, 26], reward: 350, color: "#22D3EE" },
  { id: "spire", name: "Crisol bajo la Aguja", kana: "尖塔", sectors: [27, 28, 29], reward: 400, color: "#F97316" },
  // Ala Eclipse (S30-S41)
  { id: "reef", name: "Arrecife de Fibra Óptica", kana: "珊瑚", sectors: [30, 31, 32], reward: 400, color: "#2DD4BF" },
  { id: "eclipse", name: "El Gran Eclipse", kana: "日食", sectors: [33, 34, 35], reward: 450, color: "#A3E635" },
  { id: "antennas", name: "Sinfonía de Antenas", kana: "電波", sectors: [36, 37, 38], reward: 450, color: "#C084FC" },
  { id: "abyss", name: "Descenso al Faro Abismal", kana: "深淵", sectors: [39, 40, 41], reward: 500, color: "#0EA5E9" },
  // Ala Génesis (S42-S50)
  { id: "crystal", name: "Bosque de Cristal Líquido", kana: "水晶", sectors: [42, 43, 44], reward: 500, color: "#F472B6" },
  { id: "aurora", name: "Auroras sobre el Metro", kana: "極光", sectors: [45, 46, 47], reward: 600, color: "#4ADE80" },
  { id: "genesis", name: "Amanecer de Génesis", kana: "創世", sectors: [48, 49, 50], reward: 1000, color: "#FDE047" }
];

/* Gran Mural: recompensa extra al completar todos los Holo-Puzles (se guarda en puzzleRewards) */
const PUZZLE_MURAL_ID = "mural";
const PUZZLE_MURAL_REWARD = 3000;

const PUZZLE_GRID = 3;
const PUZZLE_ART_SIZE = 360;

const Puzzles = (() => {
  const artCache = {};

  /* ---------- Datos y progreso ---------- */
  function forLevel(levelId) {
    return PUZZLES.find((p) => p.sectors.includes(Number(levelId))) || null;
  }

  function slotOf(puzzle, levelId, type) {
    const row = puzzle.sectors.indexOf(Number(levelId));
    const col = HARDWARE_ORDER.indexOf(type);
    return row < 0 || col < 0 ? -1 : row * PUZZLE_GRID + col;
  }

  /* 9 booleanos: qué piezas del puzle están conseguidas */
  function ownedMask(save, puzzle) {
    const hw = (save && save.hardware) || {};
    const mask = [];
    for (const id of puzzle.sectors) {
      const list = hw[String(id)] || [];
      for (const t of HARDWARE_ORDER) mask.push(list.includes(t));
    }
    return mask;
  }

  function count(save, puzzle) {
    return ownedMask(save, puzzle).filter(Boolean).length;
  }

  function total() {
    return PUZZLE_GRID * PUZZLE_GRID;
  }

  function isComplete(save, puzzle) {
    return count(save, puzzle) >= total();
  }

  function completedCount(save) {
    return PUZZLES.filter((p) => isComplete(save, p)).length;
  }

  /* Cobra las recompensas de los puzles completos aún no cobrados (también los de guardados antiguos) */
  function claimRewards(engine) {
    const save = engine.saveData;
    if (!Array.isArray(save.puzzleRewards)) save.puzzleRewards = [];
    const fresh = [];
    for (const p of PUZZLES) {
      if (!isComplete(save, p) || save.puzzleRewards.includes(p.id)) continue;
      save.puzzleRewards.push(p.id);
      save.dataBits += p.reward;
      fresh.push(p);
      if (typeof Toast !== "undefined") Toast.show(`🧩 HOLO-PUZLE COMPLETO · ${p.kana}`, `«${p.name}» · +◈ ${p.reward}`, "reward");
    }
    if (completedCount(save) >= PUZZLES.length && !save.puzzleRewards.includes(PUZZLE_MURAL_ID)) {
      save.puzzleRewards.push(PUZZLE_MURAL_ID);
      save.dataBits += PUZZLE_MURAL_REWARD;
      fresh.push({ id: PUZZLE_MURAL_ID, reward: PUZZLE_MURAL_REWARD });
      if (typeof Toast !== "undefined") Toast.show("🎨 GRAN MURAL COMPLETO · 壁画", `Los ${PUZZLES.length} Holo-Puzles · +◈ ${PUZZLE_MURAL_REWARD}`, "reward");
    }
    if (fresh.length) {
      SaveManager.save(save);
      if (engine.refreshMenuUI) engine.refreshMenuUI();
      if (typeof Achievements !== "undefined") Achievements.check(engine);
    }
    return fresh;
  }

  /* Aviso en el escenario al recoger una pieza nueva (lo llama GameEngine.collectHardware) */
  function onPieceCollected(engine, levelId, type, cx, cy) {
    const p = forLevel(levelId);
    if (!p) return null;
    const have = count(engine.saveData, p);
    const done = have >= total();
    engine.addFloatText(cx, cy - 44, `🧩 ${p.name.toUpperCase()} ${have}/${total()}`, p.color);
    if (done) {
      engine.fx.popup(cx, cy - 80, "パズル完成!", { sub: "¡PUZLE COMPLETO!", color: p.color, size: 30, life: 1.4 });
      claimRewards(engine);
    }
    return { puzzle: p, have, done };
  }

  /* ---------- Forma de las piezas ---------- */
  // Signo de la lengüeta de cada borde interior (+1: hacia abajo / hacia la derecha)
  const hTab = (r, c) => ((r * 3 + c) % 2 === 0 ? 1 : -1);
  const vTab = (r, c) => ((r + c) % 2 === 0 ? -1 : 1);

  function edge(ctx, x0, y0, x1, y1, dir) {
    if (!dir) {
      ctx.lineTo(x1, y1);
      return;
    }
    const L = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / L;
    const uy = (y1 - y0) / L;
    // Normal hacia fuera al recorrer la pieza en sentido horario
    const nx = uy * dir;
    const ny = -ux * dir;
    const at = (a, b) => [x0 + ux * L * a + nx * L * b, y0 + uy * L * a + ny * L * b];
    ctx.lineTo(...at(0.37, 0));
    ctx.bezierCurveTo(...at(0.41, 0.1), ...at(0.29, 0.26), ...at(0.5, 0.26));
    ctx.bezierCurveTo(...at(0.71, 0.26), ...at(0.59, 0.1), ...at(0.63, 0));
    ctx.lineTo(x1, y1);
  }

  /* Contorno de la pieza (r, c) de una rejilla de lado s con origen en (ox, oy) */
  function piecePath(ctx, r, c, s, ox = 0, oy = 0) {
    const n = PUZZLE_GRID;
    const x = ox + c * s;
    const y = oy + r * s;
    const top = r === 0 ? 0 : -hTab(r - 1, c);
    const right = c === n - 1 ? 0 : vTab(r, c);
    const bottom = r === n - 1 ? 0 : hTab(r, c);
    const left = c === 0 ? 0 : -vTab(r, c - 1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    edge(ctx, x, y, x + s, y, top);
    edge(ctx, x + s, y, x + s, y + s, right);
    edge(ctx, x + s, y + s, x, y + s, bottom);
    edge(ctx, x, y + s, x, y, left);
    ctx.closePath();
  }

  /* ---------- Ilustraciones ---------- */
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function stars(ctx, S, n, seed, color, maxY = 1) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * S;
      const y = r() * S * maxY;
      const z = r();
      ctx.globalAlpha = 0.35 + z * 0.65;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1 + z * 2, 1 + z * 2);
    }
    ctx.globalAlpha = 1;
  }

  function cosmoBot(ctx, x, y, scale, opts = {}) {
    try {
      const bot = new CosmoBotPlayer({ x: 0, y: 0 }, { skinId: opts.skin || "standard" });
      bot.grounded = !opts.hover;
      bot.isHovering = Boolean(opts.hover);
      bot.facing = opts.facing || 1;
      bot.idleTime = 1.2;
      bot.hoverPulse = 3;
      bot.antennaAngle = -0.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      bot.x = -bot.w / 2;
      bot.y = -bot.h;
      bot.draw(ctx, 0, [{ x: -200, y: 0, w: 400, h: 40, active: true }]);
      ctx.restore();
    } catch (_) {
      /* sin personaje si el motor aún no está listo */
    }
  }

  function enemy(ctx, cfg, x, y, scale) {
    try {
      const en = createEnemyFromConfig(Object.assign({ x: 0, y: 0 }, cfg));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      en.x = -en.w / 2;
      en.y = -en.h / 2;
      en.draw(ctx, 0);
      ctx.restore();
    } catch (_) {
      /* opcional */
    }
  }

  function neonText(ctx, text, x, y, size, color, align = "center") {
    ctx.save();
    ctx.font = `900 ${size}px 'Segoe UI', 'Yu Gothic', sans-serif`;
    ctx.textAlign = align;
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 0.5;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  const ART = {
    // 1 · La CosmoPad despega del muelle orbital mientras CosmoBot la despide
    launch(ctx, S) {
      const g = ctx.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, "#020617");
      g.addColorStop(0.6, "#1E1B4B");
      g.addColorStop(1, "#312E81");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      stars(ctx, S, 120, 11, "#E0F2FE", 0.8);
      // Planeta con anillo
      const pg = ctx.createRadialGradient(S * 0.78, S * 0.2, 4, S * 0.78, S * 0.22, S * 0.2);
      pg.addColorStop(0, "#7DD3FC");
      pg.addColorStop(1, "#0369A1");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(S * 0.78, S * 0.22, S * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(S * 0.78, S * 0.22, S * 0.27, S * 0.06, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      // Estela del despegue
      const tg = ctx.createLinearGradient(0, S * 0.45, 0, S * 0.85);
      tg.addColorStop(0, "rgba(255, 107, 0, 0.9)");
      tg.addColorStop(1, "rgba(255, 107, 0, 0)");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(S * 0.44, S * 0.5);
      ctx.lineTo(S * 0.56, S * 0.5);
      ctx.lineTo(S * 0.66, S * 0.86);
      ctx.lineTo(S * 0.34, S * 0.86);
      ctx.closePath();
      ctx.fill();
      // Muelle
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, S * 0.84, S, S * 0.16);
      ctx.fillStyle = "#00F0FF";
      ctx.shadowColor = "#00F0FF";
      ctx.shadowBlur = 12;
      ctx.fillRect(0, S * 0.84, S, 3);
      ctx.shadowBlur = 0;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#FF6B00" : "#00F0FF";
        ctx.fillRect(S * (0.08 + i * 0.16), S * 0.9, S * 0.06, 4);
      }
      if (typeof drawCosmoPad === "function") {
        try {
          drawCosmoPad(ctx, S * 0.5, S * 0.42, { time: 1.3, tilt: -0.35, boost: true, scale: S / 240 });
        } catch (_) { /* opcional */ }
      }
      cosmoBot(ctx, S * 0.17, S * 0.84, S / 150, { facing: 1 });
      neonText(ctx, "発進!", S * 0.16, S * 0.14, S * 0.09, "#00F0FF", "left");
    },

    // 2 · Azotea de Neo-Tokio bajo la lluvia, rótulos de neón y un Hover-Eye vigilando
    neon(ctx, S) {
      const g = ctx.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, "#07021A");
      g.addColorStop(1, "#4A0F4F");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // Luna
      ctx.fillStyle = "#FBCFE8";
      ctx.shadowColor = "#FF2BD6";
      ctx.shadowBlur = 30;
      ctx.beginPath();
      ctx.arc(S * 0.74, S * 0.2, S * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Rascacielos en dos capas
      const r = rng(23);
      for (let layer = 0; layer < 2; layer++) {
        let x = -10;
        while (x < S) {
          const w = S * (0.08 + r() * 0.1);
          const h = S * (layer ? 0.3 + r() * 0.3 : 0.45 + r() * 0.35);
          const y = S * 0.82 - h;
          ctx.fillStyle = layer ? "#1E1033" : "#120826";
          ctx.fillRect(x, y, w, h + S * 0.2);
          for (let wy = y + 8; wy < S * 0.8; wy += 10) {
            for (let wx = x + 5; wx < x + w - 5; wx += 9) {
              if (r() < 0.4) {
                ctx.fillStyle = r() < 0.5 ? "rgba(255, 225, 77, 0.55)" : "rgba(0, 240, 255, 0.45)";
                ctx.fillRect(wx, wy, 4, 5);
              }
            }
          }
          x += w + 4;
        }
      }
      // Rótulos verticales de neón
      const sign = (x, y, text, col) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, S * 0.08, S * 0.3);
        ctx.restore();
        [...text].forEach((ch, i) => neonText(ctx, ch, x + S * 0.04, y + S * (0.075 + i * 0.075), S * 0.055, col));
      };
      sign(S * 0.08, S * 0.22, "ネオン", "#FF2BD6");
      sign(S * 0.86, S * 0.36, "電脳", "#00F0FF");
      // Azotea
      ctx.fillStyle = "#0B0618";
      ctx.fillRect(0, S * 0.82, S, S * 0.18);
      ctx.fillStyle = "#FF2BD6";
      ctx.fillRect(0, S * 0.82, S, 3);
      enemy(ctx, { type: "hover-eye", ampY: 0 }, S * 0.7, S * 0.5, S / 160);
      cosmoBot(ctx, S * 0.42, S * 0.82, S / 140, { facing: 1 });
      // Lluvia
      ctx.strokeStyle = "rgba(167, 243, 255, 0.35)";
      ctx.lineWidth = 1;
      const rr = rng(5);
      for (let i = 0; i < 90; i++) {
        const x = rr() * S;
        const y = rr() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 14);
        ctx.stroke();
      }
    },

    // 3 · Sol sintético tras el Fuji, rejilla en perspectiva, torii y pétalos de sakura
    fuji(ctx, S) {
      const g = ctx.createLinearGradient(0, 0, 0, S * 0.62);
      g.addColorStop(0, "#1E0A3C");
      g.addColorStop(0.6, "#9D174D");
      g.addColorStop(1, "#FB923C");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      stars(ctx, S, 50, 7, "#FDE68A", 0.3);
      // Sol a franjas
      ctx.save();
      ctx.beginPath();
      ctx.arc(S * 0.5, S * 0.42, S * 0.24, 0, Math.PI * 2);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, S * 0.18, 0, S * 0.66);
      sg.addColorStop(0, "#FDE047");
      sg.addColorStop(1, "#F43F5E");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#9D174D";
      for (let i = 0; i < 6; i++) ctx.fillRect(0, S * (0.44 + i * 0.04), S, 2 + i * 1.4);
      ctx.restore();
      // Monte Fuji
      ctx.fillStyle = "#312E81";
      ctx.beginPath();
      ctx.moveTo(S * 0.05, S * 0.62);
      ctx.lineTo(S * 0.42, S * 0.3);
      ctx.lineTo(S * 0.58, S * 0.3);
      ctx.lineTo(S * 0.95, S * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.beginPath();
      ctx.moveTo(S * 0.42, S * 0.3);
      ctx.lineTo(S * 0.58, S * 0.3);
      ctx.lineTo(S * 0.66, S * 0.37);
      ctx.lineTo(S * 0.6, S * 0.35);
      ctx.lineTo(S * 0.55, S * 0.39);
      ctx.lineTo(S * 0.5, S * 0.35);
      ctx.lineTo(S * 0.44, S * 0.39);
      ctx.lineTo(S * 0.34, S * 0.37);
      ctx.closePath();
      ctx.fill();
      // Suelo con rejilla en perspectiva
      ctx.fillStyle = "#0B0226";
      ctx.fillRect(0, S * 0.62, S, S * 0.38);
      ctx.strokeStyle = "rgba(255, 43, 214, 0.7)";
      ctx.lineWidth = 1.5;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(S * 0.5 + i * S * 0.02, S * 0.62);
        ctx.lineTo(S * 0.5 + i * S * 0.16, S);
        ctx.stroke();
      }
      for (let k = 0; k < 7; k++) {
        const y = S * 0.62 + Math.pow(k / 6, 1.8) * S * 0.38;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(S, y);
        ctx.stroke();
      }
      // Torii
      ctx.fillStyle = "#DC2626";
      ctx.fillRect(S * 0.72, S * 0.6, S * 0.025, S * 0.26);
      ctx.fillRect(S * 0.88, S * 0.6, S * 0.025, S * 0.26);
      ctx.fillRect(S * 0.69, S * 0.58, S * 0.25, S * 0.03);
      ctx.fillRect(S * 0.71, S * 0.64, S * 0.21, S * 0.02);
      cosmoBot(ctx, S * 0.3, S * 0.86, S / 140, { facing: 1 });
      // Pétalos
      const r = rng(31);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = r() < 0.5 ? "#FBCFE8" : "#F9A8D4";
        ctx.beginPath();
        ctx.ellipse(r() * S, r() * S, 3.5, 2, r() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      neonText(ctx, "富士", S * 0.86, S * 0.14, S * 0.08, "#FDE047");
    },

    // 4 · CosmoBot planea con su láser plantar sobre los anillos de un gigante gaseoso
    saturn(ctx, S) {
      ctx.fillStyle = "#05010F";
      ctx.fillRect(0, 0, S, S);
      stars(ctx, S, 160, 3, "#FEF3C7");
      const cx = S * 0.42;
      const cy = S * 0.62;
      const R = S * 0.3;
      // Anillo trasero
      ctx.lineWidth = S * 0.05;
      ctx.strokeStyle = "rgba(253, 230, 138, 0.55)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.9, R * 0.42, -0.22, Math.PI, Math.PI * 2);
      ctx.stroke();
      // Planeta a bandas
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();
      const bands = ["#FBBF24", "#F59E0B", "#FDE68A", "#D97706", "#FCD34D", "#B45309"];
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = bands[i % bands.length];
        ctx.fillRect(cx - R, cy - R + i * (R / 6), R * 2, R / 6 + 1);
      }
      const shade = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.2, cx, cy, R * 1.1);
      shade.addColorStop(0, "rgba(255, 255, 255, 0.12)");
      shade.addColorStop(1, "rgba(15, 5, 30, 0.75)");
      ctx.fillStyle = shade;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
      // Anillo delantero
      ctx.strokeStyle = "rgba(254, 243, 199, 0.85)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.9, R * 0.42, -0.22, 0, Math.PI);
      ctx.stroke();
      // Asteroides
      const r = rng(17);
      ctx.fillStyle = "#78716C";
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.arc(r() * S, S * 0.05 + r() * S * 0.35, 2 + r() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Haz del láser plantar
      const lx = S * 0.78;
      const ly = S * 0.5;
      const lg = ctx.createLinearGradient(0, ly, 0, ly + S * 0.25);
      lg.addColorStop(0, "rgba(0, 240, 255, 0.8)");
      lg.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(lx - 6, ly);
      ctx.lineTo(lx + 6, ly);
      ctx.lineTo(lx + 22, ly + S * 0.25);
      ctx.lineTo(lx - 22, ly + S * 0.25);
      ctx.closePath();
      ctx.fill();
      cosmoBot(ctx, lx, ly, S / 130, { hover: true, facing: -1 });
      enemy(ctx, { type: "hover-eye", ampY: 0 }, S * 0.16, S * 0.2, S / 200);
      neonText(ctx, "土星", S * 0.86, S * 0.93, S * 0.08, "#FBBF24");
    },

    // 5 · El Overlord Glitch domina la arena; CosmoBot le apunta con el bláster cargado
    duel(ctx, S) {
      const g = ctx.createRadialGradient(S * 0.5, S * 0.35, 10, S * 0.5, S * 0.4, S * 0.8);
      g.addColorStop(0, "#4C1D95");
      g.addColorStop(0.6, "#1E0838");
      g.addColorStop(1, "#05010F");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // Rayos de energía
      ctx.save();
      ctx.translate(S * 0.5, S * 0.36);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.fillStyle = i % 2 ? "rgba(255, 43, 214, 0.1)" : "rgba(0, 240, 255, 0.07)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(S, -S * 0.08);
        ctx.lineTo(S, S * 0.08);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Overlord: cara pixelada con aberración RGB
      const face = (dx, col, a) => {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = col;
        const fx = S * 0.3 + dx;
        const fy = S * 0.14;
        const p = S * 0.4 / 10;
        const rows = [
          "0011111100",
          "0111111110",
          "1111111111",
          "1100110011",
          "1100110011",
          "1111111111",
          "1110000111",
          "0111111110",
          "0011001100",
          "0010000100"
        ];
        rows.forEach((row, ry) => [...row].forEach((v, rx) => { if (v === "1") ctx.fillRect(fx + rx * p, fy + ry * p, p + 0.5, p + 0.5); }));
        ctx.restore();
      };
      face(-6, "#FF2BD6", 0.6);
      face(6, "#00F0FF", 0.6);
      face(0, "#1E1B4B", 1);
      // Ojos encendidos
      ctx.fillStyle = "#FDE047";
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = 18;
      const p = S * 0.04;
      ctx.fillRect(S * 0.3 + 2 * p, S * 0.14 + 3 * p, p * 2, p * 2);
      ctx.fillRect(S * 0.3 + 6 * p, S * 0.14 + 3 * p, p * 2, p * 2);
      ctx.shadowBlur = 0;
      // Franjas de glitch
      const r = rng(41);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = r() < 0.5 ? "rgba(255, 43, 214, 0.45)" : "rgba(0, 240, 255, 0.4)";
        ctx.fillRect(r() * S, r() * S * 0.6, S * (0.1 + r() * 0.3), 3);
      }
      // Suelo de la arena
      ctx.fillStyle = "#0F0A1F";
      ctx.fillRect(0, S * 0.84, S, S * 0.16);
      ctx.fillStyle = "#A78BFA";
      ctx.fillRect(0, S * 0.84, S, 3);
      // Disparo cargado
      ctx.save();
      ctx.strokeStyle = "#FACC15";
      ctx.shadowColor = "#FACC15";
      ctx.shadowBlur = 16;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(S * 0.3, S * 0.72);
      ctx.lineTo(S * 0.48, S * 0.5);
      ctx.stroke();
      ctx.restore();
      cosmoBot(ctx, S * 0.22, S * 0.84, S / 120, { facing: 1 });
      neonText(ctx, "決戦!", S * 0.8, S * 0.78, S * 0.1, "#FF2BD6");
    },

    // 6 · Autopista Estelar al atardecer: estelas de luz hacia el punto de fuga
    highway(ctx, S) {
      sky(ctx, S, ["#0B1026", "#4C1D95", "#C2410C", "#FACC15"], 0.55);
      stars(ctx, S, 60, 61, "#FEF9C3", 0.3);
      glowDisc(ctx, S * 0.5, S * 0.5, S * 0.17, "#FDE047", "#F97316");
      skyline(ctx, S, S * 0.55, "#1E1033", 63, 0.08, 0.22);
      // Calzada en perspectiva
      const vx = S * 0.5;
      const vy = S * 0.53;
      ctx.fillStyle = "#0F0A1F";
      ctx.fillRect(0, S * 0.55, S, S * 0.45);
      ctx.fillStyle = "#1E1B2E";
      ctx.beginPath();
      ctx.moveTo(vx - 6, vy);
      ctx.lineTo(vx + 6, vy);
      ctx.lineTo(S * 1.1, S);
      ctx.lineTo(-S * 0.1, S);
      ctx.closePath();
      ctx.fill();
      // Estelas de faros (rojo / amarillo)
      for (let i = 0; i < 6; i++) {
        const t = (i + 1) / 7;
        const col = i % 2 ? "#F43F5E" : "#FACC15";
        ctx.save();
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 1 + t * 3;
        ctx.beginPath();
        ctx.moveTo(vx + (t - 0.5) * 10, vy);
        ctx.lineTo(S * (t * 1.2 - 0.1), S);
        ctx.stroke();
        ctx.restore();
      }
      // Líneas discontinuas centrales
      ctx.fillStyle = "#FEF08A";
      for (let k = 0; k < 6; k++) {
        const t = Math.pow((k + 1) / 7, 1.7);
        ctx.fillRect(vx - 1 - t * 4, vy + t * (S - vy), 2 + t * 8, 3 + t * 12);
      }
      enemy(ctx, { type: "spark-hopper" }, S * 0.78, S * 0.74, S / 170);
      cosmoBot(ctx, S * 0.24, S * 0.72, S / 130, { hover: true, facing: 1 });
      neonText(ctx, "地平線", S * 0.5, S * 0.14, S * 0.085, "#FACC15");
    },

    // 7 · El Faro de Señales barre el cielo sobre los muelles orbitales
    beacon(ctx, S) {
      sky(ctx, S, ["#020617", "#0C4A6E", "#155E75"], 0.8);
      stars(ctx, S, 120, 71, "#CFFAFE", 0.6);
      // Haz del faro
      const fx = S * 0.76;
      const fy = S * 0.26;
      const beam = ctx.createLinearGradient(fx, fy, 0, fy - S * 0.1);
      beam.addColorStop(0, "rgba(165, 243, 252, 0.75)");
      beam.addColorStop(1, "rgba(165, 243, 252, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(-S * 0.05, fy - S * 0.3);
      ctx.lineTo(-S * 0.05, fy + S * 0.05);
      ctx.closePath();
      ctx.fill();
      // Torre del faro
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.moveTo(fx - S * 0.05, S * 0.8);
      ctx.lineTo(fx - S * 0.025, fy + 10);
      ctx.lineTo(fx + S * 0.025, fy + 10);
      ctx.lineTo(fx + S * 0.05, S * 0.8);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#22D3EE" : "#F8FAFC";
        ctx.fillRect(fx - S * 0.04 + i * 2, fy + 30 + i * S * 0.12, S * 0.08 - i * 4, 6);
      }
      glowDisc(ctx, fx, fy, S * 0.035, "#FFFFFF", "#22D3EE");
      // Naves atracadas y muelle
      const r = rng(73);
      for (let i = 0; i < 5; i++) {
        const sx = r() * S * 0.6;
        const sy = S * (0.15 + r() * 0.3);
        ctx.fillStyle = "#334155";
        ctx.beginPath();
        ctx.ellipse(sx, sy, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FACC15";
        ctx.fillRect(sx + 12, sy - 1, 6, 2);
      }
      ctx.fillStyle = "#082F49";
      ctx.fillRect(0, S * 0.8, S, S * 0.2);
      ctx.fillStyle = "#22D3EE";
      ctx.fillRect(0, S * 0.8, S, 3);
      // Reflejos en el mar de datos
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = "rgba(103, 232, 249, 0.35)";
        ctx.fillRect(r() * S, S * (0.85 + r() * 0.13), 10 + r() * 30, 2);
      }
      enemy(ctx, { type: "bomb-kite" }, S * 0.38, S * 0.42, S / 180);
      cosmoBot(ctx, S * 0.2, S * 0.8, S / 140, { facing: 1 });
      neonText(ctx, "灯台", S * 0.18, S * 0.14, S * 0.08, "#22D3EE");
    },

    // 8 · El Crisol Profundo hierve bajo la Aguja del Horizonte
    spire(ctx, S) {
      sky(ctx, S, ["#1C0A00", "#7C2D12", "#EA580C"], 1);
      // Aguja central
      ctx.fillStyle = "#1C1917";
      ctx.beginPath();
      ctx.moveTo(S * 0.5, S * 0.02);
      ctx.lineTo(S * 0.58, S * 0.72);
      ctx.lineTo(S * 0.42, S * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = "#FDBA74";
      ctx.shadowColor = "#F97316";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      for (let i = 1; i < 8; i++) {
        const y = S * (0.08 + i * 0.08);
        const hw = (y - S * 0.02) / (S * 0.7) * S * 0.08;
        ctx.beginPath();
        ctx.moveTo(S * 0.5 - hw, y);
        ctx.lineTo(S * 0.5 + hw, y);
        ctx.stroke();
      }
      ctx.restore();
      glowDisc(ctx, S * 0.5, S * 0.05, S * 0.025, "#FFFFFF", "#F97316");
      // Raíles de tránsito cruzando
      ctx.strokeStyle = "#44403C";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, S * 0.5);
      ctx.lineTo(S, S * 0.4);
      ctx.stroke();
      // Crisol de metal fundido
      const lava = ctx.createLinearGradient(0, S * 0.72, 0, S);
      lava.addColorStop(0, "#FDE047");
      lava.addColorStop(0.4, "#F97316");
      lava.addColorStop(1, "#7C2D12");
      ctx.fillStyle = lava;
      ctx.fillRect(0, S * 0.78, S, S * 0.22);
      const r = rng(83);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = r() < 0.5 ? "rgba(254, 240, 138, 0.8)" : "rgba(255, 255, 255, 0.6)";
        ctx.beginPath();
        ctx.arc(r() * S, S * (0.8 + r() * 0.18), 2 + r() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Repisa de CosmoBot
      ctx.fillStyle = "#292524";
      ctx.fillRect(S * 0.06, S * 0.62, S * 0.26, S * 0.04);
      ctx.fillStyle = "#F97316";
      ctx.fillRect(S * 0.06, S * 0.62, S * 0.26, 3);
      cosmoBot(ctx, S * 0.18, S * 0.62, S / 140, { facing: 1 });
      enemy(ctx, { type: "prism-turret" }, S * 0.8, S * 0.3, S / 170);
      neonText(ctx, "尖塔", S * 0.82, S * 0.68, S * 0.08, "#FDBA74");
    },

    // 9 · Arrecife de fibra óptica: corales de luz, burbujas y un trampolín de plasma
    reef(ctx, S) {
      sky(ctx, S, ["#042F2E", "#0F766E", "#134E4A"], 1);
      // Rayos de luz desde la superficie
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = "rgba(204, 251, 241, 0.06)";
        ctx.beginPath();
        ctx.moveTo(S * (0.1 + i * 0.2), 0);
        ctx.lineTo(S * (0.18 + i * 0.2), 0);
        ctx.lineTo(S * (0.05 + i * 0.22), S);
        ctx.lineTo(S * (-0.05 + i * 0.22), S);
        ctx.closePath();
        ctx.fill();
      }
      // Corales de fibra (hebras curvas con puntas brillantes)
      const r = rng(91);
      const cols = ["#2DD4BF", "#F472B6", "#FACC15", "#A78BFA"];
      for (let i = 0; i < 26; i++) {
        const bx = r() * S;
        const h = S * (0.15 + r() * 0.3);
        const tx = bx + (r() - 0.5) * S * 0.2;
        const col = cols[i % cols.length];
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, S * 0.86);
        ctx.quadraticCurveTo(bx + (r() - 0.5) * 60, S * 0.86 - h * 0.6, tx, S * 0.86 - h);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowColor = col;
        ctx.shadowBlur = 8;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(tx, S * 0.86 - h, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Fondo marino
      ctx.fillStyle = "#022C22";
      ctx.fillRect(0, S * 0.86, S, S * 0.14);
      ctx.fillStyle = "#2DD4BF";
      ctx.fillRect(0, S * 0.86, S, 3);
      // Trampolín de plasma
      if (typeof drawSpringPad === "function") {
        try {
          ctx.save();
          ctx.fillStyle = "#701A75";
          ctx.fillRect(S * 0.2, S * 0.86 - 14, S * 0.16, 14);
          drawSpringPad(ctx, S * 0.2, S * 0.86 - 14, S * 0.16, 14, 0.6);
          ctx.restore();
        } catch (_) { /* opcional */ }
      }
      cosmoBot(ctx, S * 0.28, S * 0.5, S / 135, { hover: true, facing: 1 });
      enemy(ctx, { type: "shield-beetle" }, S * 0.72, S * 0.86 - 16, S / 160);
      // Burbujas
      ctx.strokeStyle = "rgba(204, 251, 241, 0.6)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.arc(r() * S, r() * S * 0.8, 2 + r() * 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      neonText(ctx, "珊瑚", S * 0.84, S * 0.14, S * 0.08, "#5EEAD4");
    },

    // 10 · El Gran Eclipse: corona solar sobre la Torre y el Pantano de Neón
    eclipse(ctx, S) {
      ctx.fillStyle = "#020205";
      ctx.fillRect(0, 0, S, S);
      stars(ctx, S, 140, 101, "#ECFCCB", 0.7);
      const cx = S * 0.5;
      const cy = S * 0.32;
      const R = S * 0.13;
      // Corona
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 36; i++) {
        ctx.rotate(Math.PI / 18);
        ctx.fillStyle = i % 2 ? "rgba(190, 242, 100, 0.16)" : "rgba(255, 255, 255, 0.1)";
        ctx.beginPath();
        ctx.moveTo(-4, -R);
        ctx.lineTo(0, -R * (1.8 + (i % 3) * 0.35));
        ctx.lineTo(4, -R);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      const corona = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.7);
      corona.addColorStop(0, "rgba(236, 252, 203, 0.95)");
      corona.addColorStop(0.3, "rgba(163, 230, 53, 0.5)");
      corona.addColorStop(1, "rgba(163, 230, 53, 0)");
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      // Torre del Eclipse
      ctx.fillStyle = "#0A0F05";
      ctx.fillRect(S * 0.08, S * 0.28, S * 0.1, S * 0.5);
      ctx.fillRect(S * 0.05, S * 0.26, S * 0.16, S * 0.03);
      ctx.fillStyle = "#A3E635";
      for (let i = 0; i < 6; i++) ctx.fillRect(S * 0.12, S * (0.33 + i * 0.07), 4, 6);
      // Pantano que refleja el eclipse
      ctx.fillStyle = "#051A0A";
      ctx.fillRect(0, S * 0.78, S, S * 0.22);
      ctx.fillStyle = "rgba(190, 242, 100, 0.35)";
      ctx.beginPath();
      ctx.ellipse(cx, S * 0.88, R * 1.2, R * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(cx, S * 0.88, R * 0.7, R * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A3E635";
      ctx.fillRect(0, S * 0.78, S, 2);
      enemy(ctx, { type: "nova-orb" }, S * 0.8, S * 0.55, S / 150);
      cosmoBot(ctx, S * 0.32, S * 0.78, S / 135, { facing: 1 });
      neonText(ctx, "日食", S * 0.84, S * 0.12, S * 0.08, "#BEF264");
    },

    // 11 · Jardín de Antenas: ondas de radio sobre la Autovía Penumbra
    antennas(ctx, S) {
      sky(ctx, S, ["#0F0524", "#4C1D95", "#9D174D"], 0.75);
      stars(ctx, S, 70, 111, "#F5D0FE", 0.5);
      // Ondas concéntricas
      const r = rng(113);
      const masts = [0.18, 0.42, 0.66, 0.88];
      masts.forEach((m, i) => {
        const x = S * m;
        const top = S * (0.3 + (i % 2) * 0.12);
        for (let k = 1; k <= 4; k++) {
          ctx.strokeStyle = `rgba(216, 180, 254, ${0.5 - k * 0.1})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, top, k * S * 0.045, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.strokeStyle = "#1E1033";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, S * 0.78);
        ctx.lineTo(x, top);
        ctx.stroke();
        ctx.lineWidth = 2;
        for (let y = top + 12; y < S * 0.76; y += 18) {
          ctx.beginPath();
          ctx.moveTo(x - 8, y);
          ctx.lineTo(x + 8, y + 9);
          ctx.moveTo(x + 8, y);
          ctx.lineTo(x - 8, y + 9);
          ctx.stroke();
        }
        glowDisc(ctx, x, top, 4, "#FFFFFF", i % 2 ? "#F472B6" : "#C084FC");
      });
      // Autovía elevada
      ctx.fillStyle = "#12081F";
      ctx.fillRect(0, S * 0.78, S, S * 0.22);
      ctx.fillStyle = "#C084FC";
      ctx.fillRect(0, S * 0.78, S, 3);
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = "rgba(244, 114, 182, 0.6)";
        ctx.fillRect(r() * S, S * (0.84 + r() * 0.12), 20 + r() * 30, 2);
      }
      enemy(ctx, { type: "hover-eye", ampY: 0 }, S * 0.56, S * 0.24, S / 180);
      cosmoBot(ctx, S * 0.3, S * 0.78, S / 135, { facing: 1 });
      neonText(ctx, "電波", S * 0.5, S * 0.12, S * 0.08, "#E9D5FF");
    },

    // 12 · Descenso planeando por el pozo del Faro Abismal hacia el Delta de Datos
    abyss(ctx, S) {
      sky(ctx, S, ["#0C4A6E", "#082F49", "#020617"], 1);
      // Paredes del pozo
      ctx.fillStyle = "#0B1324";
      ctx.fillRect(0, 0, S * 0.14, S);
      ctx.fillRect(S * 0.86, 0, S * 0.14, S);
      ctx.fillStyle = "#0EA5E9";
      ctx.fillRect(S * 0.14, 0, 2, S);
      ctx.fillRect(S * 0.86 - 2, 0, 2, S);
      // Repisas alternas
      for (let i = 0; i < 4; i++) {
        const left = i % 2 === 0;
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(left ? S * 0.14 : S * 0.66, S * (0.18 + i * 0.18), S * 0.2, 8);
        ctx.fillStyle = "#38BDF8";
        ctx.fillRect(left ? S * 0.14 : S * 0.66, S * (0.18 + i * 0.18), S * 0.2, 2);
      }
      // Haz del faro desde arriba
      const beam = ctx.createLinearGradient(0, 0, 0, S * 0.8);
      beam.addColorStop(0, "rgba(186, 230, 253, 0.55)");
      beam.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(S * 0.46, 0);
      ctx.lineTo(S * 0.54, 0);
      ctx.lineTo(S * 0.66, S * 0.8);
      ctx.lineTo(S * 0.34, S * 0.8);
      ctx.closePath();
      ctx.fill();
      // Delta de datos al fondo: ríos de bits
      const r = rng(123);
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.strokeStyle = i % 2 ? "#38BDF8" : "#22D3EE";
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(S * 0.5, S * 0.84);
        ctx.quadraticCurveTo(S * (0.2 + r() * 0.6), S * 0.92, S * (0.14 + i * 0.12), S);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(125, 211, 252, 0.8)";
      ctx.font = `700 ${S * 0.03}px monospace`;
      ctx.textAlign = "center";
      for (let i = 0; i < 16; i++) ctx.fillText(r() < 0.5 ? "0" : "1", S * (0.18 + r() * 0.64), S * (0.86 + r() * 0.12));
      enemy(ctx, { type: "kamikaze-circuit" }, S * 0.74, S * 0.48, S / 170);
      cosmoBot(ctx, S * 0.48, S * 0.56, S / 130, { hover: true, facing: -1 });
      neonText(ctx, "深淵", S * 0.5, S * 0.1, S * 0.08, "#7DD3FC");
    },

    // 13 · Bosque de Cristal Líquido con la Espiral Génesis al fondo
    crystal(ctx, S) {
      sky(ctx, S, ["#1E0B3B", "#831843", "#DB2777"], 0.7);
      stars(ctx, S, 80, 131, "#FCE7F3", 0.5);
      // Espiral Génesis
      ctx.save();
      ctx.strokeStyle = "rgba(244, 114, 182, 0.8)";
      ctx.shadowColor = "#F472B6";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let t = 0; t < 1; t += 0.01) {
        const y = S * (0.7 - t * 0.62);
        const x = S * 0.7 + Math.sin(t * Math.PI * 8) * S * 0.06 * (1 - t * 0.6);
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#1E0B3B";
      ctx.fillRect(S * 0.69, S * 0.08, 6, S * 0.62);
      // Cristales (prismas)
      const r = rng(137);
      const crystal = (x, base, h, w, col) => {
        const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
        g.addColorStop(0, col);
        g.addColorStop(0.5, "rgba(255, 255, 255, 0.85)");
        g.addColorStop(1, col);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(x - w, base);
        ctx.lineTo(x - w, base - h + w);
        ctx.lineTo(x, base - h);
        ctx.lineTo(x + w, base - h + w);
        ctx.lineTo(x + w, base);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      };
      for (let i = 0; i < 14; i++) {
        crystal(r() * S, S * 0.84, S * (0.12 + r() * 0.3), S * (0.015 + r() * 0.025), i % 2 ? "#38BDF8" : "#F472B6");
      }
      ctx.fillStyle = "#14061F";
      ctx.fillRect(0, S * 0.84, S, S * 0.16);
      ctx.fillStyle = "#F472B6";
      ctx.fillRect(0, S * 0.84, S, 3);
      enemy(ctx, { type: "turret-x" }, S * 0.86, S * 0.84 - 18, S / 170);
      cosmoBot(ctx, S * 0.3, S * 0.84, S / 135, { facing: 1 });
      neonText(ctx, "水晶", S * 0.18, S * 0.14, S * 0.08, "#FBCFE8");
    },

    // 14 · Auroras sobre el Metro Cuántico y los domos del Invernadero Estelar
    aurora(ctx, S) {
      sky(ctx, S, ["#020617", "#0F172A", "#1E1B4B"], 1);
      stars(ctx, S, 140, 141, "#DCFCE7", 0.8);
      // Cortinas de aurora
      const bands = [["rgba(74, 222, 128, 0.35)", 0.22], ["rgba(167, 139, 250, 0.3)", 0.32], ["rgba(45, 212, 191, 0.3)", 0.4]];
      bands.forEach(([col, base], b) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, S * base);
        for (let x = 0; x <= S; x += S / 30) ctx.lineTo(x, S * base + Math.sin(x / S * 9 + b) * S * 0.05);
        for (let x = S; x >= 0; x -= S / 30) ctx.lineTo(x, S * (base - 0.16) + Math.sin(x / S * 7 + b * 2) * S * 0.04);
        ctx.closePath();
        ctx.fill();
      });
      // Domos del invernadero
      [[0.2, 0.08], [0.36, 0.06], [0.86, 0.09]].forEach(([x, rad]) => {
        ctx.fillStyle = "rgba(74, 222, 128, 0.18)";
        ctx.strokeStyle = "rgba(134, 239, 172, 0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(S * x, S * 0.66, S * rad, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      // Vía elevada y tren
      ctx.fillStyle = "#0B1120";
      ctx.fillRect(0, S * 0.66, S, S * 0.34);
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, S * 0.7, S, 6);
      ctx.fillStyle = "#1E293B";
      ctx.fillRect(S * 0.42, S * 0.62, S * 0.5, S * 0.08);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 3 ? "#FEF08A" : "#86EFAC";
        ctx.fillRect(S * (0.44 + i * 0.06), S * 0.635, S * 0.04, S * 0.03);
      }
      ctx.fillStyle = "#4ADE80";
      ctx.fillRect(S * 0.42, S * 0.68, S * 0.5, 2);
      enemy(ctx, { type: "pylon-battery" }, S * 0.12, S * 0.86, S / 180);
      cosmoBot(ctx, S * 0.3, S * 0.48, S / 135, { hover: true, facing: 1 });
      neonText(ctx, "極光", S * 0.84, S * 0.92, S * 0.08, "#86EFAC");
    },

    // 15 · Amanecer de Génesis: el nuevo sol sale tras la Ciudadela; fin del Hyper Circuit
    genesis(ctx, S) {
      sky(ctx, S, ["#1E1B4B", "#BE185D", "#F97316", "#FDE047"], 0.66);
      // Rayos del amanecer
      ctx.save();
      ctx.translate(S * 0.6, S * 0.42);
      for (let i = 0; i < 18; i++) {
        ctx.rotate(Math.PI / 18);
        ctx.fillStyle = "rgba(254, 249, 195, 0.12)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-S * 0.05, -S);
        ctx.lineTo(S * 0.05, -S);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      glowDisc(ctx, S * 0.6, S * 0.42, S * 0.18, "#FFFFFF", "#FB923C");
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(S * 0.6, S * 0.42, S * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(190, 24, 93, 0.55)";
      ctx.save();
      ctx.beginPath();
      ctx.arc(S * 0.6, S * 0.42, S * 0.18, 0, Math.PI * 2);
      ctx.clip();
      for (let i = 0; i < 5; i++) ctx.fillRect(S * 0.4, S * (0.45 + i * 0.03), S * 0.36, 2 + i);
      ctx.restore();
      // Ciudadela del Alba con la Chimenea Estelar
      ctx.fillStyle = "#1E0B2E";
      ctx.beginPath();
      ctx.moveTo(0, S * 0.66);
      [[0.05, 0.5], [0.12, 0.5], [0.12, 0.42], [0.18, 0.42], [0.18, 0.56], [0.3, 0.56], [0.3, 0.46], [0.36, 0.38], [0.42, 0.46], [0.42, 0.6],
        [0.58, 0.6], [0.58, 0.44], [0.64, 0.36], [0.7, 0.44], [0.7, 0.54], [0.8, 0.54], [0.8, 0.16], [0.86, 0.16], [0.86, 0.5], [0.95, 0.5], [1, 0.58]]
        .forEach(([x, y]) => ctx.lineTo(S * x, S * y));
      ctx.lineTo(S, S);
      ctx.lineTo(0, S);
      ctx.closePath();
      ctx.fill();
      // Humo de estrellas saliendo de la chimenea
      const r = rng(151);
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = r() < 0.5 ? "#FDE047" : "#FFFFFF";
        ctx.globalAlpha = 0.4 + r() * 0.6;
        const t = r();
        ctx.fillRect(S * (0.83 + (r() - 0.5) * 0.1 + t * 0.08), S * (0.15 - t * 0.14), 2 + r() * 2, 2 + r() * 2);
      }
      ctx.globalAlpha = 1;
      // Ventanas encendidas
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = "rgba(253, 224, 71, 0.75)";
        ctx.fillRect(r() * S, S * (0.62 + r() * 0.3), 4, 5);
      }
      ctx.fillStyle = "#FDE047";
      ctx.fillRect(0, S * 0.66, S, 2);
      if (typeof drawCosmoPad === "function") {
        try {
          drawCosmoPad(ctx, S * 0.17, S * 0.1, { time: 2.1, tilt: 0.15, boost: true, scale: S / 380 });
        } catch (_) { /* opcional */ }
      }
      cosmoBot(ctx, S * 0.24, S * 0.56, S / 125, { facing: 1 });
      neonText(ctx, "創世", S * 0.5, S * 0.14, S * 0.1, "#FDE047");
      neonText(ctx, "HYPER CIRCUIT · 完", S * 0.5, S * 0.95, S * 0.045, "#FFFFFF");
    }
  };

  /* ---------- Ayudantes de las ilustraciones ---------- */
  function sky(ctx, S, colors, extent = 1) {
    const g = ctx.createLinearGradient(0, 0, 0, S * extent);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  function glowDisc(ctx, x, y, r, core, glow) {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = r * 1.2 + 8;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, core);
    g.addColorStop(1, glow);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function skyline(ctx, S, baseY, color, seed, minW, maxH) {
    const r = rng(seed);
    ctx.fillStyle = color;
    let x = -5;
    while (x < S) {
      const w = S * (minW * 0.6 + r() * minW);
      const h = S * (0.04 + r() * maxH);
      ctx.fillRect(x, baseY - h, w, h + 2);
      x += w + 3;
    }
  }

  function art(puzzle) {
    if (artCache[puzzle.id]) return artCache[puzzle.id];
    const c = document.createElement("canvas");
    c.width = c.height = PUZZLE_ART_SIZE;
    const ctx = c.getContext("2d");
    try {
      (ART[puzzle.id] || ART.launch)(ctx, PUZZLE_ART_SIZE);
    } catch (err) {
      ctx.fillStyle = puzzle.color;
      ctx.fillRect(0, 0, PUZZLE_ART_SIZE, PUZZLE_ART_SIZE);
    }
    artCache[puzzle.id] = c;
    return c;
  }

  /* Tablero del puzle en un lienzo cuadrado de lado `size`: piezas conseguidas con su trozo de
     ilustración y huecos con la silueta, el sector y el tipo de pieza que falta. */
  function drawBoard(ctx, puzzle, save, size) {
    const mask = ownedMask(save, puzzle);
    const done = mask.every(Boolean);
    const pad = size * 0.08;
    const s = (size - pad * 2) / PUZZLE_GRID;
    const img = art(puzzle);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#0B1224";
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < PUZZLE_GRID; r++) {
      for (let c = 0; c < PUZZLE_GRID; c++) {
        const i = r * PUZZLE_GRID + c;
        piecePath(ctx, r, c, s, pad, pad);
        if (mask[i]) {
          ctx.save();
          ctx.clip();
          ctx.drawImage(img, pad, pad, s * PUZZLE_GRID, s * PUZZLE_GRID);
          ctx.restore();
          if (!done) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
          ctx.fill();
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
          const cx = pad + c * s + s / 2;
          const cy = pad + r * s + s / 2;
          // Icono y sector dentro de la zona central (las lengüetas vecinas ocupan el centro de cada borde)
          drawHardwareIcon(ctx, HARDWARE_ORDER[c], cx, cy - s * 0.07, s * 0.26, 0.4);
          ctx.fillStyle = "#94A3B8";
          ctx.font = `800 ${Math.max(9, s * 0.12)}px 'Segoe UI', sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(`S${String(puzzle.sectors[r]).padStart(2, "0")}`, cx, cy + s * 0.18);
        }
      }
    }
    if (done) {
      ctx.save();
      ctx.strokeStyle = puzzle.color;
      ctx.shadowColor = puzzle.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad - 3, pad - 3, s * PUZZLE_GRID + 6, s * PUZZLE_GRID + 6);
      ctx.restore();
    }
  }

  /* Silueta de pieza de puzle (aura de las piezas de hardware en el escenario) */
  function drawPieceGlyph(ctx, cx, cy, size, color, alpha = 1) {
    const s = size * 0.62;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(cx - s / 2, cy - s / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    edge(ctx, 0, 0, s, 0, 1);
    edge(ctx, s, 0, s, s, 1);
    edge(ctx, s, s, 0, s, -1);
    edge(ctx, 0, s, 0, 0, -1);
    ctx.closePath();
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  return { forLevel, slotOf, ownedMask, count, total, isComplete, completedCount, claimRewards, onPieceCollected, art, drawBoard, drawPieceGlyph };
})();

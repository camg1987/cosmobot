"use strict";
/* Validador de niveles: comprueba que cada sector es VIABLE (se puede terminar) y que sus datos no
   tienen errores ni defectos. No toca los datos originales: trabaja sobre copias.

   LevelValidator.validate(level)  → informe { tag, name, errors[], warnings[], infos[], reach }
   LevelValidator.validateAll()    → informes de todos los LEVELS (+ comprobaciones entre niveles)

   1. ESTRUCTURA: campos obligatorios, números finitos, tamaños > 0, tipos de enemigo / peligro /
      plataforma / modo conocidos, ids duplicados, piezas de hardware repetidas, compuertas sin Pilón,
      patrullas imposibles, elementos fuera del mundo, aparición dentro de un bloque...
   2. ALCANZABILIDAD (física real de CosmoBot, sin mejoras de la Armería): se construye el grafo de
      superficies transitables y, desde cada una, se simulan cientos de saltos y caídas con las mismas
      reglas que CosmoBotPlayer.update (aceleración, control aéreo, gravedad, láser plantar con su
      energía base, corrientes ascendentes, anillos de impulso del modo Shibuya, plataformas elásticas,
      móviles y temporales). Se marca qué superficies, piezas de hardware, Holo-Banderas y meta se
      alcanzan sin tocar pinchos ni caer al foso, y qué zonas son "trampas" (se llega pero no se
      puede salir ni avanzar).
      Sólo se simulan los niveles de física clásica (sin modo o modo "shibuya"); los modos que
      cambian la física (gravedad invertida, órbita, tren, 8-bits...) reciben sólo la parte 1.

   Uso: index.html?validate=1 (informe en pantalla + líneas "VALIDATE" en la consola) o, con
   ?debug=1, la tecla F10 sobre el sector actual (superficies alcanzables en verde, el resto en rojo). */

const LEVEL_VALIDATOR = {
  dt: 1 / 60,
  maxAirTime: 4.6,        // s máximos de una trayectoria (planeo completo incluido)
  playerW: 30,            // COSMO_SIZE (js/entities/player.js)
  playerH: 44,
  sampleStep: 40,         // separación de los puntos de despegue en el centro de una superficie
  edgeStep: 14,           // ...y cerca de sus bordes (donde nacen casi todos los saltos)
  edgeZone: 70,
  spawnSafeX: 190,        // ningún enemigo debería nacer tan cerca de CosmoBot
  spawnSafeY: 140
};

const LevelValidator = (() => {
  const C = LEVEL_VALIDATOR;
  const KNOWN_MODES = ["orbital", "magnet", "beat", "train", "mirror", "hub", "credits", "shibuya", "temple", "composite"];
  const SIM_MODES = { classic: true, shibuya: true };
  const KNOWN_KINDS = ["solid", "floating", "fragile", "moving", "neon", "gate", "beat", "wagon", "pushblock", "bouncy", "ice", "cargo"];
  const KNOWN_HAZARDS = ["plasma-spikes"];
  const GROUND_ENEMIES = { "crawler-01": true, "kamikaze-circuit": true, "spark-hopper": true, "shield-beetle": true, "prism-turret": true, "pylon-battery": true };

  const finite = (v) => typeof v === "number" && Number.isFinite(v);
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const tagOf = (level) => (level.secret ? "SΩ" : level.id === "hub" ? "HUB" : `S${String(level.id).padStart(2, "0")}`);

  function knownEnemyTypes() {
    return typeof ENEMY_FACTORIES !== "undefined" ? Object.keys(ENEMY_FACTORIES) : [];
  }

  /* ============================ 1. ESTRUCTURA ============================ */
  function checkStructure(level, R) {
    const err = (m) => R.errors.push(m);
    const warn = (m) => R.warnings.push(m);
    const W = level.worldWidth;
    const H = level.worldHeight || CANVAS_HEIGHT;
    // Torre: mundo mucho más alto que ancho (S05, S24, S29, S34...). Se recorre de abajo arriba.
    const vertical = H > CANVAS_HEIGHT * 2 && H > (W || 0) && !level.mode;

    for (const f of ["id", "name", "worldWidth", "pitY", "spawn", "goal", "platforms", "theme"]) {
      if (level[f] == null) err(`falta el campo obligatorio "${f}"`);
    }
    if (level.mode != null && !KNOWN_MODES.includes(level.mode)) err(`modo desconocido "${level.mode}"`);
    if (level.id !== "hub" && !level.shortName) warn("sin shortName (el Hub y los resúmenes lo muestran)");
    if (level.id !== "hub" && !level.objective && !level.secret && level.id > 5) R.infos.push("sin texto de objetivo (objective)");
    if (!finite(W) || W <= 0) err("worldWidth no válido");
    if (finite(level.pitY) && level.pitY < H - 10) warn(`pitY (${level.pitY}) está por encima del borde inferior del mundo (${H})`);
    if (level.theme) {
      for (const f of ["skyTop", "skyBottom", "platformTop", "platformBody", "platformTrim"]) {
        if (!level.theme[f]) warn(`tema sin color "${f}"`);
      }
    }

    // Plataformas
    const plats = level.platforms || [];
    let maxRight = 0;
    plats.forEach((p, i) => {
      const where = `plataforma #${i} (${p.x}, ${p.y})`;
      if (![p.x, p.y, p.w, p.h].every(finite)) return err(`${where}: coordenadas no numéricas`);
      if (p.w <= 0 || p.h <= 0) err(`${where}: tamaño ${p.w}×${p.h} no válido`);
      if (p.kind && !KNOWN_KINDS.includes(p.kind)) warn(`${where}: tipo "${p.kind}" desconocido`);
      if (p.kind === "moving") {
        if (!finite(p.range) || p.range <= 0) warn(`${where}: plataforma móvil sin "range"`);
        if (p.moveAxis !== "x" && p.moveAxis !== "y") warn(`${where}: plataforma móvil sin moveAxis x/y`);
      }
      if (p.kind === "neon" && (!(p.cycle > 0) || !(p.duty > 0 && p.duty < 1))) warn(`${where}: letrero de neón sin cycle/duty válidos`);
      if (p.kind === "gate") {
        const pylon = (level.enemies || []).some((e) => e.type === "pylon-battery" && e.gateId === p.gateId);
        if (!pylon) err(`${where}: compuerta gateId ${p.gateId} sin Batería Pilón que la abra`);
      }
      if (p.y + p.h > 0 && p.x + p.w > 0) maxRight = Math.max(maxRight, p.x + Math.min(p.w, 1e5));
    });
    // Plataformas idénticas duplicadas (error típico de copiar y pegar)
    const seen = new Set();
    for (const p of plats) {
      const k = `${p.x}|${p.y}|${p.w}|${p.h}|${p.kind}`;
      if (seen.has(k)) warn(`plataforma duplicada en (${p.x}, ${p.y}) ${p.w}×${p.h}`);
      seen.add(k);
    }

    // Aparición y meta
    const sp = level.spawn;
    if (sp && (!finite(sp.x) || !finite(sp.y))) err("spawn con coordenadas no numéricas");
    const g = level.goal;
    if (g && level.id !== "hub") { // el Hub no tiene meta (se sale por los portales)
      if (![g.x, g.y, g.w, g.h].every(finite)) err("meta con coordenadas no numéricas");
      else {
        if (finite(W) && (g.x < 0 || g.x + g.w > W + 40)) err(`la meta (x ${g.x}) está fuera del mundo (ancho ${W})`);
        if (level.id !== "hub" && finite(W) && g.x < W * 0.5 && !level.composite && !vertical) warn(`la meta (x ${g.x}) está en la primera mitad del mundo`);
        if (vertical && g.y > H * 0.5) warn(`la meta (y ${g.y}) está en la mitad inferior de una torre`);
      }
    }
    if (finite(W) && maxRight > W + 60 && level.id !== "hub") warn(`hay plataformas hasta x ${maxRight}, más allá de worldWidth ${W}`);

    // Peligros y barreras
    for (const hz of level.hazards || []) {
      if (!KNOWN_HAZARDS.includes(hz.type)) warn(`peligro de tipo desconocido "${hz.type}"`);
      if (![hz.x, hz.y, hz.w, hz.h].every(finite) || hz.w <= 0 || hz.h <= 0) err(`peligro en (${hz.x}, ${hz.y}) con tamaño no válido`);
      else {
        const base = { x: hz.x, y: hz.y + hz.h, w: hz.w, h: 6 };      // pinchos de suelo...
        const top = { x: hz.x, y: hz.y - 6, w: hz.w, h: 6 };           // ...o colgados del techo
        if (!plats.some((p) => p.kind !== "moving" && (overlap(base, p) || overlap(top, p)))) warn(`pinchos en (${hz.x}, ${hz.y}) flotando sin suelo ni techo que los sujete`);
      }
    }
    for (const b of level.laserBarriers || []) {
      if (!(b.cycle > 0)) warn(`barrera láser en x ${b.x} sin "cycle": usará 2 s por defecto`);
    }
    for (const s of level.airStreams || []) {
      if (![s.x, s.y, s.w, s.h].every(finite) || s.w <= 0 || s.h <= 0) err(`corriente ascendente en x ${s.x} con tamaño no válido`);
    }

    // Enemigos
    const types = knownEnemyTypes();
    (level.enemies || []).forEach((e, i) => {
      const where = `enemigo #${i} ${e.type} (x ${e.x})`;
      if (!e.type) return err(`enemigo #${i} sin tipo`);
      if (types.length && !types.includes(e.type)) err(`${where}: tipo desconocido (se crearía como crawler-01)`);
      if (!finite(e.x) || !finite(e.y)) return err(`${where}: coordenadas no numéricas`);
      if (finite(W) && (e.x < -60 || e.x > W + 60)) warn(`${where}: fuera del mundo`);
      if (e.minX != null && e.maxX != null && e.minX >= e.maxX) err(`${where}: patrulla con minX ${e.minX} ≥ maxX ${e.maxX}`);
      if (e.minX != null && e.maxX != null && (e.x < e.minX - 40 || e.x > e.maxX + 40)) warn(`${where}: nace fuera de su patrulla ${e.minX}-${e.maxX}`);
      if (sp && Math.abs(e.x - sp.x) < C.spawnSafeX && Math.abs(e.y - (sp.y + C.playerH)) < C.spawnSafeY + 60) {
        warn(`${where}: demasiado cerca de la aparición de CosmoBot`);
      }
      if (GROUND_ENEMIES[e.type] && e.mount !== "ceiling" && finite(e.y)) {
        const feet = { x: e.x, y: e.y, w: 30, h: 4 };
        if (!plats.some((p) => overlap(feet, p) || (Math.abs(p.y - e.y) <= 2 && e.x + 30 > p.x && e.x < p.x + p.w))) {
          warn(`${where}: enemigo terrestre sin suelo bajo sus pies (y ${e.y})`);
        }
      }
    });

    // Hardware
    const hwTypes = typeof HARDWARE_TYPES !== "undefined" ? Object.keys(HARDWARE_TYPES) : ["chip", "stick", "memory"];
    const hwSeen = new Set();
    for (const hw of level.hardware || []) {
      if (!hwTypes.includes(hw.type)) err(`pieza de hardware de tipo desconocido "${hw.type}"`);
      if (hwSeen.has(hw.type)) err(`pieza de hardware "${hw.type}" repetida (sólo cuenta una por sector)`);
      hwSeen.add(hw.type);
      if (!finite(hw.x) || !finite(hw.y)) err(`pieza "${hw.type}" con coordenadas no numéricas`);
      else if (finite(W) && (hw.x < 0 || hw.x > W)) err(`pieza "${hw.type}" fuera del mundo (x ${hw.x})`);
      else {
        const box = { x: hw.x - 1, y: hw.y - 1, w: 2, h: 2 }; // el centro de la pieza (rozar un bloque es válido)
        if (plats.some((p) => p.kind !== "moving" && p.kind !== "neon" && p.kind !== "gate" && overlap(box, p))) {
          err(`pieza "${hw.type}" en (${hw.x}, ${hw.y}) metida dentro de un bloque`);
        }
      }
    }

    // Holo-Banderas (en las torres el recorrido va de abajo arriba: se ordenan por altura)
    let lastX = -Infinity;
    let lastY = Infinity;
    for (const cp of level.checkpoints || []) {
      if (!finite(cp.x) || !finite(cp.y)) err("Holo-Bandera con coordenadas no numéricas");
      if (vertical) {
        if (cp.y >= lastY) warn(`Holo-Bandera en y ${cp.y} fuera de orden (torre)`);
        lastY = cp.y;
        if (g && cp.y <= g.y) warn(`Holo-Bandera en y ${cp.y} por encima de la meta`);
        continue;
      }
      if (cp.x <= lastX) warn(`Holo-Bandera en x ${cp.x} fuera de orden`);
      lastX = cp.x;
      if (g && cp.x >= g.x) warn(`Holo-Bandera en x ${cp.x} después de la meta`);
    }
    for (const h of level.hints || []) {
      if (!h.title || !h.text) warn(`pista en x ${h.x} sin título o texto`);
      if (finite(W) && (h.x < 0 || h.x > W)) warn(`pista "${h.title}" fuera del mundo`);
    }

    // Enemigos dentro de bloques / patrullas recortadas (auditoría de SpawnSafety)
    if (typeof SpawnSafety !== "undefined" && level.platforms && level.enemies) {
      let headroom = 0;
      for (const it of SpawnSafety.audit([level])) {
        if (it.kind === "enemy-embedded") R.warnings.push(`(se corrige al cargar) ${it.msg}`);
        else if (it.kind === "patrol-clamped") R.infos.push(`patrulla ajustada: ${it.msg}`);
        else headroom++;
      }
      if (headroom) R.infos.push(`${headroom} superficie(s) con poco margen vertical (ver ?audit=1)`);
    }
  }

  /* ============================ 2. ALCANZABILIDAD ============================ */

  /* Rejilla espacial por columnas de 128 px para no comprobar todos los bloques en cada paso */
  function makeGrid(list) {
    const cell = 128;
    const cols = new Map();
    for (const b of list) {
      const c0 = Math.floor(b.x / cell);
      const c1 = Math.floor((b.x + b.w) / cell);
      for (let c = c0; c <= c1; c++) {
        if (!cols.has(c)) cols.set(c, []);
        cols.get(c).push(b);
      }
    }
    const empty = [];
    return {
      near(x0, x1) {
        const c0 = Math.floor(x0 / cell);
        const c1 = Math.floor(x1 / cell);
        if (c0 === c1) return cols.get(c0) || empty;
        const out = new Set();
        for (let c = c0; c <= c1; c++) for (const b of cols.get(c) || empty) out.add(b);
        return out;
      }
    };
  }

  /* Prepara la geometría de simulación del nivel */
  function buildWorld(level) {
    const plats = createPlatformsForLevel(level);
    const pylonGates = new Set((level.enemies || []).filter((e) => e.type === "pylon-battery").map((e) => e.gateId));
    const solids = [];   // bloques que chocan por todos los lados
    const oneWay = [];   // sólo se aterriza encima (móviles en varias posiciones, neones temporales)
    let movingGroup = 0;
    for (const p of plats) {
      if (p.kind === "gate" && pylonGates.has(p.gateId)) continue; // se abre al destruir su Pilón
      if (p.kind === "moving") {
        movingGroup++;
        for (const f of [0, 0.5, 1]) {
          const dx = p.moveAxis === "y" ? 0 : f * (p.range || 0);
          const dy = p.moveAxis === "y" ? f * (p.range || 0) : 0;
          oneWay.push({ x: p.x + dx, y: p.y + dy, w: p.w, h: p.h, group: movingGroup, src: p });
        }
      } else if (p.kind === "neon") {
        oneWay.push({ x: p.x, y: p.y, w: p.w, h: p.h, src: p });
      } else {
        solids.push({ x: p.x, y: p.y, w: p.w, h: p.h, bounce: p.bounce || 0, src: p });
      }
    }
    const hazards = (level.hazards || []).map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h }));
    const streams = level.airStreams || [];
    const pads = (level.mode === "shibuya" && level.shibuya && level.shibuya.boostPads) || [];
    const sh = level.mode === "shibuya" ? level.shibuya : null;
    const pitY = level.pitY;
    const pit = sh ? (x, y) => y > pitY || (x > sh.act2X && y > sh.act2PitY) : (x, y) => y > pitY;
    return { solids, oneWay, hazards, streams, pads, pit, gridS: makeGrid(solids), gridO: makeGrid(oneWay), gridH: makeGrid(hazards) };
  }

  /* Superficies transitables (en coordenadas de la x izquierda de CosmoBot): une las caras superiores
     contiguas a la misma altura y las corta donde un bloque o unos pinchos ocupan el hueco del cuerpo */
  function buildSegments(world) {
    const PW = C.playerW;
    const PH = C.playerH;
    const segs = [];
    const blockersFor = (y, x0, x1, self) => {
      const out = [];
      for (const b of world.solids) {
        if (b === self || b.bounce) continue;
        if (b.y < y && b.y + b.h > y - PH && b.x < x1 + PW && b.x + b.w > x0) out.push([b.x - PW, b.x + b.w]);
      }
      for (const h of world.hazards) {
        if (h.y < y && h.y + h.h > y - PH && h.x < x1 + PW && h.x + h.w > x0) out.push([h.x - PW, h.x + h.w]);
      }
      return out;
    };
    const cut = (y, ranges, extra) => {
      for (const [a, b] of ranges) {
        let parts = [[a, b]];
        for (const [ba, bb] of blockersFor(y, a, b, extra && extra.self)) {
          const next = [];
          for (const [pa, pb] of parts) {
            if (bb <= pa || ba >= pb) { next.push([pa, pb]); continue; }
            if (ba > pa) next.push([pa, ba]);
            if (bb < pb) next.push([bb, pb]);
          }
          parts = next;
        }
        for (const [pa, pb] of parts) {
          if (pb - pa >= 2) segs.push(Object.assign({ id: segs.length, y, x0: pa, x1: pb }, extra || {}));
        }
      }
    };
    // Bloques estáticos: agrupa por altura y une rangos contiguos
    const byY = new Map();
    for (const b of world.solids) {
      if (b.bounce) continue; // los elásticos no dejan quedarse quieto: se rebota
      if (!byY.has(b.y)) byY.set(b.y, []);
      byY.get(b.y).push([b.x - PW + 1, b.x + b.w - 1]);
    }
    for (const [y, list] of byY) {
      list.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const r of list) {
        const last = merged[merged.length - 1];
        if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
        else merged.push([r[0], r[1]]);
      }
      cut(y, merged);
    }
    // Una superficie por cada posición de muestra de las plataformas móviles y por cada neón
    for (const o of world.oneWay) cut(o.y, [[o.x - PW + 1, o.x + o.w - 1]], { group: o.group || 0 });
    return segs;
  }

  function findSegment(segs, y, x) {
    let best = null;
    for (const s of segs) {
      if (Math.abs(s.y - y) > 0.5) continue;
      if (x >= s.x0 - 0.5 && x <= s.x1 + 0.5) return s;
      const d = x < s.x0 ? s.x0 - x : x - s.x1;
      if (d < 31 && (!best || d < best.d)) best = { s, d };
    }
    return best ? best.s : null;
  }

  /* Perfiles de pulsación del salto (t = s desde el despegue). El láser plantar se activa mientras se
     mantiene pulsado: desde los 0,24 s si nunca se soltó, o en cuanto se vuelve a pulsar. */
  const HOLD = {
    none: () => false,
    full: () => true,
    apex: (t) => t >= 0.36,
    late: (t) => t >= 0.62,
    short: (t) => t < 0.9,
    mid: (t) => t < 1.5
  };
  const JUMP_HOLDS = ["none", "full", "apex", "late", "short", "mid"];
  const DROP_HOLDS = ["none", "full", "late", "short"];

  /* Una trayectoria en el aire con las reglas de CosmoBotPlayer.update. Devuelve
     { seg, dead, hit } y anota en `items` lo que toca por el camino. */
  function simulate(world, segs, st, items) {
    const dt = C.dt;
    const PW = C.playerW;
    const PH = C.playerH;
    let { x, y, vx, vy, input, hold } = st;
    const switchAt = st.switchAt || 0; // > 0: a los switchAt s se invierte la dirección (entrar y salir de una corriente)
    let clock = 0;
    let t = 0;
    let energy = PHYSICS.hoverEnergyMax;
    let depleted = false;
    let released = !HOLD[hold](0);
    const usedPads = new Set();
    const maxV = PHYSICS.maxSpeedX;
    let mask = 0;
    for (let step = 0; t < C.maxAirTime && step < 900; step++, t += dt) {
      // Horizontal (en el aire: control aéreo 0,85 y frenado 0,45)
      clock += dt;
      if (switchAt && clock >= switchAt && clock < switchAt + dt) input = -input;
      if (input) {
        vx += input * PHYSICS.moveAccel * PHYSICS.airControl * dt;
        if (vx > maxV) vx = maxV;
        else if (vx < -maxV) vx = -maxV;
      } else {
        const dec = PHYSICS.moveDecel * 0.45 * dt;
        vx = Math.abs(vx) <= dec ? 0 : vx - Math.sign(vx) * dec;
      }
      const held = HOLD[hold](t);
      if (!held) released = true;
      // Corriente ascendente
      let stream = null;
      for (const s of world.streams) {
        if (x < s.x + s.w && x + PW > s.x && y < s.y + s.h && y + PH > s.y) { stream = s; break; }
      }
      let hovering = held && !depleted && energy > 0 && (vy >= -25 || released || t > 0.24);
      if (hovering && !stream) {
        energy -= PHYSICS.hoverDrainPerSec * dt;
        if (energy <= 0) { hovering = false; depleted = true; }
      }
      if (stream) depleted = false;
      if (stream) vy = Math.max(-(stream.liftSpeed || 430), vy - 2600 * dt);
      else if (hovering) {
        if (vy > PHYSICS.hoverMaxFallSpeed) vy = Math.max(PHYSICS.hoverMaxFallSpeed, vy - 2400 * dt);
        else vy += PHYSICS.gravity * 0.12 * dt;
      } else {
        vy = Math.min(vy + PHYSICS.gravity * dt, 760);
      }

      // Eje X
      x += vx * dt;
      if (x < 0) { x = 0; vx = 0; }
      for (const b of world.gridS.near(x - 4, x + PW + 4)) {
        if (x < b.x + b.w && x + PW > b.x && y < b.y + b.h && y + PH > b.y) {
          if (vx > 0) x = b.x - PW;
          else if (vx < 0) x = b.x + b.w;
          vx = 0;
        }
      }
      // Eje Y
      const prevBottom = y + PH;
      y += vy * dt;
      let landed = null;
      for (const b of world.gridS.near(x - 4, x + PW + 4)) {
        if (x < b.x + b.w && x + PW > b.x && y < b.y + b.h && y + PH > b.y) {
          if (vy >= 0) { y = b.y - PH; vy = 0; landed = b; }
          else { y = b.y + b.h; vy = 0; }
        }
      }
      if (!landed && vy >= 0) {
        for (const o of world.gridO.near(x - 4, x + PW + 4)) {
          if (prevBottom <= o.y + 0.5 && y + PH > o.y && x < o.x + o.w && x + PW > o.x) { y = o.y - PH; vy = 0; landed = o; break; }
        }
      }
      // Anillos de impulso (modo Shibuya)
      if (world.pads.length) {
        const cx = x + PW / 2;
        const cy = y + PH / 2;
        for (let k = 0; k < world.pads.length; k++) {
          const pad = world.pads[k];
          if (usedPads.has(k)) continue;
          if (Math.hypot(cx - pad.x, cy - pad.y) < (pad.r || 30) + 14) {
            usedPads.add(k);
            vy = -(pad.power || 760);
            if (pad.push) vx = pad.push;
            energy = PHYSICS.hoverEnergyMax;
            depleted = false;
            released = false;
            t = 0;
            landed = null;
          }
        }
      }
      // Pinchos y foso
      for (const h of world.gridH.near(x, x + PW)) {
        if (x < h.x + h.w && x + PW > h.x && y < h.y + h.h && y + PH > h.y) return { dead: "hazard", mask };
      }
      if (world.pit(x, y)) return { dead: "pit", mask };
      // Objetos (meta, hardware, banderas) tocados en el aire: bit k = items.list[k]
      const L = items.list;
      for (let k = 0; k < L.length; k++) {
        const it = L[k];
        if (x < it.x + it.w && x + PW > it.x && y < it.y + it.h && y + PH > it.y) mask |= 1 << k;
      }
      if (landed) {
        if (landed.bounce) {
          vy = -landed.bounce;
          released = false;
          t = 0;
          continue;
        }
        const seg = findSegment(segs, landed.y, x);
        if (seg) return { seg, mask };
        return { dead: "edge", mask };
      }
    }
    return { dead: "timeout", mask };
  }

  function takeoffPoints(seg) {
    const pts = new Set([seg.x0, seg.x1]);
    const len = seg.x1 - seg.x0;
    for (let d = C.edgeStep; d < Math.min(C.edgeZone, len); d += C.edgeStep) {
      pts.add(seg.x0 + d);
      pts.add(seg.x1 - d);
    }
    for (let x = seg.x0 + C.edgeZone; x < seg.x1 - C.edgeZone; x += C.sampleStep) pts.add(x);
    return [...pts];
  }

  function reachability(level, R) {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const world = buildWorld(level);
    const segs = buildSegments(world);
    const PW = C.playerW;
    const PH = C.playerH;
    const maxV = PHYSICS.maxSpeedX;

    // Objetos que hay que alcanzar
    const items = { list: [], pending: 0 };
    const addItem = (kind, label, box, required) => { items.list.push({ kind, label, required, reached: false, ...box }); items.pending++; };
    const g = level.goal;
    addItem("goal", "meta", { x: g.x, y: g.y - g.h, w: g.w, h: g.h }, true);
    for (const hw of level.hardware || []) addItem("hardware", `pieza "${hw.type}" (${hw.x}, ${hw.y})`, { x: hw.x - 12, y: hw.y - 12, w: 24, h: 24 }, false);
    for (const cp of level.checkpoints || []) {
      const box = cp.anyY ? { x: cp.x, y: -1e5, w: 1e5, h: 2e5 } : { x: cp.x - 36, y: cp.y - 210, w: 120, h: 220 };
      addItem("checkpoint", `Holo-Bandera x ${cp.x}`, box, false);
    }
    const toGoal = new Set();   // superficies desde las que se toca la meta (de pie o en un salto)
    const applyMask = (mask, seg) => {
      if (!mask) return;
      items.list.forEach((it, k) => {
        if (!(mask & (1 << k))) return;
        it.reached = true;
        if (it.kind === "goal" && seg) toGoal.add(seg.id);
      });
    };
    const touchStanding = (seg) => {
      const box = { x: seg.x0, y: seg.y - PH, w: seg.x1 - seg.x0 + PW, h: PH };
      let mask = 0;
      items.list.forEach((it, k) => { if (overlap(box, it)) mask |= 1 << k; });
      applyMask(mask, seg);
    };

    // Aparición: caída libre desde el spawn
    const sp = level.spawn;
    const spawnBox = { x: sp.x, y: sp.y, w: PW, h: PH };
    if (world.solids.some((b) => overlap(spawnBox, b))) R.errors.push(`CosmoBot aparece dentro de un bloque en (${sp.x}, ${sp.y})`);
    const first = simulate(world, segs, { x: sp.x, y: sp.y, vx: 0, vy: 0, input: 0, hold: "none" }, items);
    applyMask(first.mask, first.seg);
    if (!first.seg) {
      R.errors.push(`desde la aparición (${sp.x}, ${sp.y}) CosmoBot cae al vacío o a unos pinchos (${first.dead})`);
      return null;
    }

    // BFS sobre superficies
    const edges = new Map();  // id → Set(id)
    const canDie = new Set();
    const reached = new Set([first.seg.id]);
    const queue = [first.seg];
    const link = (a, b) => {
      if (!edges.has(a.id)) edges.set(a.id, new Set());
      edges.get(a.id).add(b.id);
      if (!reached.has(b.id)) { reached.add(b.id); queue.push(b); }
    };
    let sims = 0;
    while (queue.length) {
      const seg = queue.shift();
      touchStanding(seg);
      // Las posiciones de una misma plataforma móvil están conectadas (se viaja encima)
      if (seg.group) for (const o of segs) if (o.group === seg.group && o !== seg) link(seg, o);
      const y0 = seg.y - PH;
      const tryRun = (st) => {
        sims++;
        const r = simulate(world, segs, st, items);
        applyMask(r.mask, seg);
        if (r.seg) { if (r.seg !== seg) link(seg, r.seg); }
        else if (r.dead === "pit") canDie.add(seg.id);
      };
      for (const x of takeoffPoints(seg)) {
        for (const d of [1, -1]) {
          for (const hold of JUMP_HOLDS) {
            tryRun({ x, y: y0, vx: maxV * d, vy: PHYSICS.jumpVelocity, input: d, hold });   // carrerilla
            tryRun({ x, y: y0, vx: 0, vy: PHYSICS.jumpVelocity, input: d, hold });          // parado
            tryRun({ x, y: y0, vx: maxV * d, vy: PHYSICS.jumpVelocity, input: 0, hold });   // corto
          }
          tryRun({ x, y: y0, vx: 110 * d, vy: PHYSICS.jumpVelocity, input: 0, hold: "none" });
          // Cambio de dirección en el aire (p. ej. entrar en una corriente y salir por el otro lado)
          for (const switchAt of [0.3, 0.7, 1.2, 1.7]) {
            tryRun({ x, y: y0, vx: maxV * d, vy: PHYSICS.jumpVelocity, input: d, hold: "none", switchAt });
            tryRun({ x, y: y0, vx: maxV * d, vy: PHYSICS.jumpVelocity, input: d, hold: "full", switchAt });
          }
        }
        tryRun({ x, y: y0, vx: 0, vy: PHYSICS.jumpVelocity, input: 0, hold: "full" });       // vertical
        tryRun({ x, y: y0, vx: 0, vy: PHYSICS.jumpVelocity, input: 0, hold: "none" });
      }
      // Dejarse caer por los bordes
      for (const [x, d] of [[seg.x0 - 1, -1], [seg.x1 + 1, 1]]) {
        for (const hold of DROP_HOLDS) {
          tryRun({ x, y: y0, vx: maxV * d, vy: 0, input: d, hold });
          tryRun({ x, y: y0, vx: 60 * d, vy: 0, input: 0, hold });
        }
      }
    }

    // ¿Desde qué superficies se puede llegar a la meta? (alcanzabilidad inversa)
    const goalItem = items.list[0];
    for (let changed = true; changed; ) {
      changed = false;
      for (const [a, set] of edges) {
        if (toGoal.has(a)) continue;
        for (const b of set) if (toGoal.has(b)) { toGoal.add(a); changed = true; break; }
      }
    }

    const ms = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0);
    const out = { segs, reached, toGoal, items: items.list, sims, ms, canDie };

    if (!goalItem.reached) R.errors.push("la META no se puede alcanzar desde la aparición (física base, sin mejoras)");
    for (const it of items.list) {
      if (it.kind === "hardware" && !it.reached) R.warnings.push(`${it.label} no alcanzable con la física base`);
      if (it.kind === "checkpoint" && !it.reached) R.warnings.push(`${it.label} no alcanzable`);
    }
    // Trampas: superficies alcanzables desde las que no se llega a la meta ni se puede caer al foso
    if (goalItem.reached) {
      const traps = segs.filter((s) => reached.has(s.id) && !toGoal.has(s.id) && !canDie.has(s.id) && !s.group);
      for (const s of traps.slice(0, 6)) R.warnings.push(`posible trampa: desde la superficie y ${s.y} (x ${Math.round(s.x0)}-${Math.round(s.x1 + PW)}) no se puede volver ni avanzar`);
      if (traps.length > 6) R.warnings.push(`… y ${traps.length - 6} posibles trampas más`);
    }
    const unreached = segs.filter((s) => !reached.has(s.id) && !s.group && s.x1 - s.x0 > 40);
    if (unreached.length) R.infos.push(`${unreached.length} superficie(s) inalcanzables (decorado o rutas que requieren mejoras)`);
    R.infos.push(`alcanzabilidad: ${reached.size}/${segs.length} superficies · ${sims} trayectorias · ${ms} ms`);
    return out;
  }

  /* ============================ API ============================ */
  function validate(level, opts = {}) {
    const R = { tag: tagOf(level), name: level.shortName || level.name || "?", errors: [], warnings: [], infos: [], reach: null, simulated: false };
    try {
      checkStructure(level, R);
      const modeKey = level.mode || "classic";
      if (opts.reach !== false && SIM_MODES[modeKey] && level.platforms && level.goal && level.spawn && level.id !== "hub") {
        R.reach = reachability(level, R);
        R.simulated = true;
      } else if (level.id !== "hub") {
        R.infos.push(`modo "${modeKey}": física especial, sólo se comprueba la estructura`);
      }
    } catch (err) {
      R.errors.push(`el validador falló: ${err.message}`);
    }
    R.ok = R.errors.length === 0;
    return R;
  }

  /* Comprobaciones entre niveles (ids, campaña, Hub) */
  function crossChecks() {
    const R = { tag: "ALL", name: "Campaña", errors: [], warnings: [], infos: [], reach: null, simulated: false };
    const ids = new Map();
    LEVELS.forEach((lv, i) => {
      if (ids.has(lv.id)) R.errors.push(`id ${lv.id} repetido (índices ${ids.get(lv.id)} y ${i}): los récords y el progreso se mezclarían`);
      ids.set(lv.id, i);
    });
    const n = CAMPAIGN_LENGTH();
    LEVELS.forEach((lv, i) => {
      if (i < n && lv.id !== i + 1) R.warnings.push(`el sector en la posición ${i} tiene id ${lv.id} (se esperaba ${i + 1}: la etiqueta S${String(i + 1).padStart(2, "0")} no coincidiría)`);
      if (i >= n && !lv.secret) R.errors.push(`"${lv.shortName}" está detrás del sector secreto: no forma parte de la campaña`);
    });
    if (typeof HUB_LEVEL !== "undefined") {
      const portals = HUB_LEVEL.portals || [];
      const portalTag = (p) => (p.credits ? "CRÉDITOS" : tagOf(LEVELS[p.level]));
      if (!portals.some((p) => p.credits)) R.errors.push("el Hub no tiene portal de créditos");
      for (let i = 0; i < LEVELS.length; i++) {
        if (!portals.some((p) => p.level === i)) R.errors.push(`el Hub no tiene portal para ${tagOf(LEVELS[i])} ${LEVELS[i].shortName}`);
      }
      const sorted = [...portals].sort((a, b) => a.x - b.x);
      for (let k = 1; k < sorted.length; k++) {
        const a = sorted[k - 1];
        const b = sorted[k];
        if (a.y === b.y && b.x < a.x + a.w + 20) R.errors.push(`portales del Hub solapados (${portalTag(a)} y ${portalTag(b)})`);
      }
      for (const p of portals) if (p.x + p.w > HUB_LEVEL.worldWidth) R.errors.push(`portal de ${portalTag(p)} fuera del Hub`);
    }
    R.infos.push(`${n} sectores de campaña + ${LEVELS.length - n} secreto(s)`);
    R.ok = R.errors.length === 0;
    return R;
  }

  function validateAll(opts) {
    const reports = LEVELS.map((lv) => validate(lv, opts));
    if (typeof HUB_LEVEL !== "undefined") reports.push(validate(HUB_LEVEL, opts));
    reports.push(crossChecks());
    return reports;
  }

  /* Líneas de texto (consola / pruebas headless) */
  function format(reports) {
    const lines = [];
    let e = 0;
    let w = 0;
    for (const r of reports) {
      e += r.errors.length;
      w += r.warnings.length;
      lines.push(`VALIDATE ${r.tag} ${r.ok ? "OK " : "ERR"} ${r.name} · ${r.errors.length} errores · ${r.warnings.length} avisos${r.simulated ? "" : " · (sin simulación)"}`);
      for (const m of r.errors) lines.push(`VALIDATE ${r.tag}   ✗ ${m}`);
      for (const m of r.warnings) lines.push(`VALIDATE ${r.tag}   ⚠ ${m}`);
      for (const m of r.infos) lines.push(`VALIDATE ${r.tag}   · ${m}`);
    }
    lines.push(`VALIDATE done:${e} errors ${w} warnings`);
    return { lines, errors: e, warnings: w };
  }

  return { validate, validateAll, crossChecks, format, simulateForTest: simulate, buildWorld, buildSegments };
})();

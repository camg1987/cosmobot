"use strict";
/* Récords por sector, rango S/A/B/C, logros e hitos de hardware.

   · Records.evaluate(level, run) calcula la puntuación del intento (tiempo frente al tiempo de
     referencia, enemigos, impactos recibidos y hardware) y su rango.
   · Records.submit(save, level, run) guarda el mejor tiempo / rango y dice qué se ha batido.
   · ACHIEVEMENTS: lista de logros; Achievements.check(engine, ctx) concede los que se cumplan
     (con aviso en pantalla y recompensa: skins de la Armería).
   · HARDWARE_MILESTONES: recompensas por piezas de hardware reunidas (incluido el Sector Ω).

   Sólo se consulta LEVELS al llamar a las funciones: puede cargarse antes que los niveles. */

const RANKS = ["S", "A", "B", "C"];
const RANK_COLORS = { S: "#FACC15", A: "#4ADE80", B: "#38BDF8", C: "#CBD5E1" };

const Records = {
  /* Tiempo de referencia (s): se puede fijar con level.parTime; si no, se estima por el tamaño */
  parTime(level) {
    if (level.parTime) return level.parTime;
    const size = (level.worldWidth || 3000) + (level.worldHeight ? level.worldHeight * 1.2 : 0);
    const boss = level.composite && level.composite.boss ? 90 : 0;
    return Math.round(size / 170 + 20 + boss);
  },

  /* run: { time, hits, defeated, total, hwGot, hwTotal } → { score, rank, parts } */
  evaluate(level, run) {
    const par = this.parTime(level);
    const ratio = run.time / par;
    const timePts = ratio <= 1 ? 30 : ratio <= 1.6 ? 22 : ratio <= 2.5 ? 14 : 6;
    const killPts = run.total > 0 ? Math.round(30 * (run.defeated / run.total)) : 30;
    const hitPts = Math.max(0, 25 - run.hits * 8);
    const hwPts = run.hwTotal > 0 ? Math.round(15 * (run.hwGot / run.hwTotal)) : 15;
    const score = timePts + killPts + hitPts + hwPts;
    const rank = score >= 88 ? "S" : score >= 72 ? "A" : score >= 52 ? "B" : "C";
    return { score, rank, par, parts: { timePts, killPts, hitPts, hwPts } };
  },

  get(save, level) {
    return (save.records && save.records[String(level.id)]) || null;
  },

  /* Devuelve { record, newTime, newRank, prevTime, prevRank } */
  submit(save, level, run, rank) {
    if (!save.records) save.records = {};
    const key = String(level.id);
    const prev = save.records[key] || { time: 0, rank: "", hw: 0, clears: 0, bits: 0, noHit: false };
    const rec = Object.assign({}, prev);
    rec.clears = (prev.clears || 0) + 1;
    const newTime = !prev.time || run.time < prev.time;
    if (newTime) rec.time = Math.round(run.time * 100) / 100;
    const newRank = !prev.rank || RANKS.indexOf(rank) < RANKS.indexOf(prev.rank);
    if (newRank) rec.rank = rank;
    rec.hw = Math.max(prev.hw || 0, run.hwGot || 0);
    rec.bits = Math.max(prev.bits || 0, run.bits || 0);
    rec.noHit = Boolean(prev.noHit || run.hits === 0);
    save.records[key] = rec;
    return { record: rec, newTime: newTime && Boolean(prev.time), firstTime: !prev.time, newRank: newRank && Boolean(prev.rank), prevTime: prev.time, prevRank: prev.rank };
  },

  countRank(save, rank) {
    return Object.values(save.records || {}).filter((r) => r.rank === rank).length;
  }
};

/* Tiempo en formato m:ss.cc */
function formatTime(t) {
  if (!(t >= 0)) return "--:--";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(2)}`;
}

/* Total de piezas de hardware de la campaña */
function totalHardware() {
  return LEVELS.reduce((n, lv) => n + (lv.hardware ? lv.hardware.length : 0), 0);
}

/* Sectores de la campaña completados entre los índices [a, b] (incluidos) */
function campaignRangeDone(save, a, b) {
  for (let i = a; i <= b && i < LEVELS.length; i++) if (!Progression.isCompleted(save, i)) return false;
  return true;
}

/* ctx (opcional): { event: "clear", level, run, rank, critical, assisted } u otros eventos */
const ACHIEVEMENTS = [
  { id: "tutorial", icon: "🎓", name: "Calibrado", desc: "Completa el tutorial del Sector 01.", check: (s) => s.tutorialDone },
  { id: "first_clear", icon: "🚀", name: "Primer Enlace", desc: "Completa tu primer sector.", check: (s) => s.completedLevels.length >= 1 },
  { id: "orbital_wing", icon: "🛰", name: "Ala Orbital", desc: "Completa los sectores S01–S10.", check: (s) => campaignRangeDone(s, 0, 9) },
  { id: "neotokyo", icon: "🌸", name: "Ronin de Neón", desc: "Completa los sectores S11–S15. Recompensa: skin Sakura Neón.", check: (s) => campaignRangeDone(s, 10, 14) },
  { id: "singularity_wing", icon: "🌀", name: "Más allá del Horizonte", desc: "Completa los sectores S21–S30.", check: (s) => campaignRangeDone(s, 20, 29) },
  { id: "eclipse_wing", icon: "🌘", name: "Tras el Eclipse", desc: "Completa los sectores S31–S40.", check: (s) => campaignRangeDone(s, 30, 39) },
  { id: "genesis_wing", icon: "🌌", name: "Génesis", desc: "Completa los sectores S41–S50.", check: (s) => campaignRangeDone(s, 40, 49) },
  { id: "springs", icon: "🦘", name: "Resorte Humano", desc: "Completa la Forja de Resortes (S32) sin recibir ningún impacto.", check: (s, c) => c && c.event === "clear" && c.level && c.level.id === 32 && c.run.hits === 0 },
  { id: "campaign", icon: "🏁", name: "Hyper Circuit", desc: "Completa los 50 sectores de la campaña (S01–S50).", check: (s) => campaignRangeDone(s, 0, CAMPAIGN_LENGTH() - 1) },
  { id: "untouchable", icon: "🛡", name: "Intocable", desc: "Completa un sector sin recibir ningún impacto. Recompensa: skin Aurora Polar.", check: (s, c) => c && c.event === "clear" && c.run.hits === 0 },
  { id: "rank_s", icon: "⭐", name: "Rango S", desc: "Consigue el rango S en un sector.", check: (s) => Records.countRank(s, "S") >= 1 },
  { id: "rank_s5", icon: "🌟", name: "Perfeccionista", desc: "Consigue el rango S en 5 sectores.", check: (s) => Records.countRank(s, "S") >= 5 },
  { id: "critical", icon: "💀", name: "Núcleo Crítico", desc: "Completa un sector en Modo 1 Vida.", check: (s, c) => c && c.event === "clear" && c.critical },
  { id: "record", icon: "⏱", name: "Superación", desc: "Bate tu propio récord de tiempo en un sector.", check: (s, c) => c && c.event === "clear" && c.newTime },
  { id: "pacifist", icon: "🕊", name: "Pacifista", desc: "Completa un sector con enemigos sin eliminar a ninguno.", check: (s, c) => c && c.event === "clear" && c.run.total >= 3 && c.run.defeated === 0 },
  { id: "exterminator", icon: "💥", name: "Exterminador", desc: "Elimina a todos los enemigos de un sector (mínimo 8).", check: (s, c) => c && c.event === "clear" && c.run.total >= 8 && c.run.defeated >= c.run.total },
  { id: "kills", icon: "🔧", name: "Chatarra Andante", desc: "Elimina 500 enemigos en total.", check: (s) => s.stats.kills >= 500 },
  { id: "stomps", icon: "👟", name: "Pisotón Experto", desc: "Derrota a 50 enemigos de un pisotón.", check: (s) => s.stats.stomps >= 50 },
  { id: "bits", icon: "◈", name: "Magnate de Datos", desc: "Gana 10.000 Data-Bits en total.", check: (s) => s.stats.bits >= 10000 },
  { id: "scavenger", icon: "🔍", name: "Buscador", desc: "Reúne 15 piezas de hardware.", check: (s) => countHardware(s) >= 15 },
  { id: "collector", icon: "🧩", name: "Chatarrero", desc: "Reúne todas las piezas de hardware. Recompensa: skin Glitch Violeta.", check: (s) => countHardware(s) >= totalHardware() },
  { id: "puzzle_first", icon: "🧩", name: "Primer Puzle", desc: "Completa un Holo-Puzle (las 9 piezas de sus 3 sectores).", check: (s) => Puzzles.completedCount(s) >= 1 },
  { id: "puzzle_half", icon: "🖼", name: "Media Galería", desc: "Completa 8 Holo-Puzles.", check: (s) => Puzzles.completedCount(s) >= 8 },
  { id: "puzzle_all", icon: "🎨", name: "Galería Completa", desc: "Completa los 15 Holo-Puzles (S06-S50) y revela el Gran Mural.", check: (s) => Puzzles.completedCount(s) >= PUZZLES.length },
  { id: "credits", icon: "🎬", name: "Hasta la Próxima", desc: "Recorre los créditos finales hasta el FIN.", check: (s) => (s.stats.credits || 0) >= 1 },
  { id: "giga", icon: "巨", name: "Kaiju", desc: "Activa la Giga-Transformación.", check: (s) => s.stats.giga >= 1 },
  { id: "daily", icon: "📅", name: "Rutina Diaria", desc: "Completa un Reto Diario.", check: (s) => Boolean(s.daily.last) },
  { id: "daily_streak", icon: "🔥", name: "Constancia", desc: "Completa el Reto Diario 3 días seguidos.", check: (s) => s.daily.streak >= 3 },
  { id: "bossrush", icon: "👹", name: "Cazajefes", desc: "Completa el Maratón de Jefes.", check: (s) => s.bossRushBest > 0 },
  { id: "secret_clear", icon: "Ω", name: "Archivista", desc: "Completa el Sector Ω secreto. Recompensa: skin Prototipo Ω.", check: (s) => (s.completedLevels || []).includes(SECRET_LEVEL_ID) }
];

const Achievements = {
  byId(id) {
    return ACHIEVEMENTS.find((a) => a.id === id) || null;
  },

  has(save, id) {
    return Boolean(save.achievements && save.achievements[id]);
  },

  count(save) {
    return ACHIEVEMENTS.filter((a) => this.has(save, a.id)).length;
  },

  /* Concede los logros cumplidos. Devuelve la lista de logros nuevos. */
  check(engine, ctx = null) {
    const save = engine.saveData;
    if (!save.achievements) save.achievements = {};
    const gained = [];
    for (const a of ACHIEVEMENTS) {
      if (this.has(save, a.id)) continue;
      let ok = false;
      try {
        ok = Boolean(a.check(save, ctx));
      } catch (_) {
        ok = false;
      }
      if (!ok) continue;
      save.achievements[a.id] = new Date().toISOString();
      gained.push(a);
      // Recompensa: skins ligadas a este logro
      for (const skin of Object.values(SKINS)) {
        if (skin.unlock && skin.unlock.type === "achievement" && skin.unlock.id === a.id && !save.unlockedSkins.includes(skin.id)) {
          save.unlockedSkins.push(skin.id);
        }
      }
      if (typeof Toast !== "undefined") Toast.show(`${a.icon} LOGRO: ${a.name}`, a.desc, "achievement");
      if (engine.sound && engine.sound.playHardware) engine.sound.playHardware();
      Haptics.play("achievement");
    }
    if (gained.length) SaveManager.save(save);
    return gained;
  }
};

/* Hitos por piezas de hardware reunidas (se cobran una vez; saveData.hardwareRewards) */
const HARDWARE_MILESTONES = [
  { count: 6, label: "+◈ 150", grant: (s) => { s.dataBits += 150; } },
  { count: 12, label: "Sector Ω desbloqueado en el Hub", secret: true, grant: () => {} },
  { count: 24, label: "+◈ 400 y 2 Células Súper", grant: (s) => {
    s.dataBits += 400;
    s.consumables.supercell = Math.min(CONSUMABLES.supercell.max, (s.consumables.supercell || 0) + 2);
  } },
  { count: 36, label: "+◈ 600 y 2 Escudos de Plasma", grant: (s) => {
    s.dataBits += 600;
    s.consumables.shield = Math.min(CONSUMABLES.shield.max, (s.consumables.shield || 0) + 2);
  } },
  // Hitos de las alas Eclipse y Génesis (S31-S50 añaden 60 piezas)
  { count: 60, label: "+◈ 900 y 2 Células Súper", grant: (s) => {
    s.dataBits += 900;
    s.consumables.supercell = Math.min(CONSUMABLES.supercell.max, (s.consumables.supercell || 0) + 2);
  } },
  { count: 90, label: "+◈ 1200 y 2 Escudos de Plasma", grant: (s) => {
    s.dataBits += 1200;
    s.consumables.shield = Math.min(CONSUMABLES.shield.max, (s.consumables.shield || 0) + 2);
  } },
  { count: 120, label: "+◈ 2000, 3 Células Súper y 3 Escudos de Plasma", grant: (s) => {
    s.dataBits += 2000;
    s.consumables.supercell = Math.min(CONSUMABLES.supercell.max, (s.consumables.supercell || 0) + 3);
    s.consumables.shield = Math.min(CONSUMABLES.shield.max, (s.consumables.shield || 0) + 3);
  } }
];

const HardwareRewards = {
  /* Piezas necesarias para abrir el Sector Ω */
  secretRequirement() {
    const m = HARDWARE_MILESTONES.find((x) => x.secret);
    return m ? m.count : 12;
  },

  secretUnlocked(save) {
    return countHardware(save) >= this.secretRequirement();
  },

  next(save) {
    const have = countHardware(save);
    return HARDWARE_MILESTONES.find((m) => m.count > have) || null;
  },

  /* Cobra los hitos alcanzados. Devuelve los hitos nuevos. */
  check(engine) {
    const save = engine.saveData;
    const have = countHardware(save);
    if (!save.hardwareRewards) save.hardwareRewards = [];
    const fresh = [];
    for (const m of HARDWARE_MILESTONES) {
      if (have < m.count || save.hardwareRewards.includes(m.count)) continue;
      save.hardwareRewards.push(m.count);
      m.grant(save);
      fresh.push(m);
      if (typeof Toast !== "undefined") Toast.show(`🧩 HITO DE HARDWARE · ${m.count} PIEZAS`, m.label, m.secret ? "secret" : "reward");
    }
    if (fresh.length) {
      SaveManager.save(save);
      engine.refreshMenuUI();
    }
    return fresh;
  }
};

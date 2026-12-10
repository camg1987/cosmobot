"use strict";
/* Modos extra de partida y fantasma de contrarreloj.

   · GhostSystem: graba la posición de CosmoBot 15 veces por segundo (indexada por el tiempo de
     sector) y, al batir el mejor tiempo, guarda la grabación (GhostStore). En Contrarreloj la
     reproduce como una silueta translúcida que corre contra ti.
   · RunModes.timeAttack(engine, index): repite un sector completado contra tu fantasma.
   · RunModes.daily(engine): Reto Diario — sector y modificador elegidos por la fecha.
   · RunModes.bossRush(engine): Maratón de Jefes — los actos finales de los sectores con jefe,
     uno detrás de otro, con los núcleos que te queden.

   engine.runMode es null en la campaña normal. Cada modo puede definir: modifier, label,
   allowConsumables, onLevelLoaded(engine, cp), update(engine, dt), drawHUD(engine, ctx) y
   onCompleted(engine, result) → { lines, next } (ver js/core/level-results.js). */

const GHOST_HZ = 15;
const GHOST_MAX_SECONDS = 900;

class GhostSystem {
  constructor(engine) {
    this.engine = engine;
    this.rec = null;   // grabación en curso { f: [x, y, facing, g, ...], next }
    this.play = null;  // fantasma que se reproduce { t, hz, f }
  }

  begin(level, fromCheckpoint) {
    this.levelId = level.id;
    // Desde una Holo-Bandera el tiempo no es comparable: no se graba
    this.rec = fromCheckpoint ? null : { f: [], next: 0 };
    const rm = this.engine.runMode;
    this.play = rm && rm.type === "timeattack" ? GhostStore.load(level.id) : null;
  }

  stop() {
    this.rec = null;
    this.play = null;
  }

  record() {
    const r = this.rec;
    const e = this.engine;
    if (!r || e.state !== "playing") return;
    const t = e.elapsedTime;
    if (t > GHOST_MAX_SECONDS) {
      this.rec = null; // demasiado larga: no merece la pena guardarla
      return;
    }
    const p = e.player;
    while (r.next <= t) {
      r.f.push(Math.round(p.x), Math.round(p.y), p.facing < 0 ? -1 : 1, p.gravityDir < 0 ? -1 : 1);
      r.next += 1 / GHOST_HZ;
    }
  }

  /* Al completar el sector con récord de tiempo */
  saveIfBest(time) {
    if (!this.rec || this.rec.f.length < 8) return false;
    GhostStore.save(this.levelId, { t: Math.round(time * 100) / 100, hz: GHOST_HZ, f: this.rec.f });
    return true;
  }

  frameAt(t) {
    const g = this.play;
    const n = g.f.length / 4;
    const pos = t * (g.hz || GHOST_HZ);
    const i = Math.min(n - 1, Math.floor(pos));
    const j = Math.min(n - 1, i + 1);
    const k = Math.min(1, Math.max(0, pos - i));
    const f = g.f;
    return {
      x: f[i * 4] + (f[j * 4] - f[i * 4]) * k,
      y: f[i * 4 + 1] + (f[j * 4 + 1] - f[i * 4 + 1]) * k,
      facing: f[i * 4 + 2],
      g: f[i * 4 + 3],
      done: pos >= n - 1
    };
  }

  draw(ctx, camX) {
    if (!this.play) return;
    const e = this.engine;
    const fr = this.frameAt(e.elapsedTime);
    const w = COSMO_SIZE.w;
    const h = COSMO_SIZE.h;
    const x = fr.x - camX;
    if (x < -80 || x > CANVAS_WIDTH + 80) return;
    const y = fr.y;
    ctx.save();
    ctx.globalAlpha = fr.done ? 0.22 : 0.42;
    if (fr.g < 0) {
      ctx.translate(0, y * 2 + h);
      ctx.scale(1, -1);
    }
    // Silueta: cuerpo redondeado, visor y antena
    ctx.fillStyle = "#C4B5FD";
    drawRoundedRect(ctx, x + 2, y + h * 0.22, w - 4, h * 0.6, 10);
    ctx.fill();
    ctx.fillStyle = "#A78BFA";
    ctx.fillRect(x + w * 0.22, y + h * 0.8, w * 0.18, h * 0.2);
    ctx.fillRect(x + w * 0.6, y + h * 0.8, w * 0.18, h * 0.2);
    ctx.fillStyle = "#1E1B4B";
    const vx = fr.facing > 0 ? x + w * 0.38 : x + w * 0.12;
    drawRoundedRect(ctx, vx, y + h * 0.32, w * 0.5, h * 0.18, 5);
    ctx.fill();
    ctx.fillStyle = "#E0E7FF";
    ctx.fillRect(vx + w * (fr.facing > 0 ? 0.3 : 0.08), y + h * 0.36, 4, 5);
    ctx.strokeStyle = "#C4B5FD";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.22);
    ctx.lineTo(x + w / 2, y + h * 0.05);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.font = "900 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#DDD6FE";
    ctx.fillText(fr.done ? "META ✓" : "FANTASMA", x + w / 2, fr.g < 0 ? y + h + 14 : y - 6);
    ctx.restore();
  }
}

/* Generador pseudoaleatorio con semilla (mulberry32) para el reto diario */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function localDateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const DAILY_MODIFIERS = {
  critical: { name: "Núcleo Crítico", desc: "Un solo núcleo: cualquier fallo es el final.", color: "#F87171" },
  fever: { name: "Fiebre de Bits", desc: "Todos los Data-Bits valen ×3.", color: "#FACC15" },
  nosuper: { name: "Sin Súper", desc: "El Mega Ataque Especial está desactivado.", color: "#A78BFA" },
  glass: { name: "Chasis de Cristal", desc: "Cada impacto cuesta dos núcleos.", color: "#38BDF8" }
};

/* Dibuja un panel de modo extra en la parte superior central */
function drawRunPanel(ctx, title, value, sub, color) {
  const w = 300;
  const x = CANVAS_WIDTH / 2 - w / 2;
  const y = 112;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, sub ? 54 : 40, 10);
  ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = "900 11px 'Segoe UI', sans-serif";
  ctx.fillStyle = color;
  ctx.fillText(title, x + 12, y + 17);
  ctx.textAlign = "right";
  ctx.font = "900 20px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText(value, x + w - 12, y + 27);
  if (sub) {
    ctx.textAlign = "left";
    ctx.font = "800 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(sub, x + 12, y + 44);
  }
  ctx.restore();
}

/* Checkpoint sintético en la última Holo-Bandera de un sector (Maratón de Jefes) */
function lastCheckpointOf(index) {
  const lv = LEVELS[index];
  const list = (lv && lv.checkpoints) || [];
  if (!list.length) return null;
  const k = list.length - 1;
  const f = list[k];
  return {
    levelIndex: index,
    index: k,
    x: f.spawnX != null ? f.spawnX : f.x + 20,
    y: f.spawnY != null ? f.spawnY : f.y - 64,
    g: f.g || 1,
    act: f.act || 2,
    camX: 0,
    camY: 0
  };
}

const RunModes = {
  /* ---------- Contrarreloj ---------- */
  timeAttack(engine, index) {
    engine.runMode = {
      type: "timeattack",
      label: "CONTRARRELOJ",
      levelIndex: index,
      allowConsumables: false,
      drawHUD(e, ctx) {
        if (!e.inGameplay()) return;
        const rec = Records.get(e.saveData, e.level);
        const best = rec && rec.time ? rec.time : 0;
        let sub = best ? `RÉCORD ${formatTime(best)}` : "SIN RÉCORD: ¡MARCA EL PRIMERO!";
        if (best) {
          const diff = e.elapsedTime - best;
          sub += `   ·   ${diff <= 0 ? "−" : "+"}${Math.abs(diff).toFixed(1)} s`;
        }
        drawRunPanel(ctx, "⏱ CONTRARRELOJ", formatTime(e.elapsedTime), sub, "#C4B5FD");
      },
      onCompleted() {
        return { lines: ["⏱ CONTRARRELOJ: el fantasma guarda tu mejor carrera"], nextLabel: "↻ REPETIR CONTRARRELOJ", next: (e) => RunModes.timeAttack(e, index) };
      }
    };
    engine.transition.start("iris", () => engine.loadLevel(index, false));
  },

  /* ---------- Reto Diario ---------- */
  dailyInfo(save) {
    const key = localDateKey();
    const seed = Number(key.replace(/-/g, ""));
    const rnd = seededRandom(seed * 2654435761);
    const n = Math.max(1, Math.min(CAMPAIGN_LENGTH(), (save.maxUnlockedLevel || 0) + 1));
    const levelIndex = Math.floor(rnd() * n);
    const mods = Object.keys(DAILY_MODIFIERS);
    const modifier = mods[Math.floor(rnd() * mods.length)];
    return { key, levelIndex, modifier, done: save.daily.last === key };
  },

  daily(engine) {
    const info = this.dailyInfo(engine.saveData);
    const mod = DAILY_MODIFIERS[info.modifier];
    engine.runMode = {
      type: "daily",
      label: "RETO DIARIO",
      key: info.key,
      modifier: info.modifier,
      levelIndex: info.levelIndex,
      allowConsumables: false,
      drawHUD(e, ctx) {
        if (!e.inGameplay()) return;
        drawRunPanel(ctx, `📅 RETO ${info.key}`, formatTime(e.elapsedTime), `${mod.name.toUpperCase()} · ${mod.desc}`, mod.color);
      },
      onCompleted(e, result) {
        const save = e.saveData;
        const lines = [];
        const best = save.daily.best[info.key];
        if (!best || result.time < best) save.daily.best[info.key] = Math.round(result.time * 100) / 100;
        if (save.daily.last !== info.key) {
          const y = new Date();
          y.setDate(y.getDate() - 1);
          save.daily.streak = save.daily.last === localDateKey(y) ? save.daily.streak + 1 : 1;
          save.daily.last = info.key;
          const reward = Math.min(300, 150 + 25 * (save.daily.streak - 1));
          save.dataBits += reward;
          lines.push(`📅 RETO DIARIO SUPERADO · +◈ ${reward} · RACHA ${save.daily.streak} DÍA${save.daily.streak > 1 ? "S" : ""}`);
        } else {
          lines.push(`📅 RETO YA COBRADO HOY · MEJOR TIEMPO ${formatTime(save.daily.best[info.key])}`);
        }
        return { lines, nextLabel: "↻ REPETIR RETO", next: (en) => RunModes.daily(en) };
      }
    };
    engine.transition.start("iris", () => engine.loadLevel(info.levelIndex, false));
  },

  /* ---------- Maratón de Jefes ---------- */
  bossStages(save) {
    const out = [];
    LEVELS.forEach((lv, i) => {
      if (lv.composite && lv.composite.boss && lastCheckpointOf(i) && Progression.isCompleted(save, i)) out.push(i);
    });
    return out;
  },

  bossRush(engine) {
    const stages = this.bossStages(engine.saveData);
    if (!stages.length) return false;
    const rush = {
      type: "bossrush",
      label: "MARATÓN DE JEFES",
      stages,
      stage: 0,
      total: 0,
      lives: null,
      allowConsumables: false,
      onLevelLoaded(e) {
        // Los núcleos se arrastran de un jefe al siguiente
        if (this.lives != null) e.player.lives = Math.min(e.player.maxLives, this.lives);
      },
      drawHUD(e, ctx) {
        if (!e.inGameplay()) return;
        const best = e.saveData.bossRushBest;
        drawRunPanel(ctx, `👹 JEFE ${this.stage + 1}/${stages.length}`, formatTime(this.total + e.elapsedTime), best ? `RÉCORD ${formatTime(best)}` : "PRIMER MARATÓN", "#FF2BD6");
      },
      onCompleted(e, result) {
        this.total += result.time;
        this.lives = e.player.lives;
        if (this.stage + 1 < stages.length) {
          this.stage += 1;
          const nextIdx = stages[this.stage];
          return {
            lines: [`👹 JEFE ${this.stage}/${stages.length} DERROTADO · TOTAL ${formatTime(this.total)}`],
            nextLabel: `SIGUIENTE JEFE (${Progression.tag(nextIdx)}) ▶`,
            next: (en) => {
              en.levelCheckpoint = lastCheckpointOf(nextIdx);
              en.loadLevel(nextIdx, false, true);
            },
            noRecord: true
          };
        }
        const save = e.saveData;
        const isBest = !save.bossRushBest || this.total < save.bossRushBest;
        if (isBest) save.bossRushBest = Math.round(this.total * 100) / 100;
        const reward = 250;
        save.dataBits += reward;
        return {
          lines: [`👹 MARATÓN COMPLETADO EN ${formatTime(this.total)}${isBest ? " · ¡NUEVO RÉCORD!" : ""} · +◈ ${reward}`],
          nextLabel: "↻ NUEVO MARATÓN",
          next: (en) => RunModes.bossRush(en),
          noRecord: true
        };
      }
    };
    engine.runMode = rush;
    const first = stages[0];
    engine.transition.start("iris", () => {
      engine.levelCheckpoint = lastCheckpointOf(first);
      engine.loadLevel(first, false, true);
    });
    return true;
  }
};

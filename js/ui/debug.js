"use strict";
/* Modo depuración: se activa con ?debug=1 en la URL (o localStorage cosmobot_debug = "1").

   Teclas (sólo en modo debug):
     F2  hitboxes (jugador, enemigos, disparos, peligros, meta)
     F3  modo dios (sin daño; el vacío te devuelve al último suelo seguro)
     F4  +1000 Data-Bits          F6  completar el sector actual
     F7  siguiente sector         F8  desbloquear todos los sectores
     F9  conceder todo el hardware (para probar hitos y el Sector Ω)
     º / `  mostrar u ocultar el panel
   El panel muestra estado, FPS, calidad, culling, cámara y posición de CosmoBot.
   window.cosmo = motor (para la consola del navegador).

   ?autotest=1 (implica debug): recorre el Hub y todos los sectores simulando entradas, abre y
   cierra los paneles, prueba los modos extra, el resumen, el game over y el código de guardado.
   Al terminar escribe el resultado en <body data-selftest="..."> y en la consola. No guarda nada:
   trabaja sobre una copia del guardado en memoria. */

function initDebug(engine) {
  const params = new URLSearchParams(location.search);
  let stored = null;
  try {
    stored = localStorage.getItem("cosmobot_debug");
  } catch (_) {
    stored = null;
  }
  const autotest = params.get("autotest") === "1";
  const validate = params.get("validate") === "1";
  if (!autotest && !validate && params.get("debug") !== "1" && stored !== "1") return null;

  window.cosmo = engine;
  const dbg = {
    panel: true,
    hitboxes: false,
    god: false,
    errors: [],

    update() {
      if (this.god && engine.player && engine.state === "playing") {
        engine.player.invulnTimer = Math.max(engine.player.invulnTimer, 0.2);
        engine.player.lives = Math.max(engine.player.lives, 1);
      }
      if (this.test) this.test.tick();
    },

    drawWorld(ctx, camX) {
      this.drawValidation(ctx, camX);
      if (!this.hitboxes) return;
      const box = (o, color) => {
        if (!o) return;
        ctx.strokeStyle = color;
        ctx.strokeRect(o.x - camX, o.y, o.w, o.h);
      };
      ctx.save();
      ctx.lineWidth = 1;
      box(engine.player, "#00FF66");
      for (const en of engine.enemies) if (en.alive) box(en, en.phased ? "#64748B" : "#FF3355");
      for (const s of engine.projectiles) box(s, "#00E5FF");
      for (const s of engine.enemyProjectiles) box(s, "#FF9900");
      for (const h of engine.level.hazards || []) box(h, "#FFEE00");
      for (const b of engine.level.laserBarriers || []) box(b, "#FF00FF");
      const g = engine.level.goal;
      if (g) box({ x: g.x, y: g.y - g.h, w: g.w, h: g.h }, "#FFFFFF");
      ctx.restore();
    },

    drawValidation(ctx, camX) {
      if (this.validation && this.validation.level === engine.level) ValidatorReport.drawOverlay(ctx, camX, this.validation.report);
    },

    drawScreen(ctx) {
      if (!this.panel) return;
      const e = engine;
      const p = e.player;
      const c = e.cullStats;
      const lines = [
        `DEBUG · estado ${e.state}${e.paused ? " (pausa: " + [...e.pauseReasons].join(",") + ")" : ""}`,
        `sector ${e.inHub ? "HUB" : Progression.tag(e.currentLevelIndex)} · modo ${e.level.mode || "clásico"}${e.runMode ? " · " + e.runMode.type : ""}`,
        `t ${e.elapsedTime.toFixed(2)} s · impactos ${e.levelHits} · vidas ${p.lives}/${p.maxLives}`,
        `CosmoBot ${Math.round(p.x)}, ${Math.round(p.y)} · v ${Math.round(p.vx)}, ${Math.round(p.vy)}`,
        `cám ${Math.round(e.cameraX)}, ${Math.round(e.cameraY)} · zoom ${e.cameraZoom.toFixed(2)} / ${e.zoomCurrent.toFixed(2)}`,
        `enemigos ${c.enemiesActive}/${c.enemies} · plataformas ${c.platformsNear}/${c.platforms} · partículas ocultas ${c.particlesCulled}`,
        `F2 hitbox ${this.hitboxes ? "ON" : "off"} · F3 dios ${this.god ? "ON" : "off"} · F4 bits · F6 meta · F7 sig. · F8 todo · F9 HW · F10 validar`
      ];
      const v = this.validation && this.validation.level === e.level ? this.validation.report : null;
      if (v) lines.push(`VALIDADOR ${v.tag}: ${v.errors.length} errores · ${v.warnings.length} avisos${v.errors[0] ? " · " + v.errors[0] : v.warnings[0] ? " · " + v.warnings[0] : ""}`.slice(0, 92));
      if (this.errors.length) lines.push(`⚠ ${this.errors.length} error(es): ${this.errors[this.errors.length - 1]}`);
      ctx.save();
      GFX.screenTransform(ctx);
      ctx.font = "700 11px Consolas, monospace";
      const w = 520;
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      ctx.fillRect(8, CANVAS_HEIGHT - 34 - lines.length * 14, w, lines.length * 14 + 8);
      ctx.fillStyle = "#A7F3D0";
      lines.forEach((l, i) => {
        if (i === lines.length - 1 && this.errors.length) ctx.fillStyle = "#FCA5A5";
        ctx.fillText(l, 14, CANVAS_HEIGHT - 30 - (lines.length - 1 - i) * 14 - 4);
      });
      ctx.restore();
    }
  };

  window.addEventListener("error", (ev) => dbg.errors.push(`${ev.message} (${(ev.filename || "").split("/").pop()}:${ev.lineno})`));

  window.addEventListener("keydown", (ev) => {
    const e = engine;
    switch (ev.code) {
      case "F2":
        dbg.hitboxes = !dbg.hitboxes;
        break;
      case "F3":
        dbg.god = !dbg.god;
        break;
      case "F4":
        e.saveData.dataBits += 1000;
        e.refreshMenuUI();
        break;
      case "F6":
        if (e.state === "playing" && !e.inHub) e.handleLevelCompleted();
        break;
      case "F7":
        if (e.currentLevelIndex + 1 < LEVELS.length) e.loadLevel(e.currentLevelIndex + 1);
        break;
      case "F8":
        e.saveData.maxUnlockedLevel = CAMPAIGN_LENGTH() - 1;
        SaveManager.save(e.saveData);
        Toast.show("DEBUG", "Todos los sectores desbloqueados", "info");
        break;
      case "F9":
        for (const lv of LEVELS) if (lv.hardware && lv.hardware.length) e.saveData.hardware[String(lv.id)] = lv.hardware.map((h) => h.type);
        Puzzles.claimRewards(e);
        HardwareRewards.check(e);
        Achievements.check(e);
        break;
      case "F10": {
        // Validador del sector actual: superficies alcanzables sobre el mundo + resumen en el panel
        if (e.inHub) break;
        const report = LevelValidator.validate(e.level);
        dbg.validation = { level: e.level, report };
        console.log(LevelValidator.format([report]).lines.join("\n"));
        Toast.show(`VALIDADOR ${report.tag}`, `${report.errors.length} errores · ${report.warnings.length} avisos`, report.errors.length ? "secret" : "info");
        break;
      }
      case "Backquote":
        dbg.panel = !dbg.panel;
        break;
      default:
        return;
    }
    ev.preventDefault();
  });

  engine.debug = dbg;
  if (autotest) dbg.test = createAutoTest(engine, dbg);
  // ?audit=1: auditoría de geometría (enemigos dentro de bloques, patrullas y margen vertical)
  if (params.get("audit") === "1") {
    const levels = [...LEVELS];
    if (typeof HUB_LEVEL !== "undefined") levels.push(HUB_LEVEL);
    const issues = SpawnSafety.audit(levels);
    for (const it of issues) console.log(`AUDIT ${it.level} ${it.kind}: ${it.msg}`);
    console.log(`AUDIT done:${issues.length} issues`);
    document.body.dataset.audit = String(issues.length);
  }
  // ?validate=1: validador de niveles (viabilidad + defectos de datos) con informe en pantalla
  if (validate) ValidatorReport.runAll();
  // ?scene=…: abre directamente una pantalla (capturas y pruebas de interfaz)
  const scene = params.get("scene");
  if (scene) {
    dbg.timerLoop = params.get("loop") === "timer"; // capturas headless: bucle por temporizador
    setTimeout(() => openDebugScene(engine, scene), 200);
  }
  return dbg;
}

/* ---------- Autotest: recorrido automático de todo el juego ---------- */
function createAutoTest(engine, dbg) {
  // Trabaja sobre una copia en memoria: no toca la partida real
  SaveManager.save = () => {};
  SaveManager.backup = () => {};
  GhostStore.save = () => {};
  window.confirm = () => true;
  engine.saveData.maxUnlockedLevel = CAMPAIGN_LENGTH() - 1;
  engine.saveData.completedLevels = LEVELS.map((lv) => lv.id);
  for (const lv of LEVELS) if (lv.hardware && lv.hardware.length) engine.saveData.hardware[String(lv.id)] = lv.hardware.map((h) => h.type);

  const steps = [];
  const log = [];
  const step = (name, frames, fn) => steps.push({ name, frames, fn });
  const press = (k) => {
    engine.input[k] = true;
  };

  step("ajustes y paneles", 20, (f) => {
    if (f === 0) {
      window.CosmoSettings.open();
      for (const tab of ["audio", "video", "access", "touch", "save"]) window.CosmoSettings.open(tab);
      window.CosmoSettings.close();
      for (const tab of ["modes", "records", "achievements"]) window.CosmoExtras.open(tab);
      window.CosmoExtras.close();
      for (const tab of ["chassis", "weapons", "items"]) {
        engine.shopTab = tab;
        engine.openShop("main_menu");
      }
      engine.openMainMenu();
      const code = SaveManager.exportCode(engine.saveData);
      const back = SaveManager.importCode(code);
      if (back.dataBits !== engine.saveData.dataBits) throw new Error("exportar/importar no conserva los datos");
      let rejected = false;
      try {
        SaveManager.importCode(code.slice(0, -3) + "zzz");
      } catch (_) {
        rejected = true;
      }
      if (!rejected) throw new Error("importCode aceptó un código dañado");
    }
  });
  step("hub", 90, (f) => {
    if (f === 0) engine.loadLevel(-1, true);
    press("right");
    if (f === 40) {
      window.CosmoPause.open();
      if (!engine.paused) throw new Error("la pausa no congela el juego");
    }
    if (f === 45) window.CosmoPause.close();
  });
  LEVELS.forEach((lv, i) => {
    step(`${Progression.tag(i)} ${lv.shortName}`, 150, (f) => {
      if (f === 0) {
        engine.loadLevel(i, true);
        dbg.god = true;
      }
      press("right");
      engine.input.shootHeld = true;
      if (f % 25 === 0) {
        engine.input.jumpJustPressed = true;
        engine.input.jumpHeld = true;
      }
      if (f % 25 === 12) engine.input.jumpHeld = false;
      if (f === 60) engine.input.dashJustPressed = true;
      if (f === 80) engine.input.abilityJustPressed = true;
      if (f === 100) {
        engine.player.superEnergy = engine.player.superMax;
        engine.input.superJustPressed = true;
      }
      if (f === 149) {
        engine.input.shootHeld = false;
        engine.input.right = false;
      }
    });
  });
  step("resumen de sector", 10, (f) => {
    if (f === 0) {
      engine.loadLevel(0, true);
      engine.elapsedTime = 42;
    }
    if (f === 2) engine.handleLevelCompleted();
    if (f === 5 && engine.state !== "completed") throw new Error("no se abrió el resumen");
  });
  step("game over", 10, (f) => {
    if (f === 0) {
      engine.loadLevel(1, true);
      dbg.god = false;
    }
    if (f === 2) {
      engine.player.lives = 1;
      engine.player.invulnTimer = 0;
      engine.damagePlayer(1, -300);
    }
    if (f === 5 && engine.state !== "gameover") throw new Error("no saltó el game over");
  });
  step("contrarreloj", 80, (f) => {
    if (f === 0) RunModes.timeAttack(engine, 0);
    press("right");
  });
  step("reto diario", 80, (f) => {
    if (f === 0) RunModes.daily(engine);
    press("right");
  });
  step("maratón de jefes", 120, (f) => {
    if (f === 0 && !RunModes.bossRush(engine)) log.push("maratón: sin jefes disponibles");
    press("right");
  });
  step("créditos finales", 420, (f) => {
    if (f === 0) {
      engine.loadLevel(CREDITS_INDEX, true);
      if (!(engine.mode instanceof CreditsMode)) throw new Error("los créditos no cargan su modo");
    }
    press("right");
    if (f % 30 === 5) engine.input.abilityJustPressed = true;
    if (f % 40 === 0) {
      engine.input.jumpJustPressed = true;
      engine.input.jumpHeld = true;
    }
    if (f % 40 === 15) engine.input.jumpHeld = false;
    const ST = CREDITS_STATIONS;
    const jump = { 60: ST.author, 120: ST.dedication, 180: ST.cast + 600, 240: ST.journey, 300: ST.thanks, 360: ST.fin - 60 };
    if (jump[f]) {
      engine.player.x = jump[f];
      engine.player.y = 400;
    }
    if (f === 400 && !engine.mode.finSeen) throw new Error("no se registró el paso por el FIN");
    if (f === 410) {
      engine.player.x = ST.portal + 40;
      engine.player.y = 470;
    }
    if (f === 415) engine.input.abilityJustPressed = true;
  });
  step("código maestro", 6, (f) => {
    if (f !== 0) return;
    MasterKey.persist = () => {};
    if (MasterKey.matches("nada") || !MasterKey.matches(MASTER_CODE.toLowerCase())) throw new Error("comparación del código maestro");
    const s = engine.saveData;
    s.completedLevels = [];
    s.maxUnlockedLevel = 0;
    if (Progression.isUnlocked(s, 5) || Credits.isUnlocked(s)) throw new Error("partida de prueba no bloqueada");
    MasterKey.activate(engine);
    if (!Progression.isUnlocked(engine.saveData, 5) || !Credits.isUnlocked(engine.saveData) || !Progression.isUnlocked(engine.saveData, secretLevelIndex())) throw new Error("el modo maestro no abre los portales");
    engine.saveData.completedLevels.push(1, 2, 3);
    MasterKey.deactivate(engine);
    if (MasterKey.isActive() || Progression.isUnlocked(engine.saveData, 5) || engine.saveData.completedLevels.length) throw new Error("volver a bloquear no restaura la partida");
  });
  step("vuelta al menú", 5, (f) => {
    if (f === 0) engine.openMainMenu();
  });

  let idx = 0;
  let frame = 0;
  return {
    tick() {
      if (idx >= steps.length) return;
      if (engine.transition.active) return; // espera a que acaben las transiciones
      const st = steps[idx];
      const before = dbg.errors.length;
      try {
        st.fn(frame);
      } catch (err) {
        dbg.errors.push(`${st.name}: ${err.message}`);
      }
      if (dbg.errors.length > before) log.push(`✗ ${st.name}: ${dbg.errors[dbg.errors.length - 1]}`);
      frame++;
      if (frame >= st.frames) {
        if (!log.length || !log[log.length - 1].includes(st.name)) log.push(`✓ ${st.name}`);
        idx++;
        frame = 0;
        document.body.dataset.selftest = `step ${idx}/${steps.length} errors:${dbg.errors.length}`;
        if (idx >= steps.length) {
          const summary = `done:${dbg.errors.length} errors`;
          document.body.dataset.selftest = summary;
          console.log(`AUTOTEST ${summary}\n${log.join("\n")}\n${dbg.errors.join("\n")}`);
        }
      }
    }
  };
}

function openDebugScene(engine, scene) {
  const [name, arg] = scene.split(":");
  const lvl = Number(arg) || 0;
  switch (name) {
    case "settings":
      window.CosmoSettings.open(arg || "audio");
      break;
    case "extras":
      window.CosmoExtras.open(arg || "modes");
      break;
    case "shop":
      engine.shopTab = arg || "chassis";
      engine.openShop("main_menu");
      break;
    case "level":
      engine.loadLevel(lvl, true);
      break;
    case "pause":
      engine.loadLevel(lvl, true);
      setTimeout(() => window.CosmoPause.open(), 300);
      break;
    case "clear":
      engine.loadLevel(lvl, true);
      setTimeout(() => {
        engine.elapsedTime = 37.4;
        engine.handleLevelCompleted();
      }, 300);
      break;
    case "hub":
      engine.loadLevel(-1, true);
      if (arg) engine.player.x = Number(arg);
      if (arg) engine.player.y = Number(arg) > 3500 ? 200 : 400;
      break;
    case "credits":
      engine.loadLevel(CREDITS_INDEX, true);
      if (arg) engine.player.x = Number(arg);
      break;
    case "timeattack":
      RunModes.timeAttack(engine, lvl);
      break;
    case "tutorial":
      engine.saveData.tutorialDone = false;
      engine.loadLevel(0, true);
      break;
    default:
      break;
  }
}

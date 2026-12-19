"use strict";
/* Fin de sector: resumen con rango y récords, game over y navegación entre sectores.
   (Antes en engine.js.) El resumen calcula el rango del intento (js/core/achievements.js),
   guarda los récords, el fantasma de contrarreloj, las estadísticas y concede los logros.
   Si hay un modo extra activo (engine.runMode) su onCompleted añade líneas al resumen y decide
   qué hace el botón principal. */

/* Data-Bits que se cobran la primera vez que se completa el último sector de la campaña */
const CAMPAIGN_FINALE_BONUS = 2000;

Object.assign(GameEngine.prototype, {
  handleLevelCompleted() {
    this.state = "completed";
    this.levelCheckpoint = null;
    const save = this.saveData;
    const level = this.level;
    const rm = this.runMode;
    // Final de la campaña: el último sector (S50) cierra el Hyper Circuit (bonus sólo la 1.ª vez)
    const finale = !level.secret && !rm && this.currentLevelIndex === CAMPAIGN_LENGTH() - 1;
    const firstFinale = finale && !Progression.isCompleted(save, this.currentLevelIndex);
    if (firstFinale) save.dataBits += CAMPAIGN_FINALE_BONUS;
    // Progresión lineal: completar el Sector N abre el portal del N+1 en el Hub
    const newlyUnlocked = Progression.markCompleted(save, this.currentLevelIndex);
    this.sound.setHoverActive(false);
    this.sound.playLevelComplete();
    Haptics.play("clear");

    const counts = this.countDefeated();
    const mult = save.criticalCoreMode ? 2 : 1;
    const clearBonus = 30 * mult;
    const totalSectorBits = this.levelBitsEarned + clearBonus;
    save.dataBits += clearBonus;
    save.stats.clears += 1;

    let unlockedGoldSkin = false;
    if (save.criticalCoreMode && !save.unlockedSkins.includes("carbon_gold")) {
      save.unlockedSkins.push("carbon_gold");
      save.equippedSkin = "carbon_gold";
      unlockedGoldSkin = true;
    }

    // Rango y récords del intento
    const hwGot = this.hardwarePieces.filter((hp) => hp.collected || hp.owned).length;
    const run = {
      time: this.elapsedTime,
      hits: this.levelHits,
      defeated: counts.defeated,
      total: counts.total,
      hwGot,
      hwTotal: this.hardwarePieces.length,
      bits: totalSectorBits
    };
    const evalRes = Records.evaluate(level, run);
    // Desde una Holo-Bandera (o en el Maratón) el tiempo no es comparable: no hay récord
    const modeResult = rm && rm.onCompleted ? rm.onCompleted(this, run) : null;
    const countsForRecord = !this.runFromCheckpoint && !(modeResult && modeResult.noRecord);
    let sub = null;
    if (countsForRecord) {
      sub = Records.submit(save, level, run, evalRes.rank);
      if (sub.newTime || sub.firstTime) this.ghost.saveIfBest(run.time);
    }

    SaveManager.save(save);
    SaveManager.backup(save);
    this.refreshMenuUI();
    Achievements.check(this, {
      event: "clear",
      level,
      run,
      rank: evalRes.rank,
      critical: save.criticalCoreMode || (rm && rm.modifier === "critical"),
      newTime: Boolean(sub && sub.newTime)
    });

    const titleEl = document.getElementById("clearTitle");
    const kickerEl = document.getElementById("clearKicker");
    const gridEl = document.getElementById("clearStatsGrid");
    const bannerEl = document.getElementById("clearUnlockBanner");
    const nextBtn = document.getElementById("btnNextLevel");
    const rankEl = document.getElementById("clearRank");

    if (kickerEl) {
      const tags = [];
      if (rm) tags.push(rm.label);
      if (save.criticalCoreMode) tags.push("NÚCLEO CRÍTICO (×2)");
      if (save.settings.assist) tags.push("MODO ASISTIDO");
      kickerEl.textContent = `${finale ? "🏁 HYPER CIRCUIT COMPLETADO" : "SECTOR COMPLETADO"}${tags.length ? " · " + tags.join(" · ") : ""}`;
    }
    if (titleEl) {
      titleEl.textContent = level.secret ? level.name : `Nivel ${level.id}: ${level.shortName}`;
    }
    if (rankEl) {
      rankEl.textContent = evalRes.rank;
      rankEl.className = `rank-badge rank-${evalRes.rank}`;
      rankEl.title = `Puntuación ${evalRes.score}/100 · tiempo ${evalRes.parts.timePts} · enemigos ${evalRes.parts.killPts} · daño ${evalRes.parts.hitPts} · hardware ${evalRes.parts.hwPts}`;
    }
    if (bannerEl) {
      const lines = [];
      if (firstFinale) {
        lines.push(`🏁 ¡HAS CERRADO EL HYPER CIRCUIT! Los ${CAMPAIGN_LENGTH()} sectores de la campaña están completos.`);
        lines.push(`◈ Bonus de Génesis: +◈ ${CAMPAIGN_FINALE_BONUS} · ¿Te atreves con el Sector Ω y el rango S en todos?`);
        lines.push("🎬 NUEVO PORTAL EN EL HUB: CRÉDITOS FINALES (el portal dorado al final del ala Génesis)");
      } else if (finale) {
        lines.push("🏁 Último circuito recorrido de nuevo: ¡a por el rango S!");
      }
      if (sub && sub.newTime) lines.push(`⏱ ¡NUEVO RÉCORD! ${formatTime(run.time)} (antes ${formatTime(sub.prevTime)})`);
      if (sub && sub.newRank) lines.push(`⭐ ¡MEJOR RANGO! ${sub.prevRank} → ${evalRes.rank}`);
      if (newlyUnlocked >= 0) {
        lines.push(`🔓 PORTAL DESBLOQUEADO EN EL HUB: ${Progression.tag(newlyUnlocked)} · ${LEVELS[newlyUnlocked].shortName.toUpperCase()}`);
      }
      if (unlockedGoldSkin) lines.push("★ ¡DESBLOQUEADO Y EQUIPADO: CHASIS CARBONO & ORO!");
      if (modeResult && modeResult.lines) lines.push(...modeResult.lines);
      if (this.runFromCheckpoint && !rm) lines.push("Reanudado desde una Holo-Bandera: el tiempo no cuenta para el récord");
      bannerEl.style.display = lines.length ? "block" : "none";
      bannerEl.innerHTML = "";
      for (const l of lines) {
        const div = document.createElement("div");
        div.textContent = l;
        bannerEl.appendChild(div);
      }
    }
    if (gridEl) {
      const rec = Records.get(save, level);
      const best = rec && rec.time ? formatTime(rec.time) : "—";
      gridEl.innerHTML = `
        <div class="summary-stat">Núcleos Restantes<strong>${this.player.lives} / ${this.player.maxLives}</strong></div>
        <div class="summary-stat">Enemigos Eliminados<strong>${counts.defeated} / ${counts.total}</strong></div>
        <div class="summary-stat">Tiempo de Sector<strong>${formatTime(run.time)} <small>(ref. ${formatTime(evalRes.par)})</small></strong></div>
        <div class="summary-stat">Mejor Tiempo<strong>${best}</strong></div>
        <div class="summary-stat">Impactos Recibidos<strong>${run.hits === 0 ? "0 · ¡INTOCABLE!" : run.hits}</strong></div>
        <div class="summary-stat highlight">Data-Bits Ganados<strong>+◈ ${totalSectorBits} (Total: ◈ ${save.dataBits})</strong></div>
      `;
      if (this.hardwarePieces.length) {
        gridEl.innerHTML += `<div class="summary-stat">Hardware del Sector<strong>${hwGot} / ${this.hardwarePieces.length} (Total: ${countHardware(save)}/${totalHardware()})</strong></div>`;
        const pz = Puzzles.forLevel(level.id);
        if (pz) {
          const have = Puzzles.count(save, pz);
          gridEl.innerHTML += `<div class="summary-stat">🧩 Holo-Puzle «${pz.name}»<strong>${have} / ${Puzzles.total()}${have >= Puzzles.total() ? " · ¡COMPLETO!" : ""}</strong></div>`;
        }
      }
    }

    // Botón principal: lo decide el modo extra o la campaña
    this.pendingNext = modeResult && modeResult.next ? modeResult.next : null;
    if (nextBtn) {
      if (modeResult && modeResult.nextLabel) {
        nextBtn.textContent = modeResult.nextLabel;
      } else {
        const nextIndex = this.currentLevelIndex + 1;
        const hasNext = !level.secret && nextIndex < CAMPAIGN_LENGTH();
        nextBtn.textContent = hasNext ? `SIGUIENTE SECTOR (${Progression.tag(nextIndex)}) ▶` : "VOLVER AL HUB ▶";
      }
    }

    this.syncOverlayScreens();
  },

  handleGameOver() {
    this.state = "gameover";
    this.sound.setHoverActive(false);
    this.saveData.stats.deaths += 1;
    // Maratón de Jefes: el reintento empieza con los núcleos completos
    if (this.runMode && this.runMode.type === "bossrush") this.runMode.lives = null;
    Haptics.play("gameover");
    SaveManager.save(this.saveData);
    const desc = document.getElementById("gameOverDesc");
    if (desc) {
      desc.textContent = `CosmoBot cayó en ${this.level.shortName}. Conservas tus ◈ ${this.saveData.dataBits} Data-Bits para mejorar tu equipo.`;
      if (this.levelCheckpoint && this.levelCheckpoint.levelIndex === this.currentLevelIndex) {
        desc.textContent += " Reintentar te devuelve a la última Holo-Bandera (チェックポイント).";
      }
      if (this.runMode) desc.textContent += ` (${this.runMode.label})`;
    }
    this.syncOverlayScreens();
  },

  /* Vuelve al Hub con una transición (CRT desde menús, iris desde el juego) */
  enterHub(type = "crt") {
    this.sound.initContext();
    if (this.transition.active) return;
    this.runMode = null;
    this.transition.start(type, () => {
      this.loadLevel(-1, true);
      this.canvas.focus();
    });
  },

  /* Salta la intro del sector (toque, Enter o botón del mando) */
  skipIntro() {
    if (this.state !== "level_intro") return;
    this.introTimer = 0;
    this.state = "playing";
  },

  advanceOrReplay() {
    if (this.inHub) return;
    if (this.state === "completed") {
      if (this.pendingNext) {
        const next = this.pendingNext;
        this.pendingNext = null;
        next(this);
        return;
      }
      const nextIndex = this.currentLevelIndex + 1;
      // El siguiente sector acaba de abrirse; tras el último (o el secreto) se vuelve al Hub
      if (!this.level.secret && nextIndex < CAMPAIGN_LENGTH() && Progression.isUnlocked(this.saveData, nextIndex)) this.loadLevel(nextIndex);
      else this.enterHub("crt");
    } else {
      this.loadLevel(this.currentLevelIndex, false, true);
    }
  }
});

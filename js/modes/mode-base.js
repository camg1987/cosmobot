"use strict";
/* Base de los modos de nivel (ganchos que llama el GameEngine) */


/* ------------------------- MODOS DE NIVEL (S6-S10) ------------------------- */

class LevelModeBase {
  constructor(engine, level) {
    this.engine = engine;
    this.level = level;
    this.controlsPlayer = false; // true = el modo mueve al jugador (no se llama a player.update)
    this.magnetBonus = 0;
  }
  introUpdate() {}
  preUpdate() {}
  postPlayerUpdate() {}
  postUpdate() {}
  onAbility() {}
  getPlayerMods() { return null; }
  getHazards() { return null; }
  checkPit() { return this.engine.player.y > this.level.pitY; }
  respawnAfterFall() { return false; }
  isGoalLocked() { return false; }
  updateCamera() { return false; }
  drawBackground() { return false; }
  drawWorldBack() {}
  drawWorldFront() {}
  drawPlayer() { return false; }
  drawWorldTop() {}
  postProcess() {}
  drawHUD() {}
  energyLabel() { return null; }
  /* Objetos que puede enganchar el Rayo Magnético (array de bloques) o null */
  getThrowables() { return null; }
  /* Botón contextual táctil: { label, icon } si el modo tiene una acción especial activa, o null */
  contextAction() { return null; }
}

/* Panel HUD reutilizable para los modos */
function drawModePanel(ctx, x, y, w, h, accent) {
  drawRoundedRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = accent;
  ctx.stroke();
}


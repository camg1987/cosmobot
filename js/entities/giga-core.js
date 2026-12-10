"use strict";
/* Modo Giga-CosmoBot (Núcleo Giga-Transformación)

   GigaCore (engine.giga) lleva el estado de la habilidad definitiva y su lógica de juego:
   · Estados: "ready" (LISTO) → "active" (20 s) → "used" (AGOTADO). 1 uso por nivel: reset()
     al cargar o reiniciar un nivel devuelve la carga.
   · Secuencia de transformación con hit-stop propio (la acción se congela 0.4 s, pero las
     ondas, onomatopeyas y el crecimiento de CosmoBot siguen animándose).
   · Súper-armadura: absorbe cualquier golpe y anula el retroceso; sólo el vacío sigue siendo letal.
   · Embestidas: el contacto con enemigos los aplasta (daño base ×5) o los aparta.
   · Aviso final (3 s): parpadeo de la armadura y pitidos rítmicos; después, despresurización.

   Reparto con el resto de módulos: el chasis Giga se dibuja en player.js (CosmoBotPlayer), los
   disparos potenciados en projectiles.js (Projectile.empower), el indicador en render.js
   (drawGigaHUD), los sonidos en audio.js (playGiga*) y la compra en la tienda del GameEngine. */

/* Paletas de la armadura Giga: sustituyen a la skin equipada mientras dura la transformación */
const GIGA_SKINS = {
  armor: {
    id: "giga",
    bodyTop: "#FFF4D6",
    bodyMid: "#FCD34D",
    bodyBottom: "#B45309",
    limbShade: "#F59E0B",
    visorGlow: "#FFB020",
    laserColor: "#FF8A00",
    accent: "#FF3D00",
    outline: "#2A1200"
  },
  // Parpadeo de los últimos 3 segundos
  warn: {
    id: "giga",
    bodyTop: "#FFFFFF",
    bodyMid: "#FCA5A5",
    bodyBottom: "#991B1B",
    limbShade: "#EF4444",
    visorGlow: "#FF2D2D",
    laserColor: "#FF2D2D",
    accent: "#FFFFFF",
    outline: "#1F0505"
  }
};

/* Daño de un golpe de CosmoBot: base × multiplicador Giga. Los jefes declaran gigaHitCap (tope por
   golpe potenciado, nunca por debajo del daño base) para que un impacto ×5 arranque un buen bloque
   de su barra sin derrotarlos de un solo disparo. */
function scaleHitDamage(base, mul, enemy) {
  if (!mul || mul <= 1) return base;
  const dmg = base * mul;
  return enemy && enemy.gigaHitCap ? Math.min(dmg, Math.max(base, enemy.gigaHitCap)) : dmg;
}

class GigaCore {
  constructor() {
    this.onChange = null; // lo asigna el botón táctil (js/main.js) para reflejar el estado
    this.reset();
  }

  /* Al cargar o reiniciar un nivel la carga vuelve a estar disponible */
  reset() {
    this.timer = 0;
    this.freezeTimer = 0;
    this.growPending = false;
    this.warnBeat = -1;
    this.armorCd = 0;
    this.setState("ready");
  }

  setState(state) {
    this.state = state;
    if (this.onChange) this.onChange(state);
  }

  get active() {
    return this.state === "active";
  }

  /* Pulsación de la tecla G / botón 巨 */
  tryActivate(e) {
    const p = e.player;
    let msg = null;
    if (!e.saveData.gigaCoreOwned) msg = "NÚCLEO GIGA NO INSTALADO · ARMERÍA";
    else if (this.state === "used") msg = "GIGA AGOTADO · 1 USO POR NIVEL";
    else if (this.state === "active") return;
    else if (e.inHub || (e.mode && e.mode.controlsPlayer)) msg = "GIGA NO DISPONIBLE AQUÍ";
    if (msg) {
      e.addFloatText(p.x + p.w / 2, p.y - 18, msg, "#FCA5A5");
      e.sound.playShopError();
      return;
    }
    this.activate(e);
  }

  activate(e) {
    const p = e.player;
    this.setState("active");
    this.timer = GIGA_MODE.duration;
    this.freezeTimer = GIGA_MODE.freeze;
    this.warnBeat = -1;
    this.armorCd = 0;
    p.gigaActive = true;
    p.gigaBlink = false;
    p.damageMul = GIGA_MODE.damageMul;
    p.isHovering = false;
    p.dashTimer = 0;
    // Crece sólo si cabe (techo y paredes); si no, lo reintenta cada fotograma en update()
    this.growPending = !p.resize(GIGA_MODE.sizeScale, e.nearPlatforms);

    const g = p.gravityDir || 1;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const feetY = g > 0 ? p.y + p.h : p.y;
    e.fx.shockwave(cx, feetY, { radius: 300, color: "#FF9F1C", life: 0.5 });
    e.fx.shockwave(cx, feetY, { radius: 190, color: "#FACC15", life: 0.38 });
    e.fx.popup(cx, p.y - 70 * g, "ガシャン!!", { sub: "GASHAN!! · GIGA MODE!", color: "#FF9F1C", size: 44, tilt: -0.08, vy: -30, life: 1.1 });
    e.fx.impactFlash(cx, cy, 1);
    e.fx.speed = 1; // líneas cinéticas manga a tope durante la congelación
    e.shakeImpulse(0, 1, 0.45);
    e.particles.emitRing(cx, cy, 150, "#FF9F1C", 0.4);
    e.particles.emitRing(cx, cy, 95, "#FACC15", 0.3);
    e.particles.emitSparks(cx, cy, 30);
    e.particles.emit(cx, cy, 26, { color: "#FFB020", speedMin: 120, speedMax: 340, sizeMin: 2.5, sizeMax: 6, gravity: 0, shape: "geometric" });
    e.sound.setHoverActive(false);
    e.sound.playGigaTransform();
    e.style.add(e, 120);
  }

  end(e) {
    const p = e.player;
    this.setState("used");
    this.growPending = false;
    p.gigaActive = false;
    p.gigaBlink = false;
    p.damageMul = 1;
    p.resize(1, e.platforms); // encoger siempre cabe: conserva los pies
    p.invulnTimer = Math.max(p.invulnTimer, 0.8); // margen al perder la armadura
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    e.particles.emit(cx, cy, 22, { color: "#E2E8F0", speedMin: 60, speedMax: 200, sizeMin: 3, sizeMax: 7, gravity: -160, lifeMin: 0.4, lifeMax: 0.8 });
    e.particles.emitRing(cx, cy, 80, "#CBD5E1", 0.35);
    e.fx.popup(cx, p.y - 30, "プシュー…", { sub: "PSHHH… GIGA OFF", color: "#CBD5E1", size: 26, life: 0.8 });
    e.sound.playGigaPowerDown();
  }

  /* Hit-stop de la transformación: la simulación espera, los efectos y el crecimiento no */
  updateFreeze(dt, e) {
    this.freezeTimer -= dt;
    e.fx.speedTarget = 1;
    e.fx.update(dt, e);
    this.stepVisual(dt, e.player);
  }

  /* Una vez por fotograma, tras mover a CosmoBot */
  update(dt, e) {
    const p = e.player;
    this.stepVisual(dt, p);
    if (!this.active) return;
    if (this.growPending) this.growPending = !p.resize(GIGA_MODE.sizeScale, e.nearPlatforms);
    if (this.armorCd > 0) this.armorCd -= dt;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.end(e);
      return;
    }

    // Aviso final: la armadura alterna colores y suena un pulso rítmico (más rápido el último segundo)
    if (this.timer <= GIGA_MODE.warnTime) {
      const beat = this.timer > 1 ? Math.ceil(this.timer / 0.5) : 10 + Math.ceil(this.timer / 0.25);
      if (beat !== this.warnBeat) {
        this.warnBeat = beat;
        e.sound.playGigaWarning(this.timer <= 1);
      }
      p.gigaBlink = Math.floor(this.timer * (this.timer > 1 ? 6 : 12)) % 2 === 0;
    }

    const g = p.gravityDir || 1;
    const cx = p.x + p.w / 2;
    const feetY = g > 0 ? p.y + p.h : p.y;
    // Cada aterrizaje: micro temblor de pantalla y chispas
    if (p.justLanded) {
      e.shakeImpulse(0, g, 0.12);
      e.particles.emitSparks(cx, feetY - 4 * g, 10);
      e.fx.shockwave(cx, feetY, { radius: 90, color: "#FF9F1C", life: 0.22 });
      e.sound.playGigaStomp();
    }
    // Estela de neón / fuego al desplazarse o saltar
    if ((Math.abs(p.vx) > 60 || !p.grounded) && Math.random() < 0.6) {
      e.particles.emit(cx - (p.facing || 1) * p.w * 0.3, p.y + p.h * (0.35 + Math.random() * 0.5), 1, {
        color: Math.random() < 0.5 ? "#FF6B00" : "#FFB020",
        speedMin: 20,
        speedMax: 70,
        sizeMin: 2.5,
        sizeMax: 5,
        lifeMin: 0.2,
        lifeMax: 0.4,
        angleMin: -Math.PI * 0.75,
        angleMax: -Math.PI * 0.25,
        gravity: -220 * g
      });
    }
  }

  /* Escala visual con muelle (rebote elástico al crecer y al encoger) */
  stepVisual(dt, p) {
    const h = Math.min(dt, 1 / 30);
    p.bodyScaleVel += ((p.sizeScale - p.bodyScale) * 260 - p.bodyScaleVel * 13) * h;
    p.bodyScale = clamp(p.bodyScale + p.bodyScaleVel * h, 0.8, 1.7);
  }

  /* Súper-armadura: absorbe el golpe (sin daño ni retroceso). Devuelve true si lo absorbió. */
  absorbHit(e) {
    if (!this.active) return false;
    if (this.armorCd <= 0) {
      this.armorCd = GIGA_MODE.armorFeedbackCd;
      const p = e.player;
      e.particles.emitSparks(p.x + p.w / 2, p.y + p.h / 2, 8);
      e.fx.popup(p.x + p.w / 2, p.y - 14, "ガキン!", { sub: "ARMOR!", color: "#FACC15", size: 20 });
      e.sound.playTone(1250, 0.07, "square", 0.08, 700);
    }
    return true;
  }

  /* Embestida: el contacto con un enemigo lo aplasta (daño base ×5) o, si aguanta, lo aparta */
  ram(e, enemy) {
    if (enemy.gigaRamAt > e.elapsedTime) return;
    enemy.gigaRamAt = e.elapsedTime + GIGA_MODE.ramCooldown;
    const p = e.player;
    const dir = enemy.x + enemy.w / 2 >= p.x + p.w / 2 ? 1 : -1;
    e.damageEnemy(enemy, scaleHitDamage(GIGA_MODE.ramDamage, p.damageMul, enemy), "#FF9F1C", true);
    // Sólo se apartan los enemigos móviles (las torretas y pilones anclados no se mueven)
    if (enemy.alive && !enemy.alwaysActive && !enemy.invulnerable && typeof enemy.vx === "number") {
      enemy.x += dir * GIGA_MODE.ramPush;
    }
    e.shakeImpulse(dir, 0, 0.1);
    if (!enemy.alive) {
      e.fx.popup(enemy.x + enemy.w / 2, enemy.y - 20, "グシャ!", { sub: "CRUSH!", color: "#FF9F1C", size: 26 });
    }
  }

  /* Explosión ampliada al eliminar un enemigo con un ataque Giga */
  killBurst(e, x, y) {
    e.fx.shockwave(x, y, { radius: 150, color: "#FF9F1C", life: 0.3 });
    e.particles.emitRing(x, y, 70, "#FFB020", 0.3);
    e.particles.emit(x, y, 12, { color: "#FF6B00", speedMin: 120, speedMax: 320, sizeMin: 3, sizeMax: 7, gravity: 500, shape: "geometric" });
  }

  /* Halo de luz dinámica reforzado mientras dura la transformación */
  addLights(L, p, camX) {
    if (!this.active) return;
    const pulse = 0.85 + Math.sin(p.idleTime * 9) * 0.15;
    L.add(p.x + p.w / 2 - camX, p.y + p.h / 2, 420, p.gigaBlink ? "#FF2D2D" : "#FF9F1C", pulse, true);
  }
}

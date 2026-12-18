"use strict";
/* Enemigos del tercer bloque (sectores 21-30). Se colocan en los datos de nivel con su "type"
   (registro ENEMY_FACTORIES de js/entities/enemies.js) y usan la física simple de archetypes.js.

   · SparkHopper ("spark-hopper", Saltachispas): rana de circuitos que patrulla su plataforma. Si
     CosmoBot se acerca se agacha 0,5 s (aviso: chispas y "!") y salta hacia él; al caer libera dos
     ondas de chispas que corren por el suelo en ambos sentidos. Se esquivan saltando. Se puede
     pisar (2 HP). Config: { x, y (suelo), minX, maxX (bordes de su cuerpo) }.
   · BombKite ("bomb-kite", Cometa Bombardera): cometa de neón que vuela de lado a lado a altura
     fija. Cuando CosmoBot pasa por debajo parpadea 0,4 s y suelta una bomba que cae con gravedad
     y estalla al tocar suelo (onda de 90 px). Se dispara desde lejos o se pisa por arriba (2 HP).
     Config: { x, y (altura de vuelo), minX, maxX, speed }. */

/* ======================= SALTACHISPAS ======================= */
class SparkHopper {
  constructor(cfg) {
    this.type = "spark-hopper";
    this.w = 34;
    this.h = 28;
    this.x = cfg.x;
    this.y = cfg.y - this.h;
    this.minX = cfg.minX != null ? cfg.minX : cfg.x - 160;
    this.maxX = cfg.maxX != null ? cfg.maxX : cfg.x + 160;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.superValue = 36;
    this.bitValue = 12;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.state = "patrol";   // patrol | crouch | air | recover
    this.stateTimer = 0;
    this.cooldown = 0.6 + Math.random() * 0.6;
    this.trigger = cfg.trigger || 380;
    this.t = Math.random() * 6;
    this.grounded = false;
    this.waves = [];
    this.squash = 0;
  }

  get stompable() {
    return true;
  }

  getHazardBoxes() {
    return this.waves.map((w) => ({ x: w.x - 11, y: w.y - 16, w: 22, h: 16 }));
  }

  /* Onda de chispas a ras de suelo; se apaga al llegar a un borde o a una pared */
  updateWaves(dt) {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      w.x += w.dir * 300 * dt;
      const probe = { x: w.x - 2, y: w.y + 2, w: 4, h: 6 };
      const wall = { x: w.x - 8, y: w.y - 14, w: 16, h: 10 };
      let ground = false;
      let blocked = false;
      for (const pl of this.platforms || []) {
        if (pl.active === false) continue;
        if (rectsOverlap(probe, pl)) ground = true;
        if (rectsOverlap(wall, pl)) blocked = true;
      }
      if (w.life <= 0 || !ground || blocked) this.waves.splice(i, 1);
      else if (this.engine && Math.random() < 0.6) {
        this.engine.particles.emit(w.x, w.y - 4, 1, { color: Math.random() < 0.5 ? "#5EEAD4" : "#FDE047", speedMin: 30, speedMax: 110, angleMin: Math.PI * 1.15, angleMax: Math.PI * 1.85, gravity: 500, lifeMin: 0.15, lifeMax: 0.3 });
      }
    }
  }

  land(e) {
    const feet = this.y + this.h;
    const cx = this.x + this.w / 2;
    this.waves.push({ x: cx - 6, y: feet, dir: -1, life: 0.55 }, { x: cx + 6, y: feet, dir: 1, life: 0.55 });
    this.state = "recover";
    this.stateTimer = 0.55;
    this.cooldown = 1.3;
    this.vx = 0;
    this.squash = 0.3;
    if (e) {
      e.particles.emitRing(cx, feet - 4, 50, "#5EEAD4", 0.25);
      e.sound.playTone(180, 0.16, "square", 0.1, 70);
      if (e.shakeImpulse && Math.abs(cx - (e.player.x + e.player.w / 2)) < 520) e.shakeImpulse(0, 1, 0.08);
    }
  }

  update(dt, player) {
    if (!this.alive) return;
    const e = this.engine;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.squash > 0) this.squash -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    this.stateTimer -= dt;
    this.updateWaves(dt);

    const pcx = player.x + player.w / 2;
    const cx = this.x + this.w / 2;
    const dx = pcx - cx;
    const dy = player.y + player.h - (this.y + this.h);

    if (this.state === "patrol") {
      // Paseo lento por su tramo; mira siempre hacia CosmoBot si está cerca
      if (this.x <= this.minX) this.dir = 1;
      if (this.x + this.w >= this.maxX) this.dir = -1;
      if (this.grounded && !archGroundAhead(this, this.platforms, this.dir)) this.dir *= -1;
      this.vx = this.dir * 38;
      if (this.grounded && this.cooldown <= 0 && Math.abs(dx) < this.trigger && Math.abs(dy) < 220) {
        this.state = "crouch";
        this.stateTimer = 0.5;
        this.dir = dx >= 0 ? 1 : -1;
        this.vx = 0;
        if (e) e.sound.playTone(520, 0.12, "triangle", 0.08, 880);
      }
    } else if (this.state === "crouch") {
      this.vx = 0;
      this.dir = dx >= 0 ? 1 : -1;
      if (this.stateTimer <= 0) {
        // Salto hacia el punto donde está CosmoBot, sin salir de su patrulla
        const target = clamp(pcx - this.w / 2, this.minX, this.maxX - this.w);
        this.vx = clamp((target - this.x) / 0.85, -330, 330);
        this.vy = -640;
        this.grounded = false;
        this.state = "air";
        this.stateTimer = 2;
        if (e) e.sound.playTone(300, 0.14, "square", 0.08, 760);
      }
    } else if (this.state === "recover") {
      this.vx = 0;
      if (this.stateTimer <= 0) this.state = "patrol";
    }

    const wasAir = this.state === "air";
    const res = archMoveBody(this, dt, this.platforms);
    if (res.wall && this.state === "patrol") this.dir *= -1;
    if (wasAir && res.landed) this.land(e);
    else if (wasAir && this.stateTimer <= 0 && this.grounded) this.land(e);

    if (e && this.y > (e.level.pitY || 900) + 200) {
      this.alive = false;
      this.escaped = true;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    // Ondas de chispas
    for (const w of this.waves) {
      const sx = w.x - cameraX;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const a = clamp(w.life / 0.55, 0, 1);
      ctx.fillStyle = `rgba(94, 234, 212, ${0.75 * a})`;
      ctx.beginPath();
      ctx.moveTo(sx - 12, w.y);
      for (let k = 0; k <= 6; k++) ctx.lineTo(sx - 12 + k * 4, w.y - (k % 2 ? 16 : 6) - Math.random() * 4);
      ctx.lineTo(sx + 12, w.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -80 || sx > CANVAS_WIDTH + 80) return;
    const cx = sx + this.w / 2;
    const crouch = this.state === "crouch";
    const sq = this.squash > 0 ? 1 + this.squash : crouch ? 1.25 : this.state === "air" ? 0.85 : 1;

    ctx.save();
    archDrawShadow(ctx, cx, this.y + this.h + 1, 16);
    ctx.translate(cx, this.y + this.h);
    ctx.scale(sq, 1 / sq);
    // Patas traseras (muelles)
    ctx.strokeStyle = "#0F766E";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -8);
      ctx.lineTo(s * 16, -2);
      ctx.lineTo(s * 12, 0);
      ctx.stroke();
    }
    // Cuerpo: cúpula de circuito
    const hot = crouch || this.state === "air";
    ctx.shadowColor = hot ? "#FDE047" : "#2DD4BF";
    ctx.shadowBlur = hot ? 18 : 10;
    ctx.fillStyle = this.flashTimer > 0 ? "#FFFFFF" : hot ? "#99F6E4" : "#14B8A6";
    ctx.beginPath();
    ctx.ellipse(0, -13, 16, 13, 0, Math.PI, 0);
    ctx.lineTo(16, -6);
    ctx.quadraticCurveTo(0, 2, -16, -6);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // Pistas de circuito
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(-6, -16);
    ctx.lineTo(2, -16);
    ctx.moveTo(10, -8);
    ctx.lineTo(7, -13);
    ctx.stroke();
    // Ojos (miran a CosmoBot)
    ctx.fillStyle = PALETTE.deepBlue;
    for (const ex of [-6, 6]) {
      ctx.beginPath();
      ctx.arc(ex + this.dir * 2, -19, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = hot ? "#FDE047" : "#F0FDFA";
    for (const ex of [-6, 6]) ctx.fillRect(ex + this.dir * 3 - 1, -20.5, 2.4, 2.4);
    // Antena con chispa
    ctx.strokeStyle = "#0F766E";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(this.dir * 4, -33);
    ctx.stroke();
    ctx.fillStyle = hot ? "#FDE047" : "#5EEAD4";
    ctx.beginPath();
    ctx.arc(this.dir * 4, -34, 2.6 + (hot ? Math.random() * 1.5 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (crouch) {
      ctx.save();
      ctx.fillStyle = "#FDE047";
      ctx.font = "900 18px Montserrat, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = 10;
      ctx.fillText("!", cx, this.y - 16 - Math.abs(Math.sin(this.t * 16)) * 3);
      ctx.restore();
    }
  }
}

/* ======================= COMETA BOMBARDERA ======================= */

/* Bomba de la Cometa: cae con gravedad y avisa a su dueña al chocar con el suelo */
class KiteBomb extends Projectile {
  constructor(x, y, vx, vy, owner) {
    super(x, y, vx, vy, { owner: "enemy", w: 16, h: 16, color: "#F472B6", coreColor: "#FDF2F8" });
    this.kite = owner;
  }

  update(dt, platforms, cameraX, cameraY = 0) {
    this.age += dt;
    this.vy = Math.min(this.vy + 980 * dt, 720);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < cameraX - 260 || this.x > cameraX + CANVAS_WIDTH + 260 || this.y > cameraY + CANVAS_HEIGHT + 160) {
      this.active = false;
      return;
    }
    for (const plat of platforms) {
      if (plat.active !== false && rectsOverlap(this, plat)) {
        this.active = false;
        if (this.kite) this.kite.burst(this.x + this.w / 2, plat.y);
        return;
      }
    }
  }

  draw(ctx, cameraX) {
    const cx = this.x - cameraX + this.w / 2;
    const cy = this.y + this.h / 2;
    ctx.save();
    ctx.fillStyle = "#1E1B4B";
    ctx.strokeStyle = "#F472B6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const blink = Math.sin(this.age * 30) > 0;
    ctx.fillStyle = blink ? "#FDE047" : "#F472B6";
    ctx.shadowColor = "#F472B6";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy - 9, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class BombKite {
  constructor(cfg) {
    this.type = "bomb-kite";
    this.w = 48;
    this.h = 26;
    this.x = cfg.x;
    this.y = cfg.y;
    this.baseY = cfg.y;
    this.minX = cfg.minX != null ? cfg.minX : cfg.x - 240;
    this.maxX = cfg.maxX != null ? cfg.maxX : cfg.x + 240;
    this.speed = cfg.speed || 90;
    this.dir = cfg.dir || -1;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.airDrop = true;
    this.superValue = 40;
    this.bitValue = 14;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.state = "fly";      // fly | arm
    this.stateTimer = 0;
    this.cooldown = 1 + Math.random();
    this.t = Math.random() * 6;
    this.blasts = [];
    this.tail = [];
  }

  get stompable() {
    return true;
  }

  getHazardBoxes() {
    return this.blasts.filter((b) => b.t > 0.08).map((b) => ({ x: b.x - 45, y: b.y - 40, w: 90, h: 40 }));
  }

  /* Estallido de una de sus bombas al tocar suelo */
  burst(x, groundY) {
    this.blasts.push({ x, y: groundY, t: 0.32 });
    const e = this.engine;
    if (!e) return;
    e.particles.emit(x, groundY - 8, 16, { color: "#F472B6", speedMin: 80, speedMax: 260, angleMin: Math.PI * 1.05, angleMax: Math.PI * 1.95, gravity: 700, shape: "geometric", lifeMin: 0.3, lifeMax: 0.7 });
    e.particles.emitRing(x, groundY - 10, 70, "#F472B6", 0.3);
    e.sound.playNoiseBurst(0.22, 0.16, 420);
    if (e.shakeImpulse && Math.abs(x - (e.player.x + e.player.w / 2)) < 420) e.shakeImpulse(0, 1, 0.1);
  }

  update(dt, player, eps) {
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      this.blasts[i].t -= dt;
      if (this.blasts[i].t <= 0) this.blasts.splice(i, 1);
    }
    if (!this.alive) return;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    this.stateTimer -= dt;

    const cx = this.x + this.w / 2;
    const pcx = player.x + player.w / 2;
    const below = player.y > this.y + this.h + 20 && player.y < this.y + 560;

    if (this.state === "fly") {
      if (this.x <= this.minX) this.dir = 1;
      if (this.x + this.w >= this.maxX) this.dir = -1;
      this.x += this.dir * this.speed * dt;
      if (this.cooldown <= 0 && below && Math.abs(pcx - cx) < 70) {
        this.state = "arm";
        this.stateTimer = 0.4;
        if (this.engine) this.engine.sound.playTone(990, 0.08, "square", 0.07, 1320);
      }
    } else if (this.state === "arm") {
      this.x += this.dir * this.speed * 0.3 * dt;
      if (this.stateTimer <= 0) {
        eps.push(new KiteBomb(cx - 8, this.y + this.h - 2, this.dir * this.speed * 0.3, 60, this));
        this.state = "fly";
        this.cooldown = 1.6;
        if (this.engine) this.engine.sound.playTone(420, 0.12, "triangle", 0.08, 160);
      }
    }
    this.x = clamp(this.x, this.minX - 2, this.maxX - this.w + 2);
    this.y = this.baseY + Math.sin(this.t * 2.4) * 8;

    // Cola de la cometa (puntos que siguen al cuerpo)
    this.tail.unshift({ x: cx, y: this.y + this.h });
    if (this.tail.length > 14) this.tail.pop();
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    // Estallidos de las bombas
    for (const b of this.blasts) {
      const sx = b.x - cameraX;
      const k = 1 - b.t / 0.32;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(244, 114, 182, ${0.55 * (1 - k)})`;
      ctx.beginPath();
      ctx.ellipse(sx, b.y - 6, 20 + 30 * k, 10 + 30 * k, 0, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -100 || sx > CANVAS_WIDTH + 100) return;
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2;
    const armed = this.state === "arm";

    ctx.save();
    // Cola ondulante con lazos
    ctx.strokeStyle = "rgba(244, 114, 182, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    this.tail.forEach((p, i) => {
      const px = p.x - cameraX - this.dir * i * 3;
      const py = p.y + i * 2.2 + Math.sin(this.t * 6 + i * 0.7) * 3;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      if (i % 4 === 3) ctx.fillRect(px - 2, py - 2, 4, 4);
    });
    ctx.stroke();
    // Vela romboidal
    ctx.shadowColor = armed ? "#FDE047" : "#F472B6";
    ctx.shadowBlur = armed ? 20 : 12;
    ctx.fillStyle = this.flashTimer > 0 ? "#FFFFFF" : "#831843";
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx, cy - 13);
    ctx.lineTo(cx + 24, cy);
    ctx.lineTo(cx, cy + 13);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = armed && Math.sin(this.t * 40) > 0 ? "#FDE047" : "#F9A8D4";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx + 24, cy);
    ctx.moveTo(cx, cy - 13);
    ctx.lineTo(cx, cy + 13);
    ctx.stroke();
    // Ojo central
    ctx.fillStyle = "#FDF2F8";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = armed ? "#EF4444" : PALETTE.deepBlue;
    ctx.beginPath();
    ctx.arc(cx + this.dir * 1.5, cy + 1.5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Bomba colgando mientras se arma
    if (armed || this.cooldown <= 0) {
      ctx.fillStyle = "#1E1B4B";
      ctx.strokeStyle = "#F472B6";
      ctx.beginPath();
      ctx.arc(cx, this.y + this.h + 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

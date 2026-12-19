"use strict";
/* Enemigos del cuarto bloque (sectores 31-50, alas "Eclipse" y "Génesis"). Se colocan en los datos de
   nivel con su "type" (registro ENEMY_FACTORIES de js/entities/enemies.js) y usan la física simple de
   archetypes.js, igual que los de enemies-neo2.js.

   · ShieldBeetle ("shield-beetle", Escarabajo Escudo): patrulla su plataforma con un escudo de
     plasma delante. De frente desvía los disparos; si CosmoBot se le planta delante, baja la cabeza
     0,45 s (aviso: escudo amarillo y "!") y embiste un tramo corto. Se vence pisándolo, con el láser
     plantar desde arriba o disparándole por la espalda (3 HP).
     Config: { x, y (suelo), minX, maxX (bordes de su cuerpo), speed? }.
   · NovaOrb ("nova-orb", Orbe Nova): núcleo flotante que se mece en su sitio. Con CosmoBot cerca se
     carga 0,7 s (anillo que se cierra) y suelta una ráfaga de 8 proyectiles en estrella; alterna la
     estrella recta y la diagonal. Se pisa o se dispara (2 HP).
     Config: { x, y (centro de su vuelo), ampY?, range? }. */

/* ======================= ESCARABAJO ESCUDO ======================= */
class ShieldBeetle {
  constructor(cfg) {
    this.type = "shield-beetle";
    this.w = 40;
    this.h = 30;
    this.x = cfg.x;
    this.y = cfg.y - this.h;
    this.minX = cfg.minX != null ? cfg.minX : cfg.x - 160;
    this.maxX = cfg.maxX != null ? cfg.maxX : cfg.x + 160;
    this.speed = cfg.speed || 46;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;
    this.hp = 3;
    this.maxHp = 3;
    this.alive = true;
    this.superValue = 40;
    this.bitValue = 15;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.deflectFlash = 0;
    this.state = "patrol"; // patrol | brace | charge | recover
    this.stateTimer = 0;
    this.cooldown = 0.8;
    this.t = Math.random() * 6;
    this.grounded = false;
  }

  get stompable() {
    return true;
  }

  /* El escudo frontal desvía los disparos que le llegan de cara */
  deflects(shot) {
    return shot.vx * this.dir < 0;
  }

  onDeflect(engine, shot) {
    this.deflectFlash = 0.18;
    engine.particles.emit(shot.x + shot.w / 2, shot.y + shot.h / 2, 8, { color: "#FDE047", speedMin: 60, speedMax: 200, gravity: 0, lifeMin: 0.15, lifeMax: 0.3 });
    engine.sound.playEnemyHit();
    if (!this.msgCd || this.msgCd < engine.elapsedTime) {
      this.msgCd = engine.elapsedTime + 2;
      engine.addFloatText(this.x + this.w / 2, this.y - 12, "¡ESCUDO! · POR DETRÁS O PISOTÓN", "#FDE047");
    }
  }

  update(dt, player) {
    if (!this.alive) return;
    const e = this.engine;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.deflectFlash > 0) this.deflectFlash -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    this.stateTimer -= dt;

    const pcx = player.x + player.w / 2;
    const cx = this.x + this.w / 2;
    const dx = pcx - cx;
    const dy = player.y + player.h - (this.y + this.h);
    const near = Math.abs(dx) < 300 && Math.abs(dy) < 90;

    if (this.state === "patrol") {
      if (this.x <= this.minX) this.dir = 1;
      if (this.x + this.w >= this.maxX) this.dir = -1;
      if (this.grounded && !archGroundAhead(this, this.platforms, this.dir)) this.dir *= -1;
      // Con CosmoBot cerca se gira hacia él (el escudo siempre por delante)
      if (Math.abs(dx) < 420 && Math.abs(dy) < 160) this.dir = dx >= 0 ? 1 : -1;
      this.vx = this.dir * this.speed;
      if (this.grounded && this.cooldown <= 0 && near) {
        this.state = "brace";
        this.stateTimer = 0.45;
        this.vx = 0;
        if (e) e.sound.playTone(260, 0.14, "sawtooth", 0.07, 420);
      }
    } else if (this.state === "brace") {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.state = "charge";
        this.stateTimer = 0.6;
        if (e) e.sound.playTone(160, 0.2, "square", 0.08, 90);
      }
    } else if (this.state === "charge") {
      this.vx = this.dir * 250;
      const out = this.dir > 0 ? this.x + this.w >= this.maxX : this.x <= this.minX;
      if (this.stateTimer <= 0 || out || (this.grounded && !archGroundAhead(this, this.platforms, this.dir))) {
        this.state = "recover";
        this.stateTimer = 0.7;
        this.vx = 0;
        if (e) e.particles.emit(cx + this.dir * 20, this.y + this.h, 8, { color: "#A3E635", speedMin: 40, speedMax: 140, angleMin: Math.PI * 1.1, angleMax: Math.PI * 1.9, gravity: 500 });
      } else if (e && Math.random() < 0.5) {
        e.particles.emit(cx - this.dir * 18, this.y + this.h - 2, 1, { color: "#BEF264", speedMin: 20, speedMax: 80, gravity: 300, lifeMin: 0.15, lifeMax: 0.3 });
      }
    } else if (this.state === "recover") {
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.state = "patrol";
        this.cooldown = 1.1;
      }
    }

    const res = archMoveBody(this, dt, this.platforms);
    if (res.wall && this.state === "patrol") this.dir *= -1;
    this.x = clamp(this.x, this.minX - 2, this.maxX - this.w + 2);

    if (e && this.y > (e.level.pitY || 900) + 200) {
      this.alive = false;
      this.escaped = true;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -80 || sx > CANVAS_WIDTH + 80) return;
    const cx = sx + this.w / 2;
    const feet = this.y + this.h;
    const brace = this.state === "brace";
    const charge = this.state === "charge";
    const d = this.dir;

    ctx.save();
    archDrawShadow(ctx, cx, feet + 1, 20);
    ctx.translate(cx, feet);
    if (brace) ctx.translate(-d * Math.sin(this.t * 60) * 1.2, 0);
    // Patas (6, con paso alterno)
    ctx.strokeStyle = "#365314";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    const step = this.vx !== 0 ? Math.sin(this.t * (charge ? 30 : 12)) * 3 : 0;
    for (let i = -1; i <= 1; i++) {
      const lx = i * 10;
      const off = (i % 2 === 0 ? step : -step);
      ctx.beginPath();
      ctx.moveTo(lx, -8);
      ctx.lineTo(lx + 4 + off, -2);
      ctx.lineTo(lx + 2 + off, 0);
      ctx.stroke();
    }
    // Caparazón (élitros metálicos)
    ctx.shadowColor = "#A3E635";
    ctx.shadowBlur = charge ? 18 : 8;
    ctx.fillStyle = this.flashTimer > 0 ? "#FFFFFF" : "#4D7C0F";
    ctx.beginPath();
    ctx.ellipse(-d * 2, -15, 18, 14, 0, Math.PI, 0);
    ctx.lineTo(16 - d * 2, -7);
    ctx.lineTo(-20 - d * 2, -7);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#1A2E05";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-d * 2, -29);
    ctx.lineTo(-d * 2, -8);
    ctx.stroke();
    // Brillos de circuito en el caparazón
    ctx.fillStyle = "rgba(217, 249, 157, 0.75)";
    ctx.fillRect(-d * 2 - 11, -21, 6, 2);
    ctx.fillRect(-d * 2 + 5, -17, 6, 2);
    // Cabeza
    ctx.fillStyle = "#1A2E05";
    ctx.beginPath();
    ctx.arc(d * 16, -12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = brace || charge ? "#EF4444" : "#D9F99D";
    ctx.fillRect(d * 18 - 1.5, -15, 3, 3);
    // Escudo frontal de plasma (semicírculo)
    const hot = brace || charge || this.deflectFlash > 0;
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = hot ? "#FDE047" : "rgba(190, 242, 100, 0.85)";
    ctx.lineWidth = hot ? 4 : 3;
    ctx.shadowColor = hot ? "#FDE047" : "#A3E635";
    ctx.shadowBlur = hot ? 16 : 10;
    ctx.beginPath();
    const face = d > 0 ? 0 : Math.PI;
    ctx.arc(d * 18, -14, 15 + (this.deflectFlash > 0 ? 3 : 0), face - Math.PI / 2.1, face + Math.PI / 2.1, false);
    ctx.stroke();
    ctx.fillStyle = hot ? "rgba(253, 224, 71, 0.18)" : "rgba(163, 230, 53, 0.12)";
    ctx.beginPath();
    ctx.arc(d * 18, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (brace) {
      ctx.save();
      ctx.fillStyle = "#FDE047";
      ctx.font = "900 18px Montserrat, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = 10;
      ctx.fillText("!", cx, this.y - 14 - Math.abs(Math.sin(this.t * 16)) * 3);
      ctx.restore();
    }
    if (this.hp < this.maxHp) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(cx - 14, this.y - 8, 28, 4);
      ctx.fillStyle = "#A3E635";
      ctx.fillRect(cx - 13, this.y - 7, 26 * (this.hp / this.maxHp), 2);
    }
  }
}

/* ======================= ORBE NOVA ======================= */
class NovaOrb {
  constructor(cfg) {
    this.type = "nova-orb";
    this.w = 34;
    this.h = 34;
    this.x = cfg.x - this.w / 2;
    this.baseY = cfg.y - this.h / 2;
    this.y = this.baseY;
    this.ampY = cfg.ampY != null ? cfg.ampY : 18;
    this.range = cfg.range || 440;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.airDrop = true;
    this.superValue = 42;
    this.bitValue = 14;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.state = "idle"; // idle | charge
    this.stateTimer = 0;
    this.cooldown = 1 + Math.random() * 0.8;
    this.diagonal = false;
    this.t = Math.random() * 6;
  }

  get stompable() {
    return true;
  }

  update(dt, player, eps) {
    if (!this.alive) return;
    const e = this.engine;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    this.stateTimer -= dt;
    this.y = this.baseY + Math.sin(this.t * 1.8) * this.ampY;

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const dist = Math.hypot(player.x + player.w / 2 - cx, player.y + player.h / 2 - cy);

    if (this.state === "idle") {
      if (this.cooldown <= 0 && dist < this.range) {
        this.state = "charge";
        this.stateTimer = 0.7;
        if (e) e.sound.playTone(330, 0.5, "sine", 0.06, 990);
      }
    } else if (this.state === "charge" && this.stateTimer <= 0) {
      const speed = 215;
      const base = this.diagonal ? Math.PI / 8 : 0;
      for (let k = 0; k < 8; k++) {
        const a = base + (k * Math.PI) / 4;
        eps.push(new Projectile(cx - 6, cy - 6, Math.cos(a) * speed, Math.sin(a) * speed, { owner: "enemy", w: 12, h: 12, color: "#38BDF8", coreColor: "#F0F9FF" }));
      }
      this.diagonal = !this.diagonal;
      this.state = "idle";
      this.cooldown = 2.4;
      if (e) {
        e.particles.emitRing(cx, cy, 60, "#38BDF8", 0.3);
        e.sound.playTone(880, 0.12, "square", 0.07, 220);
      }
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -80 || sx > CANVAS_WIDTH + 80) return;
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2;
    const charging = this.state === "charge";
    const k = charging ? 1 - clamp(this.stateTimer / 0.7, 0, 1) : 0;

    ctx.save();
    // Anillo de carga que se cierra sobre el núcleo
    if (charging) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + k * 0.6})`;
      ctx.lineWidth = 2 + k * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 52 - k * 30, 0, Math.PI * 2);
      ctx.stroke();
      // Las 8 direcciones de la próxima ráfaga
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.25 + k * 0.4})`;
      ctx.lineWidth = 1.5;
      const base = this.diagonal ? Math.PI / 8 : 0;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = base + (i * Math.PI) / 4;
        ctx.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
        ctx.lineTo(cx + Math.cos(a) * (30 + k * 18), cy + Math.sin(a) * (30 + k * 18));
      }
      ctx.stroke();
    }
    // Pétalos orbitando
    ctx.fillStyle = "#0C4A6E";
    for (let i = 0; i < 4; i++) {
      const a = this.t * 2.2 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19, 6, 3.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    // Núcleo
    ctx.shadowColor = charging ? "#FDE047" : "#38BDF8";
    ctx.shadowBlur = 14 + k * 14;
    const g = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 16);
    g.addColorStop(0, this.flashTimer > 0 ? "#FFFFFF" : "#F0F9FF");
    g.addColorStop(0.5, charging ? "#FDE047" : "#38BDF8");
    g.addColorStop(1, "#075985");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 14 + k * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Ojo
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 4, 6 - k * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.hp < this.maxHp) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(cx - 12, this.y - 10, 24, 4);
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(cx - 11, this.y - 9, 22 * (this.hp / this.maxHp), 2);
    }
  }
}

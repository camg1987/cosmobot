"use strict";
/* Proyectiles */

/* =======================================================================
   6. PROYECTILES (Blaster de CosmoBot y Proyectiles de Hover-Eye)
   ======================================================================= */
class Projectile {
  constructor(x, y, vx, vy, options = {}) {
    this.x = x;
    this.y = y;
    this.w = options.w || 14;
    this.h = options.h || 6;
    this.vx = vx;
    this.vy = vy;
    this.owner = options.owner || "player";
    this.color = options.color || PALETTE.neonBlue;
    this.coreColor = options.coreColor || PALETTE.white;
    this.damage = options.damage || 1;
    this.splashRadius = options.splashRadius || 0;
    this.pierceShield = Boolean(options.pierceShield);
    this.weaponType = options.weaponType || "blaster";
    this.damageMul = 1; // multiplicador Giga que se aplica al impactar (scaleHitDamage)
    this.giga = false;
    this.active = true;
    this.age = 0;
  }

  /* Disparo del Modo Giga: más grande (alrededor de su centro), más veloz y con daño ×mul */
  empower(mul) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    this.w *= GIGA_MODE.shotSizeMul;
    this.h *= GIGA_MODE.shotSizeMul;
    this.x = cx - this.w / 2;
    this.y = cy - this.h / 2;
    this.vx *= GIGA_MODE.shotSpeedMul;
    this.vy *= GIGA_MODE.shotSpeedMul;
    this.damageMul = mul;
    this.giga = true;
  }

  update(dt, platforms, cameraX, cameraY = 0) {
    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (
      this.x < cameraX - 200 ||
      this.x > cameraX + CANVAS_WIDTH + 200 ||
      this.y < cameraY - 110 ||
      this.y > cameraY + CANVAS_HEIGHT + 110
    ) {
      this.active = false;
      return;
    }

    for (const plat of platforms) {
      if (plat.active !== false && rectsOverlap(this, plat)) {
        this.active = false;
        return;
      }
    }
  }

  draw(ctx, cameraX) {
    const sx = this.x - cameraX;
    const sy = this.y;

    ctx.save();
    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.weaponType === "heavyplasma" ? 18 : 12;

    if (this.giga) {
      // Modo Giga: estela de fuego incandescente detrás del disparo
      const dir = Math.sign(this.vx) || 1;
      const flick = 0.85 + Math.sin(this.age * 40) * 0.15;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#FF6B00";
      ctx.beginPath();
      ctx.ellipse(sx + this.w / 2 - dir * this.w * 0.55, sy + this.h / 2, this.w * 1.05 * flick, this.h * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = "#FFB020";
      ctx.beginPath();
      ctx.ellipse(sx + this.w / 2 - dir * this.w * 0.2, sy + this.h / 2, this.w * 0.7, this.h * 0.7 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.shadowColor = "#FF9F1C";
      ctx.shadowBlur = 24;
    }

    if (this.owner === "enemy") {
      const cx = sx + this.w / 2;
      const cy = sy + this.h / 2;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(cx, cy, this.w / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.coreColor;
      ctx.beginPath();
      ctx.arc(cx, cy, this.w * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.weaponType === "sonic") {
      // Pulso sónico de la CosmoPad: arcos concéntricos expansivos
      const cx = sx + this.w / 2;
      const cy = sy + this.h / 2;
      const grow = 1 + Math.min(0.6, this.age * 1.4);
      ctx.strokeStyle = this.color;
      ctx.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 1 - k * 0.28;
        ctx.lineWidth = 3.2 - k * 0.8;
        ctx.beginPath();
        ctx.arc(cx - k * 7, cy, (this.h / 2) * grow, -1.05, 1.05);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.white;
      ctx.beginPath();
      ctx.arc(cx + 2, cy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.weaponType === "heavyplasma") {
      const cx = sx + this.w / 2;
      const cy = sy + this.h / 2;
      const r = this.w / 2;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.superGold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2 + Math.sin(this.age * 28) * 1.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = PALETTE.white;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const angle = Math.atan2(this.vy, this.vx);
      ctx.translate(sx + this.w / 2, sy + this.h / 2);
      ctx.rotate(angle);
      const hw = this.w / 2;
      const hh = this.h / 2;

      const grad = ctx.createLinearGradient(-hw - 12, 0, hw, 0);
      grad.addColorStop(0, "rgba(0, 240, 255, 0)");
      grad.addColorStop(1, this.color);
      ctx.fillStyle = grad;
      ctx.fillRect(-hw - 12, -hh + 1, this.w + 12, this.h - 2);

      drawRoundedRect(ctx, -hw, -hh, this.w, this.h, 3);
      ctx.fillStyle = this.color;
      ctx.fill();

      drawRoundedRect(ctx, -hw + 2, -hh + 1.5, this.w - 4, this.h - 3, 2);
      ctx.fillStyle = this.coreColor;
      ctx.fill();
    }

    ctx.restore();
  }
}


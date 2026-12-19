"use strict";
/* Enemigos clásicos (sectores 1-5) */

/* =======================================================================
   7. ENEMIGOS: CRAWLER-01 Y HOVER-EYE
   ======================================================================= */
class Crawler01 {
  constructor(config) {
    this.type = "crawler-01";
    this.w = 34;
    this.h = 26;
    this.x = config.x;
    this.y = config.y - this.h;
    this.minX = config.minX;
    this.maxX = config.maxX - this.w;
    this.speed = config.speed || 80;
    this.dir = 1;
    this.hp = 1;
    this.maxHp = 1;
    this.superValue = PHYSICS.superChargeCrawler;
    this.alive = true;
    this.wheelAngle = 0;
    this.animTime = Math.random() * 10;
    this.turnBounce = 0;
    this.laserHitCooldown = 0;
    this.flashTimer = 0;
  }

  update(dt) {
    if (!this.alive) return;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.turnBounce > 0) this.turnBounce = Math.max(0, this.turnBounce - dt);

    this.animTime += dt;
    this.x += this.dir * this.speed * dt;
    this.wheelAngle += this.dir * this.speed * dt * 0.14;

    if (this.x <= this.minX) {
      this.x = this.minX;
      this.dir = 1;
      this.turnBounce = 0.25;
    } else if (this.x >= this.maxX) {
      this.x = this.maxX;
      this.dir = -1;
      this.turnBounce = 0.25;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    const sy = this.y;
    if (sx + this.w < -50 || sx > CANVAS_WIDTH + 50) return;

    const t = this.animTime;
    const bob = Math.abs(Math.sin(t * 11)) * -2.6 - this.turnBounce * 9;
    const bodyTilt = this.dir * 0.08 + Math.sin(t * 13) * 0.055;
    const jawSnap = Math.abs(Math.sin(t * 14)) * 0.48;

    ctx.save();
    // Sombra dinámica en el suelo
    ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
    ctx.beginPath();
    ctx.ellipse(sx + this.w / 2, sy + this.h + 1, 16 + Math.sin(t * 11) * 1.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Patas mecánicas laterales articuladas (2 pares haciendo movimiento de araña/pistón)
    const legOffsets = [-10, 0, 10];
    for (let i = 0; i < legOffsets.length; i++) {
      const phase = t * 14 + i * 2.1;
      const hipX = sx + this.w / 2 + legOffsets[i];
      const hipY = sy + this.h - 11 + bob * 0.6;
      const kneeX = hipX + Math.sin(phase) * 5;
      const kneeY = hipY + 4 + Math.cos(phase) * 2.5;
      const footX = hipX + Math.sin(phase + 0.5) * 6;
      const footY = sy + this.h - 2 - Math.max(0, Math.sin(phase)) * 3.5;

      ctx.strokeStyle = PALETTE.deepBlue;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.fillStyle = PALETTE.energyOrange;
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ruedas motrices girando con radios
    const wheelPositions = [sx + 8, sx + this.w - 8];
    for (const wx of wheelPositions) {
      const wy = sy + this.h - 5.5;
      ctx.fillStyle = PALETTE.deepBlue;
      ctx.beginPath();
      ctx.arc(wx, wy, 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.energyOrange;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(this.wheelAngle) * 4.4, wy + Math.sin(this.wheelAngle) * 4.4);
      ctx.lineTo(wx - Math.cos(this.wheelAngle) * 4.4, wy - Math.sin(this.wheelAngle) * 4.4);
      ctx.moveTo(wx + Math.cos(this.wheelAngle + Math.PI / 2) * 4.4, wy + Math.sin(this.wheelAngle + Math.PI / 2) * 4.4);
      ctx.lineTo(wx - Math.cos(this.wheelAngle + Math.PI / 2) * 4.4, wy - Math.sin(this.wheelAngle + Math.PI / 2) * 4.4);
      ctx.stroke();
    }

    // Cuerpo articulado con inclinación y rebote frenético
    ctx.translate(sx + this.w / 2, sy + this.h / 2 + bob);
    ctx.rotate(bodyTilt);
    ctx.scale(this.dir, 1);

    // Pinzas frontales que muerden rítmicamente
    ctx.save();
    ctx.translate(14, 1);
    ctx.fillStyle = "#94A3B8";
    ctx.strokeStyle = PALETTE.deepBlue;
    ctx.lineWidth = 1.4;
    // Pinza superior
    ctx.save();
    ctx.rotate(-jawSnap - 0.15);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(8, -3);
    ctx.lineTo(5, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Pinza inferior
    ctx.save();
    ctx.rotate(jawSnap + 0.15);
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(8, 3);
    ctx.lineTo(5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Rotor / radar superior giratorio
    const rotorW = 6 + Math.abs(Math.cos(t * 16)) * 10;
    ctx.fillStyle = PALETTE.energyOrange;
    ctx.fillRect(-rotorW / 2, -16, rotorW, 2.5);
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(-1.5, -14, 3, 5);

    // Dos antenas elásticas locas en la espalda
    for (const aIdx of [-1, 1]) {
      const whip = Math.sin(t * 18 + aIdx * 1.4) * 5;
      ctx.strokeStyle = PALETTE.deepBlue;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6 + aIdx * 3, -9);
      ctx.quadraticCurveTo(-10 + whip * 0.5, -16, -12 + whip, -20);
      ctx.stroke();

      ctx.fillStyle = aIdx > 0 ? PALETTE.energyOrange : "#FEF08A";
      ctx.beginPath();
      ctx.arc(-12 + whip, -20, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chasis blindado con volumen 3D
    drawRoundedRect(ctx, -15, -11, 30, 17, 7);
    if (this.flashTimer > 0) {
      ctx.shadowColor = PALETTE.white;
      ctx.shadowBlur = 14;
      ctx.fillStyle = PALETTE.white;
    } else {
      const bodyGrad = ctx.createLinearGradient(0, -11, 0, 6);
      bodyGrad.addColorStop(0, "#475569");
      bodyGrad.addColorStop(0.45, PALETTE.slateBlue);
      bodyGrad.addColorStop(1, "#0F172A");
      ctx.fillStyle = bodyGrad;
    }
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.flashTimer > 0 ? PALETTE.white : PALETTE.deepBlue;
    ctx.stroke();

    if (this.flashTimer > 0) {
      ctx.restore();
      return;
    }

    // Tubo de escape trasero con bocanada de vapor animada
    ctx.fillStyle = "#334155";
    ctx.fillRect(-17, -6, 4, 5);
    const puffPhase = (t * 3.4) % 1;
    ctx.fillStyle = `rgba(226, 232, 240, ${(1 - puffPhase) * 0.45})`;
    ctx.beginPath();
    ctx.arc(-19 - puffPhase * 9, -5 - puffPhase * 7, 2 + puffPhase * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Placa dorsal metálica biselada (efecto 2.5D superior)
    drawRoundedRect(ctx, -11, -10, 20, 4.5, 2);
    ctx.fillStyle = "#94A3B8";
    ctx.fill();

    // Visor y pupila loca móvil + barrido láser
    ctx.shadowColor = PALETTE.energyOrange;
    ctx.shadowBlur = 9 + Math.sin(t * 10) * 3;
    drawRoundedRect(ctx, 2, -5, 10, 7, 2.5);
    ctx.fillStyle = PALETTE.energyOrange;
    ctx.fill();

    // Pupila que mira ligeramente arriba/abajo al patrullar
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(8 + Math.sin(t * 9) * 1.2, -1.5 + Math.cos(t * 12) * 1.2, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class HoverEye {
  constructor(config) {
    this.type = "hover-eye";
    this.w = 34;
    this.h = 34;
    this.x = config.x;
    this.baseY = config.y;
    this.y = config.y;
    this.ampY = config.ampY || 28;
    this.speed = config.speed || 2.2;
    this.timer = config.phase || 0;
    this.animTime = Math.random() * 10;
    this.hp = 2;
    this.maxHp = 2;
    this.superValue = PHYSICS.superChargeHoverEye;
    this.alive = true;
    this.shootCooldown = 1.6 + Math.random() * 1.2;
    this.laserHitCooldown = 0;
    this.flashTimer = 0;
    this.recoilTimer = 0;
    this.aimAngle = Math.PI;
  }

  update(dt, player, enemyProjectiles) {
    if (!this.alive) return;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.recoilTimer > 0) this.recoilTimer -= dt;

    this.animTime += dt;
    this.timer += dt * this.speed;
    this.y = this.baseY + Math.sin(this.timer) * this.ampY;

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dx = px - cx;
    const dy = py - cy;
    this.aimAngle = Math.atan2(dy, dx);

    this.shootCooldown -= dt;
    if (this.shootCooldown <= 0) {
      this.shootCooldown = 3.0;
      const dist = Math.hypot(dx, dy);

      if (dist < 650 && dist > 1) {
        this.recoilTimer = 0.22;
        const speed = 210;
        enemyProjectiles.push(
          new Projectile(cx - 5, cy - 5, (dx / dist) * speed, (dy / dist) * speed, {
            w: 11,
            h: 11,
            owner: "enemy",
            color: "#FF3B30",
            coreColor: "#FEF08A"
          })
        );
      }
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    const sy = this.y;
    if (sx + this.w < -50 || sx > CANVAS_WIDTH + 50) return;

    const t = this.animTime;
    const charging = this.shootCooldown < 0.5;
    const jitterX = charging ? (Math.random() - 0.5) * 3 : Math.sin(t * 7) * 1.2;
    const jitterY = charging ? (Math.random() - 0.5) * 3 : Math.cos(t * 5) * 1.2;
    const recoilOffset = this.recoilTimer > 0 ? -Math.cos(this.aimAngle) * 5 : 0;

    const cx = sx + this.w / 2 + jitterX + recoilOffset;
    const cy = sy + this.h / 2 + jitterY;

    ctx.save();

    // 3 tentáculos / estabilizadores inferiores mecánicos que se agitan
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(t * (9 + i * 2) + i) * 7;
      const baseX = cx + i * 7;
      const baseY = cy + 12;
      ctx.strokeStyle = PALETTE.metalMid;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX + sway * 0.5, baseY + 8, baseX + sway, baseY + 15);
      ctx.stroke();

      ctx.fillStyle = PALETTE.neonBlue;
      ctx.beginPath();
      ctx.arc(baseX + sway, baseY + 15, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Aletas laterales articuladas que aletean como loco
    const flapSpeed = charging ? 26 : 12;
    for (const side of [-1, 1]) {
      const flap = Math.sin(t * flapSpeed + (side > 0 ? 0 : 0.4)) * 0.55;
      ctx.save();
      ctx.translate(cx + side * 14, cy - 2);
      ctx.rotate(side * (-0.3 + flap));
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = PALETTE.neonBlue;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(side * 12, -9);
      ctx.lineTo(side * 9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Micro-satélites orbitales 3D (mitad trasera detrás de la esfera)
    const orbitSpeed = charging ? 5.0 : 2.6;
    for (let s = 0; s < 3; s++) {
      const ang = t * orbitSpeed + s * ((Math.PI * 2) / 3);
      const depth = Math.sin(ang);
      if (depth < 0) {
        const ox = cx + Math.cos(ang) * 24;
        const oy = cy + depth * 9;
        const rad = 2.6 + (depth + 1) * 0.8;
        ctx.fillStyle = "rgba(0, 240, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Doble anillo giroscópico girando en sentidos opuestos
    ctx.strokeStyle = "rgba(0, 240, 255, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 22, 8, Math.sin(t * 3) * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 107, 0, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20, 7, -Math.cos(t * 4) * 0.65, 0, Math.PI * 2);
    ctx.stroke();

    // Esfera central con sombreado 3D radial
    if (this.flashTimer > 0) {
      ctx.shadowColor = PALETTE.white;
      ctx.shadowBlur = 16;
      ctx.fillStyle = PALETTE.white;
    } else {
      const sphereGrad = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 15.5);
      sphereGrad.addColorStop(0, "#64748B");
      sphereGrad.addColorStop(0.55, PALETTE.slateBlue);
      sphereGrad.addColorStop(1, "#090D1F");
      ctx.fillStyle = sphereGrad;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.flashTimer > 0 ? PALETTE.white : PALETTE.metalMid;
    ctx.stroke();

    if (this.flashTimer > 0) {
      ctx.restore();
      return;
    }

    // Reflejo especular 3D en la carcasa
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy - 6, 4.2, 2.2, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Ojo rojo que apunta activamente hacia CosmoBot
    const lookX = Math.cos(this.aimAngle) * 3.8;
    const lookY = Math.sin(this.aimAngle) * 3.8;
    ctx.shadowColor = charging ? "#FF3B30" : PALETTE.energyOrange;
    ctx.shadowBlur = charging ? 18 : 10;
    ctx.fillStyle = charging ? "#FF3B30" : PALETTE.energyOrange;
    ctx.beginPath();
    ctx.arc(cx + lookX * 0.6, cy + lookY * 0.6, charging ? 8.2 : 6.8, 0, Math.PI * 2);
    ctx.fill();

    // Pupila brillante loca
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(cx + lookX, cy + lookY, charging ? 3.2 : 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Micro-satélites orbitales 3D (mitad delantera frente a la esfera)
    for (let s = 0; s < 3; s++) {
      const ang = t * orbitSpeed + s * ((Math.PI * 2) / 3);
      const depth = Math.sin(ang);
      if (depth >= 0) {
        const ox = cx + Math.cos(ang) * 24;
        const oy = cy + depth * 9;
        const rad = 2.8 + depth * 1.4;
        ctx.save();
        ctx.shadowColor = PALETTE.neonBlue;
        ctx.shadowBlur = 8;
        ctx.fillStyle = PALETTE.white;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Barra de vida (2 HP) si fue golpeado
    if (this.hp < this.maxHp) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(cx - 12, sy - 10, 24, 4);
      ctx.fillStyle = PALETTE.energyOrange;
      ctx.fillRect(cx - 11, sy - 9, 22 * (this.hp / this.maxHp), 2);
    }

    ctx.restore();
  }
}

/* Turret-X: Torreta estática anclada en pared o techo/suelo que dispara ráfagas en ángulo (2 HP) */
class TurretX {
  constructor(config) {
    this.type = "turret-x";
    this.w = 32;
    this.h = 32;
    this.x = config.x;
    this.y = config.y;
    this.mount = config.mount || "ceiling"; // "ceiling" | "floor" | "wall-left" | "wall-right"
    this.hp = 2;
    this.maxHp = 2;
    this.superValue = PHYSICS.superChargeTurretX;
    this.alive = true;
    this.laserHitCooldown = 0;
    this.flashTimer = 0;
    this.animTime = Math.random() * 10;
    this.recoil = 0;

    // Ráfagas de 3 proyectiles en ángulo cada 2.7s
    this.burstCooldown = 1.4 + Math.random() * 0.8;
    this.burstShotsLeft = 0;
    this.burstStepTimer = 0;
    this.barrelAngle = this.getDefaultAngle();
  }

  getDefaultAngle() {
    if (this.mount === "wall-left") return Math.PI;
    if (this.mount === "wall-right") return 0;
    if (this.mount === "floor") return -Math.PI / 2;
    return Math.PI / 2;
  }

  update(dt, player, enemyProjectiles) {
    if (!this.alive) return;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 18);

    this.animTime += dt;

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);

    // Apuntar suavemente hacia CosmoBot dentro del arco válido del anclaje
    let targetAngle = Math.atan2(dy, dx);
    if (this.mount === "ceiling") {
      targetAngle = clamp(targetAngle, 0.25, Math.PI - 0.25);
    } else if (this.mount === "floor") {
      targetAngle = clamp(targetAngle, -Math.PI + 0.25, -0.25);
    } else if (this.mount === "wall-left") {
      if (Math.cos(targetAngle) > -0.2) {
        targetAngle = dy >= 0 ? Math.PI - 0.55 : -Math.PI + 0.55;
      }
    } else if (this.mount === "wall-right") {
      targetAngle = clamp(targetAngle, -1.25, 1.25);
    }

    const angleDiff = Math.atan2(
      Math.sin(targetAngle - this.barrelAngle),
      Math.cos(targetAngle - this.barrelAngle)
    );
    this.barrelAngle += angleDiff * Math.min(1, dt * 6);

    // Control de ráfagas de 3 disparos en ángulo
    if (this.burstShotsLeft > 0) {
      this.burstStepTimer -= dt;
      if (this.burstStepTimer <= 0) {
        const spread = (this.burstShotsLeft - 2) * 0.14; // -0.14, 0, +0.14 rad
        const shotAngle = this.barrelAngle + spread;
        const speed = 265;
        const muzzleX = cx + Math.cos(shotAngle) * 16;
        const muzzleY = cy + Math.sin(shotAngle) * 16;
        enemyProjectiles.push(
          new Projectile(muzzleX - 4, muzzleY - 4, Math.cos(shotAngle) * speed, Math.sin(shotAngle) * speed, {
            w: 9,
            h: 9,
            owner: "enemy",
            color: PALETTE.energyOrange,
            coreColor: PALETTE.white
          })
        );
        this.recoil = 5;
        this.burstShotsLeft -= 1;
        this.burstStepTimer = 0.14;
      }
    } else {
      this.burstCooldown -= dt;
      if (this.burstCooldown <= 0) {
        this.burstCooldown = 2.7;
        if (dist < 660) {
          this.burstShotsLeft = 3;
          this.burstStepTimer = 0;
        }
      }
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    const sy = this.y;
    if (sx + this.w < -40 || sx > CANVAS_WIDTH + 40) return;

    const cx = sx + this.w / 2;
    const cy = sy + this.h / 2;
    const charging = this.burstCooldown < 0.45 || this.burstShotsLeft > 0;

    ctx.save();

    // Láser guía sutil justo antes de disparar la ráfaga
    if (charging) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 107, 0, 0.35)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(this.barrelAngle) * 180, cy + Math.sin(this.barrelAngle) * 180);
      ctx.stroke();
      ctx.restore();
    }

    // Placa base anclada a pared o techo
    ctx.fillStyle = PALETTE.deepBlue;
    if (this.mount === "wall-left") {
      drawRoundedRect(ctx, sx + this.w - 8, sy + 3, 8, this.h - 6, 3);
    } else if (this.mount === "wall-right") {
      drawRoundedRect(ctx, sx, sy + 3, 8, this.h - 6, 3);
    } else if (this.mount === "floor") {
      drawRoundedRect(ctx, sx + 3, sy + this.h - 8, this.w - 6, 8, 3);
    } else {
      drawRoundedRect(ctx, sx + 3, sy, this.w - 6, 8, 3);
    }
    ctx.fill();

    // Cañón articulado rotatorio con retroceso y manguito hidráulico 3D
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.barrelAngle);
    const barrelGrad = ctx.createLinearGradient(0, -5, 0, 5);
    barrelGrad.addColorStop(0, "#94A3B8");
    barrelGrad.addColorStop(0.5, "#475569");
    barrelGrad.addColorStop(1, "#1E293B");
    drawRoundedRect(ctx, 2 - this.recoil, -5, 18, 10, 3);
    ctx.fillStyle = barrelGrad;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = PALETTE.deepBlue;
    ctx.stroke();

    ctx.fillStyle = charging ? "#FF3B30" : PALETTE.energyOrange;
    ctx.fillRect(16 - this.recoil, -3.5, 4, 7);
    ctx.restore();

    // Cúpula blindada central 3D + turbina giratoria
    if (this.flashTimer > 0) {
      ctx.shadowColor = PALETTE.white;
      ctx.shadowBlur = 16;
      ctx.fillStyle = PALETTE.white;
    } else {
      const domeGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 13);
      domeGrad.addColorStop(0, "#64748B");
      domeGrad.addColorStop(0.6, PALETTE.slateBlue);
      domeGrad.addColorStop(1, "#090D1F");
      ctx.fillStyle = domeGrad;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.flashTimer > 0 ? PALETTE.white : PALETTE.metalMid;
    ctx.stroke();

    if (this.flashTimer > 0) {
      ctx.restore();
      return;
    }

    // Aspas de ventilación girando en el rotor
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.animTime * (charging ? 14 : 5));
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 1.6;
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 9, Math.sin(ang) * 9);
      ctx.stroke();
    }
    ctx.restore();

    // Sensor óptico naranja parpadeante
    ctx.shadowColor = charging ? "#FF3B30" : PALETTE.energyOrange;
    ctx.shadowBlur = charging ? 14 : 7;
    ctx.fillStyle = charging ? "#FF3B30" : PALETTE.energyOrange;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5 + Math.sin(this.animTime * 9) * 0.7, 0, Math.PI * 2);
    ctx.fill();

    if (this.hp < this.maxHp) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(cx - 12, sy - 9, 24, 4);
      ctx.fillStyle = PALETTE.energyOrange;
      ctx.fillRect(cx - 11, sy - 8, 22 * (this.hp / this.maxHp), 2);
    }

    ctx.restore();
  }
}

/* Registro de los enemigos que se pueden colocar en los datos de un nivel (level.enemies[].type).
   Las clases se resuelven al crear el enemigo, así que pueden estar en ficheros cargados después
   (archetypes.js, enemies-neo2.js). El validador de niveles usa estas claves como tipos conocidos. */
const ENEMY_FACTORIES = {
  "crawler-01": (cfg) => new Crawler01(cfg),
  "hover-eye": (cfg) => new HoverEye(cfg),
  "turret-x": (cfg) => new TurretX(cfg),
  "kamikaze-circuit": (cfg) => new KamikazeCircuit(cfg),
  "prism-turret": (cfg) => new PrismTurret(cfg),
  "pylon-battery": (cfg) => new PylonBattery(cfg),
  "glitch-mimic": (cfg) => new GlitchMimic(cfg),
  "spark-hopper": (cfg) => new SparkHopper(cfg),
  "bomb-kite": (cfg) => new BombKite(cfg),
  "shield-beetle": (cfg) => new ShieldBeetle(cfg),
  "nova-orb": (cfg) => new NovaOrb(cfg)
};

function createEnemyFromConfig(cfg) {
  const make = ENEMY_FACTORIES[cfg.type] || ENEMY_FACTORIES["crawler-01"];
  return make(cfg);
}


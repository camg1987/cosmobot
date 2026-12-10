"use strict";
/* Utilidades, colisiones y plataformas */

/* =======================================================================
   4. UTILIDADES Y COLISIONES
   ======================================================================= */
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function createPlatformsForLevel(level) {
  return level.platforms.map((p) => ({
    ...p,
    baseX: p.x,
    baseY: p.y,
    deltaX: 0,
    deltaY: 0,
    timer: p.phase || 0,
    active: true,
    fragileState: "idle", // "idle" | "shaking" | "broken"
    fragileTimer: 0
  }));
}

function updatePlatforms(platforms, dt, particles, sound) {
  for (const plat of platforms) {
    plat.deltaX = 0;
    plat.deltaY = 0;

    if (plat.kind === "moving") {
      const prevX = plat.x;
      const prevY = plat.y;

      const angularSpeed = (plat.speed || 90) / Math.max(1, plat.range || 100);
      plat.timer += dt * angularSpeed;
      const factor = 0.5 - 0.5 * Math.cos(plat.timer);

      if (plat.moveAxis === "y") {
        plat.y = plat.baseY + factor * plat.range;
      } else {
        plat.x = plat.baseX + factor * plat.range;
      }

      plat.deltaX = plat.x - prevX;
      plat.deltaY = plat.y - prevY;
    } else if (plat.kind === "fragile") {
      if (plat.fragileState === "shaking") {
        plat.fragileTimer -= dt;
        if (plat.fragileTimer <= 0) {
          plat.fragileState = "broken";
          plat.active = false;
          plat.fragileTimer = 3.0; // Reaparece a los 3 segundos
          if (sound) sound.playFragileBreak();
          if (particles) {
            particles.emit(plat.x + plat.w / 2, plat.y + plat.h / 2, 16, {
              color: PALETTE.energyOrange,
              speedMin: 40,
              speedMax: 160,
              sizeMin: 2.5,
              sizeMax: 5
            });
          }
        }
      } else if (plat.fragileState === "broken") {
        plat.fragileTimer -= dt;
        if (plat.fragileTimer <= 0) {
          plat.fragileState = "idle";
          plat.active = true;
          plat.fragileTimer = 0;
          if (particles) {
            particles.emit(plat.x + plat.w / 2, plat.y + plat.h / 2, 10, {
              color: PALETTE.neonBlue,
              speedMin: 20,
              speedMax: 90,
              gravity: -40
            });
          }
        }
      }
    }
  }
}


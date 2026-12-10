"use strict";
/* Cámara cinematográfica, zoom del jugador, sacudida y conversión pantalla → mundo (antes en engine.js). */

Object.assign(GameEngine.prototype, {
  /* Coordenadas de pantalla (clientX / clientY) → mundo, deshaciendo el zoom del jugador y el
     dolly zoom de la cámara (la ligera inclinación se ignora: ±3° no cambian qué se toca) */
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    let x = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    let y = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    const zv = this.zoomView;
    if (zv && zv.z > 1.001) {
      x = x / zv.z + zv.x;
      y = y / zv.z + zv.y;
    }
    const cz = this.cameraZoom || 1;
    return {
      x: (x - CANVAS_WIDTH / 2) / cz + CANVAS_WIDTH / 2 + this.cameraX,
      y: (y - CANVAS_HEIGHT / 2) / cz + CANVAS_HEIGHT / 2 + this.cameraY
    };
  },

  /* Sacudida direccional: (dx, dy) indica hacia dónde empuja el impacto */
  shakeImpulse(dx, dy, strength) {
    const len = Math.hypot(dx || 0, dy || 0);
    if (len > 0.001) this.shakeDir = { x: dx / len, y: dy / len };
    this.screenShake = Math.max(this.screenShake, strength);
    this.shakeTime = 0;
  },

  /* Cámara cinematográfica:
     · look-ahead en X (velocidad + orientación) y en Y (caídas), con lerp 0.08 por fotograma
     · inclinación sutil: clamp(vx · 0.0025, ±0.05 rad)
     · dolly zoom: S = 1 − min(0.12, |v| / 3500) (se aleja al correr) */
  updateCamera(dt) {
    const fx = CAMERA_FX;
    if (this.mode && this.mode.updateCamera(dt)) {
      this.cameraTilt += (0 - this.cameraTilt) * Math.min(1, dt * 8);
      return;
    }
    const p = this.player;
    const k = 1 - Math.pow(1 - fx.lookAheadLerp, dt * 60);
    const desiredLookX = (p.facing || 1) * 70 + clamp(p.vx * fx.lookAheadX, -170, 170);
    const desiredLookY = p.grounded ? 0 : clamp(p.vy * fx.lookAheadY, -80, 130);
    this.cameraLookAhead += (desiredLookX - this.cameraLookAhead) * k;
    this.cameraLookY += (desiredLookY - this.cameraLookY) * k;

    // Dolly zoom e intro
    const speed = Math.hypot(p.vx, p.vy);
    let targetZoom = 1 - Math.min(fx.dollyMax, speed / fx.dollyDivisor);
    if (this.state === "level_intro") {
      const ip = clamp(this.introTimer / this.introDuration, 0, 1);
      targetZoom = 1.0 + ip * 0.06;
    }
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, dt * 2.5);

    // Al alejarse, la cámara se mantiene dentro del mundo para no enseñar sus bordes
    const cz = this.cameraZoom;
    const marginX = cz < 1 ? (CANVAS_WIDTH / cz - CANVAS_WIDTH) / 2 : 0;
    const marginY = cz < 1 ? (CANVAS_HEIGHT / cz - CANVAS_HEIGHT) / 2 : 0;
    const worldH = this.level.worldHeight || CANVAS_HEIGHT;
    const minCamX = Math.min(marginX, Math.max(0, (this.level.worldWidth - CANVAS_WIDTH) / 2));
    const maxCamX = Math.max(minCamX, this.level.worldWidth - CANVAS_WIDTH - marginX);
    const minCamY = this.level.worldHeight ? Math.min(marginY, Math.max(0, (worldH - CANVAS_HEIGHT) / 2)) : 0;
    const maxCamY = Math.max(minCamY, worldH - CANVAS_HEIGHT - (this.level.worldHeight ? marginY : 0));

    const targetCamX = clamp(p.x + p.w * 0.5 + this.cameraLookAhead - CANVAS_WIDTH * 0.5, minCamX, maxCamX);
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 8);
    const targetCamY = clamp(p.y - CANVAS_HEIGHT * 0.54 + this.cameraLookY, minCamY, maxCamY);
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 8);

    // Inclinación según la velocidad horizontal
    const tiltTarget = this.state === "playing" && Renderer25D.enabled ? clamp(p.vx * fx.tiltPerSpeed, -fx.tiltMax, fx.tiltMax) : 0;
    this.cameraTilt += (tiltTarget - this.cameraTilt) * Math.min(1, dt * 3);
  },

  /* ---------- Zoom del jugador ---------- */
  setUserZoom(value, persist = true) {
    const z = clamp(Math.round(value * 20) / 20, USER_ZOOM.min, USER_ZOOM.max);
    this.userZoom = z;
    this.saveData.cameraZoom = z;
    if (persist) SaveManager.save(this.saveData);
    if (this.onZoomChanged) this.onZoomChanged(z);
  },

  // Calcula qué parte de la pantalla se amplía: un rectángulo centrado en CosmoBot
  // (con algo de margen hacia donde mira) y siempre dentro de la vista normal.
  updateUserZoom(dt) {
    this.zoomCurrent += (this.userZoom - this.zoomCurrent) * Math.min(1, dt * 10);
    if (Math.abs(this.userZoom - this.zoomCurrent) < 0.002) this.zoomCurrent = this.userZoom;
    const z = this.zoomCurrent;
    if (z <= 1.001) {
      this.zoomView = { x: 0, y: 0, z: 1 };
      this.zoomFocus = null;
      return;
    }
    const p = this.player;
    const cz = this.cameraZoom;
    // Posición de CosmoBot en pantalla (incluido el zoom dinámico centrado de la cámara)
    const px = (p.x + p.w / 2 - this.cameraX - CANVAS_WIDTH / 2) * cz + CANVAS_WIDTH / 2;
    const py = (p.y + p.h / 2 - this.cameraY - CANVAS_HEIGHT / 2) * cz + CANVAS_HEIGHT / 2;
    const viewW = CANVAS_WIDTH / z;
    const viewH = CANVAS_HEIGHT / z;
    const target = {
      x: px + (p.facing || 1) * viewW * 0.12,
      y: py - viewH * 0.06 // un poco más de cielo: el HUD ocupa la franja superior
    };
    const far = this.zoomFocus && Math.hypot(target.x - this.zoomFocus.x, target.y - this.zoomFocus.y) > CANVAS_WIDTH * 0.4;
    if (!this.zoomFocus || far) {
      this.zoomFocus = target;
    } else {
      const k = Math.min(1, dt * 6);
      this.zoomFocus.x += (target.x - this.zoomFocus.x) * k;
      this.zoomFocus.y += (target.y - this.zoomFocus.y) * k;
    }
    this.zoomView = {
      x: clamp(this.zoomFocus.x - viewW / 2, 0, CANVAS_WIDTH - viewW),
      y: clamp(this.zoomFocus.y - viewH / 2, 0, CANVAS_HEIGHT - viewH),
      z
    };
  }
});

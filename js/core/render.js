"use strict";
/* Renderizado de escenarios, peligros, portal, HUD y menús */

/* =======================================================================
   9. RENDERIZADO DE ESCENARIOS, HAZARDS, PORTAL Y HUD
   ======================================================================= */
function drawBackground(ctx, level, cameraX, time, cameraY = 0) {
  const t = level.theme;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  skyGrad.addColorStop(0, t.skyTop);
  skyGrad.addColorStop(1, t.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (t.style === "tower") {
    // NIVEL 5: Torre de Comunicaciones (Estrellas nocturnas, vigas verticales y ondas de radio)
    ctx.save();

    // Estrellas con parallax vertical y horizontal
    for (let s = 0; s < 36; s++) {
      const sx = ((s * 173 - cameraX * 0.08) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
      const sy = ((s * 97 - cameraY * 0.12) % CANVAS_HEIGHT + CANVAS_HEIGHT) % CANVAS_HEIGHT;
      const twinkle = 0.25 + 0.45 * Math.abs(Math.sin(time * 2 + s));
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (s % 3 === 0) ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Estructura vertical del fuste de comunicaciones (Parallax 1)
    const colOff = (cameraX * 0.14) % 240;
    const rowOff = (cameraY * 0.22) % 180;
    ctx.fillStyle = t.orbitalStructure;
    for (let x = -colOff; x < CANVAS_WIDTH + 240; x += 240) {
      ctx.fillRect(x + 65, 0, 32, CANVAS_HEIGHT);
      ctx.fillStyle = "rgba(0, 240, 255, 0.14)";
      ctx.fillRect(x + 79, 0, 4, CANVAS_HEIGHT);
      ctx.fillStyle = t.orbitalStructure;
    }
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 2;
    for (let y = -rowOff; y < CANVAS_HEIGHT + 180; y += 180) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Emisores y ondas de radio concéntricas pulsantes (Parallax 2)
    const dishYBase = (cameraY * 0.3) % 420;
    for (let i = -1; i < 3; i++) {
      const dy = i * 420 - dishYBase + 220;
      const leftSide = i % 2 === 0;
      const dx = leftSide ? 110 - cameraX * 0.18 : CANVAS_WIDTH - 110 - cameraX * 0.18;

      for (let r = 0; r < 3; r++) {
        const phase = ((time * 0.9 + r * 0.33) % 1);
        const rad = 24 + phase * 115;
        ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - phase) * 0.22})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (leftSide) {
          ctx.arc(dx, dy, rad, -0.55, 0.55);
        } else {
          ctx.arc(dx, dy, rad, Math.PI - 0.55, Math.PI + 0.55);
        }
        ctx.stroke();
      }
    }

    // Pulsos de datos subiendo verticalmente por la torre
    ctx.fillStyle = "rgba(0, 240, 255, 0.45)";
    for (let d = 0; d < 14; d++) {
      const px = 80 + ((d * 83) % (CANVAS_WIDTH - 160));
      const py = CANVAS_HEIGHT - ((time * (140 + (d % 4) * 35) + d * 110) % (CANVAS_HEIGHT + 40));
      ctx.fillRect(px, py, 2, 16);
    }
    ctx.restore();

  } else if (t.style === "foundry") {
    // NIVEL 4: Fundición de Microchips (industrial naranja/gris oscuro + plasma fundido)
    ctx.save();

    // Rejilla de microchips / obleas de silicio en el fondo
    const gridOff = (cameraX * 0.2) % 90;
    ctx.strokeStyle = "rgba(255, 107, 0, 0.1)";
    ctx.lineWidth = 1;
    for (let x = -gridOff; x < CANVAS_WIDTH + 90; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 75; y < CANVAS_HEIGHT; y += 70) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Engranajes industriales gigantes giratorios (Parallax 1)
    const gOff = (cameraX * 0.15) % 360;
    for (let i = -1; i < 5; i++) {
      const gx = i * 360 - gOff + 140;
      const gy = 230 + (i % 2) * 95;
      const rad = 74;
      const rot = time * (i % 2 === 0 ? 0.35 : -0.35);

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      ctx.strokeStyle = "rgba(255, 107, 0, 0.16)";
      ctx.fillStyle = "rgba(24, 24, 27, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rad - 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = "rgba(255, 107, 0, 0.16)";
        ctx.fillRect(-7, -rad - 2, 14, 14);
        ctx.restore();
      }
      ctx.restore();
    }

    // Columnas industriales y tuberías con flujo de energía naranja (Parallax 2)
    const p2 = (cameraX * 0.28) % 320;
    for (let i = -1; i < 6; i++) {
      const bx = i * 320 - p2;
      ctx.fillStyle = t.orbitalStructure;
      ctx.fillRect(bx + 30, 60, 44, CANVAS_HEIGHT - 60);
      ctx.fillStyle = t.orbitalAccent;
      ctx.fillRect(bx + 49, 60, 5, CANVAS_HEIGHT - 60);
    }

    // Pavesas ascendentes del horno
    ctx.fillStyle = "#FDBA74";
    for (let e = 0; e < 18; e++) {
      const ex = ((e * 137 - cameraX * 0.35) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
      const ey = CANVAS_HEIGHT - ((time * (45 + (e % 4) * 18) + e * 65) % 240);
      ctx.globalAlpha = clamp((ey - (CANVAS_HEIGHT - 240)) / 240, 0.1, 0.7);
      ctx.beginPath();
      ctx.arc(ex, ey, 1.8 + (e % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

  } else if (t.style === "synthetic-gardens") {
    // NIVEL 3: Cúpula espacial, vegetación geométrica verde neón y cascadas digitales
    ctx.save();

    // Arcos geodésicos de la cúpula espacial
    const domeOffset = (cameraX * 0.1) % 380;
    ctx.strokeStyle = "rgba(110, 231, 183, 0.16)";
    ctx.lineWidth = 2;
    for (let i = -1; i < 5; i++) {
      const dx = i * 380 - domeOffset;
      ctx.beginPath();
      ctx.arc(dx + 190, CANVAS_HEIGHT, 360, Math.PI, 0);
      ctx.stroke();
    }

    // Cascadas digitales animadas en el fondo (Parallax 1)
    const p1 = (cameraX * 0.18) % 320;
    for (let i = -1; i < 5; i++) {
      const wx = i * 320 - p1 + 80;
      const wfGrad = ctx.createLinearGradient(wx, 75, wx, CANVAS_HEIGHT);
      wfGrad.addColorStop(0, "rgba(0, 240, 255, 0.05)");
      wfGrad.addColorStop(0.5, "rgba(16, 185, 129, 0.22)");
      wfGrad.addColorStop(1, "rgba(0, 240, 255, 0.04)");
      ctx.fillStyle = wfGrad;
      ctx.fillRect(wx, 75, 44, CANVAS_HEIGHT - 75);

      // Líneas digitales descendentes dentro de la cascada
      ctx.fillStyle = "rgba(110, 231, 183, 0.45)";
      for (let s = 0; s < 5; s++) {
        const dropY = 85 + ((time * (110 + s * 25) + s * 95 + i * 40) % (CANVAS_HEIGHT - 95));
        ctx.fillRect(wx + 6 + s * 8, dropY, 2.5, 22);
      }
    }

    // Vegetación geométrica verde neón (árboles poligonales / helechos de cristal)
    const p2 = (cameraX * 0.3) % 290;
    for (let i = -1; i < 6; i++) {
      const tx = i * 290 - p2 + 150;
      const treeH = 120 + ((i + 5) % 3) * 34;
      const baseY = CANVAS_HEIGHT - 30;

      // Tallo oscuro
      ctx.fillStyle = "#064E3B";
      ctx.fillRect(tx - 4, baseY - treeH * 0.45, 8, treeH * 0.45 + 30);

      // Copa geométrica triangular neón
      ctx.fillStyle = t.orbitalStructure;
      ctx.strokeStyle = t.orbitalAccent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(tx, baseY - treeH);
      ctx.lineTo(tx - 38, baseY - treeH * 0.38);
      ctx.lineTo(tx + 38, baseY - treeH * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Segunda capa poligonal luminosa
      ctx.beginPath();
      ctx.moveTo(tx, baseY - treeH * 0.72);
      ctx.lineTo(tx - 48, baseY - treeH * 0.2);
      ctx.lineTo(tx + 48, baseY - treeH * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

  } else if (t.style === "data-highway") {
    // NIVEL 2: Autopista de información
    ctx.save();
    const gridOffset = (cameraX * 0.25) % 80;
    ctx.strokeStyle = "rgba(0, 240, 255, 0.12)";
    ctx.lineWidth = 1;
    for (let x = -gridOffset; x < CANVAS_WIDTH + 80; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 70; y < CANVAS_HEIGHT; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    const p1 = (cameraX * 0.18) % 300;
    for (let i = -1; i < 6; i++) {
      const bx = i * 300 - p1;
      const bh = 180 + ((i + 4) % 3) * 50;
      // Cara lateral 2.5D sombreada de la torre
      ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
      ctx.beginPath();
      ctx.moveTo(bx + 123, CANVAS_HEIGHT - bh + 4);
      ctx.lineTo(bx + 141, CANVAS_HEIGHT - bh - 10);
      ctx.lineTo(bx + 141, CANVAS_HEIGHT);
      ctx.lineTo(bx + 123, CANVAS_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = t.orbitalStructure;
      drawRoundedRect(ctx, bx + 20, CANVAS_HEIGHT - bh, 105, bh, 6);
      ctx.fill();

      ctx.fillStyle = t.orbitalAccent;
      for (let ly = CANVAS_HEIGHT - bh + 22; ly < CANVAS_HEIGHT - 20; ly += 22) {
        ctx.fillRect(bx + 36, ly, 72, 3);
      }
    }

    const p2 = (cameraX * 0.36) % 340;
    for (let i = -1; i < 5; i++) {
      const cx = i * 340 - p2;
      const cy = 125 + (i % 3) * 54;
      ctx.strokeStyle = t.circuitLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 95, cy);
      ctx.lineTo(cx + 125, cy - 26);
      ctx.lineTo(cx + 240, cy - 26);
      ctx.stroke();

      const pulseX = cx + ((time * 90 + i * 70) % 240);
      const pulseY = pulseX < cx + 95 ? cy : pulseX < cx + 125 ? cy - ((pulseX - (cx + 95)) / 30) * 26 : cy - 26;
      ctx.fillStyle = PALETTE.neonBlue;
      ctx.shadowColor = PALETTE.neonBlue;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(pulseX, pulseY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();

  } else {
    // NIVEL 1: Estética orbital luminosa
    const sunX = 880 - cameraX * 0.05;
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(sunX, 112, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 240, 255, 0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, 112, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const p1 = (cameraX * 0.16) % 280;
    for (let i = -1; i < 6; i++) {
      const bx = i * 280 - p1;
      const bh = 160 + ((i + 3) % 3) * 45;
      // Caras laterales 2.5D de las estructuras orbitales
      ctx.fillStyle = "rgba(100, 116, 139, 0.25)";
      ctx.beginPath();
      ctx.moveTo(bx + 113, CANVAS_HEIGHT - bh - 53);
      ctx.lineTo(bx + 129, CANVAS_HEIGHT - bh - 65);
      ctx.lineTo(bx + 129, CANVAS_HEIGHT);
      ctx.lineTo(bx + 113, CANVAS_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = t.orbitalStructure;
      drawRoundedRect(ctx, bx + 20, CANVAS_HEIGHT - bh - 55, 95, bh + 55, 8);
      ctx.fill();
      drawRoundedRect(ctx, bx + 135, CANVAS_HEIGHT - bh * 0.7 - 55, 62, bh * 0.7 + 55, 6);
      ctx.fill();

      ctx.fillStyle = t.orbitalAccent;
      ctx.fillRect(bx + 36, CANVAS_HEIGHT - bh - 34, 63, 4);
      ctx.fillRect(bx + 36, CANVAS_HEIGHT - bh - 20, 40, 3);
      ctx.fillStyle = t.orbitalStructure;
    }
    ctx.restore();

    ctx.save();
    const p2 = (cameraX * 0.32) % 360;
    ctx.strokeStyle = t.circuitLine;
    ctx.lineWidth = 1.5;
    for (let i = -1; i < 5; i++) {
      const cx = i * 360 - p2;
      const cy = 145 + (i % 2) * 56;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 80, cy);
      ctx.lineTo(cx + 105, cy - 22);
      ctx.lineTo(cx + 190, cy - 22);
      ctx.stroke();

      ctx.fillStyle = PALETTE.white;
      ctx.beginPath();
      ctx.arc(cx + 190, cy - 22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (t.moltenPlasma) {
    // Resplandor de plasma fundido en los fosos del Nivel 4
    const lavaGrad = ctx.createLinearGradient(0, CANVAS_HEIGHT - 70, 0, CANVAS_HEIGHT);
    lavaGrad.addColorStop(0, "rgba(255, 107, 0, 0)");
    lavaGrad.addColorStop(0.65, "rgba(255, 107, 0, 0.35)");
    lavaGrad.addColorStop(1, "rgba(251, 146, 60, 0.85)");
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, CANVAS_HEIGHT - 70, CANVAS_WIDTH, 70);

    ctx.save();
    ctx.fillStyle = "#FEF08A";
    ctx.shadowColor = PALETTE.energyOrange;
    ctx.shadowBlur = 14;
    for (let x = -((cameraX * 0.6) % 60); x < CANVAS_WIDTH + 60; x += 60) {
      const waveY = CANVAS_HEIGHT - 6 + Math.sin(time * 4 + x * 0.04) * 3;
      ctx.beginPath();
      ctx.ellipse(x, waveY, 26, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    const abyssGrad = ctx.createLinearGradient(0, CANVAS_HEIGHT - 55, 0, CANVAS_HEIGHT);
    abyssGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
    abyssGrad.addColorStop(1, "rgba(15, 23, 42, 0.36)");
    ctx.fillStyle = abyssGrad;
    ctx.fillRect(0, CANVAS_HEIGHT - 55, CANVAS_WIDTH, 55);
  }
}

function drawPlatforms(ctx, level, platforms, cameraX, time = 0, cameraY = null) {
  const t = level.theme;
  for (const plat of platforms) {
    if (plat.customDraw) continue; // Los modos de la expansión dibujan sus propias plataformas
    const sx = plat.x - cameraX;
    if (sx + plat.w < -40 || sx > CANVAS_WIDTH + 40) continue;
    // Frustum culling vertical (niveles altos)
    if (cameraY != null && (plat.y + plat.h < cameraY - 60 || plat.y > cameraY + CANVAS_HEIGHT + 60)) continue;

    ctx.save();

    // Plataforma frágil rota: silueta punteada mientras espera reaparecer (3s)
    if (plat.kind === "fragile" && !plat.active) {
      ctx.strokeStyle = "rgba(255, 107, 0, 0.4)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, sx, plat.y, plat.w, plat.h, 6);
      ctx.stroke();

      // Barra pequeña de progreso de reaparición
      const pct = clamp(1 - plat.fragileTimer / 3.0, 0, 1);
      ctx.fillStyle = "rgba(255, 107, 0, 0.45)";
      ctx.fillRect(sx + 8, plat.y + plat.h / 2 - 2, (plat.w - 16) * pct, 4);
      ctx.restore();
      continue;
    }

    if (plat.kind === "moving") {
      ctx.strokeStyle = t.style === "synthetic-gardens"
        ? "rgba(52, 211, 153, 0.3)"
        : t.style === "foundry"
          ? "rgba(255, 107, 0, 0.28)"
          : "rgba(0, 240, 255, 0.25)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      const railStartX = plat.baseX - cameraX + plat.w / 2;
      const railEndX = plat.baseX + (plat.moveAxis === "x" ? plat.range : 0) - cameraX + plat.w / 2;
      const railStartY = plat.baseY + plat.h / 2;
      const railEndY = plat.baseY + (plat.moveAxis === "y" ? plat.range : 0) + plat.h / 2;
      ctx.beginPath();
      ctx.moveTo(railStartX, railStartY);
      ctx.lineTo(railEndX, railEndY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Temblor visual en plataformas frágiles antes de caer
    let drawX = sx;
    let drawY = plat.y;
    if (plat.kind === "fragile" && plat.fragileState === "shaking") {
      drawX += Math.sin(time * 55) * 3;
      drawY += Math.cos(time * 48) * 1.5;
    }

    // Extrusión 2.5D ("3D falso") con perspectiva dinámica hacia el centro
    const perspX = clamp((CANVAS_WIDTH * 0.5 - (drawX + plat.w * 0.5)) * 0.022, -14, 14);
    const depthY = -8;
    const isShakingFragile = plat.kind === "fragile" && plat.fragileState === "shaking";

    // Sombra flotante debajo de plataformas elevadas/móviles/frágiles
    if (plat.h <= 40) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.28)";
      drawRoundedRect(ctx, drawX + 5, drawY + plat.h + 2, plat.w - 4, 7, 3);
      ctx.fill();
    }

    // Cara lateral visible en 3D (derecha si está a la izquierda, izquierda si está a la derecha)
    ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
    if (perspX > 0.6) {
      ctx.beginPath();
      ctx.moveTo(drawX + plat.w - 1, drawY + 2);
      ctx.lineTo(drawX + plat.w + perspX, drawY + depthY + 2);
      ctx.lineTo(drawX + plat.w + perspX, drawY + plat.h + depthY - 2);
      ctx.lineTo(drawX + plat.w - 1, drawY + plat.h - 2);
      ctx.closePath();
      ctx.fill();
    } else if (perspX < -0.6) {
      ctx.beginPath();
      ctx.moveTo(drawX + 1, drawY + 2);
      ctx.lineTo(drawX + perspX, drawY + depthY + 2);
      ctx.lineTo(drawX + perspX, drawY + plat.h + depthY - 2);
      ctx.lineTo(drawX + 1, drawY + plat.h - 2);
      ctx.closePath();
      ctx.fill();
    }

    // Superficie superior extruida 2.5D (donde camina CosmoBot)
    const topDeckGrad = ctx.createLinearGradient(0, drawY + depthY, 0, drawY);
    if (isShakingFragile) {
      topDeckGrad.addColorStop(0, "#EA580C");
      topDeckGrad.addColorStop(1, "#FDBA74");
    } else if (plat.kind === "moving") {
      topDeckGrad.addColorStop(0, t.platformTrim);
      topDeckGrad.addColorStop(1, PALETTE.white);
    } else {
      topDeckGrad.addColorStop(0, PALETTE.metalMid);
      topDeckGrad.addColorStop(1, t.platformTop);
    }
    ctx.beginPath();
    ctx.moveTo(drawX + 3, drawY + 2);
    ctx.lineTo(drawX + perspX + 3, drawY + depthY);
    ctx.lineTo(drawX + plat.w + perspX - 3, drawY + depthY);
    ctx.lineTo(drawX + plat.w - 3, drawY + 2);
    ctx.closePath();
    ctx.fillStyle = topDeckGrad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = plat.kind === "fragile"
      ? PALETTE.energyOrange
      : plat.kind === "moving"
        ? t.platformTrim
        : t.platformBorder;
    ctx.stroke();

    // Cara frontal de la plataforma con degradado de volumen
    drawRoundedRect(ctx, drawX, drawY, plat.w, plat.h, plat.kind === "solid" ? 6 : 8);
    if (plat.kind === "fragile") {
      ctx.fillStyle = isShakingFragile ? "#7C2D12" : "#3F3F46";
    } else {
      const frontGrad = ctx.createLinearGradient(0, drawY, 0, drawY + Math.min(plat.h, 140));
      frontGrad.addColorStop(0, plat.kind === "moving" ? "#334155" : t.platformBody);
      frontGrad.addColorStop(1, "#090D1F");
      ctx.fillStyle = frontGrad;
    }
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = plat.kind === "fragile"
      ? (isShakingFragile ? "#EF4444" : PALETTE.energyOrange)
      : plat.kind === "moving"
        ? t.platformTrim
        : t.platformBorder;
    ctx.stroke();

    drawRoundedRect(ctx, drawX + 1, drawY + 1, plat.w - 2, Math.min(11, plat.h - 2), 5);
    ctx.fillStyle = isShakingFragile
      ? "#FDBA74"
      : plat.kind === "moving"
        ? PALETTE.white
        : t.platformTop;
    ctx.fill();

    ctx.fillStyle = plat.kind === "fragile" ? PALETTE.energyOrange : t.platformTrim;
    ctx.fillRect(drawX + 6, drawY + 10, Math.max(0, plat.w - 12), 2.5);

    if (plat.kind === "fragile") {
      // Grietas visibles indicando fragilidad
      ctx.strokeStyle = isShakingFragile ? "#FEF08A" : "rgba(255, 107, 0, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(drawX + plat.w * 0.25, drawY + 3);
      ctx.lineTo(drawX + plat.w * 0.3, drawY + 12);
      ctx.lineTo(drawX + plat.w * 0.26, drawY + plat.h - 2);
      ctx.moveTo(drawX + plat.w * 0.68, drawY + 3);
      ctx.lineTo(drawX + plat.w * 0.63, drawY + 14);
      ctx.lineTo(drawX + plat.w * 0.71, drawY + plat.h - 2);
      ctx.stroke();
    } else if (plat.kind === "moving") {
      const pulseGlow = 0.55 + Math.sin(time * 7 + plat.x * 0.02) * 0.45;
      ctx.fillStyle = t.platformTrim;
      ctx.globalAlpha = pulseGlow;
      ctx.beginPath();
      ctx.arc(drawX + 14, drawY + plat.h / 2 + 4, 2.8, 0, Math.PI * 2);
      ctx.arc(drawX + plat.w - 14, drawY + plat.h / 2 + 4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (plat.h > 40 && plat.w > 70) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
      for (let dx = 24; dx < plat.w - 24; dx += 64) {
        ctx.fillRect(drawX + dx, drawY + 24, 24, 5);
        const ledOn = Math.sin(time * 3 + dx * 0.1 + plat.x * 0.01) > 0.2;
        ctx.fillStyle = ledOn ? t.platformTrim : "rgba(148, 163, 184, 0.25)";
        ctx.fillRect(drawX + dx + 9, drawY + 33, 6, 2.5);
        ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
      }
    }
    // Trampolín de plasma (plataforma con `bounce` en los niveles clásicos): muelles y chevrones
    if (plat.spring) drawSpringPad(ctx, drawX, drawY, plat.w, plat.h, time + plat.x * 0.01);
    ctx.restore();
  }
}

/* Trampolín de plasma (sectores 31-50): rebota a CosmoBot al aterrizar (la física es la de `bounce`) */
function drawSpringPad(ctx, x, y, w, h, time) {
  const pulse = 0.55 + Math.sin(time * 6) * 0.45;
  ctx.save();
  ctx.fillStyle = "#701A75";
  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = "#F0ABFC";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Muelles en zigzag
  ctx.strokeStyle = "rgba(244, 171, 252, 0.8)";
  ctx.lineWidth = 2;
  for (let sx = x + 18; sx < x + w - 10; sx += 34) {
    ctx.beginPath();
    ctx.moveTo(sx - 6, y + h - 3);
    for (let k = 1; k <= 4; k++) ctx.lineTo(sx + (k % 2 ? 6 : -6), y + h - 3 - k * ((h - 8) / 4));
    ctx.stroke();
  }
  // Superficie luminosa y chevrones hacia arriba
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = `rgba(232, 121, 249, ${0.45 + pulse * 0.45})`;
  ctx.fillRect(x + 4, y + 1, w - 8, 4);
  ctx.strokeStyle = `rgba(253, 224, 71, ${0.35 + pulse * 0.55})`;
  ctx.lineWidth = 2.5;
  const cx = x + w / 2;
  for (let i = 0; i < 2; i++) {
    const cy = y - 12 - i * 10 - pulse * 4;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 6);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 10, cy + 6);
    ctx.stroke();
  }
  ctx.restore();
}

/* Corrientes de aire ascendentes (Nivel 5: Torre de Comunicaciones) */
function drawAirStreams(ctx, airStreams, cameraX, time) {
  if (!airStreams || airStreams.length === 0) return;
  for (const s of airStreams) {
    const sx = s.x - cameraX;
    if (sx + s.w < -40 || sx > CANVAS_WIDTH + 40) continue;

    ctx.save();

    // Columna translúcida ascendente
    const colGrad = ctx.createLinearGradient(sx, s.y + s.h, sx, s.y);
    colGrad.addColorStop(0, "rgba(0, 240, 255, 0.24)");
    colGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.14)");
    colGrad.addColorStop(1, "rgba(0, 240, 255, 0.02)");
    ctx.fillStyle = colGrad;
    ctx.fillRect(sx, s.y, s.w, s.h);

    // Bordes laterales suaves
    ctx.strokeStyle = "rgba(0, 240, 255, 0.28)";
    ctx.setLineDash([8, 10]);
    ctx.lineDashOffset = time * 140;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + 2, s.y);
    ctx.lineTo(sx + 2, s.y + s.h);
    ctx.moveTo(sx + s.w - 2, s.y);
    ctx.lineTo(sx + s.w - 2, s.y + s.h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Galones (chevrons) animados subiendo por la corriente
    const spacing = 46;
    const speed = 150;
    const offset = (time * speed) % spacing;
    const cx = sx + s.w / 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let y = s.y + s.h - 14 - offset; y > s.y + 8; y -= spacing) {
      const fadeTop = clamp((y - s.y) / 60, 0.1, 1);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.65 * fadeTop})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 18, y + 8);
      ctx.lineTo(cx, y - 4);
      ctx.lineTo(cx + 18, y + 8);
      ctx.stroke();
    }

    // Rejilla emisora de turbina en la base de la corriente
    drawRoundedRect(ctx, sx + 4, s.y + s.h - 7, s.w - 8, 7, 3);
    ctx.fillStyle = PALETTE.slateBlue;
    ctx.fill();
    ctx.strokeStyle = PALETTE.neonBlue;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }
}

/* Barreras Láser Intermitentes: ciclos de 2 segundos ON / 2 segundos OFF */
function getLaserBarrierState(barrier, elapsedTime) {
  const cycle = barrier.cycle || 2.0;
  const period = cycle * 2;
  const t = (elapsedTime + (barrier.offset || 0)) % period;
  return {
    active: t < cycle,
    warning: t >= period - 0.45 // Aviso visual 0.45s antes de encenderse
  };
}

function drawLaserBarriers(ctx, barriers, cameraX, elapsedTime) {
  if (!barriers || barriers.length === 0) return;
  for (const b of barriers) {
    const sx = b.x - cameraX;
    if (sx + b.w < -40 || sx > CANVAS_WIDTH + 40) continue;

    const state = getLaserBarrierState(b, elapsedTime);
    ctx.save();

    // Emisores superior e inferior
    const cx = sx + b.w / 2;
    ctx.fillStyle = PALETTE.slateBlue;
    ctx.strokeStyle = PALETTE.metalMid;
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, cx - 10, b.y - 6, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, cx - 10, b.y + b.h - 2, 20, 8, 3);
    ctx.fill();
    ctx.stroke();

    // LED indicador de estado
    ctx.fillStyle = state.active ? "#FF3B30" : state.warning ? PALETTE.superGold : "#10B981";
    ctx.beginPath();
    ctx.arc(cx, b.y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(cx, b.y + b.h + 2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (state.active) {
      ctx.shadowColor = "#FF3B30";
      ctx.shadowBlur = 16;
      const pulse = 0.75 + Math.sin(elapsedTime * 30) * 0.25;
      ctx.fillStyle = `rgba(255, 59, 48, ${pulse * 0.85})`;
      ctx.fillRect(sx + 2, b.y, b.w - 4, b.h);

      ctx.fillStyle = "#FEF08A";
      ctx.fillRect(cx - 1.8, b.y, 3.6, b.h);
    } else if (state.warning) {
      // Línea guía parpadeante antes de activarse
      ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, b.y);
      ctx.lineTo(cx, b.y + b.h);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/* Pinchos de plasma en zonas bajas (Nivel 3) */
function drawHazards(ctx, hazards, cameraX, time) {
  if (!hazards || hazards.length === 0) return;
  for (const hz of hazards) {
    const sx = hz.x - cameraX;
    if (sx + hz.w < -40 || sx > CANVAS_WIDTH + 40) continue;

    ctx.save();
    const spikeW = 14;
    const count = Math.max(1, Math.floor(hz.w / spikeW));
    const stepW = hz.w / count;
    const pulse = 8 + Math.sin(time * 8) * 4;

    ctx.shadowColor = PALETTE.energyOrange;
    ctx.shadowBlur = pulse;

    for (let i = 0; i < count; i++) {
      const bx = sx + i * stepW;
      const tipX = bx + stepW / 2;
      const baseY = hz.y + hz.h;

      // Cara izquierda iluminada (pirámide 3D)
      ctx.fillStyle = PALETTE.energyOrange;
      ctx.beginPath();
      ctx.moveTo(bx + 1, baseY);
      ctx.lineTo(tipX, hz.y);
      ctx.lineTo(tipX, baseY);
      ctx.closePath();
      ctx.fill();

      // Cara derecha sombreada
      ctx.fillStyle = "#C2410C";
      ctx.beginPath();
      ctx.moveTo(tipX, hz.y);
      ctx.lineTo(bx + stepW - 1, baseY);
      ctx.lineTo(tipX, baseY);
      ctx.closePath();
      ctx.fill();

      // Arista central brillante
      ctx.fillStyle = "#FEF08A";
      ctx.beginPath();
      ctx.moveTo(bx + stepW * 0.36, baseY);
      ctx.lineTo(tipX, hz.y + 3);
      ctx.lineTo(bx + stepW * 0.64, baseY);
      ctx.closePath();
      ctx.fill();
    }

    // Base emisora metálica
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(sx, hz.y + hz.h - 4, hz.w, 4);
    ctx.restore();
  }
}

function drawWorldHints(ctx, hints, cameraX) {
  if (!hints) return;
  for (const hint of hints) {
    const sx = hint.x - cameraX;
    if (sx < -260 || sx > CANVAS_WIDTH + 260) continue;

    ctx.save();
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    const titleW = ctx.measureText(hint.title).width;
    ctx.font = "600 12px 'Segoe UI', sans-serif";
    const textW = ctx.measureText(hint.text).width;
    const boxW = Math.max(titleW, textW) + 28;
    const boxH = 44;
    const bx = sx - boxW / 2;
    const by = hint.y;

    drawRoundedRect(ctx, bx, by, boxW, boxH, 8);
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(0, 240, 255, 0.55)";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.neonBlue;
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.fillText(hint.title, sx, by + 16);

    ctx.fillStyle = PALETTE.white;
    ctx.font = "600 12px 'Segoe UI', sans-serif";
    ctx.fillText(hint.text, sx, by + 33);
    ctx.restore();
  }
}

function drawGoalPortal(ctx, goal, cameraX, time, isDarkTheme) {
  const sx = goal.x - cameraX;
  const sy = goal.y - goal.h;
  if (sx + goal.w < -60 || sx > CANVAS_WIDTH + 60) return;

  const cx = sx + goal.w / 2;
  const cy = sy + goal.h / 2;

  ctx.save();

  // Pedestal 3D extruido
  ctx.fillStyle = "#CBD5E1";
  ctx.beginPath();
  ctx.moveTo(sx - 6, goal.y - 8);
  ctx.lineTo(sx - 2, goal.y - 14);
  ctx.lineTo(sx + goal.w + 2, goal.y - 14);
  ctx.lineTo(sx + goal.w + 6, goal.y - 8);
  ctx.closePath();
  ctx.fill();

  drawRoundedRect(ctx, sx - 6, goal.y - 10, goal.w + 12, 10, 4);
  ctx.fillStyle = PALETTE.white;
  ctx.fill();
  ctx.strokeStyle = PALETTE.deepBlue;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Haz vertical holográfico 3D desde el pedestal
  const beamGrad = ctx.createLinearGradient(cx, goal.y - 10, cx, sy - 20);
  beamGrad.addColorStop(0, "rgba(0, 240, 255, 0.22)");
  beamGrad.addColorStop(1, "rgba(0, 240, 255, 0)");
  ctx.fillStyle = beamGrad;
  ctx.fillRect(sx + 6, sy - 16, goal.w - 12, goal.h + 6);

  ctx.shadowColor = PALETTE.neonBlue;
  ctx.shadowBlur = 18;

  // Dos anillos giroscópicos 3D rotando en planos inclinados
  ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, goal.w * 0.52, goal.h * 0.22, time * 1.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, goal.w * 0.48, goal.h * 0.2, -time * 1.7 + 1.1, 0, Math.PI * 2);
  ctx.stroke();

  // Aro principal del portal
  ctx.strokeStyle = PALETTE.neonBlue;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, goal.w * 0.44, goal.h * 0.44, 0, 0, Math.PI * 2);
  ctx.stroke();

  const innerPulse = 0.88 + Math.sin(time * 5) * 0.08;
  const vortexGrad = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy - 4, goal.w * 0.42);
  vortexGrad.addColorStop(0, PALETTE.white);
  vortexGrad.addColorStop(0.5, PALETTE.neonBlue);
  vortexGrad.addColorStop(1, "rgba(0, 240, 255, 0.08)");
  ctx.fillStyle = vortexGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, goal.w * 0.36 * innerPulse, goal.h * 0.36 * innerPulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nodos orbitales 3D girando alrededor del vórtice
  for (let k = 0; k < 4; k++) {
    const ang = time * 2.5 + k * (Math.PI / 2);
    const ox = cx + Math.cos(ang) * (goal.w * 0.46);
    const oy = cy - 4 + Math.sin(ang) * (goal.h * 0.42);
    ctx.fillStyle = k % 2 === 0 ? PALETTE.white : PALETTE.neonBlue;
    ctx.fillRect(ox - 2.5, oy - 2.5, 5, 5);
  }

  ctx.shadowBlur = 0;
  ctx.font = "700 11px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = isDarkTheme ? PALETTE.neonBlue : PALETTE.deepBlue;
  ctx.fillText("PORTAL", cx, sy - 16);
  ctx.restore();
}

/* Ranuras horizontales de la barra superior (coordenadas del canvas 1120×630). Cada elemento tiene
   la suya y su texto se ajusta al ancho: nada se pisa aunque cambien las etiquetas o el nombre del
   sector. La ranura "menu" queda libre para el botón HTML ⚙ Menú (css/styles.css · .mobile-menu-btn,
   left = 694 / 1120 = 61.96 %, width = 96 / 1120 = 8.57 %). */
const HUD_SLOTS = {
  lives: { x: 26, w: 126 },
  laser: { x: 160, w: 170 },
  super: { x: 346, w: 170 },
  giga: { x: 532, w: 150 },
  menu: { x: 694, w: 96 },
  bits: { x: 804, w: 92 },
  title: { x: 906, w: 186 } // alineado a la derecha en x + w = 1092
};

/* Escribe text sin pasar de maxW: reduce el cuerpo hasta minSize y, si aún no cabe, recorta con «…» */
function hudFitText(ctx, text, x, y, maxW, size, weight = 700, minSize = 8) {
  let s = size;
  ctx.font = `${weight} ${s}px 'Segoe UI', sans-serif`;
  while (s > minSize && ctx.measureText(text).width > maxW) {
    s -= 0.5;
    ctx.font = `${weight} ${s}px 'Segoe UI', sans-serif`;
  }
  let t = text;
  if (ctx.measureText(t).width > maxW) {
    while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    t = t.trimEnd() + "…";
  }
  ctx.fillText(t, x, y);
}

function drawHUD(ctx, player, level, enemiesLeft, totalEnemies, time, extra = {}) {
  const criticalMode = Boolean(extra.criticalMode);
  const totalDataBits = extra.totalDataBits || 0;
  const levelBits = extra.levelBits || 0;
  const skin = player.skin || SKINS.standard;
  const coreAccent = criticalMode ? PALETTE.dangerRed : skin.visorGlow;

  ctx.save();

  drawRoundedRect(ctx, 14, 12, CANVAS_WIDTH - 28, 50, 10);
  ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = criticalMode ? "rgba(239, 68, 68, 0.65)" : "rgba(0, 240, 255, 0.38)";
  ctx.stroke();

  // 1. Vidas (Núcleos 1..5 o 1 Rojo Pulsante en Modo Núcleo Crítico)
  ctx.fillStyle = criticalMode ? "#FCA5A5" : "#94A3B8";
  ctx.font = "700 10px 'Segoe UI', sans-serif";
  hudFitText(ctx, criticalMode ? "NÚCLEO CRÍTICO ×2" : "COSMOBOT · NÚCLEOS", HUD_SLOTS.lives.x, 27, HUD_SLOTS.lives.w, 10);

  // Los núcleos se reparten dentro de su ranura (hasta 7 con asistencia + mejoras)
  const baseCoreW = player.maxLives >= 5 ? 17 : 20;
  const coreGap = Math.min(28, (HUD_SLOTS.lives.w - baseCoreW) / Math.max(1, player.maxLives - 1));
  const coreW = Math.min(baseCoreW, coreGap - 3);
  for (let i = 0; i < player.maxLives; i++) {
    const active = i < player.lives;
    const nx = 26 + i * coreGap;
    const ny = 33;

    ctx.save();
    if (active) {
      const pulse = criticalMode ? 10 + Math.sin(time * 12) * 6 : 10;
      ctx.shadowColor = coreAccent;
      ctx.shadowBlur = pulse;
    }
    drawRoundedRect(ctx, nx, ny, coreW, 16, 4);
    ctx.fillStyle = active
      ? (criticalMode && Math.sin(time * 12) > 0 ? "#FF4D4D" : coreAccent)
      : "rgba(148, 163, 184, 0.2)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = active ? PALETTE.white : "rgba(148, 163, 184, 0.45)";
    ctx.stroke();

    ctx.fillStyle = active ? PALETTE.white : "rgba(148, 163, 184, 0.4)";
    ctx.fillRect(nx + (coreW - 8) / 2, ny - 2.5, 8, 2.5);

    if (active) {
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(nx + (coreW - 6) / 2, ny + 4, 6, 8);
    }
    ctx.restore();
  }

  // 2. Barra de Energía Láser Plantar
  const barX = HUD_SLOTS.laser.x;
  const barY = 34;
  const barW = HUD_SLOTS.laser.w;
  const barH = 14;
  const energyRatio = clamp(player.hoverEnergy / (player.hoverEnergyMax || PHYSICS.hoverEnergyMax), 0, 1);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 10px 'Segoe UI', sans-serif";
  const statusText = extra.energyLabel
    ? extra.energyLabel
    : player.hoverDepleted
      ? "LÁSER PLANTAR (TOCA SUELO)"
      : "ENERGÍA LÁSER PLANTAR";
  hudFitText(ctx, statusText, barX, 28, barW, 10);

  drawRoundedRect(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
  ctx.fill();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (energyRatio > 0) {
    const fillW = Math.max(6, (barW - 4) * energyRatio);
    ctx.save();
    const barColor = player.hoverDepleted ? PALETTE.energyOrange : skin.laserColor;
    ctx.shadowColor = barColor;
    ctx.shadowBlur = 8;
    drawRoundedRect(ctx, barX + 2, barY + 2, fillW, barH - 4, 4);
    ctx.fillStyle = barColor;
    ctx.fill();
    ctx.restore();
  }

  // 3. Barra de Súper Ataque (se carga al eliminar enemigos)
  const supX = HUD_SLOTS.super.x;
  const supY = 34;
  const supW = HUD_SLOTS.super.w;
  const supH = 14;
  const superRatio = clamp(player.superEnergy / player.superMax, 0, 1);
  const superReady = player.superEnergy >= player.superMax;

  ctx.fillStyle = superReady ? PALETTE.superGold : "#94A3B8";
  hudFitText(ctx, superReady ? "¡SÚPER LISTO! [K / X / ⚡]" : `SÚPER ATAQUE (${Math.round(superRatio * 100)}%)`, supX, 28, supW, 10);

  drawRoundedRect(ctx, supX, supY, supW, supH, 6);
  ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
  ctx.fill();
  ctx.strokeStyle = superReady ? PALETTE.superGold : "rgba(226, 232, 240, 0.35)";
  ctx.lineWidth = superReady ? 1.6 : 1.2;
  ctx.stroke();

  if (superRatio > 0) {
    const fillW = Math.max(6, (supW - 4) * superRatio);
    ctx.save();
    const glowPulse = superReady ? 12 + Math.sin(time * 9) * 5 : 6;
    ctx.shadowColor = superReady ? PALETTE.superGold : "#38BDF8";
    ctx.shadowBlur = glowPulse;
    drawRoundedRect(ctx, supX + 2, supY + 2, fillW, supH - 4, 4);

    if (superReady) {
      const g = ctx.createLinearGradient(supX, supY, supX + supW, supY);
      g.addColorStop(0, PALETTE.superGold);
      g.addColorStop(0.5, PALETTE.white);
      g.addColorStop(1, PALETTE.neonBlue);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = "#38BDF8";
    }
    ctx.fill();
    ctx.restore();
  }

  // 4. Contador de Data-Bits (ranura propia, a la derecha del botón ⚙ Menú)
  const bitsSlot = HUD_SLOTS.bits;
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = "#94A3B8";
  hudFitText(ctx, "DATA-BITS", bitsSlot.x, 27, bitsSlot.w, 10);
  ctx.fillStyle = PALETTE.superGold;
  ctx.shadowColor = PALETTE.superGold;
  ctx.shadowBlur = 8;
  hudFitText(ctx, `◈ ${totalDataBits + levelBits}`, bitsSlot.x, 47, bitsSlot.w, 14, 800, 10);
  ctx.restore();

  // Separador fino entre Data-Bits y el título del sector
  const titleSlot = HUD_SLOTS.title;
  ctx.fillStyle = "rgba(0, 240, 255, 0.22)";
  ctx.fillRect(titleSlot.x - 6, 20, 1, 34);

  // 5. Info del Nivel y Enemigos (alineado a la derecha, sin invadir la ranura de Data-Bits)
  const titleRight = titleSlot.x + titleSlot.w;
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.white;
  const lvTitle = level.shortName && typeof level.id === "number" && !level.secret
    ? `NIVEL ${level.id} · ${level.shortName}`
    : level.shortName || level.name;
  hudFitText(ctx, lvTitle.toUpperCase(), titleRight, 31, titleSlot.w, 13, 700, 9);

  const defeated = totalEnemies - enemiesLeft;
  ctx.fillStyle = PALETTE.neonBlue;
  hudFitText(ctx, `ENEMIGOS: ${defeated}/${totalEnemies}`, titleRight, 49, titleSlot.w, 11, 600);

  ctx.restore();
}

/* Indicador del Modo Giga-CosmoBot en la franja libre de la barra superior (entre el Súper y los
   Data-Bits): LISTO (READY), ACTIVO con cuenta atrás de 20.0 s o AGOTADO (USED) */
function drawGigaHUD(ctx, giga, time) {
  const x = HUD_SLOTS.giga.x;
  const y = 34;
  const w = HUD_SLOTS.giga.w;
  const h = 14;
  const active = giga.active;
  const ready = giga.state === "ready";
  const ratio = active ? clamp(giga.timer / GIGA_MODE.duration, 0, 1) : ready ? 1 : 0;
  const warn = active && giga.timer <= GIGA_MODE.warnTime;
  const blink = warn && Math.floor(time * 8) % 2 === 0;
  const color = warn ? (blink ? "#FF2D2D" : "#FACC15") : active ? "#FF9F1C" : ready ? PALETTE.superGold : "#64748B";

  ctx.save();
  ctx.font = "700 10px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = ready || active ? color : "#94A3B8";
  hudFitText(ctx, active ? `GIGA ACTIVO · ${Math.max(0, giga.timer).toFixed(1)}s` : ready ? "GIGA · LISTO (READY) [G]" : "GIGA · AGOTADO (USED)", x, 28, w, 10);

  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
  ctx.fill();
  ctx.strokeStyle = ready || active ? color : "rgba(226, 232, 240, 0.25)";
  ctx.lineWidth = ready || active ? 1.6 : 1.2;
  ctx.stroke();

  if (ratio > 0) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = ready ? 8 + Math.sin(time * 6) * 4 : 10;
    drawRoundedRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * ratio), h - 4, 4);
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, warn ? color : "#FF6B00");
    g.addColorStop(1, warn ? "#FFFFFF" : PALETTE.superGold);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  if (!ready && !active) {
    ctx.fillStyle = "#64748B";
    ctx.textAlign = "center";
    ctx.fillText("USED", x + w / 2, y + 11);
  }
  ctx.restore();
}

/* Cortinilla cinematográfica de inicio de nivel (2.2s) + haz de teletransporte */
function drawLevelIntroSplash(ctx, level, introTimer, introDuration, criticalMode) {
  const elapsed = introDuration - introTimer;
  const fadeIn = clamp(elapsed / 0.35, 0, 1);
  const fadeOut = clamp(introTimer / 0.35, 0, 1);
  const alpha = Math.min(fadeIn, fadeOut);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Bandas cinematográficas oscuras suaves
  const barH = 54 * alpha;
  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  ctx.fillRect(0, 0, CANVAS_WIDTH, barH);
  ctx.fillRect(0, CANVAS_HEIGHT - barH, CANVAS_WIDTH, barH);

  // Tarjeta central futurista
  const slideY = (1 - fadeIn) * 28;
  const cardW = 620;
  const cardH = 152;
  const cx = (CANVAS_WIDTH - cardW) / 2;
  const cy = (CANVAS_HEIGHT - cardH) / 2 - 22 + slideY;

  drawRoundedRect(ctx, cx, cy, cardW, cardH, 16);
  ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = criticalMode ? PALETTE.dangerRed : PALETTE.neonBlue;
  ctx.shadowColor = criticalMode ? PALETTE.dangerRed : PALETTE.neonBlue;
  ctx.shadowBlur = 24;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = "center";
  ctx.fillStyle = criticalMode ? "#FCA5A5" : PALETTE.neonBlue;
  ctx.font = "800 13px 'Segoe UI', sans-serif";
  ctx.fillText(`COSMOBOT · SECTOR ${String(level.id).padStart(2, "0")} · コスモボット`, CANVAS_WIDTH / 2, cy + 36);

  ctx.fillStyle = PALETTE.white;
  ctx.font = "900 32px 'Segoe UI', sans-serif";
  ctx.fillText(level.shortName.toUpperCase(), CANVAS_WIDTH / 2, cy + 82);

  ctx.fillStyle = criticalMode ? PALETTE.dangerRed : PALETTE.superGold;
  ctx.font = "800 14px 'Segoe UI', sans-serif";
  ctx.fillText(
    criticalMode ? "¡ALERTA: PROTOCOLO 1 VIDA! (×2 DATA-BITS)" : (level.objective || "OBJETIVO: ALCANZAR PORTAL"),
    CANVAS_WIDTH / 2,
    cy + 118
  );

  ctx.restore();
}

/* Fondo animado en tiempo real para la Pantalla de Título */
function drawTitleMenuScene(ctx, time, skinId) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  bgGrad.addColorStop(0, "#050A1F");
  bgGrad.addColorStop(0.55, "#0F172A");
  bgGrad.addColorStop(1, "#1E293B");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Estrellas y circuitos en movimiento
  const scroll = time * 140;
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 193 - scroll * 0.25) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
    const sy = (i * 89) % (CANVAS_HEIGHT - 140);
    ctx.fillStyle = `rgba(0, 240, 255, ${0.22 + (i % 4) * 0.14})`;
    ctx.fillRect(sx, sy, 2.5, 2.5);
  }

  // Líneas de circuito neón en perspectiva
  ctx.save();
  ctx.strokeStyle = "rgba(0, 240, 255, 0.18)";
  ctx.lineWidth = 2;
  const gridOff = scroll % 160;
  for (let x = -gridOff; x < CANVAS_WIDTH + 160; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, 470);
    ctx.lineTo(x - 110, CANVAS_HEIGHT);
    ctx.stroke();
  }
  ctx.fillStyle = "#0B1224";
  ctx.fillRect(0, 470, CANVAS_WIDTH, CANVAS_HEIGHT - 470);
  ctx.strokeStyle = PALETTE.neonBlue;
  ctx.shadowColor = PALETTE.neonBlue;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(CANVAS_WIDTH, 470);
  ctx.stroke();
  ctx.restore();

  // La CosmoPad cruza el fondo de la escena (más pequeña: está lejos)
  const padCycle = (time * 0.11) % 1;
  ctx.save();
  ctx.globalAlpha = 0.85;
  drawCosmoPad(ctx, -120 + padCycle * (CANVAS_WIDTH + 240), 150 + Math.sin(time * 1.3) * 22, {
    time,
    tilt: Math.cos(time * 1.3) * 0.08,
    boost: padCycle > 0.45 && padCycle < 0.6
  });
  ctx.restore();

  // Logotipo animado del menú (lienzo HTML del título)
  if (typeof CosmoTitleLogo !== "undefined") CosmoTitleLogo.draw(time);

  // CosmoBot volando / planeando en piloto automático con estela
  const demoPlayer = new CosmoBotPlayer({ x: 160, y: 390 }, { skinId });
  demoPlayer.grounded = false;
  demoPlayer.isHovering = true;
  demoPlayer.vx = 240;
  demoPlayer.idleTime = time;
  demoPlayer.hoverPulse = time * 20;
  demoPlayer.beatPhase = (time * 2) % 1;
  demoPlayer.coilStretch = Math.sin(time * 5.2) * 0.22;
  demoPlayer.antennaAngle = -0.25 + Math.sin(time * 2.6) * 0.12;
  demoPlayer.y = 355 + Math.sin(time * 2.6) * 18;
  demoPlayer.x = 175 + Math.sin(time * 0.8) * 35;

  const skin = demoPlayer.skin;
  for (let g = 3; g >= 1; g--) {
    ctx.save();
    ctx.globalAlpha = 0.12 * (4 - g);
    ctx.fillStyle = skin.laserColor;
    drawRoundedRect(ctx, demoPlayer.x - g * 22, demoPlayer.y + Math.sin((time - g * 0.08) * 2.6) * 10, 28, 42, 8);
    ctx.fill();
    ctx.restore();
  }

  demoPlayer.draw(ctx, 0, [{ x: 0, y: 470, w: CANVAS_WIDTH, h: 160, active: true }]);
}

function drawOverlay(ctx, state, level, hasNextLevel, stats) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const cardW = 540;
  const cardH = 250;
  const cx = (CANVAS_WIDTH - cardW) / 2;
  const cy = (CANVAS_HEIGHT - cardH) / 2;

  drawRoundedRect(ctx, cx, cy, cardW, cardH, 16);
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = state === "completed" ? PALETTE.neonBlue : PALETTE.energyOrange;
  ctx.shadowColor = state === "completed" ? PALETTE.neonBlue : PALETTE.energyOrange;
  ctx.shadowBlur = 22;
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.textAlign = "center";

  if (state === "completed") {
    ctx.fillStyle = PALETTE.neonBlue;
    ctx.font = "800 30px 'Segoe UI', sans-serif";
    ctx.fillText(`Nivel ${level.id} Completado`, CANVAS_WIDTH / 2, cy + 60);

    ctx.fillStyle = PALETTE.metalLight;
    ctx.font = "500 15px 'Segoe UI', sans-serif";
    ctx.fillText(`${level.shortName} superado con éxito.`, CANVAS_WIDTH / 2, cy + 96);

    ctx.fillStyle = PALETTE.white;
    ctx.font = "600 14px 'Segoe UI', sans-serif";
    ctx.fillText(
      `Núcleos: ${stats.lives}/3   ·   Enemigos: ${stats.defeated}/${stats.totalEnemies}   ·   Tiempo: ${stats.time.toFixed(1)}s`,
      CANVAS_WIDTH / 2,
      cy + 136
    );

    drawRoundedRect(ctx, CANVAS_WIDTH / 2 - 180, cy + 172, 360, 44, 9);
    ctx.fillStyle = PALETTE.neonBlue;
    ctx.fill();

    ctx.fillStyle = PALETTE.deepBlue;
    ctx.font = "800 14px 'Segoe UI', sans-serif";
    ctx.fillText(
      hasNextLevel
        ? `PULSA ENTER / CLIC PARA NIVEL ${level.id + 1}`
        : "PULSA ENTER / CLIC PARA VOLVER A JUGAR",
      CANVAS_WIDTH / 2,
      cy + 199
    );
  } else {
    ctx.fillStyle = PALETTE.energyOrange;
    ctx.font = "800 30px 'Segoe UI', sans-serif";
    ctx.fillText("Núcleos Agotados", CANVAS_WIDTH / 2, cy + 66);

    ctx.fillStyle = PALETTE.metalLight;
    ctx.font = "500 15px 'Segoe UI', sans-serif";
    ctx.fillText(`CosmoBot perdió su energía en ${level.shortName}.`, CANVAS_WIDTH / 2, cy + 104);

    drawRoundedRect(ctx, CANVAS_WIDTH / 2 - 145, cy + 168, 290, 44, 9);
    ctx.fillStyle = PALETTE.energyOrange;
    ctx.fill();

    ctx.fillStyle = PALETTE.white;
    ctx.font = "800 14px 'Segoe UI', sans-serif";
    ctx.fillText("PULSA R O CLIC PARA REINTENTAR", CANVAS_WIDTH / 2, cy + 195);
  }

  ctx.restore();
}


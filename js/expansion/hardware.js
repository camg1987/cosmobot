"use strict";
/* Piezas de Hardware y aspectos (skins) de la CosmoPad */

/* =======================================================================
   9B. EXPANSIÓN SECTORES 6-10
       Piezas de Hardware ocultas, CosmoPad, enemigos nuevos y los
       "modos de nivel" que se enchufan al GameEngine mediante ganchos:
       preUpdate / postPlayerUpdate / postUpdate / onAbility / draw*...
   ======================================================================= */

/* Estado global del compás (Fábrica de Ritmo): lo leen los Glitch-Mimic */
const BEAT_STATE = { active: false, beat: 0, beatIdx: 0, beatInBar: 0, phase: 0, beatDur: 0.5 };

const HARDWARE_TYPES = {
  chip: { id: "chip", name: "Microchip Dorado", color: "#FACC15" },
  stick: { id: "stick", name: "Stick Analógico", color: "#A78BFA" },
  memory: { id: "memory", name: "Tarjeta de Memoria", color: "#34D399" }
};
const HARDWARE_ORDER = ["chip", "stick", "memory"];

/* Pintura de la CosmoPad (decorativa: Hub e intro/meta de los sectores orbitales). Ya no se compran carrocerías. */
const SHIP_SKINS = {
  standard: {
    id: "standard",
    name: "CosmoPad Estándar",
    desc: "Fuselaje cerámico, alas delta con luz cian y toberas naranja neón. De serie.",
    need: 0,
    body: "#F5F3EF",
    shade: "#CFCBC3",
    trim: "#00F0FF",
    accent: "#FF6B00"
  }
};

function countHardware(saveData) {
  let total = 0;
  const hw = (saveData && saveData.hardware) || {};
  for (const key of Object.keys(hw)) total += (hw[key] || []).length;
  return total;
}

function getShipSkin(saveData) {
  return SHIP_SKINS.standard;
}

/* Iconos procedurales de las 3 piezas de hardware */
function drawHardwareIcon(ctx, type, cx, cy, size, alpha = 1) {
  const s = size / 24;
  const info = HARDWARE_TYPES[type] || HARDWARE_TYPES.chip;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.globalAlpha *= alpha;
  ctx.shadowColor = info.color;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = PALETTE.deepBlue;

  if (type === "chip") {
    ctx.fillStyle = "#A16207";
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(-12, i * 5 - 1, 4, 2.4);
      ctx.fillRect(8, i * 5 - 1, 4, 2.4);
      ctx.fillRect(i * 5 - 1, -12, 2.4, 4);
      ctx.fillRect(i * 5 - 1, 8, 2.4, 4);
    }
    drawRoundedRect(ctx, -8, -8, 16, 16, 3);
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#FEF9C3";
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = "#A16207";
    ctx.fillRect(-2, -2, 4, 4);
  } else if (type === "stick") {
    ctx.fillStyle = "#4C1D95";
    ctx.beginPath();
    ctx.ellipse(0, 7, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#C4B5FD";
    ctx.fillRect(-2, -3, 4, 10);
    ctx.beginPath();
    ctx.arc(0, -6, 7, 0, Math.PI * 2);
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-9, -11);
    ctx.lineTo(5, -11);
    ctx.lineTo(9, -7);
    ctx.lineTo(9, 11);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#064E3B";
    ctx.fillRect(-6, -7, 12, 7);
    ctx.fillStyle = "#FACC15";
    for (let i = 0; i < 4; i++) ctx.fillRect(-6 + i * 3.4, 5, 2, 5);
  }
  ctx.restore();
}

/* Pieza de hardware coleccionable oculta en el escenario */
class HardwarePiece {
  constructor(cfg, owned) {
    this.type = cfg.type;
    this.x = cfg.x - 12;
    this.y = cfg.y - 12;
    this.w = 24;
    this.h = 24;
    this.owned = owned;
    this.collected = false;
    this.age = Math.random() * 6;
  }

  update(dt) {
    this.age += dt;
  }

  draw(ctx, cameraX) {
    if (this.collected) return;
    const sx = this.x - cameraX + 12;
    if (sx < -40 || sx > CANVAS_WIDTH + 40) return;
    const sy = this.y + 12 + Math.sin(this.age * 3) * 4;
    const info = HARDWARE_TYPES[this.type] || HARDWARE_TYPES.chip;
    const a = this.owned ? 0.42 : 1;

    ctx.save();
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = a * (0.45 + Math.sin(this.age * 5) * 0.25);
    ctx.beginPath();
    ctx.arc(sx, sy, 19 + Math.sin(this.age * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const ang = this.age * 2.2 + k * (Math.PI / 2);
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = info.color;
      ctx.fillRect(sx + Math.cos(ang) * 24 - 1.5, sy + Math.sin(ang) * 24 - 1.5, 3, 3);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(this.age * 2) * 0.25);
    // Aura con forma de pieza de puzle: cada pieza completa un Holo-Puzle (js/core/puzzles.js)
    if (typeof Puzzles !== "undefined") Puzzles.drawPieceGlyph(ctx, 0, 0, 52, info.color, a * 0.9);
    drawHardwareIcon(ctx, this.type, 0, 0, 24, a);
    ctx.restore();
  }
}

/* El dibujo de la CosmoPad (drawCosmoPad) está en js/render/cosmo-brand.js */

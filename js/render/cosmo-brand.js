"use strict";
/* Identidad de marca CosmoBot
   · drawCosmoPad(): la nave oficial: un caza estelar ligero de perfil (fuselaje cerámico,
     alas delta, deriva de cola, llamas naranja neón y luces cian) con CosmoBot en la cabina.
   · drawCosmoPilotHead(): CosmoBot de frente dentro de la cabina de la CosmoPad.
   · drawCosmoLogo(): logotipo 2.5D con extrusión por capas, tipografía geométrica gruesa,
     brillo neón cian / naranja y subtítulo arcade japonés. La extrusión se pinta una sola
     vez en un lienzo fuera de pantalla (caché) y cada fotograma solo se anima el brillo. */

const COSMO_BRAND = {
  name: "CosmoBot",
  pad: "CosmoPad",
  subtitle: "COSMOBOT // HYPER CIRCUIT",
  kana: "コスモボット",
  padKana: "コスモパッド",
  cyan: "#00F0FF",
  orange: "#FF6B00",
  ceramic: "#F5F3EF"
};

/* ------------------------------ COSMOPAD ------------------------------
   Caza estelar ligero visto de perfil (morro a la derecha), con un toque 2.5D:
   · Fuselaje cerámico afilado con quilla oscura (grosor) y franja de luz cian lateral.
   · Cabina de burbuja con CosmoBot a los mandos.
   · Ala delta cercana (delante del fuselaje) con góndola-cañón y tobera auxiliar;
     ala lejana más oscura asomando por encima (profundidad).
   · Deriva de cola con luz de navegación y tobera principal con llama naranja neón.
   El dibujo ocupa ≈ 96 × 52 px (sin escalar) centrado en (0, 0). */

/* Silueta del fuselaje (morro en +x) */
function cosmoHullPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(52, 2);
  ctx.quadraticCurveTo(40, -6.5, 22, -8.5);
  ctx.lineTo(-6, -9.5);
  ctx.quadraticCurveTo(-26, -10.5, -40, -7.5);
  ctx.lineTo(-46, -6);
  ctx.lineTo(-47, 5.5);
  ctx.lineTo(-38, 9.5);
  ctx.quadraticCurveTo(-10, 11.5, 18, 9.5);
  ctx.quadraticCurveTo(40, 8, 52, 2);
  ctx.closePath();
}

/* Ala delta (near = cercana, por debajo del fuselaje; lejana por encima) */
function cosmoWingPath(ctx, near) {
  ctx.beginPath();
  if (near) {
    ctx.moveTo(14, 3);
    ctx.lineTo(-12, 25);
    ctx.lineTo(-32, 25);
    ctx.lineTo(-24, 4);
  } else {
    ctx.moveTo(10, -5);
    ctx.lineTo(-12, -20);
    ctx.lineTo(-27, -20);
    ctx.lineTo(-21, -5);
  }
  ctx.closePath();
}

/* Cabeza de CosmoBot de frente (dentro de la cúpula), centrada en (x, y) */
function drawCosmoPilotHead(ctx, x, y, t, cyan, orange, happy) {
  ctx.save();
  ctx.translate(x, y);
  // Antena-bobina
  const sway = Math.sin(t * 3.2) * 0.8;
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let k = 0; k <= 12; k++) {
    const u = k / 12;
    const px = Math.sin(u * 3 * Math.PI * 2) * 1.1 + sway * u;
    const py = -4 - u * 4;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = orange;
  ctx.beginPath();
  ctx.arc(sway, -8.8, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // Cabeza cerámica + visor oscuro + ojos LED
  drawRoundedRect(ctx, -5.5, -4.5, 11, 9, 3.4);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#0B1220";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  drawRoundedRect(ctx, -4.2, -2.6, 8.4, 5, 2);
  ctx.fillStyle = "#04070F";
  ctx.fill();
  ctx.fillStyle = cyan;
  ctx.strokeStyle = cyan;
  if (happy) {
    ctx.lineWidth = 0.9;
    for (const ex of [-1.9, 1.9]) {
      ctx.beginPath();
      ctx.moveTo(ex - 1, 1);
      ctx.quadraticCurveTo(ex, -1.6, ex + 1, 1);
      ctx.stroke();
    }
  } else {
    const blink = (t % 3.4) > 3.27;
    ctx.fillRect(-2.6, blink ? 0 : -1.3, 1.4, blink ? 0.6 : 2.6);
    ctx.fillRect(1.2, blink ? 0 : -1.3, 1.4, blink ? 0.6 : 2.6);
  }
  ctx.restore();
}

/* CosmoPad centrada en (cx, cy). opts: skin, tilt, roll, time, boost, fireFlash, shield,
   idle (aparcada: luces en reposo), rev (0..1 acelerón del motor), gear (tren de aterrizaje). */
function drawCosmoPad(ctx, cx, cy, opts = {}) {
  const skin = opts.skin || (typeof SHIP_SKINS !== "undefined" ? SHIP_SKINS.standard : { body: "#F5F3EF", shade: "#CFCBC3", trim: "#00F0FF", accent: "#FF6B00" });
  const t = opts.time || 0;
  const idle = !!opts.idle;
  const rev = opts.rev || 0;
  const cyan = skin.trim;
  const accent = skin.accent;
  const thruster = skin.flame || COSMO_BRAND.orange;
  const lights = idle ? 0.45 + rev * 0.55 : 1; // intensidad de las luces
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(opts.tilt || 0);
  if (opts.scale) ctx.scale(opts.scale, opts.scale);
  // Alabeo: la nave gira sobre su eje longitudinal (se aplasta y enseña un ala)
  if (opts.roll) ctx.transform(1, opts.roll * 0.08, 0, 1 - Math.abs(opts.roll) * 0.22, 0, 0);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // --- Resplandor de levitación bajo el casco ---
  const under = ctx.createRadialGradient(0, 30, 2, 0, 30, 46);
  under.addColorStop(0, hexToRgba(cyan, 0.3 * lights));
  under.addColorStop(1, hexToRgba(cyan, 0));
  ctx.fillStyle = under;
  ctx.beginPath();
  ctx.ellipse(0, 30, 46, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- Tren de aterrizaje (aparcada) ---
  if (opts.gear) {
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.4;
    for (const gx of [-30, 24]) {
      ctx.beginPath();
      ctx.moveTo(gx, 9);
      ctx.lineTo(gx - 2, 27);
      ctx.stroke();
      ctx.fillStyle = "#1E293B";
      ctx.fillRect(gx - 7, 26.5, 10, 2.4);
      ctx.fillStyle = cyan;
      ctx.fillRect(gx - 5, 26.5, 2, 1.2);
    }
  }

  // --- Llamas: tobera principal (cola) y auxiliar (góndola del ala) ---
  const flameLen = idle ? 3 + rev * 26 : 22 + (opts.boost ? 32 : 0);
  const flick = Math.sin(t * 43) * (idle ? 1 + rev * 3 : 4) + Math.sin(t * 71) * 1.5;
  const flames = [
    { x: -49, y: 0, hw: 5.2, L: flameLen + flick },
    { x: -31, y: 22.5, hw: 2.8, L: (flameLen + flick * -0.8) * 0.6 }
  ];
  for (const f of flames) {
    const L = Math.max(2, f.L);
    const outer = ctx.createLinearGradient(f.x, 0, f.x - L, 0);
    outer.addColorStop(0, opts.boost ? "rgba(250, 204, 21, 0.95)" : hexToRgba(thruster, 0.95));
    outer.addColorStop(1, hexToRgba(thruster, 0));
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(f.x + 1, f.y - f.hw);
    ctx.quadraticCurveTo(f.x - L * 0.35, f.y - f.hw * 1.15, f.x - L, f.y);
    ctx.quadraticCurveTo(f.x - L * 0.35, f.y + f.hw * 1.15, f.x + 1, f.y + f.hw);
    ctx.closePath();
    ctx.fill();
    const core = ctx.createLinearGradient(f.x, 0, f.x - L * 0.55, 0);
    core.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    core.addColorStop(1, "rgba(255, 237, 180, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(f.x + 1, f.y - f.hw * 0.45);
    ctx.lineTo(f.x - L * 0.55, f.y);
    ctx.lineTo(f.x + 1, f.y + f.hw * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  // --- Ala lejana y deriva lejana (más oscuras: están detrás) ---
  cosmoWingPath(ctx, false);
  ctx.fillStyle = skin.shade;
  ctx.fill();
  ctx.strokeStyle = PALETTE.deepBlue;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = hexToRgba(cyan, 0.5 * lights);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(8, -6.5);
  ctx.lineTo(-11, -18.5);
  ctx.stroke();
  ctx.restore();

  // --- Deriva de cola ---
  ctx.beginPath();
  ctx.moveTo(-26, -9);
  ctx.lineTo(-38, -27);
  ctx.lineTo(-46, -27);
  ctx.lineTo(-44, -6);
  ctx.closePath();
  const finG = ctx.createLinearGradient(0, -27, 0, -6);
  finG.addColorStop(0, skin.shade);
  finG.addColorStop(1, skin.body);
  ctx.fillStyle = finG;
  ctx.fill();
  ctx.strokeStyle = PALETTE.deepBlue;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Franja naranja de la deriva
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.6 + lights * 0.4;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-33, -16);
  ctx.lineTo(-43, -16);
  ctx.stroke();
  ctx.restore();

  // --- Fuselaje: quilla oscura (grosor 2.5D) + casco ---
  ctx.save();
  ctx.translate(0, 3.2);
  cosmoHullPath(ctx);
  ctx.fillStyle = "#334155";
  ctx.fill();
  ctx.restore();
  const hull = ctx.createLinearGradient(0, -10, 0, 11);
  hull.addColorStop(0, PALETTE.white);
  hull.addColorStop(0.45, skin.body);
  hull.addColorStop(1, skin.shade);
  cosmoHullPath(ctx);
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = PALETTE.deepBlue;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.save();
  cosmoHullPath(ctx);
  ctx.clip();
  // Brillo especular a lo largo del lomo
  const spec = ctx.createLinearGradient(0, -10, 0, -2);
  spec.addColorStop(0, "rgba(255, 255, 255, 0.85)");
  spec.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = spec;
  ctx.fillRect(-40, -11, 86, 9);
  // Morro oscuro (radomo) y líneas de panel
  ctx.fillStyle = "#1E293B";
  ctx.beginPath();
  ctx.moveTo(52, 2);
  ctx.quadraticCurveTo(46, -3.5, 40, -4.5);
  ctx.quadraticCurveTo(43, 2, 40, 7.6);
  ctx.quadraticCurveTo(47, 6, 52, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(-14, 11);
  ctx.moveTo(-34, -9);
  ctx.lineTo(-34, 10);
  ctx.moveTo(32, -6);
  ctx.lineTo(32, 8.5);
  ctx.stroke();
  // Toma de aire bajo la cabina
  ctx.fillStyle = "#0F172A";
  drawRoundedRect(ctx, 2, 3, 16, 4, 2);
  ctx.fill();
  ctx.restore();

  // Franja de luz cian lateral
  ctx.save();
  ctx.strokeStyle = cyan;
  ctx.shadowColor = cyan;
  ctx.shadowBlur = 8 * lights;
  ctx.globalAlpha = 0.35 + lights * 0.65;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(30, 1.5);
  ctx.lineTo(20, 1.5);
  ctx.moveTo(-2, 1);
  ctx.lineTo(-40, 0);
  ctx.stroke();
  // Galones naranja de carreras junto al morro
  ctx.strokeStyle = accent;
  ctx.shadowColor = accent;
  ctx.lineWidth = 2.2;
  for (const off of [0, 5.5]) {
    ctx.beginPath();
    ctx.moveTo(23 + off, -6);
    ctx.lineTo(28 + off, -1);
    ctx.lineTo(23 + off, 4);
    ctx.stroke();
  }
  ctx.restore();

  // --- Tobera principal ---
  ctx.fillStyle = "#1E293B";
  drawRoundedRect(ctx, -51, -6, 6, 12, 2);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = thruster;
  ctx.shadowColor = thruster;
  ctx.shadowBlur = 10 * lights;
  ctx.globalAlpha = 0.5 + lights * 0.5;
  ctx.beginPath();
  ctx.ellipse(-50, 0, 1.8, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Cabina de burbuja con CosmoBot ---
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-6, -9.2);
  ctx.bezierCurveTo(-2, -21, 18, -21, 28, -8.2);
  ctx.closePath();
  ctx.fillStyle = "rgba(8, 20, 40, 0.82)";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.save();
  ctx.translate(9, -13);
  ctx.scale(0.82, 0.82);
  drawCosmoPilotHead(ctx, 0, 0, t, cyan, accent, !!opts.boost);
  ctx.restore();
  // Barrido holográfico + tinte del cristal
  const scan = -21 + ((t * 14) % 13);
  ctx.fillStyle = hexToRgba(cyan, 0.32 * lights);
  ctx.fillRect(-6, scan, 34, 1.2);
  const glass = ctx.createLinearGradient(0, -21, 0, -8);
  glass.addColorStop(0, hexToRgba(cyan, 0.34));
  glass.addColorStop(1, hexToRgba(cyan, 0.05));
  ctx.fillStyle = glass;
  ctx.fillRect(-6, -22, 34, 14);
  ctx.restore();
  ctx.strokeStyle = hexToRgba(cyan, 0.85);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(2, -15.5);
  ctx.quadraticCurveTo(8, -19, 15, -18.4);
  ctx.stroke();
  // Marco de la cabina
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6, -9.2);
  ctx.lineTo(28, -8.2);
  ctx.stroke();
  ctx.restore();

  // --- Ala cercana (por delante del fuselaje) ---
  const wingG = ctx.createLinearGradient(0, 3, 0, 25);
  wingG.addColorStop(0, skin.body);
  wingG.addColorStop(1, skin.shade);
  cosmoWingPath(ctx, true);
  ctx.fillStyle = wingG;
  ctx.fill();
  ctx.strokeStyle = PALETTE.deepBlue;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  // Borde de ataque iluminado
  ctx.strokeStyle = cyan;
  ctx.shadowColor = cyan;
  ctx.shadowBlur = 7 * lights;
  ctx.globalAlpha = 0.35 + lights * 0.65;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(12, 5);
  ctx.lineTo(-11, 23.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, 9);
  ctx.lineTo(-22, 9);
  ctx.stroke();

  // Góndola-cañón bajo el ala (cañón delante, tobera auxiliar detrás)
  const fire = opts.fireFlash > 0;
  ctx.fillStyle = "#334155";
  drawRoundedRect(ctx, -30, 19.5, 30, 6, 3);
  ctx.fill();
  ctx.fillStyle = skin.body;
  drawRoundedRect(ctx, -26, 19.5, 20, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(-2, 21, 12, 2.6);
  ctx.save();
  ctx.fillStyle = fire ? PALETTE.white : accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = fire ? 14 : 6 * lights;
  ctx.beginPath();
  ctx.arc(10.5, 22.3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Cañón de morro (bajo el radomo)
  ctx.beginPath();
  ctx.arc(47, 6.5, fire ? 2.2 : 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Luces de navegación parpadeantes (deriva y punta del ala) ---
  const blink = Math.floor(t * 2.5) % 2 === 0;
  ctx.save();
  ctx.shadowBlur = 8;
  ctx.fillStyle = blink ? cyan : "rgba(0,0,0,0)";
  ctx.shadowColor = cyan;
  ctx.beginPath();
  ctx.arc(-42, -27, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = !blink ? accent : "rgba(0,0,0,0)";
  ctx.shadowColor = accent;
  ctx.beginPath();
  ctx.arc(-31, 25, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Escudo activo: el reactor de la cabina brilla en rojo ---
  if (opts.shield) {
    ctx.save();
    ctx.fillStyle = "#F43F5E";
    ctx.shadowColor = "#F43F5E";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-14, -1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/* "#RRGGBB" -> "rgba(r, g, b, a)" (acepta también rgba ya formados) */
function hexToRgba(hex, a) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return `rgba(255, 107, 0, ${a})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/* ------------------------------ LOGOTIPO 2.5D ------------------------------ */
const COSMO_LOGO_FONT = "900 {s}px 'Arial Black', 'Segoe UI Black', 'Roboto', 'Helvetica Neue', sans-serif";
const _cosmoLogoCache = {};

/* Pinta en caché la parte estática del logotipo: capas de extrusión + cara frontal. */
function buildCosmoLogoLayer(size) {
  const key = String(size);
  if (_cosmoLogoCache[key]) return _cosmoLogoCache[key];
  const word = "COSMOBOT";
  const font = COSMO_LOGO_FONT.replace("{s}", size);
  const meas = document.createElement("canvas").getContext("2d");
  meas.font = font;
  const track = size * 0.04;
  const widths = [...word].map((ch) => meas.measureText(ch).width);
  const textW = widths.reduce((a, b) => a + b, 0) + track * (word.length - 1);
  const depth = Math.round(size * 0.16);
  const pad = Math.round(size * 0.35);
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(textW + pad * 2 + depth);
  cv.height = Math.ceil(size * 1.2 + pad * 2 + depth);
  const c = cv.getContext("2d");
  c.font = font;
  c.textBaseline = "alphabetic";
  const baseY = pad + size * 0.92;
  const drawWord = (ox, oy, styleFn) => {
    let x = pad + ox;
    for (let i = 0; i < word.length; i++) {
      styleFn(i);
      c.fillText(word[i], x, baseY + oy);
      x += widths[i] + track;
    }
  };
  // Extrusión por capas: del fondo (oscuro) hacia la cara (naranja en "COSMO", cian en "BOT")
  for (let k = depth; k >= 1; k--) {
    const f = k / depth;
    drawWord(k * 0.85, k, (i) => {
      const warm = i < 5;
      const l = Math.round(18 + (1 - f) * 38);
      c.fillStyle = warm ? `hsl(24, 100%, ${l}%)` : `hsl(186, 100%, ${l - 6}%)`;
    });
  }
  // Borde oscuro de la cara
  c.lineJoin = "round";
  c.lineWidth = Math.max(2, size * 0.07);
  c.strokeStyle = "#050816";
  {
    let x = pad;
    for (let i = 0; i < word.length; i++) {
      c.strokeText(word[i], x, baseY);
      x += widths[i] + track;
    }
  }
  // Cara frontal: blanco cerámico con degradado hacia cian / naranja
  const gradWarm = c.createLinearGradient(0, baseY - size * 0.8, 0, baseY);
  gradWarm.addColorStop(0, "#FFFFFF");
  gradWarm.addColorStop(0.55, "#FFF4EA");
  gradWarm.addColorStop(1, "#FFB37A");
  const gradCool = c.createLinearGradient(0, baseY - size * 0.8, 0, baseY);
  gradCool.addColorStop(0, "#FFFFFF");
  gradCool.addColorStop(0.55, "#E9FDFF");
  gradCool.addColorStop(1, "#7FF7FF");
  drawWord(0, 0, (i) => {
    c.fillStyle = i < 5 ? gradWarm : gradCool;
  });
  // Brillo de bisel en el borde superior de las letras (solo sobre lo ya pintado)
  c.globalCompositeOperation = "source-atop";
  const bevel = c.createLinearGradient(0, baseY - size * 0.76, 0, baseY - size * 0.6);
  bevel.addColorStop(0, "rgba(255, 255, 255, 0.75)");
  bevel.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = bevel;
  c.fillRect(0, baseY - size * 0.76, cv.width, size * 0.16);
  c.globalCompositeOperation = "source-over";
  // Lienzo auxiliar para el barrido de brillo (usa las letras como máscara)
  const fx = document.createElement("canvas");
  fx.width = cv.width;
  fx.height = cv.height;
  const out = { canvas: cv, fx, textW, pad, baseY, depth, size };
  _cosmoLogoCache[key] = out;
  return out;
}

/* Capas estáticas extra (caché por tamaño y variante): resplandor neón pre-difuminado y
   decoración (katakana + subtítulo + barras). Así cada fotograma solo hace drawImage. */
function buildCosmoLogoExtras(L, size, opts) {
  const key = `${opts.compact ? 1 : 0}${opts.subtitle === false ? 0 : 1}${opts.text || ""}`;
  L.extras = L.extras || {};
  if (L.extras[key]) return L.extras[key];
  const m = Math.round(size * 0.7);
  const W = L.canvas.width + m * 2;
  const H = Math.round(size * 2.6) + m * 2;
  const cx = W / 2;
  const cy = H / 2;
  const fx0 = cx - (L.textW + L.depth) / 2 - L.pad;
  const fy0 = cy - L.baseY + size * 0.45;
  // Resplandor: solo la sombra de las letras (las letras se dibujan fuera del lienzo)
  const glow = document.createElement("canvas");
  glow.width = W;
  glow.height = H;
  const g = glow.getContext("2d");
  // Halo elíptico cian / naranja (se desvanece del todo dentro de su caja)
  g.save();
  g.translate(cx, cy);
  g.scale(1, 0.32);
  const R = Math.min(L.textW * 0.62, cx);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, R);
  halo.addColorStop(0, "rgba(0, 240, 255, 0.24)");
  halo.addColorStop(0.55, "rgba(255, 107, 0, 0.09)");
  halo.addColorStop(1, "rgba(255, 107, 0, 0)");
  g.fillStyle = halo;
  g.fillRect(-R, -R, R * 2, R * 2);
  g.restore();
  g.shadowColor = "rgba(0, 240, 255, 0.85)";
  g.shadowBlur = size * 0.35;
  g.shadowOffsetX = 10000;
  g.drawImage(L.canvas, fx0 - 10000, fy0);
  // Decoración
  const deco = document.createElement("canvas");
  deco.width = W;
  deco.height = H;
  const d = deco.getContext("2d");
  if (opts.subtitle !== false) {
    d.textAlign = "center";
    d.textBaseline = "middle";
    if (!opts.compact) {
      d.font = `900 ${Math.round(size * 0.3)}px 'Yu Gothic', 'Meiryo', 'Noto Sans JP', sans-serif`;
      d.fillStyle = COSMO_BRAND.orange;
      d.shadowColor = COSMO_BRAND.orange;
      d.shadowBlur = 10;
      d.fillText(`${COSMO_BRAND.kana} ・ ${COSMO_BRAND.kana}`, cx, cy - size * 0.95);
    }
    d.shadowBlur = 8;
    d.shadowColor = COSMO_BRAND.cyan;
    d.font = `800 ${Math.round(size * 0.22)}px 'Segoe UI', 'Roboto', sans-serif`;
    d.fillStyle = COSMO_BRAND.cyan;
    const sub = opts.text || COSMO_BRAND.subtitle;
    const subY = cy + size * 0.95;
    d.fillText(sub.split("").join(" "), cx, subY);
    const half = L.textW * 0.5;
    d.fillStyle = COSMO_BRAND.orange;
    d.shadowColor = COSMO_BRAND.orange;
    d.fillRect(cx - half, subY - 1.5, half * 0.16, 3);
    d.fillRect(cx + half - half * 0.16, subY - 1.5, half * 0.16, 3);
  }
  const ex = { glow, deco, W, H };
  L.extras[key] = ex;
  return ex;
}

/* Logotipo completo centrado en (cx, cy). size = altura de letra en px.
   opts.subtitle (por defecto true), opts.compact (sin katakana grande),
   opts.glow (false = sin resplandor, para calidad baja). */
function drawCosmoLogo(ctx, cx, cy, size, t, opts = {}) {
  size = Math.round(size);
  const L = buildCosmoLogoLayer(size);
  const X = buildCosmoLogoExtras(L, size, opts);
  const x0 = cx - (L.textW + L.depth) / 2 - L.pad;
  const y0 = cy - L.baseY + size * 0.45;
  const pulse = 0.75 + Math.sin(t * 2.4) * 0.12;
  ctx.save();
  // Halo + resplandor pre-difuminados (laten con la opacidad) + letras extruidas
  if (opts.glow !== false) {
    ctx.globalAlpha = pulse + 0.15;
    ctx.drawImage(X.glow, cx - X.W / 2, cy - X.H / 2);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(L.canvas, x0, y0);
  // Barrido de brillo diagonal, recortado a la silueta de las letras (solo en una franja)
  const sweep = ((t * 0.45) % 1.6) - 0.3;
  if (sweep > -0.1 && sweep < 1.1) {
    const f = L.fx.getContext("2d");
    const sx = L.pad + sweep * L.textW;
    const bx = Math.max(0, Math.floor(sx - size * 0.55));
    const bw = Math.min(L.fx.width - bx, Math.ceil(size * 0.85));
    if (bw > 0) {
      const h = L.fx.height;
      f.globalCompositeOperation = "source-over";
      f.clearRect(bx, 0, bw, h);
      f.drawImage(L.canvas, bx, 0, bw, h, bx, 0, bw, h);
      f.globalCompositeOperation = "source-in";
      const g = f.createLinearGradient(sx - size * 0.45, L.baseY - size, sx + size * 0.15, L.baseY - size * 0.6);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.6, "rgba(255,255,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      f.fillStyle = g;
      f.fillRect(bx, 0, bw, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45;
      ctx.drawImage(L.fx, bx, 0, bw, h, x0 + bx, y0, bw, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  }
  // Katakana + subtítulo (caché)
  ctx.drawImage(X.deco, cx - X.W / 2, cy - X.H / 2);
  ctx.restore();
}

/* Logotipo animado en el <canvas id="logoCanvas"> de la pantalla de título (HTML) */
const CosmoTitleLogo = {
  cv: null,
  ctx: null,
  draw(t) {
    if (!this.cv) {
      this.cv = document.getElementById("logoCanvas");
      if (!this.cv) return;
      this.ctx = this.cv.getContext("2d");
    }
    if (this.cv.offsetParent === null) return; // menú oculto: no pintar
    const c = this.ctx;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    drawCosmoLogo(c, this.cv.width / 2, this.cv.height / 2 + 4, 72, t);
  }
};

"use strict";
/* Configuración global, paleta y física */

/* =======================================================================
   1. CONFIGURACIÓN GLOBAL Y PALETA DEL GDD (Resolución 1120x630)
   ======================================================================= */
const CANVAS_WIDTH = 1120;
const CANVAS_HEIGHT = 630;

const PALETTE = {
  white: "#FFFFFF",
  metalLight: "#E2E8F0",
  metalMid: "#CBD5E1",
  metalDark: "#64748B",
  neonBlue: "#00F0FF",
  neonBlueSoft: "rgba(0, 240, 255, 0.35)",
  deepBlue: "#0F172A",
  slateBlue: "#1E293B",
  energyOrange: "#FF6B00",
  superGold: "#FACC15",
  neonEmerald: "#10B981",
  dangerRed: "#EF4444"
};

const PHYSICS = {
  gravity: 1450,
  moveAccel: 2200,
  moveDecel: 2400,
  airControl: 0.85,
  maxSpeedX: 268,
  jumpVelocity: -570,
  hoverMaxFallSpeed: 28,
  hoverEnergyMax: 100,
  hoverDrainPerSec: 44,      // ~2.25s de planeo continuo
  hoverRechargePerSec: 65,
  hoverRechargeDelay: 0.5,   // 0.5s tras tocar el suelo
  hoverLaserReach: 68,
  fireCooldown: 0.22,
  maxProjectiles: 4,
  projectileSpeed: 605,
  invulnDuration: 1.5,
  superMax: 100,
  superChargeCrawler: 34,    // 3 bajas cargan el Súper Ataque
  superChargeHoverEye: 42,
  superChargeTurretX: 45
};


/* Modo Giga-CosmoBot (Núcleo Giga-Transformación de la tienda): 1 uso por nivel */
const GIGA_MODE = {
  duration: 20,          // segundos de transformación
  freeze: 0.4,           // hit-stop de la secuencia de transformación
  warnTime: 3,           // últimos segundos: la armadura parpadea y suena el aviso
  sizeScale: 1.45,       // escala del modelo y de la hitbox
  damageMul: 5,          // multiplicador sobre el daño base de todos los ataques
  shotSpeedMul: 1.35,    // disparos más veloces...
  shotSizeMul: 1.7,      // ...y más grandes
  ramDamage: 1,          // daño base de la embestida (contacto) antes del ×5
  ramCooldown: 0.35,     // s entre embestidas al mismo enemigo
  ramPush: 14,           // px que se aparta un enemigo que aguanta la embestida
  armorFeedbackCd: 0.5   // s entre avisos visuales/sonoros de "golpe absorbido"
};

/* Zoom de cámara configurable por el jugador (barra de zoom sobre el canvas) */
const USER_ZOOM = {
  min: 1,      // vista normal
  max: 2.5,    // acercamiento máximo sobre CosmoBot
  step: 0.1    // salto de los botones + / − y del teclado
};

/* =======================================================================
   MOTOR 2.5D, CÁMARA CINEMATOGRÁFICA E ILUMINACIÓN
   ======================================================================= */
const RENDER_25D = {
  platformDepth: 0.055,   // factor d de la extrusión hacia el punto de fuga (caras de plataformas)
  entityDepth: 0.03,      // desplazamiento de las capas (slices) traseras de enemigos / CosmoBot
  vanishY: 0.42,          // altura del punto de fuga en pantalla (fracción del alto)
  foregroundSpeed: 1.35,  // paralaje del primer plano (Z = 1.35)
  fogAlpha: 0.22          // tinte atmosférico sobre los planos lejanos (Z < 1)
};

const CAMERA_FX = {
  lookAheadLerp: 0.08,    // factor de lerp por fotograma del look-ahead
  lookAheadX: 0.38,       // segundos de velocidad horizontal que la cámara se adelanta
  lookAheadY: 0.16,
  tiltPerSpeed: 0.0025,   // θ = clamp(vx · 0.0025, ±0.05 rad) ≈ ±3°
  tiltMax: 0.05,
  dollyDivisor: 3500,     // S = 1 − min(dollyMax, |v| / 3500)
  dollyMax: 0.12,         // la especificación sugiere 0.18; 0.12 evita ver fuera del mundo en caídas
  shakeFrequency: 58      // oscilación del temblor direccional (Hz)
};

/* Luz ambiental por estilo de nivel: la capa de luz multiplica la escena por este color
   y las fuentes de luz (CosmoBot, disparos, enemigos eléctricos) la aclaran y la tiñen. */
const LIGHTING_PRESETS = {
  default: { ambient: "#E9EDF6", glow: 0.12, lightScale: 0.3 }, // de día: la luz sólo tiñe
  dark: { ambient: "#7F86A6", glow: 0.32, lightScale: 1 },
  night: { ambient: "#9AA0BC", glow: 0.28, lightScale: 1 }
};

/* Frustum culling (niveles largos 11-15): sólo se simula / dibuja lo que está cerca de la cámara.
   Márgenes en px de mundo alrededor del rectángulo visible (cámara ± margen). */
const CULLING = {
  enabled: true,
  updateMarginX: 560,  // enemigos: IA y físicas
  updateMarginY: 460,
  drawMarginX: 780,    // enemigos: dibujo (la Torreta Prisma tiene un rayo de 720 px)
  drawMarginY: 560,
  physicsMargin: 640,  // plataformas que se comprueban en las colisiones de CosmoBot y de las partículas
  particleMargin: 160  // partículas fuera de pantalla (con su radio): no se dibujan
};

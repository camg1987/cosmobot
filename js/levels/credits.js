"use strict";
/* Créditos finales jugables (エンドロール). Se entra por el portal dorado del final del ala Génesis
   del Hub, que se abre al completar el último sector de la campaña (o con el modo maestro).
   Se carga con engine.loadLevel(CREDITS_INDEX). No tiene enemigos ni daño: CosmoBot recorre los
   créditos a su ritmo, salta en los trampolines, toca los orbes musicales y lanza fuegos
   artificiales (E). Al final, un portal le devuelve al Hub. El modo vive en js/modes/credits-mode.js. */

const CREDITS_INDEX = -2;

/* Posiciones (x) de cada estación de los créditos; el modo dibuja y anima cada una */
const CREDITS_STATIONS = {
  title: 620,
  author: 2000,
  dedication: 3450,
  cast: 4750,      // primer miembro del reparto (uno cada CREDITS_CAST_GAP px)
  journey: 8330,
  thanks: 9550,
  fin: 10900,
  portal: 11980
};
const CREDITS_CAST_GAP = 230;

/* ¿Puede verse el portal de los créditos? Campaña terminada (último sector completado) o modo maestro */
const Credits = {
  isUnlocked(save) {
    if (typeof MasterKey !== "undefined" && MasterKey.isActive()) return true;
    return Progression.isCompleted(save, CAMPAIGN_LENGTH() - 1);
  }
};

const CREDITS_LEVEL = (function () {
  const W = 12400;
  const G = 540;
  const S = (x, y, w, h = 22) => ({ x, y, w, h, kind: "solid" });
  const SPRING = (x, w = 90) => ({ x, y: G - 22, w, h: 22, kind: "solid", bounce: 1000, spring: true, volColor: "#701A75" });
  const platforms = [
    { x: 0, y: G, w: W, h: 90, kind: "solid" },
    { x: -40, y: 0, w: 40, h: 630, kind: "solid", noVolume: true },
    { x: W, y: 0, w: 40, h: 630, kind: "solid", noVolume: true },
    // Entre el título y el autor: escalera flotante con orbes
    S(1180, 430, 130), S(1400, 360, 130), S(1620, 430, 130),
    // Trampolín antes de la dedicatoria
    SPRING(2760),
    S(2900, 300, 160),
    // Antes de «Gracias por jugar»: dos trampolines y una repisa alta
    SPRING(8900), SPRING(9150), S(9020, 250, 150),
    // Tras el FIN, una última pasarela hasta el portal
    S(11300, 430, 140), S(11520, 360, 140)
  ];
  // Orbes musicales: cada uno suena una nota de la escala (la cadena sube si se tocan seguidos)
  const orbs = [];
  const arc = (x0, x1, yTop, yEnd, n) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      orbs.push({ x: x0 + (x1 - x0) * t, y: yEnd - Math.sin(t * Math.PI) * (yEnd - yTop) });
    }
  };
  arc(1180, 1750, 250, 390, 7);
  arc(2700, 3080, 150, 260, 6);
  arc(7820, 7980, 400, 440, 3);
  arc(8850, 9300, 90, 220, 7);
  arc(11250, 11700, 230, 320, 6);
  for (let k = 0; k < 8; k++) orbs.push({ x: 5000 + k * 330, y: 470 - (k % 2) * 40 }); // a lo largo del reparto

  return {
    id: "credits",
    name: "Créditos Finales · エンドロール",
    shortName: "Créditos",
    mode: "credits",
    objective: "RECORRE LOS CRÉDITOS",
    musicMood: "credits",
    lighting: "default",
    worldWidth: W,
    pitY: 900,
    spawn: { x: 120, y: 470 },
    theme: {
      style: "orbital",
      skyTop: "#050314",
      skyBottom: "#831843",
      circuitLine: "rgba(253, 224, 71, 0.3)",
      orbitalStructure: "rgba(148, 163, 184, 0.35)",
      orbitalAccent: "rgba(253, 224, 71, 0.4)",
      platformTop: "#FDF4FF",
      platformBody: "#2E1065",
      platformTrim: "#FDE047",
      platformBorder: "#A855F7"
    },
    platforms,
    orbs,
    hazards: [],
    enemies: [],
    hints: [],
    hardware: [],
    goal: { x: -400, y: G, w: 10, h: 10 }
  };
})();

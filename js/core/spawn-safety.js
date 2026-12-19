"use strict";
/* Seguridad de aparición de enemigos y auditoría de geometría de los niveles.

   SpawnSafety.apply(engine)  — se llama en GameEngine.loadLevel justo después de instanciar los
     enemigos. Para cada enemigo:
       1. Si su hitbox inicial se solapa con el interior de un bloque sólido estático, lo recoloca
          sobre la cara superior de ese bloque (platform.y − enemy.h); si es de techo, bajo su cara
          inferior. Repite hasta encontrar hueco libre (bloques apilados).
       2. Los enemigos terrestres que patrullan (crawler-01, kamikaze-circuit, spark-hopper, shield-beetle) ajustan su rango
          minX/maxX a la superficie continua sobre la que están (sin caerse por el borde ni
          meterse dentro de un pilar o una pared contigua).

   SpawnSafety.audit(levels) — informe para depuración (?debug=1&audit=1, ver js/ui/debug.js):
     · enemigos que nacerían dentro de un bloque (antes de la corrección automática);
     · superficies transitables con menos de AUDIT_HEADROOM px libres bajo un techo/plataforma;
     · patrullas cuyo rango se sale de la superficie donde están.
   No modifica nada: sólo describe. */

const SPAWN_SAFETY = {
  headroom: 140,          // margen vertical mínimo recomendado sobre una superficie transitable
  playerH: 44,            // altura de CosmoBot (COSMO_SIZE.h): huecos menores no son transitables
  minOverlapX: 24         // solape horizontal mínimo para considerar que un bloque "tapa" a otro
};

const SpawnSafety = (() => {
  const GROUND_PATROL = { "crawler-01": true, "kamikaze-circuit": true, "spark-hopper": true, "shield-beetle": true };
  const DYNAMIC_KINDS = { moving: true, fragile: true, beat: true, neon: true };

  /* Bloques estáticos que un enemigo no debe atravesar (paredes, pilares, suelos y repisas) */
  function isStaticBlock(p) {
    if (!p || p.mimic || p.active === false) return false;
    if (DYNAMIC_KINDS[p.kind]) return false;
    return p.w > 0 && p.h > 0;
  }

  /* Superficies donde un enemigo terrestre puede apoyarse de forma permanente */
  function isSupport(p) {
    return isStaticBlock(p) && p.kind !== "gate";
  }

  // Bloques de dimensiones distintas (8-BITS / HD) nunca coexisten: no se tapan entre sí
  function sameDim(a, b) {
    return !a.dim || !b.dim || a.dim === b.dim;
  }

  function overlaps(a, b, pad = 1) {
    return a.x + pad < b.x + b.w && a.x + a.w - pad > b.x && a.y + pad < b.y + b.h && a.y + a.h - pad > b.y;
  }

  /* Caja de colisión "de nacimiento": el Glitch-Mimic disfrazado flota 20 px sobre su base */
  function spawnBox(en) {
    if (en.type === "glitch-mimic" && en.homeY != null) {
      return { x: en.x, y: en.y, w: en.w, h: Math.max(en.h, en.homeY - en.y), dim: en.dim };
    }
    return { x: en.x, y: en.y, w: en.w, h: en.h, dim: en.dim };
  }

  function firstBlockHit(box, blocks) {
    for (const p of blocks) if (sameDim(box, p) && overlaps(box, p)) return p;
    return null;
  }

  function shiftEnemy(en, dy) {
    en.y += dy;
    if (en.baseY != null) en.baseY += dy;
    if (en.homeY != null) en.homeY += dy;
    if (en.fakePlat) en.fakePlat.y += dy;
  }

  /* 1. Saca al enemigo del interior de los bloques. Devuelve el desplazamiento aplicado (0 = ya estaba bien). */
  function resolveEmbedded(en, blocks) {
    const ceiling = en.mount === "ceiling";
    let moved = 0;
    for (let guard = 0; guard < 10; guard++) {
      const box = spawnBox(en);
      const hit = firstBlockHit(box, blocks);
      if (!hit) return moved;
      // Sobre la cara superior (o bajo la inferior si cuelga del techo)
      const dy = ceiling ? hit.y + hit.h - box.y : hit.y - (box.y + box.h);
      shiftEnemy(en, dy);
      moved += dy;
    }
    return moved;
  }

  /* Superficie continua bajo los pies: une bloques contiguos a la misma altura y recorta en paredes */
  function supportSpan(en, blocks) {
    const feet = en.y + en.h;
    const cx = en.x + en.w / 2;
    const tops = blocks.filter((p) => isSupport(p) && sameDim(en, p) && Math.abs(p.y - feet) <= 2);
    let base = tops.find((p) => cx >= p.x && cx <= p.x + p.w);
    if (!base) return null;
    let left = base.x;
    let right = base.x + base.w;
    for (let grown = true; grown; ) {
      grown = false;
      for (const p of tops) {
        if (p.x <= right + 4 && p.x + p.w > right) { right = p.x + p.w; grown = true; }
        if (p.x + p.w >= left - 4 && p.x < left) { left = p.x; grown = true; }
      }
    }
    // Paredes / pilares que se alzan sobre esa superficie dentro del rango
    for (const p of blocks) {
      if (!sameDim(en, p) || p.kind === "gate") continue;
      if (!(p.y < feet - 1 && p.y + p.h > feet - en.h)) continue;
      if (p.x + p.w <= left || p.x >= right) continue;
      if (p.x + p.w / 2 < cx) left = Math.max(left, p.x + p.w);
      else right = Math.min(right, p.x);
    }
    return right - left >= en.w ? { left, right } : null;
  }

  /* 2. Ajusta el rango de patrulla al tramo real de la superficie */
  function clampPatrol(en, blocks) {
    if (!GROUND_PATROL[en.type]) return false;
    const span = supportSpan(en, blocks);
    if (!span) return false;
    const before = `${en.minX}|${en.maxX}`;
    if (en.type === "crawler-01") {
      // Crawler: minX / maxX son la x izquierda permitida (maxX ya descuenta su anchura)
      en.minX = Math.max(en.minX, span.left);
      en.maxX = Math.min(en.maxX, span.right - en.w);
      if (en.maxX < en.minX) en.minX = en.maxX = clamp(en.x, span.left, span.right - en.w);
      en.x = clamp(en.x, en.minX, en.maxX);
    } else {
      // Kamikaze: minX / maxX son los bordes izquierdo y derecho de su cuerpo
      en.minX = Math.max(en.minX, span.left);
      en.maxX = Math.min(en.maxX, span.right);
      if (en.maxX - en.minX < en.w) {
        en.minX = span.left;
        en.maxX = span.right;
      }
      en.x = clamp(en.x, en.minX, en.maxX - en.w);
    }
    return before !== `${en.minX}|${en.maxX}`;
  }

  function staticBlocks(platforms) {
    return platforms.filter(isStaticBlock);
  }

  return {
    apply(engine) {
      const blocks = staticBlocks(engine.platforms || []);
      const report = [];
      for (const en of engine.enemies || []) {
        if (!en || en.w == null || en.h == null) continue;
        const dy = resolveEmbedded(en, blocks);
        if (dy) report.push({ type: en.type, x: Math.round(en.x), dy: Math.round(dy) });
        clampPatrol(en, blocks);
      }
      if (report.length && engine.debug) {
        console.warn(`[SpawnSafety] ${engine.level && engine.level.name}: ${report.length} enemigo(s) recolocado(s)`, report);
      }
      return report;
    },

    /* Auditoría estática de todos los niveles (no toca los datos originales) */
    audit(levels) {
      const out = [];
      for (const level of levels) {
        if (!level || !level.platforms) continue;
        const tag = `S${String(level.id).padStart(2, "0")}`;
        const plats = createPlatformsForLevel(level);
        const enemies = (level.enemies || []).map((cfg) => {
          const en = createEnemyFromConfig(cfg);
          if (cfg.dim) en.dim = cfg.dim;
          if (en.fakePlat) plats.push(en.fakePlat);
          return en;
        });
        const blocks = staticBlocks(plats);

        for (const en of enemies) {
          const x0 = Math.round(en.x);
          const y0 = Math.round(en.y + en.h);
          const dy = resolveEmbedded(en, blocks);
          if (dy) out.push({ level: tag, kind: "enemy-embedded", msg: `${en.type} en (${x0}, ${y0}) dentro de un bloque → y ${Math.round(en.y + en.h)}` });
          const range = `${Math.round(en.minX)}-${Math.round(en.maxX)}`;
          if (clampPatrol(en, blocks)) out.push({ level: tag, kind: "patrol-clamped", msg: `${en.type} x≈${x0}: patrulla ${range} → ${Math.round(en.minX)}-${Math.round(en.maxX)}` });
        }

        // Margen vertical sobre cada superficie transitable
        const standable = plats.filter((p) => p.kind !== "gate" && p.w >= 60 && p.y > 60 && !p.noVolume);
        for (const s of standable) {
          for (const c of plats) {
            if (c === s || !sameDim(s, c) || c.kind === "moving" || c.mimic) continue;
            const bottom = c.y + c.h;
            const gap = s.y - bottom;
            if (gap < SPAWN_SAFETY.playerH || gap >= SPAWN_SAFETY.headroom) continue;
            const ov = Math.min(s.x + s.w, c.x + c.w) - Math.max(s.x, c.x);
            if (ov < SPAWN_SAFETY.minOverlapX) continue;
            out.push({ level: tag, kind: "headroom", msg: `superficie (${s.x}, ${s.y}, w${s.w}${s.kind !== "solid" ? " " + s.kind : ""}) → ${gap}px bajo (${c.x}, ${c.y}, w${c.w}, h${c.h}${c.kind !== "solid" ? " " + c.kind : ""})` });
          }
        }
      }
      return out;
    }
  };
})();

"use strict";
/* Panel de Modos Extra, Récords y Logros (menú principal).

   · Modos: Contrarreloj (cualquier sector completado, contra tu fantasma), Reto Diario
     (sector + modificador del día) y Maratón de Jefes (actos finales de los sectores con jefe).
   · Récords: rango, mejor tiempo, veces completado y hardware de cada sector.
   · Logros: los obtenidos y los que faltan, con su recompensa.
   · Puzles: galería de Holo-Puzles formados con las piezas de hardware (js/core/puzzles.js). */

function initExtrasOverlay(engine) {
  const $ = (id) => document.getElementById(id);
  const overlay = $("extrasOverlay");
  const body = $("extrasBody");
  const tabs = $("extrasTabs");
  const title = $("extrasTitle");
  if (!overlay || !body) return null;
  let tab = "modes";

  const TITLES = { modes: "⏱ Modos Extra", records: "📊 Récords", achievements: "🏆 Logros", puzzles: "🧩 Holo-Puzles" };

  function card(cls, html, btnText, btnCls, disabled, onClick) {
    const c = document.createElement("div");
    c.className = `shop-card ${cls || ""}`;
    const top = document.createElement("div");
    top.innerHTML = html;
    c.appendChild(top);
    if (btnText) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `shop-action-btn ${btnCls || ""}`;
      b.textContent = btnText;
      b.disabled = Boolean(disabled);
      b.addEventListener("click", onClick);
      c.appendChild(b);
    }
    return c;
  }

  function start(fn) {
    api.close();
    engine.sound.initContext();
    fn();
  }

  function renderModes() {
    const save = engine.saveData;
    // Reto diario
    const daily = RunModes.dailyInfo(save);
    const mod = DAILY_MODIFIERS[daily.modifier];
    const lv = LEVELS[daily.levelIndex];
    const best = save.daily.best[daily.key];
    body.appendChild(card("mode-card",
      `<div class="shop-card-title"><span>📅 Reto Diario · ${daily.key}</span><span class="shop-card-level">${daily.done ? "✓ COBRADO" : "+◈ " + Math.min(300, 150 + 25 * save.daily.streak)}</span></div>
       <p class="shop-card-desc">Sector <b>${Progression.tag(daily.levelIndex)} · ${lv.shortName}</b> con el modificador <b style="color:${mod.color}">${mod.name}</b>: ${mod.desc}</p>
       <p class="shop-card-desc">Racha: <b>${save.daily.streak}</b> día(s)${best ? ` · Mejor tiempo de hoy: <b>${formatTime(best)}</b>` : ""} · Sin consumibles. Cambia cada día a medianoche.</p>`,
      daily.done ? "↻ Jugar otra vez" : "▶ Jugar el reto", "buy", false, () => start(() => RunModes.daily(engine))));

    // Maratón de jefes
    const stages = RunModes.bossStages(save);
    body.appendChild(card("mode-card",
      `<div class="shop-card-title"><span>👹 Maratón de Jefes</span><span class="shop-card-level">${save.bossRushBest ? "RÉCORD " + formatTime(save.bossRushBest) : "SIN RÉCORD"}</span></div>
       <p class="shop-card-desc">Los actos finales de los sectores con jefe, seguidos y con los núcleos que te queden. ${stages.length ? `Jefes disponibles: <b>${stages.map((i) => Progression.tag(i)).join(" → ")}</b>.` : "Derrota primero a un jefe en la campaña (S15 o S20)."}</p>`,
      stages.length ? "▶ Empezar maratón" : "🔒 Bloqueado", "buy", !stages.length, () => start(() => RunModes.bossRush(engine))));

    // Contrarreloj
    const head = document.createElement("div");
    head.className = "extras-section";
    head.innerHTML = `<b>⏱ Contrarreloj</b><small>Repite un sector completado contra tu fantasma (la silueta violeta de tu mejor tiempo). Sin consumibles.</small>`;
    body.appendChild(head);
    let any = false;
    LEVELS.forEach((level, i) => {
      if (!Progression.isCompleted(save, i)) return;
      any = true;
      const rec = Records.get(save, level);
      const ghost = rec && rec.time ? "👻" : "";
      body.appendChild(card("ta-card",
        `<div class="shop-card-title"><span>${Progression.tag(i)} · ${level.shortName}</span><span class="shop-card-level" style="color:${RANK_COLORS[rec && rec.rank] || "#94A3B8"}">${rec && rec.rank ? rec.rank : "–"}</span></div>
         <p class="shop-card-desc">Mejor: <b>${rec && rec.time ? formatTime(rec.time) : "—"}</b> ${ghost} · Ref. ${formatTime(Records.parTime(level))}</p>`,
        "▶ Correr", "", false, () => start(() => RunModes.timeAttack(engine, i))));
    });
    if (!any) {
      const p = document.createElement("p");
      p.className = "set-note";
      p.textContent = "Completa un sector en la campaña para correrlo contrarreloj.";
      body.appendChild(p);
    }
  }

  function renderRecords() {
    const save = engine.saveData;
    const s = save.stats;
    body.appendChild(card("stats-card",
      `<div class="shop-card-title"><span>📈 Estadísticas</span><span class="shop-card-level">${Math.round(s.playTime / 60)} min</span></div>
       <p class="shop-card-desc">Sectores completados: <b>${s.clears}</b> · Caídas del sistema: <b>${s.deaths}</b> · Enemigos: <b>${s.kills}</b> · Pisotones: <b>${s.stomps}</b><br>
       Data-Bits ganados: <b>◈ ${Math.floor(s.bits)}</b> · Súper ataques: <b>${s.supers}</b> · Giga: <b>${s.giga}</b> · Hardware: <b>${countHardware(save)}/${totalHardware()}</b><br>
       Rangos S: <b>${Records.countRank(save, "S")}</b> · A: <b>${Records.countRank(save, "A")}</b></p>`));
    const table = document.createElement("div");
    table.className = "records-table";
    table.innerHTML = `<div class="rt-row rt-head"><span>Sector</span><span>Rango</span><span>Mejor tiempo</span><span>Veces</span><span>HW</span></div>`;
    LEVELS.forEach((level, i) => {
      const rec = Records.get(save, level);
      const open = Progression.isUnlocked(save, i);
      const r = document.createElement("div");
      r.className = "rt-row" + (open ? "" : " locked");
      const hwTotal = level.hardware ? level.hardware.length : 0;
      const owned = ((save.hardware || {})[String(level.id)] || []).length;
      r.innerHTML = `<span>${Progression.tag(i)} · ${open || !level.secret ? level.shortName : "???"}</span>
        <span style="color:${RANK_COLORS[rec && rec.rank] || "#64748B"};font-weight:900">${rec && rec.rank ? rec.rank : "–"}</span>
        <span>${rec && rec.time ? formatTime(rec.time) : "—"}${rec && rec.noHit ? " 🛡" : ""}</span>
        <span>${rec ? rec.clears : 0}</span>
        <span>${hwTotal ? `${owned}/${hwTotal}` : "–"}</span>`;
      table.appendChild(r);
    });
    body.appendChild(table);
  }

  function renderAchievements() {
    const save = engine.saveData;
    const head = document.createElement("div");
    head.className = "extras-section";
    const next = HardwareRewards.next(save);
    head.innerHTML = `<b>${Achievements.count(save)} / ${ACHIEVEMENTS.length} logros</b><small>${next ? `Próximo hito de hardware: ${next.count} piezas (tienes ${countHardware(save)}) → ${next.label}` : "Todos los hitos de hardware cobrados"}</small>`;
    body.appendChild(head);
    for (const a of ACHIEVEMENTS) {
      const got = Achievements.has(save, a.id);
      const when = got ? new Date(save.achievements[a.id]).toLocaleDateString() : "";
      body.appendChild(card(got ? "ach-card got" : "ach-card",
        `<div class="shop-card-title"><span>${a.icon} ${a.name}</span><span class="shop-card-level">${got ? "✓ " + when : "BLOQUEADO"}</span></div>
         <p class="shop-card-desc">${a.desc}</p>`));
    }
  }

  /* Galería de Holo-Puzles: cada pieza de hardware de S06-S50 rellena un hueco */
  function renderPuzzles() {
    const save = engine.saveData;
    Puzzles.claimRewards(engine); // guardados antiguos: cobra los puzles ya completos
    const done = Puzzles.completedCount(save);
    const head = document.createElement("div");
    head.className = "extras-section";
    head.innerHTML = `<b>${done} / ${PUZZLES.length} puzles completos · ${countHardware(save)} / ${totalHardware()} piezas</b><small>Las piezas de hardware (microchip, stick y memoria) que encuentras escondidas en los sectores S06-S50 son piezas de puzle. Cada sector rellena una fila: completa las 9 piezas para revelar la ilustración y cobrar su recompensa. Completa los ${PUZZLES.length} para cobrar el <b>Gran Mural</b> (◈ ${PUZZLE_MURAL_REWARD})${(save.puzzleRewards || []).includes(PUZZLE_MURAL_ID) ? " ✓" : ""}.</small>`;
    body.appendChild(head);
    for (const pz of PUZZLES) {
      const have = Puzzles.count(save, pz);
      const complete = have >= Puzzles.total();
      const claimed = (save.puzzleRewards || []).includes(pz.id);
      const c = document.createElement("div");
      c.className = `shop-card puzzle-card${complete ? " done" : ""}`;
      c.style.setProperty("--pz", pz.color);
      const cv = document.createElement("canvas");
      cv.className = "puzzle-board";
      cv.width = cv.height = 300;
      cv.setAttribute("role", "img");
      cv.setAttribute("aria-label", `${pz.name}: ${have} de ${Puzzles.total()} piezas`);
      Puzzles.drawBoard(cv.getContext("2d"), pz, save, 300);
      const info = document.createElement("div");
      const tags = pz.sectors.map((id) => `S${String(id).padStart(2, "0")}`).join(" · ");
      info.innerHTML = `<div class="shop-card-title"><span>${complete ? "🎨" : "🧩"} ${pz.name} <em class="pz-kana">${pz.kana}</em></span><span class="shop-card-level">${have} / ${Puzzles.total()}</span></div>
        <p class="shop-card-desc">Piezas en <b>${tags}</b> · Recompensa: <b>◈ ${pz.reward}</b>${claimed ? " ✓ cobrada" : ""}</p>`;
      c.appendChild(cv);
      c.appendChild(info);
      body.appendChild(c);
    }
  }

  function render() {
    body.innerHTML = "";
    body.scrollTop = 0;
    if (title) title.textContent = TITLES[tab];
    if (tabs) for (const b of tabs.children) b.classList.toggle("active", b.dataset.tab === tab);
    if (tab === "modes") renderModes();
    else if (tab === "records") renderRecords();
    else if (tab === "puzzles") renderPuzzles();
    else renderAchievements();
  }

  if (tabs) {
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      tab = b.dataset.tab;
      render();
    });
  }

  const api = {
    open(which) {
      engine.sound.initContext();
      if (which) tab = which;
      render();
      overlay.classList.add("visible");
    },
    close() {
      overlay.classList.remove("visible");
    },
    isOpen() {
      return overlay.classList.contains("visible");
    }
  };

  const bind = (id, which) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => api.open(which));
  };
  bind("btnOpenExtras", "modes");
  bind("btnOpenAchievements", "achievements");
  bind("btnOpenPuzzles", "puzzles");
  const close = $("btnCloseExtras");
  if (close) close.addEventListener("click", () => api.close());
  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.code !== "Escape" || !api.isOpen()) return;
    api.close();
    e.preventDefault();
  });

  window.CosmoExtras = api;
  return api;
}

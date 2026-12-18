"use strict";
/* Informe del validador de niveles (js/core/level-validator.js).

   · index.html?validate=1 : valida todos los sectores (uno por fotograma, sin congelar la página),
     escribe las líneas "VALIDATE …" en la consola y abre un panel con el resultado. Al terminar
     deja <body data-validate="done:E errors W warnings"> para las pruebas headless.
   · Con ?debug=1, F10 valida el sector actual y pinta sobre el mundo las superficies alcanzables
     (verde), las inalcanzables (rojo), las trampas (naranja) y los objetos no alcanzados. */

const ValidatorReport = (() => {
  let panel = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  }

  function ensurePanel() {
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "validatorReport";
    panel.style.cssText = [
      "position:fixed", "inset:4%", "z-index:9999", "overflow:auto", "padding:18px 22px",
      "background:rgba(2,6,23,0.96)", "color:#E2E8F0", "font:13px/1.45 Consolas,monospace",
      "border:2px solid #00F0FF", "border-radius:12px", "box-shadow:0 0 40px rgba(0,240,255,0.35)"
    ].join(";");
    document.body.appendChild(panel);
    return panel;
  }

  function close() {
    if (panel) panel.remove();
    panel = null;
  }

  function render(reports, progress) {
    const p = ensurePanel();
    const fmt = LevelValidator.format(reports);
    const rows = reports.map((r) => {
      const color = r.errors.length ? "#F87171" : r.warnings.length ? "#FBBF24" : "#4ADE80";
      const icon = r.errors.length ? "✗" : r.warnings.length ? "⚠" : "✓";
      const list = [
        ...r.errors.map((m) => `<li style="color:#FCA5A5">✗ ${esc(m)}</li>`),
        ...r.warnings.map((m) => `<li style="color:#FDE68A">⚠ ${esc(m)}</li>`),
        ...r.infos.map((m) => `<li style="color:#94A3B8">· ${esc(m)}</li>`)
      ].join("");
      return `<details ${r.errors.length ? "open" : ""} style="margin:4px 0;border-left:4px solid ${color};padding-left:10px">
        <summary style="cursor:pointer"><b style="color:${color}">${icon} ${esc(r.tag)}</b> ${esc(r.name)}
        <span style="color:#94A3B8">· ${r.errors.length} errores · ${r.warnings.length} avisos${r.simulated ? " · simulado" : ""}</span></summary>
        <ul style="margin:4px 0 8px 0;padding-left:18px">${list || "<li>sin observaciones</li>"}</ul></details>`;
    }).join("");
    p.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <h2 style="margin:0;color:#00F0FF;font:900 20px 'Segoe UI',sans-serif">VALIDADOR DE NIVELES</h2>
        <button id="validatorClose" style="font:700 14px 'Segoe UI';padding:6px 14px;border-radius:8px;border:0;background:#00F0FF;color:#020617;cursor:pointer">Cerrar ✕</button>
      </div>
      <p style="margin:6px 0 12px 0">${progress ? esc(progress) + " · " : ""}<b style="color:${fmt.errors ? "#F87171" : "#4ADE80"}">${fmt.errors} errores</b> · <b style="color:#FBBF24">${fmt.warnings} avisos</b>
      <br><span style="color:#94A3B8">Simulación con la física base de CosmoBot (sin mejoras de la Armería). Los modos con física especial sólo reciben la comprobación estructural.</span></p>
      ${rows}`;
    p.querySelector("#validatorClose").onclick = close;
  }

  /* Valida todo sin bloquear: un sector por tick */
  function runAll() {
    const targets = [...LEVELS];
    if (typeof HUB_LEVEL !== "undefined") targets.push(HUB_LEVEL);
    const reports = [];
    let i = 0;
    document.body.dataset.validate = "running";
    const tick = () => {
      if (i < targets.length) {
        reports.push(LevelValidator.validate(targets[i]));
        i++;
        render(reports, `Validando ${i}/${targets.length}…`);
        setTimeout(tick, 0);
        return;
      }
      reports.push(LevelValidator.crossChecks());
      render(reports, "Terminado");
      const fmt = LevelValidator.format(reports);
      console.log(fmt.lines.join("\n"));
      document.body.dataset.validate = `done:${fmt.errors} errors ${fmt.warnings} warnings`;
    };
    setTimeout(tick, 50);
  }

  /* Superposición en el mundo (modo debug, tecla F10) */
  function drawOverlay(ctx, camX, report) {
    const reach = report && report.reach;
    if (!reach) return;
    const PW = LEVEL_VALIDATOR.playerW;
    ctx.save();
    ctx.lineWidth = 3;
    for (const s of reach.segs) {
      const ok = reach.reached.has(s.id);
      const trap = ok && !reach.toGoal.has(s.id) && !reach.canDie.has(s.id) && !s.group;
      ctx.strokeStyle = !ok ? "rgba(248,113,113,0.9)" : trap ? "rgba(251,146,60,0.95)" : "rgba(74,222,128,0.9)";
      ctx.beginPath();
      ctx.moveTo(s.x0 - camX, s.y - 2);
      ctx.lineTo(s.x1 + PW - camX, s.y - 2);
      ctx.stroke();
    }
    for (const it of reach.items) {
      if (it.w > 1e4) continue;
      ctx.strokeStyle = it.reached ? "rgba(74,222,128,0.9)" : "rgba(248,113,113,1)";
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(it.x - camX, it.y, it.w, it.h);
    }
    ctx.restore();
  }

  return { runAll, render, close, drawOverlay };
})();

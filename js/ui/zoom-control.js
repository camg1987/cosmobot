"use strict";
/* Barra de zoom sobre CosmoBot.
   - Botón lupa: abre / cierra el panel (se pliega solo tras unos segundos sin uso).
   - Pista vertical arrastrable con dedo o ratón (Pointer Events), botones + / − con
     repetición al mantener pulsado, rueda del ratón y botón "1×" para reiniciar.
   - El valor se guarda en la partida (saveData.cameraZoom) vía engine.setUserZoom. */

function initZoomControl(engine, canvas) {
  const widget = document.getElementById("zoomWidget");
  const toggle = document.getElementById("zoomToggle");
  const track = document.getElementById("zoomTrack");
  const bubble = document.getElementById("zoomBubble");
  const valueLabel = document.getElementById("zoomValue");
  const btnIn = document.getElementById("zoomInBtn");
  const btnOut = document.getElementById("zoomOutBtn");
  const btnReset = document.getElementById("zoomResetBtn");
  if (!widget || !toggle || !track) return;

  const range = USER_ZOOM.max - USER_ZOOM.min;
  const AUTO_CLOSE_MS = 3500;
  let autoCloseTimer = null;
  let flashTimer = null;
  let dragging = false;

  const format = (z) => `${z.toFixed(1)}×`;

  function render(z) {
    const ratio = clamp((z - USER_ZOOM.min) / range, 0, 1);
    // El CSS coloca relleno y tirador con esta variable (vale para barra vertical u horizontal)
    track.style.setProperty("--zoom-ratio", ratio.toFixed(4));
    valueLabel.textContent = format(z);
    bubble.textContent = format(z);
    track.setAttribute("aria-valuenow", z.toFixed(2));
    track.setAttribute("aria-valuetext", format(z));
    widget.classList.toggle("zoomed", z > USER_ZOOM.min + 0.001);
  }

  // Devuelve el foco al juego para que el teclado siga controlando a CosmoBot
  function refocusGame() {
    if (canvas && canvas.focus) canvas.focus({ preventScroll: true });
  }

  function scheduleAutoClose() {
    clearTimeout(autoCloseTimer);
    autoCloseTimer = setTimeout(() => {
      if (!dragging) setOpen(false);
    }, AUTO_CLOSE_MS);
  }

  function setOpen(open) {
    widget.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) scheduleAutoClose();
    else clearTimeout(autoCloseTimer);
  }

  // Muestra la burbuja un momento al cambiar con botones / rueda / teclado
  function flashBubble() {
    widget.classList.add("flash");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => widget.classList.remove("flash"), 650);
  }

  function stepZoom(dir) {
    engine.setUserZoom(engine.userZoom + dir * USER_ZOOM.step);
    flashBubble();
    scheduleAutoClose();
  }

  function zoomFromPointer(e, persist) {
    const rect = track.getBoundingClientRect();
    // En pantallas bajas la barra es horizontal (ver @media en styles.css)
    const horizontal = rect.width > rect.height;
    const ratio = horizontal
      ? clamp((e.clientX - rect.left) / rect.width, 0, 1)
      : clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    engine.setUserZoom(USER_ZOOM.min + ratio * range, persist);
  }

  // Ejecuta onDown al pulsar (sin robar el foco al canvas ni generar clics fantasma)
  function onPress(el, onDown) {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      engine.sound.initContext();
      onDown(e);
      refocusGame();
    });
  }

  // + / − : un paso al tocar y repetición si se mantiene pulsado
  function bindRepeat(el, dir) {
    let delay = null;
    let repeat = null;
    const stop = () => {
      clearTimeout(delay);
      clearInterval(repeat);
      el.classList.remove("pressed");
    };
    onPress(el, () => {
      stop();
      el.classList.add("pressed");
      stepZoom(dir);
      delay = setTimeout(() => {
        repeat = setInterval(() => stepZoom(dir), 110);
      }, 380);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => el.addEventListener(type, stop));
  }

  onPress(toggle, () => setOpen(!widget.classList.contains("open")));
  bindRepeat(btnIn, 1);
  bindRepeat(btnOut, -1);
  onPress(btnReset, () => {
    engine.setUserZoom(USER_ZOOM.min);
    flashBubble();
    scheduleAutoClose();
  });

  // Arrastre sobre la pista
  track.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    track.classList.add("dragging");
    if (track.setPointerCapture) track.setPointerCapture(e.pointerId);
    clearTimeout(autoCloseTimer);
    zoomFromPointer(e, false);
  });
  track.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    e.preventDefault();
    zoomFromPointer(e, false);
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove("dragging");
    if (track.releasePointerCapture && track.hasPointerCapture && track.hasPointerCapture(e.pointerId)) {
      track.releasePointerCapture(e.pointerId);
    }
    engine.setUserZoom(engine.userZoom, true); // guardar al soltar
    scheduleAutoClose();
    refocusGame();
  };
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);

  // Rueda del ratón sobre el control
  widget.addEventListener("wheel", (e) => {
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  // El motor avisa de cada cambio (también los del teclado: + / − / 0)
  engine.onZoomChanged = (z) => {
    render(z);
    if (!dragging && !widget.classList.contains("open")) flashBubble();
  };

  render(engine.userZoom);
}

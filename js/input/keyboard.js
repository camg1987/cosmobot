"use strict";
/* Teclado, ratón y botones de la barra superior (antes en engine.js). */

Object.assign(GameEngine.prototype, {
  /* Música on/off (tecla M y botón de la barra) */
  toggleMusicFromUI() {
    const on = this.sound.toggleMusic();
    const musicBtn = document.getElementById("musicBtn");
    if (musicBtn) {
      musicBtn.textContent = on ? "🎵 Música: ON" : "🎵 Música: OFF";
      musicBtn.classList.toggle("active", on);
    }
  },

  bindEvents() {
    window.addEventListener("keydown", (e) => {
      this.sound.initContext();
      const code = e.code;

      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
        e.preventDefault();
      }

      // En pausa (menú de pausa, ajustes, guía...) sólo funciona la música; los paneles gestionan sus teclas
      if (this.paused) {
        if (code === "KeyM") this.toggleMusicFromUI();
        return;
      }
      if (code === "KeyT" && this.tutorial.active) this.tutorial.skip();

      if (this.state === "level_intro" && (code === "Enter" || code === "Space")) {
        this.skipIntro();
        return;
      }

      if ((this.state === "completed" || this.state === "gameover") && (code === "Enter" || code === "Space")) {
        this.advanceOrReplay();
        return;
      }

      if (code === "KeyA" || code === "ArrowLeft") this.input.left = true;
      if (code === "KeyD" || code === "ArrowRight") this.input.right = true;
      if (code === "Space" || code === "KeyW" || code === "ArrowUp") {
        if (!this.input.jumpHeld) this.input.jumpJustPressed = true;
        this.input.jumpHeld = true;
      }
      if (code === "KeyJ" || code === "KeyZ") {
        this.input.shootHeld = true;
      }
      if (code === "KeyK" || code === "KeyX") {
        this.input.superJustPressed = true;
      }
      if (code === "KeyG" && !e.repeat) this.input.gigaJustPressed = true;
      // Fijación Magnética: engancha el objeto lanzable más cercano / lo dispara al blanco
      if (code === "KeyF" && !e.repeat) this.input.magnetJustPressed = true;
      // Dash / esquiva hacia donde se mueve (o mira) CosmoBot
      if ((code === "KeyQ" || code === "KeyL") && !e.repeat) {
        this.input.dashJustPressed = true;
        this.input.dashDir = this.input.left && !this.input.right ? -1 : this.input.right && !this.input.left ? 1 : 0;
      }
      if (code === "KeyS" || code === "ArrowDown") this.input.down = true;
      if (code === "KeyE" || code === "KeyC" || code === "ShiftLeft" || code === "ShiftRight") {
        if (!this.input.abilityHeld) this.input.abilityJustPressed = true;
        this.input.abilityHeld = true;
      }
      // Zoom con teclado: + / − (fila numérica o teclado numérico) y 0 para volver a 1×
      if (code === "Equal" || code === "NumpadAdd") this.setUserZoom(this.userZoom + USER_ZOOM.step);
      if (code === "Minus" || code === "NumpadSubtract") this.setUserZoom(this.userZoom - USER_ZOOM.step);
      if (code === "Digit0" || code === "Numpad0") this.setUserZoom(USER_ZOOM.min);
      if (code === "KeyR" &&(this.state === "playing" || this.state === "gameover")) {
        this.loadLevel(this.currentLevelIndex, false, true);
      }
      if (code === "KeyM") this.toggleMusicFromUI();
    });

    window.addEventListener("keyup", (e) => {
      const code = e.code;
      if (code === "KeyA" || code === "ArrowLeft") this.input.left = false;
      if (code === "KeyD" || code === "ArrowRight") this.input.right = false;
      if (code === "Space" || code === "KeyW" || code === "ArrowUp") {
        this.input.jumpHeld = false;
      }
      if (code === "KeyJ" || code === "KeyZ") {
        this.input.shootHeld = false;
      }
      if (code === "KeyS" || code === "ArrowDown") this.input.down = false;
      if (code === "KeyE" || code === "KeyC" || code === "ShiftLeft" || code === "ShiftRight") {
        this.input.abilityHeld = false;
      }
    });

    const closeMobileMenu = () => {
      const titleBar = document.getElementById("titleBar");
      if (titleBar) titleBar.classList.remove("menu-open");
    };

    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    this.canvas.addEventListener("touchstart", (e) => {
      this.sound.initContext();
      closeMobileMenu();
      this.skipIntro();
    }, { passive: true });

    this.canvas.addEventListener("mousedown", (e) => {
      this.sound.initContext();
      closeMobileMenu();
      if (this.state === "level_intro") {
        this.skipIntro();
        return;
      }
      if (this.state !== "playing") return;
      if (e.button === 0) {
        this.input.shootHeld = true;
      } else if (e.button === 2) {
        this.input.superJustPressed = true;
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) {
        this.input.shootHeld = false;
      }
    });

    const restartAction = () => {
      this.sound.initContext();
      if (window.CosmoPause) window.CosmoPause.close(true);
      this.loadLevel(this.currentLevelIndex);
      closeMobileMenu();
      this.canvas.focus();
    };

    const restartBtn = document.getElementById("restartBtn");
    if (restartBtn) restartBtn.addEventListener("click", restartAction);

    const mobileRestartBtn = document.getElementById("mobileRestartBtn");
    if (mobileRestartBtn) mobileRestartBtn.addEventListener("click", restartAction);

    const sfxBtn = document.getElementById("sfxBtn");
    if (sfxBtn) {
      sfxBtn.addEventListener("click", () => {
        const on = this.sound.toggleSfx();
        sfxBtn.textContent = on ? "🔊 SFX: ON" : "🔇 SFX: OFF";
        sfxBtn.classList.toggle("active", on);
        this.canvas.focus();
      });
    }

    const musicBtn = document.getElementById("musicBtn");
    if (musicBtn) {
      musicBtn.addEventListener("click", () => {
        const on = this.sound.toggleMusic();
        musicBtn.textContent = on ? "🎵 Música: ON" : "🎵 Música: OFF";
        musicBtn.classList.toggle("active", on);
        this.canvas.focus();
      });
    }

    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const titleBar = document.getElementById("titleBar");
    if (mobileMenuBtn && titleBar) {
      mobileMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.sound.initContext();
        titleBar.classList.toggle("menu-open");
      });
    }

    const fullscreenBtn = document.getElementById("fullscreenBtn");
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener("click", () => {
        this.sound.initContext();
        const root = document.documentElement;
        if (!document.fullscreenElement) {
          if (root.requestFullscreen) {
            root.requestFullscreen().then(() => {
              if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock("landscape").catch(() => {});
              }
            }).catch(() => {});
          }
        } else if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        closeMobileMenu();
        this.canvas.focus();
      });
    }
  }
});

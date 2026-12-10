"use strict";
/* Pantallas de interfaz del motor: menú, overlays y botones (antes en engine.js). */

Object.assign(GameEngine.prototype, {
  syncOverlayScreens() {
    const mainMenu = document.getElementById("mainMenuOverlay");
    const shop = document.getElementById("shopOverlay");
    const stageClear = document.getElementById("stageClearOverlay");
    const gameOver = document.getElementById("gameOverOverlay");

    if (mainMenu) mainMenu.classList.toggle("visible", this.state === "main_menu");
    if (shop) shop.classList.toggle("visible", this.state === "shop");
    if (stageClear) stageClear.classList.toggle("visible", this.state === "completed");
    if (gameOver) gameOver.classList.toggle("visible", this.state === "gameover");

    const inUi = ["main_menu", "shop", "completed", "gameover"].includes(this.state);
    document.body.classList.toggle("in-ui-screen", inUi);
  },

  refreshMenuUI() {
    const bitsText = `◈ ${this.saveData.dataBits}`;
    const menuBits = document.getElementById("menuBitsCount");
    const shopBits = document.getElementById("shopBitsCount");
    if (menuBits) menuBits.textContent = bitsText;
    if (shopBits) shopBits.textContent = bitsText;

    const critBtn = document.getElementById("btnToggleCritical");
    if (critBtn) {
      const active = this.saveData.criticalCoreMode;
      critBtn.classList.toggle("active", active);
      critBtn.textContent = active
        ? "💀 MODO 1 VIDA (NÚCLEO CRÍTICO): ON (×2 BITS)"
        : "💀 MODO 1 VIDA (NÚCLEO CRÍTICO): OFF";
    }
    // El botón táctil GIGA x5 sólo aparece con el Núcleo Giga-Transformación instalado
    document.body.classList.toggle("giga-owned", Boolean(this.saveData.gigaCoreOwned));
  },

  openMainMenu() {
    this.sound.setHoverActive(false);
    this.runMode = null;
    if (window.CosmoPause) window.CosmoPause.close(true); // cierra la pausa sin reanudar
    this.state = "main_menu";
    this.refreshMenuUI();
    this.syncOverlayScreens();
  },

  /* Sustituye la partida entera (importar código o reiniciar progreso) */
  replaceSave(data) {
    this.saveData = data;
    Progression.sync(this.saveData);
    SaveManager.save(this.saveData);
    this.userZoom = clamp(Number(data.cameraZoom) || 1, USER_ZOOM.min, USER_ZOOM.max);
    if (this.onZoomChanged) this.onZoomChanged(this.userZoom);
    this.applySettings();
    if (window.CosmoPause) window.CosmoPause.close(true);
    this.openMainMenu();
  },

  openShop(returnState = "main_menu") {
    this.shopReturnState = returnState;
    this.sound.setHoverActive(false);
    this.state = "shop";
    this.refreshMenuUI();
    this.renderShopItems();
    this.syncOverlayScreens();
  },

  bindUIEvents() {
    // El Hub es el único punto de entrada a los sectores (sin selector de niveles en el menú)
    const btnOpenShop = document.getElementById("btnOpenShop");
    if (btnOpenShop) {
      btnOpenShop.addEventListener("click", () => {
        this.sound.initContext();
        this.openShop("main_menu");
      });
    }

    const btnCloseShop = document.getElementById("btnCloseShop");
    if (btnCloseShop) {
      btnCloseShop.addEventListener("click", () => {
        this.sound.initContext();
        if (this.shopReturnState === "completed") {
          this.state = "completed";
          this.syncOverlayScreens();
        } else if (this.shopReturnState === "hub" && this.inHub) {
          // Cerrar la Armería del Hub devuelve a CosmoBot junto a la terminal
          this.player = new CosmoBotPlayer({ x: this.player.x, y: this.player.y }, this.getPlayerBuildConfig());
          this.state = "playing";
          this.syncOverlayScreens();
          this.canvas.focus();
        } else {
          this.openMainMenu();
        }
      });
    }

    const tabChassis = document.getElementById("tabChassisBtn");
    if (tabChassis) {
      tabChassis.addEventListener("click", () => {
        this.sound.initContext();
        this.shopTab = "chassis";
        this.renderShopItems();
      });
    }

    const tabWeapons = document.getElementById("tabWeaponsBtn");
    if (tabWeapons) {
      tabWeapons.addEventListener("click", () => {
        this.sound.initContext();
        this.shopTab = "weapons";
        this.renderShopItems();
      });
    }

    const tabItems = document.getElementById("tabItemsBtn");
    if (tabItems) {
      tabItems.addEventListener("click", () => {
        this.sound.initContext();
        this.shopTab = "items";
        this.renderShopItems();
      });
    }

    const btnCrit = document.getElementById("btnToggleCritical");
    if (btnCrit) {
      btnCrit.addEventListener("click", () => {
        this.sound.initContext();
        this.saveData.criticalCoreMode = !this.saveData.criticalCoreMode;
        SaveManager.save(this.saveData);
        this.refreshMenuUI();
      });
    }

    const btnNext = document.getElementById("btnNextLevel");
    if (btnNext) {
      btnNext.addEventListener("click", () => {
        this.sound.initContext();
        this.advanceOrReplay();
        this.canvas.focus();
      });
    }

    const btnClearShop = document.getElementById("btnClearShop");
    if (btnClearShop) {
      btnClearShop.addEventListener("click", () => {
        this.sound.initContext();
        this.openShop("completed");
      });
    }

    const btnClearMenu = document.getElementById("btnClearMenu");
    if (btnClearMenu) {
      btnClearMenu.addEventListener("click", () => {
        this.sound.initContext();
        this.openMainMenu();
      });
    }

    const btnRetry = document.getElementById("btnRetryLevel");
    if (btnRetry) {
      btnRetry.addEventListener("click", () => {
        this.sound.initContext();
        this.loadLevel(this.currentLevelIndex, false, true);
        this.canvas.focus();
      });
    }

    const btnGoShop = document.getElementById("btnGameOverShop");
    if (btnGoShop) {
      btnGoShop.addEventListener("click", () => {
        this.sound.initContext();
        this.openShop("main_menu");
      });
    }

    const btnGoMenu = document.getElementById("btnGameOverMenu");
    if (btnGoMenu) {
      btnGoMenu.addEventListener("click", () => {
        this.sound.initContext();
        this.openMainMenu();
      });
    }

    // Hub orbital: menú principal, sector completado y fin de partida
    for (const id of ["btnEnterHub", "btnClearHub", "btnGameOverHub"]) {
      const b = document.getElementById(id);
      if (b) b.addEventListener("click", () => this.enterHub("crt"));
    }

    const menuNavBtn = document.getElementById("menuNavBtn");
    if (menuNavBtn) {
      menuNavBtn.addEventListener("click", () => {
        this.sound.initContext();
        const titleBar = document.getElementById("titleBar");
        if (titleBar) titleBar.classList.remove("menu-open");
        this.openMainMenu();
      });
    }
  }
});

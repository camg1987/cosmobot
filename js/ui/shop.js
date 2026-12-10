"use strict";
/* Armería y mejoras (tienda) del motor (antes en engine.js).
   Pestañas: Chasis & Skins (vidas, propulsión, imán, Núcleo Giga, skins) · Armería (comprar,
   equipar y mejorar cada arma hasta Nv.3) · Consumibles (Escudo de Plasma y Célula Súper, que
   se gastan solos al empezar un sector si están armados). */

Object.assign(GameEngine.prototype, {
  /* Compra genérica: descuenta, guarda, suena y repinta */
  shopPurchase(cost, apply) {
    if (this.saveData.dataBits < cost) {
      this.sound.playShopError();
      Haptics.play("denied");
      return false;
    }
    this.saveData.dataBits -= cost;
    apply();
    SaveManager.save(this.saveData);
    this.sound.playShopBuy();
    Haptics.play("ui");
    this.refreshMenuUI();
    this.renderShopItems();
    return true;
  },

  upgradeCard(title, levelKey, costs, maxLabel, desc) {
    const upg = this.saveData.upgrades;
    const lvl = upg[levelKey];
    const cost = costs[lvl];
    return this.createShopCard({
      title,
      badge: maxLabel(lvl),
      desc,
      btnText: cost ? `Mejorar · ◈ ${cost}` : "MÁXIMO ALCANZADO",
      btnClass: cost ? "buy" : "equipped-btn",
      disabled: !cost || this.saveData.dataBits < cost,
      onClick: () => cost && this.shopPurchase(cost, () => { upg[levelKey] += 1; })
    });
  },

  renderShopItems() {
    const body = document.getElementById("shopBody");
    if (!body) return;
    for (const [id, tab] of [["tabChassisBtn", "chassis"], ["tabWeaponsBtn", "weapons"], ["tabItemsBtn", "items"]]) {
      const b = document.getElementById(id);
      if (b) b.classList.toggle("active", this.shopTab === tab);
    }
    body.innerHTML = "";
    const save = this.saveData;

    if (this.shopTab === "chassis") {
      body.appendChild(this.upgradeCard("Núcleos de Vida Extra", "maxLivesLevel", UPGRADE_COSTS.maxLives,
        (l) => `Nv. ${l}/2 (${3 + l} Vidas)`, "Aumenta permanentemente la integridad máxima de CosmoBot en modo normal."));
      body.appendChild(this.upgradeCard("Batería de Propulsión", "hoverLevel", UPGRADE_COSTS.hover,
        (l) => `Nv. ${l}/3 (+${l * 25}%)`, "Amplía la duración del Láser Plantar en el aire y acelera su recarga."));
      body.appendChild(this.upgradeCard("Imán de Data-Bits", "magnetLevel", UPGRADE_COSTS.magnet,
        (l) => `Nv. ${l}/2`, "Atrae automáticamente los orbes de datos hacia CosmoBot desde mayor distancia."));

      // Núcleo Giga-Transformación (mejora avanzada: habilidad definitiva, 1 uso por nivel)
      const gigaOwned = save.gigaCoreOwned;
      const gigaCost = GIGA_CORE_ITEM.cost;
      body.appendChild(this.createShopCard({
        title: GIGA_CORE_ITEM.name,
        badge: gigaOwned ? "INSTALADO" : "MEJORA AVANZADA",
        desc: `Tecla <b>G</b> o botón <b>巨</b>: CosmoBot se transforma en Giga-CosmoBot durante ${GIGA_MODE.duration} s. ` +
          `Daño ×${GIGA_MODE.damageMul} en disparos, Súper, láser plantar y embestidas, súper-armadura (sin daño ni retroceso; ` +
          "sólo el vacío es letal) y tamaño ×1.45. 1 uso por nivel: se recarga al reiniciar o cambiar de sector.",
        equipped: gigaOwned,
        btnText: gigaOwned ? "✓ Instalado" : `Comprar · ◈ ${gigaCost}`,
        btnClass: gigaOwned ? "equipped-btn" : "buy",
        disabled: gigaOwned || save.dataBits < gigaCost,
        onClick: () => !gigaOwned && this.shopPurchase(gigaCost, () => { save.gigaCoreOwned = true; })
      }));

      // Skins de chasis (de serie, de compra o ligadas a logros / Modo 1 Vida)
      Object.values(SKINS).forEach((skin) => {
        const unlocked = save.unlockedSkins.includes(skin.id);
        const equipped = save.equippedSkin === skin.id;
        const u = skin.unlock;
        const buyable = !unlocked && u && u.type === "cost";
        let btnText = equipped ? "✓ Equipada" : unlocked ? "Equipar Skin" : buyable ? `Comprar · ◈ ${u.cost}` : `🔒 ${(u && u.label) || "Bloqueada"}`;
        body.appendChild(this.createShopCard({
          title: `Skin: ${skin.name}`,
          badge: equipped ? "EQUIPADA" : unlocked ? "DESBLOQUEADA" : buyable ? `◈ ${u.cost}` : "BLOQUEADA",
          desc: skin.desc,
          equipped,
          swatch: [skin.bodyTop, skin.visorGlow, skin.accent],
          btnText,
          btnClass: equipped ? "equipped-btn" : buyable ? "buy" : "",
          disabled: equipped || (!unlocked && !(buyable && save.dataBits >= u.cost)),
          onClick: () => {
            if (equipped) return;
            if (buyable) {
              this.shopPurchase(u.cost, () => {
                save.unlockedSkins.push(skin.id);
                save.equippedSkin = skin.id;
              });
              return;
            }
            if (!unlocked) return;
            save.equippedSkin = skin.id;
            SaveManager.save(save);
            this.sound.playShopBuy();
            this.renderShopItems();
          }
        }));
      });
    } else if (this.shopTab === "weapons") {
      Object.values(WEAPONS).forEach((wp) => {
        const unlocked = save.unlockedWeapons.includes(wp.id);
        const equipped = save.equippedWeapon === wp.id;
        const lvl = (save.weaponLevels || {})[wp.id] || 0;
        const stats = getWeaponStats(wp.id, lvl);
        const upCost = WEAPON_UPGRADE_COSTS[lvl];
        const statLine = `<br><small class="shop-stats">Daño ${stats.damage} · Recarga ${stats.cooldown.toFixed(2)} s · Disparos en pantalla ${stats.maxProjectiles}</small>`;
        const extra = [];
        if (unlocked) {
          extra.push({
            text: upCost ? `⬆ Nv.${lvl + 1} · ◈ ${upCost}` : "⬆ NIVEL MÁXIMO",
            cls: upCost ? "buy" : "equipped-btn",
            disabled: !upCost || save.dataBits < upCost,
            onClick: () => upCost && this.shopPurchase(upCost, () => {
              if (!save.weaponLevels) save.weaponLevels = {};
              save.weaponLevels[wp.id] = lvl + 1;
            })
          });
        }
        body.appendChild(this.createShopCard({
          title: wp.name,
          badge: `${equipped ? "EQUIPADA" : unlocked ? "EN ARMERÍA" : `◈ ${wp.cost}`}${unlocked ? ` · Nv.${lvl}/${WEAPON_MAX_LEVEL}` : ""}`,
          desc: wp.desc + statLine + (unlocked && lvl < WEAPON_MAX_LEVEL ? `<br><small class="shop-stats">Cada nivel: −8 % recarga, +velocidad y más disparos; el Nv.3 añade +1 de daño.</small>` : ""),
          equipped,
          btnText: equipped ? "✓ Equipada" : unlocked ? "Equipar Arma" : `Comprar · ◈ ${wp.cost}`,
          btnClass: equipped ? "equipped-btn" : unlocked ? "" : "buy",
          disabled: equipped || (!unlocked && save.dataBits < wp.cost),
          extra,
          onClick: () => {
            if (equipped) return;
            if (!unlocked) {
              this.shopPurchase(wp.cost, () => {
                save.unlockedWeapons.push(wp.id);
                save.equippedWeapon = wp.id;
              });
              return;
            }
            save.equippedWeapon = wp.id;
            SaveManager.save(save);
            this.sound.playShopBuy();
            this.renderShopItems();
          }
        }));
      });
    } else {
      // Consumibles
      Object.values(CONSUMABLES).forEach((it) => {
        const have = save.consumables[it.id] || 0;
        const armed = save.armedConsumables[it.id];
        const full = have >= it.max;
        body.appendChild(this.createShopCard({
          title: it.name,
          badge: `${have}/${it.max} en reserva`,
          desc: `${it.desc}<br><small class="shop-stats">Se gasta 1 al empezar un sector (no en el Hub, al reaparecer en una Holo-Bandera ni en los modos extra) mientras esté armado.</small>`,
          btnText: full ? "RESERVA LLENA" : `Comprar 1 · ◈ ${it.cost}`,
          btnClass: full ? "equipped-btn" : "buy",
          disabled: full || save.dataBits < it.cost,
          extra: [{
            text: armed ? "✓ Armado (uso automático)" : "Desarmado (no se usa)",
            cls: armed ? "equipped-btn" : "",
            disabled: false,
            onClick: () => {
              save.armedConsumables[it.id] = !armed;
              SaveManager.save(save);
              Haptics.play("ui");
              this.renderShopItems();
            }
          }],
          onClick: () => !full && this.shopPurchase(it.cost, () => { save.consumables[it.id] = have + 1; })
        }));
      });
    }
  },

  createShopCard({ title, badge, desc, btnText, btnClass, disabled, equipped, onClick, extra, swatch }) {
    const card = document.createElement("div");
    card.className = "shop-card" + (equipped ? " equipped" : "");

    const top = document.createElement("div");
    const sw = swatch ? `<span class="skin-swatch">${swatch.map((c) => `<i style="background:${c}"></i>`).join("")}</span>` : "";
    top.innerHTML = `
      <div class="shop-card-title">
        <span>${sw}${title}</span>
        <span class="shop-card-level">${badge}</span>
      </div>
      <p class="shop-card-desc" style="margin-top:6px;">${desc}</p>
    `;
    card.appendChild(top);

    const actions = document.createElement("div");
    actions.className = "shop-card-actions";
    const mk = (text, cls, dis, fn) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shop-action-btn" + (cls ? ` ${cls}` : "");
      btn.textContent = text;
      btn.disabled = Boolean(dis);
      btn.addEventListener("click", fn);
      actions.appendChild(btn);
    };
    mk(btnText, btnClass, disabled, onClick);
    for (const ex of extra || []) mk(ex.text, ex.cls, ex.disabled, ex.onClick);
    card.appendChild(actions);
    return card;
  }
});

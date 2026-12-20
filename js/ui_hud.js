/**
 * js/ui_hud.js
 * 35 phương thức đồng bộ DOM / HUD / Modal / Bảng Trang Bị / Nâng Cấp / Cổ Ngữ
 * tách khỏi js/main.js bằng mô hình Prototype Mixin (`window.BW2.UiHudMixin`).
 * Giữ nguyên 100% ID DOM, class CSS, hành vi hiển thị và tương thích save cũ.
 */
(function (global) {
  "use strict";
  global.BW2 = global.BW2 || {};

  const getShared = () => (global.BW2 && global.BW2.MAIN_SHARED) || {};

  global.BW2.UiHudMixin = {
    isCompactMobileHud() {
      return window.innerWidth <= 960 || (window.innerHeight <= 540 && window.innerWidth <= 980);
    },

    isLandscapeRailHud() {
      return window.innerHeight <= 540 && window.innerWidth <= 980 && window.innerWidth > window.innerHeight;
    },

    syncOrientationLock() {
      const helper = window.BW2OrientationLock;
      const shouldLock = helper
        ? helper.shouldLockPortrait(helper.readViewportMetrics(window))
        : false;
      const wasLocked = Boolean(this.orientationPaused);
      this.orientationPaused = shouldLock;
      if (document.body) {
        document.body.dataset.orientationLocked = shouldLock ? "true" : "false";
      }
      if (this.portraitLockOverlay) {
        this.portraitLockOverlay.classList.toggle("hidden", !shouldLock);
      }
      if (shouldLock && this.portraitLockStatus && !wasLocked) {
        this.portraitLockStatus.textContent = "";
      }
      if (wasLocked && !shouldLock) {
        this.lastTime = performance.now();
        this.resizeCanvas();
        if (this.camera) this.camera.clamp();
        this.syncTouchModeChip();
      }
      return shouldLock;
    },

    /** Đo kích thước thực tế của thanh HUD trên / thanh Nhân lực / thanh điều khiển dưới -> cập nhật CSS vars & vùng an toàn camera để KHÔNG BAO GIỜ bị đè giao diện */
    syncHudLayoutMetrics() {
      const vp = this.gameViewport;
      const landscapeRail = this.isLandscapeRailHud();
      const mobileWf = this.isMobileWorkforceLayout();
      const compactHud = this.isCompactMobileHud();
      if (this._lastMobileWorkforce !== mobileWf) {
        this._lastMobileWorkforce = mobileWf;
        if (mobileWf) {
          this.setWorkforceExpanded(false, false);
        } else {
          this.initWorkforceState();
        }
      }
      if (this._lastCompactMobileHud !== compactHud) {
        this._lastCompactMobileHud = compactHud;
        if (compactHud && this.dockTrayOpen) {
          this.setDockTrayOpen(false);
        }
      }
      if (vp) {
        vp.classList.toggle("is-landscape-rail", landscapeRail);
        const vpRect = vp.getBoundingClientRect();
        const topRect = this.hudTopBar ? this.hudTopBar.getBoundingClientRect() : null;
        const botRect = this.commandDock ? this.commandDock.getBoundingClientRect() : null;
        const wfRect = this.roleDock ? this.roleDock.getBoundingClientRect() : null;
        const topH = topRect && topRect.height > 0 ? Math.min(104, Math.ceil(topRect.bottom - vpRect.top)) : 52;
        const botH = landscapeRail
          ? (this.dockTrayOpen ? 56 : 16)
          : botRect && botRect.height > 0
          ? Math.min(130, Math.ceil(vpRect.bottom - botRect.top))
          : 64;
        const wfH = wfRect && wfRect.height > 0 ? Math.min(84, Math.ceil(wfRect.height)) : 40;
        const sig = `${topH}|${botH}|${wfH}|${landscapeRail ? 1 : 0}`;
        if (this._lastHudMetricSig !== sig) {
          this._lastHudMetricSig = sig;
          vp.style.setProperty("--hud-top-h", `${topH}px`);
          vp.style.setProperty("--hud-bottom-h", `${botH}px`);
          vp.style.setProperty("--wf-h", `${wfH}px`);
        }
      }

      if (this.camera) {
        const safe = this.getHudSafeInsets();
        const topInset = this.hudHidden ? 8 : safe.topSafe;
        const botInset = this.hudHidden ? 8 : safe.bottomSafe;
        this.camera.updateZoomBounds(topInset, botInset);
      }
    },

    /** Bật / Tắt chế độ Toàn Cảnh Sạch (Ẩn toàn bộ HUD để nhìn trọn toàn đảo không bị che) */
    setHudHidden(hidden) {
      this.hudHidden = Boolean(hidden);
      if (this.gameViewport) {
        this.gameViewport.classList.toggle("hud-hidden", this.hudHidden);
      }
      if (this.hudRestoreBar) {
        this.hudRestoreBar.classList.toggle("hidden", !this.hudHidden);
      }
      if (this.btnToggleHud) {
        this.btnToggleHud.classList.toggle("is-active", this.hudHidden);
      }
      if (this.hudHidden) {
        this.setSettingsOpen(false);
        this.setWorkforceExpanded(false);
        this.setResTagExpanded(false);
        this.setDockTrayOpen(false);
        this.closeBuildingUpgradePopup();
        this.closeBeastCommandPopup();
        this.setDirectingBeast(false);
      }
      this.syncHudLayoutMetrics();
    },

    getHudSafeInsets() {
      const shared = getShared();
      const CANVAS_W = shared.getCanvasW ? shared.getCanvasW() : 960;
      const CANVAS_H = shared.getCanvasH ? shared.getCanvasH() : 540;
      const rect = this.canvas ? this.canvas.getBoundingClientRect() : { width: 960, height: 540, top: 0, left: 0 };
      const scaleX = CANVAS_W / Math.max(1, rect.width);
      const scaleY = CANVAS_H / Math.max(1, rect.height);
      if (this.hudHidden) {
        return {
          topSafe: 14,
          leftTopSafe: 14,
          rightTopSafe: 14,
          bottomSafe: 14,
          rightSafe: 14,
          mindVisible: false,
          cssW: rect.width,
          cssH: rect.height,
        };
      }
      const landscapeRail = this.isLandscapeRailHud();
      const topRect = this.hudTopBar ? this.hudTopBar.getBoundingClientRect() : null;
      const roleRect = this.roleDock ? this.roleDock.getBoundingClientRect() : null;
      const dockRect = this.commandDock ? this.commandDock.getBoundingClientRect() : null;
      const mindVisible = this.mindPanel && !this.mindPanel.classList.contains("hidden");
      const mindRect = mindVisible ? this.mindPanel.getBoundingClientRect() : null;

      const topSafe = topRect ? Math.max(14, Math.min(110, Math.ceil((topRect.bottom - rect.top + 8) * scaleY))) : 52;
      const leftTopSafe =
        roleRect && roleRect.height > 0
          ? Math.max(topSafe, Math.min(165, Math.ceil((roleRect.bottom - rect.top + 8) * scaleY)))
          : topSafe;
      const bottomSafe = landscapeRail
        ? Math.ceil((this.dockTrayOpen ? 58 : 16) * scaleY)
        : dockRect
        ? Math.max(14, Math.min(140, Math.ceil((rect.bottom - dockRect.top + 8) * scaleY)))
        : 64;
      const rightSafeCss = mindRect ? Math.max(14, Math.ceil(rect.right - mindRect.left + 10)) : 14;
      const rightSafe = mindRect ? Math.max(14, Math.ceil(rightSafeCss * scaleX)) : 14;
      const roleReachesRight = Boolean(
        roleRect &&
          roleRect.height > 0 &&
          roleRect.width > 180 &&
          roleRect.right > rect.right - rightSafeCss - 300
      );
      const rightTopSafe = roleReachesRight ? leftTopSafe : topSafe;
      return { topSafe, leftTopSafe, rightTopSafe, bottomSafe, rightSafe, mindVisible, cssW: rect.width, cssH: rect.height };
    },

    syncTouchModeChip() {
      const { BUILDING_DEFS } = global.BW2;
      if (!this.touchModeChip) return;
      const textEl = this.touchModeText || this.touchModeChip;
      if (this.placingBlueprint) {
        const def = BUILDING_DEFS[this.placingBlueprint];
        textEl.textContent = `Kéo căn ${def ? def.name : "công trình"} · Thả tay để xây`;
        if (this.btnToggleSpellLock) this.btnToggleSpellLock.classList.add("hidden");
        this.touchModeChip.classList.remove("hidden");
      } else if (this.touchMode !== "hand") {
        const spellNames = { rain: "☁ Mưa", lightning: "⚡ Sét", shield: "🛡 Khiên", meteor: "☄ Thiên Thạch" };
        const sName = spellNames[this.touchMode] || "Phép";
        textEl.textContent = this.spellLockContinuous
          ? `Chạm liên tục để niệm ${sName}`
          : `Chạm/kéo ngắm ${sName} · thả tay để niệm`;
        if (this.btnToggleSpellLock) {
          this.btnToggleSpellLock.classList.remove("hidden");
          this.btnToggleSpellLock.classList.toggle("is-locked", this.spellLockContinuous);
          this.btnToggleSpellLock.setAttribute("aria-pressed", this.spellLockContinuous ? "true" : "false");
          this.btnToggleSpellLock.textContent = this.spellLockContinuous ? "🔒 Liên tục" : "🔓 1 lần";
        }
        this.touchModeChip.classList.remove("hidden");
      } else {
        if (this.btnToggleSpellLock) this.btnToggleSpellLock.classList.add("hidden");
        this.touchModeChip.classList.add("hidden");
      }
    },

    syncDrawerButtons() {
      const open = Boolean(this.mindPanel && !this.mindPanel.classList.contains("hidden"));
      if (this.btnMind) this.btnMind.classList.toggle("is-active", open);
      const vp = this.mindPanel ? this.mindPanel.closest(".game-viewport") : null;
      if (vp) {
        vp.classList.toggle("drawer-open", open);
        const wide = open && this.mindPanel.classList.contains("is-equip-wide");
        const measured = open && typeof this.mindPanel.getBoundingClientRect === "function"
          ? Math.round(this.mindPanel.getBoundingClientRect().width)
          : 0;
        const fallbackW = wide ? Math.min(560, Math.round(window.innerWidth * 0.92)) : 368;
        const dw = open ? Math.max(measured, fallbackW) + 16 : 0;
        vp.style.setProperty("--drawer-w", `${dw}px`);
        // Trên màn hình hẹp nếu mở Tâm Trí Sói khiến khoảng trống bên trái < 320px -> tự thu gọn thanh Nhân lực tránh đè/cắt mép
        if (open && window.innerWidth - dw < 320 && this.roleDock && !this.roleDock.classList.contains("is-collapsed")) {
          if (typeof this.setWorkforceExpanded === "function") {
            this.setWorkforceExpanded(false, false);
          } else {
            this.roleDock.classList.remove("is-expanded");
            this.roleDock.classList.add("is-collapsed");
          }
        }
      }
      if (open && typeof this._hidePcTooltip === "function") {
        this._hidePcTooltip();
      }
    },

    syncMindPanel() {
      this.syncDrawerButtons();
      if (this.activeMindTab) {
        this.setMindTab(this.activeMindTab);
      }
      this.syncBlessingsUI();
      this.syncUpgradeUI();
    },

    syncBlessingsUI() {
      const c = this.creature;
      const api = window.BW2Blessings;
      if (!c || !api) return;
      const owned = api.sanitizeBlessings(c.blessings);
      const entries = Object.entries(owned);
      const totalNormal = typeof api.getTotalBlessingPoints === "function"
        ? api.getTotalBlessingPoints(owned)
        : entries.reduce((sum, [, lv]) => sum + lv, 0);
      const infStacks = Math.max(0, Math.floor(Number(c.infinitePowerStacks) || 0));
      const sig = `${entries.map(([k, v]) => `${k}:${v}`).join(",")}|inf:${infStacks}`;
      if (this._lastBlessingSig === sig) return;
      this._lastBlessingSig = sig;

      if (this.mindBlessingCount) {
        this.mindBlessingCount.textContent = String(totalNormal);
      }
      if (this.mindBlessingsList) {
        if (entries.length === 0 && infStacks === 0) {
          this.mindBlessingsList.innerHTML =
            '<span class="blessing-empty">Hoàn thành Nhiệm Vụ &amp; vượt Đợt để Sói tự lĩnh ngộ Cổ Ngữ Chiến Đấu!</span>';
        } else {
          const chips = entries
            .map(([id, lv]) => {
              const def = api.BLESSING_DEFS[id];
              if (!def) return "";
              return `<span class="blessing-chip" style="border-color:${def.accent}" title="${def.name}: ${def.describeCurrent(lv)}">${def.icon} ${def.shortName} <strong class="blessing-chip-lv">Lv.${lv}</strong></span>`;
            })
            .filter(Boolean);
          if (infStacks > 0) {
            chips.push(
              `<span class="blessing-chip" style="border-color:#ff7a3d" title="Huyết Ấn Vô Cực: +${infStacks * 4}% ATK & +${infStacks * 4}% Max HP vĩnh viễn">🔥 Vô Cực <strong class="blessing-chip-lv">×${infStacks}</strong></span>`
            );
          }
          this.mindBlessingsList.innerHTML = chips.join("");
        }
      }
    },

    openBlessingDraft(opts = {}) {
      if (!this.blessingDraftModal) return false;
      const api = window.BW2Blessings;
      if (!api || !this.blessingCardsGrid) return false;
      const choices = api.rollBlessingChoices(this.creature.blessings, 3, Math.random);
      if (!choices.length) return false;

      this.currentBlessingChoices = choices;
      this.blessingDraftOpen = true;
      this.blessingDraftAllowClose = Boolean(opts.allowClose);
      this.blessingPendingCost = opts.pendingCost || null;
      this.renderBlessingDraftCards();
      this.blessingDraftModal.classList.remove("hidden");
      if (this.sfx && typeof this.sfx.levelUp === "function") this.sfx.levelUp();
      return true;
    },

    renderBlessingDraftCards() {
      if (!this.blessingCardsGrid) return;
      this.blessingCardsGrid.innerHTML = "";
      for (const ch of this.currentBlessingChoices) {
        const api = window.BW2Blessings;
        const def =
          ch.def ||
          (api && api.BLESSING_DEFS && api.BLESSING_DEFS[ch.id]) ||
          (api && api.TRANSCENDENT_DEFS && api.TRANSCENDENT_DEFS[ch.id]);
        if (!def) continue;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = ch.isInfinite ? "blessing-choice-card is-transcendent" : "blessing-choice-card";
        btn.style.setProperty("--blessing-accent", def.accent || "#f0ca6b");
        btn.dataset.blessingId = ch.id;
        const rankText = ch.isInfinite
          ? "∞ Siêu Việt"
          : ch.isMaxed
            ? `MAX · Lv.${def.maxStack}`
            : ch.currentLevel > 0
              ? `Lv.${ch.currentLevel} → Lv.${ch.nextLevel}`
              : `Mới · Lv.1/${def.maxStack}`;
        const ctaText = ch.isInfinite ? "✦ Nhận Siêu Việt" : "✦ Chọn Cổ Ngữ";
        btn.innerHTML = `
          <div class="blessing-card-top">
            <span class="blessing-card-icon" aria-hidden="true">${def.icon}</span>
            <span class="blessing-card-rank">${rankText}</span>
          </div>
          <strong class="blessing-card-name">${def.name}</strong>
          <span class="blessing-card-short">${def.shortName}</span>
          <p class="blessing-card-desc">${ch.nextEffectText}</p>
          <span class="blessing-card-cta">${ctaText}</span>
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.selectBlessingChoice(ch.id);
        });
        this.blessingCardsGrid.appendChild(btn);
      }
    },

    selectBlessingChoice(id) {
      if (!this.blessingDraftOpen || !this.creature) return false;
      if (this.blessingPendingCost === "free") {
        this.freeBlessingDraws = Math.max(0, Math.floor(this.freeBlessingDraws || 0) - 1);
      } else if (this.blessingPendingCost === "paid") {
        const cost = this.getManualBlessingCost();
        const usedWave = Math.max(0, Math.floor(this.manualBlessingDrawsThisWave || 0));
        const essence = this.creature.equipment ? this.creature.equipment.essence : 0;
        if (usedWave >= 2 || essence < cost.essence) {
          this.sfx.error();
          this.closeBlessingDraft();
          return false;
        }
        this.creature.equipment.essence = Math.max(0, essence - cost.essence);
        this.manualBlessingDraws = Math.max(0, Math.floor(this.manualBlessingDraws || 0)) + 1;
        this.manualBlessingDrawsThisWave = usedWave + 1;
      }
      const res = this.creature.addBlessing(id, this.village, this.particles, this.sfx);
      this.closeBlessingDraft();
      if (res && res.ok) {
        this.saveProgress();
        this.syncHUD();
        this.syncBlessingsUI();
      }
      return Boolean(res && res.ok);
    },

    closeBlessingDraft() {
      this.blessingDraftOpen = false;
      this.blessingDraftAllowClose = false;
      this.blessingPendingCost = null;
      this.currentBlessingChoices = [];
      if (this.blessingDraftModal) this.blessingDraftModal.classList.add("hidden");
      if (this._pendingChallengeDraft) {
        this._pendingChallengeDraft = false;
        this.openChallengeDraft();
      }
    },

    openChallengeDraft() {
      if (
        !this.waves ||
        typeof this.waves.rollChallengeChoices !== "function" ||
        !this.challengeDraftModal ||
        !this.challengeDraftCards
      ) {
        return false;
      }
      const choices = this.waves.rollChallengeChoices(3);
      if (!choices || !choices.length) return false;
      this.challengeDraftOpen = true;
      this.challengeDraftCards.innerHTML = "";
      for (const ch of choices) {
        if (!ch) continue;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "blessing-choice-card";
        btn.style.setProperty("--blessing-accent", "#ff9d5c");
        btn.dataset.challengeId = ch.id;
        btn.innerHTML = `
          <div class="blessing-card-top">
            <span class="blessing-card-rank">5 Đợt Endless</span>
          </div>
          <strong class="blessing-card-name">${ch.name}</strong>
          <p class="blessing-card-desc" style="color:#ff8b6b">⚠ Rủi ro: ${ch.risk}</p>
          <p class="blessing-card-desc" style="color:#ffe27a">✦ Thưởng: ${ch.reward}</p>
          <span class="blessing-card-cta">⚔ Chấp Nhận Thử Thách</span>
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (this.sfx && typeof this.sfx.ensureContext === "function") this.sfx.ensureContext();
          this.selectChallengeChoice(ch.id);
        });
        this.challengeDraftCards.appendChild(btn);
      }
      this.challengeDraftModal.classList.remove("hidden");
      if (this.sfx && typeof this.sfx.levelUp === "function") this.sfx.levelUp();
      return true;
    },

    selectChallengeChoice(id) {
      if (!this.waves || typeof this.waves.setChallenge !== "function") return null;
      const picked = this.waves.setChallenge(id, 5);
      this.closeChallengeDraft();
      if (!picked) return null;
      if (this.creature) {
        this.creature._activeChallenge = picked;
        if (typeof this.creature.syncCombatStats === "function") {
          this.creature.syncCombatStats(this.village);
        }
        if (typeof this.creature.pushLog === "function") {
          this.creature.pushLog(`⚔ Kích hoạt Thử Thách Vô Tận: ${picked.name} (5 đợt) — ${picked.reward}!`);
        }
      }
      if (this.village) {
        this.village._activeChallenge = picked;
      }
      if (picked.countdownCap && this.waves.state === "COUNTDOWN") {
        this.waves.countdown = Math.min(this.waves.countdown, picked.countdownCap);
      }
      if (this.sfx) {
        if (typeof this.sfx.creatureBless === "function") this.sfx.creatureBless();
        else if (typeof this.sfx.levelUp === "function") this.sfx.levelUp();
      }
      if (this.particles && this.altar) {
        this.particles.spawnRing(this.altar.x, this.altar.y - 16, 175, "#ffae5c");
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 114,
          `⚔ ${picked.name} (5 đợt)!`,
          "#ffe27a",
          25
        );
      }
      if (typeof this.saveProgress === "function") this.saveProgress();
      if (typeof this.syncHUD === "function") this.syncHUD();
      return picked;
    },

    closeChallengeDraft() {
      const wasOpen = Boolean(this.challengeDraftOpen);
      this.challengeDraftOpen = false;
      if (this.challengeDraftModal) this.challengeDraftModal.classList.add("hidden");
      if (
        wasOpen &&
        !this.orientationPaused &&
        !this.blessingDraftOpen &&
        !this.altarDefeatOpen &&
        !this.handbookOpen
      ) {
        this.lastTime = performance.now();
      }
    },

    rerollBlessingDraft() {
      const api = window.BW2Blessings;
      if (!this.blessingDraftOpen || !api) return false;
      const curDiamond = this.creature && this.creature.equipment ? this.creature.equipment.essence : 0;
      if (curDiamond < 12) {
        this.sfx.error();
        return false;
      }
      this.creature.equipment.essence = Math.max(0, curDiamond - 12);
      const prevIds = this.currentBlessingChoices.map((c) => c.id).join(",");
      let nextChoices = api.rollBlessingChoices(this.creature.blessings, 3, Math.random);
      for (let attempt = 0; attempt < 3 && nextChoices.map((c) => c.id).join(",") === prevIds; attempt++) {
        nextChoices = api.rollBlessingChoices(this.creature.blessings, 3, Math.random);
      }
      this.currentBlessingChoices = nextChoices;
      this.sfx.pickup();
      this.renderBlessingDraftCards();
      this.syncHUD();
      return true;
    },

    /** Chi phí rút Cổ Ngữ thủ công: chỉ tốn Kim Cương (không tốn Mana) để tách biệt rõ vai trò tài nguyên */
    getManualBlessingCost() {
      const draws = Math.max(0, Math.floor(this.manualBlessingDraws || 0));
      return {
        mana: 0,
        essence: Math.round(25 * Math.pow(1.3, draws)),
      };
    },

    triggerManualBlessingDraw() {
      if (this.blessingDraftOpen || this.altarDefeatOpen) return false;
      const api = window.BW2Blessings;
      const freeDraws = Math.max(0, Math.floor(this.freeBlessingDraws || 0));
      if (freeDraws > 0) {
        return this.openBlessingDraft({
          reason: "Lượt rút Cổ Ngữ miễn phí! Chọn 1 trong 3 hiệu ứng ngẫu nhiên cho Sói Thần:",
          allowClose: true,
          pendingCost: "free",
        });
      }
      const maxSlots = (api && api.MAX_BLESSING_SLOTS) || 15;
      const totalNormal =
        api && typeof api.getTotalBlessingPoints === "function"
          ? api.getTotalBlessingPoints(this.creature.blessings)
          : 0;
      if (totalNormal >= maxSlots) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          `Đã đạt trần ${maxSlots}/${maxSlots} Cổ Ngữ! Dùng ♻ Tẩy (60💎) để đổi build.`,
          "#ffbe78",
          19
        );
        return false;
      }
      const usedWave = Math.max(0, Math.floor(this.manualBlessingDrawsThisWave || 0));
      if (usedWave >= 2) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          "Đã hết 2/2 lượt rút Cổ Ngữ trong đợt này! Vượt đợt để mở lại.",
          "#ffbe78",
          19
        );
        return false;
      }
      const cost = this.getManualBlessingCost();
      const essence = this.creature && this.creature.equipment ? this.creature.equipment.essence : 0;
      if (essence < cost.essence) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          `Cần ${cost.essence}💎 Kim Cương để rút Cổ Ngữ!`,
          "#ff9b8a",
          20
        );
        return false;
      }
      return this.openBlessingDraft({
        reason: `Rút Cổ Ngữ Thần Lực (trừ ${cost.essence}💎 khi chọn thẻ · còn ${2 - usedWave}/2 lượt đợt này):`,
        allowClose: true,
        pendingCost: "paid",
      });
    },

    resetBlessings() {
      const api = window.BW2Blessings;
      const c = this.creature;
      if (!api || !c || this.blessingDraftOpen || this.altarDefeatOpen) return { ok: false };
      const cleared = typeof api.getTotalBlessingPoints === "function" ? api.getTotalBlessingPoints(c.blessings) : 0;
      if (cleared <= 0) {
        this.sfx.error();
        this.particles.spawnText(c.x, c.y - c.drawHeight - 16, "Chưa có Cổ Ngữ thường nào để tẩy!", "#ffbe78", 19);
        return { ok: false, reason: "Chưa có Cổ Ngữ thường nào để tẩy!" };
      }
      const resetCost = 60;
      const curDiamond = c.equipment ? c.equipment.essence : 0;
      if (curDiamond < resetCost) {
        this.sfx.error();
        this.particles.spawnText(
          c.x,
          c.y - c.drawHeight - 16,
          `Cần ${resetCost}💎 để Tẩy Cổ Ngữ (hiện ${curDiamond}💎)!`,
          "#ff9b8a",
          19
        );
        return { ok: false, reason: `Cần ${resetCost}💎 để Tẩy Cổ Ngữ!` };
      }
      c.equipment.essence = Math.max(0, curDiamond - resetCost);
      c.blessings = {};
      this.freeBlessingDraws = Math.max(0, Math.floor(this.freeBlessingDraws || 0)) + cleared;
      this.manualBlessingDraws = 0;
      this.manualBlessingDrawsThisWave = 0;
      c.syncCombatStats(this.village);
      if (this.sfx) this.sfx.growUp();
      if (this.particles) {
        this.particles.spawnRing(c.x, c.y - 18, 132, "#ffe27a");
        this.particles.spawnText(
          c.x,
          c.y - c.drawHeight - 18,
          `♻ TẨY CỔ NGỮ! Hoàn +${cleared} lượt rút miễn phí`,
          "#ffe880",
          22
        );
      }
      c.pushLog(`♻ Tẩy ${cleared} Cổ Ngữ thường (-${resetCost}💎) -> nhận +${cleared} lượt rút miễn phí để đổi build!`);
      this.saveProgress();
      this.syncHUD();
      this.syncBlessingsUI();
      return { ok: true, cleared, cost: resetCost };
    },

    syncDifficultyUI() {
      const isNightmare = this.difficulty === "nightmare";
      if (isNightmare && this.peacePause) {
        this.peacePause = false;
      }
      if (this.waves) {
        this.waves.difficulty = isNightmare ? "nightmare" : "normal";
        this.waves.peacePause = !isNightmare && Boolean(this.peacePause);
      }
      if (this.settingsDifficultyBadge) {
        this.settingsDifficultyBadge.textContent = isNightmare ? "🔥 Ác Mộng (+35%)" : "🌿 Chuẩn";
        this.settingsDifficultyBadge.classList.toggle("is-nightmare", isNightmare);
      }
      this.syncPeacePauseUI();
    },

    syncPeacePauseUI() {
      if (!this.btnPeacePause) return;
      const isNightmare = this.difficulty === "nightmare";
      const active = !isNightmare && Boolean(this.peacePause);
      this.btnPeacePause.classList.toggle("hidden", isNightmare);
      this.btnPeacePause.classList.toggle("is-active", active);
      this.btnPeacePause.setAttribute("aria-pressed", active ? "true" : "false");
      const sm = this.btnPeacePause.querySelector("small");
      if (sm) sm.textContent = active ? "BẬT" : "TẮT";
    },

    syncQuestUI() {
      if (!this.questCard) return;
      const cur = this.trials && this.trials[this.trialIndex];
      if (!cur) {
        if (!this.endlessBounty) this.endlessBounty = this.createNextEndlessBounty();
        const b = this.endlessBounty;
        const pct = Math.max(0, Math.min(100, (b.progress / Math.max(1, b.goal)) * 100));
        if (this.questTitle) this.questTitle.textContent = b.title;
        if (this.questProg) this.questProg.textContent = `${b.progress}/${b.goal}`;
        if (this.questBarFill) this.questBarFill.style.width = `${pct.toFixed(1)}%`;
        if (this.questDesc) this.questDesc.textContent = b.desc;
        if (this.questReward) this.questReward.textContent = b.rewardText;
        return;
      }

      let progText = `${cur.progress}/${cur.goal}`;
      let barPct = Math.max(0, Math.min(100, (cur.progress / Math.max(1, cur.goal)) * 100));

      // Hiển thị thanh % chi tiết cho Nhiệm vụ Học Phép & Mốc 60% Trưởng Thành
      if (cur.id === "spell_master" && this.creature && this.creature.spellKnowledge) {
        const bestSpellPct = Math.min(
          100,
          Math.round(
            Math.max(
              this.creature.spellKnowledge.rain || 0,
              this.creature.spellKnowledge.lightning || 0,
              this.creature.spellKnowledge.shield || 0
            )
          )
        );
        progText = `${bestSpellPct}%`;
        barPct = bestSpellPct;
      } else if (cur.id === "biped_form" && this.creature) {
        const gPct = Math.min(60, Math.floor(this.creature.growth || 0));
        progText = `${gPct}%/60%`;
        barPct = Math.min(100, (gPct / 60) * 100);
      }

      if (this.questTitle) this.questTitle.textContent = cur.title;
      if (this.questProg) this.questProg.textContent = progText;
      if (this.questBarFill) this.questBarFill.style.width = `${barPct.toFixed(1)}%`;
      if (this.questDesc) this.questDesc.textContent = cur.desc;
      if (this.questReward) this.questReward.textContent = cur.rewardText;
    },

    /** Đồng bộ UI cho 5 hệ thống mở rộng (Thời tiết, Dân Quân, Đại Kì Tích, Thỉnh Cầu) */
    syncExpansionHUD() {
      const { SPELL_COSTS } = global.BW2;
      const { SEASON_DURATION = 210 } = getShared();
      const totalPop = this.getTotalPop();
      const mana = this.village ? this.village.mana : 0;

      // 1. Thời tiết (#weatherChip)
      if (this.weatherChip && this.weather) {
        const meta = this.getWeatherMeta(this.weather.kind);
        if (this.weatherIcon) this.weatherIcon.textContent = meta.icon;
        if (this.weatherLabel) {
          this.weatherLabel.textContent = `${meta.label} ${Math.ceil(Math.max(0, this.weather.timer))}s`;
        }
        this.weatherChip.classList.toggle("is-drought", this.weather.kind === "drought");
        this.weatherChip.classList.toggle("is-storm", this.weather.kind === "storm");
        this.weatherChip.classList.toggle("is-bloodmoon", this.weather.kind === "bloodmoon");
        this.weatherChip.title = meta.tip;
      }

      // 1b. Nhãn Chu kỳ 4 Mùa + Điềm Báo Thiên Thời (#seasonBadge)
      if (this.seasonBadge) {
        const season = this.getCurrentSeason();
        const omen = typeof this.getActiveOmen === "function" ? this.getActiveOmen() : null;
        const remSec = Math.ceil(Math.max(0, Number.isFinite(this.seasonTimer) ? this.seasonTimer : SEASON_DURATION));
        const label = omen ? `${season.icon} ${season.shortName} · ${omen.icon}` : `${season.icon} ${season.shortName}`;
        if (this.seasonBadge.textContent !== label) this.seasonBadge.textContent = label;
        this.seasonBadge.classList.toggle("is-spring", season.id === "spring");
        this.seasonBadge.classList.toggle("is-summer", season.id === "summer");
        this.seasonBadge.classList.toggle("is-autumn", season.id === "autumn");
        this.seasonBadge.classList.toggle("is-winter", season.id === "winter");
        this.seasonBadge.title = omen
          ? `${season.tip} · Còn ${remSec}s | Thiên Thời: ${omen.icon} ${omen.name} — ${omen.shortDesc}`
          : `${season.tip} · Còn ${remSec}s`;
        const tagIcon = omen ? `${season.icon}${omen.icon}` : season.icon;
        if (this.tagSeason && this.tagSeason.textContent !== tagIcon) {
          this.tagSeason.textContent = tagIcon;
        }
      }

      // 2. Dân Quân (#militiaStepper)
      const maxM = this.getMaxMilitia();
      if (this.cntMilitia) {
        const aliveM = this.militia ? this.militia.length : 0;
        this.cntMilitia.textContent = `${aliveM}/${maxM}`;
      }
      if (this.militiaStepper) {
        this.militiaStepper.classList.toggle("is-locked", maxM <= 0);
        const alignTag =
          this.creature.alignment >= 20
            ? "Khiên Quang Minh (-35% ST nhận, hồi máu gần Đền/Tháp)"
            : this.creature.alignment <= -20
              ? "Tiên Phong Cuồng Nộ (+40% ATK, +24% tốc độ)"
              : "Cân bằng (Tuần tra Đền/Tháp & chặn Hải Quái)";
        this.militiaStepper.title =
          maxM > 0
            ? `Dân Quân Làng: ${this.militia.length}/${maxM} (Mục tiêu: ${this.militiaDesired}) · ${alignTag}`
            : `Dân Quân mở khóa khi tổng dân > 20 (mỗi 2 dân hậu phương = 1 Lính Gác, tối đa 6)`;
      }
      if (this.btnMilitiaMinus) this.btnMilitiaMinus.disabled = this.militiaDesired <= 0;
      if (this.btnMilitiaPlus) this.btnMilitiaPlus.disabled = maxM <= 0 || this.militiaDesired >= maxM;

      // 3. Đại Lễ Kì Tích Đền Thờ (Spec 1: mở khóa bằng Uy Danh ★ 180 / 380 / 650)
      const curImp = this.village ? this.village.getImpressiveness() : 0;
      const syncMiracleBtn = (btn, metaEl, reqImp, cost, cdKey, baseMeta) => {
        if (!btn) return;
        const cd = this.miracleCooldowns ? this.miracleCooldowns[cdKey] || 0 : 0;
        const locked = curImp < reqImp;
        const noMana = mana < cost;
        btn.classList.toggle("is-locked", locked);
        btn.classList.toggle("is-dim", locked || cd > 0 || noMana);
        if (metaEl) {
          if (locked) metaEl.textContent = `🔒 ${reqImp}★ (${curImp}/${reqImp})`;
          else if (cd > 0) metaEl.textContent = `⏳ ${Math.ceil(cd)}s`;
          else metaEl.textContent = baseMeta;
        }
      };
      syncMiracleBtn(this.btnMiracleStorm, this.miracleStormMeta, 180, 75, "storm", "75M");
      syncMiracleBtn(this.btnMiracleGoldRain, this.miracleGoldMeta, 380, 95, "goldRain", "95M");
      syncMiracleBtn(
        this.btnMiracleTitan,
        this.miracleTitanMeta,
        650,
        115,
        "titan",
        this.creature && this.creature.titanTimer > 0 ? `🔥 ${Math.ceil(this.creature.titanTimer)}s` : "115M"
      );

      // 3b. Rèn Quân Đảo (ngốn Gỗ/Đá/Lúa cuối game -> +15% HP & ST Dân Quân + Tháp Canh mỗi cấp, tối đa Lv.12)
      if (this.btnMilitaryTech && this.village && typeof this.village.getMilitaryTechCost === "function") {
        const techLv = Math.max(0, Math.floor(this.village.militaryTechLv || 0));
        const maxTechLv = this.village.getMaxMilitaryTechLevel ? this.village.getMaxMilitaryTechLevel() : 12;
        const isMaxed = techLv >= maxTechLv;
        const tc = this.village.getMilitaryTechCost();
        const canBuy = !isMaxed && this.village.canAffordMilitaryTech();
        this.btnMilitaryTech.classList.toggle("is-dim", isMaxed || !canBuy);
        if (this.militaryTechMeta) {
          this.militaryTechMeta.textContent = isMaxed
            ? "Lv." + techLv + " (MAX)"
            : `Lv.${techLv} · ${tc.wood}G·${tc.stone}Đ·${tc.grain}L`;
        }
        const curPct = techLv * 15;
        this.btnMilitaryTech.title = isMaxed
          ? `Rèn Quân Đảo đã đạt cấp tối đa Lv.${techLv} (+${curPct}% HP & ST Dân Quân + Tháp Canh)`
          : `Rèn Quân Đảo (hiện Lv.${techLv}/${maxTechLv} · +${curPct}% HP & ST Dân Quân + Tháp Canh) · Cấp tiếp: ${tc.wood} Gỗ · ${tc.stone} Đá · ${tc.grain} Lúa (+15% vĩnh viễn)`;
      }

      // 4. Banner Thỉnh Cầu Dân Làng
      if (this.petitionBanner) {
        const pet = this.activePetition;
        const show = Boolean(pet && !this.hudHidden && this.sessionState === "PLAYING" && !this.isCombatPopupBlocked());
        this.petitionBanner.classList.toggle("hidden", !show);
        if (show) {
          if (this.petitionTitle) this.petitionTitle.textContent = pet.title;
          if (this.petitionTimer) {
            this.petitionTimer.textContent = `${Math.ceil(Math.max(0, pet.timer))}s`;
            this.petitionTimer.style.color = pet.timer <= 10 ? "#ff7c5c" : "";
          }
          if (this.petitionDesc) this.petitionDesc.textContent = pet.desc;
          if (this.btnPetitionAction) {
            this.btnPetitionAction.textContent = pet.actionLabel;
            this.btnPetitionAction.classList.remove("hidden");
            if (pet.kind === "grain_blessing") {
              this.btnPetitionAction.disabled = (this.village ? this.village.mana : 0) < SPELL_COSTS.rain;
            } else if (pet.kind === "supply_drop") {
              this.btnPetitionAction.disabled = (this.village ? this.village.wood : 0) < 30;
            } else if (pet.kind === "stranded" || pet.kind === "cheer") {
              this.btnPetitionAction.disabled = !this.creature || this.creature.isStunned() || this.creature.waveCombatLock;
            } else {
              this.btnPetitionAction.disabled = false;
            }
          }
          if (this.btnPetitionEvil) {
            this.btnPetitionEvil.textContent = pet.evilLabel;
            this.btnPetitionEvil.classList.remove("hidden");
          }
        }
      }
      if (this.hudAlignmentPill && this.creature) {
        const alignVal = Number.isFinite(this.creature.alignment)
          ? Math.max(-100, Math.min(100, this.creature.alignment))
          : 0;
        const pct = Math.max(4, Math.min(96, ((alignVal + 100) / 200) * 100));
        let cls = "is-neutral";
        let ico = "⚖";
        let txt = "Cân Bằng";
        let tip = "Thiên hướng Cân Bằng: Hài hòa giữa Lòng dân, Đức Tin và sức lao động.";
        if (alignVal >= 45) {
          cls = "is-good";
          ico = "☀";
          txt = "Thánh Thiện";
          tip = "Thiên hướng Thánh Thiện: Bầu trời ấm sáng, tăng mạnh Lòng dân, Uy Danh (★) và tốc độ hồi Đức Tin khi dân cầu nguyện.";
        } else if (alignVal > 10) {
          cls = "is-good";
          ico = "☀";
          txt = "Nhân Từ";
          tip = "Thiên hướng Nhân Từ: Ánh sáng ấm dần, tăng Lòng dân, Uy Danh (★) và tốc độ hồi Đức Tin khi dân cầu nguyện.";
        } else if (alignVal <= -45) {
          cls = "is-evil";
          ico = "🔥";
          txt = "Bạo Chúa";
          tip = "Thiên hướng Bạo Chúa: Mây xám sương lạnh & ánh đỏ quanh Đền; dân sợ hãi khai thác nhanh hơn nhưng Lòng dân giảm mạnh.";
        } else if (alignVal < -10) {
          cls = "is-evil";
          ico = "🔥";
          txt = "Uy Áp";
          tip = "Thiên hướng Uy Áp: Sương lạnh nhẹ quanh đảo; dân e sợ làm nhanh hơn ngắn hạn nhưng Lòng dân suy giảm.";
        }
        this.hudAlignmentPill.classList.remove("is-good", "is-neutral", "is-evil");
        this.hudAlignmentPill.classList.add(cls);
        this.hudAlignmentPill.title = tip;
        if (this.hudAlignmentIcon && this.hudAlignmentIcon.textContent !== ico) this.hudAlignmentIcon.textContent = ico;
        if (this.hudAlignmentText && this.hudAlignmentText.textContent !== txt) this.hudAlignmentText.textContent = txt;
        if (this.hudAlignmentDot) this.hudAlignmentDot.style.left = `${pct.toFixed(1)}%`;
      }
      if (this.hudPulseLabel && this.village && typeof this.village.getPulseState === "function") {
        const ps = this.village.getPulseState();
        this.hudPulseLabel.textContent = `Lòng dân: ${ps.label}`;
        this.hudPulseLabel.style.color = ps.color;
        this.hudPulseLabel.title = ps.hint || `Nhịp tim dân làng: ${ps.label}`;
      }

      // 5. Thanh Chiến Thuật Giao Tranh (Cảnh báo Ngắt Chiêu Boss 1 chạm · Nhắc Combo gọn · Nghỉ Hồi Phục 20s)
      if (this.combatTacticsBar && this.combatTacticsText) {
        const canShow = !this.hudHidden && this.sessionState === "PLAYING";
        const boss = this.waves ? this.waves.getActiveBoss() : null;
        const bossChanneling = Boolean(boss && boss.bossCastState);
        const inWave = Boolean(this.waves && (this.waves.state === "ACTIVE" || this.waves.getAliveEnemies().length > 0));
        const inSafe = !inWave && (this.postWaveSafeTimer || 0) > 0;
        const modalOpen = Boolean(
          (this.activeMoralEvent && this.moralEventModal && !this.moralEventModal.classList.contains("hidden")) ||
            (this.activePetition && this.petitionBanner && !this.petitionBanner.classList.contains("hidden"))
        );
        const compact = this.isCompactMobileHud();

        if (!canShow || (!bossChanneling && !inWave && !inSafe) || (!bossChanneling && modalOpen)) {
          this.combatTacticsBar.classList.add("hidden");
          this.combatTacticsBar.classList.remove("is-boss-interrupt", "is-safe-window");
        } else {
          this.combatTacticsBar.classList.remove("hidden");
          this.combatTacticsBar.classList.toggle("is-boss-interrupt", bossChanneling);
          this.combatTacticsBar.classList.toggle("is-safe-window", !bossChanneling && inSafe);
          if (bossChanneling) {
            this.combatTacticsText.textContent = compact
              ? `⚡ BOSS TỤ LỰC (${boss.bossCastTimer.toFixed(1)}s) · CHẠM CHỌN SÉT NGẮT CHIÊU!`
              : `⚡ BOSS TỤ LỰC (${boss.bossCastTimer.toFixed(1)}s) — CHẠM ĐỂ CHỌN SÉT NGẮT CHIÊU (+18M)!`;
          } else if (inWave) {
            const modShort =
              this.waves && this.waves.activeModifier && this.waves.activeModifier.short
                ? this.waves.activeModifier.short
                : "";
            if (modShort) {
              this.combatTacticsText.textContent = compact
                ? `${modShort} · ☁+⚡ +30% · 🛡 Hào Quang`
                : `${modShort} · ✦ ☁+⚡ Bão Sét (+30%) · 🛡 Hào Quang (+20% tốc)`;
            } else {
              this.combatTacticsText.textContent = compact
                ? "☁+⚡ Bão Sét · ☁+☄ Hơi Nóng · 🛡+🌟 Thánh"
                : "✦ Combo: ☁+⚡ Bão Sét · ☁+☄ Hơi Nóng · 🛡+🌟 Thánh Vệ · Ném Yêu Tinh xuống biển +12M";
            }
          } else {
            this.combatTacticsText.textContent = compact
              ? `🕊 Hồi phục an toàn (${Math.ceil(this.postWaveSafeTimer)}s)`
              : `🕊 Thời gian hồi phục an toàn (${Math.ceil(this.postWaveSafeTimer)}s): Xây dựng, Thỉnh Ý & Dạy Phép`;
          }
          const activeCh =
            this.waves && typeof this.waves.getActiveChallenge === "function" ? this.waves.getActiveChallenge() : null;
          if (activeCh && !bossChanneling) {
            this.combatTacticsText.textContent += ` · ${activeCh.short} (${this.waves.challengeWavesLeft}đ)`;
          }
        }
      }
    },

    syncHUD() {
      const { SLOT_ORDER, Creature, ACTION_LABELS } = global.BW2;
      const { MAX_VISIBLE_VILLAGERS = 20 } = getShared();
      const c = this.creature;
      const stage = c.getStageInfo();

      const hungerPct = Math.round(c.hunger);
      if (this.hungerFill) {
        this.hungerFill.style.width = `${hungerPct}%`;
        this.hungerFill.classList.toggle("is-hungry", hungerPct >= 55);
      }
      if (this.hungerText) this.hungerText.textContent = `${hungerPct}%`;

      // Thanh Trưởng Thành trên HUD chính (nếu tồn tại)
      if (this.hudGrowthFill) this.hudGrowthFill.style.width = `${Math.min(100, c.growth)}%`;
      if (this.hudGrowthText) this.hudGrowthText.textContent = `${Math.floor(c.growth)}%`;
      if (this.hudGrowthBox) {
        this.hudGrowthBox.title = `Thanh Trưởng Thành: Mức ${stage.level}/10 · ${stage.name} (${c.growth.toFixed(1)}%) · 100% mở khóa Nâng Cấp Cự Thú`;
      }

      const visiblePop = this.getVisiblePop();
      const reservePop = Math.max(0, Math.floor(this.village.reservePop || 0));
      const alivePop = visiblePop + reservePop;
      const maxPop = this.village.getMaxPop();
      const popTooltip =
        reservePop > 0
          ? `Tổng dân số: ${alivePop}/${maxPop} · Hiển thị trên đảo: ${visiblePop}/${MAX_VISIBLE_VILLAGERS} · Dân hậu phương: +${reservePop} (tự động lao động & thay thế khi cần)`
          : `Dân số: ${alivePop}/${maxPop} · Giới hạn hiển thị trên đảo: ${visiblePop}/${MAX_VISIBLE_VILLAGERS}`;

      this.statPopEl.textContent = `${alivePop}/${maxPop}`;
      if (this.statPopEl.parentElement) this.statPopEl.parentElement.title = popTooltip;
      const resCap = typeof this.village.getResourceCap === "function" ? this.village.getResourceCap() : 1200;
      const woodVal = Math.floor(this.village.wood);
      const stoneVal = Math.floor(this.village.stone);
      const grainVal = Math.floor(this.village.grain);
      this.statWoodEl.textContent = this.formatCompactStat(woodVal);
      if (this.statWoodEl.parentElement) {
        this.statWoodEl.parentElement.title = `Gỗ: ${woodVal}/${resCap} (Xây Kho Lúa & Chợ để tăng sức chứa)`;
      }
      if (this.statStoneEl) {
        this.statStoneEl.textContent = this.formatCompactStat(stoneVal);
        if (this.statStoneEl.parentElement) {
          this.statStoneEl.parentElement.title = `Đá: ${stoneVal}/${resCap} (Xây Kho Lúa & Chợ để tăng sức chứa)`;
        }
      }
      this.statGrainEl.textContent = this.village.starving
        ? `${this.formatCompactStat(grainVal)}!`
        : this.formatCompactStat(grainVal);
      if (this.statGrainEl.parentElement) {
        this.statGrainEl.parentElement.title = this.village.starving
          ? `⚠ THIẾU LƯƠNG THỰC (${grainVal}/${resCap}): Dân làm chậm -25%! Hãy gặt Lúa hoặc niệm Mưa!`
          : `Lúa: ${grainVal}/${resCap} (Tiêu thụ nuôi dân mỗi 15s; xây Kho Lúa & Chợ để tăng trần)`;
      }
      if (typeof this.village.recalculateMaxMana === "function") {
        this.village.recalculateMaxMana(c);
      }
      this.statManaEl.textContent = `${Math.floor(this.village.mana)}/${this.village.maxMana}`;
      if (this.chipMana && typeof this.village.getMaxManaBreakdown === "function") {
        const mb = this.village.getMaxManaBreakdown(c);
        this.chipMana.title = `Đức Tin (${Math.floor(this.village.mana)}/${mb.total}, trần tối đa 600) · Đền: ${mb.base} · Đài Thần: +${mb.shrineBonus} · Kỳ Quan: +${mb.wonderBonus} · Cấp Sói: +${mb.stageBonus}`;
      }
      if (this.statDiamondEl && c.equipment) {
        const diaVal = Math.floor(c.equipment.essence || 0);
        this.statDiamondEl.textContent = this.formatCompactStat(diaVal);
      }
      const curImpVal = this.village.getImpressiveness();
      if (this.tagPop) {
        this.tagPop.textContent = `${alivePop}/${maxPop}`;
        if (this.tagPop.parentElement) this.tagPop.parentElement.title = popTooltip;
      }
      if (this.tagMana) this.tagMana.textContent = String(Math.floor(this.village.mana));
      if (this.tagImp) this.tagImp.textContent = String(curImpVal);
      if (this.tagDiamond && c.equipment) {
        this.tagDiamond.textContent = this.formatCompactStat(c.equipment.essence || 0);
      }
      this.statImpEl.textContent = String(curImpVal);
      if (this.statImpEl && this.statImpEl.parentElement && typeof this.village.getInfluenceTier === "function") {
        const infTier = this.village.getInfluenceTier();
        this.statImpEl.parentElement.title = `Uy Danh: ${curImpVal}★ · ${infTier.label} (Mở rộng Vòng Ảnh Hưởng & Đại Kì Tích: 180★ / 380★ / 650★)`;
      }

      // Đếm nhân lực theo từng nghề + Rảnh + Em bé + Cảnh báo thiếu tài nguyên / thiếu thợ!
      const roleCounts = { lumberjack: 0, miner: 0, farmer: 0, fisher: 0, builder: 0, worshipper: 0, idle: 0, children: 0 };
      let totalAdults = 0;
      for (const v of this.villagers) {
        if (!v.alive) continue;
        if (v.isChild) {
          roleCounts.children += 1;
        } else {
          totalAdults += 1;
          if (v.profession && roleCounts[v.profession] !== undefined) roleCounts[v.profession] += 1;
          else roleCounts.idle += 1;
        }
      }
      if (this.cntLumberjack) this.cntLumberjack.textContent = String(roleCounts.lumberjack);
      if (this.cntMiner) this.cntMiner.textContent = String(roleCounts.miner);
      if (this.cntFarmer) this.cntFarmer.textContent = String(roleCounts.farmer);
      if (this.cntFisher) this.cntFisher.textContent = String(roleCounts.fisher);
      if (this.cntBuilder) this.cntBuilder.textContent = String(roleCounts.builder);
      if (this.cntWorshipper) this.cntWorshipper.textContent = String(roleCounts.worshipper);
      if (this.cntIdle) this.cntIdle.textContent = String(roleCounts.idle);
      if (this.cntChildren) this.cntChildren.textContent = String(roleCounts.children);
      if (this.btnToggleWorkforce) {
        const wfTxt = this.btnToggleWorkforce.querySelector(".wf-toggle-txt");
        if (wfTxt) {
          const nextWfTxt = this.workforceAuto ? "Nhân lực: Tự động" : "Nhân lực: Thủ công";
          if (wfTxt.textContent !== nextWfTxt) wfTxt.textContent = nextWfTxt;
        }
      }

      const needWood = this.village.wood < 55 || roleCounts.lumberjack === 0;
      const needStone = this.village.stone < 35 || roleCounts.miner === 0;
      const needGrain = this.village.grain < 35 || (roleCounts.farmer === 0 && roleCounts.fisher === 0);
      const hasDockBuilt = this.village.buildings.some((b) => b.alive && b.built && b.type === "dock");
      const needFisher = hasDockBuilt && roleCounts.fisher === 0 && (this.village.seasonId === "winter" || this.village.grain < 60);
      const needBuildWork = this.village.buildings.some((b) => b.alive && (!b.built || b.hp < b.maxHp)) && roleCounts.builder === 0;
      const needMana = this.village.mana < 30 && roleCounts.worshipper === 0;

      if (this.chipWood) this.chipWood.classList.toggle("is-low", needWood);
      if (this.chipStone) this.chipStone.classList.toggle("is-low", needStone);
      if (this.chipGrain) this.chipGrain.classList.toggle("is-low", needGrain);
      if (this.chipMana) this.chipMana.classList.toggle("is-low", needMana);

      const needMap = {
        lumberjack: needWood,
        miner: needStone,
        farmer: needGrain,
        fisher: needFisher,
        builder: needBuildWork,
        worshipper: needMana,
      };
      this.roleStepGroups.forEach((grp) => {
        const job = grp.dataset.jobGroup;
        grp.classList.toggle("is-needed", Boolean(needMap[job]));
      });
      this.roleStepButtons.forEach((btn) => {
        const job = btn.dataset.roleJob;
        const delta = Number(btn.dataset.roleDelta || 0);
        if (delta < 0) {
          btn.disabled = (roleCounts[job] || 0) <= 0;
        } else {
          btn.disabled = totalAdults === 0 || (roleCounts[job] || 0) >= totalAdults;
        }
      });

      if (this.roleAlertText) {
        const missing = [];
        if (roleCounts.lumberjack === 0) missing.push("Thợ Gỗ");
        if (roleCounts.miner === 0) missing.push("Thợ Mỏ");
        if (roleCounts.farmer === 0) missing.push("Nông Dân");
        if (needBuildWork) missing.push("Thợ Xây");
        if (this.workforceAlertDot) {
          const hasUrgentRole = missing.length > 0 || Object.values(needMap).some(Boolean);
          this.workforceAlertDot.classList.toggle("hidden", !hasUrgentRole);
        }
        if (missing.length > 0) {
          this.roleAlertText.textContent = `⚠ Thiếu: ${missing.join(", ")}`;
          this.roleAlertText.title = `Thiếu: ${missing.join(", ")} (Bấm [+] / [−] để phân công)`;
        } else if (roleCounts.idle > 0) {
          this.roleAlertText.textContent = `ℹ ${roleCounts.idle} dân rảnh`;
          this.roleAlertText.title = `Có ${roleCounts.idle} dân rảnh — bấm [+] để phân nghề`;
        } else if (alivePop < this.village.getMaxPop() && this.village.grain >= 35) {
          this.roleAlertText.textContent = "♥ Đang sinh con";
          this.roleAlertText.title = "Đủ Lúa & Nhà — dân làng đang sinh con!";
        } else if (alivePop >= this.village.getMaxPop()) {
          this.roleAlertText.textContent = "🏠 Đầy nhà";
          this.roleAlertText.title = "Đầy nhà! Xây thêm Nhà Dân để sinh con";
        } else {
          this.roleAlertText.textContent = "✓ Cân bằng";
          this.roleAlertText.title = "Nhân lực cân bằng";
        }
      }

      // Đồng bộ Tag Thần Thú Hợp Nhất trên thanh HUD trên cùng (Máu · Nộ · Đói + Trạng thái)
      if (this.wolfTagGroup) {
        const hpPct = Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100));
        const ultPct = Math.max(0, Math.min(100, Math.floor(c.ultCharge || 0)));
        const aliveHostiles = this.waves ? this.waves.getAliveEnemies().length : 0;
        const inCombat = aliveHostiles > 0;
        const quickArch = typeof c.getArchetype === "function" ? c.getArchetype() : null;
        if (quickArch && quickArch.id && quickArch.id !== "origin") {
          this.recordArchetypeUnlocked(quickArch.id);
        }
        if (this.wolfTagIcon && quickArch) {
          this.wolfTagIcon.textContent = quickArch.icon || "🐺";
        }
        if (this.wolfTagHpFill) this.wolfTagHpFill.style.width = `${hpPct.toFixed(0)}%`;
        if (this.wolfTagUltFill) this.wolfTagUltFill.style.width = `${ultPct}%`;
        if (this.wolfTagHungerFill) this.wolfTagHungerFill.style.width = `${Math.max(0, Math.min(100, hungerPct))}%`;
        if (this.wolfTagUltBadge) this.wolfTagUltBadge.textContent = ultPct >= 100 ? "NỘ!" : `${ultPct}%`;
        if (this.wolfTagStatus) {
          const archShort =
            quickArch && quickArch.id !== "origin"
              ? quickArch.name.split(" ").slice(0, 2).join(" ")
              : `Mức ${stage.level}`;
          this.wolfTagStatus.textContent =
            hpPct < 38 ? "Nguy!" : inCombat ? "Chiến" : hungerPct >= 58 ? "Đói!" : archShort;
        }
        this.wolfTagGroup.classList.toggle("is-low-hp", hpPct < 40);
        this.wolfTagGroup.classList.toggle("is-hungry", hungerPct >= 55);
        this.wolfTagGroup.classList.toggle("is-ult-ready", ultPct >= 100);
        this.wolfTagGroup.classList.toggle("is-alert", hpPct < 40 || hungerPct >= 62);
        if (this.wolfTagAlertDot) {
          const hasWolfAlert = Boolean(c && c.learningWindow && c.learningWindow.timer > 0);
          this.wolfTagAlertDot.classList.toggle("hidden", !hasWolfAlert);
        }
        if (this.btnMind) {
          this.btnMind.title = `Sói Thần (${stage.name} · Lớn ${Math.floor(c.growth)}%) · Máu ${Math.ceil(c.hp)}/${c.maxHp} · Nộ ${ultPct}% · Đói ${hungerPct}% [Phím C]`;
        }
      }

      this.syncAutoTrials();
      const buildBtnPairs = [
        [this.btnBuildHouse, "house"],
        [this.btnBuildGranary, "granary"],
        [this.btnBuildDock, "dock"],
        [this.btnBuildMarket, "market"],
        [this.btnBuildSchool, "school"],
        [this.btnBuildTower, "tower"],
        [this.btnBuildShrine, "shrine"],
        [this.btnBuildWonder, "wonder"],
      ];
      for (let i = 0; i < buildBtnPairs.length; i++) {
        const btn = buildBtnPairs[i][0];
        const bType = buildBtnPairs[i][1];
        if (!btn) continue;
        if (!btn.dataset.baseTitle) {
          btn.dataset.baseTitle = btn.title || "";
        }
        const cur = this.village.getBuildingCount(bType);
        const max = this.village.getBuildingLimit(bType);
        const canMore = cur < max;
        const capEl = btn.querySelector(".bld-cap");
        if (capEl) {
          const capText = max <= 1 ? `${cur}/${max}` : String(cur);
          if (capEl.textContent !== capText) capEl.textContent = capText;
          capEl.classList.toggle("is-max", !canMore);
        }
        const cost = typeof this.village.getBuildingCost === "function" ? this.village.getBuildingCost(bType) : null;
        const costEl = btn.querySelector("small");
        if (cost && costEl) {
          const parts = [];
          if (cost.wood) parts.push(`${cost.wood}G`);
          if (cost.stone) parts.push(`${cost.stone}Đ`);
          if (cost.mana) parts.push(`${cost.mana}M`);
          const nextCostTxt = parts.join("·");
          if (costEl.textContent !== nextCostTxt) costEl.textContent = nextCostTxt;
        }
        btn.classList.toggle("is-dim", !canMore || !this.village.canAffordBuilding(bType));
        const nextTitle = canMore
          ? btn.dataset.baseTitle
          : `Đã đạt tối đa (${max}/${max}) — hãy nâng cấp công trình hiện có hoặc phá dỡ để xây mới`;
        if (btn.title !== nextTitle) btn.title = nextTitle;
      }
      const syncSpellButton = (btn, key) => {
        if (!btn) return;
        const cd = Math.ceil((this.spellCooldowns && this.spellCooldowns[key]) || 0);
        btn.classList.toggle("is-dim", cd > 0 || !this.village.canCastSpell(key));
        const smallEl = btn.querySelector("small");
        if (smallEl) {
          const nextTxt = cd > 0 ? `⏳ ${cd}s` : `${this.village.getSpellCost(key)}M`;
          if (smallEl.textContent !== nextTxt) smallEl.textContent = nextTxt;
        }
      };
      syncSpellButton(this.btnSpellRain, "rain");
      syncSpellButton(this.btnSpellLightning, "lightning");
      syncSpellButton(this.btnSpellShield, "shield");
      syncSpellButton(this.btnSpellMeteor, "meteor");
      const spPower = this.getDivineSpellPower();
      const estLight = Math.round(95 * spPower);
      const estMeteor = Math.round(180 * spPower);
      const estAltarHeal = Math.round(85 * spPower);
      if (this.btnSpellLightning) {
        const ltTitle = `Giáng Sét (${this.village.getSpellCost("lightning")}M · Hồi 3.5s): ~${estLight} ST + 8% MaxHP (x1.5 Bão/Ướt, x2 Kraken) & Ngắt Chiêu Boss [Phím 2 · Thần Lực ×${spPower.toFixed(2)}]`;
        if (this.btnSpellLightning.title !== ltTitle) this.btnSpellLightning.title = ltTitle;
      }
      if (this.btnSpellShield) {
        const shTitle = `Khiên Thánh (${this.village.getSpellCost("shield")}M · Hồi 8s): Hồi máu Sói & sửa +${estAltarHeal} HP Đền Thờ/công trình [Phím 3 · Thần Lực ×${spPower.toFixed(2)}]`;
        if (this.btnSpellShield.title !== shTitle) this.btnSpellShield.title = shTitle;
      }
      if (this.btnSpellMeteor) {
        const mtTitle = `Thiên Thạch (${this.village.getSpellCost("meteor")}M · Hồi 10s): ~${estMeteor} ST + 14% MaxHP diện rộng (7% lên Boss) & Ngắt Chiêu Boss [Phím 4 · Thần Lực ×${spPower.toFixed(2)}]`;
        if (this.btnSpellMeteor.title !== mtTitle) this.btnSpellMeteor.title = mtTitle;
      }
      if (this.btnCallWave) {
        const isActive = this.waves.state === "ACTIVE";
        const earlyBase = this.waves.state === "COUNTDOWN" && this.waves.countdown > 15 ? 12 : 6;
        const earlyDia = this.waves.difficulty === "nightmare" ? Math.round(earlyBase * 1.25) : earlyBase;
        this.btnCallWave.classList.toggle("is-dim", isActive);
        const waveHtml = isActive
          ? `⚔ Đợt ${this.waves.waveNumber} <small>(${this.waves.enemies.length} quái)</small>`
          : this.waves.state === "WARNING"
          ? `⚠ Đổ bộ ngay!`
          : `⚔ Gọi Đợt ${this.waves.waveNumber + 1} <small>(+${earlyDia}💎)</small>`;
        if (this._lastWaveBtnHtml !== waveHtml) {
          this._lastWaveBtnHtml = waveHtml;
          this.btnCallWave.innerHTML = waveHtml;
        }
      }
      this.syncPeacePauseUI();

      // Đồng bộ Bảng Tâm Trí Sói (Creature Mind Panel)
      this.mindStageEl.textContent = `Mức ${stage.level}/10 · ${stage.name} (${c.drawHeight}px)`;
      if (this.mindGrowthPct) this.mindGrowthPct.textContent = `${c.growth.toFixed(1)}%`;
      if (this.btnWolfLvDown) this.btnWolfLvDown.disabled = stage.level <= 1;
      if (this.btnWolfLvUp) this.btnWolfLvUp.disabled = stage.level >= 10;
      this.mindGrowthFill.style.width = `${Math.min(100, c.growth)}%`;
      this.mindEnergyFill.style.width = `${Math.round(c.energy)}%`;
      this.mindEnergyText.textContent = `${Math.round(c.energy)}%`;
      this.mindMoodFill.style.width = `${Math.round(c.mood)}%`;
      this.mindMoodText.textContent = c.getMoodLabel();
      if (this.mindHpText) this.mindHpText.textContent = `${Math.ceil(c.hp)}/${c.maxHp}`;
      if (this.mindAtkText) this.mindAtkText.textContent = String(c.atk);
      if (this.mindShrineTag) {
        const sb = this.village.getShrineBuffs();
        this.mindShrineTag.classList.toggle("hidden", sb.effectiveCount <= 0);
        this.mindShrineTag.textContent = `⛩ x${sb.effectiveCount}`;
      }
      if (this.mindBondText) this.mindBondText.textContent = c.getBondLabel();
      if (this.mindCreativityText) this.mindCreativityText.textContent = `${Math.round(c.creativity)}%`;
      const rainPct = Math.round(c.spellKnowledge ? c.spellKnowledge.rain : 0);
      const lightPct = Math.round(c.spellKnowledge ? c.spellKnowledge.lightning : 0);
      const shieldPct = Math.round(c.spellKnowledge ? c.spellKnowledge.shield || 0 : 0);
      if (this.mindSpellRainPct) this.mindSpellRainPct.textContent = `${rainPct}%`;
      if (this.mindSpellRainFill) this.mindSpellRainFill.style.width = `${rainPct}%`;
      if (this.mindSpellLightPct) this.mindSpellLightPct.textContent = `${lightPct}%`;
      if (this.mindSpellLightFill) this.mindSpellLightFill.style.width = `${lightPct}%`;
      if (this.mindSpellShieldPct) this.mindSpellShieldPct.textContent = `${shieldPct}%`;
      if (this.mindSpellShieldFill) this.mindSpellShieldFill.style.width = `${shieldPct}%`;
      this.mindThoughtEl.textContent = c.currentThought;

      // Spec 2: Đồng bộ Thần Tích (Divine Traits) trong Bảng Tâm Trí
      if (this.mindTraitsList && window.BW2Blessings && window.BW2Blessings.DIVINE_TRAITS) {
        const traitIds = Array.isArray(c.divineTraits) ? c.divineTraits : [];
        const traitSig = traitIds.join(",");
        if (this.mindTraitCount) {
          const totalPool = Array.isArray(window.BW2Blessings.DIVINE_TRAIT_ORDER)
            ? window.BW2Blessings.DIVINE_TRAIT_ORDER.length
            : 12;
          const nonLegacyCount = traitIds.filter((id) => id !== "legacy_echo").length;
          this.mindTraitCount.textContent = `${nonLegacyCount}/${totalPool}`;
        }
        if (this._lastDivineTraitSig !== traitSig) {
          this._lastDivineTraitSig = traitSig;
          if (traitIds.length === 0) {
            this.mindTraitsList.innerHTML =
              '<span class="blessing-empty">Khen/Phạt Sói, đánh bại Kraken hoặc thắng Đấu Sói để khắc Thần Tích!</span>';
          } else {
            this.mindTraitsList.innerHTML = traitIds
              .map((id) => {
                const def = window.BW2Blessings.DIVINE_TRAITS[id];
                if (!def) return "";
                return `<span class="trait-chip" style="border-color:${def.accent || "#f0ca6b"}" title="${def.name}: ${def.desc}">${def.icon} ${def.name}</span>`;
              })
              .filter(Boolean)
              .join("");
          }
        }
      }

      // Spec 2: Đồng bộ Dây Xích Mềm (Soft Leash)
      if (this.wolfLeashButtons && this.wolfLeashButtons.length > 0) {
        const curLeash = c.leashMode || "free";
        this.wolfLeashButtons.forEach((btn) => {
          const isAct = btn.dataset.leashMode === curLeash;
          btn.classList.toggle("is-active", isAct);
          btn.setAttribute("aria-pressed", isAct ? "true" : "false");
        });
      }

      // Spec 2: Đồng bộ #wolfFeedbackPill (Cửa sổ Khen/Phạt 6.5s)
      if (this.wolfFeedbackPill) {
        const lw = c.learningWindow;
        const showFb = Boolean(
          !this.hudHidden &&
            this.sessionState === "PLAYING" &&
            lw &&
            lw.timer > 0 &&
            !this.isCombatPopupBlocked()
        );
        this.wolfFeedbackPill.classList.toggle("hidden", !showFb);
        if (showFb) {
          if (this.wolfFeedbackLabel) {
            const fmtAct = global.BW2 && typeof global.BW2.formatActionLabel === "function" ? global.BW2.formatActionLabel : (s) => s;
            const cleanLbl = fmtAct(lw.label || lw.action || "hành động");
            const nextTxt = `Sói vừa ${cleanLbl}`;
            if (this.wolfFeedbackLabel.textContent !== nextTxt) this.wolfFeedbackLabel.textContent = nextTxt;
          }
          if (this.wolfFeedbackFill) {
            const pct = Math.max(0, Math.min(100, (lw.timer / Math.max(0.5, lw.maxTime || lw.maxTimer || 6.5)) * 100));
            this.wolfFeedbackFill.style.width = `${pct.toFixed(1)}%`;
          }
        }
      }

      const arch = typeof c.getArchetype === "function" ? c.getArchetype() : null;
      if (this.mindPersonalityTitle && c.getPersonalityTitle) {
        this.mindPersonalityTitle.textContent = c.getPersonalityTitle();
        if (arch && arch.color) this.mindPersonalityTitle.style.color = arch.color;
      }
      if (this.mindDoctrineBadge && typeof c.getAlignmentDoctrine === "function") {
        const doc = c.getAlignmentDoctrine();
        let auraDesc = "⚖ Bản Năng Cân Bằng · Hài hòa giữa bảo hộ và dã tính";
        if (doc.id === "good") {
          auraDesc = "☀️ Thánh Lang Hiền Hòa · Hào quang che chở làng và dân quân";
        } else if (doc.id === "evil") {
          auraDesc = "🔥 Hỏa Lang Hung Dữ · Bản năng săn mồi mãnh liệt và uy áp";
        }
        const orgTitle = typeof c.getOrganicTitle === "function" ? c.getOrganicTitle() : "";
        const ss = global.BW2 && global.BW2.SoulSystem;
        const tribeObj =
          ss && ss.TRIBE_TRAITS && this.village && this.village.tribeTraitId
            ? ss.TRIBE_TRAITS[this.village.tribeTraitId]
            : null;
        const tribePrefix = tribeObj ? `${tribeObj.name} · ` : "";
        this.mindDoctrineBadge.textContent = orgTitle
          ? `${tribePrefix}${orgTitle} · ${auraDesc}`
          : `${tribePrefix}${auraDesc}`;
        this.mindDoctrineBadge.classList.toggle("is-good", doc.id === "good");
        this.mindDoctrineBadge.classList.toggle("is-evil", doc.id === "evil");
        this.mindDoctrineBadge.classList.toggle("is-neutral", doc.id === "neutral");
      }
      if (this.mindQuirkBadge && typeof c.getLivingQuirk === "function") {
        const q = c.getLivingQuirk();
        const ss = global.BW2 && global.BW2.SoulSystem;
        const muts = Array.isArray(c.wildMutations) ? c.wildMutations : [];
        const mutNames = muts
          .map((id) => (ss && ss.WOLF_WILD_MUTATIONS && ss.WOLF_WILD_MUTATIONS[id] ? `${ss.WOLF_WILD_MUTATIONS[id].icon} ${ss.WOLF_WILD_MUTATIONS[id].name}` : id))
          .filter(Boolean);
        const mutSuffix = mutNames.length > 0 ? ` · Thiên Ý: ${mutNames.join(", ")}` : "";
        this.mindQuirkBadge.textContent = `${q.icon} Bản sắc: ${q.name} — ${q.desc}${mutSuffix}`;
      }
      if (this.mindPulseBadge && this.village && typeof this.village.getPulseState === "function") {
        const ps = this.village.getPulseState();
        const echoCount = Array.isArray(this.pendingConsequences) ? this.pendingConsequences.length : 0;
        const echoStr = echoCount > 0 ? " · Có dư âm đang âm ỉ" : "";
        const ssPulse = global.BW2 && global.BW2.SoulSystem;
        const seaState =
          typeof this.getSeaKarmaState === "function"
            ? this.getSeaKarmaState()
            : ssPulse && typeof ssPulse.computeSeaKarmaState === "function"
              ? ssPulse.computeSeaKarmaState(this.seaKarma || 0)
              : null;
        const seaStr = seaState && seaState.id !== "sea_calm" ? ` · ${seaState.icon} ${seaState.label}` : "";
        const boonIds = Array.isArray(this.islandBoons) ? this.islandBoons : [];
        const boonLabels = boonIds
          .map((id) => (ssPulse && ssPulse.ISLAND_BOONS && ssPulse.ISLAND_BOONS[id] ? `${ssPulse.ISLAND_BOONS[id].icon} ${ssPulse.ISLAND_BOONS[id].name}` : ""))
          .filter(Boolean);
        const boonStr = boonLabels.length > 0 ? ` · Di tích: ${boonLabels.join(", ")}` : "";
        const endMeta =
          this.islandEndingId && ssPulse && ssPulse.ISLAND_ENDINGS ? ssPulse.ISLAND_ENDINGS[this.islandEndingId] : null;
        const endStr = endMeta ? ` · ${endMeta.icon} ${endMeta.title}` : "";
        this.mindPulseBadge.textContent = `Nhịp tim làng: ${ps.label}${seaStr}${boonStr}${echoStr}${endStr}`;
        this.mindPulseBadge.style.color = ps.color;
      }
      if (this.mindMemoryList) {
        const mems = Array.isArray(c.wolfMemories) ? c.wolfMemories : [];
        const sig = mems.map((m) => `${m.wave}:${m.text}`).join("|");
        if (this._lastMemorySig !== sig) {
          this._lastMemorySig = sig;
          this.mindMemoryList.innerHTML =
            mems.length > 0
              ? mems
                  .map(
                    (m) =>
                      `<li class="mem-tone-${m.tone || "pragmatic"}">${m.wave > 0 ? `<span class="mem-wave">Đợt ${m.wave}</span> · ` : ""}${m.text}</li>`
                  )
                  .join("")
              : `<li class="mem-empty">Sói đang lặng lẽ ghi nhớ những lựa chọn đầu tiên của Ngài...</li>`;
        }
      }
      const foreshadowEl = this.mindForeshadow || document.getElementById("mindForeshadow");
      if (foreshadowEl) {
        const ssFore = global.BW2 && global.BW2.SoulSystem;
        const hint =
          ssFore && typeof ssFore.pickPendingOmenHint === "function"
            ? ssFore.pickPendingOmenHint(this.pendingConsequences)
            : null;
        if (hint) {
          const fullHint = `✦ Điềm báo đang ủ: ${hint}`;
          if (foreshadowEl.textContent !== fullHint) foreshadowEl.textContent = fullHint;
          foreshadowEl.classList.remove("hidden");
        } else {
          foreshadowEl.classList.add("hidden");
        }
      }
      const chronListEl = this.mindChronicleList || document.getElementById("mindChronicleList");
      if (chronListEl) {
        const recentChron = Array.isArray(this.chronicle) ? this.chronicle.slice(-4).reverse() : [];
        const chronSig = recentChron.map((ch) => `${ch.wave}:${ch.text}`).join("|");
        if (this._lastChronSig !== chronSig) {
          this._lastChronSig = chronSig;
          chronListEl.innerHTML =
            recentChron.length > 0
              ? recentChron
                  .map(
                    (ch) =>
                      `<li>${ch.wave > 0 ? `<span class="mem-wave">Đợt ${ch.wave}</span> · ` : ""}${ch.icon || "📜"} ${ch.text}</li>`
                  )
                  .join("")
              : `<li class="mem-empty">Hòn đảo đang chờ dấu ấn nhân quả đầu tiên của Ngài...</li>`;
        }
      }
      if (arch) {
        if (this.mindPersonalityBox) {
          this.mindPersonalityBox.style.borderColor = arch.id !== "origin" ? arch.color : "#44606e";
        }
        if (this.mindArchPassive) this.mindArchPassive.textContent = `✦ Nội tại: ${arch.passiveShort}`;
        if (this.mindArchUlt) this.mindArchUlt.textContent = `🌟 Tuyệt kỹ: ${arch.ultName} — ${arch.ultShort}`;
        if (this.mindArchHint) this.mindArchHint.textContent = arch.hint;
      }
      const traitLevelLabel = (val) => {
        if (val < 20) return "Rất thấp";
        if (val < 40) return "Thấp";
        if (val < 60) return "Cân bằng";
        if (val < 80) return "Cao";
        return "Rất cao";
      };
      if (c.personality) {
        const kVal = Math.round(c.personality.kindness);
        const dVal = Math.round(c.personality.diligence);
        const aVal = Math.round(c.personality.autonomy);
        const sVal = Math.round(c.personality.spirituality);
        if (this.pFillKind) this.pFillKind.style.width = `${kVal}%`;
        if (this.pFillDil) this.pFillDil.style.width = `${dVal}%`;
        if (this.pFillAuto) this.pFillAuto.style.width = `${aVal}%`;
        if (this.pFillSpir) this.pFillSpir.style.width = `${sVal}%`;
        if (this.pValKind) this.pValKind.textContent = traitLevelLabel(kVal);
        if (this.pValDil) this.pValDil.textContent = traitLevelLabel(dVal);
        if (this.pValAuto) this.pValAuto.textContent = traitLevelLabel(aVal);
        if (this.pValSpir) this.pValSpir.textContent = traitLevelLabel(sVal);
      }
      if (this.archPathGrid && typeof c.getArchetypeProgress === "function") {
        const list = c.getArchetypeProgress();
        const sig = list.map((it) => `${it.id}:${Math.round(it.pct / 10)}:${it.active ? 1 : 0}`).join("|");
        if (this._lastArchPathSig !== sig) {
          this._lastArchPathSig = sig;
          this.archPathGrid.innerHTML = list
            .map(
              (it) =>
                `<div class="arch-path-tile ${it.active ? "is-active" : ""}" style="--arch-col:${it.color}" title="${it.icon} ${it.name}">` +
                `<span class="arch-tile-ico">${it.icon}</span>` +
                `<span class="arch-tile-name">${it.short}</span>` +
                `<span class="arch-tile-pct">${it.active ? "★" : ""}</span>` +
                `<span class="arch-tile-bar"><span style="width:${it.pct}%;background:${it.color}"></span></span>` +
                `</div>`
            )
            .join("");
        }
      }

      const describeHabitWeight = (w, isForbidden) => {
        if (isForbidden || w <= 0.12) return "🚫 Cấm";
        if (w < 0.55) return "Ít làm";
        if (w < 1.15) return "Bình thường";
        if (w < 1.75) return "Quen làm";
        return "★ Rất thích";
      };
      for (const [key, els] of Object.entries(this.mindWeightEls)) {
        if (!els || !els.fill || !els.val) continue;
        const wVal = c.weights[key] ?? 1;
        els.fill.style.width = `${Math.round((wVal / 3.0) * 100)}%`;
        const dec = c.habitDecrees ? c.habitDecrees[key] : null;
        const habitLabel = describeHabitWeight(wVal, dec === "forbid");
        els.val.textContent = habitLabel;
        els.val.title = dec ? `🔒 Thánh Chỉ đã khắc (${habitLabel})` : `Thói quen: ${habitLabel} (chờ Sói thỉnh ý)`;
        if (els.val.parentElement && els.val.parentElement.style) {
          els.val.parentElement.style.gridTemplateColumns = "74px 1fr auto";
        }
        els.val.classList.toggle("is-allow", dec === "allow");
        els.val.classList.toggle("is-forbid", dec === "forbid");
        els.val.classList.toggle("is-free", dec === "free");
      }

      // Đồng bộ danh sách 20 Tương Tác Đảo trong Bảng Tâm Trí (Thánh Chỉ khóa cứng theo Thiên Ý)
      const islandKeys = (global.BW2 && global.BW2.ISLAND_INTERACTION_KEYS) || [];
      const islandMeta = (global.BW2 && global.BW2.ISLAND_INTERACTIONS) || {};
      if (this.islandDecreeList && islandKeys.length > 0) {
        if (!this._boundIslandDecreeList) {
          this._boundIslandDecreeList = true;
          this.islandDecreeList.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-island-decree]");
            if (!btn) return;
            e.stopPropagation();
            this.sfx.ensureContext();
            const act = btn.dataset.islandDecree;
            const res = this.creature.cycleHabitDecree(act);
            if (res && res.locked) {
              this.sfx.error();
              if (this.particles && this.creature) {
                this.particles.spawnText(this.creature.x, this.creature.y - this.creature.drawHeight - 16, "🔒 Thánh Chỉ đã khắc vào Thiên Ý!", "#ffe27a", 18);
              }
            } else {
              this.sfx.pickup();
              this.saveProgress();
              this.syncHUD();
            }
          });
        }
        const sig = islandKeys.map((k) => `${k}:${c.habitDecrees[k] || "?"}`).join("|");
        if (this._lastIslandDecreeSig !== sig) {
          this._lastIslandDecreeSig = sig;
          const decidedCount = islandKeys.filter((k) => Boolean(c.habitDecrees[k])).length;
          if (this.islandDecreeCount) this.islandDecreeCount.textContent = `${decidedCount}/${islandKeys.length}`;
          const fmtAct = global.BW2 && typeof global.BW2.formatActionLabel === "function" ? global.BW2.formatActionLabel : (k) => ACTION_LABELS[k] || k;
          this.islandDecreeList.innerHTML = islandKeys
            .map((k) => {
              const dec = c.habitDecrees[k];
              const icon = (islandMeta[k] && islandMeta[k].icon) || "✦";
              const label = fmtAct(k);
              const badge = dec === "allow" ? "✅" : dec === "forbid" ? "❌" : dec === "free" ? "⚖" : "?";
              const cls = dec === "allow" ? "is-allow" : dec === "forbid" ? "is-forbid" : dec === "free" ? "is-free" : "";
              const tip = dec ? "🔒 Thánh Chỉ đã khắc theo Thiên Ý" : "Chờ Sói tự Thỉnh Ý hành động này";
              return `<div class="island-decree-row"><span>${icon} ${label}</span><button class="mw-decree-btn ${cls}" type="button" data-island-decree="${k}" title="${tip}">${badge}</button></div>`;
            })
            .join("");
        }
      }

      if (this._lastLogSig !== c.memoryLog.join("|")) {
        this._lastLogSig = c.memoryLog.join("|");
        const fmtAct = global.BW2 && typeof global.BW2.formatActionLabel === "function" ? global.BW2.formatActionLabel : (k) => ACTION_LABELS[k] || k;
        this.mindLogEl.innerHTML = c.memoryLog
          .map((line) => {
            const cleanLine = String(line || "").replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (tok) => fmtAct(tok));
            return `<li>${cleanLine}</li>`;
          })
          .join("");
      }

      const miracleReady = c.canUseMiracle();
      this.btnCreatureMiracle.classList.toggle("is-dim", !miracleReady);
      if (rainPct < 100 && lightPct < 100 && shieldPct < 100) {
        this.btnCreatureMiracle.textContent = `Học Phép (Mưa ${rainPct}% · Sét ${lightPct}% · Khiên ${shieldPct}%)`;
      } else if (c.isEvil() && lightPct >= 100) {
        this.btnCreatureMiracle.textContent = "⚡ Sói Niệm Sét";
      } else if (rainPct >= 100) {
        this.btnCreatureMiracle.textContent = "☁ Sói Niệm Mưa";
      } else if (shieldPct >= 100) {
        this.btnCreatureMiracle.textContent = "🛡 Sói Niệm Khiên";
      } else {
        this.btnCreatureMiracle.textContent = "⚡ Sói Niệm Sét";
      }

      // Hiển thị Bảng Thỉnh Ý Thần Linh khi Sói Thần dừng lại chờ Thánh Chỉ (KHÔNG bao giờ hiện khi đang giao tranh!)
      const waitingDecree = Boolean(!this.isCombatPopupBlocked() && c.aiState === "WAITING_DECREE" && c.pendingQuestion);
      if (this.oracleModal) {
        const wasHidden = this.oracleModal.classList.contains("hidden");
        this.oracleModal.classList.toggle("hidden", !waitingDecree);
        if (waitingDecree && this.oracleQuestion) {
          this.oracleQuestion.textContent = c.pendingQuestion.questionText || c.pendingQuestion.text || "";
          if (this.oracleTraitPreview && typeof c.getOracleHintText === "function") {
            this.oracleTraitPreview.textContent = c.getOracleHintText(c.pendingQuestion.action);
          }
        }
        if (wasHidden !== !waitingDecree) {
          this.syncGuideUI();
        }
      }

      if (this.equipBadgeCount && c.equipment) {
        this.equipBadgeCount.textContent = String(c.equipment.inventory.length);
      }
      if (rainPct >= 100 || lightPct >= 100 || shieldPct >= 100) {
        this.recordTrialProgress("spell_master", 1);
      }
      if (
        (c.observedActs && (c.observedActs.pet || 0) + (c.observedActs.slap || 0) > 0) ||
        (c.equipment && SLOT_ORDER.some((s) => Boolean(c.equipment.equipped[s])))
      ) {
        this.recordTrialProgress("equip_item", 1);
      }
      this.syncDifficultyUI();
      if (this.btnWolfSkillE && typeof c.getQuakeRoarMeta === "function") {
        const metaE = c.getQuakeRoarMeta();
        const cdE = Math.ceil(c.quakeRoarCooldown || 0);
        const readyE = metaE.unlocked && cdE <= 0 && !c.isStunned();
        this.btnWolfSkillE.classList.toggle("is-ready", readyE);
        this.btnWolfSkillE.classList.toggle("is-dim", !readyE);
        this.btnWolfSkillE.classList.toggle("is-locked", !metaE.unlocked);
        this.btnWolfSkillE.title = metaE.unlocked
          ? `${metaE.icon} ${metaE.name}: ${metaE.desc} [Phím E · Hồi 14s]`
          : "🔒 Gầm Địa Chấn mở khóa ở Mức 5 [Phím E]";
        const eHtml = !metaE.unlocked
          ? '<span class="lbl-full">🔒 Lv5</span><span class="lbl-short">🔒5</span>'
          : cdE > 0
            ? `<span class="lbl-full">🌊 ${cdE}s</span><span class="lbl-short">🌊${cdE}</span>`
            : '<span class="lbl-full">🌊 E</span><span class="lbl-short">🌊E</span>';
        if (this._lastSkillEHtml !== eHtml) {
          this._lastSkillEHtml = eHtml;
          this.btnWolfSkillE.innerHTML = eHtml;
        }
      }
      if (this.btnWolfSkillT && typeof c.getAegisCoatMeta === "function") {
        const metaT = c.getAegisCoatMeta();
        const cdT = Math.ceil(c.aegisCoatCooldown || 0);
        const readyT = metaT.unlocked && cdT <= 0 && !c.isStunned();
        this.btnWolfSkillT.classList.toggle("is-ready", readyT);
        this.btnWolfSkillT.classList.toggle("is-dim", !readyT);
        this.btnWolfSkillT.classList.toggle("is-locked", !metaT.unlocked);
        this.btnWolfSkillT.title = metaT.unlocked
          ? `${metaT.icon} ${metaT.name}: ${metaT.desc} [Phím T · Hồi 18s]`
          : "🔒 Khiên Nguyên Tố mở khóa ở Mức 8 [Phím T]";
        const tHtml = !metaT.unlocked
          ? '<span class="lbl-full">🔒 Lv8</span><span class="lbl-short">🔒8</span>'
          : cdT > 0
            ? `<span class="lbl-full">🛡 ${cdT}s</span><span class="lbl-short">🛡${cdT}</span>`
            : '<span class="lbl-full">🛡 T</span><span class="lbl-short">🛡T</span>';
        if (this._lastSkillTHtml !== tHtml) {
          this._lastSkillTHtml = tHtml;
          this.btnWolfSkillT.innerHTML = tHtml;
        }
      }
      if (this.btnWolfLv7Skill && typeof c.getLv7SkillMeta === "function") {
        const meta = c.getLv7SkillMeta();
        const cd = Math.ceil(c.lv7SkillCooldown || 0);
        const ready = meta.unlocked && cd <= 0 && !c.isStunned();
        this.btnWolfLv7Skill.classList.toggle("is-ready", ready);
        this.btnWolfLv7Skill.classList.toggle("is-dim", !ready);
        this.btnWolfLv7Skill.classList.toggle("is-locked", !meta.unlocked);
        this.btnWolfLv7Skill.classList.toggle("is-evil", meta.unlocked && meta.mode === "evil");
        this.btnWolfLv7Skill.title = meta.unlocked
          ? `${meta.icon} ${meta.name}: ${meta.desc} [Phím Q]`
          : `🔒 Mở khóa kỹ năng chủ động khi Sói đạt Mức 7 (2 Chân) [Phím Q]`;
        const lv7Html = !meta.unlocked
          ? '<span class="lbl-full">🔒 Kỹ năng Lv7</span><span class="lbl-short">🔒 Lv7</span>'
          : cd > 0
            ? `<span class="lbl-full">${meta.icon} ${meta.shortName} <small>${cd}s</small></span><span class="lbl-short">${meta.icon} ${cd}s</span>`
            : `<span class="lbl-full">${meta.icon} ${meta.shortName}!</span><span class="lbl-short">${meta.icon} Q!</span>`;
        if (this._lastLv7SkillHtml !== lv7Html) {
          this._lastLv7SkillHtml = lv7Html;
          this.btnWolfLv7Skill.innerHTML = lv7Html;
        }
      }
      if (this.btnWolfUlt) {
        const ultPct = Math.floor(c.ultCharge || 0);
        const ready = ultPct >= 100;
        const ultIcon = (arch && arch.icon) || "🌟";
        const ultLabel = (arch && arch.ultName) || "Tuyệt Kỹ";
        const shortReady = c.isEvil() ? "NỘ" : "LINH HỒN";
        this.btnWolfUlt.classList.toggle("is-ready", ready);
        this.btnWolfUlt.classList.toggle("is-dim", !ready);
        if (arch) {
          this.btnWolfUlt.title = `${arch.icon} ${arch.ultName} (${arch.name}): ${arch.ultShort} [Phím R]`;
        }
        const ultHtml = ready
          ? `<span class="lbl-full">${ultIcon} ${ultLabel.toUpperCase()}!</span><span class="lbl-short">${ultIcon} ${shortReady}!</span>`
          : `<span class="lbl-full">${ultIcon} Tuyệt Kỹ <small>(${ultPct}%)</small></span><span class="lbl-short">${ultIcon} ${ultPct}%</span>`;
        if (this._lastUltBtnHtml !== ultHtml) {
          this._lastUltBtnHtml = ultHtml;
          this.btnWolfUlt.innerHTML = ultHtml;
        }
      }
      this.syncBlessingsUI();
      if (this.btnAltarBloom) {
        const bloomLeft = Math.ceil(this.altarBloomBoostTimer || 0);
        this.btnAltarBloom.classList.toggle("is-dim", this.village.mana < 15);
        const sm = this.btnAltarBloom.querySelector("small");
        if (sm) sm.textContent = bloomLeft > 0 ? `x2 (${bloomLeft}s)` : "15M";
      }
      if (this.btnOffering) {
        const cd = Math.ceil(this.offeringCooldown || 0);
        const canOffer = cd <= 0 && this.village.wood >= 40 && this.village.stone >= 25 && this.village.grain >= 25;
        this.btnOffering.classList.toggle("is-dim", !canOffer);
        this.btnOffering.disabled = cd > 0;
        const sm = this.btnOffering.querySelector("small");
        if (sm) sm.textContent = cd > 0 ? `Hồi ${cd}s` : "40G·25Đ·25L";
      }
      if (this.btnAltarEconomyMenu) {
        const econReady = [this.btnAltarBloom, this.btnOffering].some(
          (btn) => Boolean(btn && !btn.disabled && !btn.classList.contains("is-dim"))
        );
        this.btnAltarEconomyMenu.classList.toggle("has-ready", econReady);
      }
      if (this.btnFestival) {
        const isFest = (this.village.festivalTimer || 0) > 0;
        const pct = Math.floor(this.village.festivalBlessing || 0);
        const canEarly = !isFest && pct >= 60 && this.village.grain >= 80;
        this.btnFestival.classList.toggle("is-active-festival", isFest || canEarly);
        if (this.festivalPctText) {
          this.festivalPctText.textContent = isFest
            ? `${Math.ceil(this.village.festivalTimer)}s!`
            : canEarly
              ? "Mở ngay!"
              : `${pct}%`;
        }
      }
      if (this.upgradeTabBadge) {
        const up = c.apexUpgrades || {};
        const hasCapstone = ["hp", "atk", "speed", "magic", "defense"].some((k) => (up[k] || 0) >= 8);
        const waveNum = this.waves ? this.waves.waveNumber || 0 : 0;
        const unlocked = hasCapstone || waveNum >= 11 || (typeof c.isApexUnlocked === "function" && c.isApexUnlocked());
        this.upgradeTabBadge.textContent = unlocked ? "★" : "🔒";
        this.upgradeTabBadge.classList.toggle("is-unlocked", unlocked);
      }
      this.syncExpansionHUD();
      this.syncQuestUI();
      this.syncGuideUI();
      if (this.activeMindTab === "equip") {
        this.syncEquipmentUI();
      } else if (this.activeMindTab === "upgrade") {
        this.syncUpgradeUI();
      }
    },

    setMindTab(tab) {
      this.activeMindTab = tab === "equip" ? "equip" : tab === "upgrade" ? "upgrade" : "mind";
      if (this.btnTabMind) {
        this.btnTabMind.classList.toggle("is-active", this.activeMindTab === "mind");
        this.btnTabMind.setAttribute("aria-selected", this.activeMindTab === "mind" ? "true" : "false");
      }
      if (this.btnTabEquip) {
        this.btnTabEquip.classList.toggle("is-active", this.activeMindTab === "equip");
        this.btnTabEquip.setAttribute("aria-selected", this.activeMindTab === "equip" ? "true" : "false");
      }
      if (this.btnTabUpgrade) {
        this.btnTabUpgrade.classList.toggle("is-active", this.activeMindTab === "upgrade");
        this.btnTabUpgrade.setAttribute("aria-selected", this.activeMindTab === "upgrade" ? "true" : "false");
      }
      if (this.mindTabMind) this.mindTabMind.classList.toggle("hidden", this.activeMindTab !== "mind");
      if (this.mindTabEquip) this.mindTabEquip.classList.toggle("hidden", this.activeMindTab !== "equip");
      if (this.mindTabUpgrade) this.mindTabUpgrade.classList.toggle("hidden", this.activeMindTab !== "upgrade");
      if (this.mindPanel) this.mindPanel.classList.toggle("is-equip-wide", this.activeMindTab === "equip");
      this.syncDrawerButtons();
      if (this.activeMindTab === "equip") {
        this._lastInvSig = null;
        this.syncEquipmentUI();
      } else if (this.activeMindTab === "upgrade") {
        this.syncUpgradeUI();
      }
    },

    /** Hiện dòng cảnh báo ngắn ngay trong bảng Nâng Cấp Sói (tự ẩn sau 2s) */
    showApexNotice(msg) {
      if (!this.apexUnlockedBox || !msg) return;
      let el = this.apexUnlockedBox.querySelector(".apex-inline-warn");
      if (!el) {
        el = document.createElement("div");
        el.className = "apex-inline-warn";
        el.setAttribute("role", "alert");
        el.style.cssText =
          "margin:6px 0 8px;padding:6px 10px;border-radius:6px;background:rgba(165,36,24,0.28);border:1px solid rgba(255,124,97,0.55);color:#ffd2c7;font-size:12px;font-weight:600;text-align:center;";
        if (this.apexUpgradeList && this.apexUpgradeList.parentNode === this.apexUnlockedBox) {
          this.apexUnlockedBox.insertBefore(el, this.apexUpgradeList);
        } else {
          this.apexUnlockedBox.appendChild(el);
        }
      }
      el.textContent = `⚠ ${msg}`;
      el.classList.remove("hidden");
      if (this._apexWarnTimer) clearTimeout(this._apexWarnTimer);
      this._apexWarnTimer = setTimeout(() => {
        if (el) el.classList.add("hidden");
      }, 2000);
    },

    /** Đồng bộ Tab Đột Phá Đã Thức Tỉnh (tự động ở Mức 7 & Mức 10) & Lò Rèn Vô Hạn (Đợt 11+) */
    syncUpgradeUI() {
      const c = this.creature;
      if (!c) return;
      if (this.apexLockedBox) this.apexLockedBox.classList.add("hidden");
      if (this.apexUnlockedBox) this.apexUnlockedBox.classList.remove("hidden");

      const curDiamond = Math.floor((c.equipment && c.equipment.essence) || 0);
      if (this.apexDiamondVal) this.apexDiamondVal.textContent = String(curDiamond);

      // Lò Rèn Vô Hạn (mở khóa từ Đợt 11+)
      const waveNum = this.waves ? this.waves.waveNumber || 0 : 0;
      const endlessUnlocked = waveNum >= 11;
      if (this.apexEndlessBox) {
        this.apexEndlessBox.classList.toggle("hidden", !endlessUnlocked);
        if (endlessUnlocked && typeof c.getEndlessUpgradeCost === "function") {
          const armorCost = c.getEndlessUpgradeCost("armor");
          const mightCost = c.getEndlessUpgradeCost("might");
          if (this.btnEndlessArmor && armorCost) {
            this.btnEndlessArmor.textContent = `🛡 Rèn Giáp Vô Hạn (Lv.${armorCost.level} · ${armorCost.diamond}💎)`;
            this.btnEndlessArmor.classList.toggle("is-dim", curDiamond < armorCost.diamond);
          }
          if (this.btnEndlessMight && mightCost) {
            const apexShred = typeof c.getApexBonuses === "function" ? c.getApexBonuses().endlessHpShredPct || 0 : 0;
            this.btnEndlessMight.textContent = `⚔ Rèn Lực Vô Hạn (Lv.${mightCost.level} · ${mightCost.diamond}💎)`;
            this.btnEndlessMight.title = `+4.5% ATK mũ, +3% ST phép & +0.18% MaxHP/cấp (tối đa 4.5% · hiện +${apexShred}% MaxHP)`;
            this.btnEndlessMight.classList.toggle("is-dim", curDiamond < mightCost.diamond);
          }
        }
      }

      if (!this.apexUpgradeList) return;
      const defs = typeof c.getApexUpgradeDefs === "function" ? c.getApexUpgradeDefs() : {};
      const up = c.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      const order = ["hp", "atk", "speed", "magic", "defense"];
      const awakenedKeys = order.filter((key) => defs[key] && Math.floor(Number(up[key]) || 0) >= 8);
      const stageLv = typeof c.getStageLevel === "function" ? c.getStageLevel() : 1;

      const sig = `cap:${awakenedKeys.join(",")}|lv:${stageLv}|end:${endlessUnlocked ? 1 : 0}`;
      if (this._lastApexSig === sig) return;
      this._lastApexSig = sig;

      if (awakenedKeys.length === 0) {
        this.apexUpgradeList.innerHTML =
          '<div class="apex-card"><p class="apex-intro">Đạt Mức 7 &amp; Mức 10 để Sói tự thức tỉnh Đột Phá ngẫu nhiên.</p></div>';
        return;
      }

      const cardsHtml = awakenedKeys
        .map((key) => {
          const def = defs[key];
          return `
            <div class="apex-card">
              <div class="apex-card-head">
                <span class="apex-card-name">${def.icon} ${def.capstoneTitle}</span>
                <span class="apex-card-lv">★ Đã Thức Tỉnh</span>
              </div>
              <div class="apex-card-capstone is-unlocked">
                ${def.name}: ${def.capstoneDesc}
              </div>
            </div>
          `;
        })
        .join("");
      const nextHint =
        awakenedKeys.length < 2
          ? '<p class="apex-intro">Đạt Mức 10 để Sói tự thức tỉnh thêm 1 Đột Phá ngẫu nhiên.</p>'
          : "";
      this.apexUpgradeList.innerHTML = cardsHtml + nextHint;
    },

    syncEquipmentUI() {
      const { EQUIP_SLOTS, RARITIES, ELEMENTS, SET_DEFS } = global.BW2;
      const eqMgr = this.creature && this.creature.equipment;
      if (!eqMgr) return;
      const evil = this.creature.isEvil();

      if (this.equipBadgeCount) this.equipBadgeCount.textContent = String(eqMgr.inventory.length);
      if (this.equipEssenceText) this.equipEssenceText.textContent = String(eqMgr.essence);
      if (this.equipInvCount) this.equipInvCount.textContent = `${eqMgr.inventory.length}/${eqMgr.maxInventory}`;
      if (this.btnAutoSalvage) {
        const tier = eqMgr.autoSalvageTier || "off";
        const tierTextMap = {
          off: "Tự Rã: Tắt",
          common: "Tự Rã: Thường",
          rare: "Tự Rã: ≤ Hiếm",
          epic: "Tự Rã: ≤ Sử Thi",
        };
        this.btnAutoSalvage.textContent = tierTextMap[tier] || tierTextMap.off;
        this.btnAutoSalvage.classList.toggle("is-active", tier !== "off");
      }

      if (this.equipSlotsGrid) {
        const cards = this.equipSlotsGrid.querySelectorAll("[data-slot]");
        cards.forEach((card) => {
          const slot = card.dataset.slot;
          const item = eqMgr.equipped[slot];
          const nameEl = card.querySelector(".eq-slot-name");
          card.classList.toggle("is-selected", Boolean(item && item.uid === eqMgr.selectedItemId));
          if (item) {
            const r = RARITIES[item.rarity] || RARITIES.common;
            card.style.borderColor = r.border;
            if (nameEl) {
              nameEl.textContent = (item.locked ? "🔒 " : "") + eqMgr.getItemDisplayName(item, evil);
              nameEl.style.color = r.color;
            }
          } else {
            card.style.borderColor = "#39515a";
            if (nameEl) {
              nameEl.textContent = "Trống";
              nameEl.style.color = "#8ba4ad";
            }
          }
        });
      }

      if (this.equipSetSummary) {
        const st = this.creature.equipStats || {};
        const lines = [];
        for (const setId of Object.keys(SET_DEFS)) {
          const cnt = (st.setCounts && st.setCounts[setId]) || 0;
          if (cnt > 0) {
            const sd = SET_DEFS[setId];
            lines.push(`<strong style="color:${sd.color}">${sd.name} (${cnt}/4)</strong>`);
            if (cnt >= 2) lines.push(`• ${sd.twoPieceDesc}`);
            if (cnt >= 4) lines.push(`• ${sd.fourPieceDesc}`);
          }
        }
        this.equipSetSummary.innerHTML = lines.length > 0 ? lines.join("<br>") : "Chưa kích hoạt Hiệu Ứng Bộ (2/4 món).";
      }

      if (this.equipInventoryGrid) {
        const sig =
          eqMgr.inventory.map((i) => `${i.uid}:${i.level}:${i.rarity}:${i.locked ? 1 : 0}`).join("|") +
          "|" +
          (eqMgr.selectedItemId || "");
        if (this._lastInvSig !== sig) {
          this._lastInvSig = sig;
          this.equipInventoryGrid.innerHTML = "";
          for (let i = 0; i < eqMgr.maxInventory; i++) {
            const item = eqMgr.inventory[i];
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "equip-inv-cell";
            if (item) {
              const r = RARITIES[item.rarity] || RARITIES.common;
              const slotMeta = EQUIP_SLOTS[item.slot];
              btn.style.borderColor = r.border;
              btn.style.background = r.bg;
              btn.classList.toggle("is-selected", item.uid === eqMgr.selectedItemId);
              btn.title = (item.locked ? "🔒 " : "") + eqMgr.getItemDisplayName(item, evil);
              btn.innerHTML = `${item.locked ? `<span class="eq-cell-lock">🔒</span>` : ""}<span>${slotMeta.icon}</span>${item.level > 0 ? `<span class="eq-cell-lv">+${item.level}</span>` : ""}`;
              btn.addEventListener("click", () => {
                eqMgr.selectedItemId = item.uid;
                this.syncEquipmentUI();
              });
            } else {
              btn.disabled = true;
              btn.innerHTML = `<span style="opacity:0.25">·</span>`;
            }
            this.equipInventoryGrid.appendChild(btn);
          }
        }
      }

      if (this.equipInspector) {
        const sel = eqMgr.selectedItemId ? eqMgr.getItemById(eqMgr.selectedItemId) : null;
        if (!sel) {
          this.equipInspector.classList.add("hidden");
          if (this.equipInspectorEmpty) this.equipInspectorEmpty.classList.remove("hidden");
        } else {
          this.equipInspector.classList.remove("hidden");
          if (this.equipInspectorEmpty) this.equipInspectorEmpty.classList.add("hidden");
          const r = RARITIES[sel.rarity] || RARITIES.common;
          const elMeta = ELEMENTS[sel.element] || ELEMENTS.sea;
          const slotMeta = EQUIP_SLOTS[sel.slot];
          const isEq = eqMgr.isEquipped(sel.uid);
          this.eqInspName.textContent = (sel.locked ? "🔒 " : "") + eqMgr.getItemDisplayName(sel, evil);
          this.eqInspName.style.color = r.color;
          this.eqInspRarity.textContent = r.name;
          this.eqInspRarity.style.color = r.color;
          this.eqInspMeta.textContent = `${slotMeta.icon} ${slotMeta.label} · Hệ ${elMeta.label}${sel.setId && SET_DEFS[sel.setId] ? " · " + SET_DEFS[sel.setId].name : ""}`;

          if (typeof eqMgr.compareItemToEquipped === "function") {
            const cmp = eqMgr.compareItemToEquipped(sel, evil);
            if (this.eqInspSetNotice) {
              if (cmp.setNotices && cmp.setNotices.length > 0) {
                this.eqInspSetNotice.innerHTML = cmp.setNotices
                  .map((n) => `<span class="${n.kind === "gain" ? "set-diff-gain" : "set-diff-loss"}">${n.text}</span>`)
                  .join("");
                this.eqInspSetNotice.classList.remove("hidden");
              } else {
                this.eqInspSetNotice.innerHTML = "";
                this.eqInspSetNotice.classList.add("hidden");
              }
            }
            const htmlLines = cmp.statRows.map((row) => {
              const baseLabel = row.isLossOnly ? `<span style="opacity:0.7">${row.label}</span>` : row.label;
              if (!isEq && row.diff !== 0) {
                const fmtDiff = row.dec
                  ? (Math.round(row.diff * 10) / 10).toFixed(1).replace(/\.0$/, "")
                  : String(row.diff);
                const diffBadge =
                  row.diff > 0
                    ? ` <span style="color:#6ef5a5">(+${fmtDiff}${row.unit} ▲)</span>`
                    : ` <span style="color:#ff7b7b">(${fmtDiff}${row.unit} ▼)</span>`;
                return `<li>${baseLabel}${diffBadge}</li>`;
              }
              return `<li>${baseLabel}</li>`;
            });
            for (const extra of cmp.extraLines) {
              htmlLines.push(`<li>${extra}</li>`);
            }
            this.eqInspStats.innerHTML = htmlLines.join("");
          } else {
            if (this.eqInspSetNotice) this.eqInspSetNotice.classList.add("hidden");
            const statLines = eqMgr.getStatSummaryLines(sel, evil);
            this.eqInspStats.innerHTML = statLines.map((l) => `<li>${l}</li>`).join("");
          }

          this.btnEqToggle.textContent = isEq ? "Tháo" : "Mặc";
          const cost = eqMgr.getEnchantCost(sel);
          if (cost) {
            this.btnEqEnchant.disabled = false;
            this.btnEqEnchant.textContent = `+${sel.level + 1} (${cost.essence}💎)`;
          } else {
            this.btnEqEnchant.disabled = true;
            this.btnEqEnchant.textContent = "Tối đa +15";
          }
          this.btnEqSalvage.disabled = isEq || Boolean(sel.locked);
          this.btnEqSalvage.textContent = isEq
            ? "Đang mặc"
            : sel.locked
              ? "🔒 Đang khóa"
              : `Rã (+${eqMgr.getSalvageValue(sel)}💎)`;

          if (this.btnEqLock) {
            this.btnEqLock.textContent = sel.locked ? "🔓 Mở khóa" : "🔒 Khóa";
          }
          if (this.btnEqAscend) {
            const asc = eqMgr.getAscendCost(sel);
            if (asc) {
              const nextR = RARITIES[asc.nextRarity] || RARITIES.mythic;
              this.btnEqAscend.disabled = false;
              this.btnEqAscend.textContent = `⬆ ${nextR.name} (${asc.diamond}💎)`;
              this.btnEqAscend.classList.toggle("is-dim", eqMgr.essence < asc.diamond);
            } else {
              this.btnEqAscend.disabled = true;
              this.btnEqAscend.textContent = "★ Thần Thoại";
              this.btnEqAscend.classList.add("is-dim");
            }
          }
        }
      }
    },

    openBuildingUpgradePopup(bld) {
      if (!bld || !bld.alive || !bld.built || !this.buildingUpgradePopup) return;
      this.selectedBuilding = bld;
      const cost = bld.getUpgradeCost();
      if (this.buTitle) {
        this.buTitle.textContent = `${bld.name.toUpperCase()} · CẤP ${bld.level || 1}/${bld.maxLevel || 3}`;
      }
      const benefitMap = {
        house: "+2 Dân tối đa · +45% HP · +Uy Danh",
        granary: "+35% sản lượng Lúa · +45% HP",
        dock: "+55% sản lượng Cá đánh bắt · Tăng tỷ lệ Rương Kho Báu · +45% HP",
        market: "+75% Đức Tin & sản lượng giao thương mỗi kỳ · +45% HP",
        school: "+18% tốc độ dân & lớn nhanh · +45% tốc độ Sói học phép",
        tower: bld.level === 2 ? "Bắn 2 mục tiêu cùng lúc! · +Sát thương" : "+25% tốc bắn & sát thương · +45% HP",
        shrine: "+40% buff HP & ATK cho Sói Thần",
        wonder: "+45% Uy Danh & tốc độ hồi Đức Tin Đền",
      };
      if (this.buInfo) {
        const baseText = cost
          ? benefitMap[bld.type] || "Tăng HP và sức mạnh công trình."
          : "★★★ Công trình đã đạt cấp độ Tối Thượng!";
        const syn = this.village && typeof this.village.getBuildingSynergy === "function"
          ? this.village.getBuildingSynergy(bld)
          : null;
        if (syn && Array.isArray(syn.labels) && syn.labels.length > 0) {
          this.buInfo.innerHTML = `${baseText}<div class="bu-synergy">✦ Cộng hưởng: ${syn.labels.join(" · ")}</div>`;
        } else {
          this.buInfo.textContent = baseText;
        }
      }
      if (this.btnConfirmBuildUpgrade) {
        if (!cost) {
          this.btnConfirmBuildUpgrade.disabled = true;
          this.btnConfirmBuildUpgrade.textContent = "★ ĐÃ TỐI ĐA";
        } else {
          this.btnConfirmBuildUpgrade.disabled = false;
          const extraPart = cost.mana ? `·${cost.mana}M` : cost.essence ? `·${cost.essence}💎` : "";
          this.btnConfirmBuildUpgrade.textContent = `⬆ Nâng Cấp (${cost.wood}G·${cost.stone}Đ${extraPart})`;
        }
      }
      if (this.buWonderRelics) {
        if (bld.type === "wonder" && this.village && global.BW2 && global.BW2.WONDER_RELICS) {
          const waveNum = this.waves ? this.waves.waveNumber || 0 : 0;
          const slots =
            typeof this.village.getUnlockedWonderRelicSlots === "function"
              ? this.village.getUnlockedWonderRelicSlots(waveNum)
              : 0;
          const unlocked = Array.isArray(this.village.wonderRelics) ? this.village.wonderRelics : [];
          const nextCost =
            typeof this.village.getNextWonderRelicCost === "function"
              ? this.village.getNextWonderRelicCost()
              : null;
          const relicList = Object.values(global.BW2.WONDER_RELICS);
          const nextReqWave = unlocked.length === 0 ? 15 : 25;
          const canAfford = Boolean(
            nextCost &&
              this.village.wood >= nextCost.wood &&
              this.village.stone >= nextCost.stone &&
              this.village.grain >= nextCost.grain
          );
          const swapCost =
            typeof this.village.getSwapWonderRelicCost === "function"
              ? this.village.getSwapWonderRelicCost()
              : null;
          const canAffordSwap = Boolean(
            swapCost &&
              this.village.wood >= swapCost.wood &&
              this.village.stone >= swapCost.stone &&
              this.village.grain >= swapCost.grain
          );
          const rowsHtml = relicList
            .map((relic) => {
              const owned = unlocked.includes(relic.id);
              let actionHtml = "";
              if (owned) {
                actionHtml = `<span class="bu-relic-tag is-owned">✓ Đã khắc</span>`;
              } else if (unlocked.length < slots && nextCost) {
                actionHtml = `<button class="mythic-btn btn-gold bu-relic-btn ${canAfford ? "" : "is-dim"}" type="button" data-wonder-relic="${relic.id}" title="${relic.desc}">Khắc (${nextCost.wood}G·${nextCost.stone}Đ·${nextCost.grain}L)</button>`;
              } else if (unlocked.length >= 2 && swapCost) {
                actionHtml = `<button class="mythic-btn btn-cyan bu-relic-btn ${canAffordSwap ? "" : "is-dim"}" type="button" data-wonder-swap="${relic.id}" title="Đổi Thánh Tích ô 2 sang ${relic.name || relic.id}">🔄 Đổi vào ô 2 (${swapCost.wood}G·${swapCost.stone}Đ·${swapCost.grain}L)</button>`;
              } else {
                actionHtml = `<span class="bu-relic-tag is-locked">🔒 Mở ở Đợt ${nextReqWave}</span>`;
              }
              return `<div class="bu-relic-row ${owned ? "is-owned" : ""}">` +
                `<div class="bu-relic-info">` +
                `<strong class="bu-relic-name">${relic.name || relic.label || relic.id}</strong>` +
                `<small class="bu-relic-desc">${relic.desc}</small>` +
                `</div>` +
                actionHtml +
                `</div>`;
            })
            .join("");
          this.buWonderRelics.innerHTML =
            `<div class="bu-relic-header"><span>✦ Thánh Tích Kỳ Quan (${unlocked.length}/${slots} ô · Chọn tối đa 2/3)</span><small>Đợt ${waveNum}</small></div>` +
            rowsHtml;
          this.buWonderRelics.classList.remove("hidden");
          if (!this._buWonderRelicsBound) {
            this._buWonderRelicsBound = true;
            this.buWonderRelics.addEventListener("click", (ev) => {
              const swapBtn = ev.target && ev.target.closest ? ev.target.closest("[data-wonder-swap]") : null;
              if (swapBtn) {
                const newRelicId = swapBtn.getAttribute("data-wonder-swap");
                const curList = this.village && Array.isArray(this.village.wonderRelics) ? this.village.wonderRelics : [];
                if (!newRelicId || curList.length < 2 || typeof this.village.swapWonderRelic !== "function") return;
                const oldRelicId = curList[curList.length - 1];
                const swapRes = this.village.swapWonderRelic(oldRelicId, newRelicId, this.particles, this.sfx);
                if (swapRes && swapRes.ok) {
                  if (this.creature && this.creature.equipment && typeof this.creature.equipment.setSalvageBonusMult === "function") {
                    this.creature.equipment.setSalvageBonusMult(this.village.hasWonderRelic("ancient_forge") ? 1.2 : 1.0);
                  }
                  if (typeof this.saveProgress === "function") this.saveProgress();
                  if (this.selectedBuilding) this.openBuildingUpgradePopup(this.selectedBuilding);
                  if (typeof this.syncHUD === "function") this.syncHUD();
                } else {
                  if (this.sfx && typeof this.sfx.error === "function") this.sfx.error();
                  if (this.particles && this.selectedBuilding && swapRes && swapRes.reason) {
                    this.particles.spawnText(this.selectedBuilding.x, this.selectedBuilding.y - (this.selectedBuilding.h || 72) - 18, swapRes.reason, "#ff8a75", 17);
                  }
                }
                return;
              }
              const btn = ev.target && ev.target.closest ? ev.target.closest("[data-wonder-relic]") : null;
              if (!btn) return;
              const relicId = btn.getAttribute("data-wonder-relic");
              if (!relicId || !this.village || typeof this.village.unlockWonderRelic !== "function") return;
              const curWave = this.waves ? this.waves.waveNumber || 0 : 0;
              const res = this.village.unlockWonderRelic(relicId, curWave, this.particles, this.sfx);
              if (res && res.ok) {
                if (this.creature && this.creature.equipment && typeof this.creature.equipment.setSalvageBonusMult === "function") {
                  this.creature.equipment.setSalvageBonusMult(this.village.hasWonderRelic("ancient_forge") ? 1.2 : 1.0);
                }
                if (typeof this.saveProgress === "function") this.saveProgress();
                if (this.selectedBuilding) this.openBuildingUpgradePopup(this.selectedBuilding);
                if (typeof this.syncHUD === "function") this.syncHUD();
              } else {
                if (this.sfx && typeof this.sfx.error === "function") this.sfx.error();
                if (this.particles && this.selectedBuilding && res && res.reason) {
                  this.particles.spawnText(this.selectedBuilding.x, this.selectedBuilding.y - (this.selectedBuilding.h || 72) - 18, res.reason, "#ff8a75", 17);
                }
              }
            });
          }
        } else {
          this.buWonderRelics.classList.add("hidden");
          this.buWonderRelics.innerHTML = "";
        }
      }
      this._demolishConfirmId = null;
      if (this.btnDemolishBuilding) {
        const pct = (bld.level || 1) >= 2 ? "75%" : "50%";
        this.btnDemolishBuilding.textContent = `🔨 Phá Dỡ (Hoàn ${pct})`;
        this.btnDemolishBuilding.style.background = "rgba(160,40,40,0.28)";
      }
      this.buildingUpgradePopup.classList.remove("hidden");
      this.updateBuildingUpgradePopupPosition();
    },

    closeBuildingUpgradePopup() {
      this.selectedBuilding = null;
      this._demolishConfirmId = null;
      if (this.btnDemolishBuilding) {
        this.btnDemolishBuilding.textContent = "🔨 Phá Dỡ (Hoàn 50%)";
        this.btnDemolishBuilding.style.background = "rgba(160,40,40,0.28)";
      }
      if (this.buildingUpgradePopup) this.buildingUpgradePopup.classList.add("hidden");
    },

    updateBuildingUpgradePopupPosition() {
      const shared = getShared();
      const CANVAS_W = shared.getCanvasW ? shared.getCanvasW() : 960;
      const CANVAS_H = shared.getCanvasH ? shared.getCanvasH() : 540;
      if (!this.selectedBuilding || !this.selectedBuilding.alive || !this.buildingUpgradePopup) return;
      const sp = this.camera.worldToScreen(this.selectedBuilding.x, this.selectedBuilding.y - this.selectedBuilding.h - 14);
      const isWonder = this.selectedBuilding.type === "wonder";
      const pw = isWonder ? 268 : 228;
      const ph = isWonder ? 344 : 186;
      const safe = this.getHudSafeInsets();
      const maxX = Math.max(14, CANVAS_W - safe.rightSafe - pw);
      const px = Math.max(14, Math.min(maxX, sp.x - pw / 2));
      const py = Math.max(safe.topSafe, Math.min(CANVAS_H - safe.bottomSafe - ph, sp.y - ph));
      this.buildingUpgradePopup.style.left = `${((px / CANVAS_W) * 100).toFixed(2)}%`;
      this.buildingUpgradePopup.style.top = `${((py / CANVAS_H) * 100).toFixed(2)}%`;
    },

    getGuideStep() {
      if (this.tutorialDone || this.guideDismissed) return 0;
      const step = Number(this.tutorialStep) || 0;
      return step >= 1 && step <= 4 ? step : 0;
    },

    syncGuideUI() {
      const step = this.getGuideStep();
      if (this.btnAssignLumberjack) this.btnAssignLumberjack.classList.toggle("guide-highlight", step === 1);
      if (this.btnBuildTower) this.btnBuildTower.classList.toggle("guide-highlight", false);
      if (!this.guideBanner) return;
      const oracleOpen = Boolean(this.oracleModal && !this.oracleModal.classList.contains("hidden"));
      const tutActive = Boolean(this.tutorialManager && this.tutorialManager.isActive());
      if (step === 0 || oracleOpen || tutActive) {
        this.guideBanner.classList.add("hidden");
        return;
      }
      const STEP_TEXTS = {
        1: "✋ Bước 1/4: Nhấc 1 người dân thả vào Rừng hoặc Mỏ Đá để đổi nghề nhanh",
        2: "🏠 Bước 2/4: Mở tab Xây và đặt 1 Nhà Dân (hoặc bấm vào nhà để nâng cấp/phá dỡ)",
        3: "⚡ Bước 3/4: Dùng phép ☁ Mưa rồi giật ⚡ Sét để kích hoạt Combo Sét Lan",
        4: "🐟 Bước 4/4: Canh Luồng Cá Thần ven biển — khi Kraken trồi lên, cứu Sói bằng Bàn Tay hoặc ⚡ Sét!",
      };
      this.guideBanner.classList.remove("hidden");
      if (this.guideStepBadge) this.guideStepBadge.textContent = `BƯỚC ${step}/4`;
      if (this.guideStepText) {
        this.guideStepText.textContent = STEP_TEXTS[step] || "";
      }
    },

    openRecordsModal() {
      if (!this.recordsModal) return;
      this.records = this.loadRecords();
      if (this.creature && typeof this.creature.getArchetype === "function") {
        const curArch = this.creature.getArchetype();
        if (curArch && curArch.id && curArch.id !== "origin") {
          this.recordArchetypeUnlocked(curArch.id);
        }
      }
      if (this.waves && this.waves.wavesCleared > this.records.bestWave) {
        this.recordBestWave(this.waves.wavesCleared);
      }

      if (this.recBestWave) this.recBestWave.textContent = `Đợt ${this.records.bestWave}`;
      if (this.recTotalKraken) this.recTotalKraken.textContent = String(this.records.totalKrakenDefeated);
      if (this.recTotalKills) this.recTotalKills.textContent = String(this.records.totalEnemiesKilled);
      if (this.recDuelsWon) this.recDuelsWon.textContent = String(this.records.duelsWon || 0);
      if (this.recNightmareClear) {
        this.recNightmareClear.textContent = this.records.clearedNightmare ? "🔥 Đã Chinh Phục" : "🔒 Chưa";
      }

      const archDefs = (window.BW2 && window.BW2.ARCHETYPES) || {};
      const order = [
        { id: "guardian", icon: "🛡", name: "Hộ Vệ Nhân Từ", color: "#7df5b8" },
        { id: "feral", icon: "⚔", name: "Chiến Lang Hoang Dã", color: "#ff9052" },
        { id: "free_spirit", icon: "⚖", name: "Thần Thú Tự Do", color: "#ffe27a" },
        { id: "tyrant", icon: "🔥", name: "Bạo Chúa Đảo Thần", color: "#ff4d38" },
        { id: "mystic", icon: "🌙", name: "Ẩn Sĩ Huyền Bí", color: "#c59eff" },
      ];
      const unlockedSet = new Set(this.records.unlockedArchetypes || []);
      if (this.recArchCount) this.recArchCount.textContent = `${unlockedSet.size}/5`;
      if (this.recordsArchetypeGrid) {
        this.recordsArchetypeGrid.innerHTML = order
          .map((item) => {
            const meta = archDefs[item.id] || item;
            const unlocked = unlockedSet.has(item.id);
            return `<div class="record-arch-badge ${unlocked ? "is-unlocked" : "is-locked"}" style="--arch-color:${meta.color || item.color}" title="${meta.passiveShort || meta.name}">
              <span class="record-arch-ico" aria-hidden="true">${meta.icon || item.icon}</span>
              <span class="record-arch-name">${meta.name || item.name}</span>
              <span class="record-arch-state">${unlocked ? "✦ Đã mở" : "🔒 Chưa"}</span>
            </div>`;
          })
          .join("");
      }

      const mBossDefs = (window.BW2 && window.BW2.MILESTONE_BOSSES) || {};
      const badgeOrder = [
        { badgeId: "milestone_admiral", label: (mBossDefs.dread_admiral && mBossDefs.dread_admiral.name) || "☠️ Hải Tặc Vương Hắc Triều" },
        { badgeId: "milestone_leviathan", label: (mBossDefs.abyssal_leviathan && mBossDefs.abyssal_leviathan.name) || "❄️ Cự Thú Băng Hải" },
        { badgeId: "milestone_archmage", label: (mBossDefs.void_archmage && mBossDefs.void_archmage.name) || "🔥 Pháp Sư Hư Không" },
      ];
      const badgeSet = new Set(Array.isArray(this.records.milestoneBadges) ? this.records.milestoneBadges : []);
      const waveList = Array.isArray(this.records.milestoneWaves) ? this.records.milestoneWaves : [];
      const recMilestoneCountEl = this.recMilestoneCount || document.getElementById("recMilestoneCount");
      const recMilestoneBadgesEl = this.recMilestoneBadges || document.getElementById("recMilestoneBadges");
      if (recMilestoneCountEl) recMilestoneCountEl.textContent = `${badgeSet.size}/3`;
      if (recMilestoneBadgesEl) {
        const conquered = badgeOrder.filter((b) => badgeSet.has(b.badgeId)).map((b) => b.label);
        if (conquered.length === 0) {
          recMilestoneBadgesEl.textContent = "Chưa chinh phục Đại Boss Mốc 10";
        } else {
          const waveSuffix = waveList.length > 0 ? ` · Mốc: ${waveList.map((n) => `W${n}`).join(", ")}` : "";
          recMilestoneBadgesEl.textContent = `${conquered.join(" · ")}${waveSuffix}`;
        }
      }

      // Đợt 3: Bộ sưu tập 6 Kết Cục Thiên Ý đã mở khóa
      const ssRec = window.BW2 && window.BW2.SoulSystem;
      const endingDefs = (ssRec && ssRec.ISLAND_ENDINGS) || {};
      const endingKeys = Object.keys(endingDefs);
      const unlockedEndingsSet = new Set(Array.isArray(this.records.unlockedEndings) ? this.records.unlockedEndings : []);
      const recEndingCountEl = this.recEndingCount || document.getElementById("recEndingCount");
      const recEndingsGridEl = this.recEndingsGrid || document.getElementById("recEndingsGrid");
      if (recEndingCountEl) recEndingCountEl.textContent = `${unlockedEndingsSet.size}/${endingKeys.length || 6}`;
      if (recEndingsGridEl && endingKeys.length > 0) {
        recEndingsGridEl.innerHTML = endingKeys
          .map((eid) => {
            const em = endingDefs[eid];
            const unlocked = unlockedEndingsSet.has(eid);
            return `<div class="record-arch-badge ${unlocked ? "is-unlocked" : "is-locked"}" style="--arch-color:${em.color || "#ffe27a"}" title="${em.endlessBuffText || em.title}">
              <span class="record-arch-ico" aria-hidden="true">${em.icon}</span>
              <span class="record-arch-name">${em.title}</span>
              <span class="record-arch-state">${unlocked ? "✦ Đã mở" : "🔒 Chưa"}</span>
            </div>`;
          })
          .join("");
      }
      this.recordsModal.classList.remove("hidden");
    },

    closeRecordsModal() {
      if (this.recordsModal) this.recordsModal.classList.add("hidden");
    },

    /** Gói 2 + Đợt 3: Bảng Vinh Danh Thần Thú & Kết Cục Đảo Độc Bản khi vượt qua Đợt 10 -> Mở Chế độ Vô Tận */
    showVictoryModal() {
      if (this.victoryShown || !this.victoryModal) return;
      this.victoryShown = true;
      const pop = this.getTotalPop();
      const imp = this.village.getImpressiveness();
      const lvl = this.creature.getStageInfo().level;
      const score = pop * 15 + imp + lvl * 35;
      const rank = score >= 520 ? "HẠNG S" : score >= 360 ? "HẠNG A" : "HẠNG B";

      // Xác định Kết Cục Đảo Độc Bản dựa trên toàn bộ hành trình Thiên Ý
      const ss = window.BW2 && window.BW2.SoulSystem;
      const doc = this.creature && typeof this.creature.getAlignmentDoctrine === "function" ? this.creature.getAlignmentDoctrine() : null;
      const pulse = this.village && typeof this.village.getPulseState === "function" ? this.village.getPulseState() : { devotion: 55, dread: 15 };
      let ending = null;
      if (ss && typeof ss.resolveIslandEnding === "function") {
        ending =
          this.islandEndingId && ss.ISLAND_ENDINGS && ss.ISLAND_ENDINGS[this.islandEndingId]
            ? ss.ISLAND_ENDINGS[this.islandEndingId]
            : ss.resolveIslandEnding({
                doctrineId: doc ? doc.id : "neutral",
                devotion: pulse.devotion,
                dread: pulse.dread,
                wildMutationsCount: Array.isArray(this.creature.wildMutations) ? this.creature.wildMutations.length : 0,
                wildSparkCount: this.creature.wildSparkCount || 0,
                totalIgnored: (this.ignoredPetitionsCount || 0) + (this.ignoredDilemmasCount || 0),
              });
      }
      if (ending) {
        this.islandEndingId = ending.id;
        if (typeof this.syncEndingBuffsToSubsystems === "function") {
          this.syncEndingBuffsToSubsystems();
        }
        if (typeof this.recordEndingUnlocked === "function") {
          this.recordEndingUnlocked(ending.id);
        }
        if (typeof this.recordChronicle === "function") {
          this.recordChronicle(ending.icon, `Kết cục Đợt 10: ${ending.title}`, "destiny");
        }
      }

      if (this.victoryRank) {
        this.victoryRank.textContent = ending ? `${rank} · ${ending.icon} ${ending.title.toUpperCase()}` : rank;
      }
      if (this.victorySummary) {
        this.victorySummary.textContent = ending
          ? `${ending.epilogue} (${ending.endlessBuffText})`
          : `Bạn và ${this.creature.getPersonalityTitle()} đã bảo vệ Đảo Thần Thoại qua 10 đợt Hải Quái!`;
      }
      if (this.victoryStats) {
        const baseStats = [
          `<span>👥 Dân số: <b>${pop}</b></span>`,
          `<span>★ Tráng lệ: <b>${imp}</b></span>`,
          `<span>🐺 Mức Sói: <b>${lvl}/10</b></span>`,
          `<span>⚔ Quái hạ gục: <b>${this.waves.totalKilled}</b></span>`,
        ];
        const recentChronicle = Array.isArray(this.chronicle) ? this.chronicle.slice(-3) : [];
        if (recentChronicle.length > 0) {
          baseStats.push(
            `<span style="grid-column:1/-1;text-align:left;line-height:1.4">📜 <b>Biên Niên Sử Đảo:</b><br>${recentChronicle
              .map((ch) => `• ${ch.icon} Đợt ${ch.wave}: ${ch.text}`)
              .join("<br>")}</span>`
          );
        }
        this.victoryStats.innerHTML = baseStats.join("");
      }
      if (typeof this.saveProgress === "function") this.saveProgress();
      this.victoryModal.classList.remove("hidden");
      this.sfx.growUp();
    },
  };
})(window);

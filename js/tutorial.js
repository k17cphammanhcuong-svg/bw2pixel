/**
 * js/tutorial.js
 * Hệ thống Tutorial tương tác 5 bước dạng state machine (`step: 0..4` hoặc `-1` khi inactive).
 * Lưu tiến trình hoàn thành bằng localStorage key `bw2_tutorial_done`.
 * Thiết kế non-blocking (pointer-events: none trên container) + fail-safe 15 giây chống kẹt trên iPhone 11.
 */
(function (global) {
  "use strict";
  global.BW2 = global.BW2 || {};

  const STORAGE_KEY = "bw2_tutorial_done";
  const FAILSAFE_MS = 15000;

  const STEPS = [
    {
      index: 0,
      badge: "BƯỚC 1/5 · BÀN TAY THẦN",
      html: "Chào Thần Chủ! Nhấc <strong>tài nguyên</strong> thả vào Đền/Kho, hoặc nhấc <strong>người dân</strong> thả vào Rừng/Mỏ để đổi nghề nhanh.",
      trigger: "resource_deposited",
      position: "top",
    },
    {
      index: 1,
      badge: "BƯỚC 2/5 · VÒNG ẢNH HƯỞNG",
      html: "Mở bảng <strong>Xây dựng</strong> và đặt 1 công trình trong <strong>Vòng Ảnh Hưởng</strong> để tăng Uy Danh ★.",
      trigger: "building_placed",
      position: "top",
    },
    {
      index: 2,
      badge: "BƯỚC 3/5 · DẠY SÓI THẦN",
      html: "Sói học qua <strong>Khen / Phạt</strong> và quan sát phép của bạn. Chạm vào Sói để <strong>Vuốt ve</strong> (Thiện) hoặc <strong>Đánh</strong> (Ác).",
      trigger: "wolf_interacted",
      position: "top",
    },
    {
      index: 3,
      badge: "BƯỚC 4/5 · THỈNH CẦU ĐỨC TIN",
      html: "Dân làng đang cầu nguyện! Bấm nút <strong>Thỉnh Cầu</strong> để giúp họ, gom <strong>Đức Tin</strong> và mở rộng Vòng Ảnh Hưởng.",
      trigger: "petition_opened",
      position: "top-center",
    },
    {
      index: 4,
      badge: "BƯỚC 5/5 · TỰ DO CAI TRỊ",
      html: "Xong! Làng tự cân bằng nhân lực theo <strong>4 mùa</strong> — hãy nuôi Sói thức tỉnh Thần Tích và dẫn dắt hòn đảo theo ý bạn.",
      trigger: "tutorial_finish",
      position: "center",
    },
  ];

  function stopBubble(e) {
    if (!e) return;
    if (typeof e.stopPropagation === "function") e.stopPropagation();
  }

  class TutorialManager {
    constructor(game, opts = {}) {
      this.game = game || null;
      this.storage = opts.storage || (typeof global.localStorage !== "undefined" ? global.localStorage : null);
      this.doc = opts.document || (typeof global.document !== "undefined" ? global.document : null);
      this.failSafeMs = Number.isFinite(opts.failSafeMs) ? opts.failSafeMs : FAILSAFE_MS;

      this.step = -1; // -1 = inactive, 0..4 = active steps
      this._failSafeTimer = null;
      this._highlightedEls = [];
      this._bound = false;

      this.overlayEl = null;
      this.cardEl = null;
      this.badgeEl = null;
      this.textEl = null;
      this.btnSkip = null;
      this.btnNext = null;
      this.btnStart = null;

      this._bindDOM();
    }

    _bindDOM() {
      if (!this.doc || this._bound) return;
      this.overlayEl = this.doc.getElementById("tutorialOverlay");
      this.cardEl = this.doc.getElementById("tutorialCard");
      this.badgeEl = this.doc.getElementById("tutorialBadge");
      this.textEl = this.doc.getElementById("tutorialText");
      this.btnSkip = this.doc.getElementById("btnTutorialSkip");
      this.btnNext = this.doc.getElementById("btnTutorialNext");
      this.btnStart = this.doc.getElementById("btnTutorialStart");

      const blockEvents = ["pointerdown", "touchstart", "mousedown"];
      const wireBtn = (btn, handler) => {
        if (!btn) return;
        for (const ev of blockEvents) {
          btn.addEventListener(ev, stopBubble, { passive: true });
        }
        btn.addEventListener("click", (e) => {
          stopBubble(e);
          handler();
        });
      };

      if (this.cardEl) {
        for (const ev of blockEvents) {
          this.cardEl.addEventListener(ev, stopBubble, { passive: true });
        }
      }

      wireBtn(this.btnSkip, () => this.skip());
      wireBtn(this.btnNext, () => this.nextStep());
      wireBtn(this.btnStart, () => this.complete());
      this._bound = true;
    }

    isDone() {
      try {
        return Boolean(this.storage && this.storage.getItem(STORAGE_KEY) === "true");
      } catch {
        return false;
      }
    }

    isActive() {
      return this.step >= 0 && this.step < STEPS.length;
    }

    getStep() {
      return this.step;
    }

    _markDone() {
      try {
        if (this.storage) this.storage.setItem(STORAGE_KEY, "true");
      } catch {}
    }

    _clearDoneFlag() {
      try {
        if (this.storage) this.storage.removeItem(STORAGE_KEY);
      } catch {}
    }

    _clearFailSafeTimer() {
      if (this._failSafeTimer !== null) {
        clearTimeout(this._failSafeTimer);
        this._failSafeTimer = null;
      }
    }

    _clearHighlights() {
      for (const el of this._highlightedEls) {
        if (el && el.classList) el.classList.remove("tutorial-pulse");
      }
      this._highlightedEls = [];
    }

    _highlightEl(el) {
      if (!el || !el.classList) return;
      el.classList.add("tutorial-pulse");
      this._highlightedEls.push(el);
    }

    startIfFirstTime() {
      if (this.isDone() || this.isActive()) return false;
      if (this.game && this.game.sessionState && this.game.sessionState !== "PLAYING") return false;
      return this.start(0);
    }

    restart() {
      this._clearDoneFlag();
      return this.start(0);
    }

    start(stepIndex = 0) {
      if (stepIndex < 0 || stepIndex >= STEPS.length) {
        this.complete();
        return false;
      }
      this._bindDOM();
      this._clearFailSafeTimer();
      this._clearHighlights();
      this.step = stepIndex;

      // Bước 4: đảm bảo có Thỉnh Cầu hiện lên để người chơi bấm được ngay
      if (this.step === 3 && this.game) {
        if (!this.game.activePetition && typeof this.game.spawnVillagerPetition === "function") {
          this.game.spawnVillagerPetition();
        }
        if (typeof this.game.syncHUD === "function") {
          this.game.syncHUD();
        }
      }

      this._renderUI();
      this._applyStepHighlights();

      // Fail-safe 15 giây cho bước 1–4 (index 0..3) để không bao giờ soft-lock
      if (this.step >= 0 && this.step <= 3 && this.failSafeMs > 0) {
        this._failSafeTimer = setTimeout(() => {
          this._failSafeTimer = null;
          if (this.isActive() && this.step <= 3 && this.btnNext) {
            this.btnNext.classList.remove("hidden");
          }
        }, this.failSafeMs);
      }

      if (this.game && typeof this.game.syncGuideUI === "function") {
        this.game.syncGuideUI();
      }
      return true;
    }

    _applyStepHighlights() {
      if (!this.doc) return;
      if (this.step === 1) {
        const buildTab = this.doc.querySelector('.dock-tab-btn[data-dock-tab="build"]');
        const houseBtn = this.doc.getElementById("btnBuildHouse");
        if (buildTab) this._highlightEl(buildTab);
        if (houseBtn) this._highlightEl(houseBtn);
      } else if (this.step === 3) {
        const petAction = this.doc.getElementById("btnPetitionAction");
        const petFocus = this.doc.getElementById("btnPetitionFocus");
        const petBanner = this.doc.getElementById("petitionBanner");
        if (petAction) this._highlightEl(petAction);
        if (petFocus) this._highlightEl(petFocus);
        if (petBanner) this._highlightEl(petBanner);
      }
    }

    _renderUI() {
      if (!this.overlayEl || !this.cardEl) return;
      if (!this.isActive()) {
        this.overlayEl.classList.add("hidden");
        return;
      }
      const cfg = STEPS[this.step];
      this.overlayEl.classList.remove("hidden", "pos-top", "pos-top-center", "pos-center");
      this.overlayEl.classList.add(`pos-${cfg.position}`);

      if (this.badgeEl) this.badgeEl.textContent = cfg.badge;
      if (this.textEl) this.textEl.innerHTML = cfg.html;

      const isFinal = this.step === STEPS.length - 1;
      if (this.btnSkip) this.btnSkip.classList.toggle("hidden", isFinal);
      if (this.btnNext) this.btnNext.classList.add("hidden");
      if (this.btnStart) this.btnStart.classList.toggle("hidden", !isFinal);
    }

    notify(eventName) {
      if (!this.isActive()) return false;
      const cfg = STEPS[this.step];
      if (!cfg || cfg.trigger !== eventName) return false;
      if (this.step >= STEPS.length - 1) {
        this.complete();
      } else {
        this.start(this.step + 1);
      }
      return true;
    }

    nextStep() {
      if (!this.isActive()) return false;
      if (this.step >= STEPS.length - 1) {
        this.complete();
      } else {
        this.start(this.step + 1);
      }
      return true;
    }

    skip() {
      this._clearFailSafeTimer();
      this._clearHighlights();
      this.step = -1;
      this._markDone();
      if (this.overlayEl) this.overlayEl.classList.add("hidden");
      if (this.game && typeof this.game.syncGuideUI === "function") {
        this.game.syncGuideUI();
      }
    }

    complete() {
      this._clearFailSafeTimer();
      this._clearHighlights();
      this.step = -1;
      this._markDone();
      if (this.overlayEl) this.overlayEl.classList.add("hidden");
      if (this.game && typeof this.game.syncGuideUI === "function") {
        this.game.syncGuideUI();
      }
    }

    /** Vẽ vòng tròn sáng nhấp nháy bám theo tọa độ Sói Thần trên Canvas (chỉ vẽ ở Bước 3) */
    renderCanvasHighlight(ctx, game) {
      if (this.step !== 2 || !ctx) return;
      const g = game || this.game;
      if (!g || !g.creature) return;
      const c = g.creature;
      const t = (g.elapsed || 0) * 4.5;
      const pulse = 0.5 + 0.5 * Math.sin(t);
      const cx = c.x;
      const cy = c.y - (c.drawHeight || 96) * 0.32;
      const baseR = Math.max(46, (c.drawWidth || 96) * 0.52);
      const r = baseR + pulse * 10;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 226, 122, ${(0.55 + pulse * 0.4).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -(g.elapsed || 0) * 32;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.86, 0, Math.PI * 2);
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(124, 245, 255, ${(0.3 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  TutorialManager.STEPS = STEPS;
  TutorialManager.STORAGE_KEY = STORAGE_KEY;
  global.BW2.TutorialManager = TutorialManager;
})(typeof window !== "undefined" ? window : globalThis);

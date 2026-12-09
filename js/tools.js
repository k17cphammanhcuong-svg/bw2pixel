/**
 * js/tools.js
 * Hệ thống 2 Công cụ Huấn luyện Thần thú gọn gàng (Thưởng & Phạt) + Bàn Tay mặc định:
 * - hand   : Bàn Tay Thần mặc định (nhặt/ném vật, đút ăn, mặc trang bị, click Sói mở menu nổi)
 * - reward : ✨ Thưởng (Khen uy nghiêm: 1–2 lần thành thói quen, +HP, +Năng lượng, +Lớn, +Thiện)
 * - punish : ⚡ Phạt (Răn đe dứt khoát: 1–2 lần bỏ thói xấu & khóa hành vi 90s)
 */
(function (global) {
  "use strict";

  const { createOffscreen } = global.BW2;

  const TOOL_DEFS = {
    hand: {
      id: "hand",
      name: "Bàn Tay",
      category: "default",
      color: "#f2cf68",
      glow: "rgba(242, 207, 104, 0.50)",
      hint: "Nhặt/ném vật · Kéo trang bị lên Sói · Click Sói mở Thưởng / Phạt",
    },
    reward: {
      id: "reward",
      name: "Thưởng",
      category: "reward",
      color: "#ffe27a",
      glow: "rgba(255, 220, 110, 0.62)",
      cooldown: 0.55,
      hint: "Click/vuốt Sói để Thưởng: chỉ 1–2 lần thành thói quen (+1.15 RL, +25 HP, +2.5% Lớn)",
    },
    punish: {
      id: "punish",
      name: "Phạt",
      category: "punish",
      color: "#ff5242",
      glow: "rgba(255, 82, 66, 0.66)",
      cooldown: 0.65,
      hint: "Click/vung lên Sói để Phạt: 1–2 lần bỏ hẳn thói xấu (-1.25 RL & khóa 90s)",
    },
  };

  function normalizeToolId(id) {
    if (id === "reward_help" || id === "reward_spark") return "reward";
    if (id === "punish_improve" || id === "punish_scar") return "punish";
    return TOOL_DEFS[id] ? id : "hand";
  }

  function makeToolCanvas(w, h, drawFn) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return c;
  }

  /** Tạo sprite Pixel Art 22x24 cho 2 công cụ Thưởng / Phạt */
  function createToolSprites() {
    const sprites = {};

    // 1. Thưởng: Ngôi sao ấn quang vàng ngọc uy nghiêm
    sprites.reward = makeToolCanvas(22, 24, (ctx) => {
      ctx.fillStyle = "#24172b";
      ctx.fillRect(9, 2, 4, 20);
      ctx.fillRect(2, 9, 18, 6);
      ctx.fillRect(5, 5, 12, 14);
      ctx.fillStyle = "#e39c2b";
      ctx.fillRect(10, 3, 2, 18);
      ctx.fillRect(3, 10, 16, 4);
      ctx.fillRect(6, 6, 10, 12);
      ctx.fillStyle = "#ffe87a";
      ctx.fillRect(7, 7, 8, 10);
      ctx.fillRect(5, 11, 12, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(9, 9, 4, 5);
      ctx.fillStyle = "#7cf5ff";
      ctx.fillRect(3, 4, 2, 2);
      ctx.fillRect(17, 4, 2, 2);
      ctx.fillRect(17, 18, 2, 2);
    });

    // 2. Phạt: Roi Sét Đỏ Răn Đe
    sprites.punish = makeToolCanvas(22, 24, (ctx) => {
      ctx.fillStyle = "#181014";
      ctx.fillRect(2, 15, 7, 8);
      ctx.fillStyle = "#591d22";
      ctx.fillRect(3, 16, 5, 6);
      ctx.fillStyle = "#ff683b";
      ctx.fillRect(4, 17, 3, 2);
      ctx.fillStyle = "#ff382b";
      ctx.fillRect(7, 13, 4, 4);
      ctx.fillRect(10, 10, 5, 4);
      ctx.fillRect(7, 7, 6, 4);
      ctx.fillRect(12, 4, 6, 4);
      ctx.fillRect(16, 2, 4, 3);
      ctx.fillStyle = "#fff5c2";
      ctx.fillRect(8, 14, 2, 2);
      ctx.fillRect(11, 11, 2, 2);
      ctx.fillRect(9, 8, 2, 2);
      ctx.fillRect(14, 5, 2, 2);
      ctx.fillRect(17, 3, 2, 1);
    });

    return sprites;
  }

  class ToolManager {
    constructor() {
      this.activeTool = "hand";
      this.popupOpen = false;
      this.cooldown = 0;
      this.brushAccum = 0;
      this.sprites = createToolSprites();
    }

    getDef(id = this.activeTool) {
      return TOOL_DEFS[normalizeToolId(id)] || TOOL_DEFS.hand;
    }

    isTrainingTool() {
      return this.activeTool !== "hand";
    }

    select(toolId) {
      const norm = normalizeToolId(toolId);
      if (!TOOL_DEFS[norm]) return;
      this.activeTool = norm;
      this.brushAccum = 0;
      this.popupOpen = false;
    }

    resetToHand() {
      this.activeTool = "hand";
      this.brushAccum = 0;
    }

    togglePopup(force) {
      this.popupOpen = typeof force === "boolean" ? force : !this.popupOpen;
      return this.popupOpen;
    }

    update(dt) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    }

    /** Vẽ sprite công cụ Pixel Art thay cho con trỏ Bàn tay mặc định */
    renderToolCursor(ctx, sx, sy, time) {
      const def = this.getDef();
      const sprite = this.sprites[this.activeTool];
      if (!sprite) return false;

      const hx = Math.round(sx);
      const hy = Math.round(sy);
      const pulse = 1 + Math.sin(time * 6) * 0.12;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const rad = Math.max(8, Math.round(28 * pulse));
      const grad = ctx.createRadialGradient(hx, hy, 3, hx, hy, rad);
      grad.addColorStop(0, def.glow);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hx, hy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sprite, hx - 18, hy - 18, 40, 44);
      ctx.restore();
      return true;
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.TOOL_DEFS = TOOL_DEFS;
  global.BW2.ToolManager = ToolManager;
})(window);

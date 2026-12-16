/**
 * js/main.js
 * Đảo Thần Thoại — Black & White 2 Hi-Bit Pixel Art Engine:
 * - Tỉ lệ chuẩn sử thi Black & White 2:
 *     Người dân = 16px | Cây = 48px (3x) | Nhà/Kho = 80px (5x) | Sói Thần = 240px (15x)
 * - Vùng đất Đảo mở rộng gấp 4.5 lần (1920x1140, bán kính đảo 760x435) kèm Camera Pan (WASD/Mũi tên)
 *   và Zoom (Cuộn chuột / nút +/-) giúp vừa xây dựng toàn cảnh vừa cận cảnh dân làng dễ dàng.
 * - Đền thờ trung tâm, Quản lý Đế chế (Pop/Wood/Grain/Mana/Impressiveness), Phân công nghề nghiệp (Disciples),
 *   Xây dựng Bản thiết kế (Nhà Dân, Kho Lúa, Tượng Thần), Phép Mưa/Sét chuột phải, Bàn tay Thần thánh & RL AI.
 */
(function (global) {
  "use strict";

  const {
    AssetManager,
    SoundFX,
    createOffscreen,
    createResourceSprites,
    createVillageSprites,
    BUILDING_DEFS,
    SPELL_COSTS,
    TownAltar,
    Building,
    VillageManager,
    ToolManager,
    Villager,
    Resource,
    EQUIP_SLOTS,
    SLOT_ORDER,
    RARITIES,
    ELEMENTS,
    SET_DEFS,
    LootDrop,
    Enemy,
    WaveManager,
    FishSchool,
    KrakenBoss,
    MilitiaUnit,
    Projectile,
    Creature,
    ACTION_LABELS,
  } = global.BW2;

  let CANVAS_W = 960;
  let CANVAS_H = 540;
  const WORLD_W = 2880;
  const WORLD_H = 1728;
  const PIXEL_SCALE = 2; // 1440x864 địa hình chi tiết cao phóng 2x -> 2880x1728 mịn nét khi zoom gần
  const ART_W = WORLD_W / PIXEL_SCALE;
  const MAX_VISIBLE_VILLAGERS = 20; // Số dân hiển thị & mô phỏng trực tiếp tối đa trên bản đồ
  const ART_H = WORLD_H / PIXEL_SCALE;
  const SEASON_DURATION = 210; // 210 giây = 3.5 phút mỗi mùa
  const SEASONS = [
    {
      id: "spring",
      icon: "🌸",
      shortName: "Xuân",
      name: "Mùa Xuân",
      bannerTitle: "🌸 MÙA XUÂN ĐÃ VỀ!",
      bannerDesc: "Cánh hoa bay nhẹ — Lúa & Cây mọc lại +30%, sinh dân & trẻ lớn nhanh +20%",
      tip: "🌸 Mùa Xuân: +30% tốc độ mọc lại Lúa & Cây · +20% tốc độ sinh dân và trẻ lớn",
      grainRegrowMult: 1.3,
      treeRegrowMult: 1.3,
      breedMult: 1.2,
      dockFishMult: 1.0,
      marketSpeedMult: 1.0,
      woodYieldMult: 1.0,
      grainYieldMult: 1.0,
      wolfWinterBuff: false,
    },
    {
      id: "summer",
      icon: "☀️",
      shortName: "Hạ",
      name: "Mùa Hạ",
      bannerTitle: "☀️ MÙA HẠ RỰC NẮNG!",
      bannerDesc: "Nắng ấm dịu — Sản lượng đánh cá Bến Thuyền & tốc độ Kim Cương Chợ +25%",
      tip: "☀️ Mùa Hạ: +25% sản lượng đánh cá Bến Thuyền · +25% tốc độ sinh Kim Cương của Chợ",
      grainRegrowMult: 1.0,
      treeRegrowMult: 1.0,
      breedMult: 1.0,
      dockFishMult: 1.25,
      marketSpeedMult: 1.25,
      woodYieldMult: 1.0,
      grainYieldMult: 1.0,
      wolfWinterBuff: false,
    },
    {
      id: "autumn",
      icon: "🍂",
      shortName: "Thu",
      name: "Mùa Thu",
      bannerTitle: "🍂 MÙA THU GẶT HÁI!",
      bannerDesc: "Lá vàng rơi nhẹ — Nộp Lúa & Gỗ tăng +30% sản lượng để tích trữ trước Đông",
      tip: "🍂 Mùa Thu: +30% sản lượng mỗi lượt nộp Lúa & Gỗ (mùa tích trữ trước Đông)",
      grainRegrowMult: 1.0,
      treeRegrowMult: 1.0,
      breedMult: 1.0,
      dockFishMult: 1.0,
      marketSpeedMult: 1.0,
      woodYieldMult: 1.3,
      grainYieldMult: 1.3,
      wolfWinterBuff: false,
    },
    {
      id: "winter",
      icon: "❄️",
      shortName: "Đông",
      name: "Mùa Đông",
      bannerTitle: "❄️ MÙA ĐÔNG ĐÃ VỀ!",
      bannerDesc: "Tuyết rơi — Sói Tuyết +15% ATK & Tốc độ, hồi Năng lượng nhanh, Lúa mọc chậm -35%",
      tip: "❄️ Mùa Đông: Lúa mọc chậm -35% · Sói Tuyết nhận lợi thế sân nhà (+15% ATK, +15% Tốc độ, hồi Năng lượng nhanh)",
      grainRegrowMult: 0.65,
      treeRegrowMult: 1.0,
      breedMult: 1.0,
      dockFishMult: 1.0,
      marketSpeedMult: 1.0,
      woodYieldMult: 1.0,
      grainYieldMult: 1.0,
      wolfWinterBuff: true,
    },
  ];
  global.BW2.SEASONS = SEASONS;
  global.BW2.SEASON_DURATION = SEASON_DURATION;

  /* ==========================================================================
   * 0. CAMERA THẦN THÁNH (PAN + ZOOM TOÀN CẢNH / CẬN CẢNH)
   * ========================================================================== */
  class GodCamera {
    constructor(viewW, viewH, worldW, worldH) {
      this.viewW = viewW;
      this.viewH = viewH;
      this.worldW = worldW;
      this.worldH = worldH;

      this.minZoom = 0.28;
      this.maxZoom = 1.48;
      this.fitZoom = 0.62;
      this.safeTop = 52;
      this.safeBottom = 64;
      this.zoom = 0.62;
      this.targetZoom = 0.62;

      // Tâm camera (tọa độ thế giới)
      this.cx = worldW * 0.5;
      this.cy = worldH * 0.52;
      this.keys = new Set();
      this.isPanning = false;
      this.panLastX = 0;
      this.panLastY = 0;
    }

    /** Tính động mức thu nhỏ sâu nhất & mức vừa khít toàn đảo theo kích thước màn hình và vùng an toàn HUD */
    updateZoomBounds(safeTop = 0, safeBottom = 0) {
      this.safeTop = Math.max(0, safeTop || 0);
      this.safeBottom = Math.max(0, safeBottom || 0);
      const availW = Math.max(220, this.viewW - 20);
      const availH = Math.max(180, this.viewH - this.safeTop - this.safeBottom - 14);
      const fitW = availW / this.worldW;
      const fitH = availH / this.worldH;
      this.fitZoom = Math.max(0.16, Math.min(1.0, Math.min(fitW, fitH)));
      this.minZoom = Math.max(0.14, Math.min(0.42, this.fitZoom * 0.84));
      if (this.targetZoom < this.minZoom) this.targetZoom = this.minZoom;
      if (this.zoom < this.minZoom) this.zoom = this.minZoom;
      this.clamp();
    }

    resetOverview() {
      this.focusTarget = null;
      const z = Math.max(this.minZoom, Math.min(1.0, this.fitZoom || 0.56));
      this.targetZoom = z;
      this.cx = this.worldW * 0.5;
      // Dịch tâm nhẹ để toàn bộ hòn đảo nằm gọn chính giữa khoảng trống không bị HUD trên/dưới che
      this.cy = this.worldH * 0.5 - (this.safeTop - this.safeBottom) / (2 * z);
      this.clamp();
    }

    /** Lia camera mượt về tọa độ thế giới (dùng cho Thẻ Sói Nổi & Mũi tên cảnh báo viền) */
    focusOn(wx, wy, minZoom = null) {
      if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;
      this.focusTarget = { x: wx, y: wy };
      if (Number.isFinite(minZoom) && this.targetZoom < minZoom) {
        this.targetZoom = Math.min(this.maxZoom, Math.max(this.minZoom, minZoom));
      }
    }

    adjustZoom(delta, focusScreenX = this.viewW / 2, focusScreenY = this.viewH / 2) {
      const worldBefore = this.screenToWorld(focusScreenX, focusScreenY);
      this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom + delta));
      // Giữ điểm dưới con trỏ chuột ổn định khi cuộn zoom
      const nextZoom = this.targetZoom;
      this.cx = worldBefore.x - (focusScreenX - this.viewW / 2) / nextZoom;
      this.cy = worldBefore.y - (focusScreenY - this.viewH / 2) / nextZoom;
      this.clamp();
    }

    /** Zoom 1:1 bám chặt 2 ngón tay cho cảm ứng pinch-zoom trên iPhone */
    setZoomAt(nextZoomRaw, focusScreenX = this.viewW / 2, focusScreenY = this.viewH / 2) {
      const worldBefore = this.screenToWorld(focusScreenX, focusScreenY);
      const clamped = Math.max(this.minZoom, Math.min(this.maxZoom, nextZoomRaw));
      this.zoom = clamped;
      this.targetZoom = clamped;
      this.cx = worldBefore.x - (focusScreenX - this.viewW / 2) / clamped;
      this.cy = worldBefore.y - (focusScreenY - this.viewH / 2) / clamped;
      this.clamp();
    }

    screenToWorld(sx, sy) {
      return {
        x: this.cx + (sx - this.viewW / 2) / this.zoom,
        y: this.cy + (sy - this.viewH / 2) / this.zoom,
      };
    }

    worldToScreen(wx, wy) {
      return {
        x: (wx - this.cx) * this.zoom + this.viewW / 2,
        y: (wy - this.cy) * this.zoom + this.viewH / 2,
      };
    }

    clamp() {
      const halfVisW = this.viewW / (2 * this.zoom);
      const halfVisH = this.viewH / (2 * this.zoom);
      // Cho phép biên trượt mềm xung quanh đảo để ngay cả ở mức thu nhỏ vẫn kéo dịch bản đồ mượt bằng Bàn Tay!
      const panMarginX = 240;
      const panMarginY = 170;
      const minX = halfVisW - panMarginX;
      const maxX = this.worldW - halfVisW + panMarginX;
      if (minX >= maxX) {
        const slackX = 200;
        this.cx = Math.max(this.worldW * 0.5 - slackX, Math.min(this.worldW * 0.5 + slackX, this.cx));
      } else {
        this.cx = Math.max(minX, Math.min(maxX, this.cx));
      }

      const minY = halfVisH - this.safeTop / this.zoom - panMarginY;
      const maxY = this.worldH - halfVisH + this.safeBottom / this.zoom + panMarginY;
      if (minY >= maxY) {
        const centerY = this.worldH * 0.5 - (this.safeTop - this.safeBottom) / (2 * this.zoom);
        const slackY = 150;
        this.cy = Math.max(centerY - slackY, Math.min(centerY + slackY, this.cy));
      } else {
        this.cy = Math.max(minY, Math.min(maxY, this.cy));
      }
    }

    update(dt) {
      // Zoom mượt
      this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 12);

      // Di chuyển camera bằng WASD hoặc phím Mũi tên
      const panSpeed = 480 / this.zoom;
      let dx = 0;
      let dy = 0;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) dy -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) dy += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) dx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) dx += 1;

      if (dx !== 0 || dy !== 0) {
        this.focusTarget = null;
        const inv = dx !== 0 && dy !== 0 ? 1 / Math.SQRT2 : 1;
        this.cx += dx * inv * panSpeed * dt;
        this.cy += dy * inv * panSpeed * dt;
      } else if (this.focusTarget && !this.isPanning) {
        const fx = this.focusTarget.x - this.cx;
        const fy = this.focusTarget.y - this.cy;
        const dist = Math.hypot(fx, fy);
        if (dist <= 4) {
          this.cx = this.focusTarget.x;
          this.cy = this.focusTarget.y;
          this.focusTarget = null;
        } else {
          const step = Math.min(1, dt * 8.5);
          this.cx += fx * step;
          this.cy += fy * step;
        }
      }

      this.clamp();
    }

    applyTransform(ctx, shakeX = 0, shakeY = 0) {
      ctx.translate(Math.round(this.viewW / 2 + shakeX), Math.round(this.viewH / 2 + shakeY));
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-Math.round(this.cx), -Math.round(this.cy));
    }
  }

  /* ==========================================================================
   * 1. HỆ THỐNG HẠT, ĐOM ĐÓM / TÀN LỬA MÔI TRƯỜNG & CHỮ NỔI
   * ========================================================================== */
  /**
   * Vẽ Vòng Phép Cổ Ngữ (Ancient Arcane Rune Circle) xoay đa lớp theo góc nhìn 2.5D isometric:
   * - Dùng chung cho phép thuật Thần linh, phép Sói Thần và hoạt ảnh thay thế khi Sói chưa có sheet riêng.
   */
  function drawArcaneRuneCircle(ctx, x, y, radius, time, opts = {}) {
    const r = Math.max(18, Number(radius) || 64);
    const alpha = Math.max(0, Math.min(1, opts.alpha ?? 0.82));
    if (alpha <= 0.02) return;
    const color = opts.color || "#7cf5ff";
    const secondary = opts.secondary || "#ffe27a";
    const yScale = opts.yScale ?? 0.54;
    const glyphs = Math.max(6, Math.min(14, opts.glyphs || 8));
    const starPoints = opts.starPoints === 8 ? 8 : 6;
    const spin = (time || 0) * (opts.speed ?? 0.85);

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(1, yScale);
    ctx.globalCompositeOperation = "lighter";

    // Lớp nền quang khí mờ bên trong vòng phép
    ctx.globalAlpha = alpha * 0.16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Vòng cổ ngữ ngoài cùng xoay thuận chiều kim đồng hồ
    ctx.save();
    ctx.rotate(spin);
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, r * 0.032);
    ctx.setLineDash([Math.max(8, r * 0.2), Math.max(5, r * 0.1)]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Đường tròn mảnh bao quanh dải chữ cổ ngữ
    ctx.globalAlpha = alpha * 0.52;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // Các ký tự Cổ Ngữ hình học chạy quanh vành ngoài
    ctx.strokeStyle = secondary;
    ctx.lineWidth = Math.max(1.4, r * 0.024);
    ctx.globalAlpha = alpha * 0.92;
    const glyphR = r * 0.77;
    const gs = Math.max(4.5, r * 0.095);
    for (let i = 0; i < glyphs; i++) {
      const a = (Math.PI * 2 * i) / glyphs;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(glyphR, 0);
      ctx.beginPath();
      const kind = i % 4;
      if (kind === 0) {
        // Cổ ngữ chữ V / Lưỡi giáo
        ctx.moveTo(-gs * 0.55, -gs * 0.7);
        ctx.lineTo(gs * 0.55, 0);
        ctx.lineTo(-gs * 0.55, gs * 0.7);
        ctx.moveTo(-gs * 0.7, 0);
        ctx.lineTo(gs * 0.3, 0);
      } else if (kind === 1) {
        // Cổ ngữ hình thoi mắt thần
        ctx.moveTo(0, -gs * 0.75);
        ctx.lineTo(gs * 0.52, 0);
        ctx.lineTo(0, gs * 0.75);
        ctx.lineTo(-gs * 0.52, 0);
        ctx.closePath();
      } else if (kind === 2) {
        // Cổ ngữ đinh ba / tia sét
        ctx.moveTo(-gs * 0.5, -gs * 0.65);
        ctx.lineTo(gs * 0.45, -gs * 0.15);
        ctx.lineTo(-gs * 0.35, gs * 0.2);
        ctx.lineTo(gs * 0.55, gs * 0.65);
      } else {
        // Cổ ngữ đồng hồ cát / giao điểm
        ctx.moveTo(-gs * 0.48, -gs * 0.65);
        ctx.lineTo(gs * 0.48, gs * 0.65);
        ctx.moveTo(gs * 0.48, -gs * 0.65);
        ctx.lineTo(-gs * 0.48, gs * 0.65);
        ctx.moveTo(-gs * 0.55, 0);
        ctx.lineTo(gs * 0.55, 0);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Vòng trong + Sao cổ ngữ xoay ngược chiều kim đồng hồ
    ctx.save();
    ctx.rotate(-spin * 1.25);
    ctx.globalAlpha = alpha * 0.72;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = Math.max(1.4, r * 0.022);
    ctx.setLineDash([Math.max(5, r * 0.12), Math.max(6, r * 0.11)]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sao cổ ngữ nội tiếp (Lục mang tinh hoặc Bát mang tinh)
    const innerR = r * 0.62;
    const polySides = starPoints === 8 ? 4 : 3;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * 0.58;
    ctx.lineWidth = 1.4;
    for (let p = 0; p < 2; p++) {
      const offset = (p * Math.PI) / polySides;
      ctx.beginPath();
      for (let k = 0; k <= polySides; k++) {
        const ang = offset + (Math.PI * 2 * k) / polySides;
        const px = Math.cos(ang) * innerR;
        const py = Math.sin(ang) * innerR;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Tâm ấn sáng
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
  global.BW2.drawArcaneRuneCircle = drawArcaneRuneCircle;

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.hearts = [];
      this.rings = [];
      this.runeCircles = [];
      this.floaters = [];
      this.ambient = [];
    }

    spawn(x, y, opts = {}) {
      if (this.particles.length >= 260) this.particles.shift();
      this.particles.push({
        x,
        y,
        vx: opts.vx ?? (Math.random() - 0.5) * 28,
        vy: opts.vy ?? -18 - Math.random() * 22,
        size: opts.size ?? 3,
        color: opts.color ?? "#ffe28a",
        life: opts.life ?? 0.6,
        maxLife: opts.life ?? 0.6,
        gravity: opts.gravity ?? 0,
      });
    }

    spawnBurst(x, y, count = 10, colors = ["#ffe28a"], speed = 70) {
      const palette = Array.isArray(colors) && colors.length > 0 ? colors : [colors || "#ffe28a"];
      const n = Math.max(1, Math.min(32, Math.round(count || 10)));
      const baseSpeed = Math.max(12, Number(speed) || 70);
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
        const spd = baseSpeed * (0.45 + Math.random() * 0.7);
        this.spawn(x, y, {
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.72 - baseSpeed * 0.25,
          size: 2.5 + Math.random() * 2.5,
          color: palette[i % palette.length],
          life: 0.35 + Math.random() * 0.35,
          gravity: 85,
        });
      }
    }

    spawnAmbient(kind, x, y) {
      if (this.ambient.length >= 80) this.ambient.shift();
      if (kind === "firefly") {
        this.ambient.push({
          kind: "firefly",
          x,
          y,
          vx: (Math.random() - 0.5) * 22,
          vy: -5 - Math.random() * 12,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() > 0.45 ? "#7cf5ff" : "#ffe985",
          size: Math.random() > 0.5 ? 5 : 4,
          life: 2.8 + Math.random() * 2.2,
          maxLife: 5.0,
        });
      } else {
        this.ambient.push({
          kind: "ember",
          x,
          y,
          vx: (Math.random() - 0.5) * 30,
          vy: -34 - Math.random() * 38,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() > 0.35 ? "#ff5226" : "#ffaa3b",
          size: Math.random() > 0.4 ? 5 : 4,
          life: 1.8 + Math.random() * 1.4,
          maxLife: 3.2,
        });
      }
    }

    spawnHeart(x, y, opts = {}) {
      if (this.hearts.length >= 36) this.hearts.shift();
      this.hearts.push({
        x,
        y,
        vx: opts.vx ?? (Math.random() - 0.5) * 30,
        vy: opts.vy ?? -48,
        color: opts.color ?? "#ff7ca8",
        life: opts.life ?? 1.05,
        maxLife: opts.life ?? 1.05,
      });
    }

    spawnRing(x, y, maxRadius = 60, color = "#72e8f7") {
      if (this.rings.length >= 24) this.rings.shift();
      this.rings.push({
        x,
        y,
        radius: 10,
        maxRadius: Math.max(14, Math.min(280, maxRadius || 60)),
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }

    spawnRuneCircle(x, y, opts = {}) {
      if (this.runeCircles.length >= 14) this.runeCircles.shift();
      const duration = Math.max(0.6, opts.duration ?? 2.0);
      this.runeCircles.push({
        x,
        y,
        radius: Math.max(28, opts.radius ?? 105),
        color: opts.color || "#7cf5ff",
        secondary: opts.secondary || "#ffe27a",
        glyphs: opts.glyphs || 10,
        starPoints: opts.starPoints || 6,
        yScale: opts.yScale ?? 0.54,
        speed: opts.speed ?? 0.95,
        life: duration,
        maxLife: duration,
      });
    }

    spawnText(x, y, text, color = "#ffe27a", size = 26) {
      if (this.floaters.length >= 18) this.floaters.shift();
      let adjustedY = y;
      for (const existing of this.floaters) {
        if (Math.abs(existing.x - x) < 120 && Math.abs(existing.y - adjustedY) < 28) {
          adjustedY -= 28;
        }
      }
      this.floaters.push({
        x,
        y: adjustedY,
        text,
        color,
        size,
        life: 1.25,
        maxLife: 1.25,
      });
    }

    update(dt, nightFactor = 0) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = this.ambient.length - 1; i >= 0; i--) {
        const a = this.ambient[i];
        // Đom đóm tự tắt nhanh khi trời hửng sáng (tuyệt đối không lơ lửng ban ngày)
        const fadeMult = a.kind === "firefly" && nightFactor < 0.25 ? 3.5 : 1;
        a.life -= dt * fadeMult;
        if (a.life <= 0) {
          this.ambient.splice(i, 1);
          continue;
        }
        a.phase += dt * (a.kind === "firefly" ? 2.6 : 4.8);
        a.x += (a.vx + Math.sin(a.phase) * (a.kind === "firefly" ? 14 : 12)) * dt;
        a.y += a.vy * dt;
      }

      for (let i = this.hearts.length - 1; i >= 0; i--) {
        const h = this.hearts[i];
        h.life -= dt;
        if (h.life <= 0) {
          this.hearts.splice(i, 1);
          continue;
        }
        h.x += (h.vx + Math.sin(h.life * 9) * 18) * dt;
        h.y += h.vy * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.radius = 10 + (r.maxRadius - 10) * (1 - Math.pow(1 - t, 3));
      }

      for (let i = this.runeCircles.length - 1; i >= 0; i--) {
        const rc = this.runeCircles[i];
        rc.life -= dt;
        if (rc.life <= 0) this.runeCircles.splice(i, 1);
      }

      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.life -= dt;
        f.y -= 32 * dt;
        if (f.life <= 0) this.floaters.splice(i, 1);
      }
    }

    renderRuneCircles(ctx, elapsedTime = 0) {
      for (const rc of this.runeCircles) {
        const progress = 1 - rc.life / rc.maxLife;
        const fadeIn = Math.min(1, progress / 0.14);
        const fadeOut = Math.min(1, rc.life / Math.min(0.55, rc.maxLife * 0.35));
        const popScale = 0.72 + Math.min(1, progress / 0.18) * 0.28;
        drawArcaneRuneCircle(ctx, rc.x, rc.y, rc.radius * popScale, elapsedTime, {
          color: rc.color,
          secondary: rc.secondary,
          alpha: fadeIn * fadeOut * 0.9,
          glyphs: rc.glyphs,
          starPoints: rc.starPoints,
          yScale: rc.yScale,
          speed: rc.speed,
        });
      }
    }

    drawPixelHeart(ctx, x, y, color) {
      const px = Math.round(x);
      const py = Math.round(y);
      ctx.fillStyle = "#2b0d17";
      ctx.fillRect(px - 7, py - 4, 14, 8);
      ctx.fillStyle = color;
      ctx.fillRect(px - 6, py - 6, 4, 3);
      ctx.fillRect(px + 2, py - 6, 4, 3);
      ctx.fillRect(px - 7, py - 3, 14, 4);
      ctx.fillRect(px - 4, py + 1, 8, 3);
      ctx.fillRect(px - 2, py + 4, 4, 2);
      ctx.fillStyle = "#ffd6e6";
      ctx.fillRect(px - 4, py - 4, 2, 2);
    }

    render(ctx) {
      for (const r of this.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(
          Math.round(r.x),
          Math.round(r.y),
          Math.round(r.radius),
          Math.round(r.radius * 0.55),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        const s = Math.round(p.size);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
        ctx.restore();
      }

      for (const h of this.hearts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (h.life / h.maxLife) * 1.4);
        this.drawPixelHeart(ctx, h.x, h.y, h.color);
        ctx.restore();
      }

      for (const f of this.floaters) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.45);
        const pxSize = Math.max(11, Math.round(f.size * 0.72));
        ctx.font = `700 ${pxSize}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#0a0e10";
        ctx.fillText(f.text, Math.round(f.x + 2), Math.round(f.y + 2));
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.restore();
      }
    }

    renderAmbientAdditive(ctx, nightFactor = 0) {
      if (this.ambient.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      for (const a of this.ambient) {
        if (a.kind === "firefly" && nightFactor < 0.22) continue;
        const lifeFade = Math.min(1, a.life * 1.2) * Math.min(1, (a.maxLife - a.life) * 2 + 0.3);
        const pulse = a.kind === "firefly" ? 0.55 + Math.sin(a.phase * 2) * 0.45 : 0.65 + Math.sin(a.phase * 3) * 0.35;
        const nightScale = a.kind === "firefly" ? Math.min(1, (nightFactor - 0.2) * 1.5) : 1;
        const alpha = Math.max(0, lifeFade * pulse * nightScale);
        if (alpha <= 0.02) continue;
        const ax = Math.round(a.x);
        const ay = Math.round(a.y);

        const glowR = 9;
        const grad = ctx.createRadialGradient(ax, ay, 1, ax, ay, glowR);
        if (a.kind === "firefly") {
          grad.addColorStop(0, `rgba(170, 252, 255, ${(alpha * 0.38).toFixed(2)})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          grad.addColorStop(0, `rgba(255, 96, 36, ${(alpha * 0.36).toFixed(2)})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ax, ay, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = Math.min(0.75, alpha * 0.78);
        ctx.fillStyle = a.color;
        ctx.fillRect(ax - 1, ay - 1, Math.min(2, a.size), Math.min(2, a.size));
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 2. BÀN TAY THẦN THÁNH PIXEL ART (VẼ TRONG KHÔNG GIAN MÀN HÌNH)
   * ========================================================================== */
  function makePixelCanvas(w, h, drawFn) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return c;
  }

  class DivineHand {
    constructor() {
      // Tọa độ màn hình (screen space) & tọa độ thế giới (world space)
      this.sx = CANVAS_W / 2;
      this.sy = CANVAS_H / 2;
      this.wx = WORLD_W / 2;
      this.wy = WORLD_H / 2;
      this.inside = false;
      this.isDown = false;
      this.isTouchInput = false;
      this.heldItem = null;
      this.samples = [];
      this.trail = [];
      this.speed = 0; // tốc độ trên màn hình (px/s)
      this.vx = 0;
      this.vy = 0;

      this.petAccum = 0;
      this.petCooldown = 0;
      this.slapCooldown = 0;

      this.downSX = 0;
      this.downSY = 0;
      this.downTime = 0;

      this.isDrawingSpell = false;
      this.spellStroke = []; // lưu theo tọa độ thế giới để khớp camera

      this.sprites = {
        open: this.buildHandSprite(false),
        closed: this.buildHandSprite(true),
      };
    }

    buildHandSprite(closed) {
      return makePixelCanvas(22, 24, (ctx) => {
        const outline = "#1a1410";
        const skin = "#f3d7b3";
        const shade = "#cfa87c";
        const cuff = "#d8b058";

        if (!closed) {
          ctx.fillStyle = outline;
          ctx.fillRect(6, 1, 4, 10);
          ctx.fillRect(10, 2, 4, 9);
          ctx.fillRect(14, 4, 4, 8);
          ctx.fillRect(2, 8, 5, 7);
          ctx.fillRect(5, 9, 13, 10);
          ctx.fillRect(6, 18, 10, 5);

          ctx.fillStyle = skin;
          ctx.fillRect(7, 2, 2, 9);
          ctx.fillRect(11, 3, 2, 8);
          ctx.fillRect(15, 5, 2, 7);
          ctx.fillRect(3, 9, 3, 5);
          ctx.fillRect(6, 10, 11, 8);

          ctx.fillStyle = shade;
          ctx.fillRect(14, 11, 3, 7);
          ctx.fillRect(6, 16, 11, 2);

          ctx.fillStyle = cuff;
          ctx.fillRect(7, 19, 8, 3);
        } else {
          ctx.fillStyle = outline;
          ctx.fillRect(4, 5, 14, 13);
          ctx.fillRect(2, 9, 4, 7);
          ctx.fillRect(6, 17, 10, 5);

          ctx.fillStyle = skin;
          ctx.fillRect(5, 6, 12, 10);
          ctx.fillRect(3, 10, 3, 4);

          ctx.fillStyle = shade;
          ctx.fillRect(8, 6, 1, 5);
          ctx.fillRect(11, 6, 1, 5);
          ctx.fillRect(14, 6, 1, 5);
          ctx.fillRect(5, 13, 12, 3);

          ctx.fillStyle = cuff;
          ctx.fillRect(7, 18, 8, 3);
        }
      });
    }

    pushSample(sx, sy, camera, now) {
      this.sx = sx;
      this.sy = sy;
      const w = camera.screenToWorld(sx, sy);
      this.wx = w.x;
      this.wy = w.y;

      this.samples.push({ x: sx, y: sy, t: now });
      const cutoff = now - 90;
      while (this.samples.length > 2 && this.samples[0].t < cutoff) {
        this.samples.shift();
      }

      if (this.samples.length >= 2) {
        const first = this.samples[0];
        const last = this.samples[this.samples.length - 1];
        const dt = Math.max(0.012, (last.t - first.t) / 1000);
        this.vx = (last.x - first.x) / dt;
        this.vy = (last.y - first.y) / dt;
        this.speed = Math.hypot(this.vx, this.vy);
      }

      if (this.speed > 520) {
        this.trail.push({ x: sx, y: sy, life: 0.18 });
      }
    }

    update(dt, camera) {
      if (this.petCooldown > 0) this.petCooldown = Math.max(0, this.petCooldown - dt);
      if (this.slapCooldown > 0) this.slapCooldown = Math.max(0, this.slapCooldown - dt);

      // Đồng bộ tọa độ thế giới khi camera pan/zoom
      const w = camera.screenToWorld(this.sx, this.sy);
      this.wx = w.x;
      this.wy = w.y;

      const now = performance.now();
      if (this.samples.length > 0 && now - this.samples[this.samples.length - 1].t > 100) {
        this.vx *= 0.6;
        this.vy *= 0.6;
        this.speed = Math.hypot(this.vx, this.vy);
      }

      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      if (this.heldItem) {
        if (!this.heldItem.alive) {
          this.heldItem = null;
        } else {
          const targetZ = this.isTouchInput ? 60 : 48;
          this.heldItem.z += (targetZ - this.heldItem.z) * Math.min(1, dt * 14);
          // Trên cảm ứng: nâng vật nhặt cao hơn đầu ngón tay để nhìn rõ vị trí thả
          const touchLiftWorld = this.isTouchInput ? Math.min(68, 46 / Math.max(0.5, camera.zoom)) : 0;
          const groundY = Math.min(
            WORLD_H - 24,
            this.wy - touchLiftWorld + this.heldItem.z + this.heldItem.drawHeight * 0.42
          );
          this.heldItem.x += (this.wx - this.heldItem.x) * Math.min(1, dt * 24);
          this.heldItem.y += (groundY - this.heldItem.y) * Math.min(1, dt * 24);
        }
      }
    }

    /** Vẽ tâm điểm rơi mặt đất khi đang nhấc dân làng / vật phẩm (rất trực quan trên iPhone) */
    renderHeldDropReticle(ctx, time) {
      if (!this.heldItem || !this.heldItem.alive) return;
      const gx = Math.round(this.heldItem.x);
      const gy = Math.round(this.heldItem.y);
      const liftY = Math.round(this.heldItem.y - this.heldItem.z);
      const pulse = 1 + Math.sin(time * 7) * 0.08;
      ctx.save();
      ctx.strokeStyle = this.isTouchInput ? "rgba(114, 232, 247, 0.85)" : "rgba(243, 207, 114, 0.55)";
      ctx.fillStyle = this.isTouchInput ? "rgba(114, 232, 247, 0.16)" : "rgba(243, 207, 114, 0.1)";
      ctx.lineWidth = this.isTouchInput ? 2.2 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(gx, gy, Math.round(22 * pulse), Math.round(10 * pulse), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, liftY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    renderSpellStrokeWorld(ctx, selectedSpell) {
      if (!this.isDrawingSpell || this.spellStroke.length < 2) return;
      const strokeColor = selectedSpell === "lightning" ? "#ff7c47" : "#72e8f7";

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = strokeColor;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 14;
      ctx.beginPath();
      this.spellStroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    renderScreen(ctx, alignmentZone, time) {
      if (!this.inside) return;

      const palette = {
        good: { glow: "rgba(114, 232, 247, 0.56)", ring: "#72e8f7", trail: "#a3f3ff" },
        neutral: { glow: "rgba(242, 207, 104, 0.52)", ring: "#f2cf68", trail: "#ffe799" },
        evil: { glow: "rgba(255, 76, 56, 0.58)", ring: "#ff4c38", trail: "#ff7c5c" },
      }[alignmentZone];

      for (const tr of this.trail) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (tr.life / 0.18) * 0.45;
        ctx.fillStyle = palette.trail;
        ctx.fillRect(Math.round(tr.x - 5), Math.round(tr.y - 5), 10, 10);
        ctx.restore();
      }

      const hx = Math.round(this.sx);
      const hy = Math.round(this.sy);
      const pulse = 1 + Math.sin(time * 5.2) * 0.1;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const grad = ctx.createRadialGradient(hx, hy, 4, hx, hy, Math.round(30 * pulse));
      grad.addColorStop(0, palette.glow);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.round(30 * pulse), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const sprite = this.heldItem || this.isDown ? this.sprites.closed : this.sprites.open;
      ctx.drawImage(sprite, hx - 16, hy - 12, 40, 44);
      ctx.fillStyle = palette.ring;
      ctx.fillRect(hx - 4, hy + 22, 14, 4);
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 3. PHÉP MƯA & PHÉP SÉT ĐÁNH (TỈ LỆ PHÙ HỢP VÙNG ĐẤT MỞ RỘNG)
   * ========================================================================== */
  class RainMiracle {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.radius = 120;
      this.life = 4.8;
      this.maxLife = 4.8;
      this.growTimer = 0.55;
      this.drops = [];
      for (let i = 0; i < 36; i++) {
        this.drops.push({
          ox: (Math.random() - 0.5) * this.radius * 1.7,
          oy: Math.random() * 130,
          spd: 280 + Math.random() * 110,
        });
      }
    }

    update(dt, onGrowTick, particles) {
      this.life -= dt;
      for (const d of this.drops) {
        d.oy += d.spd * dt;
        d.ox -= 34 * dt;
        if (d.oy > 130) {
          if (particles && Math.random() < 0.35) {
            particles.spawn(this.x + d.ox, this.y + (Math.random() - 0.5) * 38, {
              vx: (Math.random() - 0.5) * 28,
              vy: -16 - Math.random() * 16,
              size: 3,
              color: "#9ef4ff",
              life: 0.25,
            });
          }
          d.oy = 0;
          d.ox = (Math.random() - 0.5) * this.radius * 1.7;
        }
      }

      this.growTimer -= dt;
      if (this.growTimer <= 0) {
        this.growTimer = 1.0;
        if (onGrowTick) onGrowTick(this.x, this.y, this.radius);
      }
      return this.life > 0;
    }

    render(ctx) {
      const fade = Math.min(1, this.life * 1.5, (this.maxLife - this.life) * 3 + 0.2);
      const cx = Math.round(this.x);
      const cloudY = Math.round(this.y - 135);

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "rgba(114, 232, 247, 0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, Math.round(this.y), this.radius, Math.round(this.radius * 0.48), 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#8cf0ff";
      for (const d of this.drops) {
        ctx.fillRect(Math.round(cx + d.ox), Math.round(cloudY + 14 + d.oy), 3, 12);
      }

      ctx.fillStyle = "#486578";
      ctx.fillRect(cx - 76, cloudY - 4, 152, 26);
      ctx.fillStyle = "#698ca1";
      ctx.fillRect(cx - 64, cloudY - 18, 128, 24);
      ctx.fillRect(cx - 40, cloudY - 28, 80, 16);
      ctx.fillStyle = "#95b9cc";
      ctx.fillRect(cx - 52, cloudY - 14, 44, 8);
      ctx.fillRect(cx - 24, cloudY - 24, 42, 8);
      ctx.restore();
    }
  }

  class LightningBolt {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.life = 0.44;
      this.maxLife = 0.44;
      this.mainPoints = this.buildPath(x + (Math.random() - 0.5) * 60, Math.max(0, y - 520), x, y, 13);
      this.branchPoints = this.buildPath(
        this.mainPoints[6].x,
        this.mainPoints[6].y,
        x + (Math.random() > 0.5 ? 78 : -78),
        y - 54,
        5
      );
    }

    buildPath(x0, y0, x1, y1, segments) {
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const jitter = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 44;
        pts.push({
          x: Math.round(x0 + (x1 - x0) * t + jitter),
          y: Math.round(y0 + (y1 - y0) * t),
        });
      }
      return pts;
    }

    update(dt) {
      this.life -= dt;
      return this.life > 0;
    }

    render(ctx) {
      const alpha = Math.max(0, this.life / this.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const drawBolt = (pts, outerW, innerW) => {
        ctx.strokeStyle = `rgba(120, 210, 255, ${(alpha * 0.65).toFixed(2)})`;
        ctx.lineWidth = outerW;
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 252, 230, ${alpha.toFixed(2)})`;
        ctx.lineWidth = innerW;
        ctx.stroke();
      };

      drawBolt(this.mainPoints, 16, 5);
      drawBolt(this.branchPoints, 8, 3);

      const grad = ctx.createRadialGradient(this.x, this.y, 6, this.x, this.y, 110);
      grad.addColorStop(0, `rgba(255, 248, 210, ${(alpha * 0.85).toFixed(2)})`);
      grad.addColorStop(0.5, `rgba(255, 118, 52, ${(alpha * 0.45).toFixed(2)})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 4. BẢN ĐỒ HÒN ĐẢO MỞ RỘNG (1920x1140, BÁN KÍNH ĐẢO 760x435)
   * ========================================================================== */
  function buildLandmarkSprites() {
    const sprites = {};

    sprites.monolith = makePixelCanvas(16, 28, (ctx) => {
      ctx.fillStyle = "rgba(8, 16, 14, 0.30)";
      ctx.fillRect(2, 23, 12, 4);
      ctx.fillStyle = "#586366";
      ctx.fillRect(4, 5, 8, 20);
      ctx.fillStyle = "#768387";
      ctx.fillRect(5, 4, 5, 19);
      ctx.fillStyle = "#3f484b";
      ctx.fillRect(10, 6, 2, 18);
      ctx.fillStyle = "#7de8f4";
      ctx.fillRect(7, 9, 2, 2);
      ctx.fillRect(7, 13, 2, 4);
    });

    sprites.torch = makePixelCanvas(10, 22, (ctx) => {
      ctx.fillStyle = "rgba(8, 16, 14, 0.28)";
      ctx.fillRect(2, 18, 6, 3);
      ctx.fillStyle = "#4d331f";
      ctx.fillRect(4, 7, 2, 12);
      ctx.fillStyle = "#303332";
      ctx.fillRect(3, 6, 4, 2);
    });

    return sprites;
  }

  class IslandWorld {
    constructor() {
      this.worldW = WORLD_W;
      this.worldH = WORLD_H;
      this.centerX = WORLD_W * 0.5;
      this.centerY = WORLD_H * 0.51;
      // Mở rộng diện tích đảo lớn rãi & đẩy khu rừng / khu mỏ đá ra xa để quảng trường làng & bãi cát cực thoáng!
      this.radiusX = 1160;
      this.radiusY = 680;

      this.landmarkSprites = buildLandmarkSprites();
      this.landmarks = [];
      this.scorches = [];
      this.seaIslets = [
        { x: 205, y: 265, rx: 58, ry: 28, hasTree: true },
        { x: 2675, y: 295, rx: 64, ry: 31, hasTree: true },
        { x: 210, y: 1445, rx: 68, ry: 32, hasTree: true },
        { x: 2660, y: 1420, rx: 58, ry: 28, hasTree: false },
        { x: 610, y: 142, rx: 40, ry: 19, hasTree: false },
        { x: 2270, y: 155, rx: 42, ry: 20, hasTree: false },
      ];
      this.clouds = [
        { x: 340, y: 290, rx: 210, ry: 64, speed: 12, lobes: [[-95, 10, 110, 42], [85, 8, 104, 40], [10, -24, 126, 44]] },
        { x: 1460, y: 980, rx: 245, ry: 74, speed: 9.5, lobes: [[-110, 14, 120, 46], [98, 12, 116, 44], [-8, -28, 140, 48]] },
        { x: 2340, y: 520, rx: 195, ry: 58, speed: 14, lobes: [[-82, 10, 96, 38], [86, 6, 92, 36], [6, -22, 114, 40]] },
      ];
      // 3 chú chim hải âu pixel trắng bay lượn chậm rãi trên mặt biển quanh đảo
      this.seagulls = [
        { angle: 0.45, rx: 1280, ry: 760, speed: 0.055, flapPhase: 0.2 },
        { angle: 2.55, rx: 1345, ry: 805, speed: 0.048, flapPhase: 2.3 },
        { angle: 4.65, rx: 1255, ry: 745, speed: 0.062, flapPhase: 4.1 },
      ];
      // Chi tiết vi mô mặt đảo & bờ biển (khởi tạo 1 lần trong populateMicroDetails)
      this.grassTufts = [];
      this.spiritMushrooms = [];
      this.petals = [];
      this.groundPebbles = [];
      this.beachShells = [];
      this.streamPebbles = [];
      this.streamReeds = [];
      this.oceanGlints = [];
      this.reefPatches = [
        { x: this.centerX - 1030, y: this.centerY + 415, rx: 86, ry: 34, coral: true },
        { x: this.centerX + 1010, y: this.centerY + 430, rx: 92, ry: 36, coral: true },
        { x: this.centerX - 665, y: this.centerY - 640, rx: 76, ry: 28, coral: false },
        { x: this.centerX + 685, y: this.centerY - 620, rx: 80, ry: 30, coral: true },
        { x: this.centerX - 1225, y: this.centerY - 95, rx: 64, ry: 26, coral: false },
        { x: this.centerX + 1230, y: this.centerY + 75, rx: 68, ry: 28, coral: true },
      ];

      // Tính sẵn đường viền bờ đảo thật (96 điểm) theo getCoastWave để renderOcean & sóng bọt mượt 60 FPS
      this._coastRing = [];
      const ringSegs = 96;
      for (let i = 0; i < ringSegs; i++) {
        const ang = (Math.PI * 2 * i) / ringSegs;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const wave = this.getCoastWave(ang);
        const southOff = sin > 0 ? sin * 28 : 0;
        this._coastRing.push({ ang, cos, sin, wave, southOff });
      }

      this.islandGoodLayer = this.bakeIslandLayer(false);
      this.islandEvilLayer = this.bakeIslandLayer(true);
      this.seasonOverlayCanvas = null;
      this._bakedSeasonId = null;
      this.evilMaskCanvas = createOffscreen(WORLD_W, WORLD_H);
      this.lastMaskedEvil = -1;
      this.populateLandmarks();
      this.populateMicroDetails();
    }

    /** Đường bờ biển tự nhiên có mũi đá nhô ra & vịnh cát uốn lượn */
    getCoastWave(angle) {
      return (
        1 +
        0.072 * Math.sin(angle * 3 + 0.65) +
        0.046 * Math.cos(angle * 5 - 1.1) +
        0.028 * Math.sin(angle * 7 + 2.0) +
        0.015 * Math.cos(angle * 11 - 0.4)
      );
    }

    getIslandField(x, y) {
      const dx = (x - this.centerX) / this.radiusX;
      const dy = (y - this.centerY) / this.radiusY;
      const angle = Math.atan2(dy, dx);
      return Math.hypot(dx, dy) / this.getCoastWave(angle);
    }

    /**
     * Suối Thần chảy từ Hồ Linh Khí phía Tây-Bắc uốn lượn dọc rìa Khu Rừng rồi đổ thác ra biển phía Nam!
     * Trả về { inPond, inStream, isBridge, centerX, dist } để cả bakeTerrain lẫn render hoạt ảnh nước dùng chung.
     */
    getStreamCenterX(wy) {
      const ny = (wy - this.centerY) / this.radiusY; // -0.62 .. +0.96
      return this.centerX - 395 - Math.sin(ny * 3.1 + 0.5) * 48 - Math.cos(ny * 6.2) * 14;
    }

    getStreamInfo(wx, wy) {
      const pondX = this.centerX - 760;
      const pondY = this.centerY - 310;
      const pondDist = Math.hypot((wx - pondX) / 145, (wy - pondY) / 86);
      const inPond = pondDist <= 1.0;

      const ny = (wy - this.centerY) / this.radiusY;
      const scx = this.getStreamCenterX(wy);
      const dist = Math.abs(wx - scx);
      const streamHalfW = 15 + Math.max(0, ny) * 5;
      const inStream = ny >= -0.56 && ny <= 0.96 && dist <= streamHalfW;
      // Cầu gỗ nhỏ nơi đường mòn Tây cắt qua Suối Thần (y quanh centerY + 12)
      const isBridge = Math.abs(wy - (this.centerY + 12)) < 24 && dist <= streamHalfW + 12;
      return { inPond, pondDist, inStream, isBridge, scx, dist, streamHalfW };
    }

    /** Phân khu 4 vùng chức năng cố định rõ ràng: Rừng (Tây xa) | Mỏ Đá (Đông xa) | Ruộng (Nam xa) | Trung Tâm rộng thoáng */
    getZoneAt(x, y) {
      const nx = (x - this.centerX) / this.radiusX;
      const ny = (y - this.centerY) / this.radiusY;
      const edgeWaveY = Math.sin(ny * 4.5 + 0.6) * 0.045 + Math.cos(ny * 8.2) * 0.018;
      const edgeWaveX = Math.sin(nx * 5.0 - 0.5) * 0.038;
      if (nx <= -0.45 + edgeWaveY && ny <= 0.44 + edgeWaveX) return "forest";
      if (nx >= 0.45 + edgeWaveY && ny <= 0.44 - edgeWaveX) return "mine";
      if (ny >= 0.44 + edgeWaveX && Math.abs(nx) <= 0.48 + Math.sin(ny * 6) * 0.04) return "farm";
      return "town";
    }

    isOnLand(x, y) {
      return this.getIslandField(x, y) <= 0.96;
    }

    /** Kiểm tra vị trí có đang đứng sát mép nước biển hoặc sát bờ Suối Thần / Hồ Linh Khí không */
    isNearWaterEdge(x, y) {
      const f = this.getIslandField(x, y);
      if (f >= 0.88 && f <= 0.97) return true;
      const st = this.getStreamInfo(x, y);
      const ny = (y - this.centerY) / this.radiusY;
      if (ny >= -0.58 && ny <= 0.94 && st.dist <= st.streamHalfW + 30) return true;
      if (st.pondDist <= 1.38) return true;
      return false;
    }

    /**
     * Tìm tọa độ đứng trên đất sát mép nước biển hoặc sát bờ Suối Thần để Sói Thần vồ cá tự nhiên.
     * Trả về { x, y, waterX, waterY, source: "ocean" | "stream" }.
     */
    getWaterEdgeFishingSpot(fromX = this.centerX, fromY = this.centerY) {
      const candidates = [];

      // 1. Các điểm sát mép sóng biển dọc bãi cát Nam, Đông Nam, Tây Nam, Đông, Tây (tránh vách thác và cầu cảng)
      const oceanAngles = [
        0.18, 0.36, 0.56, 0.78, 1.05, 1.88, 2.15, 2.38, 2.62, 2.86, -0.22, -2.92,
      ];
      for (const ang of oceanAngles) {
        const wave = this.getCoastWave(ang);
        const standScale = wave * 0.935;
        const waterScale = wave * 1.045;
        const x = Math.round(this.centerX + Math.cos(ang) * this.radiusX * standScale);
        const y = Math.round(this.centerY + Math.sin(ang) * this.radiusY * standScale);
        const waterX = Math.round(this.centerX + Math.cos(ang) * this.radiusX * waterScale);
        const waterY = Math.round(this.centerY + Math.sin(ang) * this.radiusY * waterScale);
        if (!this.isOnLand(x, y)) continue;
        // Tránh khu vực cầu cảng Nam
        if (Math.abs(x - (this.centerX + 18)) < 48 && y > this.centerY + this.radiusY * 0.76) continue;
        candidates.push({
          x,
          y,
          waterX,
          waterY,
          source: "ocean",
          dist: Math.hypot(x - fromX, y - fromY),
        });
      }

      // 2. Các điểm sát bờ Suối Thần (chọn bờ Đông hoặc Tây của dòng suối, tránh ngay trên cầu gỗ)
      const streamYs = [
        this.centerY - 175,
        this.centerY - 105,
        this.centerY - 45,
        this.centerY + 75,
        this.centerY + 145,
        this.centerY + 210,
      ];
      for (const wy of streamYs) {
        const st = this.getStreamInfo(this.getStreamCenterX(wy), wy);
        if (st.isBridge) continue;
        const side = fromX >= st.scx ? 1 : -1;
        const x = Math.round(st.scx + side * (st.streamHalfW + 10));
        const y = Math.round(wy);
        if (!this.isOnLand(x, y) || this.getIslandField(x, y) > 0.93) continue;
        candidates.push({
          x,
          y,
          waterX: Math.round(st.scx),
          waterY: y,
          source: "stream",
          dist: Math.hypot(x - fromX, y - fromY),
        });
      }

      if (candidates.length === 0) return null;
      const oceanCandidates = candidates.filter((c) => c.source === "ocean");
      const streamCandidates = candidates.filter((c) => c.source === "stream");
      let poolCandidates = candidates;
      if (oceanCandidates.length > 0 && streamCandidates.length > 0) {
        poolCandidates = Math.random() < 0.65 ? oceanCandidates : streamCandidates;
      } else if (oceanCandidates.length > 0) {
        poolCandidates = oceanCandidates;
      } else {
        poolCandidates = streamCandidates;
      }
      poolCandidates.sort((a, b) => a.dist - b.dist);
      const topPool = poolCandidates.slice(0, Math.min(3, poolCandidates.length));
      const picked = topPool[Math.floor(Math.random() * topPool.length)];
      return {
        x: picked.x,
        y: picked.y,
        waterX: picked.waterX,
        waterY: picked.waterY,
        source: picked.source,
      };
    }

    /** Chọn 1 điểm ven mép biển đẹp (để sinh Luồng Cá Thần & vị trí Kraken trồi lên) */
    getOceanFishSchoolSpot() {
      const oceanAngles = [0.22, 0.48, 0.76, 1.06, 1.92, 2.22, 2.52, 2.82, -0.25, -2.88];
      const candidates = [];
      for (const ang of oceanAngles) {
        const wave = this.getCoastWave(ang);
        const standScale = wave * 0.92;
        const waterScale = wave * 1.09;
        const standX = Math.round(this.centerX + Math.cos(ang) * this.radiusX * standScale);
        const standY = Math.round(this.centerY + Math.sin(ang) * this.radiusY * standScale);
        const waterX = Math.round(this.centerX + Math.cos(ang) * this.radiusX * waterScale);
        const waterY = Math.round(this.centerY + Math.sin(ang) * this.radiusY * waterScale);
        if (!this.isOnLand(standX, standY)) continue;
        if (Math.abs(standX - (this.centerX + 18)) < 54 && standY > this.centerY + this.radiusY * 0.74) continue;
        candidates.push({ standX, standY, waterX, waterY, angle: ang });
      }
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    /** Tìm điểm trên dải bãi cát vàng rộng quanh 360° bờ biển (0.82..0.91 bán kính đảo) để Sói dạo chơi & bới kho báu */
    getBeachSandSpot(fromX = this.centerX, fromY = this.centerY) {
      const angles = [0.18, 0.45, 0.78, 1.12, 1.92, 2.25, 2.58, 2.95, -0.35, -0.82, -1.55, -2.25, -2.75];
      const candidates = [];
      for (const ang of angles) {
        const wave = this.getCoastWave(ang);
        const s = wave * (0.83 + Math.random() * 0.075);
        const x = Math.round(this.centerX + Math.cos(ang) * this.radiusX * s);
        const y = Math.round(this.centerY + Math.sin(ang) * this.radiusY * s);
        // Tránh cầu cảng phía Nam
        if (Math.abs(x - (this.centerX + 18)) < 58 && y > this.centerY + this.radiusY * 0.76) continue;
        if (this.isOnLand(x, y)) {
          candidates.push({ x, y, dist: Math.hypot(x - fromX, y - fromY) });
        }
      }
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => a.dist - b.dist);
      const pool = candidates.slice(0, Math.min(5, candidates.length));
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { x: pick.x, y: pick.y };
    }

    isWalkable(x, y, buildings = [], altar = null) {
      if (this.getIslandField(x, y) > 0.94) return false;
      const st = this.getStreamInfo(x, y);
      if (st.inPond && st.pondDist < 0.85) return false;
      if (altar && Math.hypot(x - altar.x, (y - altar.y) * 1.45) < altar.solidRadius) return false;
      for (const lm of this.landmarks) {
        if (lm.solidRadius > 0 && Math.hypot(x - lm.x, (y - lm.y) * 1.45) < lm.solidRadius) {
          return false;
        }
      }
      for (const b of buildings) {
        if (b.alive && Math.hypot(x - b.x, (y - b.y) * 1.45) < b.solidRadius) {
          return false;
        }
      }
      return true;
    }

    canPlaceBuildingAt(x, y, buildings, altar, type = null) {
      const f = this.getIslandField(x, y);
      const isCoastal = type === "dock" || Boolean(BUILDING_DEFS[type] && BUILDING_DEFS[type].coastalOnly);
      if (isCoastal) {
        if (f < 0.68 || f > 1.03) return false;
      } else {
        if (f > 0.79) return false;
      }
      const st = this.getStreamInfo(x, y);
      if (st.inPond || (st.inStream && !st.isBridge)) return false;
      if (altar && Math.hypot(x - altar.x, (y - altar.y) * 1.35) < 116) return false;
      for (const lm of this.landmarks) {
        if (lm.solidRadius >= 24 && Math.hypot(x - lm.x, (y - lm.y) * 1.3) < lm.solidRadius + 42) {
          return false;
        }
      }
      for (const b of buildings) {
        if (b.alive && Math.hypot(x - b.x, (y - b.y) * 1.3) < 76) return false;
      }
      return true;
    }

    getRandomWalkablePoint(buildings = [], altar = null) {
      for (let tries = 0; tries < 50; tries++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 0.22 + Math.random() * 0.62;
        const x = this.centerX + Math.cos(angle) * this.radiusX * dist;
        const y = this.centerY + Math.sin(angle) * this.radiusY * dist;
        if (this.isWalkable(x, y, buildings, altar)) return { x, y };
      }
      return { x: this.centerX + 160, y: this.centerY + 80 };
    }

    getRandomPointInZone(zone, buildings = [], altar = null) {
      const isOuter = zone === "forest" || zone === "mine" || zone === "farm";
      for (let tries = 0; tries < 75; tries++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = isOuter ? 0.5 + Math.random() * 0.3 : 0.24 + Math.random() * 0.36;
        const x = this.centerX + Math.cos(angle) * this.radiusX * dist;
        const y = this.centerY + Math.sin(angle) * this.radiusY * dist;
        if (this.getZoneAt(x, y) === zone && this.getIslandField(x, y) < 0.8 && this.isWalkable(x, y, buildings, altar)) {
          return { x, y };
        }
      }
      return null;
    }

    addScorch(x, y) {
      this.scorches.push({ x, y, life: 16, maxLife: 16 });
      if (this.scorches.length > 14) this.scorches.shift();
    }

    /** Tính toán ánh sáng Ngày / Hoàng hôn / Đêm & hướng bóng nắng đồng bộ toàn đảo (Nhóm 3) */
    computeSunState(dayClock, timeMode = "auto") {
      // Chu kỳ 160 giây: 0..0.48 Ngày, 0.48..0.64 Hoàng hôn, 0.64..0.88 Đêm, 0.88..1.0 Bình minh
      let phase = (dayClock % 160) / 160;
      if (timeMode === "day") phase = 0.24;
      else if (timeMode === "sunset") phase = 0.56;
      else if (timeMode === "night") phase = 0.76;

      let sunsetFactor = 0;
      let nightFactor = 0;
      if (phase >= 0.45 && phase < 0.66) {
        const t = (phase - 0.45) / 0.21;
        sunsetFactor = Math.sin(t * Math.PI);
        if (phase > 0.56) nightFactor = Math.min(1, (phase - 0.56) / 0.14) * 0.65;
      } else if (phase >= 0.66 && phase < 0.88) {
        nightFactor = 0.88;
      } else if (phase >= 0.88) {
        const t = (phase - 0.88) / 0.12;
        nightFactor = 0.88 * (1 - t);
        sunsetFactor = Math.sin(t * Math.PI) * 0.65;
      }

      const sunArc = Math.sin(phase * Math.PI * 2);
      const shadowDx = Math.round(12 + sunsetFactor * 14 + sunArc * 4);
      const shadowDy = Math.round(4 + sunsetFactor * 3);
      const shadowAlpha = Math.max(0.16, 0.34 - nightFactor * 0.16 + sunsetFactor * 0.08);
      const phaseName = nightFactor > 0.45 ? "night" : sunsetFactor > 0.35 ? "sunset" : "day";

      return {
        phase,
        phaseName,
        sunsetFactor,
        nightFactor,
        shadowDx,
        shadowDy,
        shadowAlpha,
      };
    }

    bakeIslandLayer(isEvil) {
      const layer = createOffscreen(ART_W, ART_H);
      const ctx = layer.getContext("2d");
      ctx.imageSmoothingEnabled = false;

      const imgData = ctx.createImageData(ART_W, ART_H);
      const data = imgData.data;

      const setPx = (x, y, r, g, b, a = 255) => {
        if (x < 0 || x >= ART_W || y < 0 || y >= ART_H) return;
        const idx = (y * ART_W + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = a;
      };

      const hash = (x, y) => {
        const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return n - Math.floor(n);
      };

      // Ma trận Bayer 4x4 tạo chuyển sắc chấm pixel (dithering) mềm mại cỡ 3–4px
      const BAYER4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5],
      ];

      // 1. Vách đá 2.5D bờ đảo + địa hình 4 phân khu có texture pixel 3–4px & dithering chuyển màu mềm
      for (let ay = 0; ay < ART_H; ay++) {
        const wy = ay * PIXEL_SCALE;
        const by = ay >> 1; // Khối hạt pixel 4x4 world-px
        const bayerRow = BAYER4[by & 3];
        for (let ax = 0; ax < ART_W; ax++) {
          const wx = ax * PIXEL_SCALE;
          const bx = ax >> 1;
          const bayer = (bayerRow[bx & 3] + 0.5) / 16;
          const f = this.getIslandField(wx, wy);

          if (f > 0.96) {
            // Vách đất / vách đá 2.5D dựng đứng dọc rìa dưới bờ đảo (y > centerY, cao 14–26px, nứt dọc & đổ bóng mềm xuống nước nông)
            const relY = (wy - this.centerY) / this.radiusY;
            if (relY > -0.06) {
              const southFactor = Math.max(0, Math.min(1, (relY + 0.06) / 0.85));
              const cliffWorldH = 14 + southFactor * 14; // 14..28px world
              const fShift = this.getIslandField(wx, wy - cliffWorldH);
              if (fShift <= 0.96) {
                const n = hash(ax, ay);
                const bn = hash(bx, by);
                const depthRatio = Math.max(0, Math.min(1, (f - 0.96) / (0.042 + southFactor * 0.04)));
                // Đường nứt dọc pixel-art tự nhiên
                const crackJitter = Math.round(Math.sin(ay * 0.28 + bx * 0.5) * 0.8);
                const colSeed = hash(bx + crackJitter, 17);
                const isVertCrack = colSeed > 0.84 && (ax + crackJitter) % 2 === 0 && depthRatio > 0.12 && depthRatio < 0.88;
                const ledge = Math.abs(depthRatio - 0.45) < 0.085;
                const strata = (ay + Math.floor(Math.sin(ax * 0.075) * 2)) % 5 === 0;
                const overhang = depthRatio < 0.16;

                if (isEvil) {
                  if (isVertCrack) {
                    setPx(ax, ay, depthRatio > 0.55 ? 210 : 20, depthRatio > 0.55 ? 64 : 15, depthRatio > 0.55 ? 26 : 18);
                  } else if (depthRatio > 0.76) {
                    setPx(ax, ay, bn > 0.5 ? 24 : 16, bn > 0.5 ? 19 : 13, bn > 0.5 ? 22 : 16);
                  } else if (ledge) {
                    setPx(ax, ay, 78, 48, 40);
                  } else if (strata) {
                    setPx(ax, ay, 30, 24, 28);
                  } else {
                    setPx(ax, ay, bn > 0.5 ? 56 : 42, bn > 0.5 ? 45 : 34, bn > 0.5 ? 48 : 37);
                  }
                } else {
                  if (isVertCrack) {
                    setPx(ax, ay, 56, 44, 34);
                  } else if (overhang) {
                    // Mép cát / đất rìa trên đổ bóng nhẹ xuống mặt vách
                    setPx(ax, ay, bn > 0.55 ? 176 : 152, bn > 0.55 ? 142 : 118, bn > 0.55 ? 92 : 76);
                  } else if (depthRatio > 0.78) {
                    // Chân đá ngập sóng tối màu ẩm ướt
                    setPx(ax, ay, bn > 0.48 ? 62 : 48, bn > 0.48 ? 54 : 42, bn > 0.48 ? 48 : 38);
                  } else if (ledge) {
                    // Gờ đá bậc ngang có ánh sáng hắt & rêu xanh bám
                    if (bn > 0.62) setPx(ax, ay, 74, 122, 66);
                    else setPx(ax, ay, 154, 124, 90);
                  } else if (strata) {
                    setPx(ax, ay, 86, 68, 52);
                  } else if (bn > 0.56 || n > 0.7) {
                    setPx(ax, ay, 134, 106, 78);
                  } else {
                    setPx(ax, ay, 110, 86, 63);
                  }
                }
                continue;
              }
              // Đổ bóng mềm xuống vùng nước nông phía dưới vách đá
              const fShadowNear = this.getIslandField(wx, wy - cliffWorldH - 10);
              if (fShadowNear <= 0.96) {
                setPx(ax, ay, 6, 26, 42, 126);
                continue;
              }
              const fShadowFar = this.getIslandField(wx, wy - cliffWorldH - 20);
              if (fShadowFar <= 0.96 && bayer < 0.62) {
                setPx(ax, ay, 8, 30, 48, 68);
              }
            }
            continue;
          }

          const n = hash(ax, ay);
          const bn = hash(bx, by);
          const nx = (wx - this.centerX) / this.radiusX;
          const ny = (wy - this.centerY) / this.radiusY;

          // Kiểm tra Hồ Linh Khí & Suối Thần chảy dọc rìa Khu Rừng ra bờ biển Nam
          const st = this.getStreamInfo(wx, wy);
          if ((st.inPond || st.inStream) && f < 0.955) {
            const edgeDist = st.inPond ? st.pondDist : st.dist / Math.max(1, st.streamHalfW);
            const isBank = edgeDist > 0.8;
            if (isEvil) {
              if (isBank) setPx(ax, ay, 46, 24, 22);
              else if (bn > 0.76 && n > 0.45) setPx(ax, ay, 255, 206, 84);
              else if (edgeDist < 0.45) setPx(ax, ay, 246, 102, 36);
              else setPx(ax, ay, 188, 48, 22);
            } else {
              if (isBank) {
                // Bờ sỏi cát ẩm ven suối (3 sắc độ sỏi)
                if (bn > 0.68) setPx(ax, ay, 158, 148, 124);
                else if (bn > 0.34) setPx(ax, ay, 132, 122, 98);
                else setPx(ax, ay, 104, 98, 82);
              } else {
                const ripple = Math.sin(ay * 0.36 + ax * 0.14) > 0.62;
                if (ripple && n > 0.5) setPx(ax, ay, 162, 240, 250);
                else if (edgeDist < 0.42) setPx(ax, ay, 36, 134, 166); // Lòng suối sâu giữa dòng
                else if (edgeDist < 0.68) setPx(ax, ay, 54, 170, 198);
                else setPx(ax, ay, 86, 202, 222); // Nước nông sáng ven bờ
              }
            }
            continue;
          }

          // Tính dải chuyển tiếp Bayer 4x4 mềm mại giữa Cát ↔ Cỏ ↔ Mỏ Đá ↔ Rừng ↔ Ruộng (KHÔNG đổi getZoneAt)
          const edgeWaveY = Math.sin(ny * 4.5 + 0.6) * 0.045 + Math.cos(ny * 8.2) * 0.018;
          const edgeWaveX = Math.sin(nx * 5.0 - 0.5) * 0.038;
          const forestLim = -0.45 + edgeWaveY;
          const mineLim = 0.45 + edgeWaveY;
          const southLim = 0.44 + edgeWaveX;
          const mineSouthLim = 0.44 - edgeWaveX;

          const ditherBand = 0.036;
          const forestT = Math.max(0, Math.min(1, (forestLim - nx + ditherBand * 0.5) / ditherBand));
          const forestYOk = Math.max(0, Math.min(1, (southLim - ny + ditherBand * 0.5) / ditherBand));
          const isForestVis = Math.min(forestT, forestYOk) > bayer;

          const mineT = Math.max(0, Math.min(1, (nx - mineLim + ditherBand * 0.5) / ditherBand));
          const mineYOk = Math.max(0, Math.min(1, (mineSouthLim - ny + ditherBand * 0.5) / ditherBand));
          const isMineVis = Math.min(mineT, mineYOk) > bayer;

          const farmEllipse = Math.hypot(nx / 0.43, (ny - 0.59) / 0.165);
          const farmT = Math.max(0, Math.min(1, (1.03 - farmEllipse) / 0.11));
          const farmYOk = Math.max(0, Math.min(1, (ny - southLim + ditherBand * 0.5) / ditherBand));
          const isFarmVis = Math.min(farmT, farmYOk) > bayer && Math.abs(nx) <= 0.48 + Math.sin(ny * 6) * 0.04;

          // Chuyển tiếp Cỏ ↔ Cát bằng dithering Bayer 4x4 (0.785 .. 0.822)
          const sandT = Math.max(0, Math.min(1, (f - 0.785) / 0.037));
          const isSandVis = sandT > bayer;

          if (isEvil) {
            if (isSandVis) {
              // 3 sắc độ cát tro núi lửa: cát ướt sẫm sát mép -> cát tro trung -> tro khô sáng phía trong
              const wetT = Math.max(0, Math.min(1, (f - 0.902) / 0.028));
              const midT = Math.max(0, Math.min(1, (f - 0.845) / 0.032));
              if (wetT > bayer) {
                setPx(ax, ay, bn > 0.5 ? 58 : 48, bn > 0.5 ? 52 : 44, bn > 0.5 ? 52 : 44);
              } else if (midT > bayer) {
                setPx(ax, ay, bn > 0.5 ? 78 : 68, bn > 0.5 ? 70 : 62, bn > 0.5 ? 68 : 60);
              } else {
                setPx(ax, ay, bn > 0.5 ? 96 : 84, bn > 0.5 ? 86 : 76, bn > 0.5 ? 82 : 72);
              }
            } else if (isMineVis) {
              const tier = Math.floor((Math.sin(ax * 0.022) + Math.cos(ay * 0.026) + nx * 1.35) * 2.1);
              const tierNext = Math.floor((Math.sin(ax * 0.022) + Math.cos((ay + 2) * 0.026) + nx * 1.35) * 2.1);
              if (n > 0.986) setPx(ax, ay, 255, 134, 54);
              else if (tier !== tierNext) setPx(ax, ay, 26, 20, 26);
              else if (bn > 0.55) setPx(ax, ay, 62, 52, 62);
              else setPx(ax, ay, 46, 39, 48);
            } else {
              const crack = Math.abs(
                Math.sin(ax * 0.11 + Math.sin(ay * 0.09) * 2.2) +
                  Math.cos(ay * 0.13 - Math.cos(ax * 0.08) * 1.9)
              );
              if (crack < 0.085 && f < 0.78) {
                if (crack < 0.036) setPx(ax, ay, 255, 128, 52);
                else setPx(ax, ay, 186, 56, 26);
              } else if (crack < 0.16 && f < 0.795) {
                setPx(ax, ay, 22, 18, 20);
              } else if (bn > 0.55) {
                setPx(ax, ay, 48, 41, 44);
              } else {
                setPx(ax, ay, 36, 31, 34);
              }
            }
          } else {
            if (isSandVis) {
              // 3 sắc độ cát pixel-art 3–4px: Cát ướt sẫm sát mép nước -> Cát vàng trung -> Cát khô sáng phía trong
              const wetT = Math.max(0, Math.min(1, (f - 0.902) / 0.032));
              const midT = Math.max(0, Math.min(1, (f - 0.842) / 0.034));
              const duneRipple = Math.sin(bx * 0.34 + Math.cos(by * 0.24) * 1.7) > 0.62;
              if (wetT > bayer) {
                // Cát ướt sẫm sát mép nước
                setPx(ax, ay, bn > 0.52 ? 188 : 172, bn > 0.52 ? 152 : 138, bn > 0.52 ? 96 : 84);
              } else if (midT > bayer) {
                // Cát vàng ấm có gợn cồn cát nhẹ
                if (n > 0.993) setPx(ax, ay, 252, 245, 226);
                else if (duneRipple || bn > 0.62) setPx(ax, ay, 228, 200, 138);
                else setPx(ax, ay, 214, 185, 122);
              } else {
                // Cát khô sáng mịn phía trong sát thảm cỏ
                if (n > 0.992) setPx(ax, ay, 254, 248, 232);
                else if (duneRipple || bn > 0.55) setPx(ax, ay, 242, 220, 162);
                else setPx(ax, ay, 232, 208, 148);
              }
            } else if (isMineVis) {
              // KHU MỎ ĐÁ PHÍA ĐÔNG: Đá bậc tầng xám đậm–nhạt, đường nứt địa tầng & ánh quặng pha lê
              const strataVal = Math.sin(ax * 0.022 + Math.cos(ay * 0.018) * 0.9) + Math.cos(ay * 0.028) * 0.85 + nx * 1.45;
              const tier = Math.floor(strataVal * 2.15);
              const tierBelow = Math.floor(
                (Math.sin(ax * 0.022 + Math.cos((ay + 2) * 0.018) * 0.9) + Math.cos((ay + 2) * 0.028) * 0.85 + nx * 1.45) * 2.15
              );
              const tierAbove = Math.floor(
                (Math.sin(ax * 0.022 + Math.cos((ay - 1) * 0.018) * 0.9) + Math.cos((ay - 1) * 0.028) * 0.85 + nx * 1.45) * 2.15
              );
              const geoCrack = Math.abs(Math.sin(ax * 0.068 + Math.sin(ay * 0.055) * 2.4) + Math.cos(ay * 0.072 - ax * 0.02)) < 0.055;
              if (geoCrack) {
                setPx(ax, ay, 48, 56, 66); // Đường nứt địa tầng sâu
              } else if (tier !== tierBelow) {
                setPx(ax, ay, 60, 70, 82); // Mặt đứng bậc tầng tối màu
              } else if (tier !== tierAbove) {
                setPx(ax, ay, 148, 160, 170); // Viền bắt nắng trên đỉnh bậc đá
              } else if (n > 0.994) {
                setPx(ax, ay, 128, 236, 255); // Ánh pha lê xanh lam lấp lánh
              } else if (n > 0.990) {
                setPx(ax, ay, 194, 148, 255); // Ánh pha lê tím lấp lánh
              } else {
                const rockShade = (tier & 1) ? 12 : 0;
                if (bn > 0.66) setPx(ax, ay, 122 + rockShade, 134 + rockShade, 144 + rockShade);
                else if (bn > 0.30) setPx(ax, ay, 100 + rockShade, 112 + rockShade, 122 + rockShade);
                else setPx(ax, ay, 82 + rockShade, 94 + rockShade, 104 + rockShade);
              }
            } else if (isFarmVis) {
              // KHU RUỘNG PHÍA NAM: Luống cày nâu xen kẽ sáng–tối có rãnh nước mảnh & bờ cỏ chia thửa
              const irrChannelH = Math.abs(ny - 0.59) < 0.0095;
              const irrChannelV = Math.abs(nx) < 0.0085 || Math.abs(Math.abs(nx) - 0.22) < 0.0065;
              const bankBorderH = Math.abs(ny - 0.59) < 0.017;
              const bankBorderV = Math.abs(nx) < 0.015 || Math.abs(Math.abs(nx) - 0.22) < 0.013;
              if (irrChannelH || irrChannelV) {
                // Rãnh nước tưới mảnh lấp lánh xanh
                const glint = (ax + ay) % 5 === 0;
                setPx(ax, ay, glint ? 132 : 56, glint ? 228 : 168, glint ? 242 : 198);
              } else if (bankBorderH || bankBorderV) {
                // Bờ cỏ mảnh chia thửa ruộng
                setPx(ax, ay, bn > 0.5 ? 86 : 72, bn > 0.5 ? 140 : 122, bn > 0.5 ? 70 : 60);
              } else {
                // Luống cày xen kẽ sáng–tối (chu kỳ 4px world = 2px art, rãnh 1px art)
                const furrowPhase = ay % 4;
                if (furrowPhase === 0) {
                  setPx(ax, ay, 96, 72, 42); // Rãnh cày sẫm màu
                } else if (furrowPhase === 1) {
                  setPx(ax, ay, bn > 0.45 ? 160 : 148, bn > 0.45 ? 128 : 116, bn > 0.45 ? 72 : 64); // Sống luống bắt nắng sáng
                } else if (furrowPhase === 2) {
                  setPx(ax, ay, bn > 0.5 ? 140 : 128, bn > 0.5 ? 110 : 100, bn > 0.5 ? 60 : 54); // Thân luống nâu ấm
                } else {
                  setPx(ax, ay, 114, 88, 50); // Sườn luống đổ bóng
                }
              }
            } else if (isForestVis) {
              // KHU RỪNG NGUYÊN SINH (TÂY): 4 sắc độ thảm rêu rừng + dithering nắng xuyên tán
              const dapple = Math.sin(bx * 0.13) * Math.cos(by * 0.15) * 0.5 + 0.5;
              const shadeVal = dapple * 0.65 + bn * 0.35;
              if (n > 0.995) setPx(ax, ay, 248, 226, 134);
              else if (n > 0.991) setPx(ax, ay, 124, 240, 218);
              else if (shadeVal > 0.66 + (bayer - 0.5) * 0.25) setPx(ax, ay, 66, 128, 66);
              else if (shadeVal > 0.46 + (bayer - 0.5) * 0.25) setPx(ax, ay, 50, 108, 56);
              else if (shadeVal > 0.26 + (bayer - 0.5) * 0.25) setPx(ax, ay, 39, 90, 48);
              else setPx(ax, ay, 30, 74, 42);
            } else {
              // ĐỒNG CỎ TRUNG TÂM: Texture pixel 3–4px với 4 sắc độ cỏ & chuyển sắc dithering Bayer 4x4
              const meadow =
                Math.sin(bx * 0.085) * Math.cos(by * 0.105) * 0.5 +
                Math.sin((bx + by) * 0.052) * 0.3 +
                (f < 0.42 ? 0.22 : 0) +
                (f > 0.74 ? 0.18 : 0);
              const gTone = meadow * 0.45 + 0.5 + (bn - 0.5) * 0.34;
              if (n > 0.995 && f > 0.24 && f < 0.77) {
                if (n > 0.9975) setPx(ax, ay, 252, 232, 140);
                else setPx(ax, ay, 248, 174, 188);
              } else if (gTone > 0.72 + (bayer - 0.5) * 0.24) {
                setPx(ax, ay, 98, 158, 76); // Sắc độ 4: cỏ sáng nắng
              } else if (gTone > 0.50 + (bayer - 0.5) * 0.24) {
                setPx(ax, ay, 78, 138, 68); // Sắc độ 3: cỏ xanh ấm
              } else if (gTone > 0.28 + (bayer - 0.5) * 0.24) {
                setPx(ax, ay, 60, 118, 60); // Sắc độ 2: cỏ xanh trung
              } else {
                setPx(ax, ay, 46, 100, 52); // Sắc độ 1: cỏ xanh sâu
              }
            }
          }
        }
      }

      // 2. Đường mòn lát đá cuội / gạch cổ pixel có khe hở, rêu bám mép đá & viền cỏ dại
      const gridScale = 3 / PIXEL_SCALE;
      const cx = Math.round(this.centerX / PIXEL_SCALE);
      const cy = Math.round(this.centerY / PIXEL_SCALE);
      const drawOrganicPath = (x0, y0, x1, y1, width, isStoneRoad = false) => {
        const steps = Math.round(108 * gridScale);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 2.2) * (5 * gridScale));
          const py = Math.round(y0 + (y1 - y0) * t + Math.cos(t * Math.PI * 1.8) * (3.5 * gridScale));
          for (let oy = -width - 2; oy <= width + 2; oy++) {
            for (let ox = -width - 2; ox <= width + 2; ox++) {
              const d2 = ox * ox + oy * oy;
              if (d2 > (width + 2) * (width + 2)) continue;
              const tx = px + ox;
              const ty = py + oy;
              const wx = tx * PIXEL_SCALE;
              const wy = ty * PIXEL_SCALE;
              if (this.getIslandField(wx, wy) > 0.89) continue;
              const st = this.getStreamInfo(wx, wy);
              if (st.inStream || st.inPond) continue;

              const distR = Math.sqrt(d2);
              const edgeN = hash(tx >> 1, ty >> 1);
              if (distR > width + 0.5) {
                // Viền cỏ dại & rêu lốm đốm dọc hai mép đường
                if (edgeN > 0.52) {
                  if (isEvil) setPx(tx, ty, 38, 32, 34);
                  else setPx(tx, ty, edgeN > 0.78 ? 58 : 82, edgeN > 0.78 ? 116 : 134, edgeN > 0.78 ? 56 : 64);
                }
                continue;
              }
              if (distR > width - 1.2 && edgeN > 0.68) {
                // Rêu bám sát mép đá lát đường
                if (isEvil) setPx(tx, ty, 52, 36, 34);
                else setPx(tx, ty, 68, 122, 62);
                continue;
              }

              // Họa tiết gạch đá cuội có khe hở so le (running bond pixel cobbles)
              const rowIdx = Math.floor(ty / 3);
              const colShift = (rowIdx & 1) * 2;
              const inMortarY = ((ty % 3) + 3) % 3 === 0;
              const inMortarX = (((tx + colShift) % 4) + 4) % 4 === 0;
              const stoneId = hash(Math.floor((tx + colShift) / 4), rowIdx);
              const isMortar = inMortarY || inMortarX;

              if (isEvil) {
                if (isMortar) setPx(tx, ty, 24, 20, 23);
                else if (stoneId > 0.58) setPx(tx, ty, 66, 56, 60);
                else setPx(tx, ty, 50, 43, 47);
              } else if (isStoneRoad) {
                if (isMortar) {
                  // Khe vữa đá có chấm rêu xanh ngẫu nhiên
                  if (stoneId > 0.82 && distR > width * 0.45) setPx(tx, ty, 72, 118, 66);
                  else setPx(tx, ty, 82, 90, 96);
                } else if (stoneId > 0.65) {
                  setPx(tx, ty, 158, 168, 174);
                } else if (stoneId > 0.30) {
                  setPx(tx, ty, 138, 148, 154);
                } else {
                  setPx(tx, ty, 122, 132, 140);
                }
              } else {
                // Lối đá cuội màu đất ấm xen kẽ khe hở
                if (isMortar) {
                  if (stoneId > 0.84 && distR > width * 0.45) setPx(tx, ty, 78, 122, 64);
                  else setPx(tx, ty, 108, 86, 56);
                } else if (stoneId > 0.62) {
                  setPx(tx, ty, 184, 162, 118);
                } else if (stoneId > 0.28) {
                  setPx(tx, ty, 164, 138, 96);
                } else {
                  setPx(tx, ty, 148, 122, 82);
                }
              }
            }
          }
        }
      };
      drawOrganicPath(cx, cy, cx - Math.round(255 * gridScale), cy + Math.round(10 * gridScale), Math.round(5 * gridScale), false);
      drawOrganicPath(cx, cy, cx + Math.round(255 * gridScale), cy + Math.round(8 * gridScale), Math.round(5 * gridScale), true);
      drawOrganicPath(cx, cy, cx + Math.round(8 * gridScale), cy + Math.round(168 * gridScale), Math.round(5 * gridScale), false);
      drawOrganicPath(cx, cy, cx - Math.round(10 * gridScale), cy - Math.round(108 * gridScale), Math.round(4 * gridScale), true);

      // 3. Quảng trường Đền Thờ nâng bậc lát gạch cổ có khe hở, rêu bám mép đá & 4 bậc thang
      const altarRx = Math.round(72 * gridScale);
      const altarRy = Math.round(41 * gridScale);
      const stairPad = Math.round(6 * gridScale);
      const stairPadBot = Math.round(7 * gridScale);
      const stairHalfNS = Math.round(9 * gridScale);
      const stairHalfEW = Math.round(6 * gridScale);
      const stairInNS = Math.round(4 * gridScale);
      const stairInEW = Math.round(5 * gridScale);
      const tileW = Math.max(5, Math.round(6 * gridScale));
      const tileH = Math.max(4, Math.round(4 * gridScale));
      const stepStride = Math.max(2, Math.round(2 * gridScale));
      for (let oy = -altarRy - stairPad; oy <= altarRy + stairPadBot; oy++) {
        for (let ox = -altarRx - stairPad; ox <= altarRx + stairPad; ox++) {
          const d = Math.hypot(ox / altarRx, oy / altarRy);
          const isStairNS = Math.abs(ox) <= stairHalfNS && Math.abs(oy) >= altarRy - stairInNS && Math.abs(oy) <= altarRy + stairPad;
          const isStairEW = Math.abs(oy) <= stairHalfEW && Math.abs(ox) >= altarRx - stairInEW && Math.abs(ox) <= altarRx + stairInEW;
          if (isStairNS || isStairEW) {
            const pos = isStairNS ? Math.abs(oy) : Math.abs(ox);
            const mod = pos % (stepStride * 2);
            const isLip = mod === 0;
            const isStepTop = mod < stepStride;
            if (isEvil) {
              setPx(cx + ox, cy + oy, isLip ? 82 : isStepTop ? 62 : 38, isLip ? 66 : isStepTop ? 50 : 32, isLip ? 70 : isStepTop ? 54 : 36);
            } else {
              setPx(cx + ox, cy + oy, isLip ? 186 : isStepTop ? 162 : 120, isLip ? 192 : isStepTop ? 170 : 130, isLip ? 194 : isStepTop ? 174 : 136);
            }
            continue;
          }
          if (d <= 1.11) {
            const tx = cx + ox;
            const ty = cy + oy;
            const row = Math.floor((oy + 240) / tileH);
            const colShift = (row & 1) * Math.floor(tileW * 0.5);
            const col = Math.floor((ox + 240 + colShift) / tileW);
            const inGapY = ((oy + 240) % tileH) === 0;
            const inGapX = ((ox + 240 + colShift) % tileW) === 0;
            const stoneSeed = hash(col, row);
            const runeRing = Math.abs(d - 0.82) < 0.032;
            const innerRing = Math.abs(d - 0.56) < 0.025;

            if (d > 1.04) {
              // Viền cỏ dại & rêu ôm chân bậc đá quảng trường
              if (!isEvil && hash(tx >> 1, ty >> 1) > 0.42) {
                setPx(tx, ty, 58, 114, 56);
              }
              continue;
            }

            if (isEvil) {
              if (d > 0.96) setPx(tx, ty, 20, 16, 20);
              else if (runeRing || innerRing) setPx(tx, ty, 224, 82, 34);
              else if (inGapX || inGapY) setPx(tx, ty, 26, 21, 25);
              else setPx(tx, ty, stoneSeed > 0.5 ? 56 : 44, stoneSeed > 0.5 ? 47 : 37, stoneSeed > 0.5 ? 52 : 42);
            } else {
              if (d > 0.96) {
                // Bậc đá 3D: viền sáng trên bắc, viền bóng đậm dưới nam + rêu bám khe
                if (oy > 0) setPx(tx, ty, stoneSeed > 0.78 ? 64 : 76, stoneSeed > 0.78 ? 112 : 86, stoneSeed > 0.78 ? 62 : 94);
                else setPx(tx, ty, 168, 176, 180);
              } else if (runeRing) {
                setPx(tx, ty, 116, 218, 232);
              } else if (innerRing) {
                setPx(tx, ty, 224, 198, 122);
              } else if (inGapX || inGapY) {
                // Khe vữa cổ & chấm rêu bám ở vòng ngoài quảng trường
                if (d > 0.68 && stoneSeed > 0.68) setPx(tx, ty, 74, 124, 68);
                else setPx(tx, ty, 94, 102, 108);
              } else if (stoneSeed > 0.68) {
                setPx(tx, ty, 160, 168, 172);
              } else if (stoneSeed > 0.32) {
                setPx(tx, ty, 144, 154, 158);
              } else {
                setPx(tx, ty, 130, 140, 146);
              }
            }
          }
        }
      }

      // 4. Chi tiết pixel-art vẽ sẵn (0% tốn thêm FPS):
      //    (a) Các cụm tinh thể pha lê xanh lam / tím lấp lánh trong Khu Mỏ Đá phía Đông
      const drawCrystalCluster = (wx, wy, isPurple) => {
        if (this.getIslandField(wx, wy) > 0.76) return;
        const ax = Math.round(wx / PIXEL_SCALE);
        const ay = Math.round(wy / PIXEL_SCALE);
        // Đế đá tối màu dưới cụm tinh thể
        for (let oy = 0; oy <= 2; oy++) {
          for (let ox = -4; ox <= 4; ox++) {
            if (Math.abs(ox) + oy * 1.5 <= 4.5) {
              setPx(ax + ox, ay + oy, isEvil ? 34 : 58, isEvil ? 26 : 66, isEvil ? 32 : 76);
            }
          }
        }
        const cDark = isEvil ? [168, 42, 24] : isPurple ? [116, 68, 196] : [36, 156, 204];
        const cMid = isEvil ? [242, 106, 38] : isPurple ? [174, 118, 248] : [92, 224, 248];
        const cHi = isEvil ? [255, 218, 112] : isPurple ? [232, 206, 255] : [214, 252, 255];
        // 3 mũi tinh thể chĩa góc tự nhiên
        const shards = [
          { dx: 0, h: 7, lean: 0 },
          { dx: -3, h: 5, lean: -1 },
          { dx: 3, h: 5, lean: 1 },
        ];
        for (const sh of shards) {
          for (let k = 0; k < sh.h; k++) {
            const sx = ax + sh.dx + Math.round((k / sh.h) * sh.lean);
            const sy = ay - k;
            const halfW = k < sh.h - 2 ? 1 : 0;
            for (let ox = -halfW; ox <= halfW; ox++) {
              const col = ox < 0 ? cDark : ox === 0 && k >= sh.h - 2 ? cHi : cMid;
              setPx(sx + ox, sy, col[0], col[1], col[2]);
            }
          }
          // Điểm chói trắng trên đỉnh tinh thể
          setPx(ax + sh.dx + sh.lean, ay - sh.h + 1, 255, 255, 255);
        }
      };

      const crystalSpots = [
        [595, -245, false],
        [670, -210, true],
        [845, -180, false],
        [890, -55, true],
        [640, -68, false],
        [735, 36, true],
        [855, 86, false],
        [612, 118, true],
        [775, 168, false],
        [692, 206, true],
        [568, -142, false],
        [818, -268, true],
      ];
      for (const [dx, dy, isPurp] of crystalSpots) {
        drawCrystalCluster(this.centerX + dx, this.centerY + dy, isPurp);
      }

      //    (b) 2 đống rơm vàng nhỏ pixel-art ở rìa Khu Ruộng phía Nam
      const drawHaystack = (wx, wy) => {
        if (this.getIslandField(wx, wy) > 0.78) return;
        const ax = Math.round(wx / PIXEL_SCALE);
        const ay = Math.round(wy / PIXEL_SCALE);
        // Bóng đổ mềm dưới đáy đống rơm
        for (let ox = -7; ox <= 8; ox++) {
          setPx(ax + ox, ay + 2, 54, 48, 32, 180);
          if (Math.abs(ox) <= 6) setPx(ax + ox, ay + 3, 48, 42, 28, 120);
        }
        // Thân đống rơm xếp lớp tròn
        for (let oy = -8; oy <= 1; oy++) {
          const t = (oy + 8) / 9; // 0 đỉnh -> 1 đáy
          const hw = Math.round(1.5 + Math.sin(t * Math.PI * 0.78) * 6.2);
          for (let ox = -hw; ox <= hw; ox++) {
            const shade = ox < -hw * 0.25 ? 1 : ox > hw * 0.45 ? -1 : 0;
            const straw = hash(ax + ox, ay + oy) > 0.55;
            if (isEvil) {
              setPx(ax + ox, ay + oy, shade > 0 ? 112 : 76, shade > 0 ? 84 : 58, shade > 0 ? 52 : 38);
            } else if (shade > 0 || (oy < -5 && straw)) {
              setPx(ax + ox, ay + oy, 242, 206, 102); // Sợi rơm bắt nắng sáng
            } else if (shade < 0 || oy === 1) {
              setPx(ax + ox, ay + oy, 152, 110, 42); // Phần rơm khuất sáng
            } else {
              setPx(ax + ox, ay + oy, straw ? 222 : 196, straw ? 178 : 150, straw ? 74 : 58);
            }
          }
        }
      };
      drawHaystack(this.centerX - 245, this.centerY + 345);
      drawHaystack(this.centerX + 278, this.centerY + 382);

      ctx.putImageData(imgData, 0, 0);
      return layer;
    }

    populateLandmarks() {
      const cx = this.centerX;
      const cy = this.centerY;

      // 4 trụ đá cổ ngữ quanh quảng trường trung tâm
      [
        { x: cx - 216, y: cy - 48 },
        { x: cx + 216, y: cy - 48 },
        { x: cx - 198, y: cy + 94 },
        { x: cx + 198, y: cy + 94 },
      ].forEach((m) => {
        this.landmarks.push({ type: "monolith", x: m.x, y: m.y, w: 30, h: 52, solidRadius: 14 });
      });

      // 6 đuốc dọc lối đi quảng trường & cửa ngõ phân khu
      [
        { x: cx - 265, y: cy + 28 },
        { x: cx + 265, y: cy + 24 },
        { x: cx - 54, y: cy + 176 },
        { x: cx + 62, y: cy + 176 },
        { x: cx - 525, y: cy + 44 },
        { x: cx + 525, y: cy + 42 },
      ].forEach((tc) => {
        this.landmarks.push({
          type: "torch",
          x: tc.x,
          y: tc.y,
          w: 18,
          h: 38,
          solidRadius: 9,
          phase: Math.random() * Math.PI * 2,
        });
      });

      // 2 Công trình Hi-Bit đặc trưng phân khu cố định ở rìa ngoài: Hầm Mỏ Đá Đông & Cối Xay Gió Đồng Ruộng Nam!
      this.landmarks.push({
        type: "mine_tunnel",
        hiKey: "island_mine_tunnel",
        x: cx + 815,
        y: cy - 108,
        w: 108,
        h: 102,
        solidRadius: 34,
      });
      this.landmarks.push({
        type: "windmill",
        hiKey: "island_windmill",
        x: cx + 505,
        y: cy + 165,
        w: 88,
        h: 130,
        solidRadius: 28,
      });
      // Bù nhìn rơm dễ thương trên cánh đồng Nam
      this.landmarks.push({
        type: "scarecrow",
        x: cx - 175,
        y: cy + 355,
        w: 24,
        h: 34,
        solidRadius: 8,
        phase: 0.7,
      });
    }

    /** Tạo toàn bộ chi tiết vi mô trên đảo & bờ biển 1 lần lúc khởi tạo để tối ưu 60 FPS */
    populateMicroDetails() {
      const cx = this.centerX;
      const cy = this.centerY;
      const flowerColors = ["#ffe882", "#ffb6cc", "#9ce4ff", "#fff4dc"];

      // 1. Cụm cỏ & hoa dại lay theo gió trên thảo nguyên / bìa rừng / đồng ruộng
      for (let i = 0; i < 96; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const rad = 0.22 + ((i * 37) % 100) / 155;
        const x = cx + Math.cos(ang) * this.radiusX * rad;
        const y = cy + Math.sin(ang) * this.radiusY * rad;
        const zone = this.getZoneAt(x, y);
        const st = this.getStreamInfo(x, y);
        if (this.getIslandField(x, y) < 0.79 && !st.inStream && !st.inPond && zone !== "mine") {
          this.grassTufts.push({
            x,
            y,
            phase: (i * 0.73) % (Math.PI * 2),
            hasFlower: i % 3 === 0,
            flowerCol: flowerColors[i % flowerColors.length],
          });
        }
      }

      // 2. Đá cuội nhỏ rải rác trên đồng cỏ, ven lối mòn & rìa mỏ đá
      for (let i = 0; i < 64; i++) {
        const ang = (i * 1.912 + 0.4) % (Math.PI * 2);
        const rad = 0.28 + ((i * 53) % 100) / 170;
        const x = cx + Math.cos(ang) * this.radiusX * rad;
        const y = cy + Math.sin(ang) * this.radiusY * rad;
        const st = this.getStreamInfo(x, y);
        const f = this.getIslandField(x, y);
        if (f > 0.22 && f < 0.78 && !st.inStream && !st.inPond) {
          this.groundPebbles.push({
            x: Math.round(x),
            y: Math.round(y),
            w: i % 3 === 0 ? 5 : 4,
            h: i % 4 === 0 ? 4 : 3,
            tone: i % 3,
          });
        }
      }

      // 3. Vỏ sò, ốc xoắn & sao biển nhỏ pixel-art dọc bãi cát vàng 360°
      for (let i = 0; i < 42; i++) {
        const ang = (Math.PI * 2 * i) / 42 + ((i % 3) - 1) * 0.04;
        const wave = this.getCoastWave(ang);
        const s = wave * (0.825 + ((i * 29) % 100) / 1150);
        const x = Math.round(cx + Math.cos(ang) * this.radiusX * s);
        const y = Math.round(cy + Math.sin(ang) * this.radiusY * s);
        const st = this.getStreamInfo(x, y);
        if (st.inStream || st.inPond) continue;
        // Tránh khu vực cầu cảng phía Nam
        if (Math.abs(x - (cx + 18)) < 60 && y > cy + this.radiusY * 0.76) continue;
        const f = this.getIslandField(x, y);
        if (f >= 0.81 && f <= 0.92) {
          this.beachShells.push({
            x,
            y,
            kind: i % 4 === 0 ? "starfish" : i % 2 === 0 ? "shell" : "scallop",
            col: i % 4 === 0 ? (i % 8 === 0 ? "#ff7854" : "#ff9b6a") : i % 2 === 0 ? "#fbf2dc" : "#f5bac8",
          });
        }
      }

      // 4. Bờ đá cuội & khóm lau sậy / cỏ nước dọc hai bên Suối Thần + Hồ Linh Khí
      const brY = cy + 12;
      for (let i = 0; i < 24; i++) {
        const wy = cy - 260 + i * 36;
        if (Math.abs(wy - brY) < 28) continue;
        const st = this.getStreamInfo(this.getStreamCenterX(wy), wy);
        if (this.getIslandField(st.scx, wy) > 0.91) continue;
        for (const side of [-1, 1]) {
          const px = Math.round(st.scx + side * (st.streamHalfW + 3 + ((i * 7 + (side > 0 ? 3 : 0)) % 5)));
          const py = Math.round(wy + ((i * 11) % 9) - 4);
          this.streamPebbles.push({
            x: px,
            y: py,
            w: (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 5 : 4,
            h: 3,
            tone: (i + (side > 0 ? 2 : 0)) % 3,
          });
          if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
            this.streamReeds.push({
              x: px + side * 4,
              y: py + 2,
              phase: (i * 0.9 + side) % (Math.PI * 2),
              hasCattail: i % 3 === 0,
            });
          }
        }
      }
      // Thêm đá cuội & lau sậy quanh Hồ Linh Khí phía Bắc
      const pondX = cx - 360;
      const pondY = cy - 295;
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + 0.15;
        const px = Math.round(pondX + Math.cos(ang) * 65);
        const py = Math.round(pondY + Math.sin(ang) * 36);
        this.streamPebbles.push({ x: px, y: py, w: 5, h: 3, tone: i % 3 });
        if (i % 3 === 0) {
          this.streamReeds.push({ x: px, y: py - 2, phase: i * 1.1, hasCattail: i % 6 === 0 });
        }
      }

      // 5. Nấm linh khí Khu Rừng Tây
      for (let i = 0; i < 18; i++) {
        const x = cx - 535 - ((i * 73) % 330);
        const y = cy - 230 + ((i * 97) % 390);
        if (this.getIslandField(x, y) < 0.82 && this.getZoneAt(x, y) === "forest") {
          this.spiritMushrooms.push({ x, y, phase: (i * 0.85) % (Math.PI * 2) });
        }
      }

      // 6. Cánh hoa / lá bay lơ lửng
      for (let i = 0; i < 24; i++) {
        this.petals.push({
          x: cx - 780 + Math.random() * 780,
          y: cy - 310 + Math.random() * 520,
          vx: 14 + Math.random() * 14,
          vy: 5 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          color: i % 3 === 0 ? "#ffe596" : i % 3 === 1 ? "#9ef7b0" : "#ffd2dc",
        });
      }

      // 7. Vị trí gợn sóng lấp lánh ánh nắng / ánh trăng ngoài mặt biển (tính sẵn 1 lần)
      for (let i = 0; i < 88; i++) {
        const gx = 48 + ((i * 337 + 91) % (WORLD_W - 96));
        const gy = 36 + ((i * 197 + 53) % (WORLD_H - 72));
        if (this.getIslandField(gx, gy) < 1.07) continue;
        this.oceanGlints.push({
          x: Math.round(gx / 2) * 2,
          y: Math.round(gy / 2) * 2,
          len: i % 3 === 0 ? 18 : i % 2 === 0 ? 14 : 10,
          phase: (i * 1.13) % (Math.PI * 2),
          speed: 1.4 + (i % 4) * 0.35,
          tier: i % 3,
        });
      }
    }

    /** Tạo lớp phủ chuyển mùa pixel-art (Xuân / Hạ / Thu / Đông) cache sẵn vào Offscreen Canvas (0% tốn FPS) */
    getSeasonOverlay(seasonId) {
      const target = ["spring", "summer", "autumn", "winter"].includes(seasonId) ? seasonId : "spring";
      if (this._bakedSeasonId === target && this.seasonOverlayCanvas) {
        return this.seasonOverlayCanvas;
      }
      if (!this.seasonOverlayCanvas) {
        this.seasonOverlayCanvas = createOffscreen(ART_W, ART_H);
      }
      const ctx = this.seasonOverlayCanvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, ART_W, ART_H);

      const imgData = ctx.createImageData(ART_W, ART_H);
      const data = imgData.data;
      const setPx = (x, y, r, g, b, a) => {
        if (x < 0 || x >= ART_W || y < 0 || y >= ART_H) return;
        const idx = (y * ART_W + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = a;
      };
      const hash = (x, y) => {
        const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return n - Math.floor(n);
      };
      const BAYER4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5],
      ];

      for (let ay = 0; ay < ART_H; ay++) {
        const wy = ay * PIXEL_SCALE;
        const by = ay >> 1;
        const bayerRow = BAYER4[by & 3];
        for (let ax = 0; ax < ART_W; ax++) {
          const wx = ax * PIXEL_SCALE;
          const f = this.getIslandField(wx, wy);
          if (f > 0.955) continue;

          const st = this.getStreamInfo(wx, wy);
          if (st.inStream || st.inPond) continue;

          const bx = ax >> 1;
          const bayer = (bayerRow[bx & 3] + 0.5) / 16;
          const n = hash(ax, ay);
          const bn = hash(bx, by);
          const zone = this.getZoneAt(wx, wy);
          const isSand = f > 0.795;

          if (target === "spring") {
            if (!isSand && zone !== "mine") {
              // Xuân: sắc xanh mướt tươi mới + lấm tấm hoa xuân nở trên đồng cỏ
              if (n > 0.991 && f > 0.22 && f < 0.77) {
                if (n > 0.9965) setPx(ax, ay, 255, 194, 214, 235);
                else if (n > 0.9935) setPx(ax, ay, 255, 240, 148, 230);
                else setPx(ax, ay, 252, 252, 245, 225);
              } else if (bn > 0.55) {
                setPx(ax, ay, 92, 214, 106, 22);
              }
            }
          } else if (target === "summer") {
            // Hạ: nắng vàng ấm chan hòa khắp đảo & bãi cát
            if (isSand) {
              setPx(ax, ay, 255, 234, 152, 26);
            } else if (zone !== "mine") {
              setPx(ax, ay, 255, 220, 102, 24);
            } else {
              setPx(ax, ay, 255, 228, 156, 16);
            }
          } else if (target === "autumn") {
            if (!isSand && zone !== "mine") {
              // Thu: thảm cỏ ngả vàng đồng ấm áp + lá rụng cam/đỏ/vàng rải rác
              const patch = Math.sin(bx * 0.08) * Math.cos(by * 0.09) * 0.5 + 0.5;
              const leafN = hash(ax + 31, ay + 17);
              if (leafN > 0.986 && f > 0.16 && f < 0.78) {
                if (leafN > 0.994) setPx(ax, ay, 214, 76, 44, 235); // Lá phong đỏ
                else if (leafN > 0.990) setPx(ax, ay, 242, 138, 46, 230); // Lá cam
                else setPx(ax, ay, 248, 204, 72, 225); // Lá vàng
              } else if (patch * 0.65 + bn * 0.35 > bayer * 0.85) {
                setPx(ax, ay, 214, 146, 52, 92);
              } else {
                setPx(ax, ay, 188, 126, 48, 56);
              }
            } else if (isSand) {
              setPx(ax, ay, 216, 162, 86, 22);
            }
          } else if (target === "winter") {
            // Đông: phủ tuyết trắng mịn có dither dọc rìa cỏ, mỏ đá & khoảng rừng
            const snowDrift = Math.sin(bx * 0.065) * Math.cos(by * 0.075) * 0.5 + 0.5;
            const rimSnow = f >= 0.67 && f <= 0.805;
            const quarrySnow = zone === "mine" && f < 0.79;
            if (rimSnow) {
              const rimAmt = Math.max(0, 1 - Math.abs(f - 0.745) / 0.072);
              const snowProb = rimAmt * 0.78 + snowDrift * 0.25;
              if (snowProb > bayer) {
                setPx(ax, ay, bn > 0.5 ? 242 : 220, bn > 0.5 ? 249 : 236, bn > 0.5 ? 255 : 248, 215);
              } else {
                setPx(ax, ay, 196, 226, 248, 46);
              }
            } else if (quarrySnow) {
              if (snowDrift * 0.72 + bn * 0.22 > bayer) {
                setPx(ax, ay, bn > 0.55 ? 238 : 210, bn > 0.55 ? 247 : 230, bn > 0.55 ? 255 : 246, 200);
              } else {
                setPx(ax, ay, 168, 206, 236, 48);
              }
            } else if (!isSand) {
              if (snowDrift * 0.58 + bn * 0.25 > bayer + 0.22 && f > 0.24) {
                setPx(ax, ay, 232, 244, 255, 172);
              } else {
                setPx(ax, ay, 186, 222, 248, 52);
              }
            } else {
              setPx(ax, ay, 198, 228, 248, 44);
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      this._bakedSeasonId = target;
      return this.seasonOverlayCanvas;
    }

    update(dt, alignment, particles, sunState = null) {
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x - c.rx > WORLD_W + 60) c.x = -c.rx - 60;
      }
      for (const g of this.seagulls) {
        g.angle += g.speed * dt;
      }
      for (const p of this.petals) {
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(p.phase + p.x * 0.04) * 6) * dt;
        if (p.x > this.centerX + 760 || p.y > this.centerY + 440) {
          p.x = this.centerX - 780 + Math.random() * 280;
          p.y = this.centerY - 360 + Math.random() * 320;
        }
      }

      for (let i = this.scorches.length - 1; i >= 0; i--) {
        this.scorches[i].life -= dt;
        if (this.scorches[i].life <= 0) this.scorches.splice(i, 1);
      }

      if (!particles) return;

      for (const lm of this.landmarks) {
        if (lm.type === "torch" && Math.random() < dt * 3.5) {
          particles.spawn(lm.x + (Math.random() - 0.5) * 4, lm.y - 30, {
            vx: (Math.random() - 0.5) * 14,
            vy: -24 - Math.random() * 14,
            size: 3,
            color: Math.random() > 0.4 ? "#ffb347" : "#ff6a2b",
            life: 0.42,
          });
        }
      }

      const nightF = sunState ? sunState.nightFactor : 0;
      // Ban ngày tắt hoàn toàn đom đóm; ban đêm chỉ giữ tối đa 14 đốm dịu gần rừng & suối
      if (nightF >= 0.25 && alignment >= -10 && particles.ambient.length < 14) {
        const rate = 0.8 + nightF * 1.8;
        if (Math.random() < dt * rate) {
          const preferForest = Math.random() < 0.7;
          const pt = preferForest
            ? {
                x: this.centerX - 240 - Math.random() * 340,
                y: this.centerY - 190 + Math.random() * 360,
              }
            : this.getRandomWalkablePoint();
          if (this.isOnLand(pt.x, pt.y)) {
            particles.spawnAmbient("firefly", pt.x, pt.y - 12 - Math.random() * 44);
          }
        }
      } else if (alignment <= -40 && particles.ambient.length < 14) {
        const rate = 1.2 + (Math.abs(alignment) / 100) * 2.2;
        if (Math.random() < dt * rate) {
          const pt = this.getRandomWalkablePoint();
          particles.spawnAmbient("ember", pt.x, pt.y + 8);
        }
      }
    }

    /** Hỗ trợ vẽ đường viền ôm sát hình dáng thật của bờ đảo (getCoastWave) từ mảng _coastRing tính sẵn */
    traceCoastContour(ctx, scaleX, scaleY, yBias = 0, radialPadX = 0, radialPadY = 0) {
      const ring = this._coastRing;
      if (!ring || ring.length === 0) return;
      ctx.beginPath();
      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        const x = this.centerX + pt.cos * (this.radiusX * pt.wave * scaleX + radialPadX);
        const y = this.centerY + pt.sin * (this.radiusY * pt.wave * scaleY + radialPadY) + pt.southOff + yBias;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    /** Trích xuất ảnh nền bản đồ Pixel-Art (island_map) nếu đã nạp xong & hợp lệ */
    _resolveMapImage(assets) {
      const mapAsset = assets && typeof assets.get === "function" ? assets.get("island_map") : null;
      const mapImg = mapAsset && (mapAsset.canvas || mapAsset.image || mapAsset);
      if (!mapImg) return null;
      const w = mapImg.naturalWidth || mapImg.width || 0;
      const h = mapImg.naturalHeight || mapImg.height || 0;
      if (w <= 0 || h <= 0) return null;
      return { img: mapImg, w, h };
    }

    /** Tính màu nền biển sâu khớp tuyệt đối với viền ngoài ảnh island_map.webp theo Ngày / Hoàng Hôn / Đêm / Ác */
    getOceanEdgeStyle(evilRatio = 0, sunState = null) {
      const nightF = sunState ? sunState.nightFactor : 0;
      const sunsetF = sunState ? sunState.sunsetFactor : 0;
      const mixRGB = (a, b, t) => [
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
      ];
      let c = [21, 79, 130];
      if (sunsetF > 0.01) c = mixRGB(c, [36, 63, 108], Math.min(1, sunsetF * 0.78));
      if (nightF > 0.01) c = mixRGB(c, [10, 34, 62], Math.min(1, nightF * 0.88));
      if (evilRatio > 0.01) c = mixRGB(c, [20, 26, 46], Math.min(1, evilRatio * 0.85));
      return {
        rgb: c,
        solid: `rgb(${c[0]},${c[1]},${c[2]})`,
        zero: `rgba(${c[0]},${c[1]},${c[2]},0)`,
      };
    }

    renderOcean(ctx, time, evilRatio, sunState = null, assets = null) {
      const nightF = sunState ? sunState.nightFactor : 0;
      const sunsetF = sunState ? sunState.sunsetFactor : 0;

      // Pha màu đại dương mượt theo Ngày / Hoàng Hôn / Đêm & tỷ lệ evilRatio
      const mixRGB = (a, b, t) => [
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
      ];
      const toHexStyle = (c, a = 1) =>
        a >= 0.999 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(2)})`;
      const resolveWater = (dayC, sunsetC, nightC, evilC) => {
        let c = dayC;
        if (sunsetF > 0.01) c = mixRGB(c, sunsetC, Math.min(1, sunsetF * 0.78));
        if (nightF > 0.01) c = mixRGB(c, nightC, Math.min(1, nightF * 0.88));
        if (evilRatio > 0.01) c = mixRGB(c, evilC, Math.min(1, evilRatio * 0.85));
        return c;
      };

      const mapInfo = this._resolveMapImage(assets);
      if (mapInfo) {
        // 1. Nền biển sâu đồng màu chính xác với mép ảnh island_map.webp (liền mạch ra vô tận mọi tỷ lệ màn hình)
        const edge = this.getOceanEdgeStyle(evilRatio, sunState);
        ctx.fillStyle = edge.solid;
        ctx.fillRect(-1600, -1000, WORLD_W + 3200, WORLD_H + 2000);

        // 2. Vẽ ảnh nền Pixel-Art theo chế độ cover căn giữa chuẩn tâm Đền Thờ, giữ nét pixel sắc bén
        const scale = Math.max(WORLD_W / mapInfo.w, WORLD_H / mapInfo.h);
        const drawW = Math.round(mapInfo.w * scale);
        const drawH = Math.round(mapInfo.h * scale);
        const drawX = Math.round(this.centerX - drawW * 0.5);
        const drawY = Math.round(this.centerY - drawH * 0.5);
        this._lastMapRect = { x: drawX, y: drawY, w: drawW, h: drawH };

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(mapInfo.img, drawX, drawY, drawW, drawH);

        // Hòa tan mềm 4 mép ngoài ảnh vào màu đại dương vô tận (xóa hoàn toàn đường viền chữ nhật khi zoom xa)
        const featherX = Math.round(drawW * 0.065);
        const featherY = Math.round(drawH * 0.065);
        const gLeft = ctx.createLinearGradient(drawX, 0, drawX + featherX, 0);
        gLeft.addColorStop(0, edge.solid);
        gLeft.addColorStop(1, edge.zero);
        ctx.fillStyle = gLeft;
        ctx.fillRect(drawX - 2, drawY - 2, featherX + 4, drawH + 4);

        const gRight = ctx.createLinearGradient(drawX + drawW, 0, drawX + drawW - featherX, 0);
        gRight.addColorStop(0, edge.solid);
        gRight.addColorStop(1, edge.zero);
        ctx.fillStyle = gRight;
        ctx.fillRect(drawX + drawW - featherX - 2, drawY - 2, featherX + 4, drawH + 4);

        const gTop = ctx.createLinearGradient(0, drawY, 0, drawY + featherY);
        gTop.addColorStop(0, edge.solid);
        gTop.addColorStop(1, edge.zero);
        ctx.fillStyle = gTop;
        ctx.fillRect(drawX - 2, drawY - 2, drawW + 4, featherY + 4);

        const gBottom = ctx.createLinearGradient(0, drawY + drawH, 0, drawY + drawH - featherY);
        gBottom.addColorStop(0, edge.solid);
        gBottom.addColorStop(1, edge.zero);
        ctx.fillStyle = gBottom;
        ctx.fillRect(drawX - 2, drawY + drawH - featherY - 2, drawW + 4, featherY + 4);
        ctx.restore();

        // 3. Vệt sóng pixel lấp lánh ánh nắng / hoàng hôn / ánh trăng ngoài mặt biển
        const glintColor =
          evilRatio > 0.6
            ? "rgba(176, 128, 134, 0.30)"
            : sunsetF > 0.35
              ? "rgba(255, 214, 140, 0.54)"
              : nightF > 0.45
                ? "rgba(172, 218, 250, 0.38)"
                : "rgba(202, 248, 255, 0.50)";
        for (let i = 0; i < this.oceanGlints.length; i++) {
          const g = this.oceanGlints[i];
          const shimmer = Math.sin(time * g.speed + g.phase);
          if (shimmer < 0.05) continue;
          const driftX = Math.round((g.x + Math.sin(time * 0.55 + g.phase) * 7) / 2) * 2;
          const bobY = Math.round((g.y + Math.cos(time * 1.2 + g.phase) * 2) / 2) * 2;
          const w = Math.max(6, Math.round(g.len * (0.6 + shimmer * 0.35)));
          ctx.fillStyle = glintColor;
          ctx.fillRect(driftX, bobY, w, 2);
          if (shimmer > 0.7) {
            ctx.fillRect(driftX + Math.floor(w * 0.35), bobY - 2, 4, 2);
          }
        }
        return;
      }

      // === FALLBACK PROCEDURAL (khi ảnh island_map chưa tải xong) ===
      // 1. 3 tầng độ sâu đại dương ôm sát đường bờ đảo:
      //    Biển sâu (#09324d) -> Biển trung (#136586) -> Nước nông xanh ngọc (#27a6b6 / #38c4cc, thấy đáy cát mờ)
      const deepCol = resolveWater([9, 50, 77], [22, 42, 72], [6, 26, 46], [15, 27, 38]);
      const midCol = resolveWater([19, 101, 134], [42, 84, 118], [13, 52, 82], [26, 48, 63]);
      const shallowOuterCol = resolveWater([39, 166, 182], [66, 132, 152], [23, 86, 112], [38, 76, 92]);
      const shallowInnerCol = resolveWater([56, 196, 204], [92, 160, 168], [32, 112, 138], [49, 97, 114]);

      ctx.fillStyle = toHexStyle(deepCol);
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      ctx.save();
      // Chuyển sắc radial dịu nhẹ từ biển trung ra biển sâu ngoài khơi
      const deepGrad = ctx.createRadialGradient(
        this.centerX,
        this.centerY + 12,
        this.radiusY * 0.85,
        this.centerX,
        this.centerY + 12,
        this.radiusX * 1.42
      );
      deepGrad.addColorStop(0, toHexStyle(midCol, 0.92));
      deepGrad.addColorStop(0.58, toHexStyle(midCol, 0.42));
      deepGrad.addColorStop(1, toHexStyle(deepCol, 0));
      ctx.fillStyle = deepGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Tầng 2: Biển trung xanh lam ôm theo đường bờ đảo thật
      ctx.fillStyle = toHexStyle(midCol);
      this.traceCoastContour(ctx, 1.19, 1.21, 6);
      ctx.fill();

      // Tầng 3a: Nước nông xanh ngọc (#27a6b6) ôm sát bờ đảo
      ctx.fillStyle = toHexStyle(shallowOuterCol);
      this.traceCoastContour(ctx, 1.095, 1.11, 4);
      ctx.fill();

      // Tầng 3b: Dải nước nông trong vắt (#38c4cc) & ánh đáy cát mờ sát chân đảo
      ctx.fillStyle = toHexStyle(shallowInnerCol);
      this.traceCoastContour(ctx, 1.038, 1.046, 2);
      ctx.fill();

      const seabedAlpha = Math.max(0.04, 0.21 * (1 - evilRatio * 0.78) * (1 - nightF * 0.55));
      ctx.fillStyle = `rgba(228, 204, 146, ${seabedAlpha.toFixed(2)})`;
      this.traceCoastContour(ctx, 1.008, 1.014, 1);
      ctx.fill();

      // Rạn san hô & bãi đá ngầm dưới làn nước nông
      for (let i = 0; i < this.reefPatches.length; i++) {
        const rf = this.reefPatches[i];
        ctx.fillStyle = evilRatio > 0.5 ? "rgba(38, 26, 36, 0.36)" : "rgba(14, 88, 108, 0.36)";
        ctx.beginPath();
        ctx.ellipse(rf.x, rf.y, rf.rx, rf.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (rf.coral && evilRatio < 0.65) {
          // Cụm san hô pixel nhỏ lung linh dưới nước trong
          const cx = Math.round(rf.x);
          const cy = Math.round(rf.y);
          ctx.fillStyle = nightF > 0.5 ? "rgba(74, 152, 168, 0.42)" : "rgba(74, 214, 198, 0.42)";
          ctx.fillRect(cx - 18, cy - 4, 10, 6);
          ctx.fillRect(cx + 8, cy + 2, 12, 6);
          ctx.fillStyle = nightF > 0.5 ? "rgba(168, 112, 138, 0.34)" : "rgba(242, 146, 132, 0.38)";
          ctx.fillRect(cx - 4, cy - 6, 8, 6);
          ctx.fillRect(cx + 20, cy - 4, 6, 4);
        }
      }
      ctx.restore();

      // 2. Gợn sóng pixel lấp lánh ánh nắng / hoàng hôn / ánh trăng rải rác mặt biển
      const glintColor =
        evilRatio > 0.6
          ? "rgba(162, 118, 108, 0.34)"
          : sunsetF > 0.35
            ? "rgba(255, 212, 136, 0.62)"
            : nightF > 0.45
              ? "rgba(168, 212, 245, 0.42)"
              : "rgba(190, 246, 255, 0.58)";
      const glintSubColor =
        evilRatio > 0.6
          ? "rgba(92, 74, 78, 0.32)"
          : sunsetF > 0.35
            ? "rgba(245, 162, 104, 0.42)"
            : nightF > 0.45
              ? "rgba(94, 152, 196, 0.34)"
              : "rgba(98, 210, 228, 0.44)";

      for (let i = 0; i < this.oceanGlints.length; i++) {
        const g = this.oceanGlints[i];
        const shimmer = Math.sin(time * g.speed + g.phase);
        if (shimmer < -0.15) continue;
        const driftX = Math.round((g.x + Math.sin(time * 0.55 + g.phase) * 8) / 2) * 2;
        const bobY = Math.round((g.y + Math.cos(time * 1.2 + g.phase) * 2) / 2) * 2;
        const w = Math.max(6, Math.round(g.len * (0.65 + shimmer * 0.35)));
        ctx.fillStyle = glintSubColor;
        ctx.fillRect(driftX - 2, bobY + 2, w + 4, 2);
        ctx.fillStyle = glintColor;
        ctx.fillRect(driftX, bobY, w, 2);
        if (shimmer > 0.62) {
          ctx.fillRect(driftX + Math.floor(w * 0.35), bobY - 2, 4, 2);
        }
      }

      // 3. 2 lớp sóng bọt trắng pixel-art ôm sát đường bờ đảo thật, dập dềnh nhịp nhàng theo Math.sin(time * 1.8)
      const ring = this._coastRing;
      if (ring && ring.length > 0) {
        const drawFoamBand = (phaseOffset, baseScale, ampPx, baseAlpha, lineW, crestStep) => {
          const waveSin = Math.sin(time * 1.8 + phaseOffset);
          const advance = (waveSin + 1) * 0.5; // 0 (rút sóng) -> 1 (vỗ vào bờ)
          const alpha = baseAlpha * (0.28 + advance * 0.72) * (1 - nightF * 0.25);
          const radialShift = waveSin * ampPx;
          const foamRGB = evilRatio > 0.6 ? "192, 184, 190" : sunsetF > 0.38 ? "255, 240, 218" : "238, 253, 255";

          ctx.save();
          ctx.strokeStyle = `rgba(${foamRGB}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = lineW;
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let i = 0; i <= ring.length; i++) {
            const pt = ring[i % ring.length];
            const localWob = Math.sin(time * 2.2 + i * 0.42 + phaseOffset) * 2.4;
            const px = Math.round((this.centerX + pt.cos * (this.radiusX * pt.wave * baseScale + radialShift + localWob)) / 2) * 2;
            const py = Math.round((this.centerY + pt.sin * (this.radiusY * pt.wave * baseScale + (radialShift + localWob) * 0.62) + pt.southOff) / 2) * 2;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();

          // Đốm bọt sóng pixel vỡ trắng dọc theo mép sóng khi sóng vỗ cao
          if (advance > 0.3) {
            ctx.fillStyle = `rgba(${foamRGB}, ${(alpha * 0.88).toFixed(3)})`;
            for (let i = 0; i < ring.length; i += crestStep) {
              const pt = ring[i];
              const localWob = Math.sin(time * 2.2 + i * 0.42 + phaseOffset) * 2.4;
              const px = Math.round((this.centerX + pt.cos * (this.radiusX * pt.wave * baseScale + radialShift + localWob)) / 2) * 2;
              const py = Math.round((this.centerY + pt.sin * (this.radiusY * pt.wave * baseScale + (radialShift + localWob) * 0.62) + pt.southOff) / 2) * 2;
              ctx.fillRect(px - 4, py - 2, 8, 2);
              if ((i + Math.floor(time * 2)) % 2 === 0) {
                ctx.fillRect(px - 2, py, 4, 2);
              }
            }
          }
          ctx.restore();
        };

        // Lớp sóng ngoài tan mờ khi rút sóng
        drawFoamBand(-1.55, 1.022, 7.5, 0.48, 3, 4);
        // Lớp sóng bọt trắng chính ôm sát mép đảo
        drawFoamBand(0, 0.996, 6.0, 0.84, 4, 3);
      }

      // 4. Các đảo đá nhỏ / rặng đá san hô ngoài khơi có vòng bọt sóng vỗ quanh chân đá
      for (let idx = 0; idx < this.seaIslets.length; idx++) {
        const isl = this.seaIslets[idx];
        const wave = Math.sin(time * 1.8 + idx * 1.35);
        const pulse = wave * 3.5;
        const foamA = 0.24 + ((wave + 1) * 0.5) * 0.42;
        ctx.save();
        // Vùng nước nông xanh ngọc quanh chân đảo đá vệ tinh
        ctx.fillStyle = toHexStyle(shallowOuterCol, 0.42);
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y + 6, isl.rx + 18, isl.ry + 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2 vòng bọt sóng vỗ nhịp nhàng quanh chân đá
        ctx.strokeStyle = `rgba(226, 250, 255, ${(foamA * 0.55).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y + 7, isl.rx + 11 + pulse, isl.ry + 7 + pulse * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(242, 254, 255, ${foamA.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y + 6, isl.rx + 5 + pulse * 0.65, isl.ry + 3.5 + pulse * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Thân đá 2.5D + chỏm cỏ + thông cổ mini
        ctx.fillStyle = evilRatio > 0.5 ? "#292328" : "#5c4a3a";
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y + 8, isl.rx, isl.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = evilRatio > 0.5 ? "#3f383e" : "#7e8e96";
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx * 0.88, isl.ry * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = evilRatio > 0.5 ? "#573229" : "#4e9252";
        ctx.beginPath();
        ctx.ellipse(isl.x - 4, isl.y - 3, isl.rx * 0.54, isl.ry * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isl.hasTree) {
          const tx = Math.round(isl.x - 4);
          const ty = Math.round(isl.y - 6);
          ctx.fillStyle = "#5c3d24";
          ctx.fillRect(tx - 2, ty - 6, 4, 8);
          ctx.fillStyle = evilRatio > 0.5 ? "#4a322e" : "#2f6e3e";
          ctx.fillRect(tx - 9, ty - 14, 18, 9);
          ctx.fillStyle = evilRatio > 0.5 ? "#613e36" : "#458f4e";
          ctx.fillRect(tx - 6, ty - 22, 12, 9);
          ctx.fillRect(tx - 3, ty - 28, 6, 7);
        }
        ctx.restore();
      }
    }

    renderIslandGround(ctx, time, evilRatio, assets = null, sunState = null, seasonId = "spring") {
      const mapInfo = this._resolveMapImage(assets);
      if (mapInfo) {
        // Ảnh nền Pixel-Art island_map đã được vẽ làm nền chính ở renderOcean -> bỏ qua lớp phẳng cũ
        // 1. Lớp phủ 4 Mùa rất nhẹ (alpha 0.08–0.16) để giữ nguyên độ trong trẻo của tranh pixel-art gốc
        if (evilRatio < 0.85) {
          const seasonTint = {
            spring: { color: "rgba(130, 235, 138, 0.08)", comp: "soft-light" },
            summer: { color: "rgba(255, 214, 92, 0.12)", comp: "soft-light" },
            autumn: { color: "rgba(224, 126, 42, 0.14)", comp: "source-over" },
            winter: { color: "rgba(208, 236, 255, 0.15)", comp: "source-over" },
          }[seasonId];
          if (seasonTint) {
            ctx.save();
            this.traceCoastContour(ctx, 0.96, 0.96, 0);
            ctx.clip();
            ctx.globalAlpha = Math.max(0, 1 - evilRatio * 1.15);
            ctx.globalCompositeOperation = seasonTint.comp;
            ctx.fillStyle = seasonTint.color;
            ctx.fillRect(0, 0, WORLD_W, WORLD_H);
            ctx.restore();
          }
        }

        // 2. Lớp phủ Hắc Ám (evilRatio > 0.15): ánh tím sẫm / đỏ tối lan từ tâm Đền Thờ để thấy rõ đảo chuyển Thiện/Ác
        if (evilRatio > 0.15) {
          const ev = Math.min(1, (evilRatio - 0.15) / 0.85);
          ctx.save();
          this.traceCoastContour(ctx, 1.04, 1.04, 0);
          ctx.clip();
          const evilGrad = ctx.createRadialGradient(
            this.centerX,
            this.centerY - 40,
            60,
            this.centerX,
            this.centerY,
            this.radiusX * (0.55 + ev * 0.65)
          );
          evilGrad.addColorStop(0, `rgba(92, 18, 38, ${(0.22 + ev * 0.24).toFixed(3)})`);
          evilGrad.addColorStop(0.62, `rgba(54, 14, 48, ${(0.16 + ev * 0.22).toFixed(3)})`);
          evilGrad.addColorStop(1, `rgba(28, 10, 34, ${(0.08 + ev * 0.18).toFixed(3)})`);
          ctx.fillStyle = evilGrad;
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
          ctx.restore();
        }

        // 3. Bọt thác suối động tinh tế tại cửa thác Tây-Nam trên ảnh nền
        const mr = this._lastMapRect || {
          x: Math.round(this.centerX - WORLD_W * 0.5),
          y: Math.round(this.centerY - WORLD_H * 0.5),
          w: WORLD_W,
          h: WORLD_H,
        };
        const wfX = Math.round(mr.x + mr.w * 0.238);
        const wfY = Math.round(mr.y + mr.h * 0.785);
        const splashPulse = Math.sin(time * 5.2) * 3.0;
        const fallLava = evilRatio >= 0.82;
        ctx.save();
        ctx.fillStyle = fallLava ? "rgba(255, 168, 72, 0.42)" : "rgba(232, 253, 255, 0.55)";
        ctx.beginPath();
        ctx.ellipse(wfX, wfY, 20 + splashPulse, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fallLava ? "rgba(255, 226, 132, 0.75)" : "rgba(248, 255, 255, 0.82)";
        for (let b = 0; b < 5; b++) {
          const ang = (b / 5) * Math.PI * 2 + time * 2.5;
          const hop = Math.abs(Math.sin(time * 5.6 + b * 1.2));
          ctx.fillRect(
            Math.round(wfX + Math.cos(ang) * (8 + hop * 9)),
            Math.round(wfY - 2 - hop * 7),
            3,
            3
          );
        }
        ctx.restore();

        // 4. Bến Cảng Nam + Thuyền Buồm đung đưa & vết cháy phép thuật (không vẽ vòng xi măng/vòng nét đứt đè lên quảng trường đá)
        this.renderHarborAndBoat(ctx, time, assets, sunState);
        this.renderScorchesAndRing(ctx, time, evilRatio, true);
        return;
      }

      // === FALLBACK PROCEDURAL (khi ảnh island_map chưa tải xong) ===
      ctx.save();
      // Tắt smoothing khi phóng 2x lớp địa hình pixel-art để giữ từng chấm dither & gạch lát sắc nét
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.islandGoodLayer, 0, 0, WORLD_W, WORLD_H);

      // Lớp phủ chuyển sắc 4 Mùa (Xuân / Hạ / Thu / Đông) đã cache sẵn Offscreen (0% tốn FPS)
      if (evilRatio < 0.88) {
        const seasonLayer = this.getSeasonOverlay(seasonId);
        if (seasonLayer) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - evilRatio * 1.15);
          ctx.drawImage(seasonLayer, 0, 0, WORLD_W, WORLD_H);
          ctx.restore();
        }
      }

      // Chuyển hóa địa hình Ác LAN TỎA TỪ ĐỀN THỜ RA RÌA ĐẢO
      if (evilRatio > 0.01) {
        if (evilRatio >= 0.96) {
          ctx.drawImage(this.islandEvilLayer, 0, 0, WORLD_W, WORLD_H);
        } else {
          ctx.save();
          const spreadR = 0.14 + evilRatio * 1.02;
          ctx.beginPath();
          for (let i = 0; i <= 72; i++) {
            const a = (Math.PI * 2 * i) / 72;
            const wob = 1 + Math.sin(a * 5 + 0.7) * 0.07 + Math.cos(a * 9 - 1.2) * 0.04;
            const rx = this.radiusX * spreadR * wob;
            const ry = this.radiusY * spreadR * wob;
            const x = this.centerX + Math.cos(a) * rx;
            const y = this.centerY + Math.sin(a) * ry;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.clip();
          ctx.globalAlpha = Math.min(1, evilRatio * 1.45);
          ctx.drawImage(this.islandEvilLayer, 0, 0, WORLD_W, WORLD_H);
          ctx.restore();

          // Viền tro lửa âm ỉ dọc ranh giới đang lan tỏa của vùng đất Ác
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = `rgba(255, 92, 36, ${((1 - evilRatio) * 0.42).toFixed(2)})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let i = 0; i <= 72; i++) {
            const a = (Math.PI * 2 * i) / 72;
            const wob = 1 + Math.sin(a * 5 + 0.7) * 0.07 + Math.cos(a * 9 - 1.2) * 0.04;
            const x = this.centerX + Math.cos(a) * this.radiusX * spreadR * wob;
            const y = this.centerY + Math.sin(a) * this.radiusY * spreadR * wob;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();

      // 1. Suối Thần (bờ đá cuội, lau sậy, vệt sóng trôi xuôi dòng, bọt cửa suối & cầu gỗ đổ bóng nước)
      this.renderSacredStreamAndBridge(ctx, time, evilRatio, seasonId);

      // 2. Chi tiết vi mô: đá cuội, vỏ sò/sao biển, hàng rào ruộng, hoa dại lay gió & nấm linh khí
      this.renderGroundMicroDetails(ctx, time, evilRatio, sunState, seasonId);

      // 3. Bến Cảng Nam hoàn chỉnh: Cầu cảng gỗ, thùng hàng, đèn lồng bến & Thuyền Buồm Hi-Bit đung đưa
      this.renderHarborAndBoat(ctx, time, assets, sunState);

      this.renderScorchesAndRing(ctx, time, evilRatio);
    }

    /** Vẽ Suối Thần có bờ đá cuội 2 bên, lau sậy, vệt sóng chảy xuôi dòng theo time, bọt trắng cửa suối & cầu gỗ đổ bóng */
    renderSacredStreamAndBridge(ctx, time, evilRatio, seasonId = "spring") {
      const isLava = evilRatio > 0.45;
      const isWinter = seasonId === "winter" && evilRatio < 0.5;
      ctx.save();

      // 1. Bờ đá cuội hai bên dòng suối & Hồ Linh Khí
      const pebbleCols = isLava
        ? ["#3c2928", "#543630", "#291c1c"]
        : isWinter
          ? ["#a6bccb", "#d8ebf7", "#7d93a3"]
          : ["#8c9288", "#b4b29c", "#6c736d"];
      for (let i = 0; i < this.streamPebbles.length; i++) {
        const pb = this.streamPebbles[i];
        ctx.fillStyle = "rgba(12, 22, 24, 0.28)";
        ctx.fillRect(pb.x, pb.y + pb.h, pb.w, 1);
        ctx.fillStyle = pebbleCols[pb.tone];
        ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
        ctx.fillStyle = isLava ? "#7a4a3c" : "#dce6dc";
        ctx.fillRect(pb.x + 1, pb.y, Math.max(1, pb.w - 3), 1);
      }

      // 2. Vệt sóng dòng chảy pixel trôi xuôi dòng từ Hồ Linh Khí xuống cửa suối
      const pondX = this.centerX - 360;
      const pondY = this.centerY - 295;
      // Gợn sóng nhẹ trên mặt Hồ Linh Khí
      for (let i = 0; i < 6; i++) {
        const px = Math.round(pondX - 34 + i * 13 + Math.sin(time * 1.9 + i * 1.3) * 4);
        const py = Math.round(pondY - 12 + (i % 3) * 11);
        ctx.fillStyle = isLava ? "rgba(255, 212, 96, 0.72)" : "rgba(216, 252, 255, 0.68)";
        ctx.fillRect(px, py, 8, 2);
      }
      // Vệt sóng chảy dọc thân suối (2 làn sóng tốc độ lệch nhẹ tạo chiều sâu)
      for (let i = 0; i < 24; i++) {
        const t = ((i / 24) + time * (isLava ? 0.085 : 0.175)) % 1;
        const wy = this.centerY - 245 + t * (this.radiusY * 1.50);
        const lane = (i % 3) - 1;
        const wx = this.getStreamCenterX(wy) + lane * 4.5 + Math.sin(time * 2.6 + i) * 2;
        if (this.getIslandField(wx, wy) > 0.945) continue;
        ctx.fillStyle = isLava ? "rgba(255, 168, 62, 0.55)" : "rgba(156, 240, 250, 0.55)";
        ctx.fillRect(Math.round(wx - 2), Math.round(wy - 4), 4, 8);
        ctx.fillStyle = isLava ? "rgba(255, 234, 134, 0.85)" : "rgba(234, 254, 255, 0.82)";
        ctx.fillRect(Math.round(wx - 1), Math.round(wy - 1), 2, 5);
      }

      // 3. Khóm lau sậy / cỏ nước rung rinh dọc hai bờ suối
      const reedCol = isLava ? "#5e4338" : seasonId === "autumn" ? "#c29246" : isWinter ? "#8eb2bc" : "#4ca858";
      const reedHi = isLava ? "#7c5848" : seasonId === "autumn" ? "#dfb25c" : isWinter ? "#cde6f2" : "#78d274";
      for (let i = 0; i < this.streamReeds.length; i++) {
        const rd = this.streamReeds[i];
        const sway = Math.round(Math.sin(time * 2.3 + rd.phase) * 1.5);
        ctx.fillStyle = reedCol;
        ctx.fillRect(rd.x - 2 + sway, rd.y - 8, 2, 8);
        ctx.fillRect(rd.x + 2 + sway, rd.y - 6, 2, 6);
        ctx.fillStyle = reedHi;
        ctx.fillRect(rd.x + sway, rd.y - 10, 2, 10);
        if (rd.hasCattail && !isLava) {
          ctx.fillStyle = "#6e4426";
          ctx.fillRect(rd.x + sway, rd.y - 12, 2, 4);
        }
      }

      // 4. Thác nước / Cửa suối đổ ra biển Nam + cụm bọt nước trắng tung tóe sống động
      const fallLava = evilRatio >= 0.86;
      const fallY = this.centerY + this.radiusY * 0.92;
      const fallX = Math.round(this.getStreamCenterX(fallY));
      ctx.fillStyle = fallLava ? "#e64a1c" : "#38bcd6";
      ctx.fillRect(fallX - 11, Math.round(fallY - 2), 22, 44);
      ctx.fillStyle = fallLava ? "#ff9238" : "#7ae4f5";
      ctx.fillRect(fallX - 7, Math.round(fallY), 14, 42);
      ctx.fillStyle = fallLava ? "#ffd257" : "#defaff";
      for (let s = 0; s < 6; s++) {
        const fy = Math.round(fallY + ((time * 48 + s * 8) % 42));
        ctx.fillRect(fallX - 8 + (s % 3) * 6, fy, 4, 7);
      }
      // Cụm bọt nước trắng tung tóe liên tục ở cửa suối đổ ra biển
      const splashBaseY = Math.round(fallY + 43);
      const splashPulse = Math.sin(time * 5.2) * 3.5;
      ctx.fillStyle = fallLava ? "rgba(255, 168, 72, 0.45)" : "rgba(218, 250, 255, 0.56)";
      ctx.beginPath();
      ctx.ellipse(fallX, splashBaseY, 22 + splashPulse, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fallLava ? "rgba(255, 226, 132, 0.78)" : "rgba(246, 254, 255, 0.86)";
      ctx.beginPath();
      ctx.ellipse(fallX, splashBaseY - 1, 13 - splashPulse * 0.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2 + time * 2.4;
        const hop = Math.abs(Math.sin(time * 5.8 + b * 1.1));
        const bx = Math.round(fallX + Math.cos(ang) * (10 + hop * 10));
        const by = Math.round(splashBaseY - 2 - hop * 8);
        ctx.fillRect(bx, by, 3, 3);
      }

      // 5. Cầu gỗ bắc qua Suối Thần có bóng đổ mềm xuống mặt nước & vệt nước rẽ quanh trụ cầu
      const brY = Math.round(this.centerY + 12);
      const brX = Math.round(this.getStreamCenterX(brY));
      // Bóng cầu gỗ đổ xuống mặt nước phía dưới dòng chảy
      ctx.fillStyle = "rgba(6, 20, 28, 0.42)";
      ctx.fillRect(brX - 24, brY - 4, 48, 26);
      ctx.fillStyle = "rgba(6, 20, 28, 0.24)";
      ctx.fillRect(brX - 22, brY + 20, 44, 6);
      // Vệt bọt nước nhỏ rẽ dòng dưới chân cầu
      const pilRip = Math.round(Math.sin(time * 4.5) * 1.5);
      ctx.fillStyle = isLava ? "rgba(255, 214, 110, 0.55)" : "rgba(222, 252, 255, 0.62)";
      ctx.fillRect(brX - 14, brY + 16 + pilRip, 8, 2);
      ctx.fillRect(brX + 6, brY + 15 - pilRip, 8, 2);
      // Mặt ván & dầm cầu gỗ
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(brX - 24, brY - 15, 48, 28);
      ctx.fillStyle = "#96663d";
      for (let bx = -20; bx <= 16; bx += 7) {
        ctx.fillRect(brX + bx, brY - 13, 5, 24);
        ctx.fillStyle = "#b07d4f";
        ctx.fillRect(brX + bx, brY - 13, 2, 24);
        ctx.fillStyle = "#96663d";
      }
      // Tay vịn gỗ & 4 trụ cầu mũ đồng
      ctx.fillStyle = "#452915";
      ctx.fillRect(brX - 25, brY - 18, 50, 4);
      ctx.fillRect(brX - 25, brY + 11, 50, 4);
      ctx.fillStyle = "#d9b468";
      ctx.fillRect(brX - 24, brY - 19, 4, 3);
      ctx.fillRect(brX + 20, brY - 19, 4, 3);
      ctx.fillRect(brX - 24, brY + 10, 4, 3);
      ctx.fillRect(brX + 20, brY + 10, 4, 3);
      ctx.restore();
    }

    /** Vẽ chi tiết vi mô: đá cuội, vỏ sò/sao biển bãi cát, hàng rào đồng ruộng, hoa dại lay gió & nấm linh khí */
    renderGroundMicroDetails(ctx, time, evilRatio, sunState, seasonId = "spring") {
      const nightF = sunState ? sunState.nightFactor : 0;
      const isAutumn = seasonId === "autumn" && evilRatio < 0.5;
      const isWinter = seasonId === "winter" && evilRatio < 0.5;
      ctx.save();

      // 1. Đá cuội nhỏ rải rác trên đảo
      const landPebCols = evilRatio > 0.55
        ? ["#3c3336", "#504448", "#2b2427"]
        : isWinter
          ? ["#a6b8c4", "#d6e6f2", "#8496a2"]
          : ["#8b938c", "#adb4aa", "#6e7670"];
      for (let i = 0; i < this.groundPebbles.length; i++) {
        const pb = this.groundPebbles[i];
        ctx.fillStyle = "rgba(12, 20, 18, 0.24)";
        ctx.fillRect(pb.x, pb.y + pb.h, pb.w, 1);
        ctx.fillStyle = landPebCols[pb.tone];
        ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
      }

      // 2. Vỏ sò & sao biển nhỏ pixel-art trên bãi cát vàng
      if (evilRatio < 0.65) {
        for (let i = 0; i < this.beachShells.length; i++) {
          const sh = this.beachShells[i];
          ctx.fillStyle = sh.col;
          if (sh.kind === "starfish") {
            // Sao biển 5px chữ thập pixel
            ctx.fillRect(sh.x - 1, sh.y - 3, 2, 6);
            ctx.fillRect(sh.x - 3, sh.y - 1, 6, 2);
            ctx.fillStyle = "#ffd6bd";
            ctx.fillRect(sh.x - 1, sh.y - 1, 2, 2);
          } else if (sh.kind === "shell") {
            ctx.fillRect(sh.x - 2, sh.y - 1, 4, 3);
            ctx.fillStyle = "#d9c29e";
            ctx.fillRect(sh.x - 1, sh.y + 1, 2, 1);
          } else {
            ctx.fillRect(sh.x - 2, sh.y - 2, 4, 3);
            ctx.fillRect(sh.x - 1, sh.y + 1, 2, 1);
          }
        }
      }

      // 3. Hàng rào gỗ thấp khung Khu Ruộng phía Nam (có bóng đổ nhẹ)
      const fY = Math.round(this.centerY + 162);
      const segments = [
        [this.centerX - 220, this.centerX - 42],
        [this.centerX + 58, this.centerX + 232],
      ];
      for (const [x0, x1] of segments) {
        ctx.fillStyle = "rgba(16, 18, 14, 0.26)";
        ctx.fillRect(Math.round(x0), fY + 2, Math.round(x1 - x0), 3);
        ctx.fillStyle = "#593b22";
        ctx.fillRect(Math.round(x0), fY - 7, Math.round(x1 - x0), 3);
        ctx.fillRect(Math.round(x0), fY - 2, Math.round(x1 - x0), 3);
        ctx.fillStyle = "#8f633b";
        for (let px = x0; px <= x1; px += 22) {
          ctx.fillRect(Math.round(px - 2), fY - 11, 4, 13);
          ctx.fillStyle = "#b28150";
          ctx.fillRect(Math.round(px - 2), fY - 11, 2, 3);
          ctx.fillStyle = "#8f633b";
        }
      }

      // 4. Cụm cỏ & hoa dại rung rinh nhẹ theo gió (đổi màu hài hòa theo 4 Mùa)
      const grassBaseCol =
        evilRatio > 0.55
          ? "#57463e"
          : isWinter
            ? "#b4d6e8"
            : isAutumn
              ? "#c99642"
              : "#74cf68";
      for (let i = 0; i < this.grassTufts.length; i++) {
        const gt = this.grassTufts[i];
        const sway = Math.round(Math.sin(time * 2.3 + gt.phase) * 1.5);
        const gx = Math.round(gt.x);
        const gy = Math.round(gt.y);
        ctx.fillStyle = grassBaseCol;
        ctx.fillRect(gx - 2 + sway, gy - 4, 2, 4);
        ctx.fillRect(gx + 1 + sway, gy - 5, 2, 5);
        if (gt.hasFlower && evilRatio < 0.5 && !isWinter) {
          ctx.fillStyle = isAutumn ? "#f2a444" : gt.flowerCol;
          ctx.fillRect(gx + sway, gy - 6, 3, 3);
          ctx.fillStyle = "#fff9e2";
          ctx.fillRect(gx + 1 + sway, gy - 5, 1, 1);
        }
      }

      // 5. Nấm linh khí trong Khu Rừng Tây (ban ngày không phát sáng; ban đêm 1/3 cụm lấp lánh dịu)
      if (evilRatio < 0.55) {
        for (let idx = 0; idx < this.spiritMushrooms.length; idx++) {
          const m = this.spiritMushrooms[idx];
          const mx = Math.round(m.x);
          const my = Math.round(m.y);
          const glow = 0.55 + Math.sin(time * 2.8 + m.phase) * 0.25;
          ctx.fillStyle = "#d8f2e8";
          ctx.fillRect(mx - 1, my - 3, 2, 3);
          ctx.fillStyle = "#6bf2d6";
          ctx.fillRect(mx - 3, my - 5, 6, 3);
          if (nightF > 0.28 && idx % 3 === 0) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = `rgba(104, 245, 224, ${(nightF * glow * 0.18).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my - 4, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    /** Vẽ Bến Cảng Nam hoàn chỉnh (cầu cảng căn thẳng chân cầu thang đá Nam, thùng hàng, đèn lồng bến & Thuyền Buồm Hi-Bit) */
    renderHarborAndBoat(ctx, time, assets, sunState) {
      const pierX = Math.round(this.centerX + 172);
      const pierY = Math.round(this.centerY + this.radiusY * 0.96);
      const nightF = sunState ? sunState.nightFactor : 0;

      ctx.save();
      // Cột gỗ cắm xuống nước & mặt ván cầu cảng
      ctx.fillStyle = "#3b2415";
      ctx.fillRect(pierX - 24, pierY + 4, 7, 74);
      ctx.fillRect(pierX + 17, pierY + 4, 7, 74);
      ctx.fillStyle = "#7a5130";
      ctx.fillRect(pierX - 22, pierY, 44, 68);
      ctx.fillStyle = "#9e6e44";
      for (let py = 2; py < 66; py += 8) {
        ctx.fillRect(pierX - 20, pierY + py, 40, 5);
      }
      // Thùng hàng gỗ trên cầu cảng
      ctx.fillStyle = "#613d20";
      ctx.fillRect(pierX - 18, pierY + 12, 12, 11);
      ctx.fillStyle = "#a67442";
      ctx.fillRect(pierX - 17, pierY + 13, 10, 9);
      ctx.fillStyle = "#523219";
      ctx.fillRect(pierX - 17, pierY + 17, 10, 2);

      // Trụ buộc dây & cột đèn lồng đầu bến cảng
      ctx.fillStyle = "#4d301b";
      ctx.fillRect(pierX - 24, pierY + 56, 9, 13);
      ctx.fillRect(pierX + 15, pierY + 38, 6, 30);
      ctx.fillStyle = "#d9b468";
      ctx.fillRect(pierX - 23, pierY + 55, 7, 3);
      ctx.fillStyle = "#ffe58a";
      ctx.fillRect(pierX + 16, pierY + 39, 4, 6);

      if (nightF > 0.22) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const lg = ctx.createRadialGradient(pierX + 18, pierY + 42, 2, pierX + 18, pierY + 42, 22);
        lg.addColorStop(0, `rgba(255, 212, 108, ${(nightF * 0.38).toFixed(2)})`);
        lg.addColorStop(1, "rgba(255, 165, 48, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(pierX + 18, pierY + 42, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Thuyền Buồm Hi-Bit neo đậu cạnh bến cảng, đung đưa nhẹ theo nhịp sóng biển!
      const boatSprite = assets && assets.get("island_boat");
      const boatDrawableReady =
        boatSprite &&
        boatSprite.canvas &&
        (!global.BW2.isDrawableReady || global.BW2.isDrawableReady(boatSprite.canvas));
      if (boatDrawableReady) {
        const bx = pierX + 74;
        const by = pierY + 58 + Math.sin(time * 2.4) * 3.5;
        const tilt = Math.sin(time * 1.9 + 0.5) * 0.04;
        const drawH = 74;
        const drawW = Math.round(drawH * (boatSprite.bbox.w / Math.max(1, boatSprite.bbox.h)));

        // Gợn sóng nhỏ quanh mạn thuyền
        ctx.strokeStyle = "rgba(210, 248, 255, 0.52)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(bx), Math.round(by + 2), Math.round(drawW * 0.48), 11, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.translate(Math.round(bx), Math.round(by));
        ctx.rotate(tilt);
        ctx.drawImage(
          boatSprite.canvas,
          boatSprite.bbox.x,
          boatSprite.bbox.y,
          boatSprite.bbox.w,
          boatSprite.bbox.h,
          Math.round(-drawW / 2),
          Math.round(-drawH + 12),
          drawW,
          drawH
        );
        ctx.restore();
      }
      ctx.restore();
    }

    /** Biển chỉ dẫn phân khu nhỏ gọn, tinh tế (tự động ẩn khi zoom gần > 80% để không che cảnh — Nhóm 4) */
    renderZoneLabels(ctx, zoom) {
      if (zoom > 0.80) return;
      const alpha = Math.max(0, Math.min(0.82, (0.82 - zoom) * 3.8));
      const zones = [
        { x: this.centerX - 880, y: this.centerY - 515, text: "🌲 Rừng Nguyên Sinh", color: "#9ef7b0" },
        { x: this.centerX + 1010, y: this.centerY - 335, text: "⛏ Mỏ Đá Pha Lê", color: "#bce8ff" },
        { x: this.centerX + 172, y: this.centerY + 545, text: "🌾 Ruộng & Bến Cảng", color: "#ffe596" },
      ];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '600 13.5px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      for (const z of zones) {
        const tw = Math.ceil(ctx.measureText(z.text).width) + 16;
        const bx = Math.round(z.x - tw / 2);
        const by = Math.round(z.y - 17);
        ctx.fillStyle = "rgba(18, 22, 24, 0.72)";
        ctx.fillRect(bx, by, tw, 23);
        ctx.strokeStyle = "rgba(186, 158, 102, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, tw, 23);
        ctx.fillStyle = z.color;
        ctx.fillText(z.text, Math.round(z.x), Math.round(z.y));
      }
      ctx.restore();
    }

    renderScorchesAndRing(ctx, time, evilRatio, skipRing = false) {
      for (const sc of this.scorches) {
        const a = Math.min(0.75, (sc.life / sc.maxLife) * 1.1);
        ctx.save();
        ctx.fillStyle = `rgba(18, 12, 12, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(Math.round(sc.x), Math.round(sc.y), 34, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 96, 36, ${(a * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(Math.round(sc.x), Math.round(sc.y), 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (skipRing) return;

      const pulse = 0.5 + Math.sin(time * 3.2) * 0.22;
      ctx.save();
      ctx.strokeStyle =
        evilRatio > 0 ? `rgba(255, 96, 42, ${pulse})` : `rgba(114, 232, 247, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.ellipse(this.centerX, this.centerY, 162, 90, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    renderPostLighting(ctx, time, alignmentZone, influenceScale, altar, buildings, sunState = null) {
      const nightF = sunState ? sunState.nightFactor : 0;
      const sunsetF = sunState ? sunState.sunsetFactor : 0;

      // 1. Tia nắng xuyên tán lá (Forest Sunbeams) trong Khu Rừng Tây vào Ban ngày / Hoàng hôn!
      if (nightF < 0.45 && alignmentZone !== "evil") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const beamAlpha = (0.075 + sunsetF * 0.05) * (1 - nightF * 2);
        const beamCol = sunsetF > 0.3 ? `rgba(255, 206, 118, ${beamAlpha.toFixed(3)})` : `rgba(255, 246, 190, ${beamAlpha.toFixed(3)})`;
        for (let i = 0; i < 3; i++) {
          const sway = Math.sin(time * 0.7 + i * 2.1) * 14;
          const bx = this.centerX - 560 + i * 115 + sway;
          const by = this.centerY - 220 + i * 65;
          ctx.fillStyle = beamCol;
          ctx.beginPath();
          ctx.moveTo(bx, by - 90);
          ctx.lineTo(bx + 42, by - 90);
          ctx.lineTo(bx + 128, by + 135);
          ctx.lineTo(bx + 76, by + 135);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Lớp phủ khí quyển Chu kỳ Ngày -> Hoàng hôn -> Đêm dịu mắt (Nhóm 3)
      if (sunsetF > 0.02 || nightF > 0.02) {
        ctx.save();
        if (sunsetF > 0.02) {
          ctx.fillStyle = `rgba(235, 118, 56, ${(sunsetF * 0.16).toFixed(3)})`;
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        }
        if (nightF > 0.02) {
          ctx.fillStyle = `rgba(10, 20, 48, ${(nightF * 0.44).toFixed(3)})`;
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        }
        ctx.restore();
      }

      // 3. Ánh đèn đuốc & đèn hầm mỏ CHỈ bật vào ban đêm (đã xóa vòng nét đứt kiểu radar quanh đảo)
      if (nightF > 0.22) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const lm of this.landmarks) {
          if (lm.type === "torch") {
            const tp = 1 + Math.sin(time * 8 + lm.phase) * 0.06;
            const gx = Math.round(lm.x);
            const gy = Math.round(lm.y - 30);
            const r = Math.round((24 + nightF * 18) * tp);
            const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
            g.addColorStop(0, `rgba(255, 178, 82, ${(nightF * 0.34).toFixed(2)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(gx, gy, r, 0, Math.PI * 2);
            ctx.fill();
          } else if (lm.type === "mine_tunnel") {
            const gx = Math.round(lm.x + 16);
            const gy = Math.round(lm.y - 34);
            const r = Math.round(18 + nightF * 12);
            const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
            g.addColorStop(0, `rgba(255, 206, 98, ${(nightF * 0.30).toFixed(2)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(gx, gy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    renderLandmark(ctx, lm, time, isEvil, assets = null, sunState = null) {
      const shDx = sunState ? sunState.shadowDx : 12;
      const shDy = sunState ? sunState.shadowDy : 4;
      const shAlpha = sunState ? sunState.shadowAlpha : 0.32;

      // 1. Công trình Hi-Bit đặc trưng phân khu (Hầm Mỏ Đá / Cối Xay Gió Đồng Ruộng)
      if (lm.hiKey && assets) {
        const hi = assets.get(lm.hiKey);
        if (hi) {
          ctx.save();
          ctx.fillStyle = `rgba(8, 16, 18, ${shAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(Math.round(lm.x + shDx * 0.55), Math.round(lm.y - 2 + shDy * 0.4), Math.round(lm.w * 0.5), 16, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          const drawH = lm.h;
          const drawW = Math.round(drawH * (hi.bbox.w / Math.max(1, hi.bbox.h)));
          ctx.drawImage(
            hi.canvas,
            hi.bbox.x,
            hi.bbox.y,
            hi.bbox.w,
            hi.bbox.h,
            Math.round(lm.x - drawW / 2),
            Math.round(lm.y - drawH + 10),
            drawW,
            drawH
          );
          ctx.restore();
          return;
        }
      }

      // 2. Bù nhìn rơm dễ thương trên đồng ruộng Nam
      if (lm.type === "scarecrow") {
        const sway = Math.sin(time * 2.2 + lm.phase) * 0.05;
        ctx.save();
        ctx.fillStyle = `rgba(8, 16, 18, ${(shAlpha * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(Math.round(lm.x + 4), Math.round(lm.y), 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(Math.round(lm.x), Math.round(lm.y));
        ctx.rotate(sway);
        ctx.fillStyle = "#5c3b20";
        ctx.fillRect(-2, -26, 4, 26); // cọc gỗ
        ctx.fillRect(-10, -19, 20, 3); // tay ngang
        ctx.fillStyle = "#3c6896";
        ctx.fillRect(-5, -20, 10, 10); // áo nông dân
        ctx.fillStyle = "#e8c468";
        ctx.fillRect(-4, -27, 8, 7); // đầu rơm
        ctx.fillStyle = "#8a5c2e";
        ctx.fillRect(-7, -29, 14, 3); // mũ rộng vành
        ctx.fillRect(-4, -33, 8, 4);
        ctx.restore();
        return;
      }

      const sprite = this.landmarkSprites[lm.type];
      if (!sprite) return;
      ctx.save();
      ctx.fillStyle = `rgba(8, 16, 18, ${(shAlpha * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(Math.round(lm.x + shDx * 0.32), Math.round(lm.y), Math.round(lm.w * 0.45), 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sprite, Math.round(lm.x - lm.w / 2), Math.round(lm.y - lm.h), lm.w, lm.h);

      if (lm.type === "monolith" && isEvil) {
        ctx.fillStyle = "#ff5e33";
        ctx.fillRect(Math.round(lm.x - 2), Math.round(lm.y - 35), 4, 4);
        ctx.fillRect(Math.round(lm.x - 2), Math.round(lm.y - 28), 4, 7);
      }

      if (lm.type === "torch") {
        const flick = Math.round(Math.sin(time * 16 + lm.phase) * 1.5);
        ctx.fillStyle = "#ff6829";
        ctx.fillRect(Math.round(lm.x - 3), Math.round(lm.y - 33 + flick), 7, 7);
        ctx.fillStyle = "#ffe074";
        ctx.fillRect(Math.round(lm.x - 1), Math.round(lm.y - 31 + flick), 3, 4);
      }
      ctx.restore();
    }

    renderCloudShadows(ctx, time = 0, evilRatio = 0, sunState = null) {
      const nightF = sunState ? sunState.nightFactor : 0;
      ctx.save();
      // 1. 3 bóng mây lớn mờ (rgba(10, 28, 44, 0.14)) trôi chầm chậm ngang qua toàn bộ mặt đảo & mặt biển
      const cloudAlpha = Math.max(0.03, 0.14 * (1 - nightF * 0.65));
      ctx.fillStyle = `rgba(10, 28, 44, ${cloudAlpha.toFixed(3)})`;
      for (const c of this.clouds) {
        const cx = Math.round(c.x);
        const cy = Math.round(c.y);
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
        if (c.lobes) {
          for (const [ox, oy, rx, ry] of c.lobes) {
            ctx.moveTo(cx + ox + rx, cy + oy);
            ctx.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }

      // 2. Cánh hoa rừng / lá bay (Thiện) hoặc Tro tàn bay lơ lửng (Ác)
      for (const p of this.petals) {
        ctx.fillStyle = evilRatio > 0.5 ? "rgba(195, 165, 152, 0.65)" : p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
      }

      // 3. 3 chú chim hải âu pixel trắng bay lượn chậm trên mặt biển (kèm bóng mờ trên nước)
      if (nightF < 0.65 && evilRatio < 0.65) {
        for (const g of this.seagulls) {
          const gx = Math.round(this.centerX + Math.cos(g.angle) * g.rx);
          const gy = Math.round(this.centerY + Math.sin(g.angle) * g.ry);
          const wing = Math.round(Math.sin(time * 5.6 + g.flapPhase) * 2.6);
          // Bóng mờ nhỏ trên mặt biển phía dưới chim
          ctx.fillStyle = "rgba(8, 28, 44, 0.22)";
          ctx.fillRect(gx - 3, gy + 18, 7, 2);
          // Thân & sải cánh chim hải âu pixel trắng
          ctx.fillStyle = "rgba(248, 253, 255, 0.92)";
          ctx.fillRect(gx - 6, gy + wing, 4, 2);
          ctx.fillRect(gx - 2, gy + Math.round(wing * 0.4), 2, 2);
          ctx.fillRect(gx, gy, 3, 2);
          ctx.fillRect(gx + 3, gy + Math.round(wing * 0.4), 2, 2);
          ctx.fillRect(gx + 5, gy + wing, 4, 2);
        }
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 5. GAME ENGINE CHÍNH
   * ========================================================================== */
  const SPELL_COOLDOWNS = {
    rain: 4.0,
    lightning: 3.5,
    shield: 8.0,
    meteor: 10.0,
  };
  const IMPRESSIVENESS_MILESTONES =
    (global.BW2 && Array.isArray(global.BW2.IMPRESSIVENESS_MILESTONES) && global.BW2.IMPRESSIVENESS_MILESTONES) || [
      300, 600, 1000, 1500, 2200, 3000,
    ];

  class BlackAndWhiteGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.renderScale = 1;
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";

      // DOM HUD
      this.gameViewport = document.querySelector(".game-viewport");
      this.loadingOverlay = document.getElementById("loadingOverlay");
      this.loadStatus = document.getElementById("loadStatus");
      this.alignmentMarker = null;
      this.alignmentLabel = null;
      this.hungerFill = document.getElementById("hungerFill");
      this.hungerText = document.getElementById("hungerText");
      this.hudGrowthBox = document.getElementById("hudGrowthBox");
      this.hudGrowthFill = document.getElementById("hudGrowthFill");
      this.hudGrowthText = document.getElementById("hudGrowthText");

      this.statPopEl = document.getElementById("statPop");
      this.statWoodEl = document.getElementById("statWood");
      this.statStoneEl = document.getElementById("statStone");
      this.statGrainEl = document.getElementById("statGrain");
      this.statManaEl = document.getElementById("statMana");
      this.statDiamondEl = document.getElementById("statDiamond");
      this.statImpEl = document.getElementById("statImp");

      this.chipWood = document.getElementById("chipWood");
      this.chipStone = document.getElementById("chipStone");
      this.chipGrain = document.getElementById("chipGrain");
      this.chipMana = document.getElementById("chipMana");
      this.cntLumberjack = document.getElementById("cntLumberjack");
      this.cntMiner = document.getElementById("cntMiner");
      this.cntFarmer = document.getElementById("cntFarmer");
      this.cntBuilder = document.getElementById("cntBuilder");
      this.cntWorshipper = document.getElementById("cntWorshipper");
      this.cntIdle = document.getElementById("cntIdle");
      this.cntChildren = document.getElementById("cntChildren");
      this.roleAlertText = document.getElementById("roleAlertText");
      this.roleAssignButtons = Array.from(document.querySelectorAll("[data-assign-job]"));
      this.roleStepButtons = Array.from(document.querySelectorAll("[data-role-job][data-role-delta]"));
      this.btnWorkforceAuto = document.getElementById("btnWorkforceAuto");
      this.workforceAuto = false;
      this.workforceAutoTimer = 0;
      this.roleStepGroups = Array.from(document.querySelectorAll("[data-job-group]"));

      this.vpTitle = null;
      this.vpJobButtons = [];
      this.selectedVillager = null;

      this.oracleModal = document.getElementById("oracleModal");
      this.oracleQuestion = document.getElementById("oracleQuestion");
      this.oracleTraitPreview = document.getElementById("oracleTraitPreview");
      this.btnOracleAllow = document.getElementById("btnOracleAllow");
      this.btnOracleForbid = document.getElementById("btnOracleForbid");
      this.btnOracleFree = document.getElementById("btnOracleFree");

      this.btnBuildHouse = document.getElementById("btnBuildHouse");
      this.btnBuildGranary = document.getElementById("btnBuildGranary");
      this.btnBuildDock = document.getElementById("btnBuildDock");
      this.btnBuildMarket = document.getElementById("btnBuildMarket");
      this.btnBuildSchool = document.getElementById("btnBuildSchool");
      this.btnBuildTower = document.getElementById("btnBuildTower");
      this.btnBuildShrine = document.getElementById("btnBuildShrine");
      this.btnBuildWonder = document.getElementById("btnBuildWonder");
      this.btnTouchHand = document.getElementById("btnTouchHand");
      this.btnCancelBlueprint = document.getElementById("btnCancelBlueprint");
      this.btnSpellRain = document.getElementById("btnSpellRain");
      this.btnSpellLightning = document.getElementById("btnSpellLightning");
      this.btnSpellShield = document.getElementById("btnSpellShield");
      this.btnSpellMeteor = document.getElementById("btnSpellMeteor");
      this.btnWolfSkillE = document.getElementById("btnWolfSkillE");
      this.btnWolfSkillT = document.getElementById("btnWolfSkillT");
      this.btnWolfLv7Skill = document.getElementById("btnWolfLv7Skill");
      this.btnWolfUlt = document.getElementById("btnWolfUlt");
      this.btnCallWave = document.getElementById("btnCallWave");
      this.btnPeacePause = document.getElementById("btnPeacePause");
      this.mindBlessingsList = document.getElementById("mindBlessingsList");
      this.mindBlessingCount = document.getElementById("mindBlessingCount");
      this.btnDrawBlessing = document.getElementById("btnDrawBlessing");
      this.btnResetBlessings = document.getElementById("btnResetBlessings");
      this.blessingDraftModal = document.getElementById("blessingDraftModal");
      this.blessingCardsGrid = document.getElementById("blessingCardsGrid");
      this.blessingDraftSub = document.getElementById("blessingDraftSub");
      this.btnRerollBlessings = document.getElementById("btnRerollBlessings");
      this.btnCloseBlessingDraft = document.getElementById("btnCloseBlessingDraft");
      this.altarDefeatModal = document.getElementById("altarDefeatModal");
      this.altarDefeatSummary = document.getElementById("altarDefeatSummary");
      this.btnRebuildAltar = document.getElementById("btnRebuildAltar");
      this.btnDefeatReset = document.getElementById("btnDefeatReset");
      this.guideBanner = document.getElementById("guideBanner");
      this.guideStepBadge = document.getElementById("guideStepBadge");
      this.guideStepText = document.getElementById("guideStepText");
      this.btnDismissGuide = document.getElementById("btnDismissGuide");
      this.islandEventBanner = document.getElementById("islandEventBanner");
      this.islandEventTitle = document.getElementById("islandEventTitle");
      this.islandEventDesc = document.getElementById("islandEventDesc");
      this.duelChallengeActions = document.getElementById("duelChallengeActions");
      this.btnAcceptDuel = document.getElementById("btnAcceptDuel");
      this.btnDeclineDuel = document.getElementById("btnDeclineDuel");
      this.buildingUpgradePopup = document.getElementById("buildingUpgradePopup");
      this.buTitle = document.getElementById("buTitle");
      this.buInfo = document.getElementById("buInfo");
      this.btnConfirmBuildUpgrade = document.getElementById("btnConfirmBuildUpgrade");
      this.btnDemolishBuilding = document.getElementById("btnDemolishBuilding");
      this.btnCloseBuildUpgrade = document.getElementById("btnCloseBuildUpgrade");
      this._demolishConfirmId = null;
      this.beastCommandPopup = document.getElementById("beastCommandPopup");
      this.bcTitle = document.getElementById("bcTitle");
      this.bcMoodHint = document.getElementById("bcMoodHint");
      this.btnBeastDirect = document.getElementById("btnBeastDirect");
      this.btnBeastOpenMind = document.getElementById("btnBeastOpenMind");
      this.btnCloseBeastPopup = document.getElementById("btnCloseBeastPopup");
      this.directModeBar = document.getElementById("directModeBar");
      this.btnCancelDirect = document.getElementById("btnCancelDirect");
      this.beastPopupOpen = false;
      this.directingBeast = false;
      this._mousePanReady = false;
      this._didLeftPan = false;
      this.victoryModal = document.getElementById("victoryModal");
      this.victoryRank = document.getElementById("victoryRank");
      this.victorySummary = document.getElementById("victorySummary");
      this.victoryStats = document.getElementById("victoryStats");
      this.btnContinueEndless = document.getElementById("btnContinueEndless");
      this.selectedBuilding = null;
      this.islandEventTimer = 65;
      this.islandEventBannerTimer = 0;
      this.guideDismissed = false;
      this.victoryShown = false;
      this.btnAssignLumberjack = document.querySelector('[data-role-job="lumberjack"][data-role-delta="1"]');
      this.hudSyncTimer = 0;
      this._lastWaitingDecree = false;
      this.btnMakeHungry = document.getElementById("btnMakeHungry");
      this.btnZoomIn = document.getElementById("btnZoomIn");
      this.btnZoomOut = document.getElementById("btnZoomOut");
      this.btnZoomReset = document.getElementById("btnZoomReset");
      this.btnMind = document.getElementById("btnMind");
      this.btnToggleHud = document.getElementById("btnToggleHud");
      this.hudRestoreBar = document.getElementById("hudRestoreBar");
      this.btnRestoreHud = document.getElementById("btnRestoreHud");
      this.btnHudFitClean = document.getElementById("btnHudFitClean");
      this.btnOverviewMenu = document.getElementById("btnOverviewMenu");
      this.hudHidden = false;
      this.btnSettingsMenu = document.getElementById("btnSettingsMenu");
      this.settingsPopover = document.getElementById("settingsPopover");
      this.hudTopBar = document.getElementById("hudTopBar");
      this.roleDock = document.getElementById("roleDock");
      this.btnToggleWorkforce = document.getElementById("btnToggleWorkforce");
      this.workforceAlertDot = document.getElementById("workforceAlertDot");
      this.touchModeChip = document.getElementById("touchModeChip");
      this.touchModeText = document.getElementById("touchModeText");
      this.btnToggleSpellLock = document.getElementById("btnToggleSpellLock");
      this.btnCancelTouchMode = document.getElementById("btnCancelTouchMode");
      this.commandDock = document.getElementById("commandDock");
      this.dockTabButtons = Array.from(document.querySelectorAll("[data-dock-tab]"));
      this.dockTabPanels = Array.from(document.querySelectorAll("[data-dock-panel]"));
      this.btnToggleResTag = document.getElementById("btnToggleResTag");
      this.tagDiamond = document.getElementById("tagDiamond");
      this.tagPop = document.getElementById("tagPop");
      this.tagMana = document.getElementById("tagMana");
      this.tagSeason = document.getElementById("tagSeason");
      this.resExpanded = false;
      this.dockTrayOpen = false;
      this.activeDockTab = "build";
      this._resetConfirmTimer = null;
      this._saveFlashTimer = null;
      this._hasUsedTouch = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
      this.btnTimeCycle = document.getElementById("btnTimeCycle");
      this.btnMute = document.getElementById("btnMute");
      this.btnDebug = document.getElementById("btnDebug");
      this.btnRecords = document.getElementById("btnRecords");
      this.recordsModal = document.getElementById("recordsModal");
      this.btnCloseRecords = document.getElementById("btnCloseRecords");
      this.btnCloseRecordsFoot = document.getElementById("btnCloseRecordsFoot");
      this.recBestWave = document.getElementById("recBestWave");
      this.recTotalKraken = document.getElementById("recTotalKraken");
      this.recTotalKills = document.getElementById("recTotalKills");
      this.recDuelsWon = document.getElementById("recDuelsWon");
      this.recArchCount = document.getElementById("recArchCount");
      this.recordsArchetypeGrid = document.getElementById("recordsArchetypeGrid");
      this.btnManualSave = document.getElementById("btnManualSave");
      this.btnExportSave = document.getElementById("btnExportSave");
      this.btnImportSave = document.getElementById("btnImportSave");
      this.saveTimeMeta = document.getElementById("saveTimeMeta");
      this.btnResetSave = document.getElementById("btnResetSave");
      this.btnAltarBloom = document.getElementById("btnAltarBloom");
      this.btnOffering = document.getElementById("btnOffering");
      this.btnTradeSurplus = document.getElementById("btnTradeSurplus");
      this.btnFestival = document.getElementById("btnFestival");
      this.festivalPctText = document.getElementById("festivalPctText");
      this.combatTacticsBar = document.getElementById("combatTacticsBar");
      this.combatTacticsText = document.getElementById("combatTacticsText");

      // Mục 1–5: Thời tiết, Dân Quân, Đại Lễ Kì Tích Đền Thờ & Thỉnh Cầu Dân Làng
      this.weatherChip = document.getElementById("weatherChip");
      this.weatherIcon = document.getElementById("weatherIcon");
      this.weatherLabel = document.getElementById("weatherLabel");
      this.seasonBadge = document.getElementById("seasonBadge");
      this.militiaStepper = document.getElementById("militiaStepper");
      this.btnMilitiaMinus = document.getElementById("btnMilitiaMinus");
      this.btnMilitiaPlus = document.getElementById("btnMilitiaPlus");
      this.cntMilitia = document.getElementById("cntMilitia");
      this.btnMiracleStorm = document.getElementById("btnMiracleStorm");
      this.miracleStormMeta = document.getElementById("miracleStormMeta");
      this.btnMiracleGoldRain = document.getElementById("btnMiracleGoldRain");
      this.miracleGoldMeta = document.getElementById("miracleGoldMeta");
      this.btnMiracleTitan = document.getElementById("btnMiracleTitan");
      this.miracleTitanMeta = document.getElementById("miracleTitanMeta");
      this.btnMilitaryTech = document.getElementById("btnMilitaryTech");
      this.militaryTechMeta = document.getElementById("militaryTechMeta");
      this.petitionBanner = document.getElementById("petitionBanner");
      this.petitionTitle = document.getElementById("petitionTitle");
      this.petitionTimer = document.getElementById("petitionTimer");
      this.petitionDesc = document.getElementById("petitionDesc");
      this.btnPetitionFocus = document.getElementById("btnPetitionFocus");
      this.btnPetitionAction = document.getElementById("btnPetitionAction");
      this.btnPetitionEvil = document.getElementById("btnPetitionEvil");

      this.debugOnlyEls = Array.from(document.querySelectorAll(".debug-only"));
      this.autoSaveTimer = 0;
      this.lastSavedAt = null;
      this.sessionState = "BOOT"; // "BOOT" | "TITLE_CHOICE" | "PLAYING" | "RESETTING"
      this._pendingSaveData = null;
      this._hasSessionProgress = false;

      // Bảng chọn Tiếp tục / Chơi mới & Hộp xác nhận Chơi lại từ đầu
      this.saveChoiceModal = document.getElementById("saveChoiceModal");
      this.scWolfMeta = document.getElementById("scWolfMeta");
      this.scVillageMeta = document.getElementById("scVillageMeta");
      this.scWaveMeta = document.getElementById("scWaveMeta");
      this.scSavedAtMeta = document.getElementById("scSavedAtMeta");
      this.saveChoiceActions = document.getElementById("saveChoiceActions");
      this.btnChoiceContinue = document.getElementById("btnChoiceContinue");
      this.btnChoiceNewGame = document.getElementById("btnChoiceNewGame");
      this.saveChoiceNewConfirm = document.getElementById("saveChoiceNewConfirm");
      this.btnChoiceCancelNew = document.getElementById("btnChoiceCancelNew");
      this.btnChoiceConfirmNew = document.getElementById("btnChoiceConfirmNew");
      this.resetConfirmModal = document.getElementById("resetConfirmModal");
      this.btnCancelResetModal = document.getElementById("btnCancelResetModal");
      this.btnConfirmResetModal = document.getElementById("btnConfirmResetModal");
      this.difficultyToggleButtons = Array.from(document.querySelectorAll("[data-new-difficulty]"));
      this.settingsDifficultyBadge = document.getElementById("settingsDifficultyBadge");
      this.recNightmareClear = document.getElementById("recNightmareClear");

      // Bảng Tâm Trí Sói (Creature Mind Panel — Gói A + Gói 2/3)
      this.mindPanel = document.getElementById("mindPanel");
      this.btnCloseMind = document.getElementById("btnCloseMind");
      this.mindStageEl = document.getElementById("mindStage");
      this.mindGrowthPct = document.getElementById("mindGrowthPct");
      this.mindGrowthFill = document.getElementById("mindGrowthFill");
      this.mindEnergyFill = document.getElementById("mindEnergyFill");
      this.mindEnergyText = document.getElementById("mindEnergyText");
      this.mindMoodFill = document.getElementById("mindMoodFill");
      this.mindMoodText = document.getElementById("mindMoodText");
      this.mindHpText = document.getElementById("mindHpText");
      this.mindAtkText = document.getElementById("mindAtkText");
      this.mindShrineTag = document.getElementById("mindShrineTag");
      this.mindBondText = document.getElementById("mindBondText");
      this.mindCreativityText = document.getElementById("mindCreativityText");
      this.mindSpellRainPct = document.getElementById("mindSpellRainPct");
      this.mindSpellRainFill = document.getElementById("mindSpellRainFill");
      this.mindSpellLightPct = document.getElementById("mindSpellLightPct");
      this.mindSpellLightFill = document.getElementById("mindSpellLightFill");
      this.mindThoughtEl = document.getElementById("mindThought");
      this.mindPersonalityBox = document.getElementById("mindPersonalityBox");
      this.mindPersonalityTitle = document.getElementById("mindPersonalityTitle");
      this.mindArchPassive = document.getElementById("mindArchPassive");
      this.mindArchUlt = document.getElementById("mindArchUlt");
      this.mindArchHint = document.getElementById("mindArchHint");
      this.pFillKind = document.getElementById("pFillKind");
      this.pFillDil = document.getElementById("pFillDil");
      this.pFillAuto = document.getElementById("pFillAuto");
      this.pFillSpir = document.getElementById("pFillSpir");
      this.pValKind = document.getElementById("pValKind");
      this.pValDil = document.getElementById("pValDil");
      this.pValAuto = document.getElementById("pValAuto");
      this.pValSpir = document.getElementById("pValSpir");
      this.archPathGrid = document.getElementById("archPathGrid");
      this.islandDecreeCount = document.getElementById("islandDecreeCount");
      this.islandDecreeList = document.getElementById("islandDecreeList");
      this.mindLogEl = document.getElementById("mindLog");
      this.btnWolfLvDown = document.getElementById("btnWolfLvDown");
      this.btnWolfLvUp = document.getElementById("btnWolfLvUp");
      this.btnGrowBoost = document.getElementById("btnGrowBoost");
      this.btnCreatureMiracle = document.getElementById("btnCreatureMiracle");
      this.btnTabMind = document.getElementById("btnTabMind");
      this.btnTabEquip = document.getElementById("btnTabEquip");
      this.btnTabUpgrade = document.getElementById("btnTabUpgrade");
      this.upgradeTabBadge = document.getElementById("upgradeTabBadge");
      this.mindTabMind = document.getElementById("mindTabMind");
      this.mindTabEquip = document.getElementById("mindTabEquip");
      this.mindTabUpgrade = document.getElementById("mindTabUpgrade");
      this.apexLockedBox = document.getElementById("apexLockedBox");
      this.apexUnlockedBox = document.getElementById("apexUnlockedBox");
      this.apexUnlockPct = document.getElementById("apexUnlockPct");
      this.apexUnlockFill = document.getElementById("apexUnlockFill");
      this.apexDiamondVal = document.getElementById("apexDiamondVal");
      this.apexPointsVal = document.getElementById("apexPointsVal");
      this.btnResetApex = document.getElementById("btnResetApex");
      this.apexUpgradeList = document.getElementById("apexUpgradeList");
      this.apexEndlessBox = document.getElementById("apexEndlessBox");
      this.btnEndlessArmor = document.getElementById("btnEndlessArmor");
      this.btnEndlessMight = document.getElementById("btnEndlessMight");
      this.equipBadgeCount = document.getElementById("equipBadgeCount");
      this.equipEssenceText = document.getElementById("equipEssenceText");
      this.btnSalvageCommon = document.getElementById("btnSalvageCommon");
      this.btnSalvageUpToRare = document.getElementById("btnSalvageUpToRare");
      this.btnSalvageAll = document.getElementById("btnSalvageAll");
      this.btnAutoSalvage = document.getElementById("btnAutoSalvage");
      this.equipSlotsGrid = document.getElementById("equipSlotsGrid");
      this.equipSetSummary = document.getElementById("equipSetSummary");
      this.equipInvCount = document.getElementById("equipInvCount");
      this.equipInventoryGrid = document.getElementById("equipInventoryGrid");
      this.equipInspectorEmpty = document.getElementById("equipInspectorEmpty");
      this.equipInspector = document.getElementById("equipInspector");
      this.eqInspName = document.getElementById("eqInspName");
      this.eqInspRarity = document.getElementById("eqInspRarity");
      this.eqInspMeta = document.getElementById("eqInspMeta");
      this.eqInspSetNotice = document.getElementById("eqInspSetNotice");
      this.eqInspStats = document.getElementById("eqInspStats");
      this.btnEqToggle = document.getElementById("btnEqToggle");
      this.btnEqEnchant = document.getElementById("btnEqEnchant");
      this.btnEqSalvage = document.getElementById("btnEqSalvage");
      this.btnEqLock = document.getElementById("btnEqLock");
      this.btnEqReroll = document.getElementById("btnEqReroll");
      this.btnEqAscend = document.getElementById("btnEqAscend");
      this.questCard = document.getElementById("questCard");
      this.questTitle = document.getElementById("questTitle");
      this.questProg = document.getElementById("questProg");
      this.questBarFill = document.getElementById("questBarFill");
      this.questDesc = document.getElementById("questDesc");
      this.questReward = document.getElementById("questReward");
      this.btnQuestGuide = document.getElementById("btnQuestGuide");
      this.wolfTagGroup = document.getElementById("wolfTagGroup");
      this.wolfTagAlertDot = document.getElementById("wolfTagAlertDot");
      this.wolfTagIcon = document.getElementById("wolfTagIcon");
      this.wolfTagStatus = document.getElementById("wolfTagStatus");
      this.wolfTagUltBadge = document.getElementById("wolfTagUltBadge");
      this.wolfTagHpFill = document.getElementById("wolfTagHpFill");
      this.wolfTagUltFill = document.getElementById("wolfTagUltFill");
      this.wolfTagHungerFill = document.getElementById("wolfTagHungerFill");
      this.btnFocusWolf = document.getElementById("btnFocusWolf");
      this.edgeAlertsLayer = document.getElementById("edgeAlertsLayer");
      this.moralEventModal = document.getElementById("moralEventModal");
      this.moralEventTitle = document.getElementById("moralEventTitle");
      this.moralEventDesc = document.getElementById("moralEventDesc");
      this.moralEventTimerEl = document.getElementById("moralEventTimer");
      this.btnMoralGood = document.getElementById("btnMoralGood");
      this.moralGoodTitle = document.getElementById("moralGoodTitle");
      this.moralGoodSub = document.getElementById("moralGoodSub");
      this.btnMoralEvil = document.getElementById("btnMoralEvil");
      this.moralEvilTitle = document.getElementById("moralEvilTitle");
      this.moralEvilSub = document.getElementById("moralEvilSub");
      this.activeMindTab = "mind";
      this.trialIndex = 0;
      this.trials = this.createInitialTrials();
      this.mindWeightEls = {
        EAT_GRAIN: { fill: document.getElementById("wFillGrain"), val: document.getElementById("wValGrain") },
        HELP_VILLAGE: { fill: document.getElementById("wFillHelp"), val: document.getElementById("wValHelp") },
        ENTERTAIN_VILLAGERS: { fill: document.getElementById("wFillDance"), val: document.getElementById("wValDance") },
        DEFEND_VILLAGE: { fill: document.getElementById("wFillDefend"), val: document.getElementById("wValDefend") },
        EAT_VILLAGER: { fill: document.getElementById("wFillVillager"), val: document.getElementById("wValVillager") },
        SMASH_BUILDING: { fill: document.getElementById("wFillSmash"), val: document.getElementById("wValSmash") },
        TERRORIZE_VILLAGERS: { fill: document.getElementById("wFillTerror"), val: document.getElementById("wValTerror") },
      };
      this.decreeButtons = Array.from(document.querySelectorAll("[data-decree-act]"));

      // Công cụ huấn luyện (các nút cũ đã chuyển sang cơ chế Thỉnh Ý Thần Linh)
      this.toolPopup = null;
      this.toolButtons = Array.from(document.querySelectorAll("[data-tool]"));

      // Subsystems
      this.assets = new AssetManager();
      this.sfx = new SoundFX();
      this.resourceSprites = createResourceSprites();
      this.villageSprites = createVillageSprites();
      this.island = new IslandWorld();
      this.camera = new GodCamera(CANVAS_W, CANVAS_H, WORLD_W, WORLD_H);
      this.particles = new ParticleSystem();
      this.protonLightning =
        window.BW2ProtonLightning && typeof window.BW2ProtonLightning.ProtonLightningFX === "function"
          ? new window.BW2ProtonLightning.ProtonLightningFX()
          : null;
      this.particles.protonLightning = this.protonLightning;
      this._protonAuraTimer = 0;
      this.hand = new DivineHand();
      this.tools = new ToolManager();

      // Đền thờ Trung tâm ở phía Bắc quảng trường + Sói Thần đứng uy nghi phía trước!
      this.altar = new TownAltar(this.island.centerX, this.island.centerY - 96, this.villageSprites);
      this.village = new VillageManager(this.altar, this.villageSprites);
      this.village.onFestivalStart = () => {
        this.recordEndlessBounty("festival", 1);
        this.recordTrialProgress("festival", 1);
        this.saveProgress();
      };
      this.creature = new Creature(this.island.centerX, this.island.centerY + 115);

      // Hệ thống Quái Vật Xâm Lăng & Phòng Thủ (Gói 2 + Gói 3)
      this.difficulty = "normal"; // "normal" | "nightmare"
      this.selectedNewDifficulty = "normal";
      this.peacePause = false; // Tạm dừng đếm ngược đợt quái & Hải Quái rình bờ (chỉ chế độ Chuẩn)
      this.claimedImpressMilestones = [];
      this.waves = new WaveManager(this.island);
      this.waves.difficulty = this.difficulty;
      this.waves.peacePause = false;
      this.spellCooldowns = { rain: 0, lightning: 0, shield: 0, meteor: 0 };
      this.projectiles = [];
      this.shrineHealBeams = [];
      this.lootDrops = [];

      this.villagers = [];
      this.resources = [];
      this.rainMiracles = [];
      this.lightningBolts = [];
      this.spellZones = [];
      this.beachCritters = [];
      this.beachTreasures = [];
      this.beachTreasureTimer = 14.0;
      this.beachPlayCooldown = 0;
      this.activeMoralEvent = null;
      this._edgeAlertNodes = new Map();
      this._edgeAlertSyncTimer = 0;
      this.selectedSpell = "rain";
      this.placingBlueprint = null;

      this.skyFlash = 0;
      this.grainRespawnTimer = 0;
      this.forestRespawnTimer = 0;
      this.oreRespawnTimer = 0;
      this.altarBloomTimer = 0;
      this.altarBloomBoostTimer = 0;
      this.marketDiamondTimer = 0;
      this.fishSchool = null;
      this.fishSchoolTimer = 24 + Math.random() * 16;
      this.kraken = null;
      this.seaDisturbance = 0;
      this.krakenKilled = 0;
      this.krakenGlobalCooldown = 0;
      this.krakenStalkCooldown = 140 + Math.random() * 50;
      this.krakenStalkWaitTimer = 0;
      // Sự kiện Đấu Tay Đôi Thần Thú 1v1 (Rival Beast Duel — 6 Thần Thú Huyền Thoại)
      this.rivalDuel = null;
      this.rivalDuelCooldown = 220 + Math.random() * 60;
      this._lastRivalDuelKind = null;
      this.tutorialDone = this._readTutorialDone();
      this.tutorialStep = this.tutorialDone ? 0 : 1;
      this._tutorialRainRecentTimer = 0;
      this.records = this.loadRecords();
      this.breedingTimer = 4.0;
      this.reserveWorkTimer = 0;
      this.reserveToastCooldown = 0;

      // Mục 1: Dân Quân / Lính Gác Làng
      this.militia = [];
      this.militiaDesired = 0;
      this.militiaRespawnTimer = 0;
      this._autoMilitiaAnnounced = false;

      // Mục 3: Chuỗi Thời Tiết & Chu kỳ 4 Mùa (Xuân – Hạ – Thu – Đông)
      this.seasonIndex = 0;
      this.seasonTimer = SEASON_DURATION;
      this._seasonParticles = this.createSeasonParticles();
      this.weather = {
        kind: "sunny",
        timer: 50,
        duration: 50,
        droughtDryTimer: 0,
        stormFlashTimer: 8,
        goldenRainTimer: 0,
        lastHarsh: null,
      };

      // Mục 4: Hồi chiêu Đại Lễ Kì Tích Đền Thờ & Hiến Tế
      this.miracleCooldowns = { storm: 0, goldRain: 0, titan: 0 };
      this.offeringCooldown = 0;

      // Mục 5: Nhiệm Vụ Thỉnh Cầu Trực Tiếp Từ Dân Làng & Bộ Điều Phối Nhịp Chơi (Pacing Director)
      this.activePetition = null;
      this.petitionCooldown = 28;
      this.postWaveSafeTimer = 0; // Khoảng nghỉ 20s an toàn sau khi thắng đợt quái
      this.endlessBounty = null; // Chuỗi Thử Thách Tuần Hoàn sau khi hoàn thành Chương 1 & 2
      this.bountiesCompleted = 0;
      this._firstArtifactGuaranteed = false;

      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.elapsed = 0;
      this.timeMode = "auto"; // "auto" | "day" | "sunset" | "night"
      this.dayClock = 24;
      this.fps = 60;
      this.lastTime = 0;
      this.showDebug = false;
      this.debugMode = false;
      this.ready = false;
      this.touchMode = "hand"; // "hand" | "rain" | "lightning" | "shield" | "meteor"
      this.spellLockContinuous = false; // Mặc định niệm 1 lần tự trả về Bàn Tay (nháy đúp hoặc giữ Shift để khóa niệm liên tục)
      this._touchState = {
        mode: "none",
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        downTime: 0,
        pinchDist: 0,
        moved: false,
      };
      this._longPressTimer = null;
      this.orientationPaused = false;
      this.blessingDraftOpen = false;
      this.blessingDraftAllowClose = false;
      this.blessingPendingCost = null; // null | "free" | "paid"
      this.currentBlessingChoices = [];
      this.freeBlessingDraws = 1;
      this.manualBlessingDraws = 0;
      this.manualBlessingDrawsThisWave = 0;
      this.altarDefeatOpen = false;
      this._lastBlessingSig = "";
      this._lastLv7SkillHtml = "";
      this.portraitLockOverlay = document.getElementById("portraitLockOverlay");
      this.btnTryLockLandscape = document.getElementById("btnTryLockLandscape");
      this.portraitLockStatus = document.getElementById("portraitLockStatus");

      // Đóng mặc định ngăn kéo Tâm Trí Sói lúc khởi đầu để lộ trọn bản đồ hòn đảo
      if (this.mindPanel) {
        this.mindPanel.classList.add("hidden");
      }
      this.syncDrawerButtons();
      this.initWorkforceState();
      this.syncOrientationLock();

      // Tự động căn chỉnh độ phân giải logic của Canvas khớp tỉ lệ khung nhìn toàn màn hình
      this.resizeCanvas();
      this.camera.resetOverview();
      this.camera.zoom = this.camera.targetZoom;
      this.camera.clamp();

      this.spawnInitialWorldEntities();
      if (this.creature && this.creature.equipment && this.creature.equipment.inventory.length === 0) {
        const starterArmor = this.creature.equipment.createItem({ slot: "armor", rarity: "rare", element: "light" });
        this.creature.equipment.addToInventory(starterArmor);
      }
      const pendingSave = this.inspectSavedProgress();
      if (pendingSave) {
        this._pendingSaveData = pendingSave;
        this.sessionState = "TITLE_CHOICE";
      } else {
        this._pendingSaveData = null;
        this.sessionState = "PLAYING";
      }
      this.bindEvents();
      this.setDockTab("build");
      this.selectSpell("rain");
      this.setTouchMode("hand");
      this.selectTool("hand", true);
      this.syncSaveTimeMeta();
      this.syncHUD();
      this.start();
    }

    resizeCanvas() {
      if (!this.canvas) return;
      const host = this.canvas.parentElement || document.documentElement;
      const rect = host.getBoundingClientRect();
      const cssW = Math.max(320, rect.width || window.innerWidth);
      const cssH = Math.max(320, rect.height || window.innerHeight);
      const aspect = cssW / cssH;

      let targetW;
      let targetH;
      if (aspect >= 1) {
        targetW = Math.min(1120, Math.max(860, Math.round(cssW / 1.45)));
        targetH = Math.round(targetW / aspect);
        if (targetH < 480) {
          targetH = 480;
          targetW = Math.round(targetH * aspect);
        } else if (targetH > 720) {
          targetH = 720;
          targetW = Math.round(targetH * aspect);
        }
      } else {
        targetW = Math.max(460, Math.min(620, Math.round(cssW * 1.15)));
        targetH = Math.round(targetW / aspect);
      }

      CANVAS_W = Math.min(WORLD_W, Math.max(360, targetW));
      CANVAS_H = Math.min(WORLD_H, Math.max(360, targetH));

      // Bộ đệm vẽ HD tự thích ứng theo mật độ điểm ảnh thiết bị (DPR) kèm trần GPU an toàn cho điện thoại
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const isCompact = this.isCompactMobileHud();
      const maxDpr = isCompact ? 1.75 : 2.0;
      const desiredBackW = cssW * Math.min(dpr, maxDpr);
      const desiredBackH = cssH * Math.min(dpr, maxDpr);
      const maxBackW = isCompact ? 1440 : 2400;
      const maxBackH = isCompact ? 1440 : 1500;
      const clampedW = Math.min(maxBackW, desiredBackW);
      const clampedH = Math.min(maxBackH, desiredBackH);
      const nextScale = Math.max(1, Math.min(2.6, Math.min(clampedW / CANVAS_W, clampedH / CANVAS_H)));
      const backW = Math.round(CANVAS_W * nextScale);
      const backH = Math.round(CANVAS_H * nextScale);
      this.renderScale = backW / CANVAS_W;

      if (this.canvas.width !== backW || this.canvas.height !== backH) {
        this.canvas.width = backW;
        this.canvas.height = backH;
      }
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = "high";
      }

      if (this.camera) {
        this.camera.viewW = CANVAS_W;
        this.camera.viewH = CANVAS_H;
      }
      this.syncHudLayoutMetrics();
    }

    isCompactMobileHud() {
      return window.innerWidth <= 960 || (window.innerHeight <= 540 && window.innerWidth <= 980);
    }

    shouldAutoCollapseDock() {
      const isTouchDev = Boolean(
        "ontouchstart" in window ||
          (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) ||
          (window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
      );
      return this.isCompactMobileHud() || isTouchDev;
    }

    isLandscapeRailHud() {
      return window.innerHeight <= 540 && window.innerWidth <= 980 && window.innerWidth > window.innerHeight;
    }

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
    }

    setResTagExpanded(expanded) {
      this.resExpanded = Boolean(expanded);
      if (this.resExpanded) {
        if (this.isMobileWorkforceLayout() && this.roleDock && this.roleDock.classList.contains("is-expanded")) {
          this.setWorkforceExpanded(false, false);
        }
        if (this.settingsPopover && !this.settingsPopover.classList.contains("hidden")) {
          this.setSettingsOpen(false);
        }
      }
      if (this.hudTopBar) {
        this.hudTopBar.classList.toggle("is-res-open", this.resExpanded);
      }
      if (this.btnToggleResTag) {
        this.btnToggleResTag.setAttribute("aria-expanded", this.resExpanded ? "true" : "false");
      }
    }

    setDockTrayOpen(open) {
      this.dockTrayOpen = Boolean(open);
      if (this.commandDock) {
        this.commandDock.classList.toggle("is-tray-open", this.dockTrayOpen);
      }
      if (this.gameViewport) {
        this.gameViewport.classList.toggle("tray-open", this.dockTrayOpen);
      }
      if (this.dockTabButtons) {
        this.dockTabButtons.forEach((btn) => {
          const isOpenThis = this.dockTrayOpen && btn.dataset.dockTab === this.activeDockTab;
          btn.setAttribute("aria-expanded", isOpenThis ? "true" : "false");
        });
      }
      requestAnimationFrame(() => this.syncHudLayoutMetrics());
    }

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
    }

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
    }

    getHudSafeInsets() {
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
    }

    isMobileWorkforceLayout() {
      return window.innerWidth <= 920 || (window.innerHeight <= 540 && window.innerWidth <= 980);
    }

    initWorkforceState() {
      if (!this.roleDock) return;
      if (this.isMobileWorkforceLayout()) {
        this.setWorkforceExpanded(false, false);
        return;
      }
      let desktopExpanded = true;
      try {
        desktopExpanded = localStorage.getItem("bw2_workforce_collapsed_v1") !== "1";
      } catch (_err) {
        desktopExpanded = true;
      }
      this.setWorkforceExpanded(desktopExpanded, false);
    }

    setWorkforceExpanded(expanded, persistDesktop = true) {
      if (!this.roleDock) return;
      const next = Boolean(expanded);
      const mobile = this.isMobileWorkforceLayout();
      if (next && mobile) {
        if (this.resExpanded) this.setResTagExpanded(false);
        if (this.settingsPopover && !this.settingsPopover.classList.contains("hidden")) {
          this.setSettingsOpen(false);
        }
      }
      this.roleDock.classList.toggle("is-expanded", next);
      this.roleDock.classList.toggle("is-collapsed", !mobile && !next);
      if (this.btnToggleWorkforce) {
        this.btnToggleWorkforce.setAttribute("aria-expanded", next ? "true" : "false");
      }
      if (!mobile && persistDesktop) {
        try {
          localStorage.setItem("bw2_workforce_collapsed_v1", next ? "0" : "1");
        } catch (_err) {
          // Ignore storage quota / privacy mode errors
        }
      }
    }

    hapticPulse(ms = 12) {
      try {
        if (navigator && typeof navigator.vibrate === "function") {
          navigator.vibrate(ms);
        }
      } catch (_err) {
        // Ignore browsers without vibration permission
      }
    }

    syncTouchModeChip() {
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
    }

    syncDrawerButtons() {
      const open = Boolean(this.mindPanel && !this.mindPanel.classList.contains("hidden"));
      if (this.btnMind) this.btnMind.classList.toggle("is-active", open);
      const vp = this.mindPanel ? this.mindPanel.closest(".game-viewport") : null;
      if (vp) {
        vp.classList.toggle("drawer-open", open);
        const wide = open && this.mindPanel.classList.contains("is-equip-wide");
        const dw = open ? (wide ? Math.min(576, Math.round(window.innerWidth * 0.92) + 16) : 384) : 0;
        vp.style.setProperty("--drawer-w", `${dw}px`);
      }
      if (open && typeof this._hidePcTooltip === "function") {
        this._hidePcTooltip();
      }
    }

    syncMindPanel() {
      this.syncDrawerButtons();
      if (this.activeMindTab) {
        this.setMindTab(this.activeMindTab);
      }
      this.syncBlessingsUI();
      this.syncUpgradeUI();
    }

    syncBlessingsUI() {
      const c = this.creature;
      const api = window.BW2Blessings;
      if (!c || !api) return;
      const owned = api.sanitizeBlessings(c.blessings);
      const entries = Object.entries(owned);
      const maxSlots = api.MAX_BLESSING_SLOTS || 15;
      const totalNormal = typeof api.getTotalBlessingPoints === "function"
        ? api.getTotalBlessingPoints(owned)
        : entries.reduce((sum, [, lv]) => sum + lv, 0);
      const infStacks = Math.max(0, Math.floor(Number(c.infinitePowerStacks) || 0));
      const freeDraws = Math.max(0, Math.floor(this.freeBlessingDraws || 0));
      const essence = Math.floor(c.equipment ? c.equipment.essence : 0);
      const cost = this.getManualBlessingCost();
      const usedWave = Math.max(0, Math.floor(this.manualBlessingDrawsThisWave || 0));
      const waveCap = 2;
      const waveLocked = usedWave >= waveCap;
      const capLocked = totalNormal >= maxSlots;
      const canPay = freeDraws > 0 || (!capLocked && !waveLocked && essence >= cost.essence);
      const canReset = totalNormal > 0 && essence >= 60;
      const sig = `${entries.map(([k, v]) => `${k}:${v}`).join(",")}|inf:${infStacks}|${freeDraws}|${cost.essence}|w:${usedWave}|cap:${capLocked ? 1 : 0}|p:${canPay ? 1 : 0}|r:${canReset ? 1 : 0}`;
      if (this._lastBlessingSig === sig) return;
      this._lastBlessingSig = sig;

      if (this.mindBlessingCount) {
        this.mindBlessingCount.textContent = String(totalNormal);
      }
      if (this.btnResetBlessings) {
        this.btnResetBlessings.classList.toggle("is-dim", !canReset);
        this.btnResetBlessings.disabled = totalNormal <= 0;
        this.btnResetBlessings.title =
          totalNormal <= 0
            ? "Chưa có Cổ Ngữ thường nào để tẩy"
            : `Tẩy ${totalNormal} điểm Cổ Ngữ thường để chọn lại hướng build (tốn 60💎, hoàn lại ${totalNormal} lượt rút miễn phí)`;
      }
      if (this.btnDrawBlessing) {
        if (freeDraws > 0) {
          this.btnDrawBlessing.textContent = freeDraws > 1 ? `🎲 Rút (Miễn phí ×${freeDraws})` : "🎲 Rút (Miễn phí)";
          this.btnDrawBlessing.title = "Lượt rút Cổ Ngữ miễn phí (không tốn tài nguyên và không tính giới hạn đợt)";
          this.btnDrawBlessing.classList.remove("is-dim");
        } else if (capLocked) {
          this.btnDrawBlessing.textContent = `🔒 Trần (${totalNormal}/${maxSlots})`;
          this.btnDrawBlessing.title = `Đã đạt trần ${maxSlots}/${maxSlots} Cổ Ngữ thường — dùng ♻ Tẩy (60💎) để đổi hướng build, hoặc vượt Đợt để nhận Thẻ Siêu Việt!`;
          this.btnDrawBlessing.classList.add("is-dim");
        } else if (waveLocked) {
          this.btnDrawBlessing.textContent = `🔒 Rút (${usedWave}/${waveCap} Đợt)`;
          this.btnDrawBlessing.title = "Đã dùng hết 2 lượt rút Cổ Ngữ thủ công trong đợt này — vượt qua Đợt quái để mở lại!";
          this.btnDrawBlessing.classList.add("is-dim");
        } else {
          const left = waveCap - usedWave;
          this.btnDrawBlessing.textContent = `🎲 Rút (${cost.essence}💎 · ${left}/${waveCap})`;
          this.btnDrawBlessing.title = `Rút Cổ Ngữ thủ công (tối đa 2 lần/đợt, tối đa ${maxSlots} Cổ Ngữ thường): ${cost.essence} Kim Cương`;
          this.btnDrawBlessing.classList.toggle("is-dim", !canPay);
        }
      }
      if (this.mindBlessingsList) {
        if (entries.length === 0 && infStacks === 0) {
          this.mindBlessingsList.innerHTML =
            '<span class="blessing-empty">Chiến thắng Đợt quái hoặc bấm Rút để chọn ngẫu nhiên 1 trong 20 Cổ Ngữ Chiến Đấu!</span>';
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
    }

    openBlessingDraft(opts = {}) {
      const api = window.BW2Blessings;
      if (!api || !this.blessingDraftModal || !this.blessingCardsGrid) return false;
      const choices = api.rollBlessingChoices(this.creature.blessings, 3, Math.random);
      if (!choices.length) return false;

      this.currentBlessingChoices = choices;
      this.blessingDraftOpen = true;
      this.blessingDraftAllowClose = Boolean(opts.allowClose);
      this.blessingPendingCost = opts.pendingCost || null;
      if (this.blessingDraftSub) {
        this.blessingDraftSub.textContent =
          opts.reason || "Chọn 1 trong 3 Cổ Ngữ ngẫu nhiên để cường hóa Sói Thần vĩnh viễn (trò chơi tạm dừng an toàn).";
      }
      if (this.btnCloseBlessingDraft) {
        this.btnCloseBlessingDraft.classList.toggle("hidden", !this.blessingDraftAllowClose);
      }
      this.renderBlessingDraftCards();
      this.blessingDraftModal.classList.remove("hidden");
      if (this.sfx && typeof this.sfx.levelUp === "function") this.sfx.levelUp();
      return true;
    }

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
      if (this.btnRerollBlessings) {
        const curDiamond = this.creature && this.creature.equipment ? this.creature.equipment.essence : 0;
        const canReroll = curDiamond >= 12;
        this.btnRerollBlessings.classList.toggle("is-dim", !canReroll);
      }
    }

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
    }

    closeBlessingDraft() {
      this.blessingDraftOpen = false;
      this.blessingDraftAllowClose = false;
      this.blessingPendingCost = null;
      this.currentBlessingChoices = [];
      if (this.blessingDraftModal) this.blessingDraftModal.classList.add("hidden");
    }

    rerollBlessingDraft() {
      const api = window.BW2Blessings;
      if (!this.blessingDraftOpen || !api) return false;
      const curDiamond = this.creature && this.creature.equipment ? this.creature.equipment.essence : 0;
      if (curDiamond < 12) {
        this.sfx.error();
        if (this.blessingDraftSub) {
          this.blessingDraftSub.textContent = "Cần 12💎 Kim Cương để đổi ngẫu nhiên 3 Cổ Ngữ mới!";
        }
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
    }

    /** Chi phí rút Cổ Ngữ thủ công: chỉ tốn Kim Cương (không tốn Mana) để tách biệt rõ vai trò tài nguyên */
    getManualBlessingCost() {
      const draws = Math.max(0, Math.floor(this.manualBlessingDraws || 0));
      return {
        mana: 0,
        essence: Math.round(25 * Math.pow(1.3, draws)),
      };
    }

    /** Hệ số Thần Lực cho 4 Phép Thần & Đại Phép (tăng theo Đợt sóng, Độ Tráng Lệ & Đài Thần/Kỳ Quan) */
    getDivineSpellPower() {
      const wave = this.waves ? Math.max(0, Number(this.waves.waveNumber) || 0) : 0;
      const imp =
        this.village && typeof this.village.getImpressiveness === "function"
          ? this.village.getImpressiveness()
          : 0;
      let wonderLv = 0;
      if (this.village && Array.isArray(this.village.buildings)) {
        for (const b of this.village.buildings) {
          if (b && b.alive && b.built && (b.type === "wonder" || b.type === "shrine")) {
            wonderLv += Math.max(1, Math.floor(b.level || 1));
          }
        }
      }
      return 1 + wave * 0.14 + Math.min(2.5, imp / 900) + wonderLv * 0.18;
    }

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
    }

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
    }

    triggerLv7Skill() {
      if (!this.creature || this.blessingDraftOpen || this.altarDefeatOpen) return false;
      const res = this.creature.castLv7Skill({
        village: this.village,
        enemies: this.waves.getAliveEnemies(),
        kraken: this.kraken,
        island: this.island,
        particles: this.particles,
        sfx: this.sfx,
        triggerShake: (m, d) => this.triggerShake(m, d),
        onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
        onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
      });
      if (!res || !res.ok) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          (res && res.reason) || "Kỹ năng mở khóa ở Mức 7!",
          "#ffe27a",
          19
        );
        return false;
      }
      this.syncHUD();
      return true;
    }

    triggerQuakeRoar() {
      if (!this.creature || this.blessingDraftOpen || this.altarDefeatOpen) return false;
      const res = this.creature.castQuakeRoar({
        village: this.village,
        enemies: this.waves.getAliveEnemies(),
        kraken: this.kraken,
        island: this.island,
        particles: this.particles,
        sfx: this.sfx,
        triggerShake: (m, d) => this.triggerShake(m, d),
        onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
        onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
      });
      if (!res || !res.ok) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          (res && res.reason) || "🌊 Gầm Địa Chấn mở khóa ở Mức 5!",
          "#ffbe5c",
          19
        );
        return false;
      }
      this.syncHUD();
      return true;
    }

    triggerAegisCoat() {
      if (!this.creature || this.blessingDraftOpen || this.altarDefeatOpen) return false;
      const res = this.creature.castAegisCoat({
        village: this.village,
        enemies: this.waves.getAliveEnemies(),
        particles: this.particles,
        sfx: this.sfx,
        triggerShake: (m, d) => this.triggerShake(m, d),
      });
      if (!res || !res.ok) {
        this.sfx.error();
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 16,
          (res && res.reason) || "🛡 Khiên Nguyên Tố mở khóa ở Mức 8!",
          "#7cf5ff",
          19
        );
        return false;
      }
      this.syncHUD();
      return true;
    }

    setNewGameDifficulty(mode) {
      const normalized = mode === "nightmare" ? "nightmare" : "normal";
      this.selectedNewDifficulty = normalized;
      if (this.difficultyToggleButtons) {
        this.difficultyToggleButtons.forEach((btn) => {
          const isMatch = btn.dataset.newDifficulty === normalized;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
        });
      }
    }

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
    }

    syncPeacePauseUI() {
      if (!this.btnPeacePause) return;
      const isNightmare = this.difficulty === "nightmare";
      const active = !isNightmare && Boolean(this.peacePause);
      this.btnPeacePause.classList.toggle("hidden", isNightmare);
      this.btnPeacePause.classList.toggle("is-active", active);
      this.btnPeacePause.setAttribute("aria-pressed", active ? "true" : "false");
      const sm = this.btnPeacePause.querySelector("small");
      if (sm) sm.textContent = active ? "ĐANG BẬT" : "TẮT";
    }

    setPeacePause(enabled, opts = {}) {
      if (this.difficulty === "nightmare") {
        this.peacePause = false;
        if (this.waves) this.waves.peacePause = false;
        this.syncPeacePauseUI();
        if (!opts.silent) {
          if (this.sfx) this.sfx.error();
          if (this.particles && this.altar) {
            this.particles.spawnText(this.altar.x, this.altar.y - 96, "🔥 Chế độ Ác Mộng không thể bật Bình Yên!", "#ff8a75", 22);
          }
        }
        return false;
      }
      this.peacePause = Boolean(enabled);
      if (this.waves) this.waves.peacePause = this.peacePause;
      this.syncPeacePauseUI();
      if (!opts.silent && this.particles && this.altar) {
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 96,
          this.peacePause
            ? "🕊 BẬT BÌNH YÊN — Tạm dừng đồng hồ đợt quái & Hải Quái!"
            : "⚔ Tắt Bình Yên — Đồng hồ đợt quái tiếp tục đếm ngược!",
          this.peacePause ? "#8ef7c8" : "#ffe27a",
          22
        );
      }
      if (!opts.skipSave) this.saveProgress();
      return this.peacePause;
    }

    /** Vòng lặp Độ Tráng Lệ (Black & White 2): vượt mốc mới -> Dân đảo lân cận mộ danh tới nhập làng + thưởng lớn */
    checkImpressivenessMilestones() {
      if (!this.village || !this.creature || !this.altar) return false;
      if (!Array.isArray(this.claimedImpressMilestones)) this.claimedImpressMilestones = [];
      const unclaimed =
        typeof this.village.getUnclaimedImpressMilestones === "function"
          ? this.village.getUnclaimedImpressMilestones(this.claimedImpressMilestones)
          : IMPRESSIVENESS_MILESTONES.filter(
              (m) => this.village.getImpressiveness() >= m && !this.claimedImpressMilestones.includes(m)
            );
      if (!unclaimed || unclaimed.length === 0) return false;

      let openedDraft = false;
      for (const milestone of unclaimed) {
        this.claimedImpressMilestones.push(milestone);

        // 1. +2 dân nhập làng (nếu đã đầy chỗ tối đa -> tặng +30 Niềm Tin + 20 Kim Cương)
        let spawned = 0;
        for (let k = 0; k < 2; k++) {
          const sx = this.altar.x + (k === 0 ? -42 : 42);
          const sy = this.altar.y + 78;
          const added = this.spawnVillagerNear(sx, sy);
          if (added) spawned += 1;
        }
        let popRewardText = `+${spawned} Dân mới`;
        if (spawned === 0) {
          this.village.addMana(30);
          if (this.creature.equipment) {
            this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 20;
          }
          popRewardText = "+30M · +20💎";
        } else if (spawned === 1) {
          this.village.addMana(15);
          if (this.creature.equipment) {
            this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 10;
          }
          popRewardText = "+1 Dân · +15M · +10💎";
        }

        // 2. +2.5% Trưởng Thành Sói + 25% Lễ Hội
        this.creature.addGrowth(2.5, this.particles, null, { raw: true });
        if (typeof this.village.addFestivalBlessing === "function") {
          const startedFest = this.village.addFestivalBlessing(25, {
            creature: this.creature,
            particles: this.particles,
            sfx: null,
            onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
          });
          if (startedFest) this.recordEndlessBounty("festival", 1);
        }

        // 3. Rớt 1 Ấn Ký cấp Hiếm/Sử Thi ngay cạnh Đền Thờ
        const rarity = milestone >= 1000 ? "epic" : "rare";
        const artifact =
          this.creature.equipment && typeof this.creature.equipment.createItem === "function"
            ? this.creature.equipment.createItem({ rarity })
            : null;
        if (artifact && LootDrop) {
          const ang = Math.random() * Math.PI * 2;
          this.lootDrops.push(
            new LootDrop({
              item: artifact,
              x: this.altar.x + Math.cos(ang) * 52,
              y: this.altar.y + 48 + Math.sin(ang) * 20,
            })
          );
        }

        // 4. Hiệu ứng pháo sáng / vòng vàng & âm thanh chiến thắng
        if (this.sfx) this.sfx.victory();
        if (this.particles) {
          this.particles.spawnRing(this.altar.x, this.altar.y - 12, 175, "#ffe27a");
          this.particles.spawnRing(this.altar.x, this.altar.y - 12, 115, "#8ef7c8");
          if (typeof this.particles.spawnBurst === "function") {
            this.particles.spawnBurst(this.altar.x, this.altar.y - 44, 18, "#ffe27a", { speed: 150 });
          }
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 128,
            `⛵ DÂN ĐẢO LÂN CẬN MỘ DANH TỚI NHẬP LÀNG! (Mốc ${milestone}★)`,
            "#ffe680",
            26
          );
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 98,
            `✨ ${popRewardText} · +2.5% Lớn · +25% Lễ Hội · Rớt Ấn Ký ${rarity === "epic" ? "Sử Thi" : "Hiếm"}!`,
            "#9ef7d4",
            21
          );
        }
        this.creature.pushLog(
          `⛵ Mốc Tráng Lệ ${milestone}★: Dân đảo lân cận mộ danh tới nhập làng (${popRewardText}, +2.5% Lớn, +25% Lễ Hội, rớt Ấn Ký ${rarity === "epic" ? "Sử Thi" : "Hiếm"}).`
        );

        // 5. Mốc >= 1000 mở luôn 1 lượt chọn Thẻ Phúc Lành!
        if (milestone >= 1000) {
          if (!openedDraft && !this.blessingDraftOpen) {
            openedDraft = true;
            this.openBlessingDraft({
              reason: `⛵ Đạt Mốc Độ Tráng Lệ ${milestone}★! Chọn 1 trong 3 Cổ Ngữ ban thưởng cho Sói Thần:`,
              allowClose: true,
              pendingCost: null,
            });
          } else {
            this.freeBlessingDraws = (this.freeBlessingDraws || 0) + 1;
          }
        }
      }

      this.syncHUD();
      this.saveProgress();
      return true;
    }

    applyNightmareDiamondBonus(baseAmount) {
      const val = Math.max(0, Number(baseAmount) || 0);
      return this.difficulty === "nightmare" ? Math.round(val * 1.25) : Math.round(val);
    }

    checkSpellCooldown(key, x, y) {
      const cd = (this.spellCooldowns && this.spellCooldowns[key]) || 0;
      if (cd > 0) {
        if (this.sfx) this.sfx.error();
        if (this.particles) {
          this.particles.spawnText(x, Math.max(60, y - 48), `⏳ Phép đang hồi (${Math.ceil(cd)}s)!`, "#ffd86b", 21);
        }
        return false;
      }
      return true;
    }

    openAltarDefeatModal() {
      if (this.altarDefeatOpen || !this.altarDefeatModal) return;
      this.altarDefeatOpen = true;
      this.closeBlessingDraft();
      const curEssence = Math.floor((this.creature && this.creature.equipment && this.creature.equipment.essence) || 0);
      const hasEnoughDia = curEssence >= 20;
      if (this.altarDefeatSummary) {
        this.altarDefeatSummary.textContent = hasEnoughDia
          ? `Hải Quái đã đánh sập Đền Thờ tại Đợt ${Math.max(1, this.waves.waveNumber)} (đã vượt ${this.waves.wavesCleared} đợt · diệt ${this.waves.totalKilled} quái). Tái thiết tốn 20💎 & 40% Gỗ/Đá để hồi 65% HP Đền.`
          : `Hải Quái đã đánh sập Đền Thờ tại Đợt ${Math.max(1, this.waves.waveNumber)}. Bạn đang thiếu 20💎 (có ${curEssence}💎) — vẫn có thể Tái Thiết Khẩn Cấp nhưng mất 50% Gỗ/Đá, chỉ hồi 40% HP Đền và lùi 1 đợt sóng.`;
      }
      if (this.btnRebuildAltar) {
        this.btnRebuildAltar.textContent = hasEnoughDia
          ? "✨ Tái Thiết Đền (-20💎 & 40% Gỗ/Đá · Hồi 65% HP)"
          : "⚠ Tái Thiết Khẩn (-50% Gỗ/Đá · Lùi 1 đợt · Hồi 40% HP)";
      }
      this.altarDefeatModal.classList.remove("hidden");
      if (this.sfx && typeof this.sfx.error === "function") this.sfx.error();
    }

    rebuildAltarAndContinue() {
      if (!this.altar) return;
      this.altarDefeatOpen = false;
      if (this.altarDefeatModal) this.altarDefeatModal.classList.add("hidden");

      const eq = this.creature && this.creature.equipment;
      const curEssence = eq ? Math.floor(eq.essence || 0) : 0;
      const paidDiamonds = curEssence >= 20;
      let woodLost = 0;
      let stoneLost = 0;
      let hpRatio = 0.65;
      let rolledBackWave = false;

      if (paidDiamonds) {
        eq.essence = Math.max(0, (eq.essence || 0) - 20);
        woodLost = Math.floor((this.village.wood || 0) * 0.4);
        stoneLost = Math.floor((this.village.stone || 0) * 0.4);
        this.village.wood = Math.max(0, (this.village.wood || 0) - woodLost);
        this.village.stone = Math.max(0, (this.village.stone || 0) - stoneLost);
        hpRatio = 0.65;
      } else {
        woodLost = Math.floor((this.village.wood || 0) * 0.5);
        stoneLost = Math.floor((this.village.stone || 0) * 0.5);
        this.village.wood = Math.max(0, (this.village.wood || 0) - woodLost);
        this.village.stone = Math.max(0, (this.village.stone || 0) - stoneLost);
        hpRatio = 0.4;
        rolledBackWave = true;
        if (this.waves) {
          this.waves.waveNumber = Math.max(0, (this.waves.waveNumber || 0) - 1);
          this.waves.enemies = [];
          this.waves.state = "COUNTDOWN";
          this.waves.countdown = 35;
          this.waves.activeBeach = null;
          this.waves.secondaryBeach = null;
        }
      }

      this.altar.hp = Math.round((this.altar.maxHp || 600) * hpRatio);
      this.altar.hitFlash = 0;
      this.altar.shakeTimer = 0;
      // Đẩy lùi & xóa quái đang vây quanh Đền Thờ để tránh bị đánh sập ngay lập tức
      if (this.waves && !rolledBackWave) {
        for (const e of this.waves.enemies) {
          if (e.alive && Math.hypot(e.x - this.altar.x, e.y - this.altar.y) < 340) {
            e.alive = false;
            this.particles.spawnBurst(e.x, e.y - 12, 8, "#7cf5ff");
          }
        }
        if (this.waves.getAliveEnemies().length === 0 && this.waves.state === "ACTIVE") {
          this.waves.state = "COUNTDOWN";
          this.waves.countdown = 35;
        }
      }
      if (this.creature) {
        this.creature.hp = Math.max(this.creature.hp, Math.round(this.creature.maxHp * (paidDiamonds ? 0.65 : 0.45)));
        this.creature.stunnedTimer = 0;
        this.creature.combatStunTimer = 0;
        this.creature.pushLog(
          paidDiamonds
            ? `✨ Tái thiết Đền Thờ (65% HP) — tiêu hao 20💎, ${woodLost} Gỗ, ${stoneLost} Đá.`
            : `⚠ Tái thiết khẩn cấp Đền Thờ (40% HP) — mất ${woodLost} Gỗ, ${stoneLost} Đá và lùi về Đợt ${this.waves ? this.waves.waveNumber : 0}.`
        );
      }
      this.particles.spawnRuneCircle(this.altar.x, this.altar.y - 24, {
        radius: 150,
        color: paidDiamonds ? "#ffe27a" : "#ff9d6b",
        secondary: "#7cf5ff",
        duration: 2.4,
      });
      this.particles.spawnText(
        this.altar.x,
        this.altar.y - 96,
        paidDiamonds
          ? `✨ TÁI THIẾT ĐỀN (65% HP · -20💎 -${woodLost}G -${stoneLost}Đ)`
          : `⚠ TÁI THIẾT KHẨN (40% HP · -${woodLost}G -${stoneLost}Đ · Lùi 1 đợt)`,
        paidDiamonds ? "#ffe27a" : "#ff9d6b",
        23
      );
      if (this.sfx && typeof this.sfx.creatureBless === "function") this.sfx.creatureBless();
      this.saveProgress();
      this.syncHUD();
      this.syncEquipmentUI();
    }

    setDockTab(tabName) {
      const target = ["build", "spell", "altar"].includes(tabName) ? tabName : "build";
      this.activeDockTab = target;
      if (this.dockTabButtons) {
        this.dockTabButtons.forEach((btn) => {
          const active = btn.dataset.dockTab === target;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", active ? "true" : "false");
          btn.setAttribute("aria-expanded", this.dockTrayOpen && active ? "true" : "false");
        });
      }
      if (this.dockTabPanels) {
        this.dockTabPanels.forEach((panel) => {
          panel.classList.toggle("hidden", panel.dataset.dockPanel !== target);
        });
      }
    }

    setSettingsOpen(open) {
      if (!this.settingsPopover || !this.btnSettingsMenu) return;
      const next = Boolean(open);
      if (next && this.isCompactMobileHud()) {
        if (this.resExpanded) this.setResTagExpanded(false);
        if (this.roleDock && this.roleDock.classList.contains("is-expanded")) {
          this.setWorkforceExpanded(false, false);
        }
      }
      this.settingsPopover.classList.toggle("hidden", !next);
      this.btnSettingsMenu.classList.toggle("is-active", next);
      this.btnSettingsMenu.setAttribute("aria-expanded", next ? "true" : "false");
      if (next) {
        if (typeof this._hidePcTooltip === "function") this._hidePcTooltip();
        this.syncSaveTimeMeta();
      }
    }



    /** Bật / Tắt chế độ Phân công Tự Động (Auto) cho 5 nghề dân làng */
    setWorkforceAuto(enabled, silent = false) {
      const next = Boolean(enabled);
      this.workforceAuto = next;
      if (this.btnWorkforceAuto) {
        this.btnWorkforceAuto.textContent = next ? "⚡ Tự động: BẬT" : "⚡ Tự động: TẮT";
        this.btnWorkforceAuto.classList.toggle("is-active", next);
      }
      if (next) {
        this.workforceAutoTimer = 5.0;
        this.runWorkforceAutoBalance();
        if (!silent && this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "⚡ Bật Tự Động Phân Công Nhân Lực!", "#9ef5c8", 21);
        }
      }
    }

    /** Chạy mỗi 5 giây khi Auto BẬT: cân bằng 5 nghề theo tình trạng thực tế của đảo */
    runWorkforceAutoBalance() {
      if (!this.village || !Array.isArray(this.villagers)) return;
      const adults = this.villagers.filter((v) => v && v.alive && !v.isChild && !v.isHeld && !v.isStranded);
      const total = adults.length;
      if (total <= 0) return;

      const buildings = Array.isArray(this.village.buildings) ? this.village.buildings : [];
      const needBuildOrRepair = buildings.some((b) => b && b.alive && (!b.built || b.hp < b.maxHp * 0.85));

      const targets = {
        builder: 0,
        worshipper: 0,
        lumberjack: 0,
        miner: 0,
        farmer: 0,
      };
      let rem = total;

      // 1. Thợ Xây: 2-3 người khi có công trình đang xây/hư hại (< 85% HP), ngược lại 0-1 để dồn khai thác
      if (needBuildOrRepair) {
        targets.builder = Math.min(rem, total >= 6 ? 3 : Math.min(2, total));
      } else {
        const minorRepair = buildings.some((b) => b && b.alive && b.built && b.hp < b.maxHp);
        targets.builder = minorRepair && total >= 8 ? 1 : 0;
      }
      rem -= targets.builder;

      // 2. Tín Đồ Cầu Nguyện: giữ tối thiểu 1-2 người khi Niềm Tin < 60
      if (rem > 0) {
        if ((this.village.mana || 0) < 60) {
          targets.worshipper = Math.min(rem, total >= 5 ? 2 : 1);
        } else if (rem >= 5) {
          targets.worshipper = 1;
        }
        rem -= targets.worshipper;
      }

      // 3. Phân bổ phần còn lại vào Gỗ / Đá / Lúa, dồn thêm người cho tài nguyên đang thấp nhất
      if (rem > 0) {
        const resList = [
          { job: "lumberjack", val: this.village.wood || 0 },
          { job: "miner", val: this.village.stone || 0 },
          { job: "farmer", val: this.village.grain || 0 },
        ].sort((a, b) => a.val - b.val);

        if ((this.village.grain || 0) < 35 && rem >= 1) {
          targets.farmer += 1;
          rem -= 1;
        }
        let idx = 0;
        while (rem > 0) {
          // Ưu tiên tài nguyên thấp nhất (slot đầu dồn nhanh hơn)
          const pick = idx === 0 || idx === 3 ? resList[0] : resList[idx % 3];
          targets[pick.job] += 1;
          rem -= 1;
          idx += 1;
        }
      }

      // Áp dụng nhẹ nhàng: giữ nguyên người đã đúng nghề, chỉ điều chuyển phần chênh lệch (ưu tiên người rảnh / không vác đồ)
      const jobs = ["builder", "worshipper", "lumberjack", "miner", "farmer"];
      const byJob = { builder: [], worshipper: [], lumberjack: [], miner: [], farmer: [], idle: [] };
      for (const v of adults) {
        if (v.profession && byJob[v.profession]) byJob[v.profession].push(v);
        else byJob.idle.push(v);
      }

      const pool = [...byJob.idle];
      for (const j of jobs) {
        const list = byJob[j];
        if (list.length > targets[j]) {
          // Ưu tiên rút người không đang vác tài nguyên
          list.sort((a, b) => (a.carrying ? 1 : 0) - (b.carrying ? 1 : 0));
          const excess = list.length - targets[j];
          for (let i = 0; i < excess; i++) {
            pool.push(list[i]);
          }
        }
      }

      let changed = false;
      for (const j of jobs) {
        const deficit = targets[j] - byJob[j].length;
        for (let i = 0; i < deficit && pool.length > 0; i++) {
          const candidate = pool.shift();
          if (candidate && candidate.profession !== j) {
            candidate.setProfession(j, null, null);
            changed = true;
          }
        }
      }
      if (changed) {
        this.syncHUD();
      }
    }

    /** Tăng (+) hoặc giảm (−) 1 dân làng ở nghề chỉ định thông qua thanh Công Cụ Đặt Nghề */
    adjustJobRole(job, delta) {
      if (this.workforceAuto) {
        this.setWorkforceAuto(false, true);
      }
      if (delta < 0) {
        const workers = this.villagers.filter((v) => v.alive && !v.isChild && !v.isHeld && v.profession === job);
        if (workers.length === 0) {
          this.sfx.error();
          return false;
        }
        // Ưu tiên cho nghỉ 1 dân chưa đang vác tài nguyên
        const target = workers.find((v) => !v.carrying) || workers[workers.length - 1];
        target.setProfession(null, this.particles, this.sfx);
        this.saveProgress();
        this.syncHUD();
        return true;
      }
      return this.assignQuickRole(job);
    }

    /** Nút phân công nhanh [+]: chọn dân trưởng thành phù hợp nhất chuyển sang nghề cần bổ sung */
    assignQuickRole(job) {
      if (this.workforceAuto) {
        this.setWorkforceAuto(false, true);
      }
      const adults = this.villagers.filter((v) => v.alive && !v.isChild && !v.isHeld);
      if (adults.length === 0) {
        this.sfx.error();
        return false;
      }
      // 1. Ưu tiên dân chưa có nghề (Rảnh)
      let candidate = adults.find((v) => !v.profession);
      // 2. Nếu ai cũng có nghề -> lấy 1 người từ nghề đang đông nhất (khác job)
      if (!candidate) {
        const counts = {};
        for (const v of adults) {
          if (v.profession && v.profession !== job) {
            counts[v.profession] = (counts[v.profession] || 0) + 1;
          }
        }
        const sortedJobs = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        if (sortedJobs.length > 0) {
          const donorJob = sortedJobs[0][0];
          candidate = adults.find((v) => v.profession === donorJob);
        }
      }
      if (!candidate) {
        this.sfx.error();
        return false;
      }
      candidate.setProfession(job, this.particles, this.sfx);
      this.saveProgress();
      this.syncHUD();
      return true;
    }

    /** Tìm Cây / Quặng / Lúa / Công trình đang xây tại tọa độ click để Chỉ Tay Dạy Việc cho Sói */
    findTeachTargetAt(wx, wy) {
      for (const b of this.village.buildings) {
        if (b.alive && (!b.built || b.hp < b.maxHp)) {
          if (Math.hypot(wx - b.x, wy - (b.y - b.h * 0.45)) <= 56) {
            return { target: b, kind: "build" };
          }
        }
      }
      const rRadius = Math.max(28, 26 / this.camera.zoom);
      let best = null;
      let bestD = rRadius;
      for (const r of this.resources) {
        if (!r.alive || r.isHeld || r.isAirborne || r.kind === "rock") continue;
        const d = Math.hypot(wx - r.x, wy - (r.y - r.drawHeight * 0.45));
        if (d < bestD) {
          bestD = d;
          best = r;
        }
      }
      if (best) {
        const map = { tree: "wood", ore: "stone", grain: "farm" };
        if (map[best.kind]) return { target: best, kind: map[best.kind] };
      }
      return null;
    }

    /**
     * Cơ chế Sinh Con Trong Nhà (In-House Reproduction):
     * - Cặp nam-nữ đi vào một Nhà Dân đã xây (inHouse = true), nhà phát sáng hồng & bay tim trong 3.2s
     * - Sau đó cả cha, mẹ và em bé cùng bước ra khỏi cửa nhà (tiêu hao 20 Lúa)!
     * - Nếu nhà bị phá hoặc một trong hai người bị nhấc/mất -> hủy an toàn, thả người còn lại ra ngoài.
     */
    updateVillageBreeding(dt) {
      // 1. Xử lý các cặp đang tiến vào nhà hoặc đang ở trong nhà sinh con
      for (const h of this.village.buildings) {
        if (!h._breedingCouple) continue;
        const { dad, mom } = h._breedingCouple;
        const houseValid = h.alive && h.built && h.type === "house";
        const coupleValid =
          houseValid &&
          dad &&
          mom &&
          dad.alive &&
          mom.alive &&
          !dad.isHeld &&
          !mom.isHeld &&
          !dad.isAirborne &&
          !mom.isAirborne;

        if (!coupleValid) {
          if (dad && typeof dad.cancelBreeding === "function") dad.cancelBreeding();
          if (mom && typeof mom.cancelBreeding === "function") mom.cancelBreeding();
          h._breedingCouple = null;
          h.breedingTimer = 0;
          continue;
        }

        if (dad.breedingState === "IN_HOUSE" && mom.breedingState === "IN_HOUSE") {
          const seasonBreedMult = this.getCurrentSeason().breedMult || 1.0;
          const bloomMult = ((this.altarBloomBoostTimer || 0) > 0 ? 2.0 : 1.0) * seasonBreedMult;
          if (h.breedingTimer <= 0) h.breedingTimer = 3.2;
          h.breedingTimer -= dt * bloomMult;
          if (h.breedingTimer <= 0) {
            // Hoàn tất sinh con trong nhà -> cả gia đình bước ra từ cửa nhà!
            const doorX = h.x;
            const doorY = h.y + 18;
            this.village.grain = Math.max(0, this.village.grain - 20);
            dad.inHouse = false;
            mom.inHouse = false;
            dad.breedingState = null;
            mom.breedingState = null;
            dad.breedingHouse = null;
            mom.breedingHouse = null;
            dad.breedingPartner = null;
            mom.breedingPartner = null;
            dad.x = doorX - 16;
            dad.y = doorY;
            mom.x = doorX + 16;
            mom.y = doorY;
            dad.breedCooldown = 40;
            mom.breedCooldown = 40;
            dad.showEmote("♥", "#ff8fb8", 2.4);
            mom.showEmote("♥", "#ff8fb8", 2.4);
            h._breedingCouple = null;
            h.breedingTimer = 0;

            const totalPopNow = this.getTotalPop();
            if (totalPopNow < this.village.getMaxPop()) {
              if (this.getVisiblePop() < MAX_VISIBLE_VILLAGERS) {
                const childGender = Math.random() < 0.5 ? "male" : "female";
                const child = new Villager({
                  id: `child_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  gender: childGender,
                  x: doorX,
                  y: doorY + 4,
                  isChild: true,
                  villageSprites: this.villageSprites,
                });
                this.villagers.push(child);

                this.sfx.pet();
                this.particles.spawnHeart(doorX, h.y - h.h * 0.5, { color: "#ff8fb8" });
                this.particles.spawnHeart(doorX - 10, h.y - h.h * 0.42, { color: "#ffb8d2" });
                this.particles.spawnRing(doorX, doorY, 48, "#ffe27a");
                this.particles.spawnText(doorX, h.y - h.h - 14, "👶 EM BÉ RA ĐỜI TẠI NHÀ! (-20 Lúa)", "#ffe27a", 22);
              } else {
                this.village.reservePop = Math.max(0, Math.floor(this.village.reservePop || 0)) + 1;
                const nextTotal = this.getTotalPop();
                this.sfx.pet();
                this.particles.spawnHeart(doorX, h.y - h.h * 0.5, { color: "#ff8fb8" });
                this.particles.spawnRing(doorX, doorY, 48, "#ffe27a");
                this.particles.spawnText(
                  doorX,
                  h.y - h.h - 14,
                  `👶 +1 DÂN MỚI (Tổng ${nextTotal}/${this.village.getMaxPop()} · Hiển thị ${MAX_VISIBLE_VILLAGERS})`,
                  "#ffe27a",
                  21
                );
              }
            }
          }
        }
      }

      // 1.5. Cứu Tinh Dân Số (chạy mỗi frame độc lập với lúa/nhà để chống softlock tuyệt đối khi dân bị giết sạch!)
      const alivePopNow = this.getTotalPop();
      const allAliveNow = this.villagers.filter((v) => v.alive);
      const allAdultsNow = allAliveNow.filter((v) => !v.isChild);
      const totalMalesNow = allAdultsNow.filter((v) => v.gender === "male").length;
      const totalFemalesNow = allAdultsNow.filter((v) => v.gender === "female").length;
      const isExtinctRisk =
        allAliveNow.length <= 2 || (allAdultsNow.length >= 1 && (totalMalesNow === 0 || totalFemalesNow === 0));

      if (isExtinctRisk && alivePopNow < this.village.getMaxPop()) {
        this.refugeeTimer = (this.refugeeTimer || 0) + dt;
        const waitTime = allAliveNow.length === 0 ? 6.0 : 14.0;
        if (this.refugeeTimer >= waitTime) {
          this.refugeeTimer = 0;
          const neededGender =
            totalMalesNow === 0 ? "male" : totalFemalesNow === 0 ? "female" : Math.random() < 0.5 ? "male" : "female";
          this.spawnRefugeeSurvivor(neededGender);
        }
      } else {
        this.refugeeTimer = 0;
      }

      // 2. Ghép cặp mới vào một Nhà Dân còn trống mỗi 3.0s (x2 tốc độ khi có Phước Sinh Sôi, +20% vào Mùa Xuân)
      const seasonBreedMult = this.getCurrentSeason().breedMult || 1.0;
      const bloomMult = ((this.altarBloomBoostTimer || 0) > 0 ? 2.0 : 1.0) * seasonBreedMult;
      this.breedingTimer -= dt * bloomMult;
      if (this.breedingTimer > 0) return;
      this.breedingTimer = 3.0;

      if (alivePopNow >= this.village.getMaxPop()) return;
      if (this.village.grain < 35) return;

      const freeHouses = this.village.buildings.filter(
        (b) => b.alive && b.built && b.type === "house" && !b._breedingCouple
      );
      if (freeHouses.length === 0) return;

      const males = this.villagers.filter(
        (v) =>
          v.alive &&
          !v.isChild &&
          v.gender === "male" &&
          v.breedCooldown <= 0 &&
          !v.isHeld &&
          !v.isAirborne &&
          !v.inHouse &&
          !v.breedingState
      );
      const females = this.villagers.filter(
        (v) =>
          v.alive &&
          !v.isChild &&
          v.gender === "female" &&
          v.breedCooldown <= 0 &&
          !v.isHeld &&
          !v.isAirborne &&
          !v.inHouse &&
          !v.breedingState
      );
      if (males.length === 0 || females.length === 0) return;

      const house = freeHouses[0];
      const dad = males[0];
      const mom = females[0];
      dad.breedingState = "GOING_TO_HOUSE";
      mom.breedingState = "GOING_TO_HOUSE";
      dad.breedingHouse = house;
      mom.breedingHouse = house;
      dad.breedingPartner = mom;
      mom.breedingPartner = dad;
      dad.breedingTimeout = 18.0;
      mom.breedingTimeout = 18.0;
      dad.carrying = null;
      mom.carrying = null;
      dad.carryingKind = null;
      mom.carryingKind = null;
      house._breedingCouple = { dad, mom };
      dad.showEmote("♥", "#ff8fb8", 2.8);
      mom.showEmote("♥", "#ff8fb8", 2.8);
    }

    spawnRefugeeSurvivor(gender = "female") {
      const beach = (this.waves && this.waves.beaches && this.waves.beaches[0]) || null;
      let sx = beach ? beach.inlandX : this.island.centerX;
      let sy = beach ? beach.inlandY : this.island.centerY + 80;
      if (!this.island.isOnLand(sx, sy)) {
        sx = this.altar.x + (Math.random() - 0.5) * 80;
        sy = this.altar.y + 60;
      }
      const survivor = new Villager({
        id: `villager_refugee_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        gender,
        x: sx,
        y: sy,
        profession: null,
        villageSprites: this.villageSprites,
      });
      survivor.showEmote("⛵", "#ffe27a", 3.5);
      this.villagers.push(survivor);
      this.sfx.pickup();
      if (this.particles) {
        this.particles.spawnRing(sx, sy, 46, "#ffe27a");
        this.particles.spawnText(
          sx,
          sy - 38,
          `⛵ NGƯỜI TỊ NẠN DẠT VÀO BỜ (${gender === "male" ? "Nam" : "Nữ"})! Giúp duy trì nòi giống`,
          "#ffe880",
          21
        );
      }
      if (this.creature) {
        this.creature.pushLog(`⛵ Một người tị nạn (${gender === "male" ? "Nam" : "Nữ"}) dạt vào bờ gia nhập bộ tộc!`);
      }
      this.syncHUD();
    }

    triggerShake(magnitude = 8, duration = 0.25) {
      this.shakeMag = Math.max(this.shakeMag, magnitude);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    selectTool(toolId, silent = false) {
      this.tools.select(toolId);
      if (toolId !== "hand" && this.placingBlueprint) {
        this.setBlueprintMode(null);
      }
      if (toolId !== "hand" && this.hand.heldItem) {
        this.hand.heldItem.throwWithVelocity(0, 0, 30);
        this.hand.heldItem = null;
      }
      this.setToolPopupOpen(false);
      this.toolButtons.forEach((btn) => {
        btn.classList.toggle("is-selected", btn.dataset.tool === this.tools.activeTool);
      });
      if (!silent) {
        this.sfx.pickup();
      }
    }

    setToolPopupOpen(open) {
      const next = this.tools.togglePopup(open);
      if (this.toolPopup) {
        this.toolPopup.classList.toggle("hidden", !next);
        if (next) this.updateToolPopupPosition();
      }
    }

    updateToolPopupPosition() {
      if (!this.tools.popupOpen || !this.toolPopup) return;
      const anchor = this.camera.worldToScreen(
        this.creature.x,
        this.creature.y - this.creature.drawHeight * 0.56
      );
      const popupW = 246;
      const popupH = 198;
      const mindVisible = this.mindPanel && !this.mindPanel.classList.contains("hidden");
      const maxX = mindVisible ? CANVAS_W - 284 - popupW : CANVAS_W - popupW - 14;

      // Ưu tiên đặt menu nổi bên phải Sói; nếu sát bảng Tâm Trí thì lật sang trái Sói
      const wolfScreenHalfW = Math.max(46, (this.creature.drawHeight * 0.36) * this.camera.zoom);
      let px = anchor.x + wolfScreenHalfW + 14;
      if (px > maxX) {
        px = anchor.x - wolfScreenHalfW - popupW - 14;
      }
      px = Math.max(14, Math.min(Math.max(14, maxX), px));
      const py = Math.max(48, Math.min(CANVAS_H - popupH - 14, anchor.y - popupH * 0.45));

      this.toolPopup.style.left = `${((px / CANVAS_W) * 100).toFixed(2)}%`;
      this.toolPopup.style.top = `${((py / CANVAS_H) * 100).toFixed(2)}%`;
    }

    useActiveToolOnCreature(swipeVx = 380, swipeVy = -60) {
      if (!this.tools.isTrainingTool() || this.tools.cooldown > 0) return false;
      const def = this.tools.getDef();
      const toolId = def.id;
      const applied = this.creature.applyTrainingTool(toolId, {
        island: this.island,
        particles: this.particles,
        sfx: this.sfx,
        triggerShake: (m, d) => this.triggerShake(m, d),
        village: this.village,
        onWolfCastRain: (x, y) => this.executeWolfRain(x, y),
        onWolfCastLightning: (x, y) => this.executeWolfLightning(x, y),
        swipeVx,
        swipeVy,
      });
      this.tools.cooldown = applied ? Math.max(0.5, def.cooldown || 0.55) : 0.4;
      this.syncHUD();
      return applied;
    }

    /** Tạo Thử Thách Tuần Hoàn (Chế độ Vô Tận sau khi hoàn thành Chương 1 & 2) */
    createNextEndlessBounty() {
      const idx = this.bountiesCompleted || 0;
      const templates = [
        {
          kind: "hunt",
          title: `♾ Lệnh Truy Nã #${idx + 1} · Diệt Quái Biển`,
          desc: "Cùng Sói Thần & Dân Quân tiêu diệt 10 quái biển (Boss tính 5).",
          goal: 10,
          reward: { mana: 45, essence: 36, growth: 2.5, chest: (idx + 1) % 3 === 0 },
        },
        {
          kind: "combo",
          title: `♾ Thử Thách #${idx + 1} · Bậc Thầy Nguyên Tố`,
          desc: "Kích hoạt 2 lần Combo Phép (Mưa+Sét · Mưa+Thiên Thạch · Khiên+Sói).",
          goal: 2,
          reward: { mana: 50, essence: 42, growth: 2.5, chest: (idx + 1) % 3 === 0 },
        },
        {
          kind: "festival",
          title: `♾ Thử Thách #${idx + 1} · Mở Hội Tạ Ơn`,
          desc: "Tích đầy Phúc Lành hoặc dùng 80 Lúa (từ 60%) để mở 1 Lễ Hội Làng.",
          goal: 1,
          reward: { mana: 40, essence: 38, growth: 2.0, chest: (idx + 1) % 3 === 0 },
        },
        {
          kind: "petition",
          title: `♾ Thử Thách #${idx + 1} · Lắng Nghe Dân Làng`,
          desc: "Giải quyết 2 Thỉnh Cầu của dân làng trên đảo.",
          goal: 2,
          reward: { mana: 45, essence: 40, growth: 2.0, chest: (idx + 1) % 3 === 0 },
        },
        {
          kind: "upgrade",
          title: `♾ Thử Thách #${idx + 1} · Cường Hóa Đế Chế`,
          desc: "Nâng cấp 1 Công Trình lên cấp cao hơn hoặc Cường Hóa 1 Ấn Ký.",
          goal: 1,
          reward: { mana: 45, essence: 44, growth: 2.5, chest: (idx + 1) % 3 === 0 },
        },
      ];
      const tpl = templates[idx % templates.length];
      const chestTxt = tpl.reward.chest ? " · 1 Rương Sử Thi/Thần Thoại" : "";
      return {
        kind: tpl.kind,
        title: tpl.title,
        desc: tpl.desc,
        goal: tpl.goal,
        progress: 0,
        reward: tpl.reward,
        rewardText: `Thưởng: +${tpl.reward.mana}M · +${tpl.reward.essence}💎 · +${tpl.reward.growth}% Lớn${chestTxt}`,
      };
    }

    recordEndlessBounty(kind, amount = 1) {
      if (!this.trials || this.trialIndex < this.trials.length) return;
      if (!this.endlessBounty) {
        this.endlessBounty = this.createNextEndlessBounty();
      }
      if (this.endlessBounty.kind !== kind) return;
      this.endlessBounty.progress = Math.min(this.endlessBounty.goal, this.endlessBounty.progress + amount);
      if (this.endlessBounty.progress >= this.endlessBounty.goal) {
        const b = this.endlessBounty;
        const rw = b.reward || {};
        if (rw.mana) this.village.addMana(rw.mana, { overflowToDiamond: true, creature: this.creature, particles: this.particles });
        if (rw.growth) this.creature.addGrowth(rw.growth, this.particles, this.sfx, { raw: true });
        if (rw.essence && this.creature.equipment) this.creature.equipment.essence += rw.essence;
        if (rw.chest && this.creature.equipment) {
          const rar = Math.random() < 0.28 ? "mythic" : "epic";
          const bonusItem = this.creature.equipment.createItem({ rarity: rar });
          this.lootDrops.push(new LootDrop({ item: bonusItem, x: this.creature.x + 54, y: this.creature.y + 18 }));
        }
        this.bountiesCompleted = (this.bountiesCompleted || 0) + 1;
        this.sfx.growUp();
        this.particles.spawnRing(this.creature.x, this.creature.y - 20, 145, "#ffe27a");
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 28,
          `🏆 XONG ${b.title.replace("♾ ", "")}!`,
          "#ffe27a",
          23
        );
        this.creature.pushLog(`♾ Hoàn thành ${b.title} (${b.rewardText})`);
        this.endlessBounty = this.createNextEndlessBounty();
        this.saveProgress();
      }
      this.syncQuestUI();
    }

    recordTrialProgress(trialId, amount = 1, opts = {}) {
      if (!this.trials || this.trials.length === 0) return;
      const target = this.trials.find((t) => t.id === trialId);
      if (!target) return;
      if (opts.absolute) {
        target.progress = Math.max(target.progress, Math.min(target.goal, amount));
      } else {
        target.progress = Math.min(target.goal, target.progress + amount);
      }
      // Tự động duyệt và trao thưởng các nhiệm vụ đang đến lượt đã đạt mục tiêu
      while (this.trialIndex < this.trials.length) {
        const cur = this.trials[this.trialIndex];
        if (!cur || cur.progress < cur.goal) break;
        const rw = cur.reward || {};
        if (rw.mana) this.village.addMana(rw.mana, { overflowToDiamond: true, creature: this.creature, particles: this.particles });
        if (rw.growth) this.creature.addGrowth(rw.growth, this.particles, this.sfx, { raw: true });
        if (rw.essence && this.creature.equipment) this.creature.equipment.essence += rw.essence;
        if (rw.epicDrop && this.creature.equipment) {
          const bonusItem = this.creature.equipment.createItem({ rarity: "epic" });
          this.lootDrops.push(new LootDrop({ item: bonusItem, x: this.creature.x + 55, y: this.creature.y + 18 }));
        }
        if (rw.rareDrop && this.creature.equipment) {
          const rareItem = this.creature.equipment.createItem({ rarity: "rare" });
          this.lootDrops.push(new LootDrop({ item: rareItem, x: this.creature.x + 52, y: this.creature.y + 16 }));
          this._firstArtifactGuaranteed = true;
        }
        this.sfx.growUp();
        this.particles.spawnRing(this.creature.x, this.creature.y - 20, 140, "#ffe27a");
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 28,
          `🏆 HOÀN THÀNH: ${cur.title.replace("📜 ", "")}!`,
          "#ffe27a",
          24
        );
        this.creature.pushLog(`🏆 Hoàn thành ${cur.title} (${cur.rewardText})`);
        this.trialIndex += 1;
      }
      if (this.trialIndex >= this.trials.length && !this.endlessBounty) {
        this.endlessBounty = this.createNextEndlessBounty();
      }
      this.syncQuestUI();
    }

    syncAutoTrials() {
      if (!this.trials) return;
      const hasMarket = this.village.buildings.some((b) => b.alive && b.built && b.type === "market");
      const hasSchool = this.village.buildings.some((b) => b.alive && b.built && b.type === "school");
      const civicCount = (hasMarket ? 1 : 0) + (hasSchool ? 1 : 0);
      if (civicCount > 0) this.recordTrialProgress("build_civic", civicCount, { absolute: true });
      if (this.creature && this.creature.growth >= 60) {
        this.recordTrialProgress("biped_form", 1, { absolute: true });
      }
      if (this.waves && this.waves.wavesCleared >= 6) {
        this.recordTrialProgress("boss_slayer", 2, { absolute: true });
      }
      if (this.creature && this.creature.equipment) {
        const hasEquipped = Object.values(this.creature.equipment.equipped || {}).some(Boolean);
        if (hasEquipped) this.recordTrialProgress("equip_item", 1, { absolute: true });
      }
    }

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
          Math.round(Math.max(this.creature.spellKnowledge.rain || 0, this.creature.spellKnowledge.lightning || 0))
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
    }

    /** Nút 🎯 Dẫn tới trên thẻ Nhiệm Vụ: tự thu gọn bảng trên điện thoại, lia camera & mở đúng khay chức năng */
    focusActiveQuestTarget() {
      const cur = this.trials && this.trials[this.trialIndex];
      const activeId = cur ? cur.id : this.endlessBounty ? this.endlessBounty.kind : "wolf";
      const focusZoom = Math.max(this.camera.fitZoom * 1.4, 0.72);
      const isMobile = this.isCompactMobileHud();
      const closeDrawerForMap = () => {
        if (isMobile && this.mindPanel && !this.mindPanel.classList.contains("hidden")) {
          this.mindPanel.classList.add("hidden");
          this.syncDrawerButtons();
        }
      };

      if (activeId === "equip_item") {
        if (this.lootDrops && this.lootDrops.length > 0 && isMobile) {
          closeDrawerForMap();
          const drop = this.lootDrops[0];
          this.camera.focusOn(drop.x, drop.y, focusZoom);
          this.particles.spawnRing(drop.x, drop.y, 70, "#ffe27a");
          this.particles.spawnText(drop.x, drop.y - 44, "🎒 Kéo báu vật thả vào Sói hoặc mở tab Ấn Ký!", "#ffe27a", 19);
        } else {
          this.setMindTab("equip");
          if (this.lootDrops && this.lootDrops.length > 0) {
            const drop = this.lootDrops[0];
            this.camera.focusOn(drop.x, drop.y, focusZoom);
            this.particles.spawnRing(drop.x, drop.y, 70, "#ffe27a");
          } else {
            this.particles.spawnText(this.creature.x, this.creature.y - 96, "🎒 Chạm Ấn Ký trong kho rồi bấm Mặc!", "#9ef5ff", 20);
          }
        }
        return;
      }

      closeDrawerForMap();

      if (activeId === "spell_master" || activeId === "spell_combo" || activeId === "combo") {
        this.setDockTab("spell");
        if (isMobile) this.setDockTrayOpen(true);
        this.camera.focusOn(this.creature.x, this.creature.y - 16, focusZoom);
        this.particles.spawnRing(this.creature.x, this.creature.y - 10, 95, "#7cf5ff");
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 24,
          activeId === "spell_master"
            ? "☁⚡ Chọn Mưa/Sét bên dưới rồi chạm gần Sói!"
            : "⚡ Chồng Mưa + Sét hoặc Mưa + Thiên Thạch để nổ Combo!",
          "#9ef5ff",
          20
        );
        return;
      }
      if (activeId === "build_civic") {
        this.setDockTab("build");
        if (isMobile) this.setDockTrayOpen(true);
        this.camera.focusOn(this.altar.x, this.altar.y, Math.max(this.camera.fitZoom * 1.15, 0.6));
        this.particles.spawnText(this.altar.x, this.altar.y - 96, "🏪🏫 Chọn Chợ & Trường ở khay Xây bên dưới!", "#ffe27a", 21);
        return;
      }
      if (activeId === "beach_explore") {
        const spot =
          this.beachTreasures && this.beachTreasures.length > 0
            ? this.beachTreasures[0]
            : this.getRandomBeachSpot();
        this.camera.focusOn(spot.x, spot.y, focusZoom);
        this.particles.spawnRing(spot.x, spot.y, 75, "#ffe27a");
        this.particles.spawnText(spot.x, spot.y - 42, "🐚 Chạm rương bờ biển hoặc dẫn Sói ra bãi cát!", "#ffe27a", 20);
        return;
      }
      if (activeId === "defeat_sea" || activeId === "boss_slayer" || activeId === "hunt") {
        const enemies = this.waves ? this.waves.getAliveEnemies() : [];
        if (enemies.length > 0) {
          this.camera.focusOn(enemies[0].x, enemies[0].y, focusZoom);
          this.particles.spawnRing(enemies[0].x, enemies[0].y, 75, "#ff6852");
        } else {
          this.camera.focusOn(this.creature.x, this.creature.y - 16, focusZoom);
          this.particles.spawnText(this.creature.x, this.creature.y - 96, "⚔ Chạm 'Gọi Đợt' ở góc dưới phải để giao chiến!", "#ffe27a", 20);
        }
        return;
      }
      if (activeId === "festival") {
        this.setDockTab("altar");
        if (isMobile) this.setDockTrayOpen(true);
        this.camera.focusOn(this.altar.x, this.altar.y - 10, focusZoom);
        this.particles.spawnRing(this.altar.x, this.altar.y - 10, 95, "#ffe27a");
        return;
      }
      if (activeId === "petition") {
        const pv = this.getPetitionVillager();
        if (pv) {
          this.camera.focusOn(pv.x, pv.y, focusZoom);
          this.particles.spawnRing(pv.x, pv.y, 68, "#ffe27a");
        } else {
          this.camera.focusOn(this.altar.x, this.altar.y, focusZoom);
          this.particles.spawnText(this.altar.x, this.altar.y - 92, "📜 Chờ dân làng hiện bong bóng Thỉnh Cầu!", "#ffe27a", 19);
        }
        return;
      }
      if (activeId === "upgrade") {
        const upgradable = this.village.buildings.find((b) => b.alive && b.built && (b.level || 1) < (b.maxLevel || 3));
        if (upgradable) {
          this.camera.focusOn(upgradable.x, upgradable.y, focusZoom);
          this.openBuildingUpgradePopup(upgradable);
        } else {
          if (this.mindPanel) this.mindPanel.classList.remove("hidden");
          this.setMindTab("equip");
        }
        return;
      }
      // Mặc định (decree_1, decree_3, biped_form): tập trung vào Sói Thần
      this.camera.focusOn(this.creature.x, this.creature.y - 16, focusZoom);
      this.particles.spawnRing(this.creature.x, this.creature.y - 10, 88, "#ffe27a");
    }

    /** Đảm bảo luôn có ít nhất 1 Thợ Xây khi người chơi đặt Bản thiết kế (kể cả khi đủ 20 dân đã có nghề!) */
    ensureBuilderForBlueprint() {
      const hasBuilder = this.villagers.some((v) => v && v.alive && !v.isChild && v.profession === "builder");
      if (hasBuilder) return;
      const freeVillager = this.villagers.find((v) => v && v.alive && !v.isChild && !v.profession && !v.isHeld);
      if (freeVillager) {
        freeVillager.setProfession("builder", this.particles, this.sfx);
        return;
      }
      // Nếu tất cả dân trên đảo đã có nghề -> mượn tạm 1 dân từ nghề đang đông nhất (>=2 người) sang xây
      const counts = { lumberjack: [], farmer: [], miner: [], worshipper: [] };
      for (const v of this.villagers) {
        if (v && v.alive && !v.isChild && !v.isHeld && counts[v.profession]) {
          counts[v.profession].push(v);
        }
      }
      let bestList = null;
      for (const key of Object.keys(counts)) {
        if (counts[key].length >= 2 && (!bestList || counts[key].length > bestList.length)) {
          bestList = counts[key];
        }
      }
      if (bestList && bestList.length > 0) {
        const picked = bestList[bestList.length - 1];
        picked.setProfession("builder", this.particles, this.sfx);
      }
    }

    setTouchMode(mode, opts = {}) {
      const nextMode = ["rain", "lightning", "shield", "meteor"].includes(mode) ? mode : "hand";
      this.touchMode = nextMode;
      if (nextMode === "hand") {
        this.spellLockContinuous = false;
      } else {
        if (typeof opts.lockContinuous === "boolean") {
          this.spellLockContinuous = opts.lockContinuous;
        } else {
          this.spellLockContinuous = false;
        }
        this.selectedSpell = this.touchMode;
        this.setDirectingBeast(false);
        this.closeBeastCommandPopup();
        this.setDockTab("spell");
        if (this.shouldAutoCollapseDock()) this.setDockTrayOpen(false);
      }
      if (this.btnTouchHand) this.btnTouchHand.classList.toggle("is-selected", this.touchMode === "hand");
      if (this.btnSpellRain) this.btnSpellRain.classList.toggle("is-selected", this.touchMode === "rain");
      if (this.btnSpellLightning) this.btnSpellLightning.classList.toggle("is-selected", this.touchMode === "lightning");
      if (this.btnSpellShield) this.btnSpellShield.classList.toggle("is-selected", this.touchMode === "shield");
      if (this.btnSpellMeteor) this.btnSpellMeteor.classList.toggle("is-selected", this.touchMode === "meteor");
      this.syncTouchModeChip();
    }

    selectSpell(spell) {
      this.selectedSpell = spell;
      if (this.btnSpellRain) this.btnSpellRain.classList.toggle("is-selected", spell === "rain");
      if (this.btnSpellLightning) this.btnSpellLightning.classList.toggle("is-selected", spell === "lightning");
      if (this.btnSpellShield) this.btnSpellShield.classList.toggle("is-selected", spell === "shield");
      if (this.btnSpellMeteor) this.btnSpellMeteor.classList.toggle("is-selected", spell === "meteor");
    }

    setBlueprintMode(type) {
      if (type && this.village && typeof this.village.canBuildMore === "function" && !this.village.canBuildMore(type)) {
        if (this.sfx) this.sfx.error();
        const tx = this.altar ? this.altar.x : this.island ? this.island.centerX : 1440;
        const ty = this.altar ? this.altar.y - 78 : this.island ? this.island.centerY - 78 : 780;
        if (this.particles) {
          this.particles.spawnText(tx, ty, "Đã đạt giới hạn tối đa cho công trình này!", "#ff7c61", 22);
        }
        return;
      }
      this.placingBlueprint = this.placingBlueprint === type ? null : type;
      if (this.placingBlueprint) {
        this.setDirectingBeast(false);
        this.closeBeastCommandPopup();
        this.setDockTab("build");
        this.setTouchMode("hand");
        this.tools.resetToHand();
        this.setToolPopupOpen(false);
        this.toolButtons.forEach((btn) => {
          btn.classList.toggle("is-selected", btn.dataset.tool === "hand");
        });
        if (this.shouldAutoCollapseDock()) this.setDockTrayOpen(false);
      }
      if (this.btnCancelBlueprint) {
        this.btnCancelBlueprint.classList.toggle("hidden", !this.placingBlueprint);
      }
      this.btnBuildHouse.classList.toggle("is-selected", this.placingBlueprint === "house");
      this.btnBuildGranary.classList.toggle("is-selected", this.placingBlueprint === "granary");
      if (this.btnBuildDock) this.btnBuildDock.classList.toggle("is-selected", this.placingBlueprint === "dock");
      if (this.btnBuildMarket) this.btnBuildMarket.classList.toggle("is-selected", this.placingBlueprint === "market");
      if (this.btnBuildSchool) this.btnBuildSchool.classList.toggle("is-selected", this.placingBlueprint === "school");
      if (this.btnBuildTower) this.btnBuildTower.classList.toggle("is-selected", this.placingBlueprint === "tower");
      if (this.btnBuildShrine) this.btnBuildShrine.classList.toggle("is-selected", this.placingBlueprint === "shrine");
      this.btnBuildWonder.classList.toggle("is-selected", this.placingBlueprint === "wonder");
      this.syncTouchModeChip();
    }

    spawnInitialWorldEntities() {
      const cx = this.island.centerX;
      const cy = this.island.centerY;

      // Khởi đầu 1 Nhà Dân ban đầu (MaxPop = 6 + 4 = 10 -> đủ chỗ cho 2 cặp nông dân sinh con phát triển bộ tộc!)
      [
        { type: "house", x: cx - 235, y: cy - 140 },
      ].forEach((b, i) => {
        this.village.buildings.push(
          new Building({ id: `init_${i}`, type: b.type, x: b.x, y: b.y, sprites: this.villageSprites, built: true })
        );
      });

      // Khởi đầu đúng 2 CẶP NÔNG DÂN (2 nam + 2 nữ = 4 người) -> từ đó sinh con & người chơi phân công sang Gỗ / Đá / Xây / Đền!
      const presets = [
        { gender: "male", name: "Anh Hùng", x: cx - 105, y: cy + 310, profession: "farmer", breedCooldown: 8 },
        { gender: "female", name: "Chị Lan", x: cx - 60, y: cy + 322, profession: "farmer", breedCooldown: 8 },
        { gender: "male", name: "Cậu Minh", x: cx + 75, y: cy + 315, profession: "farmer", breedCooldown: 16 },
        { gender: "female", name: "Cô Hoa", x: cx + 120, y: cy + 326, profession: "farmer", breedCooldown: 16 },
      ];
      presets.forEach((p, idx) => {
        this.villagers.push(
          new Villager({
            id: `villager_${idx}`,
            name: p.name,
            gender: p.gender,
            x: p.x,
            y: p.y,
            profession: p.profession,
            breedCooldown: p.breedCooldown,
            villageSprites: this.villageSprites,
          })
        );
      });

      // Tài nguyên cố định gọn gàng ở 3 phân khu vòng ngoài (Rừng Tây xa, Mỏ Đá Đông xa, Ruộng Nam xa -> trung tâm cực rộng!)
      const initialResources = [
        // 1. KHU ĐỒNG RUỘNG (NAM XA): 8 luống ngũ cốc vàng
        { kind: "grain", x: cx - 195, y: cy + 325 },
        { kind: "grain", x: cx - 125, y: cy + 355 },
        { kind: "grain", x: cx - 55, y: cy + 375 },
        { kind: "grain", x: cx + 68, y: cy + 370 },
        { kind: "grain", x: cx + 138, y: cy + 345 },
        { kind: "grain", x: cx + 210, y: cy + 322 },
        { kind: "grain", x: cx - 148, y: cy + 412 },
        { kind: "grain", x: cx + 158, y: cy + 412 },

        // 2. KHU MỎ ĐÁ & QUẶNG (ĐÔNG XA — cố định cách xa quảng trường trung tâm!)
        { kind: "ore", x: cx + 565, y: cy - 160 },
        { kind: "ore", x: cx + 665, y: cy - 195 },
        { kind: "ore", x: cx + 765, y: cy - 55 },
        { kind: "ore", x: cx + 615, y: cy - 45 },
        { kind: "ore", x: cx + 815, y: cy + 25 },
        { kind: "ore", x: cx + 580, y: cy + 85 },
        { kind: "ore", x: cx + 710, y: cy + 110 },
        { kind: "ore", x: cx + 635, y: cy + 185 },
        { kind: "ore", x: cx + 745, y: cy + 195 },

        // Đá cuội nhỏ (nhặt ném chơi Fetch với Sói!)
        { kind: "rock", x: cx + 445, y: cy + 40 },
        { kind: "rock", x: cx + 475, y: cy - 48 },
        { kind: "rock", x: cx - 440, y: cy + 165 },
        { kind: "rock", x: cx + 340, y: cy + 265 },
        { kind: "rock", x: cx - 125, y: cy + 225 },

        // 3. KHU RỪNG NGUYÊN SINH (TÂY XA — cố định tách biệt khỏi khu trung tâm!)
        { kind: "tree", x: cx - 845, y: cy - 25 },
        { kind: "tree", x: cx - 795, y: cy - 125 },
        { kind: "tree", x: cx - 725, y: cy - 205 },
        { kind: "tree", x: cx - 620, y: cy - 235 },
        { kind: "tree", x: cx - 695, y: cy - 75 },
        { kind: "tree", x: cx - 585, y: cy - 115 },
        { kind: "tree", x: cx - 555, y: cy - 20 },
        { kind: "tree", x: cx - 770, y: cy + 35 },
        { kind: "tree", x: cx - 820, y: cy + 120 },
        { kind: "tree", x: cx - 665, y: cy + 75 },
        { kind: "tree", x: cx - 585, y: cy + 135 },
        { kind: "tree", x: cx - 735, y: cy + 185 },
        { kind: "tree", x: cx - 635, y: cy + 225 },
        { kind: "tree", x: cx - 550, y: cy + 245 },
        { kind: "tree", x: cx - 565, y: cy - 255 },
        { kind: "tree", x: cx - 665, y: cy - 165 },
        { kind: "tree", x: cx - 755, y: cy - 55 },
        { kind: "tree", x: cx - 625, y: cy - 30 },
        { kind: "tree", x: cx - 835, y: cy - 105 },
        { kind: "tree", x: cx - 705, y: cy + 135 },
      ];

      initialResources.forEach((r, idx) => {
        this.resources.push(
          new Resource({
            id: `res_${r.kind}_${idx}`,
            kind: r.kind,
            x: r.x,
            y: r.y,
            sprites: this.resourceSprites,
          })
        );
      });

      // Hệ sinh thái Bãi Cát Vàng (cua biển, rùa cát & báu vật trôi dạt ven bờ)
      this.spawnBeachEcosystem();
    }

    /** Tìm 1 điểm ngẫu nhiên nằm trên dải bãi cát vàng ven biển (f: 0.82 -> 0.915) */
    getRandomBeachSpot() {
      const cx = this.island.centerX;
      const cy = this.island.centerY;
      const rx = this.island.radiusX;
      const ry = this.island.radiusY;
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 0.835 + Math.random() * 0.08;
        const x = cx + Math.cos(ang) * rx * r;
        const y = cy + Math.sin(ang) * ry * r;
        const f = this.island.getIslandField(x, y);
        if (f >= 0.805 && f <= 0.928) return { x, y, ang };
      }
      return { x: cx + rx * 0.86, y: cy, ang: 0 };
    }

    spawnBeachEcosystem() {
      this.beachCritters = [];
      const specs = [
        { kind: "crab", ang: 0.25 },
        { kind: "crab", ang: 1.32 },
        { kind: "crab", ang: 2.85 },
        { kind: "crab", ang: 4.45 },
        { kind: "turtle", ang: 0.82 },
        { kind: "turtle", ang: 3.62 },
      ];
      specs.forEach((sp, idx) => {
        const r = sp.kind === "crab" ? 0.885 : 0.855;
        const x = this.island.centerX + Math.cos(sp.ang) * this.island.radiusX * r;
        const y = this.island.centerY + Math.sin(sp.ang) * this.island.radiusY * r;
        this.beachCritters.push({
          id: `critter_${idx}`,
          kind: sp.kind,
          ang: sp.ang,
          orbitR: r,
          dir: idx % 2 === 0 ? 1 : -1,
          x,
          y,
          phase: Math.random() * Math.PI * 2,
          fleeTimer: 0,
          retreatTimer: 0,
          pauseTimer: Math.random() * 2.5,
        });
      });

      this.beachTreasures = [];
      for (let i = 0; i < 2; i++) {
        this.spawnBeachTreasure(false);
      }
    }

    spawnBeachTreasure(announce = true) {
      if (this.beachTreasures.length >= 4) return null;
      const spot = this.getRandomBeachSpot();
      const dockCount = this.village ? this.village.getBuiltCount("dock") : 0;
      const chestChance = dockCount > 0 ? Math.min(0.62, 0.34 + dockCount * 0.14) : 0.24;
      let kind;
      if (Math.random() < chestChance) {
        kind = "chest";
      } else {
        const kinds = ["shell", "crate", "amphora"];
        kind = kinds[Math.floor(Math.random() * kinds.length)];
      }
      const item = {
        id: `btr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        kind,
        x: spot.x,
        y: spot.y,
        phase: Math.random() * Math.PI * 2,
        alive: true,
      };
      this.beachTreasures.push(item);
      if (announce && this.particles) {
        this.particles.spawnRing(item.x, item.y, kind === "chest" ? 68 : 44, kind === "chest" ? "#66f2ff" : "#ffe27a");
        if (kind === "chest") {
          this.particles.spawnText(item.x, item.y - 30, "💎 Rương Kho Báu vừa trôi dạt vào bờ!", "#ffe885", 20);
        }
      }
      return item;
    }

    findBeachTreasureAt(wx, wy, extraRadius = 0) {
      const rad = 34 + extraRadius;
      for (const tr of this.beachTreasures) {
        if (tr.alive && Math.hypot(tr.x - wx, tr.y - wy) <= rad) {
          return tr;
        }
      }
      return null;
    }

    collectBeachTreasure(tr, collector = "god") {
      if (!tr || !tr.alive) return false;
      tr.alive = false;
      let label = "";
      let festivalGain = 6;
      if (tr.kind === "chest") {
        festivalGain = 12;
        const dockBonus = this.village ? this.village.getBuiltCount("dock") * 3 : 0;
        const diamonds = 14 + dockBonus;
        if (this.creature && this.creature.equipment) this.creature.equipment.essence += diamonds;
        this.village.addWood(25);
        this.village.addStone(20);
        this.village.addMana(20);
        label = `💎 RƯƠNG KHO BÁU BIỂN! +${diamonds}💎 · +25G · +20Đ · +20M`;
        // Tỷ lệ mở ra Ấn Ký Trang Bị hiếm rơi ngay trên bãi cát!
        if (this.creature && this.creature.equipment && Math.random() < (0.38 + Math.min(0.3, dockBonus * 0.05))) {
          const fakeEnemy = { kind: "brute", x: tr.x, y: tr.y };
          const rolled = this.creature.equipment.rollDropForEnemy(fakeEnemy, Math.max(2, this.waves.waveNumber + 1));
          if (rolled && rolled[0]) {
            this.lootDrops.push(new LootDrop({ item: rolled[0], x: tr.x + 14, y: tr.y + 8 }));
            label = `✨ RƯƠNG CỔ VẬT! +${diamonds}💎 & RƠI ẤN KÝ HIẾM!`;
          }
        }
      } else if (tr.kind === "shell") {
        if (this.creature && this.creature.equipment) this.creature.equipment.essence += 8;
        this.village.addMana(14);
        label = "🐚 Vỏ Sò Ngọc! +8💎 · +14 Mana";
      } else if (tr.kind === "crate") {
        this.village.addWood(26);
        this.village.addGrain(18);
        if (this.creature && this.creature.equipment) this.creature.equipment.essence += 6;
        label = "📦 Rương Trôi Dạt! +26 Gỗ · +18 Lúa · +6💎";
      } else {
        if (this.creature && this.creature.equipment) this.creature.equipment.essence += 12;
        this.creature.addGrowth(1.5, this.particles, this.sfx);
        label = "🏺 Bình Cổ Ánh Kim! +12💎 · +1.5% Lớn";
      }
      if (this.village && typeof this.village.addFestivalBlessing === "function") {
        this.village.addFestivalBlessing(festivalGain, {
          creature: this.creature,
          particles: this.particles,
          sfx: this.sfx,
          onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
        });
      }
      if (collector === "wolf") {
        this.creature.mood = Math.min(100, (this.creature.mood || 70) + 8);
        this.creature.creativity = Math.min(100, (this.creature.creativity || 10) + 4);
      }
      this.sfx.pickup();
      this.particles.spawnRing(tr.x, tr.y, tr.kind === "chest" ? 90 : 64, "#ffe27a");
      this.particles.spawnBurst(tr.x, tr.y - 8, tr.kind === "chest" ? 16 : 10, ["#ffe27a", "#7cf5ff", "#ffffff"], 85);
      this.particles.spawnText(tr.x, tr.y - 28, label, "#ffe880", tr.kind === "chest" ? 23 : 21);
      this.creature.pushLog(`${collector === "wolf" ? "🐺 Sói mở báu vật bờ biển: " : "✋ Mở báu vật bờ biển: "}${label}`);
      this.recordTrialProgress("beach_explore", 1);
      this.saveProgress();
      this.syncHUD();
      return true;
    }

    updateBeachEcosystem(dt) {
      if (this.beachPlayCooldown > 0) this.beachPlayCooldown = Math.max(0, this.beachPlayCooldown - dt);
      const cx = this.island.centerX;
      const cy = this.island.centerY;
      const rx = this.island.radiusX;
      const ry = this.island.radiusY;

      for (const cr of this.beachCritters) {
        cr.phase += dt * (cr.kind === "crab" ? 8.5 : 3.2);
        if (cr.fleeTimer > 0) cr.fleeTimer = Math.max(0, cr.fleeTimer - dt);
        if (cr.retreatTimer > 0) cr.retreatTimer = Math.max(0, cr.retreatTimer - dt);

        // Phản ứng dễ thương khi Sói Thần dạo chơi bãi cát lại gần
        const distW = Math.hypot(this.creature.x - cr.x, this.creature.y - cr.y);
        if (distW < 78 && cr.fleeTimer <= 0 && cr.retreatTimer <= 0) {
          if (cr.kind === "crab") {
            cr.fleeTimer = 2.4;
            cr.dir = -cr.dir;
          } else {
            cr.retreatTimer = 2.6;
          }
          if (this.beachPlayCooldown <= 0) {
            this.beachPlayCooldown = 14.0;
            this.creature.mood = Math.min(100, (this.creature.mood || 70) + 6);
            this.creature.creativity = Math.min(100, (this.creature.creativity || 10) + 3);
            this.particles.spawnHeart(cr.x, cr.y - 16, { color: "#ffe27a" });
            this.particles.spawnText(
              cr.x,
              cr.y - 24,
              cr.kind === "crab" ? "🦀 Sói đuổi cua bãi cát! (+Vui)" : "🐢 Sói ngắm rùa biển! (+Sáng tạo)",
              "#a6f5d8",
              18
            );
            this.recordTrialProgress("beach_explore", 1);
          }
        }

        if (cr.retreatTimer > 0) continue;
        if (cr.pauseTimer > 0 && cr.fleeTimer <= 0) {
          cr.pauseTimer -= dt;
          continue;
        }
        const baseAngSpd = cr.kind === "crab" ? 0.055 : 0.018;
        const speedMult = cr.fleeTimer > 0 ? 2.6 : 1;
        cr.ang += cr.dir * baseAngSpd * speedMult * dt;
        if (Math.random() < dt * 0.22 && cr.fleeTimer <= 0) {
          cr.pauseTimer = 1.2 + Math.random() * 2.4;
          if (Math.random() < 0.35) cr.dir = -cr.dir;
        }
        cr.x = cx + Math.cos(cr.ang) * rx * cr.orbitR;
        cr.y = cy + Math.sin(cr.ang) * ry * cr.orbitR;
      }

      // Sói tự nhặt báu vật trôi dạt khi đi ngang bãi cát
      for (const tr of this.beachTreasures) {
        if (!tr.alive) continue;
        tr.phase += dt * 3.8;
        if (Math.hypot(this.creature.x - tr.x, this.creature.y - tr.y) <= 72) {
          this.collectBeachTreasure(tr, "wolf");
        }
      }
      this.beachTreasures = this.beachTreasures.filter((t) => t.alive);

      this.beachTreasureTimer -= dt;
      if (this.beachTreasureTimer <= 0) {
        const dockCount = this.village ? this.village.getBuiltCount("dock") : 0;
        const baseCd = Math.max(15, 28 - dockCount * 5);
        this.beachTreasureTimer = baseCd + Math.random() * 12;
        this.spawnBeachTreasure(true);
      }
    }

    renderBeachEcosystem(ctx) {
      ctx.save();
      // 1. Vẽ sinh vật bãi cát (Cua đỏ cam & Rùa biển xanh ngọc)
      for (const cr of this.beachCritters) {
        const x = Math.round(cr.x);
        const y = Math.round(cr.y);
        const bob = Math.round(Math.sin(cr.phase) * 1.4);
        ctx.fillStyle = "rgba(8, 16, 20, 0.28)";
        ctx.beginPath();
        ctx.ellipse(x, y + 3, cr.kind === "crab" ? 7 : 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (cr.kind === "crab") {
          ctx.fillStyle = "#e05336";
          ctx.fillRect(x - 5, y - 4 + bob, 10, 6);
          ctx.fillStyle = "#ff8559";
          ctx.fillRect(x - 4, y - 3 + bob, 8, 3);
          // Càng cua & chân pixel
          ctx.fillStyle = "#c93c24";
          ctx.fillRect(x - 8, y - 6 + bob, 3, 3);
          ctx.fillRect(x + 5, y - 6 + bob, 3, 3);
          ctx.fillRect(x - 7, y + 1, 2, 2);
          ctx.fillRect(x + 5, y + 1, 2, 2);
          ctx.fillStyle = "#16100e";
          ctx.fillRect(x - 3, y - 5 + bob, 1, 2);
          ctx.fillRect(x + 2, y - 5 + bob, 1, 2);
        } else {
          // Rùa biển: mai lục bảo có vân vàng
          ctx.fillStyle = "#2b6e52";
          ctx.fillRect(x - 8, y - 6, 16, 9);
          ctx.fillStyle = "#52a878";
          ctx.fillRect(x - 6, y - 5, 12, 6);
          ctx.fillStyle = "#d9c278";
          ctx.fillRect(x - 3, y - 4, 6, 4);
          if (cr.retreatTimer <= 0) {
            const headX = cr.dir >= 0 ? x + 8 : x - 12;
            ctx.fillStyle = "#6cc28e";
            ctx.fillRect(headX, y - 4, 4, 4);
            ctx.fillRect(x - 7, y + 2 + bob, 3, 2);
            ctx.fillRect(x + 4, y + 2 - bob, 3, 2);
          }
        }
      }

      // 2. Vẽ báu vật trôi dạt lấp lánh trên bãi cát
      for (const tr of this.beachTreasures) {
        if (!tr.alive) continue;
        const x = Math.round(tr.x);
        const y = Math.round(tr.y);
        const pulse = 0.55 + Math.sin(tr.phase) * 0.45;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255, 226, 122, ${(0.22 + pulse * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 18 + pulse * 4, 9 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (tr.kind === "chest") {
          const chestSpr = this.resourceSprites && this.resourceSprites.treasure;
          if (chestSpr) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(chestSpr.canvas, x - 14, y - 20, 28, 24);
          } else {
            ctx.fillStyle = "#6e3d1e";
            ctx.fillRect(x - 11, y - 12, 22, 14);
            ctx.fillStyle = "#ffe27a";
            ctx.fillRect(x - 11, y - 6, 22, 3);
            ctx.fillStyle = "#66f2ff";
            ctx.fillRect(x - 3, y - 7, 6, 5);
          }
          ctx.font = '700 10px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffe885";
          ctx.fillText("💎 RƯƠNG", x, y - 23);
        } else if (tr.kind === "shell") {
          ctx.fillStyle = "#f2c6d4";
          ctx.fillRect(x - 7, y - 7, 14, 10);
          ctx.fillStyle = "#fff4f8";
          ctx.fillRect(x - 5, y - 6, 10, 6);
          ctx.fillStyle = "#7cf5ff";
          ctx.fillRect(x - 2, y - 4, 4, 4);
        } else if (tr.kind === "crate") {
          ctx.fillStyle = "#6e4422";
          ctx.fillRect(x - 9, y - 10, 18, 12);
          ctx.fillStyle = "#9c6738";
          ctx.fillRect(x - 8, y - 9, 16, 9);
          ctx.fillStyle = "#ffe27a";
          ctx.fillRect(x - 9, y - 5, 18, 2);
          ctx.fillRect(x - 2, y - 6, 4, 4);
        } else {
          ctx.fillStyle = "#b87f2c";
          ctx.fillRect(x - 6, y - 11, 12, 13);
          ctx.fillStyle = "#ffe27a";
          ctx.fillRect(x - 4, y - 10, 8, 9);
          ctx.fillStyle = "#7cf5ff";
          ctx.fillRect(x - 2, y - 7, 4, 3);
        }
      }
      ctx.restore();
    }

    /** Đăng ký vùng nguyên tố để kích hoạt Combo Phép Thần–Sói */
    registerSpellZone(kind, x, y, radius, ttl = 8.0, source = "god") {
      this.spellZones.push({ kind, x, y, radius, ttl, source });
      if (this.spellZones.length > 10) this.spellZones.shift();
    }

    findOverlappingSpellZone(kind, x, y, extraRadius = 0) {
      for (let i = this.spellZones.length - 1; i >= 0; i--) {
        const z = this.spellZones[i];
        if (z.kind === kind && z.ttl > 0 && Math.hypot(z.x - x, z.y - y) <= z.radius + extraRadius) {
          return z;
        }
      }
      return null;
    }

    /** Kiểm tra Combo tiềm năng tại tọa độ (dùng cho Vòng Ngắm Phép Thuật) */
    getSpellComboPreview(spell, wx, wy) {
      if (spell === "lightning" && this.findOverlappingSpellZone("rain", wx, wy, 90)) {
        return { label: "⚡ COMBO: BÃO LÔI LAN TRUYỀN!", color: "#ffe880", secondary: "#7cf5ff" };
      }
      if (spell === "meteor" && this.findOverlappingSpellZone("rain", wx, wy, 100)) {
        return { label: "🌋 COMBO: HƠI NÓNG ĐỊA NGỤC!", color: "#ff9c59", secondary: "#7cf5ff" };
      }
      if (spell === "shield" && this.creature && Math.hypot(this.creature.x - wx, this.creature.y - wy) <= 240) {
        const enemiesNear = this.waves.getAliveEnemies().some((e) => Math.hypot(e.x - this.creature.x, e.y - this.creature.y) <= 260);
        if (enemiesNear) {
          return { label: "🛡 COMBO: SÓNG THÁNH CHẤN!", color: "#8ceeff", secondary: "#ffe27a" };
        }
      }
      return null;
    }

    triggerStormChainCombo(x, y, source = "god") {
      this.skyFlash = Math.max(this.skyFlash, 0.4);
      this.triggerShake(13, 0.34);
      this.sfx.thunder();
      this.particles.spawnRuneCircle(x, y, {
        radius: 175,
        color: "#7cf5ff",
        secondary: "#ffe27a",
        duration: 2.6,
        glyphs: 12,
        starPoints: 8,
        speed: 1.55,
      });
      this.particles.spawnRing(x, y, 220, "#ffe27a");
      this.particles.spawnText(x, Math.max(64, y - 82), "⚡ COMBO: BÃO LÔI LAN TRUYỀN!", "#ffe880", 28);

      const targets = this.waves
        .getAliveEnemies()
        .filter((e) => Math.hypot(e.x - x, e.y - y) <= 320)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
        .slice(0, 4);
      for (const en of targets) {
        this.spawnLightningBolt(en.x, en.y);
        const ang = Math.atan2(en.y - y, en.x - x);
        en.takeDamage(78, {
          particles: this.particles,
          sfx: null,
          knockVx: Math.cos(ang) * 190,
          knockVy: Math.sin(ang) * 190,
          stunDuration: 1.4,
          source: "combo",
          village: this.village,
          onKilled: (killed, src) => this.handleEnemyKilled(killed, src),
        });
      }
      this.creature.addUltCharge(18);
      this.creature.pushLog(`⚡ Kích hoạt Combo Bão Lôi Lan Truyền (${source === "wolf" ? "Sói giật Sét trên vùng Mưa" : "Thần & Sói cộng hưởng"})!`);
      this.recordTrialProgress("spell_combo", 1);
      this.recordEndlessBounty("combo", 1);
    }

    triggerRadiantBastionCombo(x, y) {
      const c = this.creature;
      this.triggerShake(10, 0.28);
      this.sfx.growUp();
      this.particles.spawnRuneCircle(c.x, c.y - 6, {
        radius: 195,
        color: "#8ceeff",
        secondary: "#ffe27a",
        duration: 2.5,
        glyphs: 12,
        starPoints: 8,
        speed: 1.35,
      });
      this.particles.spawnRing(c.x, c.y - 10, 235, "#ffe27a");
      this.particles.spawnText(c.x, Math.max(64, c.y - c.drawHeight - 36), "🛡 COMBO: SÓNG THÁNH CHẤN!", "#9be8ff", 28);

      for (const en of this.waves.getAliveEnemies()) {
        const d = Math.hypot(en.x - c.x, en.y - c.y);
        if (d <= 255) {
          const ang = Math.atan2(en.y - c.y, en.x - c.x);
          en.takeDamage(58, {
            particles: this.particles,
            sfx: null,
            knockVx: Math.cos(ang) * 280,
            knockVy: Math.sin(ang) * 280,
            stunDuration: 1.25,
            source: "combo",
            village: this.village,
            onKilled: (killed, src) => this.handleEnemyKilled(killed, src),
          });
        }
      }
      c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.15));
      c.addUltCharge(18);
      this.creature.pushLog("🛡 Kích hoạt Combo Sóng Thánh Chấn bảo vệ đảo!");
      this.recordTrialProgress("spell_combo", 1);
      this.recordEndlessBounty("combo", 1);
    }

    triggerSteamMeteorCombo(x, y) {
      this.triggerShake(14, 0.36);
      this.particles.spawnRuneCircle(x, y, {
        radius: 225,
        color: "#ff8c42",
        secondary: "#7cf5ff",
        duration: 2.5,
        glyphs: 12,
        starPoints: 8,
        speed: 1.4,
      });
      this.particles.spawnRing(x, y, 235, "#9be8ff");
      this.particles.spawnText(x, Math.max(64, y - 78), "🌋 COMBO: HƠI NÓNG ĐỊA NGỤC! (Làm Chậm)", "#ffb370", 27);

      for (const en of this.waves.getAliveEnemies()) {
        if (Math.hypot(en.x - x, en.y - y) <= 235) {
          en.takeDamage(55, {
            particles: this.particles,
            sfx: null,
            slowDuration: 4.8,
            source: "combo",
            village: this.village,
            onKilled: (killed, src) => this.handleEnemyKilled(killed, src),
          });
        }
      }
      this.creature.addUltCharge(18);
      this.creature.pushLog("🌋 Kích hoạt Combo Hơi Nóng Địa Ngục (Mưa + Thiên Thạch)!");
      this.recordTrialProgress("spell_combo", 1);
      this.recordEndlessBounty("combo", 1);
    }

    spawnResource(kind, x, y, growIn = false) {
      const pt =
        x != null && y != null
          ? { x, y }
          : this.island.getRandomWalkablePoint(this.village.buildings, this.altar);
      if (!this.island.isWalkable(pt.x, pt.y, this.village.buildings, this.altar)) return null;
      const res = new Resource({
        id: `${kind}_${Date.now()}_${Math.random()}`,
        kind,
        x: pt.x,
        y: pt.y,
        sprites: this.resourceSprites,
        growScale: growIn ? 0.15 : 1,
      });
      this.resources.push(res);
      return res;
    }

    /** Kiểm tra điểm gieo bụi Lúa cách mọi Kho Lúa (granary) và Đền Thờ (altar) ít nhất 115px */
    isSafeGrainSpot(x, y, minDist = 115) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (this.altar && Math.hypot(x - this.altar.x, y - this.altar.y) < minDist) return false;
      if (this.village && Array.isArray(this.village.buildings)) {
        for (const b of this.village.buildings) {
          if (b && b.alive && b.type === "granary" && Math.hypot(x - b.x, y - b.y) < minDist) {
            return false;
          }
        }
      }
      return true;
    }

    /** Gieo bụi Lúa an toàn (không bao giờ mọc sát chân Kho Lúa/Đền Thờ, ưu tiên vùng Ruộng phía Nam) */
    plantGrainSafely(gx, gy) {
      if (
        gx != null &&
        gy != null &&
        this.island &&
        this.island.isWalkable(gx, gy, this.village.buildings, this.altar) &&
        this.isSafeGrainSpot(gx, gy, 115)
      ) {
        return this.spawnResource("grain", gx, gy, true);
      }
      const safePt = this.findResourceSpawnSpot("grain");
      if (safePt && this.isSafeGrainSpot(safePt.x, safePt.y, 115)) {
        return this.spawnResource("grain", safePt.x, safePt.y, true);
      }
      return null;
    }

    getVisiblePop() {
      return this.villagers ? this.villagers.filter((v) => v && v.alive).length : 0;
    }

    getTotalPop() {
      if (this.village && typeof this.village.getTotalPop === "function") {
        return this.village.getTotalPop(this.villagers);
      }
      return this.getVisiblePop();
    }

    spawnVillagerNear(x, y) {
      const totalCount = this.getTotalPop();
      if (totalCount >= this.village.getMaxPop()) return null;

      // Giữ số dân hiển thị trên bản đồ cố định tối đa 20; dân tăng thêm tự động vào hậu phương
      if (this.getVisiblePop() >= MAX_VISIBLE_VILLAGERS) {
        this.village.reservePop = Math.max(0, Math.floor(this.village.reservePop || 0)) + 1;
        this.particles.spawnRing(x, y, 28, "#ffe28a");
        this.particles.spawnText(
          x,
          y - 24,
          `+1 Dân (Tổng ${this.getTotalPop()}/${this.village.getMaxPop()})`,
          "#ffe28a",
          19
        );
        return { isReserve: true };
      }

      const gender = this.villagers.length % 2 === 0 ? "male" : "female";
      const v = new Villager({
        id: `villager_${Date.now()}_${Math.random()}`,
        gender,
        x,
        y,
        villageSprites: this.villageSprites,
      });
      v.showEmote("★", "#ffe28a", 1.8);
      this.villagers.push(v);
      this.particles.spawnRing(x, y, 28, "#ffe28a");
      return v;
    }

    /** Nếu số dân hiển thị tụt xuống dưới 20 (do bị ăn/hại) mà vẫn còn dân hậu phương -> lập tức bổ sung ra đảo */
    replenishVisibleVillagers() {
      if (!this.village) return;
      let reserve = Math.max(0, Math.floor(this.village.reservePop || 0));
      if (reserve <= 0) return;

      let visible = this.getVisiblePop();
      if (visible >= MAX_VISIBLE_VILLAGERS) return;

      const builtHouses = (this.village.buildings || []).filter(
        (b) => b && b.alive && b.built && b.type === "house"
      );

      while (visible < MAX_VISIBLE_VILLAGERS && reserve > 0) {
        reserve -= 1;
        this.village.reservePop = reserve;
        const anchor =
          builtHouses.length > 0
            ? builtHouses[Math.floor(Math.random() * builtHouses.length)]
            : this.altar;
        const sx = (anchor ? anchor.x : this.island.centerX) + (Math.random() - 0.5) * 36;
        const sy = (anchor ? anchor.y + 22 : this.island.centerY + 40) + (Math.random() - 0.5) * 16;

        // Ưu tiên chọn nghề đang thiếu trên đảo để duy trì dây chuyền sản xuất mượt mà
        const counts = { lumberjack: 0, miner: 0, farmer: 0, worshipper: 0, builder: 0 };
        for (const v of this.villagers) {
          if (v && v.alive && !v.isChild && v.profession && counts[v.profession] !== undefined) {
            counts[v.profession] += 1;
          }
        }
        const needBuild = (this.village.buildings || []).some(
          (b) => b && b.alive && (!b.built || b.hp < b.maxHp)
        );
        let pickedJob = null;
        if (counts.farmer === 0) pickedJob = "farmer";
        else if (counts.lumberjack === 0) pickedJob = "lumberjack";
        else if (counts.miner === 0) pickedJob = "miner";
        else if (needBuild && counts.builder === 0) pickedJob = "builder";
        else if (counts.worshipper === 0) pickedJob = "worshipper";

        const gender = this.villagers.length % 2 === 0 ? "male" : "female";
        const newcomer = new Villager({
          id: `villager_res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          gender,
          x: sx,
          y: sy,
          profession: pickedJob,
          villageSprites: this.villageSprites,
        });
        newcomer.showEmote("★", "#9ef5c8", 1.5);
        this.villagers.push(newcomer);
        this.particles.spawnRing(sx, sy, 24, "#9ef5c8");
        visible += 1;
      }
    }

    /** Dân hậu phương (vượt mốc 20 người hiển thị) vẫn lao động & cầu nguyện theo đúng tỷ lệ nghề nghiệp trên đảo */
    updateReservePopulationWork(dt) {
      const rawReserve = this.village ? Math.max(0, Math.floor(this.village.reservePop || 0)) : 0;
      const militiaTrained = this.militia ? this.militia.length : 0;
      const reserve = Math.max(0, rawReserve - militiaTrained * 2);
      if (reserve <= 0) {
        this.reserveWorkTimer = 0;
        return;
      }
      if (this.reserveToastCooldown > 0) this.reserveToastCooldown -= dt;
      this.reserveWorkTimer += dt;
      if (this.reserveWorkTimer < 4.0) return;
      this.reserveWorkTimer -= 4.0;

      const roleCounts = { lumberjack: 0, miner: 0, farmer: 0, worshipper: 0, builder: 0 };
      let activeWorkers = 0;
      for (const v of this.villagers) {
        if (!v || !v.alive || v.isChild) continue;
        if (v.profession && roleCounts[v.profession] !== undefined) {
          roleCounts[v.profession] += 1;
          activeWorkers += 1;
        }
      }

      const shares =
        activeWorkers > 0
          ? {
              lumberjack: roleCounts.lumberjack / activeWorkers,
              miner: roleCounts.miner / activeWorkers,
              farmer: roleCounts.farmer / activeWorkers,
              worshipper: roleCounts.worshipper / activeWorkers,
              builder: roleCounts.builder / activeWorkers,
            }
          : { lumberjack: 0.25, miner: 0.2, farmer: 0.25, worshipper: 0.2, builder: 0.1 };

      const schoolMult =
        typeof this.village.getSchoolSpeedMult === "function" ? this.village.getSchoolSpeedMult() : 1;
      const grainMult =
        typeof this.village.getGrainMultiplier === "function" ? this.village.getGrainMultiplier() : 1;
      const festMult = this.village.festivalTimer > 0 ? 1.6 : 1;
      const droughtMult = this.weather && this.weather.kind === "drought" ? 0.45 : 1.0;

      const woodGain = Math.round(reserve * shares.lumberjack * 2.1 * schoolMult);
      const stoneGain = Math.round(reserve * shares.miner * 1.45 * schoolMult);
      const grainGain = Math.round(reserve * shares.farmer * 2.2 * schoolMult * grainMult * droughtMult);
      const manaGain = reserve * shares.worshipper * 1.35 * schoolMult * festMult;

      if (woodGain > 0) this.village.addWood(woodGain);
      if (stoneGain > 0) this.village.addStone(stoneGain);
      // Truyền skipMultiplier: true để không nhân đôi hệ số Kho Lương Thực!
      if (grainGain > 0) this.village.addGrain(grainGain, { skipMultiplier: true });
      if (manaGain > 0.05) this.village.addMana(manaGain);

      // Dân hậu phương nghề Thợ Xây hỗ trợ tiến độ xây dựng/sửa chữa công trình
      const builderPower = reserve * shares.builder * 0.032 * schoolMult;
      if (builderPower > 0.005) {
        const unfinished = (this.village.buildings || []).find((b) => b && b.alive && !b.built);
        if (unfinished && typeof unfinished.addProgress === "function") {
          const completed = unfinished.addProgress(builderPower, this.particles, this.sfx);
          if (completed) {
            this.onBuildingCompleted(unfinished);
          }
        } else {
          const damaged = (this.village.buildings || []).find((b) => b && b.alive && b.built && b.hp < b.maxHp);
          if (damaged) {
            damaged.hp = Math.min(damaged.maxHp, damaged.hp + Math.max(2, reserve * shares.builder * 3.5));
          }
        }
      }

      if (this.reserveToastCooldown <= 0 && this.altar && this.particles) {
        this.reserveToastCooldown = 16.0;
        const parts = [];
        if (woodGain >= 1) parts.push(`+${Math.round(woodGain)} Gỗ`);
        if (stoneGain >= 1) parts.push(`+${Math.round(stoneGain)} Đá`);
        if (grainGain >= 1) parts.push(`+${Math.round(grainGain)} Lúa${droughtMult < 1 ? " (Hạn 0.45x)" : ""}`);
        if (manaGain >= 1) parts.push(`+${Math.round(manaGain)}✦`);
        if (parts.length > 0) {
          const militiaNote = militiaTrained > 0 ? ` · ${militiaTrained} dân quân trực chiến` : "";
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 76,
            `🏘 Hậu phương (${reserve} dân${militiaNote}): ${parts.join(" · ")}`,
            "#d7f5c9",
            17
          );
        }
      }
    }

    /* ========================================================================
     * MỤC 1: DÂN QUÂN / LÍNH GÁC LÀNG (MILITIA)
     * ======================================================================== */
    getMaxMilitia() {
      const reserve = this.village ? Math.max(0, Math.floor(this.village.reservePop || 0)) : 0;
      return Math.min(6, Math.floor(reserve / 2));
    }

    spawnSingleMilitia(slotIndex) {
      if (typeof MilitiaUnit !== "function" || !this.waves) return null;
      const towers = (this.village.buildings || []).filter((b) => b && b.alive && b.built && b.type === "tower");
      const anchor = towers.length > 0 ? towers[slotIndex % towers.length] : this.altar;
      const ang = slotIndex * ((Math.PI * 2) / 6) + 0.4;
      const rad = towers.length > 0 ? 58 : 112;
      let mx = anchor.x + Math.cos(ang) * rad;
      let my = anchor.y + Math.sin(ang) * rad * 0.65;
      if (!this.island.isOnLand(mx, my)) {
        mx = this.altar.x + (Math.random() - 0.5) * 90;
        my = this.altar.y + 68;
      }
      const unit = new MilitiaUnit({
        x: mx,
        y: my,
        sprites: this.waves.sprites,
        slotIndex,
      });
      this.militia.push(unit);
      if (this.particles) {
        this.particles.spawnRing(mx, my - 4, 28, "#8ceeff");
      }
      return unit;
    }

    adjustMilitia(delta) {
      const maxM = this.getMaxMilitia();
      if (maxM <= 0) {
        this.sfx.error();
        if (this.particles && this.altar) {
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 86,
            "⚔ Cần >20 dân để lập Dân Quân (mỗi 2 dân hậu phương = 1 Lính Gác, tối đa 6)!",
            "#ffbe78",
            19
          );
        }
        return;
      }
      const prev = this.militiaDesired;
      this.militiaDesired = Math.max(0, Math.min(maxM, this.militiaDesired + delta));
      if (this.militiaDesired === prev) {
        this.sfx.error();
        return;
      }
      this.sfx.pickup();
      if (this.militiaDesired > prev) {
        // Bổ sung ngay khi người chơi bấm [+]
        if (this.militia.length < this.militiaDesired) {
          const u = this.spawnSingleMilitia(this.militia.length);
          if (u && this.particles) {
            this.particles.spawnText(u.x, u.y - 34, "⚔ Dân Quân nhập ngũ!", "#8ceeff", 17);
          }
        }
        this.militiaRespawnTimer = 0;
      } else {
        while (this.militia.length > this.militiaDesired) {
          const removed = this.militia.pop();
          if (removed && this.particles) {
            this.particles.spawnRing(removed.x, removed.y - 4, 22, "#d8f0ff");
          }
        }
      }
      this.syncHUD();
    }

    updateMilitia(dt) {
      const maxM = this.getMaxMilitia();
      // Lần đầu tiên mở khóa mốc Dân Quân (22+ tổng dân): tự chiêu mộ 1 Lính Gác để người chơi thấy ngay
      if (maxM >= 1 && !this._autoMilitiaAnnounced) {
        this._autoMilitiaAnnounced = true;
        if (this.militiaDesired === 0) {
          this.militiaDesired = 1;
          this.militiaRespawnTimer = 0;
          if (this.particles && this.altar) {
            this.particles.spawnRing(this.altar.x, this.altar.y, 110, "#8ceeff");
            this.particles.spawnText(
              this.altar.x,
              this.altar.y - 92,
              "⚔ MỞ KHÓA DÂN QUÂN LÀNG! Dân hậu phương tự lập Đội Tuần Tra (chỉnh +/− ở bảng Nhân Lực)!",
              "#9ef5ff",
              20
            );
          }
          if (this.creature) {
            this.creature.pushLog("⚔ Mở khóa Dân Quân Làng từ dân hậu phương (>20 dân)!");
          }
        }
      }

      if (this.militiaDesired > maxM) {
        this.militiaDesired = maxM;
      }
      while (this.militia.length > this.militiaDesired) {
        this.militia.pop();
      }

      if (this.militia.length < this.militiaDesired) {
        if (this.militiaRespawnTimer > 0) {
          this.militiaRespawnTimer = Math.max(0, this.militiaRespawnTimer - dt);
        }
        if (this.militiaRespawnTimer <= 0) {
          this.spawnSingleMilitia(this.militia.length);
          this.militiaRespawnTimer = this.militia.length < this.militiaDesired ? 2.5 : 0;
        }
      }

      const aliveEnemies = this.waves ? this.waves.getAliveEnemies() : [];
      let hadDeath = false;
      for (const m of this.militia) {
        if (!m || !m.alive) continue;
        m.update(dt, {
          island: this.island,
          village: this.village,
          creature: this.creature,
          enemies: aliveEnemies,
          waveNumber: this.waves ? this.waves.waveNumber : 0,
          particles: this.particles,
          sfx: this.sfx,
          onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
        });
        if (!m.alive) hadDeath = true;
      }
      if (hadDeath) {
        this.militia = this.militia.filter((m) => m && m.alive);
        this.militiaRespawnTimer = Math.max(this.militiaRespawnTimer, 16.0);
      }
    }

    /* ========================================================================
     * MỤC 3: CHUỖI THỜI TIẾT & MÙA VỤ (WEATHER & SEASONS)
     * ======================================================================== */
    getWeatherMeta(kind) {
      const map = {
        sunny: {
          icon: "☀",
          label: "Quang đãng",
          duration: 50,
          color: "#ffe88a",
          tip: "☀ Quang đãng — Thời tiết thuận hòa, mọi công trình hoạt động tối đa.",
        },
        drought: {
          icon: "🏜",
          label: "Mùa hạn",
          duration: 42,
          color: "#ffb457",
          tip: "🏜 Mùa hạn — Lúa mọc chậm 55% & dễ héo. Gọi Phép Mưa để giải hạn (-12s) và nhận +12 Mana!",
        },
        storm: {
          icon: "⛈",
          label: "Bão biển",
          duration: 38,
          color: "#7cf5ff",
          tip: "⛈ Bão biển — Phép Sét +50% sát thương & hoàn 20% Mana! Bến Thuyền tạm nghỉ đánh cá.",
        },
        bloodmoon: {
          icon: "🩸",
          label: "Huyết nguyệt",
          duration: 36,
          color: "#ff6678",
          tip: "🩸 Huyết nguyệt — Quái +35% ST & +25% tốc độ, nhưng hạ quái thưởng thêm 💎 & +50% tỉ lệ rơi đồ!",
        },
      };
      return map[kind] || map.sunny;
    }

    setWeather(kind, announce = true) {
      const meta = this.getWeatherMeta(kind);
      const prevKind = this.weather.kind;
      this.weather.kind = kind;
      this.weather.duration = meta.duration;
      this.weather.timer = meta.duration;
      this.weather.droughtDryTimer = 0;
      this.weather.stormFlashTimer = 6 + Math.random() * 5;
      if (kind !== "sunny") {
        this.weather.lastHarsh = kind;
      }
      if (announce && prevKind !== kind && this.particles && this.altar) {
        this.particles.spawnText(this.altar.x, this.altar.y - 110, meta.tip, meta.color, 21);
        if (kind === "storm") this.sfx.thunder();
        else if (kind === "bloodmoon") this.sfx.warHorn();
        else if (kind === "sunny") this.sfx.pickup();
        if (this.creature) this.creature.pushLog(`${meta.icon} Thời tiết chuyển sang ${meta.label}!`);
      }
      this.syncHUD();
    }

    updateWeatherSystem(dt) {
      if (!this.weather) return;
      if (this.weather.goldenRainTimer > 0) {
        this.weather.goldenRainTimer = Math.max(0, this.weather.goldenRainTimer - dt);
      }

      this.weather.timer -= dt;
      if (this.weather.timer <= 0) {
        if (this.weather.kind !== "sunny") {
          this.setWeather("sunny", true);
        } else {
          const allowBlood = this.waves.waveNumber >= 1 || this.elapsed >= 90;
          const pool = allowBlood ? ["drought", "storm", "bloodmoon"] : ["drought", "storm"];
          const filtered = pool.filter((k) => k !== this.weather.lastHarsh);
          const pickFrom = filtered.length > 0 ? filtered : pool;
          const nextKind = pickFrom[Math.floor(Math.random() * pickFrom.length)];
          this.setWeather(nextKind, true);
        }
      }

      // Mùa hạn: mỗi 10s héo 1 ruộng lúa hoang (nếu còn > 2 ruộng)
      if (this.weather.kind === "drought") {
        this.weather.droughtDryTimer += dt;
        if (this.weather.droughtDryTimer >= 10.0) {
          this.weather.droughtDryTimer = 0;
          const wildGrains = this.resources.filter((r) => r && r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne);
          if (wildGrains.length > 2) {
            const victim = wildGrains[Math.floor(Math.random() * wildGrains.length)];
            victim.alive = false;
            this.particles.spawnRing(victim.x, victim.y - 4, 24, "#e3a44b");
            this.particles.spawnText(victim.x, victim.y - 26, "🏜 Lúa héo vì nắng hạn!", "#ffc178", 16);
          }
        }
      } else if (this.weather.kind === "storm") {
        // Bão biển: chớp sấm xa định kỳ tăng bầu không khí
        this.weather.stormFlashTimer -= dt;
        if (this.weather.stormFlashTimer <= 0) {
          this.weather.stormFlashTimer = 8 + Math.random() * 6;
          this.skyFlash = Math.max(this.skyFlash, 0.12);
        }
      }
    }

    renderWeatherOverlayScreen(ctx) {
      if (!this.weather) return;
      const kind = this.weather.kind;
      const goldRain = this.weather.goldenRainTimer > 0;
      if (kind === "sunny" && !goldRain) return;

      ctx.save();
      const t = this.elapsed;

      if (kind === "drought" && !goldRain) {
        const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        g.addColorStop(0, "rgba(255, 168, 56, 0.14)");
        g.addColorStop(1, "rgba(218, 114, 34, 0.09)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Hạt bụi vàng khô lơ lửng
        ctx.fillStyle = "rgba(255, 224, 146, 0.35)";
        for (let i = 0; i < 24; i++) {
          const px = ((i * 157.3 + t * (26 + (i % 4) * 8)) % (CANVAS_W + 40)) - 20;
          const py = ((i * 93.7 + Math.sin(t * 1.4 + i) * 28) % CANVAS_H + CANVAS_H) % CANVAS_H;
          ctx.fillRect(Math.round(px), Math.round(py), 3, 2);
        }
      } else if (kind === "storm" && !goldRain) {
        ctx.fillStyle = "rgba(14, 34, 56, 0.22)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Mưa chéo sắc nét theo gió bão
        ctx.strokeStyle = "rgba(154, 224, 255, 0.36)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 64; i++) {
          const spd = 560 + (i % 5) * 85;
          const rx = ((i * 173.1 - t * 210) % (CANVAS_W + 120) + (CANVAS_W + 120)) % (CANVAS_W + 120) - 60;
          const ry = ((i * 89.7 + t * spd) % (CANVAS_H + 80)) - 40;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 9, ry + 22);
        }
        ctx.stroke();
      } else if (kind === "bloodmoon" && !goldRain) {
        const rg = ctx.createRadialGradient(
          CANVAS_W * 0.5,
          CANVAS_H * 0.45,
          CANVAS_H * 0.2,
          CANVAS_W * 0.5,
          CANVAS_H * 0.5,
          CANVAS_W * 0.72
        );
        rg.addColorStop(0, "rgba(130, 14, 32, 0.08)");
        rg.addColorStop(1, "rgba(175, 16, 40, 0.30)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Tro đỏ Huyết Nguyệt bay lên
        ctx.fillStyle = "rgba(255, 92, 110, 0.45)";
        for (let i = 0; i < 22; i++) {
          const ex = ((i * 191.3 + Math.sin(t * 1.8 + i) * 34) % CANVAS_W + CANVAS_W) % CANVAS_W;
          const ey = ((CANVAS_H - ((i * 77.9 + t * (34 + (i % 3) * 14)) % (CANVAS_H + 30))) + CANVAS_H) % CANVAS_H;
          ctx.fillRect(Math.round(ex), Math.round(ey), 3, 3);
        }
      }

      // Mưa Vàng Phục Hồi (Đại Lễ Kì Tích Đền Thờ)
      if (goldRain) {
        const gg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        gg.addColorStop(0, "rgba(255, 230, 128, 0.16)");
        gg.addColorStop(1, "rgba(255, 198, 72, 0.08)");
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.strokeStyle = "rgba(255, 236, 138, 0.58)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 52; i++) {
          const spd = 420 + (i % 4) * 70;
          const rx = ((i * 149.7 + t * 40) % (CANVAS_W + 60)) - 30;
          const ry = ((i * 71.3 + t * spd) % (CANVAS_H + 60)) - 30;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + 2, ry + 18);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ========================================================================
     * CHU KỲ 4 MÙA (XUÂN – HẠ – THU – ĐÔNG)
     * ======================================================================== */
    getCurrentSeason() {
      const idx = Number.isFinite(this.seasonIndex) ? ((Math.floor(this.seasonIndex) % SEASONS.length) + SEASONS.length) % SEASONS.length : 0;
      return SEASONS[idx] || SEASONS[0];
    }

    createSeasonParticles() {
      const list = [];
      for (let i = 0; i < 28; i++) {
        list.push({
          x: Math.random() * CANVAS_W,
          y: Math.random() * CANVAS_H,
          size: 2.2 + (i % 4) * 0.9,
          speedY: 16 + (i % 5) * 6.5,
          speedX: 12 + (i % 4) * 5.5,
          phase: Math.random() * Math.PI * 2,
          tone: i % 2,
        });
      }
      return list;
    }

    advanceSeason(announce = true) {
      this.seasonIndex = ((Math.floor(this.seasonIndex || 0) + 1) % SEASONS.length + SEASONS.length) % SEASONS.length;
      this.seasonTimer = SEASON_DURATION;
      const season = this.getCurrentSeason();
      if (this.village) this.village.seasonId = season.id;
      if (this.creature) {
        this.creature._seasonId = season.id;
        this.creature.syncCombatStats(this.village);
      }
      if (announce) {
        if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc && !(this.rivalDuel && this.rivalDuel.state === "challenge")) {
          this.islandEventTitle.textContent = season.bannerTitle;
          this.islandEventDesc.textContent = season.bannerDesc;
          if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
          this.islandEventBanner.classList.remove("has-actions");
          this.islandEventBanner.classList.remove("hidden");
          this.islandEventBannerTimer = 8.5;
        }
        if (this.sfx) {
          if (season.id === "spring") this.sfx.pet();
          else if (season.id === "summer") this.sfx.assignJob();
          else if (season.id === "autumn") this.sfx.fetch();
          else this.sfx.rain();
        }
        if (this.creature) {
          this.creature.pushLog(`${season.bannerTitle} ${season.bannerDesc}`);
        }
      }
      this.syncHUD();
      return season;
    }

    updateSeasonSystem(dt) {
      this.seasonTimer = (Number.isFinite(this.seasonTimer) ? this.seasonTimer : SEASON_DURATION) - dt;
      if (this.seasonTimer <= 0) {
        this.advanceSeason(true);
      }
      const season = this.getCurrentSeason();
      if (this.village) this.village.seasonId = season.id;

      // Cập nhật mảng cố định 28 hạt thời tiết theo mùa (60fps nhẹ trên điện thoại)
      if (!Array.isArray(this._seasonParticles) || this._seasonParticles.length === 0) {
        this._seasonParticles = this.createSeasonParticles();
      }
      const list = this._seasonParticles;
      const w = Math.max(320, CANVAS_W);
      const h = Math.max(240, CANVAS_H);
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.phase += dt * 1.8;
        if (season.id === "spring") {
          p.x += p.speedX * 1.15 * dt;
          p.y += p.speedY * 0.92 * dt;
        } else if (season.id === "summer") {
          p.x += Math.cos(p.phase * 0.6) * 5 * dt;
          p.y -= p.speedY * 0.22 * dt;
        } else if (season.id === "autumn") {
          p.x += (p.speedX * 0.65 + Math.sin(p.phase) * 26) * dt;
          p.y += p.speedY * 0.95 * dt;
        } else {
          p.x += Math.sin(p.phase * 0.7) * 14 * dt;
          p.y += p.speedY * 0.8 * dt;
        }
        if (p.x > w + 16) p.x = -12;
        else if (p.x < -16) p.x = w + 12;
        if (p.y > h + 16) {
          p.y = -10;
          p.x = Math.random() * w;
        } else if (p.y < -16) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
      }
    }

    renderSeasonOverlayScreen(ctx) {
      const season = this.getCurrentSeason();
      const list = this._seasonParticles;
      if (!list || !list.length) return;

      ctx.save();
      if (season.id === "summer") {
        ctx.fillStyle = "rgba(255, 224, 130, 0.035)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else if (season.id === "winter") {
        ctx.fillStyle = "rgba(140, 195, 255, 0.06)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (season.id === "spring") {
          ctx.fillStyle = p.tone === 0 ? "rgba(255, 209, 230, 0.78)" : "rgba(255, 255, 255, 0.72)";
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase) * 0.65 + 0.35);
          ctx.fillRect(-p.size * 0.7, -p.size * 0.4, p.size * 1.4, p.size * 0.8);
          ctx.restore();
        } else if (season.id === "summer") {
          if (i % 2 === 1) continue; // Đốm nắng ấm thưa và dịu mắt
          const alpha = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(p.phase * 1.3));
          ctx.fillStyle = `rgba(255, 233, 168, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else if (season.id === "autumn") {
          ctx.fillStyle = p.tone === 0 ? "rgba(245, 158, 11, 0.8)" : "rgba(234, 88, 12, 0.76)";
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase * 1.2) * 0.9);
          ctx.fillRect(-p.size * 0.8, -p.size * 0.45, p.size * 1.6, p.size * 0.9);
          ctx.restore();
        } else {
          ctx.fillStyle = p.tone === 0 ? "rgba(224, 242, 254, 0.82)" : "rgba(255, 255, 255, 0.74)";
          ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size), Math.round(p.size));
        }
      }
      ctx.restore();
    }

    /* ========================================================================
     * MỤC 4: ĐẠI LỄ KÌ TÍCH ĐỀN THỜ (GRAND TEMPLE MIRACLES)
     * ======================================================================== */
    updateMiracleCooldowns(dt) {
      if (!this.miracleCooldowns) return;
      for (const k of ["storm", "goldRain", "titan"]) {
        if (this.miracleCooldowns[k] > 0) {
          this.miracleCooldowns[k] = Math.max(0, this.miracleCooldowns[k] - dt);
        }
      }
    }

    castGrandStorm() {
      const pop = this.getTotalPop();
      if (pop < 15) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `⚡ Cần 15 Dân để mở Bão Sét Thần Phạt (hiện ${pop}/15)!`, "#ffbe78", 19);
        return;
      }
      if (this.miracleCooldowns.storm > 0) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `⚡ Bão Sét đang hồi (${Math.ceil(this.miracleCooldowns.storm)}s)!`, "#a8d8ff", 18);
        return;
      }
      if (this.village.mana < 75) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, "Thiếu 75 Mana cho Bão Sét Thần Phạt!", "#ff8a75", 19);
        return;
      }

      this.village.mana -= 75;
      this.miracleCooldowns.storm = 35;
      if (this.creature && typeof this.creature.onGodCastSpell === "function") {
        this.creature.onGodCastSpell(this.particles);
      }
      this.sfx.thunder();
      this.sfx.warHorn();
      this.skyFlash = 0.36;
      this.triggerShake(18, 0.48);

      const isStorm = this.weather && this.weather.kind === "storm";
      const power = this.getDivineSpellPower();
      const boltDmg = Math.round((isStorm ? 195 : 130) * power);
      const aliveEnemies = this.waves.getAliveEnemies();

      if (aliveEnemies.length > 0) {
        for (let i = 0; i < 7; i++) {
          const target = aliveEnemies[i % aliveEnemies.length];
          if (!target) continue;
          const bx = target.x + (Math.random() - 0.5) * 28;
          const by = target.y + (Math.random() - 0.5) * 18;
          this.spawnLightningBolt(bx, by);
          this.particles.spawnRuneCircle(bx, by, { radius: 82, color: "#ffe27a", secondary: "#7cf5ff", duration: 1.5, glyphs: 8, starPoints: 6 });
          if (target.alive) {
            const isBoss = Boolean(target.isBossLike && target.isBossLike());
            const pctDmg = Math.round((target.maxHp || 0) * (isBoss ? 0.04 : 0.08));
            const ang = Math.atan2(target.y - this.altar.y, target.x - this.altar.x);
            target.takeDamage(boltDmg + pctDmg, {
              particles: this.particles,
              sfx: i === 0 ? this.sfx : null,
              knockVx: Math.cos(ang) * 170,
              knockVy: Math.sin(ang) * 170,
              stunDuration: 1.6,
              source: "lightning",
              village: this.village,
              onKilled: (en, src) => this.handleEnemyKilled(en, src),
            });
          }
        }
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 108,
          isStorm
            ? `⚡⛈ ĐẠI BÃO SÉT THẦN PHẠT (${boltDmg} ST/tia · +50% BÃO BIỂN)!`
            : `⚡ ĐẠI BÃO SÉT THẦN PHẠT (7 TIA · ${boltDmg} ST/tia)!`,
          "#ffe87a",
          25
        );
        if (this.creature) this.creature.pushLog("⚡ Đền Thờ giáng Đại Bão Sét Thần Phạt càn quét kẻ thù!");
      } else {
        // Đảo bình yên: chuyển hóa sấm sét thành Kim Cương & Trưởng Thành cho Sói!
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          const bx = this.altar.x + Math.cos(ang) * 145;
          const by = this.altar.y + Math.sin(ang) * 88;
          this.spawnLightningBolt(bx, by);
        }
        if (this.creature && this.creature.equipment) {
          this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 18;
        }
        if (this.creature && typeof this.creature.addGrowth === "function") {
          this.creature.addGrowth(3.0, this.particles, this.sfx, { raw: true });
        }
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 108,
          "⚡ BÃO SÉT RÈN THẦN LỰC: +18💎 · +3% Trưởng Thành!",
          "#ffe87a",
          23
        );
        if (this.creature) this.creature.pushLog("⚡ Bão Sét Đền Thờ rèn thần lực (+18💎, +3% Trưởng Thành)!");
      }
      this.syncHUD();
      this.saveProgress();
    }

    castGoldenRain() {
      const pop = this.getTotalPop();
      if (pop < 25) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `🌧 Cần 25 Dân để mở Mưa Vàng Phục Hồi (hiện ${pop}/25)!`, "#ffbe78", 19);
        return;
      }
      if (this.miracleCooldowns.goldRain > 0) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `🌧 Mưa Vàng đang hồi (${Math.ceil(this.miracleCooldowns.goldRain)}s)!`, "#ffe896", 18);
        return;
      }
      if (this.village.mana < 95) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, "Thiếu 95 Mana cho Mưa Vàng Phục Hồi!", "#ff8a75", 19);
        return;
      }

      this.village.mana -= 95;
      this.miracleCooldowns.goldRain = 45;
      if (this.creature && typeof this.creature.onGodCastSpell === "function") {
        this.creature.onGodCastSpell(this.particles);
      }
      this.sfx.rain();
      this.sfx.growUp();
      this.weather.goldenRainTimer = 8.0;

      // Dập tắt Mùa Hạn ngay lập tức!
      if (this.weather.kind === "drought") {
        this.setWeather("sunny", false);
      }

      // Hồi đầy máu toàn bộ Công trình, Dân làng, Dân Quân & Sói Thần
      for (const b of this.village.buildings) {
        if (b && b.alive) b.hp = b.maxHp;
      }
      for (const v of this.villagers) {
        if (v && v.alive) {
          v.hp = v.maxHp || 60;
          v.showEmote("♥", "#ffe87a", 2.2);
        }
      }
      for (const m of this.militia) {
        if (m && m.alive) m.hp = m.maxHp;
      }
      if (this.creature) {
        this.creature.heal(this.creature.maxHp, this.particles);
        this.creature.energy = 100;
        this.creature.shiftAlignment(+12, this.particles, null);
        if (this.creature.equipment) {
          this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 15;
        }
        this.creature.pushLog("🌧 Đại Lễ Mưa Vàng Phục Hồi toàn đảo (+15💎, hồi đầy máu & mọc 6 tài nguyên)!");
      }

      // Sinh sôi 6 tài nguyên quanh đảo
      for (let i = 0; i < 6; i++) {
        const kind = i % 3 === 0 ? "tree" : i % 3 === 1 ? "grain" : "ore";
        const pt = this.findResourceSpawnSpot(kind);
        if (pt) this.spawnResource(kind, pt.x, pt.y, true);
      }
      this.rainMiracles.push(new RainMiracle(this.altar.x, this.altar.y + 40));
      this.particles.spawnRuneCircle(this.altar.x, this.altar.y, {
        radius: 190,
        color: "#ffe87a",
        secondary: "#9ef5c8",
        duration: 3.2,
        glyphs: 12,
        starPoints: 8,
      });
      this.particles.spawnText(
        this.altar.x,
        this.altar.y - 112,
        "🌧✨ MƯA VÀNG PHỤC HỒI! Hồi đầy toàn đảo · +15💎 · +20% Lễ Hội!",
        "#ffe87a",
        24
      );
      if (this.village && typeof this.village.addFestivalBlessing === "function") {
        this.village.addFestivalBlessing(20, {
          creature: this.creature,
          particles: this.particles,
          sfx: this.sfx,
          onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
        });
      }
      // Tự động hoàn thành thỉnh cầu xin mưa nếu đang có
      if (this.activePetition && this.activePetition.kind === "grain_blessing") {
        this.resolveActivePetition("good");
      }
      this.syncHUD();
      this.saveProgress();
    }

    castTitanForm() {
      const c = this.creature;
      if (!c) return;
      const pop = this.getTotalPop();
      if (pop < 35) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `🐺 Cần 35 Dân để mở Hóa Khổng Lồ (hiện ${pop}/35)!`, "#ffbe78", 19);
        return;
      }
      if (this.miracleCooldowns.titan > 0) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, `🐺 Hóa Khổng Lồ đang hồi (${Math.ceil(this.miracleCooldowns.titan)}s)!`, "#f3c4ff", 18);
        return;
      }
      if (this.village.mana < 115) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 88, "Thiếu 115 Mana cho Kì Tích Hóa Khổng Lồ!", "#ff8a75", 19);
        return;
      }

      this.village.mana -= 115;
      this.miracleCooldowns.titan = 55;
      if (typeof c.onGodCastSpell === "function") {
        c.onGodCastSpell(this.particles);
      }
      c.titanTimer = 18.0;
      c.syncGrowthStage(false);
      c.growScale = 1.12;
      c.stunTimer = 0;
      c.stunnedTimer = 0; // Giải ngay trạng thái Kiệt sức 12s
      c.isMoving = false;
      c.syncCombatStats(this.village);
      c.heal(Math.round(c.maxHp * 0.35), this.particles);
      c.ultCharge = Math.min(100, (c.ultCharge || 0) + 25);

      this.sfx.growUp();
      this.sfx.warHorn();
      this.triggerShake(14, 0.42);
      this.particles.spawnRuneCircle(c.x, c.y, {
        radius: 175,
        color: "#ffd966",
        secondary: "#ff7847",
        duration: 2.8,
        glyphs: 12,
        starPoints: 8,
        speed: 1.5,
      });
      this.particles.spawnRing(c.x, c.y - 14, 185, "#ffd966");
      this.particles.spawnText(
        c.x,
        c.y - c.drawHeight - 28,
        "🐺⚡ HÓA KHỔNG LỒ (18s)! +80% ATK · +50% TỐC ĐÁNH · MIỄN CHOÁNG!",
        "#ffe87a",
        25
      );
      c.pushLog("🐺⚡ Kích hoạt Đại Kì Tích Hóa Khổng Lồ (18s: khổng lồ hóa, +80% ATK, miễn choáng)!");
      this.camera.focusOn(c.x, c.y - 40, Math.max(this.camera.fitZoom * 1.25, 0.62));
      this.syncHUD();
      this.saveProgress();
    }

    /* ========================================================================
     * MỤC 5: NHIỆM VỤ THỈNH CẦU TRỰC TIẾP TỪ DÂN LÀNG (VILLAGER PETITIONS)
     * ======================================================================== */
    getPetitionVillager() {
      if (!this.activePetition) return null;
      return this.villagers.find((v) => v && v.alive && v.id === this.activePetition.villagerId) || null;
    }

    spawnVillagerPetition() {
      const adults = this.villagers.filter((v) => v && v.alive && !v.isChild && !v.isHeld && !v.isAirborne);
      if (adults.length === 0) return;
      const v = adults[Math.floor(Math.random() * adults.length)];
      const kinds = ["stranded", "cheer", "grain_blessing", "supply_drop"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];

      let title = "";
      let desc = "";
      let actionLabel = "✨ Thực hiện";
      let evilLabel = "🔥 Ác ý";

      let targetVillager = v;

      if (kind === "stranded") {
        const candidates = adults.filter((a) => !a.profession || a.profession === "worshipper");
        const picked = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : v;
        const aliveBuildings = (this.village && Array.isArray(this.village.buildings) ? this.village.buildings : []).filter(
          (b) => b && b.alive
        );
        const isWildCoastSpot = (sx, sy) => {
          if (!this.island.isOnLand(sx, sy)) return false;
          if (this.altar && Math.hypot(sx - this.altar.x, sy - this.altar.y) < 260) return false;
          for (const b of aliveBuildings) {
            if (Math.hypot(sx - b.x, sy - b.y) < 150) return false;
          }
          return true;
        };
        const rx = this.island.radiusX || this.island.rx || 1160;
        const ry = this.island.radiusY || this.island.ry || 660;
        let foundSpot = null;
        for (let tries = 0; tries < 64; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const rFrac = 0.88 + Math.random() * 0.07;
          const sx = this.island.centerX + Math.cos(ang) * (rx * rFrac);
          const sy = this.island.centerY + Math.sin(ang) * (ry * rFrac);
          if (isWildCoastSpot(sx, sy)) {
            foundSpot = { x: sx, y: sy };
            break;
          }
        }
        if (!foundSpot) {
          outerCoast: for (const rFrac of [0.94, 0.91, 0.88]) {
            for (let i = 0; i < 36; i++) {
              const ang = (Math.PI * 2 * i) / 36;
              const sx = this.island.centerX + Math.cos(ang) * (rx * rFrac);
              const sy = this.island.centerY + Math.sin(ang) * (ry * rFrac);
              if (isWildCoastSpot(sx, sy)) {
                foundSpot = { x: sx, y: sy };
                break outerCoast;
              }
            }
          }
        }
        if (!foundSpot) return;
        picked.x = foundSpot.x;
        picked.y = foundSpot.y;
        picked.isStranded = true;
        picked.isMoving = false;
        picked.carrying = null;
        picked.target = null;
        picked.workTarget = null;
        targetVillager = picked;
        title = `🆘 ${targetVillager.name} bị kẹt ở bãi đá!`;
        desc = "Dân đang mắc kẹt ngoài mép biển! Hãy bế dân về Đền Thờ hoặc cử Sói ra cứu (+18M, +8💎 & +12 Uy Danh).";
        actionLabel = "🐺 Gọi Sói cứu";
        evilLabel = "🔥 Bỏ mặc cướp (+14💎)";
      } else if (kind === "cheer") {
        targetVillager = v;
        title = `💃 ${targetVillager.name} thỉnh cầu Thần Thú cổ vũ!`;
        desc = "Đưa Sói Thần lại gần dân này để múa cổ vũ tinh thần làng (+16M, +6💎, +10% Lễ Hội).";
        actionLabel = "🐺 Gọi Sói tới";
        evilLabel = "🔥 Gầm dọa (+12💎)";
      } else if (kind === "grain_blessing") {
        targetVillager = v;
        title = `🌾 ${targetVillager.name} cầu Mưa tưới ruộng!`;
        desc = "Gọi Phép Mưa gần dân này (hoặc Mưa Vàng) để mùa màng bội thu (+25 Lúa, +8💎, +12 Uy Danh).";
        actionLabel = `☁ Gọi Mưa (${SPELL_COSTS.rain}M)`;
        evilLabel = "🔥 Thu thuế (+35 Lúa)";
      } else {
        targetVillager = v;
        title = `🪵 ${targetVillager.name} xin tiếp tế 30 Gỗ sửa nhà!`;
        desc = "Thả khúc cây gần dân này hoặc bấm Ban 30 Gỗ để nhận +24M, +10💎 & +15 Uy Danh.";
        actionLabel = "✨ Ban 30 Gỗ";
        evilLabel = "🔥 Cưỡng thu (+35 Gỗ)";
      }

      this.activePetition = {
        id: `pet_${Date.now()}`,
        kind,
        villagerId: targetVillager.id,
        villagerName: targetVillager.name,
        title,
        desc,
        actionLabel,
        evilLabel,
        duration: 45,
        timer: 45,
      };
      targetVillager.showEmote("📜", "#ffe27a", 3.0);
      this.sfx.pickup();
      if (this.particles) {
        this.particles.spawnRing(targetVillager.x, targetVillager.y - 6, 46, "#ffe27a");
        this.particles.spawnText(targetVillager.x, targetVillager.y - 34, `📜 ${title}`, "#ffe88a", 18);
      }
      this.syncHUD();
    }

    clearAllStrandedVillagers() {
      if (!Array.isArray(this.villagers)) return;
      for (const vl of this.villagers) {
        if (vl) vl.isStranded = false;
      }
    }

    handlePetitionQuickAction() {
      const pet = this.activePetition;
      if (!pet) return;
      const v = this.getPetitionVillager();
      if (!v) {
        this.clearAllStrandedVillagers();
        this.activePetition = null;
        this.syncHUD();
        return;
      }

      if (pet.kind === "grain_blessing") {
        if (this.village.mana >= SPELL_COSTS.rain) {
          this.castRain(v.x, v.y);
          this.camera.focusOn(v.x, v.y, Math.max(this.camera.fitZoom * 1.45, 0.72));
        } else {
          if (this.sfx) this.sfx.error();
          if (this.particles) this.particles.spawnText(v.x, v.y - 34, `Cần ${SPELL_COSTS.rain} Mana để gọi Mưa!`, "#ff8a75", 18);
        }
        return;
      }

      if (pet.kind === "supply_drop") {
        if (this.village.wood >= 30) {
          this.village.wood = Math.max(0, this.village.wood - 30);
          this.resolveActivePetition("good");
        } else {
          if (this.sfx) this.sfx.error();
          if (this.particles) {
            this.particles.spawnText(v.x, v.y - 34, "Thiếu 30 Gỗ (hoặc bế cây thả cạnh dân)!", "#ffbe78", 18);
          }
        }
        return;
      }

      if (this.creature.isStunned() || this.creature.waveCombatLock) {
        if (this.particles) {
          this.particles.spawnText(this.creature.x, this.creature.y - this.creature.drawHeight - 16, "Sói đang bận chiến đấu/choáng!", "#ff8a75", 21);
        }
        if (this.sfx) this.sfx.error();
        return;
      }

      if (pet.kind === "cheer") {
        if (typeof this.creature.commandPetitionPriority === "function") {
          this.creature.commandPetitionPriority("cheer", v, this.particles, this.sfx);
        } else {
          this.creature.aiState = "ENTERTAIN_VILLAGERS";
          this.creature.targetEntity = v;
          this.creature.targetPoint = null;
        }
        this.camera.focusOn(v.x, v.y, Math.max(this.camera.fitZoom * 1.45, 0.72));
      } else if (pet.kind === "stranded") {
        if (typeof this.creature.commandPetitionPriority === "function") {
          this.creature.commandPetitionPriority("rescue", v, this.particles, this.sfx);
        } else {
          this.creature.commandMoveTo(v.x, v.y, this.particles, this.sfx);
        }
        this.camera.focusOn(v.x, v.y, Math.max(this.camera.fitZoom * 1.45, 0.72));
      }
    }

    checkPetitionRain(x, y) {
      if (!this.activePetition || this.activePetition.kind !== "grain_blessing") return;
      const v = this.getPetitionVillager();
      if (v && Math.hypot(v.x - x, v.y - y) <= 230) {
        this.resolveActivePetition("good");
      }
    }

    resolveActivePetition(mode = "good") {
      const pet = this.activePetition;
      if (!pet) return;
      const v = this.getPetitionVillager();
      this.clearAllStrandedVillagers();
      const px = v ? v.x : this.altar.x;
      const py = v ? v.y : this.altar.y;
      const isGood = mode !== "evil";

      if (isGood) {
        this.sfx.growUp();
        if (pet.kind === "stranded") {
          this.village.addMana(18);
          if (this.creature.equipment) this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 8;
          this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 12;
          this.creature.shiftAlignment(+10, this.particles, null);
          this.particles.spawnText(px, py - 42, "✨ GIẢI CỨU THÀNH CÔNG! +18M · +8💎 · +12 Uy Danh!", "#8ef7c8", 21);
        } else if (pet.kind === "cheer") {
          this.village.addMana(16);
          if (this.creature.equipment) this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 6;
          this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 12;
          this.creature.shiftAlignment(+10, this.particles, null);
          if (typeof this.village.addFestivalBlessing === "function") {
            this.village.addFestivalBlessing(10, {
              creature: this.creature,
              particles: this.particles,
              sfx: null,
              onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
            });
          }
          this.particles.spawnText(px, py - 42, "💃 DÂN LÀNG HÂN HOAN! +16M · +6💎 · +10% Lễ Hội!", "#8ef7c8", 21);
        } else if (pet.kind === "grain_blessing") {
          this.village.addMana(15);
          this.village.addGrain(25);
          if (this.creature.equipment) this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 8;
          this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 12;
          this.creature.shiftAlignment(+10, this.particles, null);
          this.particles.spawnText(px, py - 42, "🌾 MÙA MÀNG BỘI THU! +25 Lúa · +15M · +8💎!", "#8ef7c8", 21);
        } else {
          this.village.addMana(24);
          if (this.creature.equipment) this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 10;
          this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 15;
          this.creature.shiftAlignment(+12, this.particles, null);
          this.particles.spawnText(px, py - 42, "🪵 DÂN CẢM TẠ! +24M · +10💎 · +15 Uy Danh!", "#8ef7c8", 21);
        }
        // Nâng thưởng Thỉnh Cầu Dân Làng (lối chơi hòa bình): +1.5% Trưởng Thành, +10 Kim Cương & 25% rớt Ấn Ký Thường/Hiếm
        if (this.creature) {
          this.creature.addGrowth(1.5, this.particles, null, { raw: true });
          if (this.creature.equipment) {
            this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 10;
            if (Math.random() < 0.25 && typeof this.creature.equipment.createItem === "function" && LootDrop) {
              const petRarity = Math.random() < 0.45 ? "rare" : "common";
              const petArtifact = this.creature.equipment.createItem({ rarity: petRarity });
              if (petArtifact) {
                this.lootDrops.push(new LootDrop({ item: petArtifact, x: px + 24, y: py + 14 }));
                this.particles.spawnText(
                  px,
                  py - 68,
                  `🎁 Dân làng dâng tặng Ấn Ký ${petRarity === "rare" ? "Hiếm" : "Thường"}!`,
                  "#ffd86b",
                  20
                );
              }
            }
          }
        }
        this.particles.spawnText(px, py - 18, "✨ Thưởng Hòa Bình: +1.5% Lớn · +10💎", "#9be8ff", 19);
        if (v) v.showEmote("♥", "#8ef7c8", 2.4);
        this.particles.spawnRing(px, py - 6, 74, "#8ef7c8");
        if (this.creature) this.creature.pushLog(`📜 Đáp ứng thỉnh cầu của ${pet.villagerName} (+1.5% Lớn, +10💎)!`);
        this.checkImpressivenessMilestones();
      } else {
        this.sfx.slap();
        const diam = pet.kind === "stranded" ? 14 : 12;
        if (this.creature.equipment) this.creature.equipment.essence = (this.creature.equipment.essence || 0) + diam;
        if (pet.kind === "grain_blessing") this.village.addGrain(35);
        if (pet.kind === "supply_drop") this.village.addWood(35);
        this.creature.shiftAlignment(-12, this.particles, null);
        if (v) {
          v.showEmote("!", "#ff6647", 2.4);
          if (pet.kind === "stranded") {
            v.x = this.altar.x + (Math.random() - 0.5) * 90;
            v.y = this.altar.y + 85;
          }
        }
        this.particles.spawnRing(px, py - 6, 68, "#ff6647");
        this.particles.spawnText(px, py - 42, `🔥 CƯỠNG THU ÁC Ý! +${diam}💎 · −12 Thiện Ác`, "#ff8a75", 21);
        if (this.creature) this.creature.pushLog(`🔥 Cưỡng thu thỉnh cầu của ${pet.villagerName} (+${diam}💎, Ác)!`);
      }

      this.activePetition = null;
      this.petitionCooldown = 42 + Math.random() * 14;
      this.recordEndlessBounty("petition", 1);
      this.syncHUD();
      this.saveProgress();
    }

    /** Bộ Điều Phối Nhịp Chơi (Pacing Director): kiểm tra đảo có đang giao tranh căng thẳng hay không */
    isCombatBusy() {
      if (!this.waves) return false;
      if (this.waves.state === "ACTIVE" || this.waves.state === "WARNING") return true;
      return this.waves.getAliveEnemies().length > 0;
    }

    /** Chặn & đóng băng các bảng Thỉnh Ý / Thỉnh Cầu / Đạo Đức khi đang giao tranh */
    isCombatPopupBlocked() {
      if (this.isCombatBusy()) return true;
      if (this.creature && this.creature.waveCombatLock) return true;
      if (this.kraken && (this.kraken.active || this.kraken.alive)) return true;
      if (this.rivalDuel && (this.rivalDuel.state === "active" || this.rivalDuel.state === "challenge")) return true;
      return false;
    }

    updateVillagerPetitions(dt) {
      if (this.activePetition) {
        const pet = this.activePetition;
        const v = this.getPetitionVillager();
        if (!v) {
          this.clearAllStrandedVillagers();
          this.activePetition = null;
          this.petitionCooldown = 35;
          this.syncHUD();
          return;
        }

        // Tạm dừng đếm ngược Thỉnh Cầu khi đang có giao tranh để người chơi không bị hụt
        if (!this.isCombatPopupBlocked()) {
          pet.timer -= dt;
        }
        if (pet.timer <= 0) {
          this.clearAllStrandedVillagers();
          this.particles.spawnText(v.x, v.y - 34, `📜 ${pet.villagerName} đã tự thoát hiểm`, "#c8d8e6", 17);
          this.activePetition = null;
          this.petitionCooldown = 40 + Math.random() * 12;
          this.syncHUD();
          return;
        }

        // Kiểm tra điều kiện hoàn thành tự động ngay trên bản đồ
        if (pet.kind === "stranded") {
          const nearAltar = !v.isHeld && !v.isAirborne && Math.hypot(v.x - this.altar.x, v.y - this.altar.y) <= 180;
          const nearWolf = Math.hypot(v.x - this.creature.x, v.y - this.creature.y) <= 110;
          if (nearAltar || nearWolf) {
            if (nearWolf && this.creature) {
              this.creature.playActionAnim("wolf_happy_pet", 0.7);
              v.x = this.altar.x + (Math.random() - 0.5) * 80;
              v.y = this.altar.y + 70;
            }
            v.isStranded = false;
            this.resolveActivePetition("good");
          }
        } else if (pet.kind === "cheer") {
          if (Math.hypot(v.x - this.creature.x, v.y - this.creature.y) <= 155) {
            this.resolveActivePetition("good");
          }
        } else if (pet.kind === "supply_drop") {
          const nowMs = performance.now();
          const droppedRes = this.resources.find(
            (r) =>
              r &&
              r.alive &&
              (r.kind === "tree" || r.kind === "ore") &&
              !r.isHeld &&
              !r.isAirborne &&
              r.handDroppedAt &&
              nowMs - r.handDroppedAt <= 6000 &&
              Math.hypot(r.x - v.x, r.y - v.y) <= 115
          );
          if (droppedRes) {
            droppedRes.alive = false;
            this.resolveActivePetition("good");
          }
        }
      } else {
        // Pacing Director: không thả Thỉnh Cầu mới chồng lên Đợt Quái, Boss, Sự Kiện Đạo Đức hoặc 20s nghỉ hồi phục
        if (this.activeMoralEvent || this.isCombatPopupBlocked() || this.postWaveSafeTimer > 0) return;
        this.petitionCooldown -= dt;
        if (this.petitionCooldown <= 0) {
          this.spawnVillagerPetition();
          if (!this.activePetition) this.petitionCooldown = 25;
        }
      }
    }

    renderPetitionBubblesWorld(ctx) {
      if (!this.activePetition) return;
      const v = this.getPetitionVillager();
      if (!v) return;
      const bob = Math.sin(this.elapsed * 5.2) * 4;
      const bx = Math.round(v.x);
      const by = Math.round(v.y - v.z - (v.drawHeight || 22) - 24 + bob);

      ctx.save();
      // Vòng sáng vàng dưới chân dân thỉnh cầu
      const rPulse = 18 + Math.sin(this.elapsed * 6) * 4;
      ctx.strokeStyle = "rgba(255, 226, 122, 0.88)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(Math.round(v.x), Math.round(v.y - 2), rPulse, rPulse * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Bong bóng cuộn giấy trên đầu
      const ico =
        this.activePetition.kind === "stranded"
          ? "🆘"
          : this.activePetition.kind === "cheer"
            ? "💃"
            : this.activePetition.kind === "grain_blessing"
              ? "🌾"
              : "🪵";
      ctx.fillStyle = "rgba(26, 20, 12, 0.92)";
      ctx.strokeStyle = "#ffe27a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe88a";
      ctx.fillText(ico, bx, by + 1);
      ctx.restore();
    }

    /** Đồng bộ UI cho 5 hệ thống mở rộng (Thời tiết, Dân Quân, Đại Kì Tích, Thỉnh Cầu) */
    syncExpansionHUD() {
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

      // 1b. Nhãn Chu kỳ 4 Mùa (#seasonBadge)
      if (this.seasonBadge) {
        const season = this.getCurrentSeason();
        const remSec = Math.ceil(Math.max(0, Number.isFinite(this.seasonTimer) ? this.seasonTimer : SEASON_DURATION));
        const label = `${season.icon} ${season.shortName}`;
        if (this.seasonBadge.textContent !== label) this.seasonBadge.textContent = label;
        this.seasonBadge.classList.toggle("is-spring", season.id === "spring");
        this.seasonBadge.classList.toggle("is-summer", season.id === "summer");
        this.seasonBadge.classList.toggle("is-autumn", season.id === "autumn");
        this.seasonBadge.classList.toggle("is-winter", season.id === "winter");
        this.seasonBadge.title = `${season.tip} · Còn ${remSec}s`;
        if (this.tagSeason && this.tagSeason.textContent !== season.icon) {
          this.tagSeason.textContent = season.icon;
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

      // 3. Đại Lễ Kì Tích Đền Thờ
      const syncMiracleBtn = (btn, metaEl, reqPop, cost, cdKey, baseMeta) => {
        if (!btn) return;
        const cd = this.miracleCooldowns ? this.miracleCooldowns[cdKey] || 0 : 0;
        const locked = totalPop < reqPop;
        const noMana = mana < cost;
        btn.classList.toggle("is-locked", locked);
        btn.classList.toggle("is-dim", locked || cd > 0 || noMana);
        if (metaEl) {
          if (locked) metaEl.textContent = `🔒 ${reqPop} Dân (${totalPop}/${reqPop})`;
          else if (cd > 0) metaEl.textContent = `⏳ ${Math.ceil(cd)}s`;
          else metaEl.textContent = baseMeta;
        }
      };
      syncMiracleBtn(this.btnMiracleStorm, this.miracleStormMeta, 15, 75, "storm", "75M");
      syncMiracleBtn(this.btnMiracleGoldRain, this.miracleGoldMeta, 25, 95, "goldRain", "95M");
      syncMiracleBtn(
        this.btnMiracleTitan,
        this.miracleTitanMeta,
        35,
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
            this.combatTacticsText.textContent = compact
              ? "☁+⚡ Bão Sét · ☁+☄ Hơi Nóng · 🛡+🌟 Thánh"
              : "✦ Combo: ☁+⚡ Bão Sét · ☁+☄ Hơi Nóng · 🛡+🌟 Thánh Vệ · Ném Yêu Tinh xuống biển +12M";
          } else {
            this.combatTacticsText.textContent = compact
              ? `🕊 Hồi phục an toàn (${Math.ceil(this.postWaveSafeTimer)}s)`
              : `🕊 Thời gian hồi phục an toàn (${Math.ceil(this.postWaveSafeTimer)}s): Xây dựng, Thỉnh Ý & Dạy Phép`;
          }
        }
      }
    }

    assignDiscipleByProximity(villager) {
      if (!villager || villager.entityType !== "villager" || !villager.alive || villager.isChild) return;

      const JOB_SWITCH_TEXT = {
        lumberjack: "🪓 Chuyển sang Chặt Gỗ!",
        miner: "⛏ Chuyển sang Đào Đá!",
        farmer: "🌾 Chuyển sang Làm Ruộng!",
        worshipper: "🙏 Chuyển sang Cầu Nguyện!",
        builder: "🔨 Chuyển sang Xây Dựng!",
      };
      const applyJob = (job) => {
        villager.setProfession(job, this.particles, this.sfx, { customText: JOB_SWITCH_TEXT[job] });
        if (this.workforceAuto) this.setWorkforceAuto(false, true);
        if (job === "lumberjack" || job === "miner") {
          this.advanceTutorialStep(1);
        }
        this.syncHUD();
      };

      // 1. Gần công trình đang xây dở hoặc bị hư hại -> Thợ Xây
      for (const b of this.village.buildings) {
        if (b.alive && (!b.built || b.hp < b.maxHp) && Math.hypot(b.x - villager.x, b.y - villager.y) <= 105) {
          applyJob("builder");
          return;
        }
      }

      // 2. Gần Đền Thờ -> Tín Đồ Cầu Nguyện
      if (this.altar && Math.hypot(this.altar.x - villager.x, this.altar.y - villager.y) <= 135) {
        applyJob("worshipper");
        return;
      }

      // 3. Gần Kho Lúa -> Nông Dân
      for (const b of this.village.buildings) {
        if (b.alive && b.built && b.type === "granary" && Math.hypot(b.x - villager.x, b.y - villager.y) <= 105) {
          applyJob("farmer");
          return;
        }
      }

      // 4. Gần Cây / Vỉa Đá / Ruộng Lúa
      let nearestTree = null;
      let treeDist = 95;
      let nearestOre = null;
      let oreDist = 95;
      let nearestGrain = null;
      let grainDist = 95;

      for (const r of this.resources) {
        if (!r.alive || r.isHeld || r.isAirborne) continue;
        const d = Math.hypot(r.x - villager.x, r.y - villager.y);
        if (r.kind === "tree" && d < treeDist) {
          treeDist = d;
          nearestTree = r;
        } else if (r.kind === "ore" && d < oreDist) {
          oreDist = d;
          nearestOre = r;
        } else if (r.kind === "grain" && d < grainDist) {
          grainDist = d;
          nearestGrain = r;
        }
      }

      const candidates = [
        nearestTree ? { job: "lumberjack", d: treeDist } : null,
        nearestOre ? { job: "miner", d: oreDist } : null,
        nearestGrain ? { job: "farmer", d: grainDist } : null,
      ].filter(Boolean);

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.d - b.d);
        applyJob(candidates[0].job);
        return;
      }

      // 5. Thả dân thẳng vào phân khu tài nguyên (rừng / mỏ / đồng ruộng) -> tự nhận nghề khu đó!
      const zone = this.island && typeof this.island.getZoneAt === "function" ? this.island.getZoneAt(villager.x, villager.y) : null;
      if (zone === "mine") applyJob("miner");
      else if (zone === "forest") applyJob("lumberjack");
      else if (zone === "farm") applyJob("farmer");
    }

    onBuildingCompleted(bld) {
      if (bld.type === "house") {
        this.spawnVillagerNear(bld.x, bld.y + 18);
      } else if (bld.type === "granary") {
        // Gieo lúa mới ở vùng Ruộng phía Nam (cách Kho Lúa & Đền Thờ >= 115px) để dân không đứng 1 chỗ gặt vô hạn
        this.plantGrainSafely(null, null);
        this.plantGrainSafely(null, null);
      } else if (bld.type === "market") {
        this.particles.spawnRing(bld.x, bld.y - 10, 105, "#ffe27a");
        this.particles.spawnText(bld.x, bld.y - bld.h - 12, "🏪 CHỢ MỞ CỬA! TẠO KIM CƯƠNG ĐỊNH KỲ!", "#ffe27a", 23);
        this.creature.pushLog("🏪 Chợ Đảo hoàn thành: giao thương tạo Kim Cương định kỳ!");
      } else if (bld.type === "school") {
        this.particles.spawnRing(bld.x, bld.y - 10, 110, "#9ee8ff");
        this.particles.spawnText(bld.x, bld.y - bld.h - 12, "🏫 TRƯỜNG HỌC! +TỐC ĐỘ DÂN & HỌC PHÉP!", "#9ee8ff", 23);
        this.creature.pushLog("🏫 Trường Học hoàn thành: tăng tốc độ dân & Sói học phép nhanh hơn!");
      } else if (bld.type === "tower") {
        this.particles.spawnRing(bld.x, bld.y - 10, 95, "#7cf5ff");
        this.particles.spawnText(bld.x, bld.y - bld.h - 10, "THÁP CANH SẴN SÀNG BẮN!", "#aefaff", 22);
      } else if (bld.type === "shrine") {
        this.creature.syncCombatStats(this.village);
        this.particles.spawnRing(bld.x, bld.y - 12, 120, "#c79eff");
        this.particles.spawnText(bld.x, bld.y - bld.h - 12, "SÓI THẦN +60 HP · +12 ATK!", "#d9b8ff", 24);
        this.creature.pushLog("Đài Chiến Thần hoàn thành: Sói Thần nhận +60 HP & +12 ATK!");
      } else if (bld.type === "dock") {
        this.particles.spawnRing(bld.x, bld.y - 10, 110, "#66e8ff");
        this.particles.spawnText(bld.x, bld.y - bld.h - 12, "⛵ BẾN THUYỀN MỞ CỬA! RA KHƠI ĐÁNH CÁ & SĂN RƯƠNG!", "#8ceeff", 22);
        this.creature.pushLog("⛵ Bến Thuyền hoàn thành: tự ra khơi đánh cá tăng Lương Thực & tăng Rương Kho Báu trôi dạt!");
      } else if (bld.type === "wonder") {
        this.creature.shiftAlignment(+18, this.particles, this.sfx);
        this.triggerShake(6, 0.22);
      }
      if (this.village && typeof this.village.addFestivalBlessing === "function") {
        this.village.addFestivalBlessing(12, {
          creature: this.creature,
          particles: this.particles,
          sfx: this.sfx,
          onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
        });
      }
      this.syncAutoTrials();
      this.saveProgress();
      this.syncHUD();
    }

    castRain(x, y) {
      if (!this.checkSpellCooldown("rain", x, y)) return false;
      if (!this.village.spendManaForSpell("rain", x, y, this.particles, this.sfx)) return false;
      this.spellCooldowns.rain = SPELL_COOLDOWNS.rain;
      if (this.creature && typeof this.creature.onGodCastSpell === "function") {
        this.creature.onGodCastSpell(this.particles);
      }

      this.sfx.rain();
      this.creature.shiftAlignment(+14, this.particles, this.sfx);
      const observed = this.creature.observePlayerSpell("rain", x, y, {
        particles: this.particles,
        sfx: this.sfx,
        village: this.village,
      });
      if (!observed) {
        this.creature.observePlayerAction("rain", this.particles);
      }
      this.rainMiracles.push(new RainMiracle(x, y));
      this._tutorialRainRecentTimer = 18.0;
      this.registerSpellZone("rain", x, y, 165, 8.5, "god");
      this.particles.spawnRuneCircle(x, y, { radius: 118, color: "#7cf5ff", secondary: "#d4fcff", duration: 2.5, glyphs: 10, starPoints: 6 });
      this.particles.spawnRing(x, y, 120, "#72e8f7");
      this.particles.spawnText(x, Math.max(60, y - 64), `PHÉP MƯA (-${SPELL_COSTS.rain} Mana)`, "#7cf5ff", 26);

      for (const v of this.villagers) {
        if (v.alive && Math.hypot(v.x - x, v.y - y) < 160) {
          v.showEmote("♥", "#8ef7c8", 1.8);
        }
      }

      // Gắn trạng thái ƯỚT (8s) lên quái trong vùng Mưa để cộng hưởng Sét 1.5x & Sét Lan
      let soakedCount = 0;
      for (const e of this.waves.getAliveEnemies()) {
        if (e.alive && Math.hypot(e.x - x, e.y - y) <= 165) {
          e.wetTimer = Math.max(e.wetTimer || 0, 8.0);
          soakedCount += 1;
          this.particles.spawnBurst(e.x, e.y - (e.drawHeight || 28) * 0.45, 6, ["#7cf5ff", "#c4faff", "#ffffff"], 52);
        }
      }
      if (soakedCount > 0) {
        this.particles.spawnText(x, Math.max(76, y - 40), `💧 ƯỚT (${soakedCount} quái · Sét x1.5 & Lan!)`, "#7cf5ff", 19);
      }

      // Mục 3: Phép Mưa giải hạn trong Mùa Hạn (-12s thời gian hạn & +12 Mana + mọc thêm cây/lúa!)
      if (this.weather && this.weather.kind === "drought") {
        this.weather.timer = Math.max(0, this.weather.timer - 12);
        this.village.addMana(12);
        this.sproutUnderRain(x, y, 130);
        if (this.weather.timer <= 0) {
          this.setWeather("sunny", false);
          this.particles.spawnText(x, Math.max(84, y - 92), "💧 MƯA GIẢI HẠN THÀNH CÔNG! (+12 Mana)", "#8ef7c8", 22);
        } else {
          this.particles.spawnText(x, Math.max(84, y - 92), "💧 Mưa làm dịu nắng hạn (−12s · +12 Mana)", "#8ceeff", 19);
        }
      }
      // Mục 5: Kiểm tra thỉnh cầu xin mưa tưới ruộng
      this.checkPetitionRain(x, y);

      if (this.altar && Math.hypot(this.altar.x - x, this.altar.y - y) <= 220 && this.altar.hp < this.altar.maxHp) {
        const healedAltar = this.altar.repair(45, this.particles);
        if (healedAltar > 0) {
          this.particles.spawnText(this.altar.x, this.altar.y - 82, `⛩ Mưa Thánh sửa Đền +${healedAltar} HP`, "#8ef7c8", 18);
        }
      }

      // Tái tạo trực quan: hồi sinh lượng tài nguyên trên các ô Lúa/Cây trong vùng mưa + mọc 1 Cây non & 1 Bụi Lúa mới (nếu chưa chạm trần)
      let refreshedCount = 0;
      for (const r of this.resources) {
        if (!r.alive || r.isHeld || r.isAirborne) continue;
        if ((r.kind === "grain" || r.kind === "tree") && Math.hypot(r.x - x, r.y - y) <= 165) {
          r.growScale = Math.min(1, Math.max(r.growScale || 0.7, 0.9) + 0.15);
          if (r.kind === "tree") {
            r.chopHp = Math.min(5, (r.chopHp || 4) + 2);
          }
          r.shakeTimer = 0.22;
          refreshedCount += 1;
          for (let i = 0; i < 4; i++) {
            this.particles.spawn(r.x + (Math.random() - 0.5) * 20, r.y - 10, {
              vx: (Math.random() - 0.5) * 26,
              vy: -28 - Math.random() * 24,
              size: 4,
              color: r.kind === "tree" ? "#7df08d" : "#b8ff8a",
              life: 0.65,
            });
          }
        }
      }

      const caps = this.getDynamicResourceCaps();
      let spawnedTree = false;
      let spawnedGrain = false;
      const spawnRainNode = (kind) => {
        const curCount = this.resources.filter((r) => r.alive && r.kind === kind).length;
        if (curCount >= caps[kind]) return false;
        for (let tries = 0; tries < 16; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 18 + Math.random() * 115;
          const gx = x + Math.cos(ang) * dist;
          const gy = y + Math.sin(ang) * dist * 0.68;
          if (!this.island.isWalkable(gx, gy, this.village.buildings, this.altar)) continue;
          const created = this.spawnResource(kind, gx, gy, true);
          if (created) {
            for (let i = 0; i < 7; i++) {
              this.particles.spawn(gx + (Math.random() - 0.5) * 20, gy - 8, {
                vx: (Math.random() - 0.5) * 32,
                vy: -30 - Math.random() * 28,
                size: 4,
                color: kind === "tree" ? "#68f08a" : "#c8ff8c",
                life: 0.65,
              });
            }
            return true;
          }
        }
        return false;
      };
      spawnedTree = spawnRainNode("tree");
      spawnedGrain = spawnRainNode("grain");
      if (spawnedTree || spawnedGrain || refreshedCount > 0) {
        const parts = [];
        if (spawnedTree) parts.push("+1 Cây non");
        if (spawnedGrain) parts.push("+1 Bụi Lúa");
        if (refreshedCount > 0) parts.push(`hồi ${refreshedCount} ô xanh`);
        this.particles.spawnText(x, Math.max(90, y - 16), `🌱 Mưa tái sinh: ${parts.join(" · ")}`, "#8ef7a8", 18);
      }

      this.syncHUD();
    }

    /** Sói Thần tự thi triển Phép Mưa sau khi đã học thuộc 100% (không tốn Mana người chơi) */
    executeWolfRain(x, y) {
      const eq = this.creature.equipStats || {};
      const radMult = 1 + (eq.spellRadius || 0) / 100;
      const radius = Math.round(135 * radMult);
      this.rainMiracles.push(new RainMiracle(x, y));
      this.registerSpellZone("rain", x, y, Math.max(155, radius), 8.5, "wolf");
      this.particles.spawnRuneCircle(x, y, { radius: Math.round(radius * 0.92), color: "#7cf5ff", secondary: "#ffe27a", duration: 2.6, glyphs: 10, starPoints: 6 });
      this.particles.spawnRing(x, y, radius, "#72e8f7");
      this.sproutUnderRain(x, y, radius);
      this.sproutUnderRain(x, y, radius);
      this.village.addMana(12);
      for (const v of this.villagers) {
        if (v.alive && Math.hypot(v.x - x, v.y - y) < 180) {
          v.showEmote("♥", "#8ef7c8", 1.8);
        }
      }

      // Phép Mưa Thánh luôn hồi phục sinh lực cho Sói Thần (+42 HP cơ bản, tăng thêm theo Uy lực Phép & Ấn Mưa Thánh)
      const baseRainHeal = eq.affixes && eq.affixes.has("rain_heal") ? 65 : 42;
      this.creature.heal(Math.round(baseRainHeal * (1 + (eq.spellPower || 0) / 100)), this.particles);

      // Trong giao chiến: Mưa Thánh đẩy nhẹ & làm chậm quái vật xung quanh (mạnh hơn khi đủ Bộ Hải Thần 4 món)
      const wavePushRad = eq.hasOcean4 ? radius + 45 : radius;
      if (eq.hasOcean4) this.particles.spawnRing(x, y, wavePushRad, "#72e8f7");
      for (const e of this.getAllCombatEnemies()) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= wavePushRad) {
          e.wetTimer = Math.max(e.wetTimer || 0, 8.0);
          const ang = Math.atan2(e.y - y, e.x - x);
          const dmg = eq.hasOcean4 ? Math.round(32 * (1 + (eq.spellPower || 0) / 100)) : 12;
          e.takeDamage(dmg, {
            particles: this.particles,
            sfx: null,
            knockVx: Math.cos(ang) * (eq.hasOcean4 ? 260 : 120),
            knockVy: Math.sin(ang) * (eq.hasOcean4 ? 260 : 120),
            stunDuration: eq.hasOcean4 ? 1.2 : 0.55,
            source: "wolf",
            village: this.village,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
        }
      }
      this.syncHUD();
    }

    /** Sói Thần tự thi triển Phép Sét sau khi đã học thuộc 100% (đánh kẻ địch hoặc công trình khi giận dữ) */
    executeWolfLightning(x, y) {
      const eq = this.creature.equipStats || {};
      const powerMult = 1 + (eq.spellPower || 0) / 100;
      const radMult = 1 + (eq.spellRadius || 0) / 100;
      const radius = Math.round(118 * radMult);
      const dmg = Math.round(85 * powerMult);

      this.skyFlash = 0.22;
      this.triggerShake(10, 0.26);
      this.spawnLightningBolt(x, y);
      this.particles.spawnRuneCircle(x, y, { radius: Math.round(radius * 0.88), color: "#ffe27a", secondary: "#8cf4ff", duration: 1.9, glyphs: 10, starPoints: 8, speed: 1.35 });
      if (this.island.isOnLand(x, y)) this.island.addScorch(x, y);

      let hitEnemy = false;
      const allAlive = this.getAllCombatEnemies();
      for (const e of allAlive) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - x, e.y - y) <= radius) {
          hitEnemy = true;
          const ang = Math.atan2(e.y - y, e.x - x);
          e.takeDamage(dmg, {
            particles: this.particles,
            sfx: this.sfx,
            knockVx: Math.cos(ang) * 185,
            knockVy: Math.sin(ang) * 185,
            stunDuration: 1.0,
            source: "wolf",
            village: this.village,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
        }
      }

      // Hiệu ứng Thần Ấn Sét Lan hoặc Bộ Hải Thần 4 món: giáng tia sét phụ vào kẻ địch lân cận
      const chainCount = (eq.hasOcean4 ? 1 : 0) + (eq.affixes && eq.affixes.has("lightning_chain") ? 2 : 0);
      if (chainCount > 0) {
        const extraTargets = allAlive
          .filter((e) => e.alive && Math.hypot(e.x - x, e.y - y) > radius && Math.hypot(e.x - x, e.y - y) <= 320)
          .slice(0, chainCount);
        for (const et of extraTargets) {
          this.spawnLightningBolt(et.x, et.y);
          et.takeDamage(Math.round(dmg * 0.68), {
            particles: this.particles,
            sfx: null,
            stunDuration: 0.7,
            source: "wolf",
            village: this.village,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
        }
      }

      if (!hitEnemy) {
        const bld = this.village.buildings.find((b) => b.alive && Math.hypot(b.x - x, b.y - y) <= 105);
        if (bld) {
          bld.takeDamage(45, this.particles, this.sfx);
        }
      }

      for (const v of this.villagers) {
        if (v.alive && Math.hypot(v.x - x, v.y - y) <= 165) {
          v.showEmote("!", "#ff5c47", 1.8);
        }
      }
      const rainZone = this.findOverlappingSpellZone("rain", x, y, 95);
      if (rainZone) {
        rainZone.ttl = 0;
        this.triggerStormChainCombo(x, y, "wolf");
      }
      this.syncHUD();
    }

    /** Rơi trang bị & phần thưởng từ Quái Vật Biển / Thần Thú Địch / Hải Quái Ăn Thịt khi bị tiêu diệt */
    handleEnemyKilled(enemy, source) {
      if (!enemy || !this.creature || !this.creature.equipment) return;
      if (enemy.isDuelBoss) {
        this.finishRivalDuel("win");
        return;
      }
      const isBossLike = typeof enemy.isBossLike === "function" ? enemy.isBossLike() : enemy.kind === "boss";
      this.recordEnemyKilled();
      this.recordTrialProgress("defeat_sea", isBossLike ? 5 : 1);
      this.recordEndlessBounty("hunt", isBossLike ? 5 : 1);
      if (isBossLike) {
        this.recordTrialProgress("boss_slayer", 1);
      }
      if (source === "wolf" && typeof this.creature.onWolfKillEnemy === "function") {
        this.creature.onWolfKillEnemy(enemy, {
          enemies: this.waves ? this.waves.getAliveEnemies() : [],
          village: this.village,
          particles: this.particles,
          sfx: this.sfx,
          onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
        });
      }

      const blLoot = typeof this.creature.getBlessingBonuses === "function" ? this.creature.getBlessingBonuses() : null;
      const diamondLuckPct = blLoot ? blLoot.diamondBonusPct || 0 : 0;
      const nightmareDiaMult = this.difficulty === "nightmare" ? 1.25 : 1.0;
      const diamondLuckMult = (1 + diamondLuckPct / 100) * nightmareDiaMult;
      const rareLuckBonus = blLoot ? blLoot.rareDropBonus || 0 : 0;

      // Mục 2: Thưởng đặc biệt khi hạ 1 trong 6 Thần Thú Địch
      if (enemy.isRivalBeast) {
        const rivalDiamonds = Math.round(22 * diamondLuckMult);
        this.creature.equipment.essence = (this.creature.equipment.essence || 0) + rivalDiamonds;
        this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 30;
        if (this.village && typeof this.village.addFestivalBlessing === "function") {
          this.village.addFestivalBlessing(22, {
            creature: this.creature,
            particles: this.particles,
            sfx: this.sfx,
            onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
          });
        }
        const rMeta = global.BW2 && global.BW2.RIVAL_BEAST_META ? global.BW2.RIVAL_BEAST_META[enemy.kind] : null;
        const rTitle = rMeta ? rMeta.label.toUpperCase() : (enemy.def && enemy.def.name ? enemy.def.name.toUpperCase() : "THẦN THÚ ĐỊCH");
        const rivalBanner = `🏆 HẠ ${rTitle}! +${rivalDiamonds}💎 · +30 Uy Danh · Cổ Vật Thần Thú Địch!`;
        this.particles.spawnRing(enemy.x, enemy.y - 12, 165, rMeta ? rMeta.color : "#7cf5ff");
        this.particles.spawnText(enemy.x, enemy.y - 68, rivalBanner, "#ffe87a", 24);
        this.creature.pushLog(rivalBanner);
      }

      // Mục 3: Đêm Huyết Nguyệt thưởng thêm Kim Cương khi tiêu diệt quái
      const isBloodMoon = Boolean(this.weather && this.weather.kind === "bloodmoon");
      if (isBloodMoon) {
        const bmBonus = Math.round((isBossLike ? 24 : enemy.kind === "devourer" ? 12 : 6) * diamondLuckMult);
        this.creature.equipment.essence = (this.creature.equipment.essence || 0) + bmBonus;
        this.particles.spawnText(enemy.x, enemy.y - 30, `🩸 Huyết Nguyệt +${bmBonus}💎`, "#ff7a8a", 18);
      }

      // Thưởng đặc biệt khi hạ gục Hải Quái Ăn Thịt / Hải Quái ven biển: +12 Đá (chống nghẽn Đá giữa game!) + Thịt Hải Quái + Kim Cương + Phúc Lành Lễ Hội!
      if (enemy.kind === "devourer" || enemy.isSeaPredator) {
        this.village.addStone(12);
        if (enemy.kind === "devourer") {
          const devDiamonds = Math.round(8 * diamondLuckMult);
          this.creature.equipment.essence = (this.creature.equipment.essence || 0) + devDiamonds;
          if (this.island.isOnLand(enemy.x, enemy.y)) {
            this.spawnResource("sea_meat", enemy.x, enemy.y, true);
          }
          if (this.village && typeof this.village.addFestivalBlessing === "function") {
            this.village.addFestivalBlessing(18, {
              creature: this.creature,
              particles: this.particles,
              sfx: this.sfx,
              onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
            });
          }
          this.particles.spawnText(
            enemy.x,
            enemy.y - 52,
            `🍖 HẠ HẢI QUÁI ĂN THỊT! +12 Đá · +${devDiamonds}💎 · Thịt Hải Quái · +18% Lễ Hội`,
            "#8ef7c8",
            22
          );
          this.creature.pushLog(`🦈 Hạ gục Hải Quái Ăn Thịt bảo vệ dân (+12 Đá, +${devDiamonds}💎, Thịt Hải Quái, +18% Phúc Lành).`);
        } else {
          this.particles.spawnText(enemy.x, enemy.y - 46, "🪨 Hạ Hải Quái! +12 Đá", "#c5e4ff", 20);
        }
      }

      // Cổ Ngữ Tầm Bảo Thần Thú: thưởng thêm Kim Cương mỗi khi tiêu diệt quái
      if (diamondLuckPct > 0) {
        const baseKillDiamonds = isBossLike ? 16 : enemy.kind === "brute" ? 5 : 2;
        const luckDiamonds = Math.max(1, Math.round(baseKillDiamonds * (diamondLuckPct / 100)));
        this.creature.equipment.essence = (this.creature.equipment.essence || 0) + luckDiamonds;
        if (this.particles) {
          this.particles.spawnText(enemy.x + 14, enemy.y - 22, `💎+${luckDiamonds}`, "#ffe066", 16);
        }
      }

      let items = this.creature.equipment.rollDropForEnemy(enemy, this.waves.waveNumber, {
        bloodMoon: isBloodMoon,
        rareLuckBonus,
      });
      // Bảo hiểm rơi 1 Ấn Ký Hiếm đầu tiên sau 3 quái biển để người chơi không bao giờ kẹt Nhiệm Vụ đeo trang bị
      if ((!items || items.length === 0) && !this._firstArtifactGuaranteed && this.waves && this.waves.totalKilled >= 2) {
        this._firstArtifactGuaranteed = true;
        items = [this.creature.equipment.createItem({ rarity: "rare" })];
      }
      if (!items || items.length === 0) return;

      items.forEach((item, idx) => {
        const drop = new LootDrop({
          item,
          x: enemy.x + (idx === 0 ? 0 : 28),
          y: enemy.y + (idx === 0 ? 0 : 12),
        });
        this.lootDrops.push(drop);

        const rar = RARITIES[item.rarity] || RARITIES.common;
        const name = this.creature.equipment.getItemDisplayName(item, this.creature.isEvil());
        if (item.rarity === "mythic" || item.rarity === "epic") {
          this.sfx.growUp();
          this.particles.spawnRing(enemy.x, enemy.y - 10, 125, rar.color);
        } else {
          this.sfx.pickup();
        }
        this.particles.spawnText(
          enemy.x,
          enemy.y - 42 - idx * 24,
          `✨ RƠI ĐỒ [${rar.name.toUpperCase()}]: ${name}`,
          rar.color,
          item.rarity === "mythic" ? 26 : 21
        );
      });
      this.syncEquipmentUI();
    }

    /** Tuyệt kỹ Bạch Lang: Tiếng Hú Chúc Phúc (gọi mưa miễn phí, +25 Mana, làm choáng & đẩy lùi quái vật!) */
    executeCreatureBlessing(cx, cy) {
      this.rainMiracles.push(new RainMiracle(cx, cy));
      this.particles.spawnRuneCircle(cx, cy, { radius: 175, color: "#7cf5ff", secondary: "#ffe27a", duration: 2.8, glyphs: 12, starPoints: 8 });
      this.sproutUnderRain(cx, cy, 180);
      this.sproutUnderRain(cx, cy, 180);
      this.village.addMana(25);
      for (const v of this.villagers) {
        if (v.alive && Math.hypot(v.x - cx, v.y - cy) < 280) {
          v.showEmote("♥", "#8ef7c8", 2.2);
        }
      }
      for (const e of this.getAllCombatEnemies()) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d <= 260) {
          const ang = Math.atan2(e.y - cy, e.x - cx);
          e.takeDamage(48, {
            particles: this.particles,
            sfx: this.sfx,
            knockVx: Math.cos(ang) * 260,
            knockVy: Math.sin(ang) * 260,
            stunDuration: 2.8,
            source: "wolf",
            village: this.village,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
        }
      }
      this.syncHUD();
    }

    /** Tuyệt kỹ Hỏa Lang: Gầm Lửa Dung Nham (gây 110 sát thương lửa diện rộng lên quái vật + đốt cây/lấy Mana!) */
    executeCreatureInferno(cx, cy) {
      this.island.addScorch(cx, cy);
      this.particles.spawnRuneCircle(cx, cy, { radius: 185, color: "#ff5c2b", secondary: "#ffe27a", duration: 2.6, glyphs: 12, starPoints: 8, speed: 1.4 });
      this.village.addMana(25);
      const radius = 235;
      let hitEnemy = false;
      for (const e of this.getAllCombatEnemies()) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - cx, e.y - cy) <= radius) {
          hitEnemy = true;
          const ang = Math.atan2(e.y - cy, e.x - cx);
          e.takeDamage(110, {
            particles: this.particles,
            sfx: this.sfx,
            knockVx: Math.cos(ang) * 180,
            knockVy: Math.sin(ang) * 180,
            source: "wolf",
            village: this.village,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
        }
      }
      if (!hitEnemy) {
        for (const r of this.resources) {
          if (r.alive && r.kind !== "ore" && Math.hypot(r.x - cx, r.y - cy) <= 185) {
            r.alive = false;
          }
        }
        const nearBld = this.village.buildings.find((b) => b.alive && Math.hypot(b.x - cx, b.y - cy) <= 195);
        if (nearBld) nearBld.takeDamage(55, this.particles, this.sfx);
      }
      for (const v of this.villagers) {
        if (v.alive && Math.hypot(v.x - cx, v.y - cy) <= radius + 90) {
          v.showEmote("!", "#ff5238", 2.4);
        }
      }
      this.syncHUD();
    }

    sproutUnderRain(cx, cy, radius) {
      if (this.resources.length >= 56) return;
      for (let tries = 0; tries < 14; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius * 0.85;
        const gx = cx + Math.cos(ang) * dist;
        const gy = cy + Math.sin(ang) * dist * 0.6;
        if (!this.island.isWalkable(gx, gy, this.village.buildings, this.altar)) continue;

        const treeCount = this.resources.filter((r) => r.alive && r.kind === "tree").length;
        const kind = treeCount < 22 && Math.random() < 0.48 ? "tree" : "grain";
        const spawned = this.spawnResource(kind, gx, gy, true);
        if (spawned) {
          for (let i = 0; i < 6; i++) {
            this.particles.spawn(gx + (Math.random() - 0.5) * 18, gy - 8, {
              vx: (Math.random() - 0.5) * 32,
              vy: -24 - Math.random() * 24,
              size: 4,
              color: kind === "tree" ? "#7df08d" : "#ffe27a",
              life: 0.55,
            });
          }
          break;
        }
      }
    }

    spawnLightningBolt(x, y, opts = {}) {
      const bolt = new LightningBolt(x, y);
      this.lightningBolts.push(bolt);
      if (this.protonLightning) {
        this.protonLightning.emitStrike(x, y, Object.assign({ points: bolt.mainPoints }, opts));
      }
      return bolt;
    }

    castLightning(x, y) {
      if (!this.checkSpellCooldown("lightning", x, y)) return false;
      if (!this.village.spendManaForSpell("lightning", x, y, this.particles, this.sfx)) return false;
      this.spellCooldowns.lightning = SPELL_COOLDOWNS.lightning;
      if (this.creature && typeof this.creature.onGodCastSpell === "function") {
        this.creature.onGodCastSpell(this.particles);
      }

      this.sfx.thunder();
      this.skyFlash = 0.28;
      this.triggerShake(14, 0.35);
      this.spawnLightningBolt(x, y);
      this.particles.spawnRuneCircle(x, y, { radius: 98, color: "#ffe27a", secondary: "#8cf4ff", duration: 1.9, glyphs: 10, starPoints: 8, speed: 1.4 });
      if (this.island.isOnLand(x, y)) this.island.addScorch(x, y);

      let extraEvil = 0;
      let hitEnemies = 0;
      const blastRadius = 92;
      const isStorm = Boolean(this.weather && this.weather.kind === "storm");
      const power = this.getDivineSpellPower();
      const stormMult = isStorm ? 1.5 : 1.0;
      const baseBoltDmg = Math.round(95 * power * stormMult);
      if (isStorm) {
        this.village.addMana(5);
        this.particles.spawnText(x, Math.max(66, y - 82), `⛈ Sét Bão Biển +50% ST (${baseBoltDmg}+ ST) · Hoàn +5M!`, "#8cf4ff", 21);
      }

      // Sét giáng xuống quái vật xâm lăng & Hải Quái Ăn Thịt (95*power + 8% MaxHP; x1.5 khi Bão Biển / Ướt + Sét Lan!)
      const allAliveNow = this.getAllCombatEnemies();
      const chainedTargets = new Set();
      let chainTriggered = 0;
      for (const e of allAliveNow) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= blastRadius + 36) {
          hitEnemies += 1;
          if (e.isDuelBoss) {
            this.markRivalDuelDishonorable("lightning");
          }
          const isWetOrSea = (e.wetTimer || 0) > 0 || !this.island.isOnLand(e.x, e.y);
          const scaledDmg = Math.round((95 * power + (e.maxHp || 0) * 0.08) * stormMult);
          const dmg = isWetOrSea ? Math.round(scaledDmg * 1.5) : scaledDmg;
          const ang = Math.atan2(e.y - y, e.x - x);
          e.takeDamage(dmg, {
            particles: this.particles,
            sfx: this.sfx,
            knockVx: Math.cos(ang) * 200,
            knockVy: Math.sin(ang) * 200,
            stunDuration: 1.0,
            source: "lightning",
            village: this.village,
            creature: this.creature,
            island: this.island,
            onKilled: (en, src) => this.handleEnemyKilled(en, src),
          });
          if (isWetOrSea) {
            const chainCandidates = allAliveNow
              .filter(
                (other) =>
                  other !== e &&
                  other.alive &&
                  !chainedTargets.has(other) &&
                  Math.hypot(other.x - e.x, other.y - e.y) <= 150
              )
              .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
              .slice(0, 2);
            for (const sec of chainCandidates) {
              chainedTargets.add(sec);
              chainTriggered += 1;
              if (this.protonLightning && typeof this.protonLightning.emitChainArc === "function") {
                this.protonLightning.emitChainArc(
                  e.x,
                  e.y - (e.drawHeight || 28) * 0.45,
                  sec.x,
                  sec.y - (sec.drawHeight || 28) * 0.45,
                  { color: "#7cf5ff", duration: 0.36, width: 4 }
                );
              }
              const cAng = Math.atan2(sec.y - e.y, sec.x - e.x);
              sec.takeDamage(Math.round(dmg * 0.65), {
                particles: this.particles,
                sfx: null,
                knockVx: Math.cos(cAng) * 140,
                knockVy: Math.sin(cAng) * 140,
                stunDuration: 0.7,
                source: "lightning",
                village: this.village,
                creature: this.creature,
                island: this.island,
                onKilled: (en, src) => this.handleEnemyKilled(en, src),
              });
              this.particles.spawnText(sec.x, sec.y - (sec.drawHeight || 28) - 22, "⚡ SÉT LAN!", "#7cf5ff", 20);
            }
          }
        }
      }
      if (chainTriggered > 0) {
        this.particles.spawnText(x, Math.max(76, y - 92), `⚡ SÉT LAN (${chainTriggered} mục tiêu · x1.5 Ướt)!`, "#7cf5ff", 22);
      }
      if (chainTriggered > 0 || (this._tutorialRainRecentTimer || 0) > 0 || (this.rainMiracles && this.rainMiracles.length > 0)) {
        this.advanceTutorialStep(3);
      }

      // Sét đánh xuống vùng Thủy Quái Kraken -> nước dẫn điện x2 sát thương + choáng xúc tu + nhả Sói ngay!
      if (this.kraken && this.kraken.alive && this.kraken.phase === "active") {
        const dWater = Math.hypot(x - this.kraken.waterX, y - this.kraken.waterY);
        const dShore = Math.hypot(x - this.kraken.shoreX, y - this.kraken.shoreY);
        if (dWater <= 200 || dShore <= 175) {
          hitEnemies += 1;
          const krakenBolt = Math.round((95 * power + (this.kraken.maxHp || 0) * 0.08) * stormMult);
          this.kraken.takeDamage(krakenBolt, {
            source: "lightning",
            creature: this.creature,
            particles: this.particles,
            sfx: this.sfx,
            island: this.island,
            triggerShake: (m, d) => this.triggerShake(m, d),
            onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
          });
          this.advanceTutorialStep(4);
        }
      }

      for (const b of this.village.buildings) {
        if (b.alive && !b.isRuin && Math.hypot(b.x - x, b.y - y) <= blastRadius + 16) {
          b.destroy(this.particles);
          extraEvil -= 10;
          this.particles.spawnText(b.x, b.y - 72, `PHÁ HỦY ${b.name.toUpperCase()}!`, "#ff6647", 24);
        }
      }

      for (const r of this.resources) {
        if (r.alive && r.kind !== "ore" && Math.hypot(r.x - x, r.y - y) <= blastRadius) {
          r.alive = false;
          for (let i = 0; i < 10; i++) {
            this.particles.spawn(r.x, r.y - 14, {
              vx: (Math.random() - 0.5) * 140,
              vy: -45 - Math.random() * 90,
              size: 4,
              color: i % 2 === 0 ? "#ff6829" : "#ffe27a",
              life: 0.55,
              gravity: 220,
            });
          }
        }
      }

      for (const v of this.villagers) {
        if (!v.alive) continue;
        const d = Math.hypot(v.x - x, v.y - y);
        if (d <= 44) {
          v.alive = false;
          extraEvil -= 12;
          this.particles.spawnText(v.x, v.y - 40, "TRÚNG SÉT!", "#ff5238", 22);
        } else if (d <= blastRadius + 40) {
          const ang = Math.atan2(v.y - y, v.x - x);
          v.throwWithVelocity(Math.cos(ang) * 280, Math.sin(ang) * 220, 260);
          v.showEmote("!", "#ff5c47", 1.8);
        }
      }

      if (Math.hypot(this.creature.x - x, this.creature.y - y) <= blastRadius + 60) {
        this.creature.slapFlash = 0.35;
      }

      // Nếu đánh trúng quái vật bảo vệ đảo mà không hại dân/nhà -> chỉ trừ nhẹ (-4) thay vì -16!
      const baseEvil = hitEnemies > 0 && extraEvil === 0 ? -4 : -16;
      const totalDelta = baseEvil + extraEvil;
      this.creature.shiftAlignment(totalDelta, this.particles, this.sfx);
      const observedSpell = this.creature.observePlayerSpell("lightning", x, y, {
        particles: this.particles,
        sfx: this.sfx,
        village: this.village,
        hittingEnemy: hitEnemies > 0,
      });
      if (!observedSpell && hitEnemies === 0) {
        this.creature.observePlayerAction("lightning", this.particles);
      }
      this.particles.spawnText(
        x,
        Math.max(60, y - 56),
        hitEnemies > 0 ? `SÉT DIỆT QUÁI! (-${SPELL_COSTS.lightning}M)` : `SÉT ĐÁNH (-${SPELL_COSTS.lightning} Mana)`,
        hitEnemies > 0 ? "#ffe27a" : "#ff7047",
        26
      );
      const wetZone = this.findOverlappingSpellZone("rain", x, y, 95);
      if (wetZone) {
        wetZone.ttl = 0;
        this.triggerStormChainCombo(x, y, "god");
      }
      this.syncHUD();
    }

    /** Phép 🛡 Khiên Thánh (20 Mana, giảm theo Phước Lành Thần Đảo): bọc giáp + hồi máu Sói Thần và sửa chữa công trình quanh điểm chạm */
    castShield(x, y) {
      if (!this.checkSpellCooldown("shield", x, y)) return false;
      if (!this.village.spendManaForSpell("shield", x, y, this.particles, this.sfx)) {
        return false;
      }
      this.spellCooldowns.shield = SPELL_COOLDOWNS.shield;
      const c = this.creature;
      if (c && typeof c.onGodCastSpell === "function") {
        c.onGodCastSpell(this.particles);
      }
      const power = this.getDivineSpellPower();
      const nearWolf = Math.hypot(c.x - x, c.y - y) <= 240;
      const healPct = Math.min(0.85, (nearWolf ? 0.35 : 0.2) * (1 + (power - 1) * 0.35));
      c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * healPct));
      c.tauntShieldTimer = Math.max(c.tauntShieldTimer || 0, 10);
      if (nearWolf && c.krakenGrabbed && this.kraken && this.kraken.alive) {
        this.kraken.releaseWolf("shield", c, this.particles, this.sfx, this.island);
      }
      c.addUltCharge(12);
      c.shiftAlignment(+4, this.particles, this.sfx);
      this.registerSpellZone("shield", x, y, 210, 7.5, "god");

      let healedBlds = 0;
      const bldRepairPct = Math.min(0.95, 0.45 * (1 + (power - 1) * 0.3));
      for (const b of this.village.buildings) {
        if (b.alive && b.built && Math.hypot(b.x - x, b.y - y) <= 210) {
          b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * bldRepairPct));
          healedBlds++;
        }
      }
      const altarRepairAmt = Math.round(85 * power);
      if (this.altar && Math.hypot(this.altar.x - x, this.altar.y - y) <= 240 && this.altar.hp < this.altar.maxHp) {
        const repairedAltar = this.altar.repair(altarRepairAmt, this.particles);
        if (repairedAltar > 0) healedBlds++;
      }
      this.sfx.creatureBless();
      this.particles.spawnRuneCircle(x, y, { radius: 140, color: "#8ceeff", secondary: "#ffe27a", duration: 2.4, glyphs: 10, starPoints: 6 });
      this.particles.spawnRing(x, y, 165, "#8ceeff");
      this.particles.spawnRing(c.x, c.y - 16, 110, "#ffe27a");
      const healPctLabel = Math.round(healPct * 100);
      this.particles.spawnText(
        x,
        y - 36,
        healedBlds > 0
          ? `🛡 KHIÊN THÁNH! (+${healPctLabel}% HP Sói · Phản 35% ST & sửa ${healedBlds} công trình)`
          : `🛡 KHIÊN THÁNH! (+${healPctLabel}% HP · Giáp & Phản 35% ST)`,
        "#8ceeff",
        22
      );
      if (nearWolf && this.waves.getAliveEnemies().some((e) => Math.hypot(e.x - c.x, e.y - c.y) <= 265)) {
        this.triggerRadiantBastionCombo(x, y);
      }
      this.syncHUD();
      return true;
    }

    /** Phép ☄ Thiên Thạch (35 Mana, giảm theo Phước Lành Thần Đảo): vụ nổ lửa diện rộng co giãn theo Thần Lực + % Max HP */
    castMeteor(x, y) {
      if (!this.checkSpellCooldown("meteor", x, y)) return false;
      if (!this.village.spendManaForSpell("meteor", x, y, this.particles, this.sfx)) {
        return false;
      }
      this.spellCooldowns.meteor = SPELL_COOLDOWNS.meteor;
      if (this.creature && typeof this.creature.onGodCastSpell === "function") {
        this.creature.onGodCastSpell(this.particles);
      }
      this.skyFlash = Math.max(this.skyFlash, 0.55);
      this.triggerShake(13, 0.42);
      this.sfx.thunder();
      if (this.island.isOnLand(x, y)) this.island.addScorch(x, y);

      const power = this.getDivineSpellPower();
      const baseMeteorDmg = Math.round(180 * power);
      let hitEnemies = 0;
      for (const en of this.getAllCombatEnemies()) {
        if (Math.hypot(en.x - x, en.y - y) <= 160) {
          if (en.isDuelBoss) {
            this.markRivalDuelDishonorable("meteor");
          }
          const isBoss = Boolean(en.isBossLike && en.isBossLike());
          const pctFactor = isBoss ? 0.07 : 0.14;
          const meteorDmg = Math.round(180 * power + (en.maxHp || 0) * pctFactor);
          const ang = Math.atan2(en.y - y, en.x - x);
          en.takeDamage(meteorDmg, {
            particles: this.particles,
            sfx: this.sfx,
            knockVx: Math.cos(ang) * 230,
            knockVy: Math.sin(ang) * 230,
            stunDuration: 1.1,
            source: "meteor",
            village: this.village,
            creature: this.creature,
            island: this.island,
            onKilled: (killedEn, src) => this.handleEnemyKilled(killedEn, src),
          });
          hitEnemies++;
        }
      }
      if (this.kraken && this.kraken.alive && this.kraken.phase === "active") {
        const dWater = Math.hypot(x - this.kraken.waterX, y - this.kraken.waterY);
        const dShore = Math.hypot(x - this.kraken.shoreX, y - this.kraken.shoreY);
        if (dWater <= 190 || dShore <= 170) {
          hitEnemies++;
          const krakenMeteorDmg = Math.round(180 * power + (this.kraken.maxHp || 0) * 0.07);
          this.kraken.takeDamage(krakenMeteorDmg, {
            source: "meteor",
            creature: this.creature,
            particles: this.particles,
            sfx: this.sfx,
            island: this.island,
            triggerShake: (m, d) => this.triggerShake(m, d),
            onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
          });
        }
      }
      this.creature.addUltCharge(15);
      this.creature.shiftAlignment(hitEnemies > 0 ? +2 : -5, this.particles, this.sfx);
      this.particles.spawnRuneCircle(x, y, { radius: 162, color: "#ff6b38", secondary: "#ffe27a", duration: 2.3, glyphs: 12, starPoints: 8, speed: 1.3 });
      this.particles.spawnRing(x, y, 180, "#ff7838");
      this.particles.spawnRing(x, y, 105, "#ffe27a");
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        this.particles.spawn(x, y - 10, {
          vx: Math.cos(ang) * (70 + Math.random() * 90),
          vy: -40 - Math.random() * 95,
          size: 5,
          color: i % 2 === 0 ? "#ff6830" : "#ffe27a",
          life: 0.65,
          gravity: 180,
        });
      }
      this.particles.spawnText(
        x,
        y - 44,
        hitEnemies > 0 ? `☄ THIÊN THẠCH! (Trúng ${hitEnemies} quái · ${baseMeteorDmg}+ DMG)` : "☄ THIÊN THẠCH CHẤN ĐỊA!",
        "#ff9c59",
        24
      );
      const rainUnderMeteor = this.findOverlappingSpellZone("rain", x, y, 105);
      if (rainUnderMeteor) {
        rainUnderMeteor.ttl = 0;
        this.triggerSteamMeteorCombo(x, y);
      }
      this.syncHUD();
      return true;
    }

    recognizeAndCastSpell(stroke) {
      if (stroke.length === 0) return;

      let totalLen = 0;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < stroke.length; i++) {
        const p = stroke[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        if (i > 0) totalLen += Math.hypot(p.x - stroke[i - 1].x, p.y - stroke[i - 1].y);
      }

      const last = stroke[stroke.length - 1];
      const minGestureWorld = 72 / this.camera.zoom;
      if (totalLen < minGestureWorld || stroke.length < 6) {
        if (this.selectedSpell === "lightning") this.castLightning(last.x, last.y);
        else if (this.selectedSpell === "shield") this.castShield(last.x, last.y);
        else if (this.selectedSpell === "meteor") this.castMeteor(last.x, last.y);
        else this.castRain(last.x, last.y);
        return;
      }

      const first = stroke[0];
      const endDist = Math.hypot(last.x - first.x, last.y - first.y);
      const diag = Math.hypot(maxX - minX, maxY - minY) || 1;
      const isClosedLoop = endDist < diag * 0.62 && totalLen > diag * 2.15;

      if (isClosedLoop) {
        this.selectSpell("rain");
        this.castRain((minX + maxX) * 0.5, (minY + maxY) * 0.5);
      } else {
        this.selectSpell("lightning");
        this.castLightning(last.x, last.y);
      }
    }

    getScreenCoords(event) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * CANVAS_W,
        y: ((event.clientY - rect.top) / rect.height) * CANVAS_H,
      };
    }

    /** Nhặt Rương Ấn Ký, Quái Biển, Dân Làng trưởng thành, Rương Biển & Đồ ăn/Tài nguyên nhỏ */
    findPickableAt(wx, wy, isTouch = false) {
      const candidates = [
        ...this.lootDrops.filter((l) => l.alive && l.pickable),
        ...this.waves.enemies.filter((e) => e.alive && e.pickable),
        ...this.villagers.filter((v) => v.alive && !v.isChild && !v.inHouse && !v.isHeld && v.pickable),
        ...this.resources.filter((r) => r.alive && r.pickable && r.kind !== "tree" && r.kind !== "ore"),
      ];
      candidates.sort((a, b) => b.getSortY() - a.getSortY());
      const minRadius = isTouch ? 24 : 18 / Math.max(0.55, this.camera.zoom);
      for (const item of candidates) {
        const cx = item.x;
        const cy = item.y - item.z - item.drawHeight * 0.45;
        const r = Math.max(item.pickRadius * (isTouch ? 1.08 : 1), minRadius);
        if (Math.hypot(wx - cx, wy - cy) <= r) return item;
      }
      // Cho phép kéo thả Rương Biển / Báu vật bãi cát bằng Bàn Tay Thần
      const tr = this.findBeachTreasureAt(wx, wy, isTouch ? 8 : 0);
      if (tr) {
        return {
          entityType: "beach_treasure",
          ref: tr,
          alive: true,
          x: tr.x,
          y: tr.y,
          z: 0,
          drawHeight: 24,
          pickRadius: 24,
          isHeld: false,
          grab() {
            this.isHeld = true;
          },
          throwWithVelocity() {
            this.isHeld = false;
          },
        };
      }
      return null;
    }

    /** Xử lý thống nhất khi thả vật / dân / rương biển đang cầm trên Bàn Tay Thần (Chuột & Cảm ứng) */
    handleHeldItemDrop(item, wx, wy, isQuickTap, isTouch = false) {
      if (!item) return;
      const hitWolf =
        this.creature &&
        (this.creature.hitTest(item.x, item.y - (item.z || 0) * 0.55) ||
          this.creature.hitTest(item.x, item.y) ||
          this.creature.hitTest(wx, wy));
      const distWolf = this.creature ? Math.hypot(wx - this.creature.x, wy - this.creature.y) : Infinity;
      const nearAltar = this.altar && Math.hypot(wx - this.altar.x, wy - this.altar.y) <= 135;

      // 0A. Rương Biển / Báu vật bãi cát kéo thả bằng Bàn Tay Thần
      if (item.entityType === "beach_treasure" && item.ref) {
        const tr = item.ref;
        item.isHeld = false;
        if (!tr.alive) return;
        if (isQuickTap) {
          this.collectBeachTreasure(tr, "god");
          return;
        }
        if (hitWolf || distWolf <= 155) {
          tr.x = this.creature.x;
          tr.y = this.creature.y;
          this.collectBeachTreasure(tr, "wolf");
          this.creature.bond = Math.min(100, (this.creature.bond || 0) + 8);
          this.creature.mood = Math.min(100, (this.creature.mood || 0) + 10);
          if (this.particles) {
            this.particles.spawnText(this.creature.x, this.creature.y - this.creature.drawHeight - 18, "🐺 Sói mở Rương Biển! (+Thiện cảm)", "#ffe880", 21);
          }
          this.syncHUD();
          return;
        }
        if (nearAltar) {
          tr.x = this.altar.x;
          tr.y = this.altar.y;
          this.collectBeachTreasure(tr, "god");
          this.village.addMana(10);
          if (this.particles) {
            this.particles.spawnRing(this.altar.x, this.altar.y - 10, 88, "#7cf5ff");
            this.particles.spawnText(this.altar.x, this.altar.y - 98, "⛩ Dâng Rương Biển: +10 Niềm Tin!", "#7cf5ff", 21);
          }
          this.syncHUD();
          return;
        }
        tr.x = wx;
        tr.y = wy;
        if (this.sfx) this.sfx.bounce(0.35);
        return;
      }

      // 0B. Nhặt/Cất Ấn Ký Rơi (LootDrop) bằng Bàn Tay Thần — CHỐNG tự mặc đè nếu ô đã có trang bị!
      if (item.entityType === "loot") {
        if (hitWolf || isQuickTap || nearAltar) {
          item.alive = false;
          this.collectLootItem(item.item, item.x, item.y);
          return;
        }
      }

      // 0C. Chạm nhanh vào dân đang có Thỉnh Cầu xin 30 Gỗ (supply_drop) -> hoàn thành ngay nếu đủ 30 Gỗ!
      if (
        isQuickTap &&
        item.entityType === "villager" &&
        this.activePetition &&
        this.activePetition.kind === "supply_drop" &&
        item.id === this.activePetition.villagerId
      ) {
        item.isHeld = false;
        item.isAirborne = false;
        item.z = 0;
        if (this.village && this.village.wood >= 30) {
          this.village.wood = Math.max(0, this.village.wood - 30);
          this.resolveActivePetition("good");
        } else {
          if (this.sfx) this.sfx.error();
          if (this.particles) {
            this.particles.spawnText(item.x, item.y - 34, "Thiếu 30 Gỗ (hoặc bế cây thả cạnh dân)!", "#ffbe78", 18);
          }
        }
        return;
      }

      // 0D. Chạm nhanh trên điện thoại vào Cây/Lúa -> dạy Sói
      if (isTouch && isQuickTap && item.entityType === "resource" && (item.kind === "tree" || item.kind === "grain")) {
        item.isHeld = false;
        item.isAirborne = false;
        item.wasDroppedByHand = false;
        item.z = 0;
        this.creature.commandTeachAt(item, item.kind === "tree" ? "wood" : "farm", this.particles, this.sfx);
        this.syncHUD();
        return;
      }

      const isEdibleRes =
        item.entityType === "resource" &&
        (item.kind === "grain" || item.kind === "sea_meat" || item.kind === "kraken_meat" || item.kind === "feast");

      // 1. Thả thức ăn hoặc dân làng ngay trên người Sói -> Đút ăn trực tiếp
      if ((item.entityType === "villager" || isEdibleRes) && hitWolf) {
        this.creature.feedFromHand(item, this.particles, this.sfx, () => {
          this.triggerShake(7, 0.2);
          this.villagers.forEach((v) => {
            if (v.alive) v.showEmote("!", "#ff6647", 1.8);
          });
        });
        this.syncHUD();
        return;
      }

      // 2. Thả thức ăn sát bên Sói (<= 155px) -> Sói chạy lại ăn ngay & tăng thiện cảm!
      if (isEdibleRes && distWolf <= 155 && !nearAltar) {
        item.isHeld = false;
        item.isAirborne = false;
        item.wasDroppedByHand = false;
        item.x = wx;
        item.y = wy;
        item.z = 0;
        if (this.creature) {
          this.creature.bond = Math.min(100, (this.creature.bond || 0) + 6);
          this.creature.mood = Math.min(100, (this.creature.mood || 0) + 8);
          this.creature.aiState = "SEEK_FOOD";
          this.creature.targetEntity = item;
          this.creature.currentThought = "Thần vừa thả đồ ăn ngay cạnh! Chạy tới ăn ngay!";
          if (this.sfx) this.sfx.pet();
          if (this.particles) {
            this.particles.spawnRing(wx, wy, 40, "#ffe27a");
            this.particles.spawnText(this.creature.x, this.creature.y - this.creature.drawHeight - 16, "🍖 Sói chạy lại ăn ngay! (+Thiện cảm)", "#ffe880", 20);
          }
        }
        this.syncHUD();
        return;
      }

      // 2B. Thả Gỗ / Đá vào công trình đang xây (<= 115px) -> phụ xây & Sói học theo nếu đứng gần <= 320px!
      if (
        item.entityType === "resource" &&
        (item.kind === "tree" || item.kind === "rock" || item.kind === "ore") &&
        this.village &&
        Array.isArray(this.village.buildings)
      ) {
        let nearSite = null;
        let bestSiteD = 115;
        for (const b of this.village.buildings) {
          if (!b || !b.alive || b.built) continue;
          const dSite = Math.hypot(b.x - wx, b.y - wy);
          if (dSite <= bestSiteD) {
            bestSiteD = dSite;
            nearSite = b;
          }
        }
        if (nearSite) {
          item.alive = false;
          item.isHeld = false;
          for (let step = 0; step < 2 && !nearSite.built; step++) {
            nearSite.addBuildWork(this.particles, this.sfx, (bld) => this.onBuildingCompleted(bld), this.village);
          }
          if (this.particles) {
            this.particles.spawnRing(nearSite.x, nearSite.y - 8, 66, "#ffe880");
            this.particles.spawnText(nearSite.x, nearSite.y - 54, "🔨 Thần góp nguyên liệu xây công trình!", "#ffe880", 21);
          }
          if (this.creature && typeof this.creature.observeGodBuildHelp === "function") {
            this.creature.observeGodBuildHelp(nearSite, this.particles, this.sfx);
          }
          this.syncHUD();
          return;
        }
      }

      // 3. Thả thức ăn / tài nguyên sát Đền Thờ -> quy đổi nhanh thành +10 Niềm Tin!
      if (item.entityType === "resource" && nearAltar) {
        item.alive = false;
        item.isHeld = false;
        this.village.addMana(10);
        if (this.sfx) this.sfx.pickup();
        if (this.particles) {
          this.particles.spawnRing(this.altar.x, this.altar.y - 10, 74, "#7cf5ff");
          this.particles.spawnText(this.altar.x, this.altar.y - 92, "⛩ Dâng Đền Thờ: +10 Niềm Tin!", "#7cf5ff", 21);
        }
        this.syncHUD();
        return;
      }

      // 4. Ném hoặc thả nhẹ xuống mặt đảo
      const maxThrow = 880;
      const rawVx = (this.hand.vx * (isTouch ? 0.78 : 0.72)) / this.camera.zoom;
      const rawVy = (this.hand.vy * (isTouch ? 0.78 : 0.72)) / this.camera.zoom;
      const spd = Math.hypot(rawVx, rawVy);
      const scale = spd > maxThrow ? maxThrow / spd : 1;
      const throwVx = rawVx * scale;
      const throwVy = rawVy * scale;
      const loftVz = spd < 110 ? 55 : 135 + Math.min(300, spd * 0.38);

      // Thả nhẹ dân làng trưởng thành ngay tại chỗ -> đổi nghề tức thì theo vị trí thả!
      if (item.entityType === "villager" && spd < 140 && this.island && this.island.isOnLand(wx, wy)) {
        item.isHeld = false;
        item.isAirborne = false;
        item.wasDroppedByHand = false;
        item.x = wx;
        item.y = wy;
        item.z = 0;
        item.vx = 0;
        item.vy = 0;
        item.vz = 0;
        this.assignDiscipleByProximity(item);
        if (this.sfx) this.sfx.bounce(0.3);
        return;
      }

      item.throwWithVelocity(throwVx, throwVy, loftVz);
      if (spd >= 160) {
        if (this.sfx) this.sfx.throwObj();
        const fetchKinds = ["tree", "wood", "rock", "stone", "ore"];
        if (!this.isCombatBusy() && item.entityType === "resource" && fetchKinds.includes(item.kind)) {
          const flightEst = Math.max(0.28, Math.min(0.65, loftVz / 460));
          const landX = item.x + throwVx * flightEst;
          const landY = item.y + throwVy * flightEst;
          const landOnIsland = !this.island || this.island.isOnLand(landX, landY);
          if (landOnIsland) {
            this.creature.noticeThrownRock(item, this.particles, { landX, landY, checkRange: true });
          }
        }
      } else {
        if (this.sfx) this.sfx.bounce(0.35);
      }
    }

    handleSplashInSea(entity) {
      entity.alive = false;
      if (entity.entityType === "enemy") {
        // Ném quái xâm lăng ra biển -> +12 Mana & KHÔNG bị phạt Ác!
        this.village.addMana(12);
        this.waves.totalKilled += 1;
        this.sfx.pickup();
        this.particles.spawnText(entity.x, Math.max(54, entity.y - 28), "TIÊU DIỆT KẺ ĐỊCH! +12 MANA", "#7cf5ff", 24);
        this.syncHUD();
      } else if (entity.entityType === "villager") {
        this.creature.shiftAlignment(-30, this.particles, this.sfx);
        this.creature.observePlayerAction("sea_drop", this.particles);
        this.triggerShake(9, 0.25);
        this.particles.spawnText(entity.x, Math.max(54, entity.y - 28), "-30 THIỆN! (Rơi xuống biển)", "#ff5c47", 26);
        this.syncHUD();
      } else {
        this.particles.spawnText(entity.x, Math.max(46, entity.y - 22), "Tũm!", "#a6f0ff", 22);
      }
    }

    bindEvents() {
      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

      // Cuộn chuột để Zoom cận cảnh / toàn cảnh
      this.canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const sc = this.getScreenCoords(e);
          const delta = e.deltaY < 0 ? 0.14 : -0.14;
          this.camera.adjustZoom(delta, sc.x, sc.y);
        },
        { passive: false }
      );

      this.canvas.addEventListener("mouseenter", (e) => {
        this.hand.isTouchInput = false;
        this.hand.inside = true;
        const sc = this.getScreenCoords(e);
        this.hand.pushSample(sc.x, sc.y, this.camera, performance.now());
      });

      this.canvas.addEventListener("mouseleave", () => {
        this.hand.inside = false;
        if (this.hand.heldItem) {
          this.hand.heldItem.throwWithVelocity(0, 0, 40);
          this.hand.heldItem = null;
        }
        this.hand.isDown = false;
        this.hand.isDrawingSpell = false;
        this.hand.spellStroke = [];
        this.camera.isPanning = false;
        this._mousePanReady = false;
        this._didLeftPan = false;
      });

      this.canvas.addEventListener("mousedown", (e) => {
        if (!this.ready) return;
        this.hand.isTouchInput = false;
        this.sfx.ensureContext();
        const sc = this.getScreenCoords(e);
        const w = this.camera.screenToWorld(sc.x, sc.y);
        const now = performance.now();
        this.hand.inside = true;
        this.hand.pushSample(sc.x, sc.y, this.camera, now);

        // Giữ chuột giữa kéo pan camera
        if (e.button === 1) {
          e.preventDefault();
          this.camera.focusTarget = null;
          this.camera.isPanning = true;
          this.camera.panLastX = sc.x;
          this.camera.panLastY = sc.y;
          return;
        }

        // Chế độ đặt Bản thiết kế (Blueprint)
        if (this.placingBlueprint) {
          if (e.button === 2) {
            this.setBlueprintMode(null);
            return;
          }
          if (e.button === 0) {
            if (!this.island.canPlaceBuildingAt(w.x, w.y, this.village.buildings, this.altar, this.placingBlueprint)) {
              this.sfx.error();
              const msg = this.placingBlueprint === "dock" ? "Bến Thuyền cần đặt ở bãi cát ven biển!" : "Không thể xây ở đây!";
              this.particles.spawnText(w.x, w.y - 28, msg, "#ff7c61", 23);
              return;
            }
            const bld = this.village.placeBlueprint(this.placingBlueprint, w.x, w.y, this.particles, this.sfx);
            if (bld) {
              if (bld.type === "house") this.advanceTutorialStep(2);
              this.ensureBuilderForBlueprint();
              if (this.creature && typeof this.creature.observeGodBuildHelp === "function") {
                this.creature.observeGodBuildHelp(bld, this.particles, this.sfx);
              }
              this.setBlueprintMode(null);
              this.syncHUD();
            }
          }
          return;
        }

        if (e.button === 2) {
          if (this.directingBeast) {
            this.setDirectingBeast(false);
            return;
          }
          if (this.tools.popupOpen) {
            this.setToolPopupOpen(false);
            return;
          }
          if (this.tools.isTrainingTool()) {
            this.selectTool("hand");
            this.particles.spawnText(w.x, w.y - 26, "Trả về Bàn Tay", "#ffe27a", 20);
            return;
          }
          this.hand.isDrawingSpell = true;
          this.hand.spellStroke = [{ x: w.x, y: w.y }];
          return;
        }

        if (e.button !== 0) return;

        this.hand.isDown = true;
        this.hand.downSX = sc.x;
        this.hand.downSY = sc.y;
        this.hand.downTime = now;
        this._mousePanReady = false;
        this._didLeftPan = false;

        // Nếu đang ở chế độ Chỉ Định Thần Thú: kéo vẫn cho phép lia bản đồ, bấm thả sẽ chọn mục tiêu!
        if (this.directingBeast) {
          this._mousePanReady = true;
          this.camera.panLastX = sc.x;
          this.camera.panLastY = sc.y;
          return;
        }

        // Nếu đang chọn Phép Thuật trên dock (click chuột trái để niệm thẳng -> mặc định tự về Bàn Tay trừ khi giữ Shift hoặc khóa liên tục!)
        if (["rain", "lightning", "shield", "meteor"].includes(this.touchMode)) {
          if (this.touchMode === "rain") this.castRain(w.x, w.y);
          else if (this.touchMode === "lightning") this.castLightning(w.x, w.y);
          else if (this.touchMode === "shield") this.castShield(w.x, w.y);
          else if (this.touchMode === "meteor") this.castMeteor(w.x, w.y);
          if (!this.spellLockContinuous && !e.shiftKey) {
            this.setTouchMode("hand");
          }
          this.syncHUD();
          return;
        }

        // Nếu đang cầm 1 trong 5 công cụ Khen thưởng / Trừng phạt -> tác động trực tiếp lên Sói, không nhặt vật
        if (this.tools.isTrainingTool()) {
          if (this.creature.hitTest(w.x, w.y)) {
            const svx = Math.abs(this.hand.vx) > 20 ? this.hand.vx / this.camera.zoom : 380;
            const svy = Math.abs(this.hand.vy) > 20 ? this.hand.vy / this.camera.zoom : -60;
            this.useActiveToolOnCreature(svx, svy);
          }
          return;
        }

        // Bàn Tay mặc định: đóng popup nếu bấm ra vùng ngoài Sói
        if (this.tools.popupOpen && !this.creature.hitTest(w.x, w.y)) {
          this.setToolPopupOpen(false);
        }

        // Giải cứu tức thì khi Sói 4 chân bị Kraken quấn hoặc tát Yêu Điểu Hải Tặc đang bay bắt dân!
        if (this.tryRescueWolfWithHand(w.x, w.y) || this.trySlapFlyingEnemyWithHand(w.x, w.y, false)) {
          return;
        }

        const target = this.findPickableAt(w.x, w.y);
        if (target) {
          target.grab();
          target.z = Math.max(target.z, 24);
          this.hand.heldItem = target;
          this.setToolPopupOpen(false);
          this.closeBeastCommandPopup();
          this.sfx.pickup();
          this.particles.spawnRing(target.x, target.y, 26, "#ffe27a");
        } else {
          // Không nhặt vật nhỏ -> sẵn sàng kéo Bàn Tay để dịch bản đồ mượt mà!
          this._mousePanReady = true;
          this.camera.panLastX = sc.x;
          this.camera.panLastY = sc.y;
        }
      });

      this.canvas.addEventListener("mousemove", (e) => {
        const sc = this.getScreenCoords(e);
        const prevSX = this.hand.sx;
        const prevSY = this.hand.sy;
        const now = performance.now();

        // Kéo chuột trái bằng Bàn Tay > 6px -> kích hoạt lia bản đồ (pan camera) mượt 1:1!
        if (
          this.hand.isDown &&
          !this.hand.heldItem &&
          this._mousePanReady &&
          !this.camera.isPanning &&
          !this.placingBlueprint &&
          !this.tools.isTrainingTool()
        ) {
          if (Math.hypot(sc.x - this.hand.downSX, sc.y - this.hand.downSY) >= 6) {
            this.camera.isPanning = true;
            this._didLeftPan = true;
            this.camera.focusTarget = null;
            this.camera.panLastX = prevSX;
            this.camera.panLastY = prevSY;
          }
        }

        if (this.camera.isPanning) {
          const dx = sc.x - this.camera.panLastX;
          const dy = sc.y - this.camera.panLastY;
          this.camera.cx -= dx / this.camera.zoom;
          this.camera.cy -= dy / this.camera.zoom;
          this.camera.clamp();
          this.camera.panLastX = sc.x;
          this.camera.panLastY = sc.y;
        }

        this.hand.inside = true;
        this.hand.pushSample(sc.x, sc.y, this.camera, now);

        if (!this.ready || this.placingBlueprint || this.camera.isPanning) return;

        if (this.hand.isDrawingSpell) {
          const last = this.hand.spellStroke[this.hand.spellStroke.length - 1];
          if (!last || Math.hypot(this.hand.wx - last.x, this.hand.wy - last.y) >= 8) {
            this.hand.spellStroke.push({ x: this.hand.wx, y: this.hand.wy });
          }
          return;
        }

        // Chỉ tác động lên Sói khi đang cầm công cụ huấn luyện chuyên biệt (bỏ hoàn toàn tự động vuốt/tát ở Bàn Tay mặc định!)
        if (this.tools.isTrainingTool() && this.hand.isDown && this.creature.hitTest(this.hand.wx, this.hand.wy)) {
          const stepDist = Math.hypot(sc.x - prevSX, sc.y - prevSY);
          if (this.tools.activeTool === "reward") {
            this.tools.brushAccum += stepDist;
            if (this.tools.brushAccum >= 52 && this.tools.cooldown <= 0) {
              this.tools.brushAccum = 0;
              this.useActiveToolOnCreature();
            }
          } else if (
            this.tools.activeTool === "punish" &&
            this.hand.speed >= 420 &&
            this.tools.cooldown <= 0
          ) {
            this.useActiveToolOnCreature(
              this.hand.vx / this.camera.zoom,
              this.hand.vy / this.camera.zoom
            );
          }
        } else {
          this.tools.brushAccum = Math.max(0, this.tools.brushAccum - 12);
        }
      });

      window.addEventListener("mouseup", (e) => {
        if (e.button === 1) {
          this.camera.isPanning = false;
          return;
        }

        if (e.button === 2 && this.hand.isDrawingSpell) {
          const stroke = this.hand.spellStroke;
          this.hand.isDrawingSpell = false;
          this.hand.spellStroke = [];
          this.recognizeAndCastSpell(stroke);
          return;
        }

        if (e.button !== 0 || !this.hand.isDown) return;
        const sc = this.getScreenCoords(e);
        const w = this.camera.screenToWorld(sc.x, sc.y);
        const now = performance.now();
        this.hand.isDown = false;
        this._mousePanReady = false;

        if (this._didLeftPan) {
          this._didLeftPan = false;
          this.camera.isPanning = false;
          return;
        }
        this.camera.isPanning = false;

        if (this.tools.isTrainingTool()) {
          return;
        }

        // Nếu đang ở chế độ Chỉ Định Thần Thú và click (không kéo pan) -> gửi gợi ý cho Sói tự quyết!
        if (this.directingBeast) {
          const moveDist = Math.hypot(sc.x - this.hand.downSX, sc.y - this.hand.downSY);
          if (moveDist < 10) {
            this.handleDirectBeastTarget(w.x, w.y);
          }
          return;
        }

        if (this.hand.heldItem) {
          const item = this.hand.heldItem;
          this.hand.heldItem = null;
          this.creature.handFeedReady = false;
          const clickMove = Math.hypot(sc.x - this.hand.downSX, sc.y - this.hand.downSY);
          const isQuickTap = clickMove < 8 && now - this.hand.downTime < 220;
          this.handleHeldItemDrop(item, w.x, w.y, isQuickTap, false);
          return;
        }

        const moveDist = Math.hypot(sc.x - this.hand.downSX, sc.y - this.hand.downSY);
        if (
          this.ready &&
          this.hand.inside &&
          !this.placingBlueprint &&
          moveDist < 10 &&
          now - this.hand.downTime < 280
        ) {
          this.closeBuildingUpgradePopup();
          const clickedBeachTr = this.findBeachTreasureAt(w.x, w.y, 10);
          if (clickedBeachTr) {
            this.closeBeastCommandPopup();
            this.collectBeachTreasure(clickedBeachTr, "god");
          } else if (this.creature.hitTestHead(w.x, w.y) || this.creature.hitTest(w.x, w.y)) {
            // Bấm vào đầu / thân Sói Thần -> nổi nút "Chỉ Định" (Sói tự quyết có làm không) + "Tâm Trí"
            this.openBeastCommandPopup();
            this.sfx.pickup();
          } else if (Math.hypot(w.x - this.altar.x, w.y - this.altar.y) <= 84) {
            this.closeBeastCommandPopup();
            this.triggerAltarBloom(true);
          } else {
            this.closeBeastCommandPopup();
            const builtBld = this.findBuiltBuildingAt(w.x, w.y);
            if (builtBld) {
              this.openBuildingUpgradePopup(builtBld);
              this.sfx.pickup();
            }
          }
        }
      });

      // Đồng bộ nút công cụ nếu còn tồn tại
      this.toolButtons.forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.selectTool(btn.dataset.tool);
        });
      });

      // Nút Thỉnh Ý Thần Linh (3 mức: Đồng ý / Không đồng ý / Tùy Thần Thú)
      if (this.btnOracleAllow) {
        this.btnOracleAllow.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.handleOracleChoice("allow");
        });
      }
      if (this.btnOracleForbid) {
        this.btnOracleForbid.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.handleOracleChoice("forbid");
        });
      }
      if (this.btnOracleFree) {
        this.btnOracleFree.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.handleOracleChoice("free");
        });
      }

      // Nhấp biểu tượng Thánh Chỉ (? / ✅ / ❌ / ⚖) trong Bảng Tâm Trí để đổi nhanh
      this.decreeButtons.forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          const act = btn.dataset.decreeAct;
          if (!act) return;
          this.creature.cycleHabitDecree(act);
          this.sfx.pickup();
          this.saveProgress();
          this.syncHUD();
        });
      });

      // Thanh Phân Công Nghề (− / +) và nút Phân Công Tự Động (Auto)
      if (this.btnWorkforceAuto) {
        this.btnWorkforceAuto.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.setWorkforceAuto(!this.workforceAuto);
          this.sfx.pickup();
        });
      }
      this.roleStepButtons.forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          const job = btn.dataset.roleJob;
          const delta = Number(btn.dataset.roleDelta || 0);
          if (job && delta !== 0) {
            this.adjustJobRole(job, delta);
          }
        });
      });
      this.roleAssignButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.assignQuickRole(btn.dataset.assignJob);
        });
      });

      // Ẩn con trỏ vẽ trên Canvas khi chuột đi vào khung UI nổi để tránh 2 con trỏ chồng nhau
      [this.oracleModal, this.mindPanel].forEach((panel) => {
        if (!panel) return;
        panel.addEventListener("mouseenter", () => {
          this.hand.inside = false;
        });
      });

      // Menu Xây dựng, Phép, Chiến đấu, Zoom & Bảng Tâm Trí Sói
      this.btnBuildHouse.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.setBlueprintMode("house");
      });
      this.btnBuildGranary.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.setBlueprintMode("granary");
      });
      if (this.btnBuildDock) {
        this.btnBuildDock.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode("dock");
        });
      }
      if (this.btnBuildMarket) {
        this.btnBuildMarket.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode("market");
        });
      }
      if (this.btnBuildSchool) {
        this.btnBuildSchool.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode("school");
        });
      }
      if (this.btnBuildTower) {
        this.btnBuildTower.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode("tower");
        });
      }
      if (this.btnBuildShrine) {
        this.btnBuildShrine.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode("shrine");
        });
      }
      this.btnBuildWonder.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.setBlueprintMode("wonder");
      });
      if (this.btnTouchHand) {
        this.btnTouchHand.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setBlueprintMode(null);
          this.setTouchMode("hand");
        });
      }
      if (this.btnCancelBlueprint) {
        this.btnCancelBlueprint.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.setBlueprintMode(null);
        });
      }
      const bindSpellButton = (btn, spellKey) => {
        if (!btn) return;
        btn.addEventListener("click", (e) => {
          this.sfx.ensureContext();
          this.setBlueprintMode(null);
          if (this.touchMode === spellKey && !e.shiftKey) {
            // Chạm lại chính nút phép đang chọn -> bật/tắt Khóa niệm liên tục
            this.setTouchMode(spellKey, { lockContinuous: !this.spellLockContinuous });
            this.hapticPulse(14);
          } else {
            this.setTouchMode(spellKey, { lockContinuous: Boolean(e.shiftKey) });
            this.hapticPulse(8);
          }
        });
      };
      bindSpellButton(this.btnSpellRain, "rain");
      bindSpellButton(this.btnSpellLightning, "lightning");
      bindSpellButton(this.btnSpellShield, "shield");
      bindSpellButton(this.btnSpellMeteor, "meteor");
      if (this.btnToggleSpellLock) {
        this.btnToggleSpellLock.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          if (this.touchMode === "hand") return;
          this.spellLockContinuous = !this.spellLockContinuous;
          this.syncTouchModeChip();
          this.hapticPulse(14);
        });
      }
      if (this.btnCancelTouchMode) {
        this.btnCancelTouchMode.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          if (this.placingBlueprint) {
            this.setBlueprintMode(null);
          } else {
            this.setTouchMode("hand");
          }
        });
      }
      if (this.combatTacticsBar) {
        this.combatTacticsBar.addEventListener("click", (e) => {
          e.stopPropagation();
          const boss = this.waves ? this.waves.getActiveBoss() : null;
          if (!boss || !boss.bossCastState) return;
          this.sfx.ensureContext();
          if (this.mindPanel && !this.mindPanel.classList.contains("hidden")) {
            this.mindPanel.classList.add("hidden");
            this.syncDrawerButtons();
          }
          if (this.isCompactMobileHud()) this.setDockTrayOpen(false);
          const focusZoom = Math.max(this.camera.fitZoom * 1.35, 0.72);
          this.camera.focusOn(boss.x, boss.y - 20, focusZoom);
          this.setBlueprintMode(null);
          this.setTouchMode("lightning", { lockContinuous: false });
          this.particles.spawnRing(boss.x, boss.y - 16, 95, "#ffe27a");
          this.particles.spawnText(boss.x, boss.y - 95, "⚡ Chạm vào Boss để Giáng Sét ngắt chiêu!", "#ffe27a", 21);
          this.hapticPulse(18);
        });
      }
      if (this.btnQuestGuide) {
        this.btnQuestGuide.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.focusActiveQuestTarget();
          this.sfx.pickup();
          this.hapticPulse(10);
        });
      }
      if (this.btnWolfSkillE) {
        this.btnWolfSkillE.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.triggerQuakeRoar();
        });
      }
      if (this.btnWolfSkillT) {
        this.btnWolfSkillT.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.triggerAegisCoat();
        });
      }
      if (this.btnWolfLv7Skill) {
        this.btnWolfLv7Skill.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.triggerLv7Skill();
        });
      }
      if (this.btnDrawBlessing) {
        this.btnDrawBlessing.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.triggerManualBlessingDraw();
        });
      }
      if (this.btnResetBlessings) {
        this.btnResetBlessings.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.resetBlessings();
        });
      }
      if (this.btnRerollBlessings) {
        this.btnRerollBlessings.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.rerollBlessingDraft();
        });
      }
      if (this.btnCloseBlessingDraft) {
        this.btnCloseBlessingDraft.addEventListener("click", (e) => {
          e.stopPropagation();
          if (this.blessingDraftAllowClose) this.closeBlessingDraft();
        });
      }
      if (this.btnRebuildAltar) {
        this.btnRebuildAltar.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.rebuildAltarAndContinue();
        });
      }
      if (this.btnDefeatReset) {
        this.btnDefeatReset.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.altarDefeatOpen = false;
          if (this.altarDefeatModal) this.altarDefeatModal.classList.add("hidden");
          this.resetProgressInPlace({ announce: true });
        });
      }
      if (this.btnWolfUlt) {
        this.btnWolfUlt.addEventListener("click", () => {
          this.sfx.ensureContext();
          const ok = this.creature.triggerUltimate({
            particles: this.particles,
            sfx: this.sfx,
            village: this.village,
            villagers: this.villagers,
            enemies: this.waves.getAliveEnemies(),
            kraken: this.kraken,
            island: this.island,
            triggerShake: (m, d) => this.triggerShake(m, d),
            onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
            onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
            onWolfCastRain: (rx, ry) => this.executeWolfRain(rx, ry),
            onWolfCastLightning: (lx, ly) => this.executeWolfLightning(lx, ly),
            onSpawnResource: (kind, rx, ry, fromMiracle) => this.spawnResource(kind, rx, ry, fromMiracle),
          });
          if (ok) {
            // Ngắt chiêu Boss nếu Boss đang tụ lực trong tầm Tuyệt Kỹ + kích hoạt Combo Khiên Thánh nếu đứng trong hào quang Khiên
            for (const en of this.waves.getAliveEnemies()) {
              if (en.kind === "boss" && en.bossCastState && Math.hypot(en.x - this.creature.x, en.y - this.creature.y) <= 320) {
                en.interruptBossCast({ particles: this.particles, sfx: this.sfx, village: this.village, source: "wolf_ult" });
              }
            }
            const shieldZone = this.findOverlappingSpellZone("shield", this.creature.x, this.creature.y, 80);
            if (shieldZone) {
              shieldZone.ttl = 0;
              this.triggerRadiantBastionCombo(this.creature.x, this.creature.y);
            }
          } else {
            this.sfx.error();
            this.particles.spawnText(
              this.creature.x,
              this.creature.y - this.creature.drawHeight - 16,
              `Tuyệt Kỹ cần 100% Nộ (hiện ${Math.floor(this.creature.ultCharge || 0)}%)`,
              "#ffe27a",
              20
            );
          }
          this.syncHUD();
        });
      }

      // Nút 🎯 gắn liền Tag Thần Thú trên thanh trên cùng: lia camera mượt về Sói Thần
      if (this.btnFocusWolf) {
        this.btnFocusWolf.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.camera.focusOn(this.creature.x, this.creature.y - 18, Math.max(this.camera.fitZoom * 1.45, 0.72));
          this.particles.spawnRing(this.creature.x, this.creature.y - 10, 72, "#ffe27a");
          this.sfx.pickup();
        });
      }

      // Nút chọn nhánh Thiện / Ác cho Sự Kiện Đảo Tương Tác
      if (this.btnMoralGood) {
        this.btnMoralGood.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.resolveMoralEvent("good");
        });
      }
      if (this.btnMoralEvil) {
        this.btnMoralEvil.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.resolveMoralEvent("evil");
        });
      }
      if (this.btnDismissGuide) {
        this.btnDismissGuide.addEventListener("click", (e) => {
          e.stopPropagation();
          this.guideDismissed = true;
          this.tutorialDone = true;
          this.tutorialStep = 0;
          try {
            window.localStorage.setItem("bw2_tutorial_done_v1", "1");
          } catch {}
          this.syncGuideUI();
        });
      }
      if (this.btnCloseBuildUpgrade) {
        this.btnCloseBuildUpgrade.addEventListener("click", (e) => {
          e.stopPropagation();
          this.closeBuildingUpgradePopup();
        });
      }
      if (this.btnConfirmBuildUpgrade) {
        this.btnConfirmBuildUpgrade.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          if (!this.selectedBuilding || !this.selectedBuilding.alive) {
            this.closeBuildingUpgradePopup();
            return;
          }
          const res = this.selectedBuilding.upgrade(this.village, this.creature, this.particles, this.sfx);
          if (res.ok) {
            this.advanceTutorialStep(2);
            this.creature.syncCombatStats(this.village);
            this.recordEndlessBounty("upgrade", 1);
            this.saveProgress();
            this.openBuildingUpgradePopup(this.selectedBuilding);
            this.syncHUD();
          } else {
            this.particles.spawnText(this.selectedBuilding.x, this.selectedBuilding.y - 60, res.reason, "#ff7c61", 20);
          }
        });
      }
      if (this.btnDemolishBuilding) {
        this.btnDemolishBuilding.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          const bld = this.selectedBuilding;
          if (!bld || !bld.alive) {
            this.closeBuildingUpgradePopup();
            return;
          }
          if (this._demolishConfirmId !== bld.id) {
            this._demolishConfirmId = bld.id;
            const refund = this.village.getDemolishRefund(bld);
            const parts = [];
            if (refund.wood > 0) parts.push(`+${refund.wood} Gỗ`);
            if (refund.stone > 0) parts.push(`+${refund.stone} Đá`);
            if (refund.mana > 0) parts.push(`+${refund.mana} Mana`);
            const refundLabel = parts.length > 0 ? parts.join(" · ") : "+0";
            this.btnDemolishBuilding.textContent = `⚠ Bấm lần nữa để phá (${refundLabel})`;
            this.btnDemolishBuilding.style.background = "rgba(210,48,48,0.48)";
            return;
          }
          const ok = this.village.demolishBuilding(bld, this.particles, this.sfx, this.villagers);
          if (ok) {
            this.advanceTutorialStep(2);
            if (this.creature && typeof this.creature.syncCombatStats === "function") {
              this.creature.syncCombatStats(this.village);
            }
            this.saveProgress();
            this.closeBuildingUpgradePopup();
            this.syncHUD();
          }
        });
      }
      if (this.btnContinueEndless) {
        this.btnContinueEndless.addEventListener("click", () => {
          if (this.victoryModal) this.victoryModal.classList.add("hidden");
          this.particles.spawnText(this.altar.x, this.altar.y - 72, "♾ CHẾ ĐỘ VÔ TẬN BẮT ĐẦU!", "#ffe27a", 25);
          if (this._pendingPostVictoryDraft) {
            this._pendingPostVictoryDraft = false;
            this.openBlessingDraft({
              reason: "Chinh phục Đợt 10! Chọn 1 Cổ Ngữ Thần Lực bước vào Chế Độ Vô Tận:",
              allowClose: false,
              pendingCost: null,
            });
          }
        });
      }

      // Popup Nổi Trên Đầu Thần Thú: Chỉ Định / Tâm Trí
      if (this.btnCloseBeastPopup) {
        this.btnCloseBeastPopup.addEventListener("click", (e) => {
          e.stopPropagation();
          this.closeBeastCommandPopup();
        });
      }
      if (this.btnBeastDirect) {
        this.btnBeastDirect.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.closeBeastCommandPopup();
          this.setBlueprintMode(null);
          this.setTouchMode("hand");
          this.setDirectingBeast(true);
          this.sfx.pickup();
        });
      }
      if (this.btnBeastOpenMind) {
        this.btnBeastOpenMind.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          this.closeBeastCommandPopup();
          if (this.mindPanel) {
            this.mindPanel.classList.remove("hidden");
            this.setMindTab("mind");
            this.syncDrawerButtons();
          }
          this.sfx.pickup();
        });
      }
      if (this.btnCancelDirect) {
        this.btnCancelDirect.addEventListener("click", (e) => {
          e.stopPropagation();
          this.setDirectingBeast(false);
        });
      }

      // ==================== ĐIỀU KHIỂN CẢM ỨNG IPHONE (TOUCH / PINCH-ZOOM / KÉO ĐẶT CÔNG TRÌNH) ====================
      const preventSafariGesture = (e) => e.preventDefault();
      this.canvas.addEventListener("gesturestart", preventSafariGesture, { passive: false });
      this.canvas.addEventListener("gesturechange", preventSafariGesture, { passive: false });
      this.canvas.addEventListener("gestureend", preventSafariGesture, { passive: false });

      this.canvas.addEventListener(
        "touchstart",
        (e) => {
          if (!this.ready || this.sessionState !== "PLAYING") return;
          e.preventDefault();
          if (this._longPressTimer) {
            clearTimeout(this._longPressTimer);
            this._longPressTimer = null;
          }
          this._hasUsedTouch = true;
          this.hand.isTouchInput = true;
          this.setWorkforceExpanded(false);
          this.setSettingsOpen(false);
          this.sfx.ensureContext();
          const now = performance.now();

          if (e.touches.length >= 2) {
            // 2 ngón: Chụm/mở Zoom 1:1 bám tâm + Lia camera mượt
            if (this.hand.heldItem) {
              this.hand.heldItem.throwWithVelocity(0, 0, 20);
              this.hand.heldItem = null;
            }
            const s0 = this.getScreenCoords(e.touches[0]);
            const s1 = this.getScreenCoords(e.touches[1]);
            this._touchState.mode = "pinch";
            this._touchState.pinchDist = Math.max(12, Math.hypot(s1.x - s0.x, s1.y - s0.y));
            this._touchState.lastX = (s0.x + s1.x) * 0.5;
            this._touchState.lastY = (s0.y + s1.y) * 0.5;
            this._touchState.moved = true;
            return;
          }

          const t = e.touches[0];
          const sc = this.getScreenCoords(t);
          const w = this.camera.screenToWorld(sc.x, sc.y);
          this.hand.inside = true;
          this.hand.isDown = true;
          this.hand.downSX = sc.x;
          this.hand.downSY = sc.y;
          this.hand.downTime = now;
          this.hand.pushSample(sc.x, sc.y, this.camera, now);

          this._touchState.startX = sc.x;
          this._touchState.startY = sc.y;
          this._touchState.lastX = sc.x;
          this._touchState.lastY = sc.y;
          this._touchState.downTime = now;
          this._touchState.moved = false;

          // 1. Đặt Bản thiết kế 2 bước trên iPhone: giữ & kéo để xem bóng ma trên đầu ngón tay -> thả tay để xây
          if (this.placingBlueprint) {
            this._touchState.mode = "blueprintDrag";
            const previewSY = Math.max(24, sc.y - 46);
            this.hand.sx = sc.x;
            this.hand.sy = previewSY;
            const pw = this.camera.screenToWorld(sc.x, previewSY);
            this.hand.wx = pw.x;
            this.hand.wy = pw.y;
            return;
          }

          // 2. Chế độ niệm phép có Vòng Ngắm trên iPhone: giữ kéo để ngắm (vòng cổ ngữ hiện trên đầu ngón tay) -> thả tay để thi triển!
          if (["rain", "lightning", "shield", "meteor"].includes(this.touchMode)) {
            this._touchState.mode = "spellAim";
            const aimSY = Math.max(24, sc.y - 34);
            this.hand.sx = sc.x;
            this.hand.sy = aimSY;
            const aw = this.camera.screenToWorld(sc.x, aimSY);
            this.hand.wx = aw.x;
            this.hand.wy = aw.y;
            return;
          }

          // 2b. Chế độ Chỉ Định Thần Thú trên iPhone: kéo để lia bản đồ, chạm nhanh để chọn mục tiêu cho Sói!
          if (this.directingBeast) {
            this._touchState.mode = "tapOrPan";
            return;
          }

          // 3. Chế độ Bàn Tay: ưu tiên giải cứu Sói bị Kraken quấn hoặc vỗ Yêu Điểu bắt dân trước, rồi mới nhặt vật nhỏ/quái/rương
          if (this.tryRescueWolfWithHand(w.x, w.y, true) || this.trySlapFlyingEnemyWithHand(w.x, w.y, true)) {
            this._touchState.mode = "none";
            return;
          }
          const target = this.findPickableAt(w.x, w.y, true);
          if (target) {
            target.grab();
            target.z = Math.max(target.z, 30);
            this.hand.heldItem = target;
            this._touchState.mode = "dragItem";
            this.closeBeastCommandPopup();
            this.sfx.pickup();
            this.particles.spawnRing(target.x, target.y, 28, "#ffe27a");
          } else {
            this._touchState.mode = "tapOrPan";
            // Nhấn giữ 380ms không dịch chuyển trên điện thoại -> điều động Sói Thần trực tiếp tới vị trí/mục tiêu chạm!
            this._longPressTimer = setTimeout(() => {
              if (this._touchState.mode === "tapOrPan" && !this._touchState.moved) {
                const curW = this.camera.screenToWorld(sc.x, sc.y);
                this._touchState.mode = "longPressHandled";
                this.hapticPulse(32);
                this.particles.spawnRing(curW.x, curW.y, 48, "#ffe27a");
                this.particles.spawnText(curW.x, curW.y - 32, "🎯 ĐIỀU ĐỘNG SÓI THẦN!", "#ffe27a", 22);
                this.handleDirectBeastTarget(curW.x, curW.y);
              }
            }, 380);
          }
        },
        { passive: false }
      );

      this.canvas.addEventListener(
        "touchmove",
        (e) => {
          if (!this.ready) return;
          e.preventDefault();
          const now = performance.now();

          if (e.touches.length >= 2) {
            if (this._longPressTimer) {
              clearTimeout(this._longPressTimer);
              this._longPressTimer = null;
            }
            this.camera.focusTarget = null;
            const s0 = this.getScreenCoords(e.touches[0]);
            const s1 = this.getScreenCoords(e.touches[1]);
            const dist = Math.max(12, Math.hypot(s1.x - s0.x, s1.y - s0.y));
            const midX = (s0.x + s1.x) * 0.5;
            const midY = (s0.y + s1.y) * 0.5;

            if (this._touchState.mode === "pinch" && this._touchState.pinchDist > 0) {
              const ratio = dist / this._touchState.pinchDist;
              if (Math.abs(ratio - 1) > 0.002) {
                this.camera.setZoomAt(this.camera.zoom * ratio, midX, midY);
              }
              this.camera.cx -= (midX - this._touchState.lastX) / this.camera.zoom;
              this.camera.cy -= (midY - this._touchState.lastY) / this.camera.zoom;
              this.camera.clamp();
            }
            this._touchState.mode = "pinch";
            this._touchState.pinchDist = dist;
            this._touchState.lastX = midX;
            this._touchState.lastY = midY;
            this._touchState.moved = true;
            return;
          }

          const t = e.touches[0];
          const sc = this.getScreenCoords(t);
          this.hand.inside = true;

          if (this._touchState.mode === "blueprintDrag" && this.placingBlueprint) {
            const previewSY = Math.max(24, sc.y - 46);
            this.hand.sx = sc.x;
            this.hand.sy = previewSY;
            const pw = this.camera.screenToWorld(sc.x, previewSY);
            this.hand.wx = pw.x;
            this.hand.wy = pw.y;
            this._touchState.lastX = sc.x;
            this._touchState.lastY = sc.y;
            return;
          }

          if (this._touchState.mode === "spellAim") {
            const aimSY = Math.max(24, sc.y - 34);
            this.hand.sx = sc.x;
            this.hand.sy = aimSY;
            const aw = this.camera.screenToWorld(sc.x, aimSY);
            this.hand.wx = aw.x;
            this.hand.wy = aw.y;
            if (Math.hypot(sc.x - this._touchState.startX, sc.y - this._touchState.startY) > 10) {
              this._touchState.moved = true;
            }
            this._touchState.lastX = sc.x;
            this._touchState.lastY = sc.y;
            return;
          }

          this.hand.pushSample(sc.x, sc.y, this.camera, now);

          const distMoved = Math.hypot(sc.x - this._touchState.startX, sc.y - this._touchState.startY);
          if (distMoved > 6) {
            this._touchState.moved = true;
            if (this._longPressTimer) {
              clearTimeout(this._longPressTimer);
              this._longPressTimer = null;
            }
          }

          if (this._touchState.mode === "tapOrPan" && this._touchState.moved) {
            this.camera.focusTarget = null;
            const dx = sc.x - this._touchState.lastX;
            const dy = sc.y - this._touchState.lastY;
            this.camera.cx -= dx / this.camera.zoom;
            this.camera.cy -= dy / this.camera.zoom;
            this.camera.clamp();
          }

          this._touchState.lastX = sc.x;
          this._touchState.lastY = sc.y;
        },
        { passive: false }
      );

      const finishTouch = (e) => {
        if (!this.ready) return;
        if (this._longPressTimer) {
          clearTimeout(this._longPressTimer);
          this._longPressTimer = null;
        }
        if (this._touchState.mode === "longPressHandled") {
          this._touchState.mode = "none";
          this.hand.inside = false;
          return;
        }
        const now = performance.now();

        // Khi thả 1 trong 2 ngón pinch -> chuyển tiếp êm sang 1 ngón pan không bị nhảy camera hay chạm nhầm!
        if (e.touches && e.touches.length === 1) {
          const rem = this.getScreenCoords(e.touches[0]);
          this._touchState.mode = "tapOrPan";
          this._touchState.startX = rem.x;
          this._touchState.startY = rem.y;
          this._touchState.lastX = rem.x;
          this._touchState.lastY = rem.y;
          this._touchState.moved = true;
          this._touchState.pinchDist = 0;
          return;
        }
        if (e.touches && e.touches.length > 1) return;

        this.hand.isDown = false;
        const t = e.changedTouches && e.changedTouches[0];
        const sc = t ? this.getScreenCoords(t) : { x: this._touchState.lastX, y: this._touchState.lastY };
        const w = this.camera.screenToWorld(sc.x, sc.y);
        const isQuickTap = !this._touchState.moved && now - this._touchState.downTime < 280;

        if (this._touchState.mode === "spellAim") {
          const castX = this._touchState.moved ? this.hand.wx : w.x;
          const castY = this._touchState.moved ? this.hand.wy : w.y;
          if (this.touchMode === "rain") this.castRain(castX, castY);
          else if (this.touchMode === "lightning") this.castLightning(castX, castY);
          else if (this.touchMode === "shield") this.castShield(castX, castY);
          else if (this.touchMode === "meteor") this.castMeteor(castX, castY);
          if (!this.spellLockContinuous) {
            this.setTouchMode("hand");
          }
          this._touchState.mode = "none";
          this.hand.inside = false;
          this.syncHUD();
          return;
        }

        if (this._touchState.mode === "blueprintDrag" && this.placingBlueprint) {
          const bx = this.hand.wx;
          const by = this.hand.wy;
          if (!this.island.canPlaceBuildingAt(bx, by, this.village.buildings, this.altar, this.placingBlueprint)) {
            this.sfx.error();
            const msg = this.placingBlueprint === "dock" ? "Bến Thuyền cần đặt ở bãi cát ven biển!" : "Không thể xây ở đây! Kéo chỗ khác";
            this.particles.spawnText(bx, by - 28, msg, "#ff7c61", 22);
          } else {
            const bld = this.village.placeBlueprint(this.placingBlueprint, bx, by, this.particles, this.sfx);
            if (bld) {
              if (bld.type === "house") this.advanceTutorialStep(2);
              this.ensureBuilderForBlueprint();
              if (this.creature && typeof this.creature.observeGodBuildHelp === "function") {
                this.creature.observeGodBuildHelp(bld, this.particles, this.sfx);
              }
              this.setBlueprintMode(null);
              this.syncHUD();
            }
          }
          this._touchState.mode = "none";
          this.hand.inside = false;
          return;
        }

        if (this.hand.heldItem) {
          const item = this.hand.heldItem;
          this.hand.heldItem = null;
          this.creature.handFeedReady = false;
          this.handleHeldItemDrop(item, w.x, w.y, isQuickTap, true);
        } else if (this._touchState.mode === "tapOrPan" && isQuickTap) {
          if (this.directingBeast) {
            this.handleDirectBeastTarget(w.x, w.y);
          } else {
            this.closeBuildingUpgradePopup();
            const tappedBeachTr = this.findBeachTreasureAt(w.x, w.y, 18);
            if (tappedBeachTr) {
              this.closeBeastCommandPopup();
              this.collectBeachTreasure(tappedBeachTr, "god");
            } else if (this.creature.hitTestHead(w.x, w.y) || this.creature.hitTest(w.x, w.y)) {
              // Chạm vào đầu / thân Thần Thú -> hiện nút nổi Chỉ Định + Tâm Trí!
              this.openBeastCommandPopup();
              this.sfx.pickup();
            } else if (Math.hypot(w.x - this.altar.x, w.y - this.altar.y) <= 88) {
              this.closeBeastCommandPopup();
              this.triggerAltarBloom(true);
            } else {
              this.closeBeastCommandPopup();
              const builtBld = this.findBuiltBuildingAt(w.x, w.y);
              if (builtBld) {
                this.openBuildingUpgradePopup(builtBld);
                this.sfx.pickup();
              }
            }
          }
        }

        this._touchState.mode = "none";
        this.hand.inside = false;
      };

      this.canvas.addEventListener("touchend", finishTouch, { passive: false });
      this.canvas.addEventListener("touchcancel", finishTouch, { passive: false });
      if (this.btnCallWave) {
        this.btnCallWave.addEventListener("click", () => {
          this.sfx.ensureContext();
          if (this.peacePause) {
            this.setPeacePause(false, { silent: true, skipSave: true });
          }
          this.waves.callWaveNow(this.village, this.particles, this.sfx, this.creature);
          this.syncHUD();
        });
      }
      if (this.btnPeacePause) {
        this.btnPeacePause.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setPeacePause(!this.peacePause);
          this.syncHUD();
        });
      }
      this.btnMakeHungry.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.creature.hunger = 92;
        this.creature.learningWindow = null;
        this.creature.decisionCooldown = 0;
        this.creature.aiState = "IDLE";
        this.particles.spawnText(
          this.creature.x,
          this.creature.y - this.creature.drawHeight - 10,
          "Sói đang rất đói!",
          "#ffb347",
          28
        );
        this.syncHUD();
      });

      this.btnZoomIn.addEventListener("click", () => this.camera.adjustZoom(+0.22));
      this.btnZoomOut.addEventListener("click", () => this.camera.adjustZoom(-0.22));
      this.btnZoomReset.addEventListener("click", () => {
        this.syncHudLayoutMetrics();
        this.camera.resetOverview();
      });
      if (this.btnOverviewMenu) {
        this.btnOverviewMenu.addEventListener("click", () => {
          this.setSettingsOpen(false);
          this.syncHudLayoutMetrics();
          this.camera.resetOverview();
        });
      }
      if (this.btnToggleHud) {
        this.btnToggleHud.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setHudHidden(!this.hudHidden);
        });
      }
      if (this.btnRestoreHud) {
        this.btnRestoreHud.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setHudHidden(false);
        });
      }
      if (this.btnHudFitClean) {
        this.btnHudFitClean.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.syncHudLayoutMetrics();
          this.camera.resetOverview();
        });
      }

      const toggleMind = () => {
        const willOpen = this.mindPanel.classList.contains("hidden");
        if (willOpen && this.isCompactMobileHud()) {
          if (this.resExpanded) this.setResTagExpanded(false);
          if (this.roleDock && this.roleDock.classList.contains("is-expanded")) {
            this.setWorkforceExpanded(false, false);
          }
          if (this.settingsPopover && !this.settingsPopover.classList.contains("hidden")) {
            this.setSettingsOpen(false);
          }
          if (this.dockTrayOpen) this.setDockTrayOpen(false);
        }
        this.mindPanel.classList.toggle("hidden");
        if (!this.mindPanel.classList.contains("hidden") && !this.activeMindTab) {
          this.setMindTab("mind");
        }
        this.syncDrawerButtons();
        if (this.tools.popupOpen) this.updateToolPopupPosition();
      };
      this.btnMind.addEventListener("click", toggleMind);
      this.btnCloseMind.addEventListener("click", () => {
        this.mindPanel.classList.add("hidden");
        this.syncDrawerButtons();
        if (this.tools.popupOpen) this.updateToolPopupPosition();
      });

      if (this.btnToggleWorkforce && this.roleDock) {
        this.btnToggleWorkforce.addEventListener("click", (e) => {
          e.stopPropagation();
          const isOpen = this.isMobileWorkforceLayout()
            ? this.roleDock.classList.contains("is-expanded")
            : !this.roleDock.classList.contains("is-collapsed");
          this.setWorkforceExpanded(!isOpen, true);
          requestAnimationFrame(() => this.syncHudLayoutMetrics());
        });
        document.addEventListener("pointerdown", (e) => {
          if (
            this.isMobileWorkforceLayout() &&
            this.roleDock.classList.contains("is-expanded") &&
            !this.roleDock.contains(e.target)
          ) {
            this.setWorkforceExpanded(false, false);
            requestAnimationFrame(() => this.syncHudLayoutMetrics());
          }
        });
      }

      if (this.btnToggleResTag) {
        this.btnToggleResTag.addEventListener("click", (e) => {
          e.stopPropagation();
          this.setResTagExpanded(!this.resExpanded);
        });
      }

      if (this.dockTabButtons) {
        this.dockTabButtons.forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const tab = btn.dataset.dockTab;
            if (this.isCompactMobileHud()) {
              if (this.dockTrayOpen && this.activeDockTab === tab) {
                this.setDockTrayOpen(false);
                return;
              }
              this.setDockTab(tab);
              this.setDockTrayOpen(true);
            } else {
              this.setDockTab(tab);
              requestAnimationFrame(() => this.syncHudLayoutMetrics());
            }
          });
        });
      }

      document.addEventListener("pointerdown", (e) => {
        if (this.resExpanded && this.hudTopBar && !this.hudTopBar.contains(e.target)) {
          this.setResTagExpanded(false);
        }
        if (this.isCompactMobileHud() && this.dockTrayOpen && this.commandDock && !this.commandDock.contains(e.target)) {
          this.setDockTrayOpen(false);
        }
      });

      if (this.btnSettingsMenu && this.settingsPopover) {
        this.btnSettingsMenu.addEventListener("click", (e) => {
          e.stopPropagation();
          const isHidden = this.settingsPopover.classList.contains("hidden");
          this.setSettingsOpen(isHidden);
        });
        document.addEventListener("pointerdown", (e) => {
          if (
            !this.settingsPopover.classList.contains("hidden") &&
            !this.settingsPopover.contains(e.target) &&
            !this.btnSettingsMenu.contains(e.target)
          ) {
            this.setSettingsOpen(false);
          }
        });
      }

      const scheduleViewportResize = () => {
        this.syncOrientationLock();
        this.resizeCanvas();
        clearTimeout(this._orientResizeTimer);
        this._orientResizeTimer = setTimeout(() => {
          this.syncOrientationLock();
          this.resizeCanvas();
          this.syncTouchModeChip();
        }, 160);
      };
      window.addEventListener("resize", () => {
        this.syncOrientationLock();
        this.resizeCanvas();
      });
      window.addEventListener("orientationchange", scheduleViewportResize);
      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", () => {
          this.syncOrientationLock();
          this.resizeCanvas();
        });
      }
      if (this.btnTryLockLandscape) {
        this.btnTryLockLandscape.addEventListener("click", async () => {
          const helper = window.BW2OrientationLock;
          let locked = false;
          try {
            if (document.documentElement && document.documentElement.requestFullscreen && !document.fullscreenElement) {
              await document.documentElement.requestFullscreen();
            }
          } catch (_err) {
            // iOS Safari does not expose standard requestFullscreen on non-video elements
          }
          if (helper) {
            locked = await helper.tryLockScreenLandscape();
          }
          this.syncOrientationLock();
          if (this.portraitLockStatus && this.orientationPaused) {
            this.portraitLockStatus.textContent = locked
              ? "Đang chuyển sang màn hình ngang..."
              : "iPhone Safari yêu cầu bạn xoay ngang thân máy (hãy tắt Khóa hướng dọc ở Trung tâm điều khiển).";
          }
        });
      }
      window.addEventListener(
        "pointerdown",
        () => {
          if (window.BW2OrientationLock && this.isCompactMobileHud()) {
            window.BW2OrientationLock.tryLockScreenLandscape();
          }
        },
        { once: true, passive: true }
      );
      if (typeof ResizeObserver === "function") {
        this._hudMetricsRaf = 0;
        this._hudResizeObserver = new ResizeObserver(() => {
          if (this._hudMetricsRaf) return;
          this._hudMetricsRaf = requestAnimationFrame(() => {
            this._hudMetricsRaf = 0;
            this.syncHudLayoutMetrics();
          });
        });
        if (this.hudTopBar) this._hudResizeObserver.observe(this.hudTopBar);
        if (this.commandDock) this._hudResizeObserver.observe(this.commandDock);
        if (this.roleDock) this._hudResizeObserver.observe(this.roleDock);
      }

      const stepWolfStageLevel = (delta) => {
        if (!this.creature || typeof this.creature.setStageLevel !== "function") return;
        this.sfx.ensureContext();
        const curLv = typeof this.creature.getStageLevel === "function" ? this.creature.getStageLevel() : 1;
        this.creature.setStageLevel(curLv + delta, this.particles, this.sfx);
        if (typeof this.creature.syncCombatStats === "function") {
          this.creature.syncCombatStats(this.village);
        }
        if (this.village && typeof this.village.recalculateMaxMana === "function") {
          this.village.recalculateMaxMana(this.creature);
        }
        this.syncHUD();
        this.syncMindPanel();
        this.saveProgress();
      };
      this._stepWolfStageLevel = stepWolfStageLevel;

      if (this.btnWolfLvDown) {
        this.btnWolfLvDown.addEventListener("click", (e) => {
          e.stopPropagation();
          stepWolfStageLevel(-1);
        });
      }
      if (this.btnWolfLvUp) {
        this.btnWolfLvUp.addEventListener("click", (e) => {
          e.stopPropagation();
          stepWolfStageLevel(1);
        });
      }

      this.btnGrowBoost.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.creature.addGrowth(10, this.particles, this.sfx, { raw: true });
        this.syncHUD();
      });

      this.btnCreatureMiracle.addEventListener("click", () => {
        this.sfx.ensureContext();
        this.creature.castCreatureMiracle({
          particles: this.particles,
          sfx: this.sfx,
          triggerShake: (m, d) => this.triggerShake(m, d),
          onWolfCastRain: (x, y) => this.executeWolfRain(x, y),
          onWolfCastLightning: (x, y) => this.executeWolfLightning(x, y),
        });
        this.syncHUD();
      });

      if (this.btnTabMind) this.btnTabMind.addEventListener("click", () => this.setMindTab("mind"));
      if (this.btnTabEquip) this.btnTabEquip.addEventListener("click", () => this.setMindTab("equip"));
      if (this.btnTabUpgrade) this.btnTabUpgrade.addEventListener("click", () => this.setMindTab("upgrade"));

      if (this.apexUpgradeList) {
        this.apexUpgradeList.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-apex-stat]");
          if (!btn || btn.disabled) return;
          e.stopPropagation();
          this.sfx.ensureContext();
          const statKey = btn.dataset.apexStat;
          const res = this.creature.upgradeApexStat(statKey, this.village, this.particles, this.sfx);
          if (res.ok) {
            const warnEl = this.apexUnlockedBox && this.apexUnlockedBox.querySelector(".apex-inline-warn");
            if (warnEl) warnEl.classList.add("hidden");
            this.saveProgress();
            this.syncHUD();
            this.syncUpgradeUI();
          } else {
            this.sfx.error();
            this.showApexNotice(res.reason);
            this.particles.spawnText(
              this.creature.x,
              this.creature.y - this.creature.drawHeight - 16,
              res.reason,
              "#ff7c61",
              20
            );
          }
        });
      }

      if (this.btnResetApex) {
        this.btnResetApex.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          const res = this.creature.resetApexUpgrades(this.village, this.particles, this.sfx);
          if (res.ok) {
            const warnEl = this.apexUnlockedBox && this.apexUnlockedBox.querySelector(".apex-inline-warn");
            if (warnEl) warnEl.classList.add("hidden");
            this.saveProgress();
            this.syncHUD();
            this.syncUpgradeUI();
          } else {
            this.sfx.error();
            this.showApexNotice(res.reason);
          }
        });
      }

      const bindEndlessForgeBtn = (btn, key) => {
        if (!btn) return;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.sfx.ensureContext();
          const waveNum = this.waves ? this.waves.waveNumber : 0;
          const res = this.creature.upgradeEndlessStat(key, waveNum, this.village, this.particles, this.sfx);
          if (res.ok) {
            this.saveProgress();
            this.syncHUD();
            this.syncUpgradeUI();
          } else {
            this.sfx.error();
            this.showApexNotice(res.reason);
          }
        });
      };
      bindEndlessForgeBtn(this.btnEndlessArmor, "armor");
      bindEndlessForgeBtn(this.btnEndlessMight, "might");

      if (this.equipSlotsGrid) {
        this.equipSlotsGrid.addEventListener("click", (e) => {
          const card = e.target.closest("[data-slot]");
          if (!card || !this.creature.equipment) return;
          const item = this.creature.equipment.equipped[card.dataset.slot];
          if (item) {
            this.creature.equipment.selectedItemId = item.uid;
            this.syncEquipmentUI();
          }
        });
      }

      if (this.btnSalvageCommon) {
        this.btnSalvageCommon.addEventListener("click", () => {
          if (!this.creature.equipment) return;
          const res = this.creature.equipment.salvageAllCommon();
          if (res.count > 0) {
            this.sfx.pickup();
            this.particles.spawnText(this.creature.x, this.creature.y - 45, `💎 Rã ${res.count} đồ Thường -> +${res.essence}💎`, "#9be8ff", 20);
            this.saveProgress();
          } else {
            this.sfx.error();
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnSalvageUpToRare) {
        this.btnSalvageUpToRare.addEventListener("click", () => {
          if (!this.creature.equipment) return;
          const res = this.creature.equipment.salvageUpToRare();
          if (res.count > 0) {
            this.sfx.pickup();
            this.particles.spawnText(this.creature.x, this.creature.y - 45, `💎 Rã ${res.count} đồ ≤ Hiếm -> +${res.essence}💎`, "#9be8ff", 20);
            this.saveProgress();
          } else {
            this.sfx.error();
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnSalvageAll) {
        this.btnSalvageAll.addEventListener("click", () => {
          if (!this.creature.equipment) return;
          const res = this.creature.equipment.salvageAllUnlocked();
          if (res.count > 0) {
            this.sfx.pickup();
            this.particles.spawnText(this.creature.x, this.creature.y - 45, `💎 Rã Hết ${res.count} món mở khóa -> +${res.essence}💎`, "#9be8ff", 20);
            this.saveProgress();
          } else {
            this.sfx.error();
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnAutoSalvage) {
        this.btnAutoSalvage.addEventListener("click", () => {
          const eq = this.creature && this.creature.equipment;
          if (!eq || typeof eq.cycleAutoSalvageTier !== "function") return;
          const tier = eq.cycleAutoSalvageTier();
          if (this.sfx) {
            if (typeof this.sfx.click === "function") this.sfx.click();
            else this.sfx.pickup();
          }
          const labels = {
            off: "Tắt Tự Rã đồ khi nhặt",
            common: "Auto-Rã: Tự rã đồ Thường",
            rare: "Auto-Rã: Tự rã ≤ Hiếm",
            epic: "Auto-Rã: Tự rã ≤ Sử Thi",
          };
          if (this.particles && this.creature) {
            this.particles.spawnText(this.creature.x, this.creature.y - 45, `💎 ${labels[tier] || labels.off}`, "#9be8ff", 19);
          }
          this.syncEquipmentUI();
          this.saveProgress();
        });
      }

      if (this.btnEqToggle) {
        this.btnEqToggle.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const item = eqMgr.getItemById(eqMgr.selectedItemId);
          if (!item) return;
          if (eqMgr.isEquipped(item.uid)) {
            if (eqMgr.unequipSlot(item.slot)) {
              this.creature.syncCombatStats(this.village);
              this.sfx.pickup();
            }
          } else {
            this.creature.equipLootItem(item, this.particles, this.sfx, this.village);
          }
          this.saveProgress();
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnEqEnchant) {
        this.btnEqEnchant.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const res = eqMgr.enchantItem(eqMgr.selectedItemId, this.village);
          if (res.ok) {
            this.creature.syncCombatStats(this.village);
            this.sfx.growUp();
            const name = eqMgr.getItemDisplayName(res.item, this.creature.isEvil());
            const msText =
              res.unlockedMilestone === 15
                ? `👑 +15 THẦN KHÍ! ${name}`
                : res.unlockedMilestone === 10
                ? `★★ +10 ĐỘT PHÁ! ${name}`
                : res.unlockedHidden
                ? `★ +5 DÒNG ẨN! ${name}`
                : `✨ CƯỜNG HÓA ${name}!`;
            this.particles.spawnText(
              this.creature.x,
              this.creature.y - this.creature.drawHeight - 16,
              msText,
              "#ffe27a",
              22
            );
            this.recordEndlessBounty("upgrade", 1);
            this.saveProgress();
          } else {
            this.sfx.error();
            this.particles.spawnText(this.creature.x, this.creature.y - 48, res.reason, "#ff7c61", 19);
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnEqSalvage) {
        this.btnEqSalvage.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const res = eqMgr.salvageItem(eqMgr.selectedItemId);
          if (res.ok) {
            this.sfx.pickup();
            this.particles.spawnText(this.creature.x, this.creature.y - 45, `💎 Phân giải +${res.essence} Kim Cương`, "#9be8ff", 20);
            this.saveProgress();
          } else {
            this.sfx.error();
            if (res.reason) this.particles.spawnText(this.creature.x, this.creature.y - 45, res.reason, "#ff7c61", 19);
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnEqLock) {
        this.btnEqLock.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const res = eqMgr.toggleLockItem(eqMgr.selectedItemId);
          if (res.ok) {
            this.sfx.pickup();
            this.saveProgress();
          }
          this.syncEquipmentUI();
        });
      }

      if (this.btnEqReroll) {
        this.btnEqReroll.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const res = eqMgr.rerollItemStats(eqMgr.selectedItemId);
          if (res.ok) {
            this.creature.syncCombatStats(this.village);
            this.sfx.growUp();
            const name = eqMgr.getItemDisplayName(res.item, this.creature.isEvil());
            this.particles.spawnText(this.creature.x, this.creature.y - 48, `🎲 Tẩy Dòng ${name} (-${res.cost}💎)!`, "#9be8ff", 20);
            this.saveProgress();
          } else {
            this.sfx.error();
            this.particles.spawnText(this.creature.x, this.creature.y - 48, res.reason, "#ff7c61", 19);
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      if (this.btnEqAscend) {
        this.btnEqAscend.addEventListener("click", () => {
          const eqMgr = this.creature.equipment;
          if (!eqMgr || !eqMgr.selectedItemId) return;
          const res = eqMgr.ascendItemRarity(eqMgr.selectedItemId);
          if (res.ok) {
            this.creature.syncCombatStats(this.village);
            this.sfx.growUp();
            const r = RARITIES[res.toRarity] || RARITIES.mythic;
            this.particles.spawnText(this.creature.x, this.creature.y - 52, `⬆ THĂNG PHẨM ${r.name.toUpperCase()} (-${res.cost}💎)!`, r.color || "#ffe27a", 22);
            this.saveProgress();
          } else {
            this.sfx.error();
            this.particles.spawnText(this.creature.x, this.creature.y - 48, res.reason, "#ff7c61", 19);
          }
          this.syncHUD();
          this.syncEquipmentUI();
        });
      }

      const setSettingsBtnLabel = (btn, text) => {
        if (!btn) return;
        const lbl = btn.querySelector(".settings-item-label");
        if (lbl) lbl.textContent = text;
        else btn.textContent = text;
      };
      this._setSettingsBtnLabel = setSettingsBtnLabel;

      const cycleTimeMode = () => {
        const order = ["auto", "day", "sunset", "night"];
        const labels = {
          auto: "☀ Tự động",
          day: "☀ Ban Ngày",
          sunset: "🌅 Hoàng Hôn",
          night: "🌙 Ban Đêm",
        };
        const idx = order.indexOf(this.timeMode);
        this.timeMode = order[(idx + 1) % order.length];
        if (this.btnTimeCycle) {
          setSettingsBtnLabel(this.btnTimeCycle, labels[this.timeMode]);
          this.btnTimeCycle.classList.toggle("is-active", this.timeMode !== "auto");
        }
        this.saveProgress();
      };
      if (this.btnTimeCycle) {
        this.btnTimeCycle.addEventListener("click", cycleTimeMode);
      }

      const toggleMuteSound = () => {
        const muted = this.sfx.toggleMute();
        setSettingsBtnLabel(this.btnMute, muted ? "🔇 Âm: Tắt" : "🔊 Âm: Bật");
        if (this.btnMute) this.btnMute.classList.toggle("is-active", muted);
      };
      this.btnMute.addEventListener("click", toggleMuteSound);

      const toggleDebug = () => {
        this.showDebug = !this.showDebug;
        this.debugMode = this.showDebug;
        this.btnDebug.classList.toggle("is-active", this.showDebug);
        this.debugOnlyEls.forEach((el) => el.classList.toggle("hidden", !this.showDebug));
      };
      this.btnDebug.addEventListener("click", toggleDebug);

      if (this.btnRecords) {
        this.btnRecords.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setSettingsOpen(false);
          this.openRecordsModal();
        });
      }
      if (this.btnCloseRecords) {
        this.btnCloseRecords.addEventListener("click", () => this.closeRecordsModal());
      }
      if (this.btnCloseRecordsFoot) {
        this.btnCloseRecordsFoot.addEventListener("click", () => this.closeRecordsModal());
      }
      if (this.recordsModal) {
        this.recordsModal.addEventListener("click", (e) => {
          if (e.target === this.recordsModal) this.closeRecordsModal();
        });
      }
      if (this.btnAcceptDuel) {
        this.btnAcceptDuel.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.acceptRivalDuel();
        });
      }
      if (this.btnDeclineDuel) {
        this.btnDeclineDuel.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.declineRivalDuel(false);
        });
      }

      if (this.btnAltarBloom) {
        this.btnAltarBloom.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.triggerAltarBloom(true);
        });
      }

      if (this.btnOffering) {
        this.btnOffering.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.performAltarOffering();
        });
      }

      if (this.btnTradeSurplus) {
        this.btnTradeSurplus.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.performSurplusTrade();
        });
      }

      if (this.btnFestival) {
        this.btnFestival.addEventListener("click", () => {
          this.sfx.ensureContext();
          if (this.village.festivalTimer > 0) {
            this.camera.focusOn(this.altar.x, this.altar.y - 12, Math.max(this.camera.fitZoom * 1.45, 0.72));
            this.particles.spawnText(
              this.altar.x,
              this.altar.y - 104,
              `🏮 Lễ Hội đang diễn ra (${Math.ceil(this.village.festivalTimer)}s)!`,
              "#ffe880",
              22
            );
          } else if (this.village.festivalBlessing >= 100) {
            this.village.startFestival({
              creature: this.creature,
              particles: this.particles,
              sfx: this.sfx,
              onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
            });
            this.recordEndlessBounty("festival", 1);
            this.saveProgress();
            this.camera.focusOn(this.altar.x, this.altar.y - 12, Math.max(this.camera.fitZoom * 1.45, 0.72));
          } else if (this.village.festivalBlessing >= 60 && this.village.grain >= 80) {
            // Cho phép mở Lễ Hội chủ động bằng 80 Lúa dư khi Phúc Lành >= 60%!
            this.village.grain -= 80;
            this.village.startFestival({
              creature: this.creature,
              particles: this.particles,
              sfx: this.sfx,
              onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
            });
            this.recordEndlessBounty("festival", 1);
            this.saveProgress();
            this.camera.focusOn(this.altar.x, this.altar.y - 12, Math.max(this.camera.fitZoom * 1.45, 0.72));
          } else {
            this.camera.focusOn(this.altar.x, this.altar.y - 12, Math.max(this.camera.fitZoom * 1.35, 0.68));
            this.particles.spawnText(
              this.altar.x,
              this.altar.y - 94,
              `🏮 Phúc Lành ${Math.floor(this.village.festivalBlessing || 0)}% (Đạt 100% tự mở, hoặc ≥60% + 80 Lúa để mở sớm!)`,
              "#ffe27a",
              20
            );
          }
          this.syncHUD();
        });
      }

      // Mục 1–5: Nút Thời Tiết, Dân Quân, Đại Lễ Kì Tích Đền Thờ & Banner Thỉnh Cầu
      if (this.weatherChip) {
        this.weatherChip.addEventListener("click", () => {
          this.sfx.ensureContext();
          const meta = this.getWeatherMeta(this.weather ? this.weather.kind : "sunny");
          const rem = Math.ceil(Math.max(0, (this.weather && this.weather.timer) || 0));
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 102,
            `${meta.tip} (Còn ${rem}s)`,
            meta.color,
            19
          );
          this.sfx.pickup();
        });
      }
      if (this.btnMilitiaMinus) {
        this.btnMilitiaMinus.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.adjustMilitia(-1);
        });
      }
      if (this.btnMilitiaPlus) {
        this.btnMilitiaPlus.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.adjustMilitia(1);
        });
      }
      if (this.btnMiracleStorm) {
        this.btnMiracleStorm.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.castGrandStorm();
        });
      }
      if (this.btnMiracleGoldRain) {
        this.btnMiracleGoldRain.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.castGoldenRain();
        });
      }
      if (this.btnMiracleTitan) {
        this.btnMiracleTitan.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.castTitanForm();
        });
      }
      if (this.btnMilitaryTech) {
        this.btnMilitaryTech.addEventListener("click", () => {
          this.sfx.ensureContext();
          if (this.village && typeof this.village.upgradeMilitaryTech === "function") {
            const res = this.village.upgradeMilitaryTech(this.particles, this.sfx);
            if (res && res.ok) {
              if (this.creature) {
                this.creature.pushLog(`⚔ Rèn Quân Đảo đạt Lv.${res.level} (+${Math.round((res.mult - 1) * 100)}% HP & ST Dân Quân + Tháp Canh)!`);
              }
              this.syncHUD();
              this.syncExpansionHUD();
              this.saveProgress();
            }
          }
        });
      }
      if (this.btnPetitionFocus) {
        this.btnPetitionFocus.addEventListener("click", () => {
          this.sfx.ensureContext();
          const v = this.getPetitionVillager();
          if (v) {
            this.camera.focusOn(v.x, v.y, Math.max(this.camera.fitZoom * 1.5, 0.78));
            this.particles.spawnRing(v.x, v.y - 6, 48, "#ffe27a");
            this.sfx.pickup();
          }
        });
      }
      if (this.btnPetitionAction) {
        this.btnPetitionAction.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.handlePetitionQuickAction();
        });
      }
      if (this.btnPetitionEvil) {
        this.btnPetitionEvil.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.resolveActivePetition("evil");
        });
      }

      if (this.btnManualSave) {
        this.btnManualSave.addEventListener("click", () => {
          this.sfx.ensureContext();
          const ok = this.saveProgress({ manual: true });
          if (ok) {
            this.sfx.pickup();
            this.btnManualSave.classList.add("is-saved-flash");
            if (this.saveTimeMeta) this.saveTimeMeta.textContent = "Đã lưu!";
            if (this._saveFlashTimer) clearTimeout(this._saveFlashTimer);
            this._saveFlashTimer = setTimeout(() => {
              this._saveFlashTimer = null;
              if (this.btnManualSave) this.btnManualSave.classList.remove("is-saved-flash");
              this.syncSaveTimeMeta();
            }, 1800);
          } else {
            this.sfx.error();
            if (this.saveTimeMeta) this.saveTimeMeta.textContent = "Lỗi lưu";
          }
        });
      }

      if (this.btnExportSave) {
        this.btnExportSave.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.exportSaveCode();
        });
      }

      if (this.btnImportSave) {
        this.btnImportSave.addEventListener("click", () => {
          this.sfx.ensureContext();
          const input = window.prompt("Dán mã Save (Base64 hoặc JSON) vào đây:");
          if (!input || !input.trim()) return;
          this.importSaveCode(input, { reload: true });
        });
      }

      if (this.btnResetSave) {
        this.btnResetSave.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.setSettingsOpen(false);
          this.openResetConfirmModal();
        });
      }

      if (this.btnCancelResetModal) {
        this.btnCancelResetModal.addEventListener("click", () => {
          this.closeResetConfirmModal();
        });
      }

      if (this.difficultyToggleButtons && this.difficultyToggleButtons.length > 0) {
        this.difficultyToggleButtons.forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.sfx.ensureContext();
            this.setNewGameDifficulty(btn.dataset.newDifficulty);
          });
        });
      }

      if (this.btnConfirmResetModal) {
        this.btnConfirmResetModal.addEventListener("click", () => {
          this.sfx.ensureContext();
          this.resetProgressInPlace({ announce: true, difficulty: this.selectedNewDifficulty });
        });
      }

      if (this.resetConfirmModal) {
        this.resetConfirmModal.addEventListener("click", (e) => {
          if (e.target === this.resetConfirmModal) {
            this.closeResetConfirmModal();
          }
        });
      }

      if (this.btnChoiceContinue) {
        this.btnChoiceContinue.addEventListener("click", () => {
          this.sfx.ensureContext();
          const data = this._pendingSaveData || this.inspectSavedProgress();
          this._pendingSaveData = null;
          if (data) {
            this.loadProgress(data);
          }
          this.closeSaveChoiceModal();
          this.sessionState = "PLAYING";
          this.autoSaveTimer = 0;
          this.sfx.growUp();
          this.syncHUD();
          this.syncEquipmentUI();
          this.syncMindPanel();
          this.syncSaveTimeMeta();
          this.particles.spawnText(
            this.altar.x,
            this.altar.y - 84,
            `✦ Chào mừng trở lại Đảo Thần Thoại (${this.getTotalPop()} dân · ${this.village.buildings.length} công trình)!`,
            "#ffe27a",
            22
          );
        });
      }

      if (this.btnChoiceNewGame) {
        this.btnChoiceNewGame.addEventListener("click", () => {
          if (this.saveChoiceActions) this.saveChoiceActions.classList.add("hidden");
          if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.remove("hidden");
        });
      }

      if (this.btnChoiceCancelNew) {
        this.btnChoiceCancelNew.addEventListener("click", () => {
          if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.add("hidden");
          if (this.saveChoiceActions) this.saveChoiceActions.classList.remove("hidden");
        });
      }

      if (this.btnChoiceConfirmNew) {
        this.btnChoiceConfirmNew.addEventListener("click", () => {
          this.sfx.ensureContext();
          this._pendingSaveData = null;
          this.resetProgressInPlace({ announce: true, difficulty: this.selectedNewDifficulty });
        });
      }

      // Lưu an toàn trên cả Desktop, iOS Safari và môi trường iframe nhúng (chỉ lưu khi đang PLAYING)
      window.addEventListener("beforeunload", () => this.saveProgress({ passive: true }));
      window.addEventListener("pagehide", () => this.saveProgress({ passive: true }));
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          this.saveProgress({ passive: true });
        }
      });

      window.addEventListener("keydown", (e) => {
        const isSaveChoiceOpen = this.saveChoiceModal && !this.saveChoiceModal.classList.contains("hidden");
        const isResetModalOpen = this.resetConfirmModal && !this.resetConfirmModal.classList.contains("hidden");
        if (isSaveChoiceOpen) return;
        const activeTag = document.activeElement ? document.activeElement.tagName : "";
        const isTypingInput =
          activeTag === "INPUT" ||
          activeTag === "TEXTAREA" ||
          activeTag === "SELECT" ||
          Boolean(document.activeElement && document.activeElement.isContentEditable);
        if (isTypingInput && e.code !== "Escape") return;
        if (isResetModalOpen) {
          if (e.code === "Escape") {
            e.preventDefault();
            this.closeResetConfirmModal();
          }
          return;
        }
        this.camera.keys.add(e.code);
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "F3"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "Escape") {
          if (this.recordsModal && !this.recordsModal.classList.contains("hidden")) {
            this.closeRecordsModal();
          } else if (this.blessingDraftOpen && this.blessingDraftAllowClose) {
            this.closeBlessingDraft();
          } else if (this.directingBeast) {
            this.setDirectingBeast(false);
          } else if (this.beastPopupOpen) {
            this.closeBeastCommandPopup();
          } else if (this.settingsPopover && !this.settingsPopover.classList.contains("hidden")) {
            this.setSettingsOpen(false);
          } else if (this.selectedBuilding) this.closeBuildingUpgradePopup();
          else if (this.tools.popupOpen) this.setToolPopupOpen(false);
          else if (this.placingBlueprint) this.setBlueprintMode(null);
          else if (this.touchMode && this.touchMode !== "hand") this.setTouchMode("hand");
          else if (this.tools.isTrainingTool()) this.selectTool("hand");
          else if (this.mindPanel && !this.mindPanel.classList.contains("hidden")) {
            this.mindPanel.classList.add("hidden");
            this.syncDrawerButtons();
          }
        } else if (e.code === "KeyB") {
          this.setDockTab("build");
        } else if (e.code === "KeyE") {
          if (e.shiftKey) this.setDockTab("spell");
          else this.triggerQuakeRoar();
        } else if (e.code === "KeyF") {
          this.setDockTab("altar");
        } else if (e.code === "KeyG" && this.btnCallWave) {
          this.btnCallWave.click();
        } else if (e.code === "KeyP" && this.btnPeacePause && !this.btnPeacePause.classList.contains("hidden")) {
          this.btnPeacePause.click();
        } else if (e.code === "KeyC") {
          toggleMind();
        } else if (e.code === "KeyI") {
          const isOpen = !this.mindPanel.classList.contains("hidden");
          if (isOpen && this.activeMindTab === "equip") {
            this.mindPanel.classList.add("hidden");
          } else {
            this.mindPanel.classList.remove("hidden");
            this.setMindTab("equip");
          }
          this.syncDrawerButtons();
        } else if (e.code === "KeyT") {
          if (e.shiftKey) cycleTimeMode();
          else this.triggerAegisCoat();
        } else if (e.code === "F3") {
          toggleDebug();
        } else if (e.code === "KeyK" && (this.showDebug || this.debugMode)) {
          this.spawnKrakenNear({ shoreX: this.creature.x, shoreY: this.creature.y });
        } else if (e.code === "KeyD" && (this.showDebug || this.debugMode)) {
          this.triggerRivalDuelChallenge({ force: true });
        } else if (e.code === "KeyM") {
          toggleMuteSound();
        } else if (e.code === "Digit1") {
          this.setBlueprintMode(null);
          this.setTouchMode("rain");
        } else if (e.code === "Digit2") {
          this.setBlueprintMode(null);
          this.setTouchMode("lightning");
        } else if (e.code === "Digit3") {
          this.setBlueprintMode(null);
          this.setTouchMode("shield");
        } else if (e.code === "Digit4") {
          this.setBlueprintMode(null);
          this.setTouchMode("meteor");
        } else if (e.code === "KeyQ") {
          this.triggerLv7Skill();
        } else if (e.code === "KeyR" && this.btnWolfUlt) {
          this.btnWolfUlt.click();
        } else if (e.code === "KeyH") {
          this.setHudHidden(!this.hudHidden);
        } else if (e.code === "Digit0" || e.code === "Numpad0") {
          this.syncHudLayoutMetrics();
          this.camera.resetOverview();
        } else if (e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+") {
          if (typeof this._stepWolfStageLevel === "function") this._stepWolfStageLevel(1);
        } else if (e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-") {
          if (typeof this._stepWolfStageLevel === "function") this._stepWolfStageLevel(-1);
        }
      });

      window.addEventListener("keyup", (e) => {
        this.camera.keys.delete(e.code);
      });

      window.addEventListener("blur", () => {
        this.camera.keys.clear();
        this.camera.isPanning = false;
      });

      this.initPcTooltips();
    }

    /** Tooltip hiện tức thì khi rê chuột trên PC (min-width: 961px & hover: hover), giữ nguyên Mobile 100% */
    initPcTooltips() {
      const tipEl = document.getElementById("pcTooltip");
      if (!tipEl || this._pcTooltipsBound) return;
      this._pcTooltipsBound = true;
      const mq = window.matchMedia ? window.matchMedia("(min-width: 961px) and (hover: hover)") : null;
      const TIP_SCOPE = ".command-dock, .hud-top-bar, .workforce-rail";
      let activeEl = null;

      const isPcHover = (e) => {
        if (mq && !mq.matches) return false;
        if (e && e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return false;
        return true;
      };

      const restoreTitle = (el) => {
        if (!el || !el.dataset || !el.dataset.pcTipSaved) return;
        if (!el.hasAttribute("title")) {
          el.setAttribute("title", el.dataset.pcTipSaved);
        }
        delete el.dataset.pcTipSaved;
      };

      const hideTip = () => {
        if (activeEl) {
          restoreTitle(activeEl);
          activeEl = null;
        }
        tipEl.classList.remove("is-visible");
        tipEl.classList.add("hidden");
        tipEl.setAttribute("aria-hidden", "true");
      };
      this._hidePcTooltip = hideTip;

      const positionTip = (target) => {
        const rect = target.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const tipW = tipEl.offsetWidth || 200;
        const tipH = tipEl.offsetHeight || 36;
        let left = rect.left + rect.width / 2 - tipW / 2;
        left = Math.max(10, Math.min(vw - tipW - 10, left));
        const showBelow = rect.top < tipH + 18;
        let top = showBelow ? rect.bottom + 8 : rect.top - tipH - 8;
        top = Math.max(8, Math.min(vh - tipH - 8, top));
        tipEl.style.left = `${Math.round(left)}px`;
        tipEl.style.top = `${Math.round(top)}px`;
      };

      const showTip = (target) => {
        if (!target) return;
        // Không hiện tooltip đè lên menu Cài đặt hoặc Ngăn kéo Tâm Trí đang mở
        const settingsOpen = Boolean(this.settingsPopover && !this.settingsPopover.classList.contains("hidden"));
        const mindOpen = Boolean(this.mindPanel && !this.mindPanel.classList.contains("hidden"));
        if (settingsOpen && (target === this.btnSettingsMenu || (this.btnSettingsMenu && this.btnSettingsMenu.contains(target)))) {
          hideTip();
          return;
        }
        if (mindOpen && (target === this.btnMind || (this.btnMind && this.btnMind.contains(target)))) {
          hideTip();
          return;
        }
        const liveTitle = target.getAttribute("title");
        const text = (liveTitle || target.dataset.pcTipSaved || "").trim();
        if (!text) return;
        if (activeEl && activeEl !== target) {
          restoreTitle(activeEl);
        }
        activeEl = target;
        if (liveTitle) {
          target.dataset.pcTipSaved = liveTitle;
          target.removeAttribute("title");
        }
        const hk = (target.dataset && target.dataset.hotkey) || "";
        tipEl.textContent = text;
        if (hk && !text.includes(hk)) {
          const badge = document.createElement("span");
          badge.className = "pc-tooltip-kbd";
          badge.textContent = hk;
          tipEl.appendChild(badge);
        }
        tipEl.classList.remove("hidden");
        tipEl.setAttribute("aria-hidden", "false");
        positionTip(target);
        tipEl.classList.add("is-visible");
      };

      document.addEventListener("pointerover", (e) => {
        if (!isPcHover(e)) return;
        const raw = e.target && e.target.closest ? e.target.closest("[title], [data-pc-tip-saved]") : null;
        if (!raw || !raw.closest(TIP_SCOPE)) {
          if (activeEl) hideTip();
          return;
        }
        if (raw === activeEl) return;
        showTip(raw);
      });

      document.addEventListener("pointerout", (e) => {
        if (!activeEl) return;
        const next = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest("[title], [data-pc-tip-saved]") : null;
        if (next === activeEl) return;
        if (!next || !next.closest(TIP_SCOPE)) {
          hideTip();
        }
      });

      document.addEventListener("pointerdown", hideTip, true);
      window.addEventListener("blur", hideTip);
      window.addEventListener("resize", hideTip);
    }

    formatCompactStat(val) {
      const n = Math.floor(Number(val) || 0);
      return n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(n);
    }

    syncHUD() {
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
        this.chipMana.title = `Tinh Thần Lực / Niềm Tin (${Math.floor(this.village.mana)}/${mb.total}, trần tối đa 600) · Đền: ${mb.base} · Đài Thần: +${mb.shrineBonus} · Kỳ Quan: +${mb.wonderBonus} · Cấp Sói: +${mb.stageBonus} · Đột Phá: +${mb.apexBonus}`;
      }
      if (this.statDiamondEl && c.equipment) {
        const diaVal = Math.floor(c.equipment.essence || 0);
        this.statDiamondEl.textContent = this.formatCompactStat(diaVal);
        if (this.statDiamondEl.parentElement) {
          this.statDiamondEl.parentElement.title = `Kim Cương: ${diaVal} (Nhận từ Hiến Tế, Nhiệm Vụ, Sự Kiện Đảo & Phân Giải Trang Bị · dùng Cường Hóa và Nâng Cấp Sói Mức 10)`;
        }
      }
      if (this.tagPop) {
        this.tagPop.textContent = `${alivePop}/${maxPop}`;
        if (this.tagPop.parentElement) this.tagPop.parentElement.title = popTooltip;
      }
      if (this.tagMana) this.tagMana.textContent = String(Math.floor(this.village.mana));
      if (this.tagDiamond && c.equipment) {
        this.tagDiamond.textContent = this.formatCompactStat(c.equipment.essence || 0);
      }
      this.statImpEl.textContent = String(this.village.getImpressiveness());

      // Đếm nhân lực theo từng nghề + Rảnh + Em bé + Cảnh báo thiếu tài nguyên / thiếu thợ!
      const roleCounts = { lumberjack: 0, miner: 0, farmer: 0, builder: 0, worshipper: 0, idle: 0, children: 0 };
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
      if (this.cntBuilder) this.cntBuilder.textContent = String(roleCounts.builder);
      if (this.cntWorshipper) this.cntWorshipper.textContent = String(roleCounts.worshipper);
      if (this.cntIdle) this.cntIdle.textContent = String(roleCounts.idle);
      if (this.cntChildren) this.cntChildren.textContent = String(roleCounts.children);

      const needWood = this.village.wood < 55 || roleCounts.lumberjack === 0;
      const needStone = this.village.stone < 35 || roleCounts.miner === 0;
      const needGrain = this.village.grain < 35 || roleCounts.farmer === 0;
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
          let hasWolfAlert = false;
          if (c && c.equipment && Array.isArray(c.equipment.inventory) && c.equipment.inventory.length > 0) {
            hasWolfAlert = true;
          } else if (c && typeof c.isApexUnlocked === "function" && c.isApexUnlocked()) {
            const curMana = this.village ? Math.floor(this.village.mana) : 0;
            const curDia = c.equipment ? c.equipment.essence : 0;
            const keys = ["hp", "atk", "speed", "magic"];
            for (const k of keys) {
              const cost = typeof c.getApexUpgradeCost === "function" ? c.getApexUpgradeCost(k) : null;
              if (cost && curMana >= cost.mana && curDia >= cost.diamond) {
                hasWolfAlert = true;
                break;
              }
            }
          }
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
          const capText = `${cur}/${max}`;
          if (capEl.textContent !== capText) capEl.textContent = capText;
          capEl.classList.toggle("is-max", !canMore);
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
      this.mindBondText.textContent = `${c.getBondLabel()} (${c.bond > 0 ? "+" : ""}${Math.round(c.bond)})`;
      if (this.mindCreativityText) this.mindCreativityText.textContent = `${Math.round(c.creativity)}%`;
      const rainPct = Math.round(c.spellKnowledge ? c.spellKnowledge.rain : 0);
      const lightPct = Math.round(c.spellKnowledge ? c.spellKnowledge.lightning : 0);
      if (this.mindSpellRainPct) this.mindSpellRainPct.textContent = `${rainPct}%`;
      if (this.mindSpellRainFill) this.mindSpellRainFill.style.width = `${rainPct}%`;
      if (this.mindSpellLightPct) this.mindSpellLightPct.textContent = `${lightPct}%`;
      if (this.mindSpellLightFill) this.mindSpellLightFill.style.width = `${lightPct}%`;
      this.mindThoughtEl.textContent = c.currentThought;

      const arch = typeof c.getArchetype === "function" ? c.getArchetype() : null;
      if (this.mindPersonalityTitle && c.getPersonalityTitle) {
        this.mindPersonalityTitle.textContent = c.getPersonalityTitle();
        if (arch && arch.color) this.mindPersonalityTitle.style.color = arch.color;
      }
      if (arch) {
        if (this.mindPersonalityBox) {
          this.mindPersonalityBox.style.borderColor = arch.id !== "origin" ? arch.color : "#44606e";
        }
        if (this.mindArchPassive) this.mindArchPassive.textContent = `✦ Nội tại: ${arch.passiveShort}`;
        if (this.mindArchUlt) this.mindArchUlt.textContent = `🌟 Tuyệt kỹ: ${arch.ultName} — ${arch.ultShort}`;
        if (this.mindArchHint) this.mindArchHint.textContent = arch.hint;
      }
      if (c.personality) {
        const kVal = Math.round(c.personality.kindness);
        const dVal = Math.round(c.personality.diligence);
        const aVal = Math.round(c.personality.autonomy);
        const sVal = Math.round(c.personality.spirituality);
        if (this.pFillKind) this.pFillKind.style.width = `${kVal}%`;
        if (this.pFillDil) this.pFillDil.style.width = `${dVal}%`;
        if (this.pFillAuto) this.pFillAuto.style.width = `${aVal}%`;
        if (this.pFillSpir) this.pFillSpir.style.width = `${sVal}%`;
        if (this.pValKind) this.pValKind.textContent = String(kVal);
        if (this.pValDil) this.pValDil.textContent = String(dVal);
        if (this.pValAuto) this.pValAuto.textContent = String(aVal);
        if (this.pValSpir) this.pValSpir.textContent = String(sVal);
      }
      if (this.archPathGrid && typeof c.getArchetypeProgress === "function") {
        const list = c.getArchetypeProgress();
        const sig = list.map((it) => `${it.id}:${it.pct}:${it.active ? 1 : 0}`).join("|");
        if (this._lastArchPathSig !== sig) {
          this._lastArchPathSig = sig;
          this.archPathGrid.innerHTML = list
            .map(
              (it) =>
                `<div class="arch-path-tile ${it.active ? "is-active" : ""}" style="--arch-col:${it.color}" title="${it.icon} ${it.name} (${it.pct}%)">` +
                `<span class="arch-tile-ico">${it.icon}</span>` +
                `<span class="arch-tile-name">${it.short}</span>` +
                `<span class="arch-tile-pct">${it.active ? "★" : `${it.pct}%`}</span>` +
                `<span class="arch-tile-bar"><span style="width:${it.pct}%;background:${it.color}"></span></span>` +
                `</div>`
            )
            .join("");
        }
      }

      for (const [key, els] of Object.entries(this.mindWeightEls)) {
        if (!els || !els.fill || !els.val) continue;
        const wVal = c.weights[key] ?? 1;
        els.fill.style.width = `${Math.round((wVal / 3.0) * 100)}%`;
        const dec = c.habitDecrees ? c.habitDecrees[key] : null;
        els.val.textContent = dec === "allow" ? "✅" : dec === "forbid" ? "❌" : dec === "free" ? "⚖" : "?";
        els.val.classList.toggle("is-allow", dec === "allow");
        els.val.classList.toggle("is-forbid", dec === "forbid");
        els.val.classList.toggle("is-free", dec === "free");
      }

      // Đồng bộ danh sách 20 Tương Tác Đảo trong Bảng Tâm Trí (nhấp để đổi nhanh ✅ / ❌ / ⚖)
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
            this.creature.cycleHabitDecree(act);
            this.sfx.pickup();
            this.saveProgress();
            this.syncHUD();
          });
        }
        const sig = islandKeys.map((k) => `${k}:${c.habitDecrees[k] || "?"}`).join("|");
        if (this._lastIslandDecreeSig !== sig) {
          this._lastIslandDecreeSig = sig;
          const decidedCount = islandKeys.filter((k) => Boolean(c.habitDecrees[k])).length;
          if (this.islandDecreeCount) this.islandDecreeCount.textContent = `${decidedCount}/${islandKeys.length}`;
          this.islandDecreeList.innerHTML = islandKeys
            .map((k) => {
              const dec = c.habitDecrees[k];
              const icon = (islandMeta[k] && islandMeta[k].icon) || "✦";
              const label = ACTION_LABELS[k] || k;
              const badge = dec === "allow" ? "✅" : dec === "forbid" ? "❌" : dec === "free" ? "⚖" : "?";
              const cls = dec === "allow" ? "is-allow" : dec === "forbid" ? "is-forbid" : dec === "free" ? "is-free" : "";
              return `<div class="island-decree-row"><span>${icon} ${label}</span><button class="mw-decree-btn ${cls}" type="button" data-island-decree="${k}" title="Nhấp để đổi Thánh Chỉ">${badge}</button></div>`;
            })
            .join("");
        }
      }

      if (this._lastLogSig !== c.memoryLog.join("|")) {
        this._lastLogSig = c.memoryLog.join("|");
        this.mindLogEl.innerHTML = c.memoryLog.map((line) => `<li>${line}</li>`).join("");
      }

      const miracleReady = c.canUseMiracle();
      this.btnCreatureMiracle.classList.toggle("is-dim", !miracleReady);
      if (rainPct < 100 && lightPct < 100) {
        this.btnCreatureMiracle.textContent = `Học Phép (Mưa ${rainPct}% · Sét ${lightPct}%)`;
      } else if (c.isEvil() && lightPct >= 100) {
        this.btnCreatureMiracle.textContent = "⚡ Sói Niệm Sét";
      } else if (rainPct >= 100) {
        this.btnCreatureMiracle.textContent = "☁ Sói Niệm Mưa";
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
      if (rainPct >= 100 || lightPct >= 100) {
        this.recordTrialProgress("spell_master", 1);
      }
      if (c.equipment && SLOT_ORDER.some((s) => Boolean(c.equipment.equipped[s]))) {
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
      if (this.btnTradeSurplus) {
        const hasMarket = this.village.getBuiltCount("market") > 0;
        const wNeed = 72;
        const gNeed = 64;
        const canTrade = hasMarket && this.village.wood >= wNeed && this.village.grain >= gNeed;
        this.btnTradeSurplus.classList.toggle("is-dim", !canTrade);
        const sm = this.btnTradeSurplus.querySelector("small");
        if (sm) sm.textContent = hasMarket ? `${wNeed}G·${gNeed}L` : "🔒 Cần Chợ";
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
        const unlocked = typeof c.isApexUnlocked === "function" && c.isApexUnlocked();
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
    }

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
    }

    /** Thu nhặt 1 trang bị rơi: chỉ tự mặc khi ô đó đang TRỐNG, còn đã có đồ thì cất gọn vào Kho (chống tự mặc đè) */
    collectLootItem(lootItem, fxX = this.creature?.x || 0, fxY = this.creature?.y || 0) {
      const eq = this.creature && this.creature.equipment;
      if (!eq || !lootItem) return { action: "none" };
      const slotOccupied = Boolean(eq.equipped && eq.equipped[lootItem.slot]);
      if (!slotOccupied) {
        this.creature.equipLootItem(lootItem, this.particles, this.sfx, this.village);
        this.syncEquipmentUI();
        this.syncHUD();
        return { action: "equipped" };
      }
      const res = eq.addToInventory(lootItem);
      const name = eq.getItemDisplayName(lootItem, this.creature.isEvil());
      if (this.sfx) this.sfx.pickup();
      if (this.particles) {
        const msg = res.stored
          ? res.salvagedEssence > 0
            ? `🎒 Đã cất vào Kho: ${name} (rã đồ cũ +${res.salvagedEssence}💎)`
            : `🎒 Đã cất vào Kho: ${name}`
          : res.autoSalvaged
            ? `💎 Tự rã ${name} (+${res.salvagedEssence}💎)`
            : `💎 Kho đầy -> Tự rã +${res.salvagedEssence} Kim Cương`;
        this.particles.spawnText(fxX, fxY - 28, msg, "#9be8ff", 20);
      }
      this.syncEquipmentUI();
      this.syncHUD();
      return { action: res.stored ? "stored" : "salvaged", res };
    }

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
    }

    /** Đồng bộ Tab Nâng Cấp Thần Lực Cự Thú (Mở khóa tại Mức 10 — ≥90% Trưởng Thành) */
    syncUpgradeUI() {
      const c = this.creature;
      if (!c) return;
      const unlocked = typeof c.isApexUnlocked === "function" && c.isApexUnlocked();
      if (this.apexLockedBox) this.apexLockedBox.classList.toggle("hidden", unlocked);
      if (this.apexUnlockedBox) this.apexUnlockedBox.classList.toggle("hidden", !unlocked);

      if (!unlocked) {
        const pct = Math.min(90, Math.max(0, c.growth || 0));
        if (this.apexUnlockPct) this.apexUnlockPct.textContent = `${pct.toFixed(1)}% / 90%`;
        if (this.apexUnlockFill) this.apexUnlockFill.style.width = `${Math.min(100, (pct / 90) * 100)}%`;
        return;
      }

      const curDiamond = Math.floor((c.equipment && c.equipment.essence) || 0);
      const totalPoints = typeof c.getTotalApexPoints === "function" ? c.getTotalApexPoints() : 0;
      const maxPoints = typeof c.getMaxApexPoints === "function" ? c.getMaxApexPoints() : 20;
      const capReached = totalPoints >= maxPoints;
      if (this.apexDiamondVal) this.apexDiamondVal.textContent = String(curDiamond);
      if (this.apexPointsVal) this.apexPointsVal.textContent = `${totalPoints}/${maxPoints}`;
      if (this.btnResetApex) {
        const canResetApex = totalPoints > 0 && curDiamond >= 80;
        this.btnResetApex.classList.toggle("is-dim", !canResetApex);
        this.btnResetApex.disabled = totalPoints <= 0;
      }

      // Lò Luyện Kim Cương Vô Hạn (mở khóa từ Đợt 11+)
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
            this.btnEndlessMight.textContent = `⚔ Rèn Lực Vô Hạn (Lv.${mightCost.level} · ${mightCost.diamond}💎)`;
            this.btnEndlessMight.classList.toggle("is-dim", curDiamond < mightCost.diamond);
          }
        }
      }

      if (!this.apexUpgradeList) return;
      const defs = c.getApexUpgradeDefs();
      const up = c.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      const order = ["hp", "atk", "speed", "magic", "defense"];
      const items = order.map((key) => {
        const def = defs[key];
        const lv = Math.max(0, Math.floor(up[key] || 0));
        const isMax = Boolean(def.maxLevel && lv >= def.maxLevel);
        const cost = c.getApexUpgradeCost(key);
        const canAfford = !isMax && !capReached && curDiamond >= cost.diamond;
        return { key, def, lv, isMax, cost, canAfford };
      });

      const sig = `${totalPoints}/${maxPoints}|${curDiamond}|` + items.map((it) => `${it.key}:${it.lv}:${it.isMax ? 1 : 0}:${it.canAfford ? 1 : 0}`).join("|");
      if (this._lastApexSig === sig) return;
      this._lastApexSig = sig;

      const bonuses = c.getApexBonuses();
      const bonusSummaries = {
        hp: `Đang cộng: +${bonuses.allyDmgBonusPct}% ST Dân Quân & Tháp · -${bonuses.auraWeakenPct}% ST quái`,
        atk: `Đang cộng: +${bonuses.bossDmgBonusPct}% ST Boss/Kraken · -${bonuses.bossDmgReducePct}% ST nhận`,
        speed: `Đang cộng: -${bonuses.lv7CdReducePct}% Hồi Lv 7 · +${bonuses.ultPowerBonusPct}% ST & bán kính Tuyệt Kỹ`,
        magic: `Đang cộng: -${bonuses.spellCostReducePct}% Mana 4 phép · +${bonuses.harvestBonusPct}% sản lượng đảo`,
        defense: `Đang cộng: +${bonuses.defenseDamageReducePct}% Giảm ST · +${bonuses.defenseMaxHpPct}% MaxHP · -${bonuses.defenseCrowdReducePct}% ST khi ≥3 quái`,
      };

      this.apexUpgradeList.innerHTML = items
        .map(({ key, def, lv, isMax, cost, canAfford }) => {
          const lvLabel = def.maxLevel ? `Lv.${lv}/${def.maxLevel}` : `Lv.${lv}`;
          const btnDisabled = isMax || capReached;
          const btnText = isMax
            ? `★ ĐÃ THỨC TỈNH LV.${def.maxLevel}`
            : capReached
              ? `🔒 Đạt trần ${maxPoints}/${maxPoints} điểm`
              : `⬆ Nâng Cấp (${cost.diamond}💎)`;
          return `
            <div class="apex-card">
              <div class="apex-card-head">
                <span class="apex-card-name">${def.icon} ${def.name}</span>
                <span class="apex-card-lv">${lvLabel}</span>
              </div>
              <div class="apex-card-bonus">${bonusSummaries[key]}</div>
              <div class="apex-card-next">Mỗi cấp: ${def.perLevelText}</div>
              <div class="apex-card-capstone${isMax ? " is-unlocked" : ""}">
                ★ Thức Tỉnh Lv.8 (${def.capstoneTitle}): ${def.capstoneDesc}
              </div>
              <button class="mythic-btn ${!btnDisabled && canAfford ? "btn-gold" : "is-dim"} apex-card-btn" type="button" data-apex-stat="${key}" ${btnDisabled ? "disabled" : ""}>
                ${btnText}
              </button>
            </div>
          `;
        })
        .join("");
    }

    syncEquipmentUI() {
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
          if (this.btnEqReroll) {
            const rrCost = eqMgr.getRerollCost().diamond;
            this.btnEqReroll.textContent = `🎲 Tẩy (${rrCost}💎)`;
            this.btnEqReroll.classList.toggle("is-dim", eqMgr.essence < rrCost);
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
    }

    /** Tìm công trình đã xây xong tại vị trí click (để mở popup nâng cấp Cấp 1 -> 3) */
    findBuiltBuildingAt(wx, wy) {
      for (const b of this.village.buildings) {
        if (!b.alive || !b.built) continue;
        if (Math.hypot(wx - b.x, wy - (b.y - 22)) <= Math.max(38, b.solidRadius + 8)) {
          return b;
        }
      }
      return null;
    }

    openBuildingUpgradePopup(bld) {
      if (!bld || !bld.alive || !bld.built || !this.buildingUpgradePopup) return;
      this.selectedBuilding = bld;
      const cost = bld.getUpgradeCost();
      if (this.buTitle) {
        this.buTitle.textContent = `${bld.name.toUpperCase()} · CẤP ${bld.level || 1}/${bld.maxLevel || 3}`;
      }
      const benefitMap = {
        house: "+2 Dân tối đa · +45% HP · +Tráng lệ",
        granary: "+35% sản lượng Lúa · +45% HP",
        dock: "+55% sản lượng Cá đánh bắt · Tăng tỷ lệ Rương Kho Báu · +45% HP",
        market: "+75% Kim Cương giao thương mỗi kỳ · +45% HP",
        school: "+18% tốc độ dân & lớn nhanh · +45% tốc độ Sói học phép",
        tower: bld.level === 2 ? "Bắn 2 mục tiêu cùng lúc! · +Sát thương" : "+25% tốc bắn & sát thương · +45% HP",
        shrine: "+40% buff HP & ATK cho Sói Thần",
        wonder: "+45% Tráng lệ & tốc độ hồi Mana Đền",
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
          this.btnConfirmBuildUpgrade.textContent = `⬆ Nâng Cấp (${cost.wood}G·${cost.stone}Đ${cost.essence ? `·${cost.essence}💎` : ""})`;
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
    }

    closeBuildingUpgradePopup() {
      this.selectedBuilding = null;
      this._demolishConfirmId = null;
      if (this.btnDemolishBuilding) {
        this.btnDemolishBuilding.textContent = "🔨 Phá Dỡ (Hoàn 50%)";
        this.btnDemolishBuilding.style.background = "rgba(160,40,40,0.28)";
      }
      if (this.buildingUpgradePopup) this.buildingUpgradePopup.classList.add("hidden");
    }

    updateBuildingUpgradePopupPosition() {
      if (!this.selectedBuilding || !this.selectedBuilding.alive || !this.buildingUpgradePopup) return;
      const sp = this.camera.worldToScreen(this.selectedBuilding.x, this.selectedBuilding.y - this.selectedBuilding.h - 14);
      const pw = 228;
      const ph = 186;
      const safe = this.getHudSafeInsets();
      const maxX = Math.max(14, CANVAS_W - safe.rightSafe - pw);
      const px = Math.max(14, Math.min(maxX, sp.x - pw / 2));
      const py = Math.max(safe.topSafe, Math.min(CANVAS_H - safe.bottomSafe - ph, sp.y - ph));
      this.buildingUpgradePopup.style.left = `${((px / CANVAS_W) * 100).toFixed(2)}%`;
      this.buildingUpgradePopup.style.top = `${((py / CANVAS_H) * 100).toFixed(2)}%`;
    }

    /** Mở popup nổi ngay trên đầu Sói Thần: nút Chỉ Định + Tâm Trí */
    openBeastCommandPopup() {
      if (!this.beastCommandPopup || !this.creature) return;
      this.closeBuildingUpgradePopup();
      const arch = typeof this.creature.getArchetype === "function" ? this.creature.getArchetype() : null;
      if (this.bcTitle) {
        this.bcTitle.textContent = arch ? `${arch.icon} ${arch.name.toUpperCase()}` : "🐺 SÓI THẦN";
      }
      if (this.bcMoodHint) {
        const auto = Math.round(this.creature.personality ? this.creature.personality.autonomy : 50);
        const bond = Math.round(this.creature.bond || 0);
        this.bcMoodHint.textContent =
          auto >= 62
            ? `Tự Chủ cao (${auto}) · Sói thích tự quyết định làm theo hay từ chối.`
            : bond >= 35
            ? `Gắn Kết tốt (+${bond}) · Sói sẵn lòng cân nhắc chỉ định của Thần.`
            : "Chỉ định mục tiêu cho Sói — làm hay không do Sói tự quyết.";
      }
      this.beastPopupOpen = true;
      this.beastCommandPopup.classList.remove("hidden");
      this.updateBeastCommandPopupPosition();
      const head = this.creature.getHeadAnchorWorld ? this.creature.getHeadAnchorWorld() : { x: this.creature.x, y: this.creature.y - 72 };
      this.particles.spawnRing(head.x, head.y, 44, "#ffe27a");
    }

    closeBeastCommandPopup() {
      this.beastPopupOpen = false;
      if (this.beastCommandPopup) this.beastCommandPopup.classList.add("hidden");
    }

    updateBeastCommandPopupPosition() {
      if (!this.beastPopupOpen || !this.beastCommandPopup || !this.creature) return;
      const head =
        typeof this.creature.getHeadAnchorWorld === "function"
          ? this.creature.getHeadAnchorWorld()
          : { x: this.creature.x, y: this.creature.y - this.creature.drawHeight * 0.85 };
      const sp = this.camera.worldToScreen(head.x, head.y - 16);
      const pw = 224;
      const ph = 124;
      const safe = this.getHudSafeInsets();
      const maxX = Math.max(14, CANVAS_W - safe.rightSafe - pw);
      const px = Math.max(14, Math.min(maxX, sp.x - pw / 2));
      const py = Math.max(safe.topSafe, Math.min(CANVAS_H - safe.bottomSafe - ph, sp.y - ph));
      this.beastCommandPopup.style.left = `${((px / CANVAS_W) * 100).toFixed(2)}%`;
      this.beastCommandPopup.style.top = `${((py / CANVAS_H) * 100).toFixed(2)}%`;
    }

    setDirectingBeast(active) {
      this.directingBeast = Boolean(active);
      if (this.directModeBar) {
        this.directModeBar.classList.toggle("hidden", !this.directingBeast);
      }
      if (this.directingBeast) {
        this.closeBeastCommandPopup();
        this.closeBuildingUpgradePopup();
      }
    }

    /** Phân giải mục tiêu người chơi bấm trong chế độ Chỉ Định -> gửi cho Sói Thần tự quyết! */
    handleDirectBeastTarget(wx, wy) {
      this.setDirectingBeast(false);
      let suggestion = null;

      // 1. Hải Quái đang tấn công
      const aliveEnemies = this.waves ? this.waves.getAliveEnemies() : [];
      const hitEnemy = aliveEnemies.find((en) => Math.hypot(en.x - wx, en.y - 18 - wy) <= 56);
      if (hitEnemy) {
        suggestion = { kind: "combat", target: hitEnemy, label: `tấn công ${hitEnemy.name || "Hải Quái"}` };
      }

      // 1b. Thủy Quái Kraken (nếu Sói đã tiến hóa 2 chân Lv 7–10)
      if (
        !suggestion &&
        this.kraken &&
        this.kraken.alive &&
        this.kraken.phase === "active" &&
        this.creature.getStageLevel() >= 7 &&
        (Math.hypot(wx - this.kraken.waterX, wy - this.kraken.waterY) <= 135 ||
          Math.hypot(wx - this.kraken.shoreX, wy - this.kraken.shoreY) <= 95)
      ) {
        suggestion = { kind: "kraken", target: this.kraken, label: "chém đứt xúc tu Thủy Quái Kraken" };
      }

      // 1c. Luồng Cá Thần ven mép biển -> cho Sói chạy ra săn thưởng lớn!
      if (!suggestion && this.fishSchool && this.fishSchool.alive && this.fishSchool.hitTest(wx, wy, 36)) {
        suggestion = {
          kind: "fish_school",
          target: this.fishSchool,
          point: { x: this.fishSchool.standX, y: this.fishSchool.standY },
          label: "ra biển săn Luồng Cá Thần",
        };
      }

      // 2. Báu vật bãi cát
      if (!suggestion) {
        const hitTr = this.findBeachTreasureAt(wx, wy, 20);
        if (hitTr) {
          suggestion = { kind: "treasure", target: hitTr, label: "đào báu vật bãi cát" };
        }
      }

      // 3. Công trình chưa xây xong / bị hư hại -> phụ xây/sửa
      if (!suggestion) {
        const teach = this.findTeachTargetAt(wx, wy);
        if (teach) {
          const labels = {
            build: `phụ xây ${teach.target.name || "công trình"}`,
            wood: "phụ chặt gỗ ở Rừng",
            stone: "phụ đào đá ở Mỏ",
            farm: "phụ thu hoạch Lúa",
          };
          suggestion = { kind: teach.kind, target: teach.target, label: labels[teach.kind] || "phụ giúp làng" };
        }
      }

      // 4. Công trình đã xây -> ban phước / canh giữ
      if (!suggestion) {
        const builtBld = this.findBuiltBuildingAt(wx, wy);
        if (builtBld) {
          suggestion = { kind: "bless_building", target: builtBld, label: `ban phước ${builtBld.name}` };
        }
      }

      // 5. Cây / Quặng / Lúa gần điểm chạm
      if (!suggestion) {
        const hitRes = this.resources.find(
          (r) => r.alive && ["tree", "ore", "grain"].includes(r.kind) && Math.hypot(r.x - wx, r.y - 16 - wy) <= 56
        );
        if (hitRes) {
          const kindMap = { tree: "wood", ore: "stone", grain: "farm" };
          const lblMap = { tree: "phụ chặt gỗ ở Rừng", ore: "phụ đào đá ở Mỏ", grain: "phụ thu hoạch Lúa" };
          suggestion = { kind: kindMap[hitRes.kind], target: hitRes, label: lblMap[hitRes.kind] };
        }
      }

      // 6. Dân làng -> hoàn thành supply_drop ngay nếu đang xin Gỗ, ngược lại vui chơi & ban phước
      if (!suggestion) {
        const hitVil = this.villagers.find((v) => v.alive && !v.isHeld && Math.hypot(v.x - wx, v.y - 12 - wy) <= 44);
        if (hitVil) {
          if (
            this.activePetition &&
            this.activePetition.kind === "supply_drop" &&
            hitVil.id === this.activePetition.villagerId &&
            this.village &&
            this.village.wood >= 30
          ) {
            this.village.wood = Math.max(0, this.village.wood - 30);
            this.resolveActivePetition("good");
            return;
          }
          suggestion = { kind: "entertain", target: hitVil, label: "vui chơi cùng dân làng" };
        }
      }

      // 7. Vị trí đất liền / bãi cát bất kỳ -> tuần tra / đi dạo
      if (!suggestion && this.island.isOnLand(wx, wy)) {
        const f = this.island.getIslandField(wx, wy);
        const zone = this.island.getZoneAt(wx, wy);
        const zoneLabel =
          f > 0.8
            ? "dạo chơi bãi cát ven biển"
            : zone === "forest"
            ? "thám hiểm Rừng Nguyên Sinh"
            : zone === "mine"
            ? "tuần tra Mỏ Đá Đông"
            : zone === "farm"
            ? "thăm Đồng Ruộng Nam"
            : "vị trí vừa chỉ định";
        suggestion = { kind: "move", point: { x: wx, y: wy }, label: zoneLabel };
      }

      if (!suggestion) {
        this.sfx.error();
        this.particles.spawnText(wx, wy - 20, "Hãy chỉ định mục tiêu trên đảo!", "#ff8e72", 20);
        return;
      }

      this.creature.receiveGodSuggestion(suggestion, {
        particles: this.particles,
        sfx: this.sfx,
        village: this.village,
        island: this.island,
        onCollectTreasure: (tr, by) => this.collectBeachTreasure(tr, by),
      });
      this.syncHUD();
    }

    /** Sinh 1 điểm Luồng Cá Thần ngoài mép biển (tồn tại 55s) */
    spawnFishSchool() {
      if (!FishSchool || (this.fishSchool && this.fishSchool.alive)) return null;
      const spot = typeof this.island.getOceanFishSchoolSpot === "function" ? this.island.getOceanFishSchoolSpot() : null;
      if (!spot) return null;
      this.fishSchool = new FishSchool({
        standX: spot.standX,
        standY: spot.standY,
        waterX: spot.waterX,
        waterY: spot.waterY,
        angle: spot.angle,
        ttl: 55.0,
      });
      if (this.particles) {
        this.particles.spawnRing(spot.waterX, spot.waterY, 72, "#7cf5ff");
        this.particles.spawnText(
          spot.waterX,
          spot.waterY - 46,
          "🐟 LUỒNG CÁ THẦN XUẤT HIỆN! (Chỉ định 👆 Sói ra săn)",
          "#ffe880",
          21
        );
      }
      if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc && !(this.rivalDuel && this.rivalDuel.state === "challenge")) {
        this.islandEventTitle.textContent = "🐟 LUỒNG CÁ THẦN";
        this.islandEventDesc.textContent = "🐟 LUỒNG CÁ THẦN xuất hiện ngoài bờ biển! (Bấm 👆 Chỉ Định Sói ra săn)";
        if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventBanner.classList.remove("hidden");
        this.islandEventBannerTimer = 8.0;
      }
      if (this.sfx) this.sfx.pickup();
      return this.fishSchool;
    }

    /** Cộng dồn động tĩnh biển mỗi khi Sói bắt cá ở biển -> có thể đánh thức Thủy Quái Kraken! */
    handleOceanFishing(info = {}, sunState = null) {
      if ((this.krakenGlobalCooldown || 0) > 0) return false;
      const dockCount = this.village ? this.village.getBuiltCount("dock") : 0;
      const isNight = Boolean(sunState && (sunState.nightFactor > 0.45 || sunState.nightRatio > 0.35));
      const baseGain = info.isFishSchool ? 65 : 40;
      const gain = (baseGain + dockCount * 8) * (isNight ? 1.3 : 1.0);
      this.seaDisturbance = (this.seaDisturbance || 0) + gain;

      const hasWaveBoss = Boolean(this.waves && this.waves.getActiveBoss());
      if (this.kraken && this.kraken.alive) return false;
      if (hasWaveBoss) return false;

      const shouldSpawn = this.seaDisturbance >= 100 || (info.isFishSchool && Math.random() < 0.7);
      if (!shouldSpawn) return false;

      this.seaDisturbance = 0;
      this.spawnKrakenNear(info);
      return true;
    }

    /** Kích hoạt sự kiện Thủy Quái Khổng Lồ (Kraken) ngay vùng nước cạnh Sói */
    spawnKrakenNear(info = {}) {
      if (!KrakenBoss) return null;
      const shoreX = Number.isFinite(info.shoreX) ? info.shoreX : this.creature.x;
      const shoreY = Number.isFinite(info.shoreY) ? info.shoreY : this.creature.y;
      const outAng = Math.atan2(shoreY - this.island.centerY, shoreX - this.island.centerX);
      const waterX = Number.isFinite(info.waterX) ? info.waterX : shoreX + Math.cos(outAng) * 86;
      const waterY = Number.isFinite(info.waterY) ? info.waterY : shoreY + Math.sin(outAng) * 72;
      const hasUpgradedDock = Boolean(
        this.village &&
          this.village.buildings.some((b) => b.alive && b.built && b.type === "dock" && (b.level || 1) >= 2)
      );

      this.kraken = new KrakenBoss({
        shoreX,
        shoreY,
        waterX,
        waterY,
        angle: outAng,
        waveNumber: this.waves ? this.waves.waveNumber : 0,
        hasUpgradedDock,
        creatureAtk: this.creature ? this.creature.atk : 25,
        creatureMaxHp: this.creature ? this.creature.maxHp : 180,
        krakenKilled: this.krakenKilled || 0,
        elapsedMinutes: (this.elapsed || 0) / 60,
        difficulty: this.difficulty || "normal",
      });
      if (this.sfx) this.sfx.warHorn();
      this.triggerShake(8, 0.3);
      const scaleTag = `×${(this.kraken.sizeScale || 1).toFixed(2)}`;
      if (this.particles) {
        this.particles.spawnRing(waterX, waterY, Math.round(125 * (this.kraken.sizeScale || 1)), "#a855f7");
        const alertMsg = info.stalkAlert
          ? `🐙 KRAKEN ĐANG RÌNH SĂN SÓI THẦN! (${scaleTag})`
          : hasUpgradedDock
            ? `🐙 KRAKEN CỔ ĐẠI (${scaleTag}) ĐANG TRỒI LÊN! (+1.5s cảnh báo Bến Thuyền)`
            : `🐙 KRAKEN CỔ ĐẠI (${scaleTag}) ĐANG TRỒI LÊN!`;
        this.particles.spawnText(waterX, waterY - 82, alertMsg, "#ffd86b", 25);
      }
      if (this.creature) {
        this.creature.pushLog(
          info.stalkAlert
            ? `🐙 Kraken Cổ Đại (${scaleTag}) đang rình săn Sói Thần ngay sát mép bờ!`
            : `🐙 Mặt biển xoáy dữ dội — Thủy Quái Kraken (${scaleTag}) khổng lồ đang trồi lên!`
        );
      }
      return this.kraken;
    }

    /** Giải cứu Sói 4 chân khỏi xúc tu Kraken khi người chơi dùng Bàn Tay Thần nhấc Sói kéo lên bờ */
    tryRescueWolfWithHand(wx, wy, isTouch = false) {
      if (!this.creature || !this.creature.krakenGrabbed || !this.kraken || !this.kraken.alive) return false;
      const hitDist = Math.hypot(wx - this.creature.x, wy - (this.creature.y - (this.creature.drawHeight || 56) * 0.45));
      if (hitDist > (isTouch ? 86 : 74) && !this.creature.hitTest(wx, wy)) return false;
      this.kraken.releaseWolf("hand", this.creature, this.particles, this.sfx, this.island);
      this.advanceTutorialStep(4);
      this.syncHUD();
      return true;
    }

    /** Dùng Bàn Tay Thần tát/chạm vào Quái Bay Bắt Dân (harpy_raider) để đánh rơi & giải cứu dân tức thì */
    trySlapFlyingEnemyWithHand(wx, wy, isTouch = false) {
      if (!this.waves) return false;
      const enemies = this.waves.getAliveEnemies();
      const hitRad = isTouch ? 74 : 58;
      let best = null;
      let bestDist = hitRad;
      for (const e of enemies) {
        if (!e || !e.alive || !e.isFlying) continue;
        const ey = e.y - (e.z || 0) - (e.drawHeight || 42) * 0.45;
        const d = Math.hypot(wx - e.x, wy - ey);
        const dGround = Math.hypot(wx - e.x, wy - e.y);
        const dEff = Math.min(d, dGround);
        if (dEff <= bestDist) {
          bestDist = dEff;
          best = e;
        }
      }
      if (!best) return false;
      if (this.sfx) this.sfx.slap();
      if (this.particles) {
        this.particles.spawnRing(best.x, best.y - (best.z || 0) - 18, 48, "#ffe27a");
      }
      best.takeDamage(26, {
        particles: this.particles,
        sfx: null,
        knockVx: (best.x >= wx ? 1 : -1) * 140,
        knockVy: -40,
        stunDuration: 0.7,
        source: "hand",
        village: this.village,
        creature: this.creature,
        island: this.island,
        onKilled: (en, src) => this.handleEnemyKilled(en, src),
      });
      this.syncHUD();
      return true;
    }

    /** Đặt thời gian nghỉ toàn cục 150s sau khi Kraken bị đánh bại hoặc tự rút lui */
    applyKrakenRestCooldown() {
      this.krakenGlobalCooldown = 150;
      this.seaDisturbance = 0;
      this.krakenStalkCooldown = 160 + Math.random() * 50;
      this.krakenStalkWaitTimer = 0;
    }

    /** Thưởng lớn khi Sói 2 chân đánh lui Thủy Quái Kraken (nhân theo sizeScale + +35 Uy Danh + chắc chắn rớt Ấn Ký Hiếm/Sử Thi/Thần Thoại) */
    handleKrakenDefeated(kraken) {
      if (!kraken) return;
      this.applyKrakenRestCooldown();
      this.krakenKilled = (this.krakenKilled || 0) + 1;
      this.recordKrakenDefeated();
      this.advanceTutorialStep(4);
      const killTier = this.krakenKilled;
      const kScale = Math.max(1, Number(kraken.sizeScale) || 1);
      const scaleRewardMult = 0.95 + kScale * 0.45;
      const bonusDiamonds = Math.min(60, killTier * 10);
      const baseDiamonds = this.applyNightmareDiamondBonus(25 + bonusDiamonds);
      const totalDiamonds = Math.round(baseDiamonds * scaleRewardMult);
      const bonusStone = killTier * 15;
      const totalStone = Math.round((35 + bonusStone) * scaleRewardMult);
      this.village.addGrain(60, { skipMultiplier: true });
      this.village.addStone(totalStone);
      this.village.petitionImpressivenessBonus = (this.village.petitionImpressivenessBonus || 0) + 35;
      if (this.creature && this.creature.equipment) {
        this.creature.equipment.essence = (this.creature.equipment.essence || 0) + totalDiamonds;
      }
      if (this.creature) {
        this.creature.addGrowth(3.0, this.particles, this.sfx, { raw: true });
        if (typeof this.creature.recordHelpfulAction === "function") {
          this.creature.recordHelpfulAction("DEFEND_VILLAGE", "đánh bại Thủy Quái Kraken");
        }
      }
      let droppedRarity = "rare";
      if (this.creature && this.creature.equipment && typeof this.creature.equipment.createItem === "function") {
        droppedRarity = kScale >= 1.35 ? "mythic" : Math.random() < (killTier >= 3 ? 0.65 : 0.45) ? "epic" : "rare";
        const item = this.creature.equipment.createItem({ rarity: droppedRarity });
        if (item && LootDrop) {
          this.lootDrops.push(new LootDrop({ item, x: kraken.shoreX, y: kraken.shoreY }));
        }
      }
      // Kraken lớn (sizeScale >= 1.35) rớt 1–2 miếng "Thịt Kraken Phát Sáng" trên bãi cát!
      let spawnedKrakenMeat = 0;
      if (kScale >= 1.35 && typeof this.spawnResource === "function") {
        const meatCount = kScale >= 1.55 || Math.random() < 0.5 ? 2 : 1;
        for (let m = 0; m < meatCount; m++) {
          let mx = (kraken.shoreX || (this.island ? this.island.centerX : 720)) + (m === 0 ? -28 : 30);
          let my = (kraken.shoreY || (this.island ? this.island.centerY : 450)) + (m === 0 ? -8 : 10);
          if (this.island && !this.island.isOnLand(mx, my)) {
            for (let step = 0; step < 12 && !this.island.isOnLand(mx, my); step++) {
              mx += (this.island.centerX - mx) * 0.14;
              my += (this.island.centerY - my) * 0.14;
            }
          }
          this.spawnResource("kraken_meat", mx, my, true);
          spawnedKrakenMeat += 1;
        }
      }
      const rarityLabel = droppedRarity === "mythic" ? "THẦN THOẠI" : droppedRarity === "epic" ? "Sử Thi" : "Hiếm";
      if (this.sfx) this.sfx.victory();
      this.triggerShake(12, 0.38);
      if (this.particles) {
        this.particles.spawnRing(kraken.shoreX, kraken.shoreY, Math.round(155 * kScale), "#ffe880");
        const meatNote = spawnedKrakenMeat > 0 ? ` · ✨ +${spawnedKrakenMeat} Thịt Kraken!` : "";
        this.particles.spawnText(
          kraken.shoreX,
          kraken.shoreY - 82,
          `🏆 HẠ KRAKEN ×${kScale.toFixed(2)} #${killTier}! +${totalStone} Đá · +${totalDiamonds}💎 · +35 Uy Danh · Ấn Ký ${rarityLabel}!${meatNote}`,
          "#ffe880",
          25
        );
      }
      if (this.creature) {
        this.creature.pushLog(
          `🏆 Đánh lui Kraken Cổ Đại (×${kScale.toFixed(2)}) lần #${killTier}! (+60 Lúa, +${totalStone} Đá, +${totalDiamonds}💎, +35 Uy Danh, +3% Lớn & rớt 1 Ấn Ký ${rarityLabel})`
        );
      }
      this.checkImpressivenessMilestones();
      this.saveProgress();
      this.syncHUD();
      this.syncEquipmentUI();
    }

    /** Vẽ vòng cổ ngữ & tia liên kết từ đầu Thần Thú tới con trỏ khi đang ở chế độ Chỉ Định */
    renderDirectAimWorld(ctx) {
      if (!this.directingBeast || !this.creature) return;
      const head =
        typeof this.creature.getHeadAnchorWorld === "function"
          ? this.creature.getHeadAnchorWorld()
          : { x: this.creature.x, y: this.creature.y - 72 };
      drawArcaneRuneCircle(ctx, this.creature.x, this.creature.y + 4, 62, this.elapsed * 1.4, {
        alpha: 0.72,
        color: "#ffe27a",
        secondary: "#7cf5ff",
        glyphs: 8,
      });
      if (!this.hand.inside) return;
      const tx = Math.round(this.hand.wx);
      const ty = Math.round(this.hand.wy);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 226, 122, 0.72)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -this.elapsed * 34;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
      drawArcaneRuneCircle(ctx, tx, ty, 44, this.elapsed * 1.8, {
        alpha: 0.85,
        color: "#ffe27a",
        secondary: "#8ef7c8",
        glyphs: 8,
      });
    }

    /** Gói 1 + Mở rộng: Kích hoạt Sự Kiện Đảo (60% Sự Kiện Tương Tác Chọn Thiện/Ác · 40% Sự Kiện Thiên Nhiên) */
    triggerIslandEvent(forceKind = null) {
      const moralIds = ["shipwreck", "ancient_shrine", "refugee_traders", "ocean_pearl"];
      if (forceKind && moralIds.includes(forceKind)) {
        return this.triggerMoralEvent(forceKind);
      }
      if (!forceKind && !this.activeMoralEvent && Math.random() < 0.62) {
        return this.triggerMoralEvent();
      }
      const kinds = ["meteor_chest", "harvest_boom", "drought", "sea_mist"];
      const kind = forceKind || kinds[Math.floor(Math.random() * kinds.length)];
      let title = "🌠 SỰ KIỆN ĐẢO";
      let desc = "";

      if (kind === "meteor_chest") {
        title = "🌠 SAO BĂNG RƠI RƯƠNG";
        desc = "Một rương báu thiên thạch vừa rơi xuống đảo (+12💎 Kim Cương)!";
        if (this.creature.equipment) {
          this.creature.equipment.essence += 12;
          const pt = this.findResourceSpawnSpot("grain");
          const item = this.creature.equipment.createItem({ rarity: Math.random() < 0.35 ? "epic" : "rare" });
          if (pt && global.BW2.LootDrop) {
            this.lootDrops.push(new global.BW2.LootDrop({ x: pt.x, y: pt.y, item }));
            this.particles.spawnRing(pt.x, pt.y, 90, "#ffe27a");
          }
        }
        this.sfx.growUp();
      } else if (kind === "harvest_boom") {
        title = "🌾 MÙA BỘI THU";
        desc = "Đất đai phì nhiêu! +35 Lúa kho, mọc thêm 3 bụi Lúa & Nông Dân tăng tốc!";
        this.village.addGrain(35, { skipMultiplier: true });
        for (let i = 0; i < 3; i++) {
          const pt = this.findResourceSpawnSpot("grain");
          if (pt) this.spawnResource("grain", pt.x, pt.y, true);
        }
        this.villagers.forEach((v) => {
          if (v.alive && v.profession === "farmer") {
            v.workBoostTimer = 20;
            v.workBoostKind = "bless";
          }
        });
        this.sfx.creatureBless();
      } else if (kind === "drought") {
        const isStormOrGold = this.weather && (this.weather.kind === "storm" || this.weather.goldenRainTimer > 0);
        if (isStormOrGold) {
          return this.triggerIslandEvent("harvest_boom");
        }
        title = "☀ HẠN HÁN NHẸ";
        desc = "Nắng gắt làm khô 1-2 bụi lúa! Hãy dùng ☁ Mưa hoặc 🌿 Sinh Sôi để hóa giải.";
        const wildGrains = this.resources.filter((r) => r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne);
        if (wildGrains.length > 2) {
          let dried = 0;
          for (const r of wildGrains) {
            if (r.alive && dried < 2 && wildGrains.length - dried > 2) {
              r.alive = false;
              dried++;
              this.particles.spawnRing(r.x, r.y - 4, 24, "#e3a44b");
            }
          }
        }
        this.sfx.error();
      } else {
        title = "🌫 SƯƠNG MÙ HẢI TẶC";
        desc = "2 Yêu Tinh Hải Tặc trinh sát vừa dạt vào bờ! (+20 Mana cảnh báo)";
        this.village.addMana(20);
        if (this.waves && this.waves.spawnSingleRaider) {
          this.waves.spawnSingleRaider(this.particles);
          this.waves.spawnSingleRaider(this.particles);
        }
        this.sfx.warHorn();
      }

      if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc && !(this.rivalDuel && this.rivalDuel.state === "challenge")) {
        this.islandEventTitle.textContent = title;
        this.islandEventDesc.textContent = desc;
        if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventBanner.classList.remove("hidden");
        this.islandEventBannerTimer = 10.0;
      }
      this.creature.pushLog(`${title}: ${desc}`);
      this.syncHUD();
      return kind;
    }

    /** Sự Kiện Đảo Tương Tác Chọn Thiện / Ác (2 lựa chọn có tác động đạo đức & kinh tế) */
    triggerMoralEvent(forceId = null) {
      const defs = [
        {
          id: "shipwreck",
          title: "⛵ THUYỀN NẠN NHÂN DẠT BỜ",
          desc: "Một chiếc thuyền buôn gặp bão dạt lên bãi cát vàng, thủy thủ đoàn cầu cứu Thần linh!",
          goodTitle: "✨ Cứu người (-15 Lúa)",
          goodSub: "+2 Dân mới · +12 Thiện",
          evilTitle: "🔥 Thu giữ hàng hóa",
          evilSub: "+28💎 · +45 Gỗ · +14 Ác",
        },
        {
          id: "ancient_shrine",
          title: "⛩ TẾ ĐÀN CỔ ĐẠI THỨC GIẤC",
          desc: "Mạch năng lượng cổ ngữ phát sáng giữa đảo. Bạn muốn thanh tẩy hay hấp thụ sức mạnh?",
          goodTitle: "✨ Thanh tẩy ban phước",
          goodSub: "+55 Niềm Tin · Hồi đầy HP · +12 Thiện",
          evilTitle: "🔥 Hấp thụ tà lực",
          evilSub: "+5% Lớn · +1 Rương Hiếm · +15 Ác",
        },
        {
          id: "refugee_traders",
          title: "🏺 ĐOÀN THƯƠNG NHÂN XIN TỊ NẠN",
          desc: "Đoàn lữ hành mang theo bảo vật muốn cập bến giao thương cùng dân làng.",
          goodTitle: "✨ Mở cửa giao thương",
          goodSub: "+24💎 · Tăng tốc dân 25s · +10 Thiện",
          evilTitle: "🔥 Đánh thuế nặng tay",
          evilSub: "+60 Gỗ · +45 Đá · +16💎 · +12 Ác",
        },
        {
          id: "ocean_pearl",
          title: "🔮 VIÊN NGỌC HẢI THẦN",
          desc: "Thủy triều mang lên một viên ngọc biển phát quang rực rỡ trên bờ cát.",
          goodTitle: "✨ Hiến dâng hộ đảo",
          goodSub: "+45 Niềm Tin · Giáp Khiên Sói · +12 Thiện",
          evilTitle: "🔥 Ép Sói hấp thụ chiến ý",
          evilSub: "+40% Nộ · +4% Lớn · +2 Quái thưởng · +14 Ác",
        },
      ];
      const ev = (forceId && defs.find((d) => d.id === forceId)) || defs[Math.floor(Math.random() * defs.length)];
      this.activeMoralEvent = { ...ev, timer: 20.0 };
      if (this.moralEventModal) {
        if (this.moralEventTitle) this.moralEventTitle.textContent = ev.title;
        if (this.moralEventDesc) this.moralEventDesc.textContent = ev.desc;
        if (this.moralGoodTitle) this.moralGoodTitle.textContent = ev.goodTitle;
        if (this.moralGoodSub) this.moralGoodSub.textContent = ev.goodSub;
        if (this.moralEvilTitle) this.moralEvilTitle.textContent = ev.evilTitle;
        if (this.moralEvilSub) this.moralEvilSub.textContent = ev.evilSub;
        if (this.moralEventTimerEl) this.moralEventTimerEl.textContent = "20s";
        this.moralEventModal.classList.remove("hidden");
      }
      this.sfx.pickup();
      return ev.id;
    }

    updateMoralEvent(dt) {
      if (!this.activeMoralEvent) return;
      if (this.isCombatPopupBlocked()) {
        if (this.moralEventModal) this.moralEventModal.classList.add("hidden");
        return;
      }
      if (this.moralEventModal && this.sessionState === "PLAYING" && this.activeMoralEvent.timer > 0) {
        this.moralEventModal.classList.remove("hidden");
      }
      this.activeMoralEvent.timer -= dt;
      if (this.moralEventTimerEl) {
        this.moralEventTimerEl.textContent = `${Math.max(0, Math.ceil(this.activeMoralEvent.timer))}s`;
      }
      if (this.activeMoralEvent.timer <= 0) {
        this.activeMoralEvent = null;
        if (this.moralEventModal) this.moralEventModal.classList.add("hidden");
      }
    }

    resolveMoralEvent(branch) {
      const ev = this.activeMoralEvent;
      if (!ev) return false;
      this.activeMoralEvent = null;
      if (this.moralEventModal) this.moralEventModal.classList.add("hidden");

      const c = this.creature;
      const ax = this.altar.x;
      const ay = this.altar.y;
      let summary = "";

      if (ev.id === "shipwreck") {
        if (branch === "good") {
          this.village.grain = Math.max(0, this.village.grain - 15);
          const spot = this.getRandomBeachSpot();
          const v1 = this.spawnVillagerNear(spot.x - 16, spot.y);
          const v2 = this.spawnVillagerNear(spot.x + 16, spot.y);
          c.shiftAlignment(+12, this.particles, this.sfx);
          summary = `✨ Cứu thủy thủ thành công (${(v1 ? 1 : 0) + (v2 ? 1 : 0)} dân mới gia nhập đảo)!`;
        } else {
          if (c.equipment) c.equipment.essence += 28;
          this.village.addWood(45);
          c.shiftAlignment(-14, this.particles, this.sfx);
          summary = "🔥 Thu giữ hàng hóa đắm tàu (+28💎 · +45 Gỗ)!";
        }
      } else if (ev.id === "ancient_shrine") {
        if (branch === "good") {
          this.village.addMana(55, { overflowToDiamond: true, creature: c, particles: this.particles });
          c.hp = c.maxHp;
          this.village.buildings.forEach((b) => {
            if (b.alive && b.built) b.hp = b.maxHp;
          });
          c.shiftAlignment(+12, this.particles, this.sfx);
          this.particles.spawnRuneCircle(ax, ay - 6, { radius: 150, color: "#7cf5ff", secondary: "#ffe27a", duration: 2.3, glyphs: 12, starPoints: 6 });
          summary = "✨ Thanh tẩy tế đàn (+55 Niềm Tin · Hồi đầy HP toàn đảo)!";
        } else {
          c.addGrowth(5.0, this.particles, this.sfx, { raw: true });
          if (c.equipment) {
            const it = c.equipment.createItem({ rarity: "rare" });
            this.lootDrops.push(new LootDrop({ item: it, x: c.x + 48, y: c.y + 12 }));
          }
          c.shiftAlignment(-15, this.particles, this.sfx);
          this.particles.spawnRuneCircle(c.x, c.y - 6, { radius: 135, color: "#ff5c38", secondary: "#b85cff", duration: 2.2, glyphs: 10, starPoints: 8 });
          summary = "🔥 Hấp thụ tà lực cổ đại (+5% Lớn · +1 Rương Hiếm)!";
        }
      } else if (ev.id === "refugee_traders") {
        if (branch === "good") {
          if (c.equipment) c.equipment.essence += 24;
          this.villagers.forEach((v) => {
            if (v.alive) v.applyWorkBoost("cheer", 25);
          });
          c.shiftAlignment(+10, this.particles, this.sfx);
          summary = "✨ Giao thương thịnh vượng (+24💎 · Dân làm việc hăng say 25s)!";
        } else {
          this.village.addWood(60);
          this.village.addStone(45);
          if (c.equipment) c.equipment.essence += 16;
          c.shiftAlignment(-12, this.particles, this.sfx);
          summary = "🔥 Đánh thuế nặng tay (+60 Gỗ · +45 Đá · +16💎)!";
        }
      } else {
        if (branch === "good") {
          this.village.addMana(45, { overflowToDiamond: true, creature: c, particles: this.particles });
          c.tauntShieldTimer = Math.max(c.tauntShieldTimer || 0, 14);
          c.shiftAlignment(+12, this.particles, this.sfx);
          summary = "✨ Hiến dâng Ngọc Hải Thần (+45 Niềm Tin · Giáp Khiên Sói)!";
        } else {
          c.addUltCharge(40);
          c.addGrowth(4.0, this.particles, this.sfx, { raw: true });
          if (this.waves && this.waves.spawnSingleRaider) {
            this.waves.spawnSingleRaider(this.particles);
            this.waves.spawnSingleRaider(this.particles);
          }
          c.shiftAlignment(-14, this.particles, this.sfx);
          summary = "🔥 Thức tỉnh chiến ý (+40% Nộ · +4% Lớn · Hải tặc kéo đến)!";
        }
      }

      this.sfx.growUp();
      this.particles.spawnText(ax, ay - 76, summary, branch === "good" ? "#8ef7c8" : "#ff9b70", 22);
      c.pushLog(`${ev.title}: ${summary}`);
      this.saveProgress();
      this.syncHUD();
      return true;
    }

    /** Gói 2: Đọc cờ hoàn thành chuỗi 4 bước tân thủ từ localStorage */
    _readTutorialDone() {
      try {
        return window.localStorage.getItem("bw2_tutorial_done_v1") === "1";
      } catch {
        return false;
      }
    }

    /** Hoàn thành từng bước Hướng dẫn tương tác 4 bước và trao thưởng tương ứng */
    advanceTutorialStep(expectedStep) {
      if (this.tutorialDone || this.guideDismissed) return false;
      if (this.tutorialStep !== expectedStep) return false;

      const fxX = this.altar ? this.altar.x : this.island.centerX;
      const fxY = this.altar ? this.altar.y - 78 : this.island.centerY - 40;

      if (expectedStep === 1) {
        this.village.addWood(15);
        if (this.particles) this.particles.spawnText(fxX, fxY, "🎓 Xong Bước 1/4: +15 Gỗ!", "#ffe27a", 23);
      } else if (expectedStep === 2) {
        this.village.addStone(15);
        if (this.particles) this.particles.spawnText(fxX, fxY, "🎓 Xong Bước 2/4: +15 Đá!", "#bfefff", 23);
      } else if (expectedStep === 3) {
        if (this.creature && this.creature.equipment) {
          this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 10;
        }
        this.village.addWood(15);
        this.village.addStone(15);
        if (this.particles) this.particles.spawnText(fxX, fxY, "🎓 Xong Bước 3/4: +10💎 · +15 Gỗ · +15 Đá!", "#7cf5ff", 23);
      } else if (expectedStep === 4) {
        if (this.creature && this.creature.equipment) {
          this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 15;
        }
        if (this.particles) this.particles.spawnText(fxX, fxY, "🎓 Hoàn thành Hướng dẫn Tân Thủ: +15💎!", "#ffe880", 25);
      }

      if (this.sfx && typeof this.sfx.growUp === "function") {
        this.sfx.growUp();
      }

      if (expectedStep < 4) {
        this.tutorialStep = expectedStep + 1;
      } else {
        this.tutorialStep = 0;
        this.tutorialDone = true;
        try {
          window.localStorage.setItem("bw2_tutorial_done_v1", "1");
        } catch {}
      }
      this.syncGuideUI();
      this.syncHUD();
      return true;
    }

    getGuideStep() {
      if (this.tutorialDone || this.guideDismissed) return 0;
      const step = Number(this.tutorialStep) || 0;
      return step >= 1 && step <= 4 ? step : 0;
    }

    syncGuideUI() {
      const step = this.getGuideStep();
      if (this.btnAssignLumberjack) this.btnAssignLumberjack.classList.toggle("guide-highlight", step === 1);
      if (this.btnBuildTower) this.btnBuildTower.classList.toggle("guide-highlight", false);
      if (!this.guideBanner) return;
      const oracleOpen = Boolean(this.oracleModal && !this.oracleModal.classList.contains("hidden"));
      if (step === 0 || oracleOpen) {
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
    }

    /** Gói 2: Bảng Kỷ Lục & Thành Tựu Đảo lưu vĩnh viễn ở localStorage key "bw2_records_v1" */
    loadRecords() {
      const validIds = ["guardian", "feral", "free_spirit", "tyrant", "mystic"];
      const fallback = {
        bestWave: 0,
        totalKrakenDefeated: 0,
        totalEnemiesKilled: 0,
        duelsWon: 0,
        unlockedArchetypes: [],
        clearedNightmare: false,
      };
      try {
        const raw = window.localStorage.getItem("bw2_records_v1");
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return fallback;
        const unlocked = Array.isArray(parsed.unlockedArchetypes)
          ? Array.from(new Set(parsed.unlockedArchetypes.filter((id) => validIds.includes(id))))
          : [];
        return {
          bestWave: Math.max(0, Math.floor(Number(parsed.bestWave) || 0)),
          totalKrakenDefeated: Math.max(0, Math.floor(Number(parsed.totalKrakenDefeated) || 0)),
          totalEnemiesKilled: Math.max(0, Math.floor(Number(parsed.totalEnemiesKilled) || 0)),
          duelsWon: Math.max(0, Math.floor(Number(parsed.duelsWon) || 0)),
          unlockedArchetypes: unlocked,
          clearedNightmare: Boolean(parsed.clearedNightmare),
        };
      } catch {
        return fallback;
      }
    }

    saveRecords() {
      try {
        window.localStorage.setItem("bw2_records_v1", JSON.stringify(this.records || this.loadRecords()));
      } catch {}
    }

    recordBestWave(waveNum) {
      const w = Math.max(0, Math.floor(Number(waveNum) || 0));
      if (!this.records) this.records = this.loadRecords();
      if (w > this.records.bestWave) {
        this.records.bestWave = w;
        this.saveRecords();
      }
    }

    recordKrakenDefeated() {
      if (!this.records) this.records = this.loadRecords();
      this.records.totalKrakenDefeated += 1;
      this.saveRecords();
    }

    recordEnemyKilled() {
      if (!this.records) this.records = this.loadRecords();
      this.records.totalEnemiesKilled += 1;
      this.saveRecords();
    }

    recordDuelWon() {
      if (!this.records) this.records = this.loadRecords();
      this.records.duelsWon = Math.max(0, Math.floor(Number(this.records.duelsWon) || 0)) + 1;
      this.saveRecords();
    }

    recordArchetypeUnlocked(archId) {
      const validIds = ["guardian", "feral", "free_spirit", "tyrant", "mystic"];
      if (!validIds.includes(archId)) return false;
      if (!this.records) this.records = this.loadRecords();
      if (!this.records.unlockedArchetypes.includes(archId)) {
        this.records.unlockedArchetypes.push(archId);
        this.saveRecords();
        return true;
      }
      return false;
    }

    recordNightmareCleared() {
      if (!this.records) this.records = this.loadRecords();
      if (!this.records.clearedNightmare) {
        this.records.clearedNightmare = true;
        this.saveRecords();
        return true;
      }
      return false;
    }

    /** ========================================================================
     * ĐẤU TAY ĐÔI THẦN THÚ 1v1 (RIVAL BEAST DUEL — HỔ THẦN / GẤU BĂNG)
     * ======================================================================== */
    getAllCombatEnemies() {
      const list = this.waves ? this.waves.getAliveEnemies() : [];
      if (this.rivalDuel && this.rivalDuel.state === "active" && this.rivalDuel.beast && this.rivalDuel.beast.alive) {
        return list.concat([this.rivalDuel.beast]);
      }
      return list;
    }

    pickRivalDuelSpot() {
      const cx = this.island ? this.island.centerX : 1440;
      const cy = this.island ? this.island.centerY : 864;
      const rx = this.island ? this.island.radiusX : 900;
      const arenaX = Math.round(cx + rx * 0.62);
      const arenaY = Math.round(cy - 24);
      if (this.island && typeof this.island.isOnLand === "function") {
        if (this.island.isOnLand(arenaX, arenaY)) {
          return { x: arenaX, y: arenaY };
        }
        if (typeof this.island.getSafeLandPoint === "function") {
          return this.island.getSafeLandPoint(arenaX, arenaY);
        }
      }
      return { x: arenaX, y: arenaY };
    }

    triggerRivalDuelChallenge(opts = {}) {
      const force = Boolean(opts.force);
      if (this.rivalDuel) {
        if (!force) return null;
        this.rivalDuel = null;
      }
      if (!force) {
        if (!this.waves || this.waves.state !== "COUNTDOWN" || this.waves.getAliveEnemies().length > 0) return null;
        if (this.kraken && this.kraken.alive) return null;
        const wolfLv = this.creature
          ? typeof this.creature.getStageLevel === "function"
            ? this.creature.getStageLevel()
            : Math.max(1, Math.floor(this.creature.stageLevel || 1))
          : 1;
        if (wolfLv < 4) return null;
      }
      if (!Enemy || !this.creature) return null;

      const rivalPool =
        global.BW2 && Array.isArray(global.BW2.RIVAL_BEAST_KINDS) && global.BW2.RIVAL_BEAST_KINDS.length > 0
          ? global.BW2.RIVAL_BEAST_KINDS
          : ["rival_tiger", "rival_bear"];
      const rivalMetaMap = (global.BW2 && global.BW2.RIVAL_BEAST_META) || {};
      let kind = opts.kind && rivalPool.includes(opts.kind) ? opts.kind : null;
      if (!kind) {
        const candidates = rivalPool.filter((k) => k !== this._lastRivalDuelKind);
        const pickFrom = candidates.length > 0 ? candidates : rivalPool;
        kind = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      }
      this._lastRivalDuelKind = kind;
      const meta = rivalMetaMap[kind] || {
        label: kind === "rival_tiger" ? "🔥 Hổ Thần" : "❄️ Gấu Băng",
        color: kind === "rival_tiger" ? "#ff9248" : "#7cf5ff",
        secondary: "#ffe27a",
      };

      const spot = this.pickRivalDuelSpot();
      const duelMaxHp = Math.max(480, Math.round((this.creature.maxHp || 260) * 1.45));
      const duelAtk = Math.max(18, Math.round((this.creature.atk || 25) * 0.72));
      const sprites = (this.waves && this.waves.sprites) || (global.BW2 && global.BW2.createEnemySprites ? global.BW2.createEnemySprites() : {});

      const beast = new Enemy({
        kind,
        x: spot.x,
        y: spot.y,
        maxHp: duelMaxHp,
        atk: duelAtk,
        isDuelBoss: true,
        hasLanded: true,
        sprites,
        waveNumber: Math.max(4, (this.waves && this.waves.waveNumber) || 4),
      });
      beast.facing = this.creature.x < spot.x ? -1 : 1;

      const rivalLabel = meta.label;
      this.rivalDuel = {
        state: "challenge", // "challenge" | "active" | "leaving"
        kind,
        rivalLabel,
        auraColor: meta.color,
        secondaryColor: meta.secondary || "#ffe27a",
        beast,
        arenaX: spot.x,
        arenaY: spot.y,
        arenaRadius: 210,
        challengeTimer: 30.0,
        exitTimer: 0,
        outcome: null,
        duelHonorable: true,
        elapsed: 0,
        lastCheerTextAt: -99,
      };

      if (this.particles) {
        const ringCol = meta.color || "#ff9248";
        this.particles.spawnRuneCircle(spot.x, spot.y, {
          radius: 175,
          color: ringCol,
          secondary: meta.secondary || "#ffe27a",
          duration: 3.2,
          glyphs: 12,
          starPoints: 8,
          speed: 0.9,
        });
        this.particles.spawnRing(spot.x, spot.y - 12, 190, ringCol);
        this.particles.spawnText(spot.x, spot.y - 98, `⚔ ${rivalLabel.toUpperCase()} THÁCH ĐẤU 1v1!`, "#ffe880", 25);
      }
      if (this.sfx) this.sfx.warHorn();

      if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc) {
        this.islandEventTitle.textContent = `⚔ THÁCH ĐẤU THẦN THÚ 1v1 — ${rivalLabel.toUpperCase()}`;
        this.islandEventDesc.textContent = `${rivalLabel} (HP ${duelMaxHp} · ATK ${duelAtk}) vừa đặt chân lên đảo thách đấu Sói Thần! Thắng danh dự thưởng +Thiện, +6% Lớn, +30💎 & Ấn Ký Hiếm/Sử Thi.`;
        if (this.duelChallengeActions) this.duelChallengeActions.classList.remove("hidden");
        this.islandEventBanner.classList.add("has-actions");
        this.islandEventBanner.classList.remove("hidden");
        this.islandEventBannerTimer = 30.5;
      }
      this.creature.pushLog(`⚔ ${rivalLabel} xuất hiện thách đấu tay đôi 1v1 với Sói Thần!`);
      return this.rivalDuel;
    }

    acceptRivalDuel() {
      const d = this.rivalDuel;
      if (!d || d.state !== "challenge" || !d.beast) return false;
      d.state = "active";
      d.duelHonorable = true;
      d.elapsed = 0;
      d.beast.alive = true;
      d.beast.duelFadeAlpha = 1.0;

      if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
      if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc) {
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventTitle.textContent = `⚔ VÕ ĐÀI THẦN THÚ 1v1: SÓI vs ${d.rivalLabel.toUpperCase()}`;
        this.islandEventDesc.textContent = "Chỉ hỗ trợ bằng Khiên / Mưa / Vuốt ve để giữ Danh Dự (+12 Thiện & +2% Lớn). Dùng Sét / Thiên Thạch / Ném Đá sẽ bị tính +Ác!";
        this.islandEventBanner.classList.remove("hidden");
        this.islandEventBannerTimer = 6.5;
      }

      if (this.creature) {
        this.creature.stunnedTimer = 0;
        this.creature.aiState = "COMBAT";
        this.creature.targetEntity = d.beast;
        this.creature.currentThought = `⚔ Chấp nhận thách đấu 1v1 với ${d.rivalLabel}!`;
        this.creature.pushLog(`⚔ Bắt đầu trận đấu tay đôi 1v1 với ${d.rivalLabel}!`);
      }
      if (this.particles) {
        this.particles.spawnRuneCircle(d.arenaX, d.arenaY, {
          radius: d.arenaRadius,
          color: "#ffe27a",
          secondary: d.auraColor || "#7cf5ff",
          duration: 3.0,
          glyphs: 14,
          starPoints: 8,
          speed: 1.2,
        });
        this.particles.spawnText(d.arenaX, d.arenaY - 96, "⚔ VÕ ĐÀI 1v1 KHAI CHIẾN!", "#ffe880", 26);
      }
      if (this.sfx) this.sfx.warHorn();
      this.syncHUD();
      return true;
    }

    declineRivalDuel(timedOut = false) {
      const d = this.rivalDuel;
      if (!d || d.state !== "challenge") return false;
      d.state = "leaving";
      d.outcome = "declined";
      d.exitTimer = 2.0;
      if (d.beast) d.beast.alive = false;

      if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
      if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc) {
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventTitle.textContent = `🕊 ${d.rivalLabel.toUpperCase()} RỜI ĐI TRONG HÒA BÌNH`;
        this.islandEventDesc.textContent = timedOut
          ? "Không nhận hồi âm, Kỳ Phùng Địch Thủ gầm nhẹ rồi rời khỏi hòn đảo."
          : "Bạn đã từ chối lời thách đấu — Kỳ Phùng Địch Thủ gầm nhẹ chào tạm biệt và rời đi.";
        this.islandEventBanner.classList.remove("hidden");
        this.islandEventBannerTimer = 4.2;
      }
      if (this.particles && d.beast) {
        this.particles.spawnRing(d.beast.x, d.beast.y - 16, 95, "#b8e2f5");
        this.particles.spawnText(d.beast.x, d.beast.y - 84, "🕊 Hẹn tái đấu lần sau...", "#dceff5", 20);
      }
      if (this.sfx) {
        if (typeof this.sfx.wolfHowl === "function") this.sfx.wolfHowl();
        else this.sfx.pet();
      }
      return true;
    }

    markRivalDuelDishonorable(source = "lightning") {
      const d = this.rivalDuel;
      if (!d || d.state !== "active" || !d.duelHonorable) return false;
      d.duelHonorable = false;
      if (this.creature) {
        this.creature.shiftAlignment(-10, this.particles, this.sfx);
        this.creature.pushLog(`⚡ Can thiệp bằng ${source === "meteor" ? "Thiên Thạch" : source === "rock" ? "Ném Đá" : "Phép Sét"} vào Đấu Tay Đôi 1v1 (-10 Thiện / +Ác).`);
      }
      if (d.beast && this.particles) {
        this.particles.spawnRing(d.beast.x, d.beast.y - 18, 140, "#ff5c47");
        this.particles.spawnText(d.beast.x, d.beast.y - 96, "⚡ Chơi không công bằng! (+Ác -10)", "#ff7566", 24);
      }
      if (this.sfx) this.sfx.warHorn();
      return true;
    }

    finishRivalDuel(outcome) {
      const d = this.rivalDuel;
      if (!d || d.state === "leaving") return false;
      d.state = "leaving";
      d.outcome = outcome;
      d.exitTimer = 2.2;
      if (d.beast) d.beast.alive = false;

      if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
      if (this.islandEventBanner) this.islandEventBanner.classList.remove("has-actions");

      if (this.creature && this.creature.targetEntity === d.beast) {
        this.creature.targetEntity = null;
        this.creature.aiState = "IDLE";
        this.creature.pendingStrike = null;
        this.creature.pendingSpell = null;
      }

      if (outcome === "win") {
        const honorable = Boolean(d.duelHonorable);
        const growthGain = honorable ? 6 : 4;
        if (this.creature) {
          this.creature.addGrowth(4, this.particles, this.sfx, { raw: true });
          if (honorable) {
            this.creature.shiftAlignment(+12, this.particles, this.sfx);
            this.creature.addGrowth(2, this.particles, null, { raw: true });
          }
          if (this.creature.equipment) {
            this.creature.equipment.essence = (this.creature.equipment.essence || 0) + 30;
            if (typeof this.creature.equipment.createItem === "function" && LootDrop) {
              const rarity = Math.random() < 0.45 ? "epic" : "rare";
              const dropItem = this.creature.equipment.createItem({ rarity });
              if (dropItem) {
                const bx = d.beast ? d.beast.x : d.arenaX;
                const by = d.beast ? d.beast.y : d.arenaY;
                this.lootDrops.push(new LootDrop({ item: dropItem, x: bx, y: by }));
              }
            }
          }
          this.creature.pushLog(
            honorable
              ? `🏆 Thắng DANH DỰ Đấu Tay Đôi 1v1 trước ${d.rivalLabel}! (+12 Thiện · +6% Lớn · +30💎 · +40 Niềm Tin · Ấn Ký Hiếm/Sử Thi)`
              : `🏆 Thắng Đấu Tay Đôi 1v1 trước ${d.rivalLabel}! (+4% Lớn · +30💎 · +40 Niềm Tin · Ấn Ký Hiếm/Sử Thi)`
          );
        }
        if (this.village) this.village.addMana(40, { overflowToDiamond: true, creature: this.creature, particles: this.particles });
        this.recordDuelWon();
        if (this.particles && d.beast) {
          this.particles.spawnRuneCircle(d.beast.x, d.beast.y, {
            radius: 180,
            color: "#ffe880",
            secondary: "#7cf5ff",
            duration: 2.5,
            glyphs: 14,
            starPoints: 8,
            speed: 1.5,
          });
          this.particles.spawnRing(d.beast.x, d.beast.y - 14, 185, "#ffe880");
          this.particles.spawnText(
            d.beast.x,
            d.beast.y - 98,
            honorable
              ? "🏆 THẮNG DANH DỰ 1v1! (+12 Thiện · +6% Lớn · +30💎 · +40M)"
              : "🏆 THẮNG 1v1! (+4% Lớn · +30💎 · +40M · Ấn Ký!)",
            "#ffe880",
            25
          );
        }
        if (this.sfx) this.sfx.growUp();
        if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc) {
          this.islandEventTitle.textContent = honorable
            ? `🏆 CHIẾN THẮNG DANH DỰ TRƯỚC ${d.rivalLabel.toUpperCase()}!`
            : `🏆 CHIẾN THẮNG ĐẤU TAY ĐÔI TRƯỚC ${d.rivalLabel.toUpperCase()}!`;
          this.islandEventDesc.textContent = honorable
            ? `Đấu công bằng 1v1! Thưởng +12 Thiện · +${growthGain}% Lớn · +30 Kim Cương · +40 Niềm Tin · 1 Ấn Ký Hiếm/Sử Thi!`
            : `Sói Thần đã hạ gục đối thủ! Thưởng +${growthGain}% Lớn · +30 Kim Cương · +40 Niềm Tin · 1 Ấn Ký Hiếm/Sử Thi!`;
          this.islandEventBanner.classList.remove("hidden");
          this.islandEventBannerTimer = 8.5;
        }
      } else if (outcome === "lose") {
        if (this.creature) {
          this.creature.stunnedTimer = 0;
          this.creature.hp = Math.max(this.creature.hp, Math.round(this.creature.maxHp * 0.35));
          this.creature.addGrowth(1, this.particles, null, { raw: true });
          this.creature.currentThought = "Đối thủ thật mạnh! Ta đã học được nhiều kinh nghiệm thực chiến (+1% Lớn)!";
          this.creature.pushLog(`🐺 Trận Đấu 1v1 dừng khi Sói còn 10% HP — Sói hồi 35% HP & nhận +1% Lớn kinh nghiệm!`);
        }
        if (this.particles && d.beast) {
          this.particles.spawnRing(d.beast.x, d.beast.y - 16, 150, "#ff9248");
          this.particles.spawnText(d.beast.x, d.beast.y - 96, "👑 ĐỐI THỦ CHIẾN THẮNG — RÚT LUI!", "#ffd27a", 23);
        }
        if (this.particles && this.creature) {
          this.particles.spawnRing(this.creature.x, this.creature.y - 18, 110, "#8ef7c8");
          this.particles.spawnText(this.creature.x, this.creature.y - 92, "✨ Hồi 35% HP · +1% Lớn (Thực Chiến)", "#8ef7c8", 22);
        }
        if (this.sfx) this.sfx.warHorn();
        if (this.islandEventBanner && this.islandEventTitle && this.islandEventDesc) {
          this.islandEventTitle.textContent = `🐺 KẾT THÚC ĐẤU TAY ĐÔI 1v1`;
          this.islandEventDesc.textContent = `${d.rivalLabel} gầm chiến thắng rồi rời đi. Sói Thần được hồi về 35% HP và nhận +1% Lớn kinh nghiệm thực chiến!`;
          this.islandEventBanner.classList.remove("hidden");
          this.islandEventBannerTimer = 7.0;
        }
      }

      this.syncHUD();
      this.saveProgress();
      return true;
    }

    updateRivalDuel(dt, sunState = null) {
      if (!this.rivalDuel) {
        const isPeaceful =
          this.waves &&
          this.waves.state === "COUNTDOWN" &&
          this.waves.getAliveEnemies().length === 0 &&
          !(this.kraken && this.kraken.alive);
        const wolfLv = this.creature
          ? typeof this.creature.getStageLevel === "function"
            ? this.creature.getStageLevel()
            : Math.max(1, Math.floor(this.creature.stageLevel || 1))
          : 1;
        if (isPeaceful && wolfLv >= 4) {
          this.rivalDuelCooldown = Math.max(0, (Number.isFinite(this.rivalDuelCooldown) ? this.rivalDuelCooldown : 240) - dt);
          if (this.rivalDuelCooldown <= 0 && (this.waves.countdown || 0) >= 35) {
            this.rivalDuelCooldown = 220 + Math.random() * 60;
            this.triggerRivalDuelChallenge();
          }
        }
        return;
      }

      const d = this.rivalDuel;
      d.elapsed = (d.elapsed || 0) + dt;

      if (d.state === "challenge") {
        // Nếu đợt quái bất ngờ ập tới lúc đang chờ chấp nhận -> đối thủ tự rút lui nhẹ nhàng
        if (this.waves && (this.waves.state === "ACTIVE" || this.waves.getAliveEnemies().length > 0)) {
          this.declineRivalDuel(true);
          return;
        }
        if (d.beast) {
          d.beast.animTime = (d.beast.animTime || 0) + dt;
          if (this.creature) d.beast.facing = this.creature.x < d.beast.x ? -1 : 1;
        }
        d.challengeTimer -= dt;
        if (d.challengeTimer <= 0) {
          this.declineRivalDuel(true);
        }
        return;
      }

      if (d.state === "active") {
        const b = d.beast;
        if (!b || !b.alive || b.hp <= 0) {
          this.finishRivalDuel("win");
          return;
        }
        if (this.creature && this.creature.hp <= Math.max(1, Math.ceil(this.creature.maxHp * 0.1))) {
          this.finishRivalDuel("lose");
          return;
        }

        b.update(dt, {
          island: this.island,
          creature: this.creature,
          villagers: this.villagers,
          militia: [],
          weatherKind: this.weather ? this.weather.kind : "sunny",
          sunState,
          village: this.village,
          resources: this.resources,
          particles: this.particles,
          sfx: this.sfx,
          triggerShake: (m, dur) => this.triggerShake(m, dur),
          onSplashInSea: null,
          onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
          onDuelWolfDefeated: () => this.finishRivalDuel("lose"),
        });

        // Giữ đối thủ quanh vòng võ đài 1v1 để trận đấu luôn đẹp mắt
        const dxArena = b.x - d.arenaX;
        const dyArena = b.y - d.arenaY;
        const distArena = Math.hypot(dxArena, dyArena);
        const maxLeash = (d.arenaRadius || 210) + 28;
        if (distArena > maxLeash) {
          const pull = (distArena - maxLeash) * Math.min(1, dt * 4);
          b.x -= (dxArena / distArena) * pull;
          b.y -= (dyArena / distArena) * pull;
        }

        if (!b.alive || b.hp <= 0) {
          this.finishRivalDuel("win");
        } else if (this.creature && this.creature.hp <= Math.max(1, Math.ceil(this.creature.maxHp * 0.1))) {
          this.finishRivalDuel("lose");
        }
        return;
      }

      if (d.state === "leaving") {
        d.exitTimer -= dt;
        const ratio = Math.max(0, Math.min(1, d.exitTimer / 2.2));
        if (d.beast) {
          d.beast.duelFadeAlpha = ratio;
          d.beast.animTime = (d.beast.animTime || 0) + dt;
          if (this.particles && Math.random() < dt * 14) {
            this.particles.spawn(d.beast.x + (Math.random() - 0.5) * 44, d.beast.y - 16 - Math.random() * 48, {
              vx: (Math.random() - 0.5) * 24,
              vy: -45 - Math.random() * 55,
              size: 4,
              color: d.outcome === "win" ? "#ffe880" : d.auraColor || "#8cf4ff",
              life: 0.65,
            });
          }
        }
        if (d.exitTimer <= 0) {
          this.rivalDuel = null;
          this.rivalDuelCooldown = 220 + Math.random() * 60;
        }
      }
    }

    renderRivalDuelArena(ctx) {
      const d = this.rivalDuel;
      if (!d || (d.state !== "challenge" && d.state !== "active")) return;
      const rx = d.arenaRadius || 210;
      const ry = Math.round(rx * 0.68);
      const cx = Math.round(d.arenaX);
      const cy = Math.round(d.arenaY);
      const rCol = d.auraColor || (d.kind === "rival_tiger" ? "#ff9648" : "#7cf5ff");
      const mainCol = d.state === "active" ? (d.duelHonorable ? "#ffe27a" : "#ff6647") : rCol;
      const subCol = rCol;
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 3.6);

      ctx.save();
      // Hào quang cổ ngữ phát sáng trên mặt đất
      if (global.BW2 && typeof global.BW2.drawArcaneRuneCircle === "function") {
        global.BW2.drawArcaneRuneCircle(ctx, cx, cy, rx, this.elapsed * (d.state === "active" ? 0.9 : 0.45), {
          alpha: d.state === "active" ? 0.72 : 0.48,
          color: mainCol,
          secondary: subCol,
          glyphs: 16,
          starPoints: 8,
          speed: 0.85,
        });
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = mainCol;
      ctx.globalAlpha = d.state === "active" ? 0.55 + pulse * 0.25 : 0.35 + pulse * 0.18;
      ctx.lineWidth = d.state === "active" ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = subCol;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx - 14, ry - 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 12 dấu cổ ngữ xoay chậm quanh vòng võ đài
      const rot = this.elapsed * 0.35;
      ctx.fillStyle = mainCol;
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 12; i++) {
        const a = rot + (i / 12) * Math.PI * 2;
        const gx = cx + Math.cos(a) * (rx - 7);
        const gy = cy + Math.sin(a) * (ry - 5);
        ctx.fillRect(Math.round(gx - 2.5), Math.round(gy - 2.5), 5, 5);
      }

      // Nhãn trạng thái Võ Đài
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.92;
      ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      const arenaTag =
        d.state === "challenge"
          ? `⚔ LỜI THÁCH ĐẤU 1v1 (${Math.ceil(d.challengeTimer)}s)`
          : d.duelHonorable
            ? "⚔ VÕ ĐÀI 1v1 · ✨ DANH DỰ (+Thiện)"
            : "⚔ VÕ ĐÀI 1v1 · ⚡ ĐÃ CAN THIỆP (+Ác)";
      ctx.strokeStyle = "rgba(8, 12, 18, 0.9)";
      ctx.lineWidth = 3;
      ctx.strokeText(arenaTag, cx, cy + ry + 18);
      ctx.fillStyle = d.state === "active" && !d.duelHonorable ? "#ff8b78" : "#ffe896";
      ctx.fillText(arenaTag, cx, cy + ry + 18);
      ctx.restore();
    }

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
      this.recordsModal.classList.remove("hidden");
    }

    closeRecordsModal() {
      if (this.recordsModal) this.recordsModal.classList.add("hidden");
    }

    /** Gói 2: Bảng Vinh Danh Thần Thú khi vượt qua Đợt 10 -> Mở Chế độ Vô Tận */
    showVictoryModal() {
      if (this.victoryShown || !this.victoryModal) return;
      this.victoryShown = true;
      const pop = this.getTotalPop();
      const imp = this.village.getImpressiveness();
      const lvl = this.creature.getStageInfo().level;
      const score = pop * 15 + imp + lvl * 35;
      const rank = score >= 520 ? "HẠNG S" : score >= 360 ? "HẠNG A" : "HẠNG B";
      if (this.victoryRank) this.victoryRank.textContent = rank;
      if (this.victorySummary) {
        this.victorySummary.textContent = `Bạn và ${this.creature.getPersonalityTitle()} đã bảo vệ Đảo Thần Thoại qua 10 đợt Hải Quái!`;
      }
      if (this.victoryStats) {
        this.victoryStats.innerHTML = [
          `<span>👥 Dân số: <b>${pop}</b></span>`,
          `<span>★ Tráng lệ: <b>${imp}</b></span>`,
          `<span>🐺 Mức Sói: <b>${lvl}/10</b></span>`,
          `<span>⚔ Quái hạ gục: <b>${this.waves.totalKilled}</b></span>`,
        ].join("");
      }
      this.victoryModal.classList.remove("hidden");
      this.sfx.growUp();
    }

    /** Xử lý câu trả lời Thỉnh Ý Thần Linh (1 lần duy nhất cho mỗi hành động) */
    handleOracleChoice(choice) {
      try {
        const ok = this.creature.answerDecree(choice, {
          particles: this.particles,
          sfx: this.sfx,
          village: this.village,
          onWolfCastRain: (rx, ry) => this.executeWolfRain(rx, ry),
          onWolfCastLightning: (lx, ly) => this.executeWolfLightning(lx, ly),
        });
        if (!ok) {
          if (this.oracleModal) this.oracleModal.classList.add("hidden");
          return false;
        }
        this.creature.addUltCharge(12);
        this.recordTrialProgress("decree_1", 1);
        this.recordTrialProgress("decree_3", 1);
        this.saveProgress();
        this.syncHUD();
        return true;
      } catch (err) {
        console.error("Oracle choice recovery:", err);
        this.creature.pendingQuestion = null;
        this.creature.thinking = null;
        this.creature.aiState = "IDLE";
        this.creature.decisionCooldown = 2.5;
        if (this.oracleModal) this.oracleModal.classList.add("hidden");
        return false;
      }
    }

    /** Tính giới hạn tài nguyên động theo dân số hiện tại để dân đông không bao giờ cạn tài nguyên */
    getDynamicResourceCaps() {
      const pop = this.getTotalPop();
      return {
        grain: Math.min(24, 6 + pop),
        tree: Math.min(30, 14 + Math.floor(pop * 0.8)),
        ore: Math.min(18, 6 + Math.floor(pop * 0.45)),
      };
    }

    /** Tìm vị trí trống trên đảo cho Lúa / Cây / Vỉa Đá (có fallback ra đất trống nếu khu vực chính bị nhà che kín) */
    findResourceSpawnSpot(kind) {
      const zone = kind === "grain" ? "farm" : kind === "tree" ? "forest" : "mine";
      if (kind === "grain") {
        // Ưu tiên gieo lúa trực tiếp lên 2 thửa ruộng đất cày trong bản đồ island_map.webp (vẫn giữ khoảng cách >= 115px khỏi Kho Lúa & Đền Thờ)
        const cx = this.island.centerX;
        const cy = this.island.centerY;
        const farmPlots = [
          { x0: cx - 172, x1: cx + 68, y0: cy + 305, y1: cy + 455 },
          { x0: cx + 195, x1: cx + 740, y0: cy + 280, y1: cy + 448 },
        ];
        for (let i = 0; i < 20; i++) {
          const pl = farmPlots[Math.random() < 0.36 ? 0 : 1];
          const px = Math.round(pl.x0 + Math.random() * (pl.x1 - pl.x0));
          const py = Math.round(pl.y0 + Math.random() * (pl.y1 - pl.y0));
          if (
            this.island.isWalkable(px, py, this.village.buildings, this.altar) &&
            this.isSafeGrainSpot(px, py, 115) &&
            !this.resources.some((r) => r.alive && Math.hypot(r.x - px, r.y - py) < 34)
          ) {
            return { x: px, y: py };
          }
        }
        for (let i = 0; i < 16; i++) {
          const zpt = this.island.getRandomPointInZone("farm", this.village.buildings, this.altar);
          if (zpt && this.isSafeGrainSpot(zpt.x, zpt.y, 115)) return zpt;
        }
        for (let i = 0; i < 24; i++) {
          const pt = this.island.getRandomWalkablePoint(this.village.buildings, this.altar);
          if (pt && pt.y >= this.island.centerY + 40 && this.isSafeGrainSpot(pt.x, pt.y, 115)) {
            const nearRes = this.resources.some((r) => r.alive && Math.hypot(r.x - pt.x, r.y - pt.y) < 30);
            if (!nearRes) return pt;
          }
        }
        for (let i = 0; i < 20; i++) {
          const pt = this.island.getRandomWalkablePoint(this.village.buildings, this.altar);
          if (pt && this.isSafeGrainSpot(pt.x, pt.y, 115)) return pt;
        }
        return null;
      }
      const zpt = this.island.getRandomPointInZone(zone, this.village.buildings, this.altar);
      if (zpt) return zpt;
      // Fallback: tìm bất kỳ điểm đất trống hợp lệ nào trên đảo
      for (let i = 0; i < 20; i++) {
        const pt = this.island.getRandomWalkablePoint(this.village.buildings, this.altar);
        if (pt && Math.hypot(pt.x - this.altar.x, pt.y - this.altar.y) > 95) {
          const nearRes = this.resources.some((r) => r.alive && Math.hypot(r.x - pt.x, r.y - pt.y) < 34);
          if (!nearRes) return pt;
        }
      }
      return this.island.getRandomWalkablePoint(this.village.buildings, this.altar);
    }

    /**
     * Đền Thờ Sinh Sôi:
     * - manual = true: Tốn 15 Mana, kích hoạt phước lành tức thì (+3 Lúa · +3 Cây · +2 Vỉa Đá)
     * - manual = false: Xung sinh sôi thụ động mỗi 11 giây từ Đền Thờ, tự bù tài nguyên thiếu theo dân số!
     */
    triggerAltarBloom(manual = true) {
      const caps = this.getDynamicResourceCaps();
      let grainCount = this.resources.filter((r) => r.alive && r.kind === "grain").length;
      let treeCount = this.resources.filter((r) => r.alive && r.kind === "tree").length;
      let oreCount = this.resources.filter((r) => r.alive && r.kind === "ore").length;

      if (manual) {
        if (this.village.mana < 15) {
          this.sfx.error();
          this.particles.spawnText(this.altar.x, this.altar.y - 68, "Cần 15 Mana để ban Phước Sinh Sôi!", "#ff7c61", 21);
          return false;
        }
        this.village.mana = Math.max(0, this.village.mana - 15);
        let healedBuildings = 0;
        for (const b of this.village.buildings) {
          if (b.alive && b.built && b.hp < b.maxHp) {
            const healAmt = Math.max(1, Math.round(b.maxHp * 0.25));
            b.hp = Math.min(b.maxHp, b.hp + healAmt);
            healedBuildings += 1;
            this.particles.spawnRing(b.x, b.y - 8, 44, "#7ff0a8");
          }
        }
        if (this.altar && this.altar.hp < this.altar.maxHp) {
          const altarHeal = Math.max(1, Math.round(this.altar.maxHp * 0.25));
          this.altar.repair(altarHeal, this.particles);
          healedBuildings += 1;
        }
        this.altarBloomBoostTimer = 20.0;
        this.sfx.growUp();
        this.particles.spawnRuneCircle(this.altar.x, this.altar.y - 6, {
          radius: 150,
          color: "#7ff0a8",
          secondary: "#ffe27a",
          duration: 2.5,
          glyphs: 12,
          starPoints: 6,
        });
        this.particles.spawnRing(this.altar.x, this.altar.y - 18, 175, "#7ff0a8");
        this.particles.spawnRing(this.altar.x, this.altar.y - 18, 115, "#ffe27a");
        const healNote = healedBuildings > 0 ? `hồi +25% HP (${healedBuildings} công trình) · ` : "+25% HP công trình · ";
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 78,
          `🌿 PHƯỚC SINH SÔI! ${healNote}x2 sinh sản & trẻ lớn (20s)`,
          "#8ef7c8",
          23
        );
        this.creature.pushLog(`🌿 Đền Thờ ban Phước Sinh Sôi (${healNote}x2 sinh sản & trẻ trưởng thành trong 20s).`);
        this.syncHUD();
        return true;
      }

      // Chế độ thụ động mỗi 11 giây: tự bù tối đa 2 tài nguyên đang thiếu so với dân số
      const deficits = [
        { kind: "grain", gap: caps.grain - grainCount },
        { kind: "tree", gap: caps.tree - treeCount },
        { kind: "ore", gap: caps.ore - oreCount },
      ]
        .filter((d) => d.gap > 0)
        .sort((a, b) => b.gap - a.gap);

      if (deficits.length === 0) return false;

      let spawnedAny = 0;
      const toSpawn = deficits.slice(0, 2);
      for (const d of toSpawn) {
        const pt = this.findResourceSpawnSpot(d.kind);
        if (pt && this.spawnResource(d.kind, pt.x, pt.y, true)) {
          spawnedAny++;
          this.particles.spawnRing(pt.x, pt.y - 8, 34, "#7ff0a8");
        }
      }
      if (spawnedAny > 0) {
        this.particles.spawnRing(this.altar.x, this.altar.y - 20, 118, "#7ff0a8");
        this.particles.spawnText(this.altar.x, this.altar.y - 62, "🌿 Đền Thờ tự sinh sôi tài nguyên", "#9bf7c4", 17);
      }
      return spawnedAny > 0;
    }

    /** Hiến tế tài nguyên dư thừa tại Đền Thờ -> Mana + Kim Cương + Trưởng Thành (hồi chiêu 8s) */
    performAltarOffering() {
      const v = this.village;
      if ((this.offeringCooldown || 0) > 0) {
        this.sfx.error();
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 68,
          `⛩ Hiến Tế đang hồi (${Math.ceil(this.offeringCooldown)}s)!`,
          "#ffd29c",
          20
        );
        return false;
      }
      if (v.wood < 40 || v.stone < 25 || v.grain < 25) {
        this.sfx.error();
        this.particles.spawnText(this.altar.x, this.altar.y - 68, "Cần 40 Gỗ · 25 Đá · 25 Lúa để Hiến Tế!", "#ff7c61", 21);
        return false;
      }
      v.wood -= 40;
      v.stone -= 25;
      v.grain -= 25;
      this.offeringCooldown = 8;
      v.addMana(45);

      const isMaxGrowth = (this.creature.growth || 0) >= 100;
      const bonusDiamonds = isMaxGrowth ? 6 : 0;
      if (this.creature.equipment) this.creature.equipment.essence += 18 + bonusDiamonds;
      if (!isMaxGrowth) {
        this.creature.addGrowth(2.0, this.particles, this.sfx, { raw: true });
      }

      if (typeof v.addFestivalBlessing === "function") {
        const started = v.addFestivalBlessing(22, {
          creature: this.creature,
          particles: this.particles,
          sfx: this.sfx,
          onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
        });
        if (started) this.recordEndlessBounty("festival", 1);
      }
      this.sfx.growUp();
      this.particles.spawnRing(this.altar.x, this.altar.y - 24, 150, "#ffe27a");
      const rewardNote = isMaxGrowth
        ? `+45 Niềm Tin · +${18 + bonusDiamonds}💎 (bù +6💎) · +22% Lễ Hội`
        : "+45 Niềm Tin · +18💎 · +2% Lớn · +22% Lễ Hội";
      this.particles.spawnText(this.altar.x, this.altar.y - 78, `⛩ HIẾN TẾ THÀNH CÔNG! ${rewardNote}`, "#ffe27a", 24);
      this.creature.pushLog(`⛩ Hiến tế tại Đền Thờ (${rewardNote}).`);
      this.saveProgress();
      this.syncHUD();
      return true;
    }

    /** Giao thương đổi Gỗ & Lúa dư lấy Đá, Kim Cương & Phúc Lành Lễ Hội (yêu cầu đã xây Chợ Giao Thương) */
    performSurplusTrade() {
      const hasMarket = this.village.getBuiltCount("market") > 0;
      if (!hasMarket) {
        this.sfx.error();
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 78,
          "🏪 Cần xây Chợ Giao Thương để mở Đổi Hàng!",
          "#ffd29c",
          21
        );
        return false;
      }
      const woodCost = 72;
      const grainCost = 64;
      if (this.village.wood < woodCost || this.village.grain < grainCost) {
        this.sfx.error();
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 78,
          `⚖ Cần ${woodCost} Gỗ · ${grainCost} Lúa để đổi hàng!`,
          "#ff7c61",
          20
        );
        return false;
      }
      this.village.wood -= woodCost;
      this.village.grain -= grainCost;
      const stoneReward = 42;
      const diamReward = 15;
      this.village.addStone(stoneReward);
      if (this.creature && this.creature.equipment) {
        this.creature.equipment.essence = (this.creature.equipment.essence || 0) + diamReward;
      }
      if (typeof this.village.addFestivalBlessing === "function") {
        const started = this.village.addFestivalBlessing(15, {
          creature: this.creature,
          particles: this.particles,
          sfx: this.sfx,
          onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
        });
        if (started) this.recordEndlessBounty("festival", 1);
      }
      this.sfx.pickup();
      this.particles.spawnRing(this.altar.x, this.altar.y - 20, 130, "#7cf5ff");
      this.particles.spawnText(
        this.altar.x,
        this.altar.y - 84,
        `⚖ GIAO THƯƠNG THÀNH CÔNG! +${stoneReward} Đá · +${diamReward}💎 · +15% Lễ Hội`,
        "#9ef5ff",
        22
      );
      this.creature.pushLog(`⚖ Đổi ${woodCost} Gỗ + ${grainCost} Lúa lấy +${stoneReward} Đá & +${diamReward} Kim Cương.`);
      this.saveProgress();
      this.syncHUD();
      return true;
    }

    createInitialTrials() {
      return [
        {
          id: "decree_1",
          title: "📜 Chương 1 (1/10) · Thánh Chỉ Đầu Tiên",
          desc: "Trả lời 1 lần Thỉnh Ý của Sói Thần để định hình thói quen đầu tiên.",
          goal: 1,
          progress: 0,
          rewardText: "Thưởng: +30 Mana · +3% Lớn",
          reward: { mana: 30, growth: 3, essence: 0 },
        },
        {
          id: "decree_3",
          title: "📜 Chương 1 (2/10) · Định Hình Bản Tính",
          desc: "Ban thêm 3 Thánh Chỉ (Đồng ý / Không đồng ý / Tùy Thần Thú) để thức tỉnh Hình Thái.",
          goal: 3,
          progress: 0,
          rewardText: "Thưởng: +35 Niềm Tin · +4% Lớn · +15 Kim Cương",
          reward: { mana: 35, growth: 4, essence: 15 },
        },
        {
          id: "spell_master",
          title: "📜 Chương 1 (3/10) · Khai Mở Phép Thuật",
          desc: "Làm mẫu Phép Mưa hoặc Sét gần Sói đến khi Sói học thuộc 100%.",
          goal: 1,
          progress: 0,
          rewardText: "Thưởng: +45 Niềm Tin · +5% Lớn · +18 Kim Cương",
          reward: { mana: 45, growth: 5, essence: 18 },
        },
        {
          id: "defeat_sea",
          title: "📜 Chương 1 (4/10) · Hộ Vệ Đảo Thần",
          desc: "Cùng Sói Thần tiêu diệt 5 quái biển hoặc hạ 1 Hải Quái Cự Thú (bảo đảm rơi Ấn Ký).",
          goal: 5,
          progress: 0,
          rewardText: "Thưởng: +65 Niềm Tin · +5% Lớn · +35 Kim Cương · 1 Rương Hiếm",
          reward: { mana: 65, growth: 5, essence: 35, rareDrop: true },
        },
        {
          id: "equip_item",
          title: "📜 Chương 1 (5/10) · Khai Mở Ấn Ký",
          desc: "Trang bị 1 Ấn Ký cho Sói Thần (kéo thả rương lên Sói hoặc mặc trong Tab Ấn Ký).",
          goal: 1,
          progress: 0,
          rewardText: "Thưởng: +75 Niềm Tin · +6% Lớn · +40 Kim Cương · 1 Rương Sử Thi",
          reward: { mana: 75, growth: 6, essence: 40, epicDrop: true },
        },
        {
          id: "build_civic",
          title: "📜 Chương 2 (6/10) · Thương Cảng & Học Viện",
          desc: "Hoàn thành 1 🏪 Chợ Đảo và 1 🏫 Trường Học để bùng nổ kinh tế & học phép.",
          goal: 2,
          progress: 0,
          rewardText: "Thưởng: +45 Niềm Tin · +30 Kim Cương · +4% Lớn",
          reward: { mana: 45, growth: 4, essence: 30 },
        },
        {
          id: "spell_combo",
          title: "📜 Chương 2 (7/10) · Cộng Hưởng Thần–Sói",
          desc: "Kích hoạt 1 Combo Phép (Mưa+Sét · Khiên+Sói · Thiên Thạch+Mưa).",
          goal: 1,
          progress: 0,
          rewardText: "Thưởng: +55 Niềm Tin · +35 Kim Cương · +5% Lớn",
          reward: { mana: 55, growth: 5, essence: 35 },
        },
        {
          id: "beach_explore",
          title: "📜 Chương 2 (8/10) · Khám Phá Bờ Cát Vàng",
          desc: "Thu thập 3 báu vật dạt bờ biển hoặc để Sói chơi cùng sinh vật bãi cát.",
          goal: 3,
          progress: 0,
          rewardText: "Thưởng: +50 Niềm Tin · +32 Kim Cương · +4% Lớn",
          reward: { mana: 50, growth: 4, essence: 32 },
        },
        {
          id: "biped_form",
          title: "📜 Chương 2 (9/10) · Thức Tỉnh Chiến Lang",
          desc: "Nuôi dưỡng Sói Thần đạt mốc 60% Trưởng Thành để thức tỉnh Mức 7.",
          goal: 1,
          progress: 0,
          rewardText: "Thưởng: +75 Niềm Tin · +55 Kim Cương · 1 Rương Sử Thi",
          reward: { mana: 75, growth: 3, essence: 55, epicDrop: true },
        },
        {
          id: "boss_slayer",
          title: "📜 Chương 2 (10/10) · Đại Tướng Hộ Đảo",
          desc: "Hạ gục 2 Hải Quái Cự Thú có cổ ngữ hoặc bảo vệ đảo vượt qua Đợt 6.",
          goal: 2,
          progress: 0,
          rewardText: "Thưởng: +110 Niềm Tin · +90 Kim Cương · 1 Rương Sử Thi",
          reward: { mana: 110, growth: 6, essence: 90, epicDrop: true },
        },
      ];
    }

    formatSavedAt(ts) {
      if (!Number.isFinite(ts) || ts <= 0) return "Bản lưu trước";
      const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diffSec < 45) return "Vừa xong";
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      return `${hh}:${mm} · ${dd}/${mo}`;
    }

    syncSaveTimeMeta() {
      if (!this.saveTimeMeta) return;
      if (this._saveFlashTimer) return;
      this.saveTimeMeta.textContent = this.lastSavedAt ? this.formatSavedAt(this.lastSavedAt) : "Chưa lưu";
    }

    inspectSavedProgress() {
      try {
        const raw = window.localStorage.getItem("bw2_dao_than_thoai_save_v1");
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || typeof data !== "object") return null;
        if (data.v !== 1 && data.v !== 2 && data.v !== 3) return null;
        if (!data.creature && !data.village) return null;
        return data;
      } catch (err) {
        console.warn("[BW2 Load Inspect]", err);
        return null;
      }
    }

    openSaveChoiceModal(data) {
      if (!this.saveChoiceModal || !data) return;
      const growth = Math.round(Math.max(0, Math.min(100, (data.creature && data.creature.growth) || 0)));
      const stageNames = [
        "Ấu Lang",
        "Linh Sói Con",
        "Sói Thiếu Niên",
        "Sói Thanh Niên",
        "Sói Trưởng Thành",
        "Cự Lang Vương",
        "Lang Nhân Giác Tỉnh",
        "Chiến Lang Thần Tướng",
        "Hộ Quốc Lang Vương",
        "Thượng Cổ Chiến Thần Lang",
      ];
      const stageIdx = Math.min(stageNames.length - 1, Math.floor(growth / 10));
      const vVisible = Array.isArray(data.villagers) ? data.villagers.length : 4;
      const vReserve =
        data.village && Number.isFinite(data.village.reservePop)
          ? Math.max(0, Math.floor(data.village.reservePop))
          : 0;
      const vCount = vVisible + vReserve;
      const bCount = data.village && Array.isArray(data.village.buildings) ? data.village.buildings.length : 1;
      const wavesCleared = (data.waves && Number.isFinite(data.waves.wavesCleared)) ? data.waves.wavesCleared : 0;
      const trialNum = Number.isFinite(data.trialIndex) ? Math.min(this.trials.length, data.trialIndex + 1) : 1;

      const diffBadge = data.difficulty === "nightmare" ? " · 🔥 Ác Mộng" : "";
      if (this.scWolfMeta) this.scWolfMeta.textContent = `${stageNames[stageIdx]} · ${growth}%${diffBadge}`;
      if (this.scVillageMeta) this.scVillageMeta.textContent = `${vCount} dân · ${bCount} công trình`;
      if (this.scWaveMeta) this.scWaveMeta.textContent = `Đã vượt ${wavesCleared} đợt · Nhiệm vụ ${trialNum}/${this.trials.length}`;
      if (this.scSavedAtMeta) this.scSavedAtMeta.textContent = this.formatSavedAt(data.savedAt);

      this.setNewGameDifficulty(this.selectedNewDifficulty || "normal");
      if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.add("hidden");
      if (this.saveChoiceActions) this.saveChoiceActions.classList.remove("hidden");
      this.saveChoiceModal.classList.remove("hidden");
    }

    closeSaveChoiceModal() {
      if (this.saveChoiceModal) this.saveChoiceModal.classList.add("hidden");
      if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.add("hidden");
      if (this.saveChoiceActions) this.saveChoiceActions.classList.remove("hidden");
    }

    openResetConfirmModal() {
      if (this.resetConfirmModal) this.resetConfirmModal.classList.remove("hidden");
    }

    closeResetConfirmModal() {
      if (this.resetConfirmModal) this.resetConfirmModal.classList.add("hidden");
    }

    saveProgress(opts = {}) {
      if (!this.ready || this.sessionState !== "PLAYING") return false;
      if (opts.passive && !this._hasSessionProgress && this.elapsed < 8) return false;
      try {
        const c = this.creature;
        const eq = c.equipment;
        const savedBuildings = (this.village.buildings || [])
          .filter((b) => b && b.alive)
          .map((b) => ({
            id: b.id,
            type: b.type,
            x: Math.round(b.x),
            y: Math.round(b.y),
            level: b.level || 1,
            built: Boolean(b.built),
            isRuin: Boolean(b.isRuin),
            progress: Number((b.progress || 0).toFixed(3)),
            hp: Math.round(b.hp || 100),
          }));
        const savedVillagers = (this.villagers || [])
          .filter((v) => v && v.alive)
          .map((v) => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            x: Math.round(v.x),
            y: Math.round(v.y),
            profession: v.isChild ? null : v.profession || null,
            isChild: Boolean(v.isChild),
            childAgeTimer: Number((v.childAgeTimer || 0).toFixed(2)),
            hp: Math.round(v.hp || 38),
            breedCooldown: Number((v.breedCooldown || 12).toFixed(1)),
          }));
        const now = Date.now();
        const payload = {
          v: 3,
          savedAt: now,
          creature: {
            growth: c.growth,
            alignment: c.alignment,
            hunger: c.hunger,
            energy: c.energy,
            mood: c.mood,
            bond: c.bond,
            creativity: c.creativity,
            hp: Math.round(c.hp || c.maxHp || 260),
            ultCharge: Number((c.ultCharge || 0).toFixed(1)),
            x: Math.round(c.x),
            y: Math.round(c.y),
            lastStageIndex: Number.isFinite(c.lastStageIndex) ? c.lastStageIndex : 0,
            weights: c.weights,
            habitDecrees: c.habitDecrees || {},
            personality: c.personality || null,
            activeArchetypeId: c.activeArchetypeId || "origin",
            spellKnowledge: c.spellKnowledge,
            apexUpgrades: c.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 },
            endlessUpgrades: c.endlessUpgrades || { armor: 0, might: 0 },
            blessings: c.blessings || {},
            infinitePowerStacks: Math.max(0, Math.floor(Number(c.infinitePowerStacks) || 0)),
            soulHarvestBonusHp: Math.min(1200, Math.max(0, Math.floor(Number(c.soulHarvestBonusHp) || 0))),
            hasMetKraken: Boolean(c.hasMetKraken),
            krakenOracleAsked: Boolean(c.krakenOracleAsked),
            equipment: eq
              ? {
                  equipped: eq.equipped,
                  inventory: eq.inventory,
                  essence: eq.essence,
                  nonBossDryKills: eq.nonBossDryKills,
                  bossDryMythic: eq.bossDryMythic,
                  firstBossDropped: eq.firstBossDropped,
                  autoSalvageTier: eq.autoSalvageTier || "off",
                }
              : null,
          },
          village: {
            wood: this.village.wood,
            stone: this.village.stone,
            grain: this.village.grain,
            mana: this.village.mana,
            altarHp: this.altar ? Math.round(this.altar.hp) : 600,
            festivalBlessing: this.village.festivalBlessing || 0,
            festivalTimer: this.village.festivalTimer || 0,
            festivalsHeld: this.village.festivalsHeld || 0,
            reservePop: Math.max(0, Math.floor(this.village.reservePop || 0)),
            petitionImpressivenessBonus: Math.max(0, Math.floor(this.village.petitionImpressivenessBonus || 0)),
            militaryTechLv: Math.max(0, Math.floor(this.village.militaryTechLv || 0)),
            buildings: savedBuildings,
          },
          villagers: savedVillagers,
          waves: {
            waveNumber: this.waves.waveNumber,
            wavesCleared: this.waves.wavesCleared,
            totalKilled: this.waves.totalKilled,
            countdown: Number((this.waves.countdown || 50).toFixed(1)),
            predatorTimer: Number((this.waves.predatorTimer || 45).toFixed(1)),
          },
          trialIndex: this.trialIndex,
          trialProgress: this.trials.map((t) => t.progress),
          trialProgressById: Object.fromEntries(this.trials.map((t) => [t.id, t.progress])),
          endlessBounty: this.endlessBounty || null,
          bountiesCompleted: this.bountiesCompleted || 0,
          meta: {
            elapsed: Number((this.elapsed || 0).toFixed(1)),
            dayClock: Number((this.dayClock || 24).toFixed(1)),
            timeMode: this.timeMode || "auto",
            guideDismissed: Boolean(this.guideDismissed),
            victoryShown: Boolean(this.victoryShown),
            freeBlessingDraws: Math.max(0, Math.floor(this.freeBlessingDraws || 0)),
            manualBlessingDraws: Math.max(0, Math.floor(this.manualBlessingDraws || 0)),
            manualBlessingDrawsThisWave: Math.max(0, Math.floor(this.manualBlessingDrawsThisWave || 0)),
            rivalDuelCooldown: Number((Number.isFinite(this.rivalDuelCooldown) ? this.rivalDuelCooldown : 240).toFixed(1)),
            krakenGlobalCooldown: Number(Math.max(0, Number(this.krakenGlobalCooldown) || 0).toFixed(1)),
            firstArtifactGuaranteed: Boolean(this._firstArtifactGuaranteed),
            militiaDesired: Math.max(0, Math.floor(this.militiaDesired || 0)),
            autoMilitiaAnnounced: Boolean(this._autoMilitiaAnnounced),
            weather: this.weather
              ? {
                  kind: this.weather.kind,
                  timer: Number((this.weather.timer || 40).toFixed(1)),
                  duration: this.weather.duration || 50,
                  lastHarsh: this.weather.lastHarsh || null,
                }
              : null,
            miracleCooldowns: this.miracleCooldowns
              ? {
                  storm: Number((this.miracleCooldowns.storm || 0).toFixed(1)),
                  goldRain: Number((this.miracleCooldowns.goldRain || 0).toFixed(1)),
                  titan: Number((this.miracleCooldowns.titan || 0).toFixed(1)),
                }
              : null,
          },
          difficulty: this.difficulty || "normal",
          peacePause: Boolean(this.peacePause && this.difficulty !== "nightmare"),
          seasonIndex: Math.max(0, Math.floor(this.seasonIndex || 0)) % SEASONS.length,
          seasonTimer: Number((Number.isFinite(this.seasonTimer) ? this.seasonTimer : SEASON_DURATION).toFixed(1)),
          claimedImpressMilestones: Array.isArray(this.claimedImpressMilestones)
            ? this.claimedImpressMilestones.slice()
            : [],
          workforceAuto: Boolean(this.workforceAuto),
          seaDisturbance: this.seaDisturbance || 0,
          krakenKilled: this.krakenKilled || 0,
          worldW: WORLD_W,
          worldH: WORLD_H,
        };
        window.localStorage.setItem("bw2_dao_than_thoai_save_v1", JSON.stringify(payload));
        this._hasSessionProgress = true;
        this.lastSavedAt = now;
        this.syncSaveTimeMeta();
        if (opts.manual && this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "💾 Đã lưu tiến trình Đảo Thần Thoại!", "#9bf5c2", 20);
        }
        return true;
      } catch (err) {
        console.warn("[BW2 Save]", err);
        if (opts.manual && this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "⚠ Trình duyệt đang chặn lưu bộ nhớ!", "#ff8a75", 20);
        }
        return false;
      }
    }

    /** Mã hóa & sao chép mã Save (Base64 UTF-8) ra clipboard kèm fallback window.prompt */
    exportSaveCode(opts = {}) {
      this.saveProgress({ manual: false });
      const raw = window.localStorage.getItem("bw2_dao_than_thoai_save_v1");
      if (!raw) {
        if (this.sfx) this.sfx.error();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "⚠ Chưa có dữ liệu Save để xuất!", "#ff8a75", 20);
        }
        return null;
      }
      let encoded = "";
      try {
        encoded = window.btoa(unescape(encodeURIComponent(raw)));
      } catch (err) {
        console.warn("[BW2 ExportSave]", err);
        if (this.sfx) this.sfx.error();
        return null;
      }
      const notifySuccess = () => {
        if (this.sfx) this.sfx.pickup();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "📤 Đã sao chép mã Save!", "#9bf5c2", 21);
        }
      };
      const fallbackPrompt = () => {
        if (!opts.silent) {
          window.prompt("Sao chép mã Save bên dưới để chuyển sang máy khác:", encoded);
        }
        notifySuccess();
      };
      if (!opts.silent && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(encoded)
          .then(() => notifySuccess())
          .catch(() => fallbackPrompt());
      } else if (!opts.silent) {
        fallbackPrompt();
      }
      return encoded;
    }

    /** Giải mã & kiểm tra tính hợp lệ của mã Save (Base64 hoặc JSON) trước khi ghi đè localStorage */
    importSaveCode(rawInput, opts = {}) {
      const trimmed = typeof rawInput === "string" ? rawInput.trim() : "";
      if (!trimmed) {
        if (this.sfx) this.sfx.error();
        return false;
      }
      let parsed = null;
      const tryDecode = (str) => {
        if (str.startsWith("{")) {
          return JSON.parse(str);
        }
        try {
          const decoded = decodeURIComponent(escape(window.atob(str)));
          return JSON.parse(decoded);
        } catch (_b64Err) {
          return JSON.parse(str);
        }
      };
      try {
        parsed = tryDecode(trimmed);
      } catch (_err) {
        parsed = null;
      }
      if (!parsed || typeof parsed !== "object" || (!parsed.village && !parsed.creature)) {
        if (this.sfx) this.sfx.error();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "⚠ Mã Save không hợp lệ — giữ nguyên bản lưu cũ!", "#ff8a75", 20);
        }
        return false;
      }
      try {
        window.localStorage.setItem("bw2_dao_than_thoai_save_v1", JSON.stringify(parsed));
        if (this.sfx) this.sfx.pickup();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "📥 Đã nhập mã Save! Đang khôi phục đảo...", "#9bf5c2", 21);
        }
        if (opts.reload) {
          window.location.reload();
        }
        return true;
      } catch (err) {
        console.warn("[BW2 ImportSave]", err);
        if (this.sfx) this.sfx.error();
        return false;
      }
    }

    loadProgress(preParsedData = null) {
      try {
        const data = preParsedData || this.inspectSavedProgress();
        if (!data) return false;

        // Tự động căn giữa lại tọa độ làng cũ khi mở rộng kích thước đảo (2400x1440 -> 2880x1728)
        const savedWorldW = Number.isFinite(data.worldW) ? data.worldW : 2400;
        const savedWorldH = Number.isFinite(data.worldH) ? data.worldH : 1440;
        const offsetX = (WORLD_W - savedWorldW) * 0.5;
        const offsetY = (WORLD_H - savedWorldH) * 0.5;

        const c = this.creature;
        if (data.village) {
          if (Number.isFinite(data.village.wood)) this.village.wood = data.village.wood;
          if (Number.isFinite(data.village.stone)) this.village.stone = data.village.stone;
          if (Number.isFinite(data.village.grain)) this.village.grain = data.village.grain;
          if (Number.isFinite(data.village.festivalBlessing)) this.village.festivalBlessing = data.village.festivalBlessing;
          if (Number.isFinite(data.village.festivalTimer)) this.village.festivalTimer = Math.max(0, data.village.festivalTimer);
          if (Number.isFinite(data.village.festivalsHeld)) this.village.festivalsHeld = data.village.festivalsHeld;
          this.village.reservePop = Number.isFinite(data.village.reservePop)
            ? Math.max(0, Math.floor(data.village.reservePop))
            : 0;
          this.village.petitionImpressivenessBonus = Number.isFinite(data.village.petitionImpressivenessBonus)
            ? Math.max(0, Math.floor(data.village.petitionImpressivenessBonus))
            : 0;
          this.village.militaryTechLv = Number.isFinite(data.village.militaryTechLv)
            ? Math.min(12, Math.max(0, Math.floor(data.village.militaryTechLv)))
            : 0;
          // Khôi phục toàn bộ công trình đã xây & cấp nâng cấp (hỗ trợ cả khi 0 công trình)
          if (Array.isArray(data.village.buildings)) {
            const restored = [];
            for (const sb of data.village.buildings) {
              if (!sb || !BUILDING_DEFS[sb.type]) continue;
              if (!Number.isFinite(sb.x) || !Number.isFinite(sb.y)) continue;
              const bx = Math.max(120, Math.min(WORLD_W - 120, sb.x + offsetX));
              const by = Math.max(120, Math.min(WORLD_H - 120, sb.y + offsetY));
              restored.push(
                new Building({
                  id: sb.id,
                  type: sb.type,
                  x: bx,
                  y: by,
                  sprites: this.villageSprites,
                  built: Boolean(sb.built),
                  isRuin: Boolean(sb.isRuin),
                  progress: sb.progress,
                  level: sb.level || 1,
                  hp: sb.hp,
                })
              );
            }
            this.village.buildings = restored;
          }
        }

        // Khôi phục toàn bộ dân làng & nghề nghiệp
        if (Array.isArray(data.villagers) && data.villagers.length > 0) {
          const restoredV = [];
          for (const sv of data.villagers) {
            if (!sv || !Number.isFinite(sv.x) || !Number.isFinite(sv.y)) continue;
            let vx = sv.x + offsetX;
            let vy = sv.y + offsetY;
            if (!this.island.isOnLand(vx, vy)) {
              vx = this.island.centerX + (Math.random() - 0.5) * 140;
              vy = this.island.centerY + 120 + (Math.random() - 0.5) * 60;
            }
            restoredV.push(
              new Villager({
                id: sv.id,
                name: sv.name,
                gender: sv.gender === "female" ? "female" : "male",
                x: vx,
                y: vy,
                profession: sv.isChild ? null : sv.profession || null,
                isChild: Boolean(sv.isChild),
                childAgeTimer: sv.childAgeTimer,
                hp: sv.hp,
                breedCooldown: sv.breedCooldown,
                villageSprites: this.villageSprites,
              })
            );
          }
          if (restoredV.length > MAX_VISIBLE_VILLAGERS) {
            const overflow = restoredV.length - MAX_VISIBLE_VILLAGERS;
            this.villagers = restoredV.slice(0, MAX_VISIBLE_VILLAGERS);
            this.village.reservePop = Math.max(0, Math.floor(this.village.reservePop || 0)) + overflow;
          } else if (restoredV.length > 0) {
            this.villagers = restoredV;
          }
        }
        this.clearAllStrandedVillagers();

        if (data.creature) {
          if (Number.isFinite(data.creature.growth)) c.growth = Math.max(0, Math.min(100, data.creature.growth));
          if (Number.isFinite(data.creature.alignment)) c.alignment = Math.max(-100, Math.min(100, data.creature.alignment));
          if (Number.isFinite(data.creature.hunger)) c.hunger = data.creature.hunger;
          if (Number.isFinite(data.creature.energy)) c.energy = data.creature.energy;
          if (Number.isFinite(data.creature.mood)) c.mood = data.creature.mood;
          if (Number.isFinite(data.creature.bond)) c.bond = data.creature.bond;
          if (Number.isFinite(data.creature.creativity)) c.creativity = data.creature.creativity;
          if (Number.isFinite(data.creature.ultCharge)) c.ultCharge = Math.max(0, Math.min(100, data.creature.ultCharge));
          if (Number.isFinite(data.creature.lastStageIndex)) c.lastStageIndex = data.creature.lastStageIndex;
          if (Number.isFinite(data.creature.x) && Number.isFinite(data.creature.y)) {
            const cx = data.creature.x + offsetX;
            const cy = data.creature.y + offsetY;
            if (this.island.isOnLand(cx, cy)) {
              c.x = cx;
              c.y = cy;
            }
          }
          if (data.creature.weights) Object.assign(c.weights, data.creature.weights);
          if (data.creature.habitDecrees && typeof data.creature.habitDecrees === "object") {
            c.habitDecrees = Object.assign({}, data.creature.habitDecrees);
          }
          if (data.creature.personality && typeof data.creature.personality === "object") {
            Object.assign(c.personality, data.creature.personality);
          }
          if (typeof data.creature.activeArchetypeId === "string") {
            c.activeArchetypeId = data.creature.activeArchetypeId;
          }
          if (data.creature.spellKnowledge) Object.assign(c.spellKnowledge, data.creature.spellKnowledge);
          if (data.creature.apexUpgrades && typeof data.creature.apexUpgrades === "object") {
            const rawApex = data.creature.apexUpgrades;
            const safeApexLv = (v) => Math.min(8, Math.max(0, Math.floor(Number(v) || 0)));
            c.apexUpgrades = {
              hp: safeApexLv(rawApex.hp),
              atk: safeApexLv(rawApex.atk),
              speed: safeApexLv(rawApex.speed),
              magic: safeApexLv(rawApex.magic),
              defense: safeApexLv(rawApex.defense),
            };
          } else {
            c.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
          }
          if (data.creature.endlessUpgrades && typeof data.creature.endlessUpgrades === "object") {
            const rawEu = data.creature.endlessUpgrades;
            const safeEu = (v) => Math.max(0, Math.floor(Number(v) || 0));
            c.endlessUpgrades = {
              armor: safeEu(rawEu.armor),
              might: safeEu(rawEu.might),
            };
          } else {
            c.endlessUpgrades = { armor: 0, might: 0 };
          }
          if (data.creature.blessings && typeof data.creature.blessings === "object") {
            c.blessings = window.BW2Blessings
              ? window.BW2Blessings.sanitizeBlessings(data.creature.blessings)
              : Object.assign({}, data.creature.blessings);
          } else {
            c.blessings = {};
          }
          c.infinitePowerStacks = Math.max(0, Math.floor(Number(data.creature.infinitePowerStacks) || 0));
          c.soulHarvestBonusHp = Math.min(1200, Math.max(0, Math.floor(Number(data.creature.soulHarvestBonusHp) || 0)));
          c.hasMetKraken = Boolean(data.creature.hasMetKraken);
          c.krakenOracleAsked = Boolean(data.creature.krakenOracleAsked);
          if (data.creature.equipment && c.equipment) {
            const deq = data.creature.equipment;
            if (deq.equipped) c.equipment.equipped = Object.assign({ armor: null, crest: null, claw: null, collar: null }, deq.equipped);
            if (Array.isArray(deq.inventory)) c.equipment.inventory = deq.inventory.slice(0, c.equipment.maxInventory);
            if (Number.isFinite(deq.essence)) c.equipment.essence = deq.essence;
            if (Number.isFinite(deq.nonBossDryKills)) c.equipment.nonBossDryKills = deq.nonBossDryKills;
            if (Number.isFinite(deq.bossDryMythic)) c.equipment.bossDryMythic = deq.bossDryMythic;
            if (typeof deq.firstBossDropped === "boolean") c.equipment.firstBossDropped = deq.firstBossDropped;
            if (typeof c.equipment.setAutoSalvageTier === "function") {
              c.equipment.setAutoSalvageTier(deq.autoSalvageTier || "off");
            }
            if (typeof c.equipment.syncNextUidFromState === "function") {
              c.equipment.syncNextUidFromState();
            }
          }
          c.spriteKey = c.isEvil() ? "wolf_evil" : "wolf_good";
          c.updateGrowthScale(false);
          if (typeof this.village.refreshSynergies === "function") {
            this.village.refreshSynergies();
          }
          if (typeof this.village.recalculateMaxMana === "function") {
            this.village.recalculateMaxMana(c);
          }
          if (this.altar && typeof this.altar.syncMaxHp === "function") {
            this.altar.syncMaxHp(this.village.buildings);
            if (data.village && Number.isFinite(data.village.altarHp)) {
              this.altar.hp = Math.max(1, Math.min(this.altar.maxHp, data.village.altarHp));
            }
          }
          c.syncCombatStats(this.village);
          if (Number.isFinite(data.creature.hp)) {
            c.hp = Math.max(1, Math.min(c.maxHp, data.creature.hp));
          }
        }

        if (data.village) {
          if (typeof this.village.recalculateMaxMana === "function") {
            this.village.recalculateMaxMana(c);
          }
          if (Number.isFinite(data.village.mana)) {
            this.village.mana = Math.min(this.village.maxMana, Math.max(0, data.village.mana));
          }
          if (typeof this.village.clampResources === "function") {
            this.village.clampResources();
          }
        }
        if (data.waves) {
          if (Number.isFinite(data.waves.waveNumber)) this.waves.waveNumber = data.waves.waveNumber;
          if (Number.isFinite(data.waves.wavesCleared)) this.waves.wavesCleared = data.waves.wavesCleared;
          if (Number.isFinite(data.waves.totalKilled)) this.waves.totalKilled = data.waves.totalKilled;
          this.waves.enemies = [];
          this.waves.seaPredators = [];
          this.waves.state = "COUNTDOWN";
          this.waves.warningTimer = 0;
          this.waves.activeBeach = null;
          if (Number.isFinite(data.waves.countdown)) {
            this.waves.countdown = Math.max(12, Math.min(180, data.waves.countdown));
          }
          if (Number.isFinite(data.waves.predatorTimer)) {
            this.waves.predatorTimer = Math.max(18, Math.min(180, data.waves.predatorTimer));
          }
        }
        if (Number.isFinite(data.trialIndex)) {
          this.trialIndex = Math.max(0, Math.min(this.trials.length, data.trialIndex));
        }
        if (data.trialProgressById && typeof data.trialProgressById === "object") {
          this.trials.forEach((t) => {
            if (Number.isFinite(data.trialProgressById[t.id])) {
              t.progress = Math.min(t.goal, Math.max(0, data.trialProgressById[t.id]));
            }
          });
        } else if (Array.isArray(data.trialProgress)) {
          data.trialProgress.forEach((p, idx) => {
            if (this.trials[idx] && Number.isFinite(p)) this.trials[idx].progress = Math.min(this.trials[idx].goal, p);
          });
        }
        if (Number.isFinite(data.bountiesCompleted)) {
          this.bountiesCompleted = Math.max(0, Math.floor(data.bountiesCompleted));
        }
        if (data.endlessBounty && typeof data.endlessBounty === "object") {
          this.endlessBounty = data.endlessBounty;
        } else if (this.trialIndex >= this.trials.length) {
          this.endlessBounty = this.createNextEndlessBounty();
        }
        if (data.meta && typeof data.meta === "object") {
          if (Number.isFinite(data.meta.elapsed)) {
            this.elapsed = Math.max(0, Number(data.meta.elapsed));
          }
          if (typeof data.meta.firstArtifactGuaranteed === "boolean") {
            this._firstArtifactGuaranteed = data.meta.firstArtifactGuaranteed;
          }
          if (Number.isFinite(data.meta.dayClock)) this.dayClock = data.meta.dayClock;
          if (["auto", "day", "sunset", "night"].includes(data.meta.timeMode)) {
            this.timeMode = data.meta.timeMode;
            const labels = {
              auto: "☀ Tự động",
              day: "☀ Ban Ngày",
              sunset: "🌅 Hoàng Hôn",
              night: "🌙 Ban Đêm",
            };
            if (this.btnTimeCycle && this._setSettingsBtnLabel) {
              this._setSettingsBtnLabel(this.btnTimeCycle, labels[this.timeMode]);
              this.btnTimeCycle.classList.toggle("is-active", this.timeMode !== "auto");
            }
          }
          if (typeof data.meta.guideDismissed === "boolean") this.guideDismissed = data.meta.guideDismissed;
          if (typeof data.meta.victoryShown === "boolean") this.victoryShown = data.meta.victoryShown;
          if (Number.isFinite(data.meta.freeBlessingDraws)) {
            this.freeBlessingDraws = Math.max(0, Math.floor(data.meta.freeBlessingDraws));
          }
          this.manualBlessingDraws = Number.isFinite(data.meta.manualBlessingDraws)
            ? Math.max(0, Math.floor(data.meta.manualBlessingDraws))
            : 0;
          this.manualBlessingDrawsThisWave = Number.isFinite(data.meta.manualBlessingDrawsThisWave)
            ? Math.max(0, Math.floor(data.meta.manualBlessingDrawsThisWave))
            : 0;
          if (Number.isFinite(data.meta.rivalDuelCooldown)) {
            this.rivalDuelCooldown = Math.max(10, Number(data.meta.rivalDuelCooldown));
          }
          if (Number.isFinite(data.meta.krakenGlobalCooldown)) {
            this.krakenGlobalCooldown = Math.max(0, Number(data.meta.krakenGlobalCooldown));
          } else {
            this.krakenGlobalCooldown = 0;
          }
          if (Number.isFinite(data.meta.militiaDesired)) {
            this.militiaDesired = Math.max(0, Math.min(6, Math.floor(data.meta.militiaDesired)));
          }
          if (typeof data.meta.autoMilitiaAnnounced === "boolean") {
            this._autoMilitiaAnnounced = data.meta.autoMilitiaAnnounced;
          }
          if (data.meta.weather && typeof data.meta.weather === "object") {
            const wk = ["sunny", "drought", "storm", "bloodmoon"].includes(data.meta.weather.kind)
              ? data.meta.weather.kind
              : "sunny";
            const wmeta = this.getWeatherMeta(wk);
            this.weather.kind = wk;
            this.weather.duration = wmeta.duration;
            this.weather.timer = Number.isFinite(data.meta.weather.timer)
              ? Math.max(4, Math.min(wmeta.duration, data.meta.weather.timer))
              : wmeta.duration;
            this.weather.lastHarsh = data.meta.weather.lastHarsh || null;
          }
          if (data.meta.miracleCooldowns && typeof data.meta.miracleCooldowns === "object") {
            this.miracleCooldowns.storm = Math.max(0, Number(data.meta.miracleCooldowns.storm) || 0);
            this.miracleCooldowns.goldRain = Math.max(0, Number(data.meta.miracleCooldowns.goldRain) || 0);
            this.miracleCooldowns.titan = Math.max(0, Number(data.meta.miracleCooldowns.titan) || 0);
          }
        }
        this.difficulty = data.difficulty === "nightmare" ? "nightmare" : "normal";
        this.peacePause = this.difficulty !== "nightmare" && Boolean(data.peacePause);
        this.seasonIndex = Number.isFinite(data.seasonIndex)
          ? ((Math.floor(data.seasonIndex) % SEASONS.length) + SEASONS.length) % SEASONS.length
          : 0;
        this.seasonTimer = Number.isFinite(data.seasonTimer)
          ? Math.max(1, Math.min(SEASON_DURATION, Number(data.seasonTimer)))
          : SEASON_DURATION;
        if (this.village) this.village.seasonId = this.getCurrentSeason().id;
        if (this.creature) this.creature._seasonId = this.getCurrentSeason().id;
        this.claimedImpressMilestones = Array.isArray(data.claimedImpressMilestones)
          ? data.claimedImpressMilestones.map((n) => Number(n)).filter((n) => Number.isFinite(n))
          : [];
        this.syncDifficultyUI();
        if (Number.isFinite(data.seaDisturbance)) {
          this.seaDisturbance = Math.max(0, data.seaDisturbance);
        }
        if (Number.isFinite(data.krakenKilled)) {
          this.krakenKilled = Math.max(0, Math.floor(data.krakenKilled));
        }
        const savedAuto = Boolean(data.workforceAuto);
        this.workforceAuto = savedAuto;
        this.workforceAutoTimer = 5.0;
        if (this.btnWorkforceAuto) {
          this.btnWorkforceAuto.textContent = savedAuto ? "⚡ Tự động: BẬT" : "⚡ Tự động: TẮT";
          this.btnWorkforceAuto.classList.toggle("is-active", savedAuto);
          this.btnWorkforceAuto.setAttribute("aria-pressed", savedAuto ? "true" : "false");
        }
        this._hasSessionProgress = true;
        this.lastSavedAt = Number.isFinite(data.savedAt) ? data.savedAt : Date.now();
        this.tutorialDone = this._readTutorialDone();
        if (this.tutorialDone) this.tutorialStep = 0;
        const loadedArch = typeof c.getArchetype === "function" ? c.getArchetype() : null;
        if (loadedArch && loadedArch.id && loadedArch.id !== "origin") {
          this.recordArchetypeUnlocked(loadedArch.id);
        }
        if (this.waves && this.waves.wavesCleared > 0) {
          this.recordBestWave(this.waves.wavesCleared);
        }
        this.syncSaveTimeMeta();
        c.pushLog(`💾 Đã khôi phục Đảo Thần Thoại (${this.village.buildings.length} công trình · ${this.getTotalPop()} dân).`);
        return true;
      } catch (err) {
        console.warn("[BW2 Load]", err);
        return false;
      }
    }

    /** Xóa sạch bản lưu và khởi tạo lại toàn bộ hòn đảo ngay trong game mà không tải lại trang */
    resetProgressInPlace(opts = {}) {
      this.sessionState = "RESETTING";
      try {
        window.localStorage.removeItem("bw2_dao_than_thoai_save_v1");
      } catch (err) {
        console.warn("[BW2 Reset]", err);
      }

      if (this._saveFlashTimer) {
        clearTimeout(this._saveFlashTimer);
        this._saveFlashTimer = null;
      }
      if (this.btnManualSave) this.btnManualSave.classList.remove("is-saved-flash");

      // Đóng toàn bộ hộp thoại, ngăn kéo & chế độ đang mở
      this.closeResetConfirmModal();
      this.closeSaveChoiceModal();
      this.setSettingsOpen(false);
      this.closeBuildingUpgradePopup();
      this.closeBeastCommandPopup();
      this.setDirectingBeast(false);
      this.setBlueprintMode(null);
      if (this.mindPanel) this.mindPanel.classList.add("hidden");
      if (this.oracleModal) this.oracleModal.classList.add("hidden");
      if (this.moralEventModal) this.moralEventModal.classList.add("hidden");
      if (this.victoryModal) this.victoryModal.classList.add("hidden");
      this.closeRecordsModal();
      if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
      if (this.islandEventBanner) {
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventBanner.classList.add("hidden");
      }
      this.closeBlessingDraft();
      this.altarDefeatOpen = false;
      this.freeBlessingDraws = 1;
      this.manualBlessingDraws = 0;
      this.manualBlessingDrawsThisWave = 0;
      this._pendingPostVictoryDraft = false;
      this._lastBlessingSig = "";
      if (this.altarDefeatModal) this.altarDefeatModal.classList.add("hidden");

      // Dọn sạch các nút cảnh báo ven màn hình còn sót
      if (this._edgeAlertNodes) {
        for (const node of this._edgeAlertNodes.values()) {
          if (node && node.parentNode) node.parentNode.removeChild(node);
        }
        this._edgeAlertNodes.clear();
      }
      if (this.edgeAlertsLayer) this.edgeAlertsLayer.innerHTML = "";

      // Khởi tạo mới toàn bộ phân hệ & thực thể đảo
      this.particles = new ParticleSystem();
      if (this.protonLightning) {
        this.protonLightning.clear();
      } else if (window.BW2ProtonLightning && typeof window.BW2ProtonLightning.ProtonLightningFX === "function") {
        this.protonLightning = new window.BW2ProtonLightning.ProtonLightningFX();
      }
      this.particles.protonLightning = this.protonLightning;
      this.hand = new DivineHand();
      this.tools = new ToolManager();
      const nextDifficulty =
        opts.difficulty === "nightmare"
          ? "nightmare"
          : opts.difficulty === "normal"
            ? "normal"
            : this.selectedNewDifficulty || "normal";
      this.difficulty = nextDifficulty;
      this.selectedNewDifficulty = nextDifficulty;

      this.altar = new TownAltar(this.island.centerX, this.island.centerY - 96, this.villageSprites);
      this.village = new VillageManager(this.altar, this.villageSprites);
      if (this.difficulty === "nightmare") {
        this.village.wood = 60;
        this.village.stone = 25;
        this.village.grain = 40;
        this.village.mana = 60;
      }
      this.creature = new Creature(this.island.centerX, this.island.centerY + 115);
      this.waves = new WaveManager(this.island);
      this.waves.difficulty = this.difficulty;
      this.peacePause = false;
      this.waves.peacePause = false;
      this.claimedImpressMilestones = [];
      if (this.difficulty === "nightmare") {
        this.waves.countdown = 60.0;
        this.waves.predatorTimer = 70 + Math.random() * 30;
      } else {
        this.waves.countdown = 120.0;
        this.waves.predatorTimer = 150 + Math.random() * 50;
      }
      this.spellCooldowns = { rain: 0, lightning: 0, shield: 0, meteor: 0 };
      this.syncDifficultyUI();

      this.projectiles = [];
      this.shrineHealBeams = [];
      this.lootDrops = [];
      this.villagers = [];
      this.resources = [];
      this.rainMiracles = [];
      this.lightningBolts = [];
      this.spellZones = [];
      this.beachCritters = [];
      this.beachTreasures = [];

      this.beachTreasureTimer = 14.0;
      this.beachPlayCooldown = 0;
      this.fishSchool = null;
      this.fishSchoolTimer = 24 + Math.random() * 16;
      this.kraken = null;
      this.seaDisturbance = 0;
      this.krakenKilled = 0;
      this.krakenGlobalCooldown = 0;
      this.krakenStalkCooldown = 140 + Math.random() * 50;
      this.krakenStalkWaitTimer = 0;
      this.rivalDuel = null;
      this.rivalDuelCooldown = 220 + Math.random() * 60;
      this.setWorkforceAuto(false, true);
      this.activeMoralEvent = null;
      this.selectedBuilding = null;
      this.islandEventTimer = 65;
      this.islandEventBannerTimer = 0;
      this.guideDismissed = false;
      this.tutorialDone = this._readTutorialDone();
      this.tutorialStep = this.tutorialDone ? 0 : 1;
      this._tutorialRainRecentTimer = 0;
      this.victoryShown = false;
      this._lastWaitingDecree = false;
      this.autoSaveTimer = 0;
      this.lastSavedAt = null;
      this._pendingSaveData = null;
      this._hasSessionProgress = false;

      this.skyFlash = 0;
      this.grainRespawnTimer = 0;
      this.forestRespawnTimer = 0;
      this.oreRespawnTimer = 0;
      this.altarBloomTimer = 0;
      this.altarBloomBoostTimer = 0;
      this.marketDiamondTimer = 0;
      this.breedingTimer = 4.0;
      this.reserveWorkTimer = 0;
      this.reserveToastCooldown = 0;
      this.militia = [];
      this.militiaDesired = 0;
      this.militiaRespawnTimer = 0;
      this._autoMilitiaAnnounced = false;
      this.seasonIndex = 0;
      this.seasonTimer = SEASON_DURATION;
      if (this.village) this.village.seasonId = "spring";
      if (this.creature) this.creature._seasonId = "spring";
      this._seasonParticles = this.createSeasonParticles();
      this.weather = {
        kind: "sunny",
        timer: 50,
        duration: 50,
        droughtDryTimer: 0,
        stormFlashTimer: 8,
        goldenRainTimer: 0,
        lastHarsh: null,
      };
      this.miracleCooldowns = { storm: 0, goldRain: 0, titan: 0 };
      this.offeringCooldown = 0;
      this.activePetition = null;
      this.petitionCooldown = 28;
      if (this.petitionBanner) this.petitionBanner.classList.add("hidden");
      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.elapsed = 0;
      this.timeMode = "auto";
      this.dayClock = 24;
      this.trialIndex = 0;
      this.trials = this.createInitialTrials();
      this.postWaveSafeTimer = 0;
      this.endlessBounty = null;
      this.bountiesCompleted = 0;
      this._firstArtifactGuaranteed = false;
      this.spellLockContinuous = false;
      if (this.combatTacticsBar) this.combatTacticsBar.classList.add("hidden");

      if (this.btnTimeCycle && this._setSettingsBtnLabel) {
        this._setSettingsBtnLabel(this.btnTimeCycle, "☀ Tự động");
        this.btnTimeCycle.classList.remove("is-active");
      }

      this.spawnInitialWorldEntities();
      if (this.creature && this.creature.equipment && this.creature.equipment.inventory.length === 0) {
        const starterArmor = this.creature.equipment.createItem({ slot: "armor", rarity: "rare", element: "light" });
        this.creature.equipment.addToInventory(starterArmor);
      }

      this.camera.resetOverview();
      this.camera.zoom = this.camera.targetZoom;
      this.camera.clamp();
      this.setDockTab("build");
      this.selectSpell("rain");
      this.setTouchMode("hand");
      this.selectTool("hand", true);

      this.sessionState = "PLAYING";
      this.syncDrawerButtons();
      this.syncSaveTimeMeta();
      this.syncHUD();
      this.syncEquipmentUI();
      this.syncMindPanel();

      if (opts.announce) {
        this.sfx.growUp();
        this.particles.spawnRing(this.altar.x, this.altar.y - 24, 140, this.difficulty === "nightmare" ? "#ff6b52" : "#ffe27a");
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 84,
          this.difficulty === "nightmare"
            ? "🔥 ĐẢO ÁC MỘNG KHỞI TẠO! (+35% Quái · +25% 💎)"
            : "✦ Đảo Thần Thoại đã khởi tạo mới từ đầu!",
          this.difficulty === "nightmare" ? "#ff927a" : "#ffe27a",
          22
        );
      }
    }

    resetProgress() {
      this.resetProgressInPlace({ announce: true });
    }

    async start() {
      try {
        await this.assets.loadAll((done, total, key) => {
          this.loadStatus.textContent = `Đang tách nền & nạp sprite (${done}/${total}): ${key}`;
        }, 30);
        this.ready = true;
        this.loadingOverlay.classList.add("hidden");
        if (this.sessionState === "TITLE_CHOICE" && this._pendingSaveData) {
          this.openSaveChoiceModal(this._pendingSaveData);
        }
      } catch (err) {
        this.loadStatus.textContent = err.message;
        console.error(err);
      }

      this.lastTime = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt) {
      if (this.orientationPaused || this.blessingDraftOpen || this.altarDefeatOpen) {
        return;
      }
      this.elapsed += dt;
      if (this.sessionState !== "PLAYING") {
        // Khi đang hiện bảng chọn Tiếp tục / Chơi mới: chỉ chạy nền biển & mây êm dịu, khóa mô phỏng và khóa tự lưu
        this.camera.update(dt);
        const sunState = this.island.computeSunState(this.dayClock, this.timeMode);
        this.island.update(dt, this.creature.alignment, this.particles, sunState);
        return;
      }

      this.dayClock += dt;
      this.autoSaveTimer += dt;
      if (this.ready && this.autoSaveTimer >= 12.0) {
        this.autoSaveTimer = 0;
        this.saveProgress();
      }
      if (this.skyFlash > 0) this.skyFlash = Math.max(0, this.skyFlash - dt);
      if (this.spellCooldowns) {
        for (const k of ["rain", "lightning", "shield", "meteor"]) {
          if (this.spellCooldowns[k] > 0) {
            this.spellCooldowns[k] = Math.max(0, this.spellCooldowns[k] - dt);
          }
        }
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) this.shakeMag = 0;
      }

      this.camera.update(dt);
      const evilRatio = this.creature.getEvilTerrainRatio();
      const sunState = this.island.computeSunState(this.dayClock, this.grandTrialActive ? "night" : this.timeMode);
      this.island.update(dt, this.creature.alignment, this.particles, sunState);
      this.village.update(
        dt,
        this.particles,
        this.creature,
        this.villagers,
        this.sfx,
        (fx, fy) => this.spawnResource("feast", fx, fy, true),
        this.weather ? this.weather.kind : "sunny",
        this.getCurrentSeason().id
      );
      this.hand.update(dt, this.camera);
      this.tools.update(dt);

      // Hiện gợi ý "Thả ra để đút ăn!" khi đang cầm Ngũ cốc, Thịt Hải Quái, Mâm Lễ Vật hoặc Dân làng ngay trên người Sói
      const held = this.hand.heldItem;
      const holdingEdible =
        held &&
        (held.entityType === "villager" ||
          (held.entityType === "resource" && ["grain", "sea_meat", "kraken_meat", "feast"].includes(held.kind)));
      this.creature.handFeedReady = Boolean(
        holdingEdible && this.creature.hitTest(this.hand.wx, this.hand.wy)
      );

      for (let i = this.rainMiracles.length - 1; i >= 0; i--) {
        const alive = this.rainMiracles[i].update(
          dt,
          (rx, ry, rad) => this.sproutUnderRain(rx, ry, rad),
          this.particles
        );
        if (!alive) this.rainMiracles.splice(i, 1);
      }
      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        if (!this.lightningBolts[i].update(dt)) this.lightningBolts.splice(i, 1);
      }
      if (this.protonLightning) {
        this.protonLightning.update(dt);
        if (this.creature && this.creature.actionAnim) {
          const ak = this.creature.actionAnim.key;
          if (ak === "wolf_attack_lightning" || ak === "wolf_roar_howl" || ak === "wolf_titan_burst") {
            this._protonAuraTimer = (this._protonAuraTimer || 0) - dt;
            if (this._protonAuraTimer <= 0) {
              this._protonAuraTimer = 0.085;
              this.protonLightning.emitElectricAura(
                this.creature.x,
                this.creature.y - (this.creature.drawHeight || 110) * 0.45
              );
            }
          }
        }
      }

      if (this.ready) {
        // 0. Sinh con tự nhiên từ các cặp nam-nữ khi có đủ Lúa (>= 35) và còn chỗ ở!
        this.updateVillageBreeding(dt);

        // 1. Cập nhật Đợt Quái Vật Xâm Lăng & Hải Quái Ăn Thịt ven biển (đóng băng đếm ngược khi đang Đấu Tay Đôi 1v1!)
        const waveGrace = this.getGuideStep() === 1 && this.elapsed < 22 && this.waves.waveNumber === 0;
        const duelActive = Boolean(this.rivalDuel && this.rivalDuel.state === "active");
        const savedDuelCountdown =
          duelActive && this.waves && this.waves.state === "COUNTDOWN" ? this.waves.countdown : null;
        if (!waveGrace && (!duelActive || this.waves.state === "ACTIVE")) {
          this.waves.update(dt, {
            island: this.island,
            creature: this.creature,
            villagers: this.villagers,
            militia: this.militia,
            weatherKind: this.weather ? this.weather.kind : "sunny",
            sunState,
            isNight: Boolean(sunState && (sunState.nightFactor > 0.45 || sunState.nightRatio > 0.35)),
            peacePause: Boolean(this.peacePause && this.difficulty !== "nightmare") || duelActive,
            suppressPredators: this.postWaveSafeTimer > 0 || Boolean(this.activeMoralEvent) || duelActive,
            village: this.village,
            resources: this.resources,
            particles: this.particles,
            sfx: this.sfx,
            triggerShake: (m, d) => this.triggerShake(m, d),
            onSplashInSea: (ent) => this.handleSplashInSea(ent),
            onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
            onAltarDestroyed: () => this.openAltarDefeatModal(),
            onWaveStarted: (waveNum, info) => {
              if (info && info.isGrandTrial) {
                this.grandTrialActive = true;
                this.setWeather("storm", false);
                if (this.weather) {
                  this.weather.timer = Math.max(this.weather.timer || 60, 95);
                }
                this.triggerShake(10, 0.36);
                if (this.sfx) this.sfx.thunder();
                if (this.particles && this.altar) {
                  this.particles.spawnRing(this.altar.x, this.altar.y - 16, 195, "#ff5277");
                  this.particles.spawnText(
                    this.altar.x,
                    this.altar.y - 118,
                    `🔥 ĐẠI THỬ THÁCH ĐỢT ${waveNum}!`,
                    "#ff6b8b",
                    30
                  );
                }
                if (this.creature) {
                  this.creature.pushLog(`🔥 ĐẠI THỬ THÁCH ĐỢT ${waveNum}! Bầu trời nổi bão đêm — vượt qua nhận +40💎 & 1 Ấn Ký Sử Thi!`);
                }
                this.syncHUD();
              } else {
                this.grandTrialActive = false;
              }
            },
            onWaveCleared: (clearedWaveNum) => {
              const wasGrandTrial = Boolean(this.grandTrialActive) || (clearedWaveNum >= 15 && clearedWaveNum % 5 === 0);
              this.grandTrialActive = false;
              this.manualBlessingDrawsThisWave = 0;
              this._lastBlessingSig = "";
              // Pacing Director: mở khoảng nghỉ an toàn 20 giây sau mỗi đợt quái để xây nhà, Thỉnh Ý & dạy phép!
              this.postWaveSafeTimer = 20.0;
              if (this.village && typeof this.village.addFestivalBlessing === "function") {
                const startedFest = this.village.addFestivalBlessing(25, {
                  creature: this.creature,
                  particles: this.particles,
                  sfx: this.sfx,
                  onSpawnFeast: (fx, fy) => this.spawnResource("feast", fx, fy, true),
                });
                if (startedFest) this.recordEndlessBounty("festival", 1);
              }
              const clearedNum = clearedWaveNum || this.waves.wavesCleared;
              this.recordBestWave(clearedNum);
              if (clearedNum >= 10 && this.difficulty === "nightmare") {
                this.recordNightmareCleared();
              }
              if (wasGrandTrial && this.creature && this.creature.equipment) {
                const trialDia = this.applyNightmareDiamondBonus(40);
                this.creature.equipment.essence = (this.creature.equipment.essence || 0) + trialDia;
                const epicItem =
                  typeof this.creature.equipment.createItem === "function"
                    ? this.creature.equipment.createItem({ rarity: "epic" })
                    : null;
                if (epicItem && LootDrop && this.altar) {
                  this.lootDrops.push(new LootDrop({ item: epicItem, x: this.altar.x + 24, y: this.altar.y + 42 }));
                }
                if (this.particles && this.altar) {
                  this.particles.spawnRing(this.altar.x, this.altar.y - 12, 210, "#c47dff");
                  this.particles.spawnText(
                    this.altar.x,
                    this.altar.y - 126,
                    `🔥 VƯỢT ĐẠI THỬ THÁCH ĐỢT ${clearedNum}! +${trialDia}💎 · Rớt Ấn Ký Sử Thi!`,
                    "#e4a8ff",
                    27
                  );
                }
                if (this.creature) {
                  this.creature.pushLog(`🔥 Hoàn thành Đại Thử Thách Đợt ${clearedNum}! (+${trialDia}💎 & rớt 1 Ấn Ký Sử Thi)`);
                }
                this.syncEquipmentUI();
              } else if (clearedNum > 10 && this.creature && this.creature.equipment) {
                const endlessDia = this.applyNightmareDiamondBonus(15);
                this.creature.equipment.essence += endlessDia;
                this.particles.spawnText(
                  this.altar.x,
                  this.altar.y - 98,
                  `🏆 VIỄN CHINH ĐỢT ${clearedNum}: +${endlessDia}💎 & CỔ NGỮ!`,
                  "#7cf5ff",
                  24
                );
              }
              this.syncAutoTrials();
              this.saveProgress();
              if (clearedNum === 10 && !this.victoryShown) {
                this._pendingPostVictoryDraft = true;
              } else {
                const trialDiaLbl = this.applyNightmareDiamondBonus(40);
                const endlessDiaLbl = this.applyNightmareDiamondBonus(15);
                this.openBlessingDraft({
                  reason: wasGrandTrial
                    ? `Vượt Đại Thử Thách Đợt ${clearedNum} (+${trialDiaLbl}💎 & Ấn Ký Sử Thi)! Chọn 1 trong 3 Cổ Ngữ:`
                    : clearedNum > 10
                      ? `Chiến thắng Viễn Chinh Đợt ${clearedNum} (+${endlessDiaLbl}💎)! Chọn 1 trong 3 Cổ Ngữ ngẫu nhiên:`
                      : `Chiến thắng Đợt ${clearedNum}! Chọn 1 trong 3 Cổ Ngữ ngẫu nhiên cho Sói Thần:`,
                  allowClose: false,
                  pendingCost: null,
                });
              }
            },
            onVillagerDevoured: (predator, victim) => {
              if (this.village && typeof this.village.addFestivalBlessing === "function") {
                this.village.addFestivalBlessing(-16);
              }
              if (this.creature) {
                this.creature.pushLog(`🩸 Hải Quái Ăn Thịt vừa ăn mất ${victim ? victim.name : "một dân làng"}! (-12 Niềm Tin, -16% Phúc Lành)`);
              }
              this.syncHUD();
            },
          });
          if (savedDuelCountdown !== null && this.waves && this.waves.state === "COUNTDOWN") {
            this.waves.countdown = savedDuelCountdown;
          }
        }
        if (this.waves.wavesCleared >= 10 && !this.victoryShown) {
          this.showVictoryModal();
        }

        // 2. Công trình Phòng thủ & Bổ trợ: Tháp Canh Cấp 1-3 (Cấp 3 bắn 2 tia cùng lúc! + Cộng hưởng Đài Thần bắn sét nảy) & Đài Chiến Thần
        this.shrineHealBeams = [];
        const aliveEnemies = this.waves.getAliveEnemies();
        for (const b of this.village.buildings) {
          if (!b.alive || !b.built) continue;
          if (b.type === "tower" && b.fireCooldown <= 0 && aliveEnemies.length > 0) {
            const lvl = b.level || 1;
            const syn = typeof this.village.getBuildingSynergy === "function" ? this.village.getBuildingSynergy(b) : null;
            const arcane = Boolean(syn && syn.towerArcane);
            const range = (b.def.range || 275) + (lvl - 1) * 28;
            const inRange = aliveEnemies
              .filter((e) => e.alive && !e.isHeld)
              .map((e) => ({ e, d: Math.hypot(e.x - b.x, e.y - b.y) }))
              .filter((o) => o.d <= range)
              .sort((a, z) => a.d - z.d);
            const shots = lvl >= 3 ? 2 : 1;
            if (inRange.length > 0) {
              const baseRate = (b.def.fireRate || 1.1) * (lvl === 1 ? 1 : lvl === 2 ? 0.8 : 0.72);
              const wolfTowerMult = (b.wolfBoostTimer || 0) > 0 ? 0.7 : 1.0;
              b.fireCooldown = Math.max(0.32, baseRate * (arcane ? 0.8 : 1) * wolfTowerMult);
              const allyTowerMult =
                this.creature && typeof this.creature.getApexBonuses === "function"
                  ? 1 + (this.creature.getApexBonuses().allyDmgBonusPct || 0) / 100
                  : 1;
              const techTowerMult =
                this.village && typeof this.village.getMilitaryTechMult === "function"
                  ? this.village.getMilitaryTechMult()
                  : 1;
              const dmg = Math.round((b.def.damage || 16) * (1 + (lvl - 1) * 0.45) * allyTowerMult * techTowerMult);
              for (let s = 0; s < Math.min(shots, inRange.length); s++) {
                this.projectiles.push(
                  new Projectile({
                    x: b.x + (shots === 2 ? (s === 0 ? -6 : 6) : 0),
                    y: b.y - b.h + 10,
                    target: inRange[s].e,
                    damage: dmg,
                    towerLevel: lvl,
                    speed: 460,
                    color: arcane ? "#c49bff" : lvl >= 3 ? "#ffe27a" : "#7cf5ff",
                    chainArc: arcane,
                  })
                );
              }
              this.sfx.arrow();
            }
          } else if (b.type === "shrine" && !this.creature.isStunned()) {
            const distW = Math.hypot(this.creature.x - b.x, this.creature.y - b.y);
            if (distW <= (b.def.healRange || 220)) {
              const needsHeal = this.creature.hp < this.creature.maxHp || this.creature.energy < 95;
              if (needsHeal) {
                const shrineHealRate = Math.max(12, this.creature.maxHp * 0.015);
                this.creature.hp = Math.min(this.creature.maxHp, this.creature.hp + shrineHealRate * dt);
                this.creature.energy = Math.min(100, this.creature.energy + 4 * dt);
                this.shrineHealBeams.push({
                  sx: b.x,
                  sy: b.y - 58,
                  tx: this.creature.x,
                  ty: this.creature.y - this.creature.drawHeight * 0.48,
                });
              }
            }
          }
        }

        // Cập nhật mũi tên ánh sáng Tháp Canh (hỗ trợ tia sét nảy từ Cộng Hưởng Đài Chiến Thần)
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const alive = this.projectiles[i].update(
            dt,
            this.particles,
            this.sfx,
            this.village,
            (en, src) => this.handleEnemyKilled(en, src),
            aliveEnemies,
            this.creature
          );
          if (!alive) this.projectiles.splice(i, 1);
        }

        // Tính phản ứng dự đoán của Sói theo Bàn Tay Thần (đưa thức ăn / công cụ Thưởng / công cụ Phạt lại gần)
        let handCue = null;
        if (this.hand.inside) {
          const distToWolf = Math.hypot(
            this.hand.wx - this.creature.x,
            this.hand.wy - (this.creature.y - this.creature.drawHeight * 0.45)
          );
          if (holdingEdible && distToWolf <= 240) {
            handCue = "food";
          } else if (this.tools.isTrainingTool() && distToWolf <= 210) {
            handCue = this.tools.activeTool === "reward" ? "reward" : "punish";
          }
        }

        // 2.5. Cập nhật Đấu Tay Đôi Thần Thú 1v1 (Rival Beast Duel)
        this.updateRivalDuel(dt, sunState);
        const combatEnemies = this.getAllCombatEnemies();

        // 3. Cập nhật Sói Thần (gồm AI sinh hoạt sống động, 4 hào quang hỗ trợ nghề & chiến đấu COMBAT)
        this.creature.update(dt, {
          island: this.island,
          resources: this.resources,
          villagers: this.villagers,
          village: this.village,
          enemies: combatEnemies,
          particles: this.particles,
          sfx: this.sfx,
          pauseLearningTimer: this.tools.popupOpen,
          handCue,
          handWorldX: this.hand.inside ? this.hand.wx : null,
          handWorldY: this.hand.inside ? this.hand.wy : null,
          handEmpty: Boolean(
            this.hand.inside && !this.hand.heldItem && !this.placingBlueprint && !this.tools.isTrainingTool()
          ),
          sunState,
          seasonId: this.getCurrentSeason().id,
          waveState: this.waves.state,
          waveNumber: this.waves.waveNumber,
          fishSchool: this.fishSchool,
          kraken: this.kraken,
          triggerShake: (m, d) => this.triggerShake(m, d),
          onEnemyKilled: (en, src) => this.handleEnemyKilled(en, src),
          onOceanFishing: (info) => this.handleOceanFishing(info, sunState),
          onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
          onBlessingMiracle: (x, y) => this.executeCreatureBlessing(x, y),
          onInfernoMiracle: (x, y) => this.executeCreatureInferno(x, y),
          onWolfCastRain: (x, y) => this.executeWolfRain(x, y),
          onWolfCastLightning: (x, y) => this.executeWolfLightning(x, y),
          onSpawnResource: (kind, rx, ry, growIn) => this.spawnResource(kind, rx, ry, growIn),
          onBuildingComplete: (bld) => this.onBuildingCompleted(bld),
          onVillagerEaten: () => {
            this.triggerShake(7, 0.2);
            this.villagers.forEach((v) => {
              if (v.alive) v.showEmote("!", "#ff6647", 1.8);
            });
          },
        });

        if (this.hand.heldItem && this.hand.heldItem.entityType === "beach_treasure" && this.hand.heldItem.ref) {
          this.hand.heldItem.ref.x = this.hand.heldItem.x;
          this.hand.heldItem.ref.y = this.hand.heldItem.y - (this.hand.heldItem.z || 0);
        }

        if (this.workforceAuto) {
          this.workforceAutoTimer = (this.workforceAutoTimer || 0) - dt;
          if (this.workforceAutoTimer <= 0) {
            this.workforceAutoTimer = 5.0;
            this.runWorkforceAutoBalance();
          }
        }

        const vCtx = {
          island: this.island,
          creature: this.creature,
          village: this.village,
          resources: this.resources,
          enemies: aliveEnemies,
          kraken: this.kraken,
          particles: this.particles,
          sfx: this.sfx,
          onSplashInSea: (ent) => this.handleSplashInSea(ent),
          onLandedOnLand: (ent) => this.assignDiscipleByProximity(ent),
          onPlantGrain: (gx, gy) => this.plantGrainSafely(gx, gy),
          onBuildingComplete: (bld) => this.onBuildingCompleted(bld),
          sunState,
          bloomBoostMult: ((this.altarBloomBoostTimer || 0) > 0 ? 2.0 : 1.0) * (this.getCurrentSeason().breedMult || 1.0),
        };

        for (const v of this.villagers) {
          if (v.alive) v.update(dt, vCtx);
        }

        const duelBeastForRock =
          this.rivalDuel && this.rivalDuel.state === "active" && this.rivalDuel.beast && this.rivalDuel.beast.alive
            ? this.rivalDuel.beast
            : null;
        for (const r of this.resources) {
          if (r.alive) {
            r.update(dt, this.island, evilRatio, this.particles, this.sfx, (ent) =>
              this.handleSplashInSea(ent)
            );
            // Ném đá cuội trúng Thần Thú Địch trong Đấu Tay Đôi 1v1 -> gây sát thương & tính can thiệp thô bạo (+Ác)!
            if (
              duelBeastForRock &&
              duelBeastForRock.alive &&
              r.kind === "rock" &&
              r.isAirborne &&
              (r.z || 0) <= 85 &&
              Math.hypot(r.x - duelBeastForRock.x, r.y - duelBeastForRock.y) <= 72
            ) {
              const spdRock = Math.hypot(r.vx || 0, r.vy || 0);
              if (spdRock >= 40) {
                r.vx = -(r.vx || 0) * 0.28;
                r.vy = -(r.vy || 0) * 0.28;
                r.vz = Math.max(40, (r.vz || 0) * 0.35);
                this.markRivalDuelDishonorable("rock");
                duelBeastForRock.takeDamage(38, {
                  particles: this.particles,
                  sfx: this.sfx,
                  knockVx: 0,
                  knockVy: 0,
                  stunDuration: 0.45,
                  source: "rock",
                  village: this.village,
                  onKilled: (en, src) => this.handleEnemyKilled(en, src),
                });
              }
            }
          }
        }

        for (const drop of this.lootDrops) {
          if (drop.alive) {
            drop.update(dt, this.island, evilRatio, this.particles, this.sfx, null, (d) => {
              this.collectLootItem(d.item, d.x, d.y);
            });
          }
        }

        this.villagers = this.villagers.filter((v) => v.alive);
        this.replenishVisibleVillagers();
        this.updateReservePopulationWork(dt);
        this.updateMilitia(dt);
        this.updateSeasonSystem(dt);
        this.updateWeatherSystem(dt);
        this.updateMiracleCooldowns(dt);
        if (this.offeringCooldown > 0) {
          this.offeringCooldown = Math.max(0, this.offeringCooldown - dt);
        }
        if (this.altarBloomBoostTimer > 0) {
          this.altarBloomBoostTimer = Math.max(0, this.altarBloomBoostTimer - dt);
        }
        const curSeason = this.getCurrentSeason();
        // Chợ Giao Thương tự sinh +1 Kim Cương mỗi 35 giây (cộng dồn tối đa 3 Chợ · +25% tốc độ vào Mùa Hạ)
        const marketCount = Math.min(3, this.village.getBuiltCount("market"));
        if (marketCount > 0) {
          this.marketDiamondTimer = (this.marketDiamondTimer || 0) + dt * (curSeason.marketSpeedMult || 1.0);
          if (this.marketDiamondTimer >= 35.0) {
            this.marketDiamondTimer -= 35.0;
            if (this.creature && this.creature.equipment) {
              this.creature.equipment.essence = (this.creature.equipment.essence || 0) + marketCount;
            }
            const mBld = this.village.buildings.find((b) => b.alive && b.built && b.type === "market") || this.altar;
            if (mBld && this.particles) {
              this.particles.spawnText(mBld.x, mBld.y - 52, `🏪 +${marketCount}💎 (Chợ Đảo)`, "#9be8ff", 19);
            }
          }
        } else {
          this.marketDiamondTimer = 0;
        }
        this.updateVillagerPetitions(dt);
        this.resources = this.resources.filter((r) => r.alive);
        this.lootDrops = this.lootDrops.filter((d) => d.alive);

        // Tài nguyên tự sinh sôi động theo tổng dân số & Chu kỳ 4 Mùa (Xuân +30%, Đông Lúa -35%)
        const caps = this.getDynamicResourceCaps();
        const popScale = Math.max(1, 1 + Math.max(0, this.getTotalPop() - 4) * 0.06);
        const droughtGrainMult = this.weather && this.weather.kind === "drought" ? 0.45 : 1.0;

        const grainCount = this.resources.filter((r) => r.kind === "grain").length;
        if (grainCount < caps.grain) {
          this.grainRespawnTimer += dt * popScale * droughtGrainMult * (curSeason.grainRegrowMult || 1.0);
          if (this.grainRespawnTimer >= 3.8) {
            this.grainRespawnTimer = 0;
            const fpt = this.findResourceSpawnSpot("grain");
            if (fpt) this.spawnResource("grain", fpt.x, fpt.y, true);
          }
        } else {
          this.grainRespawnTimer = 0;
        }

        const treeCount = this.resources.filter((r) => r.kind === "tree").length;
        if (treeCount < caps.tree) {
          this.forestRespawnTimer += dt * popScale * (curSeason.treeRegrowMult || 1.0);
          if (this.forestRespawnTimer >= 5.5) {
            this.forestRespawnTimer = 0;
            const tpt = this.findResourceSpawnSpot("tree");
            if (tpt) this.spawnResource("tree", tpt.x, tpt.y, true);
          }
        } else {
          this.forestRespawnTimer = 0;
        }

        const oreCount = this.resources.filter((r) => r.kind === "ore").length;
        if (oreCount < caps.ore) {
          this.oreRespawnTimer += dt * popScale;
          if (this.oreRespawnTimer >= 8.5) {
            this.oreRespawnTimer = 0;
            const opt = this.findResourceSpawnSpot("ore");
            if (opt) this.spawnResource("ore", opt.x, opt.y, true);
          }
        } else {
          this.oreRespawnTimer = 0;
        }

        // Xung phước lành thụ động của Đền Thờ: mỗi 11 giây tự sinh sôi thêm tài nguyên đang thiếu
        this.altarBloomTimer += dt;
        if (this.altarBloomTimer >= 11.0) {
          this.altarBloomTimer = 0;
          this.triggerAltarBloom(false);
        }

        // Cập nhật vùng nguyên tố Combo, hệ sinh thái bãi cát & đồng hồ sự kiện Thiện/Ác
        for (let i = this.spellZones.length - 1; i >= 0; i--) {
          this.spellZones[i].ttl -= dt;
          if (this.spellZones[i].ttl <= 0) this.spellZones.splice(i, 1);
        }
        this.updateBeachEcosystem(dt);
        // Cập nhật Luồng Cá Thần ven biển (sinh mỗi 24–40s khi không có Boss đợt sóng) & Thủy Quái Kraken
        const hasActiveBossOrKraken = Boolean(this.waves.getActiveBoss() || (this.kraken && this.kraken.alive));
        if (this.fishSchool) {
          if (!this.fishSchool.update(dt)) this.fishSchool = null;
        } else if (!hasActiveBossOrKraken) {
          this.fishSchoolTimer = (Number.isFinite(this.fishSchoolTimer) ? this.fishSchoolTimer : 28) - dt;
          if (this.fishSchoolTimer <= 0) {
            this.spawnFishSchool();
            this.fishSchoolTimer = 24 + Math.random() * 16;
          }
        }
        // Kiểm tra vượt mốc Độ Tráng Lệ (Black & White 2: dân đảo lân cận mộ danh tới nhập làng + thưởng)
        this.checkImpressivenessMilestones();
        // Thủy Quái rình rập Bến Thuyền + Cơ chế Kraken Rình Săn Sói Chủ Động (140–190s)
        // Đếm ngược thời gian nghỉ toàn cục của Kraken (150s sau khi bị hạ hoặc tự rút lui)
        if ((this.krakenGlobalCooldown || 0) > 0) {
          this.krakenGlobalCooldown = Math.max(0, (this.krakenGlobalCooldown || 0) - dt);
        }
        const peaceActiveNow = Boolean(this.peacePause && this.difficulty !== "nightmare");
        const duelBusyNow = Boolean(this.rivalDuel && this.rivalDuel.state === "active");
        const krakenResting = (this.krakenGlobalCooldown || 0) > 0;
        if (!hasActiveBossOrKraken && !peaceActiveNow && !duelBusyNow && !krakenResting && this.village) {
          const builtDocks = this.village.buildings.filter((b) => b.alive && b.built && b.type === "dock");
          if (builtDocks.length > 0) {
            const isNightSea = Boolean(sunState && (sunState.nightFactor > 0.45 || sunState.nightRatio > 0.35));
            this.seaDisturbance =
              (this.seaDisturbance || 0) + dt * (0.18 * builtDocks.length) * (isNightSea ? 1.4 : 1.0);
            if (this.seaDisturbance >= 100) {
              this.seaDisturbance = 0;
              const targetDock = builtDocks[Math.floor(Math.random() * builtDocks.length)];
              this.spawnKrakenNear({ shoreX: targetDock.x, shoreY: targetDock.y });
            }
          }
          // Kraken chủ động rình săn Sói khi không trong Bình Yên / Đấu 1v1 và chưa có Kraken sống
          if ((!this.kraken || !this.kraken.alive) && this.creature && !this.creature.isStunned()) {
            this.krakenStalkCooldown = Math.max(
              0,
              (Number.isFinite(this.krakenStalkCooldown) ? this.krakenStalkCooldown : 165) - dt
            );
            if (this.krakenStalkCooldown <= 0) {
              const wolfField =
                this.island && typeof this.island.getIslandField === "function"
                  ? this.island.getIslandField(this.creature.x, this.creature.y)
                  : 0;
              this.krakenStalkWaitTimer = (this.krakenStalkWaitTimer || 0) + dt;
              if (wolfField >= 0.72 || this.krakenStalkWaitTimer >= 30) {
                const ang = Math.atan2(this.creature.y - this.island.centerY, this.creature.x - this.island.centerX);
                const shoreX = this.island.centerX + Math.cos(ang) * this.island.radiusX * 0.96;
                const shoreY = this.island.centerY + Math.sin(ang) * this.island.radiusY * 0.96;
                this.spawnKrakenNear({ shoreX, shoreY, stalkAlert: true });
                this.krakenStalkCooldown = 140 + Math.random() * 50;
                this.krakenStalkWaitTimer = 0;
              }
            }
          }
        }
        if (this.kraken) {
          const kAlive = this.kraken.update(dt, {
            creature: this.creature,
            island: this.island,
            particles: this.particles,
            sfx: this.sfx,
            triggerShake: (m, d) => this.triggerShake(m, d),
            onKrakenDefeated: (k) => this.handleKrakenDefeated(k),
            onSummonMinions: (sx, sy, count) => {
              if (this.waves && typeof this.waves.spawnKrakenMinions === "function") {
                this.waves.spawnKrakenMinions(sx, sy, count, this.particles);
              }
            },
          });
          if (!kAlive) {
            this.kraken = null;
            // Dù Kraken tự rút lui/biến mất hay bị đánh bại đều kích hoạt 150s nghỉ bắt buộc
            if ((this.krakenGlobalCooldown || 0) <= 0) {
              this.applyKrakenRestCooldown();
            }
          }
        }
        this.updateMoralEvent(dt);

        // Pacing Director: giảm khoảng nghỉ 20s sau đợt quái & chỉ kích hoạt Sự Kiện Đảo khi không bận giao tranh!
        if (this.postWaveSafeTimer > 0) {
          this.postWaveSafeTimer = Math.max(0, this.postWaveSafeTimer - dt);
        }
        if (!this.isCombatPopupBlocked() && this.postWaveSafeTimer <= 0 && !this.activePetition && !this.activeMoralEvent) {
          this.islandEventTimer -= dt;
          if (this.islandEventTimer <= 0) {
            this.islandEventTimer = 110 + Math.random() * 25;
            this.triggerIslandEvent();
          }
        }
        if (this.islandEventBannerTimer > 0) {
          this.islandEventBannerTimer -= dt;
          if (this.islandEventBannerTimer <= 0 && this.islandEventBanner) {
            if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
            this.islandEventBanner.classList.remove("has-actions");
            this.islandEventBanner.classList.add("hidden");
          }
        }
      }

      if (this.tools.popupOpen) {
        this.updateToolPopupPosition();
      }
      if (this.selectedBuilding) {
        this.updateBuildingUpgradePopupPosition();
      }
      if (this.beastPopupOpen) {
        this.updateBeastCommandPopupPosition();
      }

      this._edgeAlertSyncTimer += dt;
      if (this._edgeAlertSyncTimer >= 0.1) {
        this._edgeAlertSyncTimer = 0;
        this.updateEdgeAlerts();
      }

      if (this._tutorialRainRecentTimer > 0) {
        this._tutorialRainRecentTimer = Math.max(0, this._tutorialRainRecentTimer - dt);
      }

      if (this.sfx && typeof this.sfx.updateAmbience === "function") {
        const isNightNow = Boolean(sunState && (sunState.nightFactor > 0.45 || sunState.nightRatio > 0.35));
        const hasKrakenNow = Boolean(this.kraken && this.kraken.alive);
        const hasAliveEnemies = Boolean(this.waves && this.waves.getAliveEnemies().length > 0);
        const isCombatNow = Boolean((this.waves && this.waves.waveActive) || hasAliveEnemies);
        this.sfx.updateAmbience(dt, {
          isNight: isNightNow,
          isCombat: isCombatNow,
          hasKraken: hasKrakenNow,
        });
      }

      this.particles.update(dt, sunState.nightFactor);
      const waitingDecreeNow = Boolean(this.creature.aiState === "WAITING_DECREE" && this.creature.pendingQuestion);
      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.12 || waitingDecreeNow !== this._lastWaitingDecree) {
        this.hudSyncTimer = 0;
        this._lastWaitingDecree = waitingDecreeNow;
        this.syncHUD();
      }
    }

    /** Cập nhật các Mũi Tên Cảnh Báo Viền Màn Hình cho Boss / Quái / Rương Hiếm ngoài khung nhìn */
    updateEdgeAlerts() {
      if (!this.edgeAlertsLayer || !this.canvas) return;
      if (!this.ready || this.hudHidden) {
        if (this._edgeAlertNodes.size > 0) {
          this.edgeAlertsLayer.innerHTML = "";
          this._edgeAlertNodes.clear();
        }
        return;
      }

      const rect = this.canvas.getBoundingClientRect();
      const cssW = Math.max(320, rect.width || window.innerWidth);
      const cssH = Math.max(320, rect.height || window.innerHeight);
      const scaleX = cssW / Math.max(1, CANVAS_W);
      const scaleY = cssH / Math.max(1, CANVAS_H);
      const safe = this.getHudSafeInsets();
      const landscapeRail = this.isLandscapeRailHud();
      const padLeft = landscapeRail ? 84 : 74;
      const padRight = Math.max(landscapeRail ? 112 : 74, Math.ceil(safe.rightSafe * scaleX) + 58);
      const padTop = Math.max(82, Math.ceil(Math.max(safe.leftTopSafe, safe.rightTopSafe) * scaleY) + 36);
      const padBottom = Math.max(86, Math.ceil(safe.bottomSafe * scaleY) + 20);

      const candidates = [];
      const boss = this.waves.getActiveBoss();
      if (boss) {
        const bMeta = global.BW2 && global.BW2.RIVAL_BEAST_META ? global.BW2.RIVAL_BEAST_META[boss.kind] : null;
        const bossLbl = bMeta ? bMeta.shortLabel : "👹 BOSS";
        candidates.push({ id: "boss", kind: "boss", x: boss.x, y: boss.y - 30, label: bossLbl });
      }
      const predators = typeof this.waves.getAliveSeaPredators === "function" ? this.waves.getAliveSeaPredators() : [];
      if (predators.length > 0) {
        const p0 = predators[0];
        candidates.push({
          id: "predator",
          kind: "boss",
          x: p0.x,
          y: p0.y - 16,
          label: p0.devourTarget ? "🩸 ĐANG ĂN DÂN!" : `🦈 HẢI QUÁI ×${predators.length}`,
        });
      }
      const otherEnemies = this.waves
        .getAliveEnemies()
        .filter((e) => !(typeof e.isBossLike === "function" ? e.isBossLike() : e.kind === "boss") && e.kind !== "devourer");
      if (otherEnemies.length > 0) {
        let sx = 0, sy = 0;
        for (const e of otherEnemies) { sx += e.x; sy += e.y; }
        candidates.push({
          id: "raiders",
          kind: "raider",
          x: sx / otherEnemies.length,
          y: sy / otherEnemies.length,
          label: `⚔ QUÁI ×${otherEnemies.length}`,
        });
      }
      const petV = this.getPetitionVillager();
      if (petV && this.activePetition) {
        const isStranded = this.activePetition.kind === "stranded";
        candidates.push({
          id: "petition",
          kind: isStranded ? "boss" : "loot",
          x: petV.x,
          y: petV.y - 12,
          label: isStranded ? "🆘 CỨU DÂN!" : "📜 THỈNH CẦU",
        });
      }
      const rareLoot = this.lootDrops.find((d) => d.alive && d.item && (d.item.rarity === "epic" || d.item.rarity === "mythic"));
      if (rareLoot) {
        candidates.push({
          id: "loot",
          kind: "loot",
          x: rareLoot.x,
          y: rareLoot.y,
          label: rareLoot.item.rarity === "mythic" ? "✨ RƯƠNG THẦN" : "✨ RƯƠNG SỬ THI",
        });
      }
      const seaChest = (this.beachTreasures || []).find((tr) => tr.alive && tr.kind === "chest");
      if (seaChest) {
        candidates.push({
          id: "sea_chest",
          kind: "loot",
          x: seaChest.x,
          y: seaChest.y,
          label: "💎 RƯƠNG BIỂN",
        });
      }

      const activeIds = new Set();
      for (const item of candidates) {
        const sc = this.camera.worldToScreen(item.x, item.y);
        const px = sc.x * scaleX;
        const py = sc.y * scaleY;
        const inView = px >= padLeft - 36 && px <= cssW - padRight + 36 && py >= padTop - 22 && py <= cssH - padBottom + 22;
        if (inView) continue;

        activeIds.add(item.id);
        const cx = (padLeft + (cssW - padRight)) * 0.5;
        const cy = (padTop + (cssH - padBottom)) * 0.5;
        const dx = px - cx;
        const dy = py - cy;
        const ang = Math.atan2(dy, dx);
        const maxDx = Math.max(40, (cssW - padLeft - padRight) * 0.5);
        const maxDy = Math.max(40, (cssH - padTop - padBottom) * 0.5);
        const tx = Math.abs(dx) > 0.01 ? maxDx / Math.abs(dx) : Infinity;
        const ty = Math.abs(dy) > 0.01 ? maxDy / Math.abs(dy) : Infinity;
        const t = Math.min(tx, ty);
        const ex = Math.max(padLeft, Math.min(cssW - padRight, cx + dx * t));
        const ey = Math.max(padTop, Math.min(cssH - padBottom, cy + dy * t));

        let btn = this._edgeAlertNodes.get(item.id);
        if (!btn) {
          btn = document.createElement("button");
          btn.type = "button";
          btn.className = `edge-alert-btn is-${item.kind}`;
          btn.innerHTML = `<span class="edge-alert-arrow" aria-hidden="true">➤</span><span class="edge-alert-lbl"></span>`;
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const txW = Number(btn.dataset.wx);
            const tyW = Number(btn.dataset.wy);
            if (Number.isFinite(txW) && Number.isFinite(tyW)) {
              this.camera.focusOn(txW, tyW, Math.max(this.camera.fitZoom * 1.4, 0.72));
              this.sfx.pickup();
            }
          });
          this.edgeAlertsLayer.appendChild(btn);
          this._edgeAlertNodes.set(item.id, btn);
        }
        btn.dataset.wx = String(Math.round(item.x));
        btn.dataset.wy = String(Math.round(item.y));
        btn.style.left = `${ex.toFixed(1)}px`;
        btn.style.top = `${ey.toFixed(1)}px`;
        const arrowEl = btn.querySelector(".edge-alert-arrow");
        if (arrowEl) arrowEl.style.transform = `rotate(${(ang * 180 / Math.PI).toFixed(1)}deg)`;
        const lblEl = btn.querySelector(".edge-alert-lbl");
        if (lblEl && lblEl.textContent !== item.label) lblEl.textContent = item.label;
      }

      for (const [id, node] of this._edgeAlertNodes.entries()) {
        if (!activeIds.has(id)) {
          node.remove();
          this._edgeAlertNodes.delete(id);
        }
      }
    }

    /** Vẽ Vòng Cổ Ngữ Ngắm Phạm Vi Phép Thuật + Gợi ý Combo trực tiếp trên bản đồ */
    renderSpellAimPreviewWorld(ctx) {
      if (this.placingBlueprint || !this.hand.inside) return;
      const spell = ["rain", "lightning", "shield", "meteor"].includes(this.touchMode) ? this.touchMode : null;
      if (!spell) return;

      const x = Math.round(this.hand.wx);
      const y = Math.round(this.hand.wy);
      const specs = {
        rain: { r: 122, color: "#7cf5ff", secondary: "#d4fcff", label: "☁ Mưa (15M)" },
        lightning: { r: 126, color: "#ffe27a", secondary: "#8cf4ff", label: "⚡ Sét (25M)" },
        shield: { r: 195, color: "#8ceeff", secondary: "#ffe27a", label: "🛡 Khiên Thánh (20M)" },
        meteor: { r: 162, color: "#ff6b38", secondary: "#ffe27a", label: "☄ Thiên Thạch (35M)" },
      };
      const sp = specs[spell];
      const combo = this.getSpellComboPreview(spell, x, y);
      const col = combo ? combo.color : sp.color;
      const sec = combo ? combo.secondary : sp.secondary;

      drawArcaneRuneCircle(ctx, x, y, sp.r, this.elapsed * (combo ? 1.8 : 1.1), {
        alpha: combo ? 0.92 : 0.62,
        color: col,
        secondary: sec,
        glyphs: combo ? 12 : 8,
        starPoints: combo ? 8 : 6,
      });

      ctx.save();
      ctx.font = '700 14px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(8, 14, 20, 0.92)";
      ctx.lineWidth = 4;
      const caption = combo ? combo.label : this.hand.isTouchInput ? `Thả tay niệm ${sp.label}` : sp.label;
      ctx.strokeText(caption, x, y - Math.round(sp.r * 0.56) - 10);
      ctx.fillStyle = combo ? "#ffe880" : col;
      ctx.fillText(caption, x, y - Math.round(sp.r * 0.56) - 10);
      ctx.restore();
    }

    renderBlueprintGhostWorld(ctx) {
      if (!this.placingBlueprint || !this.hand.inside) return;
      const def = BUILDING_DEFS[this.placingBlueprint];
      const sprite = this.villageSprites[this.placingBlueprint];
      if (!def || !sprite) return;

      const x = Math.round(this.hand.wx);
      const y = Math.round(this.hand.wy);
      const valid = this.island.canPlaceBuildingAt(x, y, this.village.buildings, this.altar, this.placingBlueprint);

      ctx.save();
      // Hiển thị vòng tầm bắn Tháp Canh hoặc vòng hồi máu Đài Chiến Thần khi đặt bản thiết kế
      if (this.placingBlueprint === "tower" || this.placingBlueprint === "shrine") {
        const r = this.placingBlueprint === "tower" ? (def.range || 275) : (def.healRange || 220);
        ctx.strokeStyle = this.placingBlueprint === "tower" ? "rgba(124, 245, 255, 0.55)" : "rgba(199, 158, 255, 0.55)";
        ctx.fillStyle = this.placingBlueprint === "tower" ? "rgba(124, 245, 255, 0.08)" : "rgba(199, 158, 255, 0.08)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(x, y, r, Math.round(r * 0.72), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.strokeStyle = valid ? "#7cf5ff" : "#ff5c47";
      ctx.fillStyle = valid ? "rgba(114, 232, 247, 0.18)" : "rgba(255, 76, 56, 0.22)";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(x, y, Math.round(def.w * 0.52), 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Vẽ tia cộng hưởng quy hoạch làng khi đặt gần công trình liên kết
      let synergyLinks = [];
      if (valid && window.BW2Blessings && typeof window.BW2Blessings.previewBlueprintSynergies === "function") {
        synergyLinks = window.BW2Blessings.previewBlueprintSynergies(
          this.placingBlueprint,
          x,
          y,
          this.village.buildings,
          this.altar
        );
        for (const lnk of synergyLinks) {
          const tx = Number.isFinite(lnk.x) ? lnk.x : lnk.tx;
          const ty = Number.isFinite(lnk.y) ? lnk.y : lnk.ty;
          ctx.save();
          ctx.strokeStyle = lnk.color || "#ffe27a";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(x, y - 16);
          ctx.lineTo(tx, ty - 16);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = lnk.color || "#ffe27a";
          ctx.beginPath();
          ctx.arc(tx, ty - 16, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.globalAlpha = valid ? 0.72 : 0.42;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sprite.canvas, Math.round(x - def.w / 2), Math.round(y - def.h), def.w, def.h);

      ctx.globalAlpha = 1;
      ctx.font = '600 14px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = valid ? "#c9f7ff" : "#ff9b8a";
      const invalidHint = this.placingBlueprint === "dock" ? "Đặt ở bãi cát ven biển!" : "Vị trí không hợp lệ";
      const bpHint = this.hand.isTouchInput
        ? valid
          ? `Thả tay đặt ${def.name}`
          : invalidHint
        : valid
        ? `Nhấp trái đặt ${def.name} · Phải/Esc hủy`
        : invalidHint;
      ctx.fillText(bpHint, x, y - def.h - 10);
      if (synergyLinks.length > 0) {
        const synNames = [...new Set(synergyLinks.map((l) => l.label))].join(" · ");
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = "#ffe27a";
        ctx.fillText(`✦ ${synNames}`, x, y - def.h - 28);
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      const rs = this.renderScale || 1;
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const evilRatio = this.creature.getEvilTerrainRatio();
      const alignZone = this.creature.getAlignmentZone();
      const sunState = this.island.computeSunState(this.dayClock, this.grandTrialActive ? "night" : this.timeMode);
      const oceanEdge =
        this.island && typeof this.island.getOceanEdgeStyle === "function"
          ? this.island.getOceanEdgeStyle(evilRatio, sunState)
          : null;
      if (oceanEdge) {
        ctx.fillStyle = oceanEdge.solid;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      }

      let sx = 0;
      let sy = 0;
      if (this.shakeTimer > 0) {
        sx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
        sy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
      }

      // === KHÔNG GIAN THẾ GIỚI (CAMERA PAN + ZOOM) ===
      ctx.save();
      this.camera.applyTransform(ctx, sx, sy);

      const curSeasonId = typeof this.getCurrentSeason === "function" ? this.getCurrentSeason().id : "spring";
      const readyAssets = this.ready ? this.assets : null;
      this.island.renderOcean(ctx, this.elapsed, evilRatio, sunState, readyAssets);
      this.island.renderIslandGround(ctx, this.elapsed, evilRatio, readyAssets, sunState, curSeasonId);
      if (this.fishSchool && this.fishSchool.alive) this.fishSchool.render(ctx);
      if (this.ready) this.creature.renderFootprints(ctx);
      this.renderBeachEcosystem(ctx);
      if (this.kraken && this.kraken.alive) this.kraken.render(ctx, this.creature);
      this.particles.renderRuneCircles(ctx, this.elapsed);
      this.waves.renderWarningBeacon(ctx, this.elapsed);
      this.renderRivalDuelArena(ctx);

      const drawList = [];

      drawList.push({
        y: this.altar.getSortY(),
        draw: () => this.altar.render(ctx, this.elapsed, this.creature.isEvil(), this.ready ? this.assets : null, sunState, evilRatio),
      });

      // Lửa trại ấm áp rìa quảng trường Đền Thờ vào ban đêm khi đảo yên bình (60 FPS lightweight)
      const hasRaidNow =
        (this.waves && this.waves.state === "ACTIVE") ||
        this.getAllCombatEnemies().some((e) => e && e.alive && !e.isDuelBoss);
      if (sunState && sunState.nightFactor > 0.45 && !hasRaidNow && this.altar) {
        const fireX = Math.round(this.altar.x + 88);
        const fireY = Math.round(this.altar.y + 52);
        const fireAlpha = Math.min(1, (sunState.nightFactor - 0.4) * 2.2);
        drawList.push({
          y: fireY,
          draw: () => {
            const t = this.elapsed;
            const flick = Math.sin(t * 14) * 2 + Math.cos(t * 21) * 1.2;
            ctx.save();
            ctx.globalAlpha = fireAlpha;
            // Ánh sáng ấm lan tỏa quanh lửa trại
            ctx.globalCompositeOperation = "lighter";
            const glowR = 54 + flick * 2.5;
            const glow = ctx.createRadialGradient(fireX, fireY - 8, 4, fireX, fireY - 8, glowR);
            glow.addColorStop(0, "rgba(255, 206, 108, 0.52)");
            glow.addColorStop(0.5, "rgba(255, 132, 48, 0.24)");
            glow.addColorStop(1, "rgba(255, 92, 24, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.ellipse(fireX, fireY - 4, glowR, Math.round(glowR * 0.62), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = "source-over";

            // Vòng đá & củi xếp chéo
            ctx.fillStyle = "#4d5661";
            for (let s = 0; s < 6; s++) {
              const a = (Math.PI * 2 * s) / 6;
              ctx.fillRect(Math.round(fireX + Math.cos(a) * 10 - 2), Math.round(fireY + Math.sin(a) * 5 - 1), 5, 3);
            }
            ctx.fillStyle = "#6e4222";
            ctx.fillRect(fireX - 8, fireY - 3, 16, 4);
            ctx.fillStyle = "#4d2c15";
            ctx.fillRect(fireX - 6, fireY - 5, 12, 3);

            // Ngọn lửa bập bùng
            const h1 = 15 + flick;
            ctx.fillStyle = "#ff6a26";
            ctx.beginPath();
            ctx.moveTo(fireX - 8, fireY - 2);
            ctx.quadraticCurveTo(fireX - 6, fireY - h1, fireX + Math.sin(t * 11) * 2, fireY - h1 - 5);
            ctx.quadraticCurveTo(fireX + 6, fireY - h1, fireX + 8, fireY - 2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#ffe066";
            ctx.beginPath();
            ctx.moveTo(fireX - 4, fireY - 2);
            ctx.quadraticCurveTo(fireX - 2, fireY - h1 * 0.7, fireX, fireY - h1 * 0.85);
            ctx.quadraticCurveTo(fireX + 2, fireY - h1 * 0.7, fireX + 4, fireY - 2);
            ctx.closePath();
            ctx.fill();

            // Tia lửa nhỏ bay lên trong đêm
            for (let p = 0; p < 4; p++) {
              const ph = (t * 0.9 + p * 0.27) % 1;
              const px = fireX + Math.sin(t * 4.5 + p * 2.1) * (5 + ph * 8);
              const py = fireY - 12 - ph * 26;
              ctx.fillStyle = p % 2 === 0 ? `rgba(255, 224, 108, ${(1 - ph).toFixed(2)})` : `rgba(255, 134, 58, ${(1 - ph).toFixed(2)})`;
              ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
            }
            ctx.restore();
          },
        });
      }

      for (const lm of this.island.landmarks) {
        drawList.push({
          y: lm.y,
          draw: () => this.island.renderLandmark(ctx, lm, this.elapsed, this.creature.isEvil(), this.ready ? this.assets : null, sunState),
        });
      }

      for (const b of this.village.buildings) {
        drawList.push({
          y: b.getSortY(),
          draw: () => b.render(ctx, this.elapsed, this.ready ? this.assets : null, sunState, evilRatio),
        });
      }

      if (this.ready) {
        for (const r of this.resources) {
          drawList.push({
            y: r.getSortY(),
            draw: () => r.render(ctx, this.assets, this.showDebug, sunState),
          });
        }

        for (const drop of this.lootDrops) {
          if (drop.alive) {
            drawList.push({
              y: drop.getSortY(),
              draw: () => drop.render(ctx),
            });
          }
        }

        // Khóa hiển thị cố định tối đa 20 người dân trên bản đồ (luôn ưu tiên dân đang được Bàn Tay bế)
        let renderedVillagers = 0;
        for (const v of this.villagers) {
          if (!v.isHeld) continue;
          if (renderedVillagers >= MAX_VISIBLE_VILLAGERS) break;
          renderedVillagers += 1;
          drawList.push({
            y: v.getSortY(),
            draw: () => v.render(ctx, this.assets, this.showDebug),
          });
        }
        for (const v of this.villagers) {
          if (v.isHeld) continue;
          if (renderedVillagers >= MAX_VISIBLE_VILLAGERS) break;
          renderedVillagers += 1;
          drawList.push({
            y: v.getSortY(),
            draw: () => v.render(ctx, this.assets, this.showDebug),
          });
        }

        for (const m of this.militia) {
          if (m && m.alive) {
            drawList.push({
              y: m.getSortY(),
              draw: () => m.render(ctx, this.assets, this.showDebug),
            });
          }
        }

        for (const e of this.waves.getAliveEnemies()) {
          if (e.alive) {
            drawList.push({
              y: e.getSortY(),
              draw: () => e.render(ctx, this.assets, this.showDebug),
            });
          }
        }
        if (this.rivalDuel && this.rivalDuel.beast && (this.rivalDuel.beast.alive || this.rivalDuel.beast.duelFadeAlpha > 0.02)) {
          const db = this.rivalDuel.beast;
          drawList.push({
            y: db.getSortY(),
            draw: () => db.render(ctx, this.assets, this.showDebug),
          });
        }

        drawList.push({
          y: this.creature.getSortY(),
          draw: () => this.creature.render(ctx, this.assets, this.showDebug),
        });
      }

      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();
      if (this.kraken && this.kraken.alive) this.kraken.renderGrabOverlay(ctx, this.creature);

      for (const proj of this.projectiles) proj.render(ctx);
      for (const rain of this.rainMiracles) rain.render(ctx);
      for (const bolt of this.lightningBolts) bolt.render(ctx);
      if (this.protonLightning) this.protonLightning.render(ctx);

      this.particles.render(ctx);
      if (this.ready) {
        this.creature.renderOverheadBubbles(ctx);
        this.renderPetitionBubblesWorld(ctx);
      }
      this.island.renderCloudShadows(ctx, this.elapsed, evilRatio, sunState);

      // Hậu kỳ ánh sáng cộng + Bầu không khí Ngày / Hoàng hôn / Đêm (Nhóm 3)
      this.island.renderPostLighting(
        ctx,
        this.elapsed,
        alignZone,
        this.village.getInfluenceScale(),
        this.altar,
        this.village.buildings,
        sunState
      );

      // Tia năng lượng hồi máu từ Đài Chiến Thần nối sang Sói Thần
      if (this.shrineHealBeams.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const bm of this.shrineHealBeams) {
          ctx.strokeStyle = "rgba(199, 158, 255, 0.55)";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(bm.sx, bm.sy);
          ctx.lineTo(bm.tx, bm.ty);
          ctx.stroke();
          ctx.strokeStyle = "#aefaff";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -this.elapsed * 45;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.ready) this.creature.renderAdditiveGlow(ctx);
      this.particles.renderAmbientAdditive(ctx, sunState.nightFactor);
      this.island.renderZoneLabels(ctx, this.camera.zoom);

      // Tâm điểm rơi vật phẩm, bóng ma bản thiết kế & đường vẽ phép thuật trong thế giới
      this.hand.renderHeldDropReticle(ctx, this.elapsed);
      this.renderBlueprintGhostWorld(ctx);
      this.renderDirectAimWorld(ctx);
      this.renderSpellAimPreviewWorld(ctx);
      this.hand.renderSpellStrokeWorld(ctx, this.selectedSpell);

      ctx.restore();

      // === KHÔNG GIAN MÀN HÌNH (SCREEN SPACE) ===
      if (this.skyFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(210, 238, 255, ${(this.skyFlash / 0.28) * 0.42})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }

      this.renderSeasonOverlayScreen(ctx);
      this.renderWeatherOverlayScreen(ctx);
      this.renderCanvasHUD(ctx);
      if (this.hand.inside) {
        if (this.tools.isTrainingTool()) {
          this.tools.renderToolCursor(ctx, this.hand.sx, this.hand.sy, this.elapsed);
        } else {
          this.hand.renderScreen(ctx, alignZone, this.elapsed);
        }
      }
    }

    renderCanvasHUD(ctx) {
      if (this.hudHidden) return;
      ctx.save();
      const safe = this.getHudSafeInsets();
      const topY = safe.topSafe;
      const leftY = safe.leftTopSafe;
      const maxRight = CANVAS_W - safe.rightSafe;
      const isCompactScreen = (safe.cssW && safe.cssW <= 640) || (safe.cssH && safe.cssH <= 500);

      // Thanh trạng thái Đợt Xâm Lăng đặt gọn ở góc phải ngay dưới thanh HUD trên
      let waveLabel = "";
      let waveBorder = "#7eb8e0";
      let waveColor = "#d9f3ff";

      if (this.waves.state === "ACTIVE") {
        waveLabel = isCompactScreen
          ? `⚔ Đợt ${this.waves.waveNumber} · Còn ${this.waves.enemies.length}`
          : `⚔ ĐỢT ${this.waves.waveNumber} ĐANG XÂM LĂNG · Còn ${this.waves.enemies.length} quái`;
        waveBorder = "#ff5938";
        waveColor = "#ffba8a";
      } else if (this.waves.state === "WARNING" && this.waves.activeBeach) {
        waveLabel = isCompactScreen
          ? `⚠ Đợt ${this.waves.waveNumber}: ${Math.ceil(this.waves.warningTimer)}s`
          : `⚠ ĐỢT ${this.waves.waveNumber} SẮP ĐỔ BỘ ${this.waves.activeBeach.name.toUpperCase()}: ${Math.ceil(this.waves.warningTimer)}s`;
        waveBorder = "#ff9642";
        waveColor = "#ffe28a";
      } else {
        waveLabel = `🛡 Đợt ${this.waves.waveNumber + 1} sau: ${Math.ceil(this.waves.countdown)}s`;
      }

      ctx.font = isCompactScreen ? '600 12px "Be Vietnam Pro", sans-serif' : '600 12.5px "Be Vietnam Pro", sans-serif';
      const waveW = Math.ceil(ctx.measureText(waveLabel).width) + 18;
      const waveY = Number.isFinite(safe.rightTopSafe) ? safe.rightTopSafe : topY;
      const wx = Math.round(Math.max(14, maxRight - waveW));

      ctx.fillStyle = "rgba(18, 15, 11, 0.9)";
      ctx.fillRect(wx, waveY, waveW, 25);
      ctx.strokeStyle = waveBorder;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(wx, waveY, waveW, 25);
      ctx.fillStyle = waveColor;
      ctx.fillText(waveLabel, wx + 9, waveY + 17);

      // Thanh HP Boss Hải Quái Cự Thú khi Boss đang trên đảo
      const boss = this.waves.getActiveBoss();
      if (boss) {
        const bw = Math.min(320, Math.max(210, maxRight - 28));
        const bx = Math.round(Math.min(maxRight - bw, Math.max(14, (maxRight - bw) / 2)));
        const by = waveY + 32;
        const ratio = Math.max(0, boss.hp / Math.max(1, boss.maxHp));
        ctx.fillStyle = "rgba(20, 10, 18, 0.92)";
        ctx.fillRect(bx, by, bw, 34);
        ctx.strokeStyle = "#ff4275";
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, 34);
        ctx.font = '700 12.5px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = "#ff94b2";
        ctx.fillText(`👹 BOSS: HẢI QUÁI CỰ THÚ (${boss.hp}/${boss.maxHp})`, bx + 10, by + 16);
        ctx.fillStyle = "#120810";
        ctx.fillRect(bx + 8, by + 22, bw - 16, 8);
        ctx.fillStyle = "#ff3b6b";
        ctx.fillRect(bx + 8, by + 22, Math.round((bw - 16) * ratio), 8);
      }

      // Dải thông tin gọn 1 dòng (Zoom + Phép Sói) góc trên trái, không che bản đồ đảo
      let nextHudY = leftY;
      if (!isCompactScreen) {
        const sk = this.creature.spellKnowledge || { rain: 0, lightning: 0 };
        const rainPct = Math.round(sk.rain || 0);
        const lightPct = Math.round(sk.lightning || 0);
        const zoomPct = Math.round(this.camera.zoom * 100);
        const hoverWolf = this.ready && this.hand.inside && this.creature.hitTest(this.hand.wx, this.hand.wy);
        const spBoxW = 248;
        const spBoxH = hoverWolf ? 42 : 24;
        ctx.fillStyle = "rgba(18, 15, 11, 0.88)";
        ctx.fillRect(14, nextHudY, spBoxW, spBoxH);
        ctx.strokeStyle = rainPct >= 100 || lightPct >= 100 ? "#72f09c" : "#a28046";
        ctx.lineWidth = 1.25;
        ctx.strokeRect(14, nextHudY, spBoxW, spBoxH);

        ctx.font = '600 11.5px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = "#d5c7a8";
        ctx.fillText(`🔍 ${zoomPct}%`, 22, nextHudY + 16);
        ctx.fillStyle = "#7a6646";
        ctx.fillText("·", 76, nextHudY + 16);
        ctx.fillStyle = "#f0ca6b";
        ctx.fillText("Phép:", 86, nextHudY + 16);
        ctx.fillStyle = rainPct >= 100 ? "#72f09c" : "#7cf5ff";
        ctx.fillText(`☁ ${rainPct}%`, 128, nextHudY + 16);
        ctx.fillStyle = lightPct >= 100 ? "#72f09c" : "#ffd257";
        ctx.fillText(`⚡ ${lightPct}%`, 188, nextHudY + 16);

        if (hoverWolf) {
          const cdTxt = this.creature.spellCooldown > 0 ? `Hồi phép: ${Math.ceil(this.creature.spellCooldown)}s` : "Phép sẵn sàng!";
          ctx.font = '500 11px "Be Vietnam Pro", sans-serif';
          ctx.fillStyle = "#d5c7a8";
          ctx.fillText(`Mưa ${rainPct}% · Sét ${lightPct}% · ${cdTxt}`, 22, nextHudY + 35);
        }
        nextHudY += spBoxH + 8;
      }

      // Huy hiệu hiển thị công cụ đang cầm (nếu không phải Bàn Tay mặc định)
      if (this.tools.isTrainingTool()) {
        const def = this.tools.getDef();
        const toolLabel = `Đang cầm: ${def.name} · Chuột phải / Esc trả Bàn Tay`;
        ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
        const tw = Math.ceil(ctx.measureText(toolLabel).width) + 20;
        ctx.fillStyle = "rgba(11, 20, 26, 0.88)";
        ctx.fillRect(14, nextHudY, tw, 26);
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(14, nextHudY, tw, 26);
        ctx.fillStyle = def.color;
        ctx.fillText(toolLabel, 24, nextHudY + 17);
        nextHudY += 34;
      }

      if (this.showDebug) {
        const w = this.creature.weights;
        const lines = [
          `FPS: ${Math.round(this.fps)} | Zoom: ${this.camera.zoom.toFixed(2)}x | Wave: ${this.waves.waveNumber} (${this.waves.state})`,
          `Wolf HP: ${Math.ceil(this.creature.hp)}/${this.creature.maxHp} | ATK: ${this.creature.atk} | Enemies: ${this.waves.enemies.length}`,
          `RL -> GRAIN:${w.EAT_GRAIN.toFixed(2)} DEFEND:${w.DEFEND_VILLAGE.toFixed(2)} VILLAGER:${w.EAT_VILLAGER.toFixed(2)}`,
        ];
        ctx.fillStyle = "rgba(9, 16, 20, 0.90)";
        ctx.fillRect(14, nextHudY, 540, 68);
        ctx.strokeStyle = "#62a6b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(14, nextHudY, 540, 68);
        ctx.font = '500 12px "JetBrains Mono", "Be Vietnam Pro", monospace';
        ctx.fillStyle = "#8be8f2";
        lines.forEach((line, idx) => ctx.fillText(line, 24, nextHudY + 20 + idx * 19));
      }
      ctx.restore();
    }

    loop(timestamp) {
      const rawDt = (timestamp - this.lastTime) / 1000;
      this.lastTime = timestamp;
      const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(rawDt) ? rawDt : 0.016));
      this.fps = this.fps * 0.9 + (1 / Math.max(0.001, dt)) * 0.1;

      try {
        this.update(dt);
        this.render();
      } catch (err) {
        console.error("Frame guard recovered:", err);
      }
      requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    global.__bw2Game = new BlackAndWhiteGame();
  });
})(window);

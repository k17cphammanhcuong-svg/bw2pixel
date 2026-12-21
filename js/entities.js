/**
 * js/entities.js
 * - Lớp Entity cơ sở: vật lý trục Z (nhặt lên độ cao Z, ném quán tính, trọng lực, nảy),
 *   Squash & Stretch bằng Math.sin, lật ngang tự động và bóng đổ elip mờ.
 * - Lớp Villager (Disciples): hỗ trợ phân công 4 nghề nghiệp khi thả gần vật thể:
 *     + Thợ chặt gỗ (lumberjack): chặt cây -> mang gỗ về Đền thờ (+Gỗ)
 *     + Nông dân (farmer): trồng & thu hoạch ngũ cốc -> mang về Kho/Đền thờ (+Lương thực)
 *     + Tín đồ cầu nguyện (worshipper): nhảy múa/cầu nguyện quanh Đền thờ (+Mana)
 *     + Thợ xây (builder): chạy tới bản thiết kế/công trình đang xây để hoàn thiện
 *   Hiển thị biểu tượng pixel art (rìu, bông lúa, ngôi sao, búa) trên đầu để dễ phân biệt.
 * - Lớp Resource: tài nguyên nhặt/ném được (Ngũ cốc, Đá, Cây).
 */
(function (global) {
  "use strict";

  const { createOffscreen, PROFESSION_INFO } = global.BW2;
  const GRAVITY = 980;

  /* ==========================================================================
   * 1. SPRITE TÀI NGUYÊN PIXEL ART (NGŨ CỐC, ĐÁ, CÂY)
   * ========================================================================== */
  function makePixelSprite(w, h, drawFn) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return { canvas: c, width: w, height: h, bbox: { x: 0, y: 0, w, h } };
  }

  function createResourceSprites() {
    const sprites = {};

    sprites.grain = makePixelSprite(22, 22, (ctx) => {
      ctx.fillStyle = "#9c7227";
      ctx.fillRect(6, 15, 10, 5);
      ctx.fillStyle = "#c99a38";
      ctx.fillRect(5, 11, 12, 6);
      ctx.fillStyle = "#e6be4c";
      ctx.fillRect(4, 5, 14, 8);
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(6, 3, 10, 6);
      ctx.fillRect(3, 7, 3, 4);
      ctx.fillRect(16, 7, 3, 4);
      ctx.fillStyle = "#9e3828";
      ctx.fillRect(5, 13, 12, 2);
      ctx.fillStyle = "#cf4e38";
      ctx.fillRect(7, 13, 8, 1);
      ctx.fillStyle = "#fff3b8";
      ctx.fillRect(7, 4, 2, 2);
      ctx.fillRect(12, 5, 2, 2);
      ctx.fillRect(9, 8, 2, 2);
    });

    sprites.rock = makePixelSprite(22, 18, (ctx) => {
      ctx.fillStyle = "#3f494d";
      ctx.fillRect(3, 8, 16, 8);
      ctx.fillRect(5, 5, 12, 10);
      ctx.fillStyle = "#627075";
      ctx.fillRect(4, 6, 13, 8);
      ctx.fillRect(7, 3, 8, 5);
      ctx.fillStyle = "#87979c";
      ctx.fillRect(6, 5, 8, 4);
      ctx.fillRect(8, 3, 5, 2);
      ctx.fillStyle = "#4c8046";
      ctx.fillRect(13, 9, 4, 2);
    });

    sprites.tree = makePixelSprite(32, 44, (ctx) => {
      ctx.fillStyle = "#523522";
      ctx.fillRect(13, 27, 6, 15);
      ctx.fillRect(11, 40, 10, 3);
      ctx.fillStyle = "#6e4930";
      ctx.fillRect(14, 27, 2, 14);
      ctx.fillStyle = "#1d452c";
      ctx.fillRect(4, 15, 24, 14);
      ctx.fillRect(7, 8, 18, 9);
      ctx.fillStyle = "#2c643c";
      ctx.fillRect(5, 12, 22, 12);
      ctx.fillRect(9, 6, 14, 9);
      ctx.fillStyle = "#42854d";
      ctx.fillRect(8, 9, 15, 7);
      ctx.fillRect(11, 5, 9, 4);
      ctx.fillStyle = "#69ad61";
      ctx.fillRect(10, 7, 6, 3);
    });

    sprites.tree_evil = makePixelSprite(32, 44, (ctx) => {
      ctx.fillStyle = "#362520";
      ctx.fillRect(13, 27, 6, 15);
      ctx.fillRect(11, 40, 10, 3);
      ctx.fillStyle = "#4d352d";
      ctx.fillRect(14, 27, 2, 14);
      ctx.fillStyle = "#2b1d1c";
      ctx.fillRect(4, 15, 24, 14);
      ctx.fillRect(7, 8, 18, 9);
      ctx.fillStyle = "#472c26";
      ctx.fillRect(5, 12, 22, 12);
      ctx.fillRect(9, 6, 14, 9);
      ctx.fillStyle = "#6b3d2e";
      ctx.fillRect(8, 9, 15, 7);
      ctx.fillStyle = "#a84a2a";
      ctx.fillRect(10, 7, 5, 3);
    });

    // Vỉa Quặng Đá & Tinh Thể Khu Mỏ (32x26 -> vẽ 36px)
    sprites.ore = makePixelSprite(32, 26, (ctx) => {
      // Khối đá tảng tầng sâu
      ctx.fillStyle = "#384147";
      ctx.fillRect(2, 13, 28, 11);
      ctx.fillRect(5, 8, 22, 14);
      ctx.fillRect(9, 4, 14, 10);
      // Mặt đá xám sáng
      ctx.fillStyle = "#5b6973";
      ctx.fillRect(4, 12, 22, 10);
      ctx.fillRect(7, 7, 17, 9);
      ctx.fillRect(10, 4, 10, 6);
      // Viền sáng cạnh đá
      ctx.fillStyle = "#8799a6";
      ctx.fillRect(6, 11, 14, 3);
      ctx.fillRect(10, 5, 8, 3);
      ctx.fillRect(18, 10, 6, 3);
      // Mạch quặng bạc & tinh thể xanh lam lấp lánh
      ctx.fillStyle = "#4fa8cc";
      ctx.fillRect(8, 13, 4, 5);
      ctx.fillRect(19, 8, 4, 5);
      ctx.fillRect(14, 16, 5, 4);
      ctx.fillStyle = "#b8f4ff";
      ctx.fillRect(9, 14, 2, 2);
      ctx.fillRect(20, 9, 2, 2);
      ctx.fillRect(15, 17, 2, 2);
      // Ánh kim quặng vàng
      ctx.fillStyle = "#f0c869";
      ctx.fillRect(13, 9, 3, 2);
      ctx.fillRect(23, 15, 3, 2);
    });

    sprites.ore_evil = makePixelSprite(32, 26, (ctx) => {
      ctx.fillStyle = "#241d21";
      ctx.fillRect(2, 13, 28, 11);
      ctx.fillRect(5, 8, 22, 14);
      ctx.fillRect(9, 4, 14, 10);
      ctx.fillStyle = "#3d3138";
      ctx.fillRect(4, 12, 22, 10);
      ctx.fillRect(7, 7, 17, 9);
      ctx.fillRect(10, 4, 10, 6);
      ctx.fillStyle = "#5c4a52";
      ctx.fillRect(6, 11, 14, 3);
      ctx.fillRect(10, 5, 8, 3);
      // Mạch quặng dung nham đỏ cam
      ctx.fillStyle = "#d94a26";
      ctx.fillRect(8, 13, 4, 5);
      ctx.fillRect(19, 8, 4, 5);
      ctx.fillRect(14, 16, 5, 4);
      ctx.fillStyle = "#ffba52";
      ctx.fillRect(9, 14, 2, 2);
      ctx.fillRect(20, 9, 2, 2);
      ctx.fillRect(15, 17, 2, 2);
    });

    // Thịt Hải Quái (Rơi khi hạ Hải Quái Ăn Thịt — Sói ăn giảm mạnh Đói & +Lớn!)
    sprites.sea_meat = makePixelSprite(22, 18, (ctx) => {
      // Xương trắng hai đầu
      ctx.fillStyle = "#f2ead8";
      ctx.fillRect(1, 7, 4, 4);
      ctx.fillRect(17, 7, 4, 4);
      ctx.fillStyle = "#d4c7b0";
      ctx.fillRect(2, 10, 3, 2);
      ctx.fillRect(17, 10, 3, 2);
      // Miếng thịt săn đỏ sẫm viền xanh biển
      ctx.fillStyle = "#7a1f28";
      ctx.fillRect(4, 4, 14, 10);
      ctx.fillStyle = "#c93842";
      ctx.fillRect(5, 5, 12, 8);
      ctx.fillStyle = "#ff7866";
      ctx.fillRect(7, 6, 7, 4);
      ctx.fillStyle = "#ffe6cc";
      ctx.fillRect(8, 7, 3, 2);
      ctx.fillRect(13, 9, 2, 2);
    });

    // Thịt Kraken Phát Sáng (Rơi từ Kraken Cổ Đại sizeScale >= 1.35 — hào quang ngọc lam + vàng)
    sprites.kraken_meat = makePixelSprite(24, 20, (ctx) => {
      // Khối thịt xúc tu cổ đại ánh ngọc lam + tím sẫm
      ctx.fillStyle = "#1a3c4a";
      ctx.fillRect(3, 5, 18, 11);
      ctx.fillStyle = "#208c84";
      ctx.fillRect(4, 6, 16, 9);
      // Vân cơ phát sáng xanh ngọc & ánh vàng cổ ngữ
      ctx.fillStyle = "#4ef5dc";
      ctx.fillRect(6, 7, 11, 5);
      ctx.fillStyle = "#ffe57a";
      ctx.fillRect(8, 8, 5, 3);
      ctx.fillRect(15, 10, 3, 2);
      // Viền trắng vàng óng ánh
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(9, 8, 2, 1);
      ctx.fillRect(14, 7, 2, 1);
      // Hai đầu gân xương ngà
      ctx.fillStyle = "#f7f0d4";
      ctx.fillRect(1, 8, 3, 4);
      ctx.fillRect(20, 8, 3, 4);
    });

    // Mâm Lễ Vật Đền Thờ (Lễ Hội Làng dâng cho Sói Thần)
    sprites.feast = makePixelSprite(24, 20, (ctx) => {
      // Mâm đồng vàng cổ đại
      ctx.fillStyle = "#8a6022";
      ctx.fillRect(2, 13, 20, 5);
      ctx.fillStyle = "#e6b84c";
      ctx.fillRect(3, 12, 18, 4);
      ctx.fillStyle = "#ffe999";
      ctx.fillRect(5, 12, 14, 1);
      // Đùi thịt nướng vàng ruộm + trái cây lễ hội
      ctx.fillStyle = "#8f371e";
      ctx.fillRect(5, 6, 10, 7);
      ctx.fillStyle = "#cf5c2c";
      ctx.fillRect(6, 7, 8, 5);
      ctx.fillStyle = "#f79c4c";
      ctx.fillRect(7, 7, 5, 2);
      ctx.fillStyle = "#f2ead8";
      ctx.fillRect(14, 9, 4, 2);
      // Trái cây & ánh lễ hội
      ctx.fillStyle = "#48b864";
      ctx.fillRect(16, 8, 4, 4);
      ctx.fillStyle = "#ffd952";
      ctx.fillRect(17, 6, 3, 3);
    });

    // Rương Kho Báu Trôi Dạt trên bãi cát
    sprites.treasure = makePixelSprite(26, 22, (ctx) => {
      // Bóng đáy cát
      ctx.fillStyle = "#3b2314";
      ctx.fillRect(3, 8, 20, 12);
      // Thân rương gỗ cổ biển sâu
      ctx.fillStyle = "#6e3d1e";
      ctx.fillRect(4, 9, 18, 10);
      ctx.fillStyle = "#8f5228";
      ctx.fillRect(5, 6, 16, 5);
      // Đai vàng đồng & khóa bảo vật
      ctx.fillStyle = "#d4a23b";
      ctx.fillRect(4, 11, 18, 2);
      ctx.fillRect(7, 6, 2, 13);
      ctx.fillRect(17, 6, 2, 13);
      ctx.fillStyle = "#ffe985";
      ctx.fillRect(11, 10, 4, 4);
      ctx.fillStyle = "#66f2ff";
      ctx.fillRect(12, 11, 2, 2);
    });

    return sprites;
  }

  /* ==========================================================================
   * 2. LỚP THỰC THỂ CƠ SỞ + VẬT LÝ TRỤC Z (ENTITY)
   * ========================================================================== */
  class Entity {
    constructor(opts) {
      this.id = opts.id || `entity_${Math.random().toString(36).slice(2, 7)}`;
      this.name = opts.name || "Thực thể";
      this.spriteKey = opts.spriteKey;
      this.customSprite = opts.customSprite || null;

      this.x = opts.x ?? 0;
      this.y = opts.y ?? 0;
      this.z = opts.z ?? 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;

      this.speed = opts.speed ?? 50;
      this.drawHeight = opts.drawHeight ?? 74;
      this.defaultFacing = opts.defaultFacing ?? 1;
      this.facing = opts.facing ?? this.defaultFacing;

      this.isMoving = false;
      this.animTime = Math.random() * Math.PI * 2;
      this.hopHeight = opts.hopHeight ?? 5.5;
      this.bounceSpeed = opts.bounceSpeed ?? 11;
      this.shadowScale = opts.shadowScale ?? 0.36;

      this.pickable = opts.pickable ?? false;
      this.pickRadius = opts.pickRadius ?? 28;
      this.isHeld = false;
      this.isAirborne = false;
      this.wasDroppedByHand = false;
      this.restitution = opts.restitution ?? 0.48;
      this.alive = true;
      this.growScale = opts.growScale ?? 1;
      this.shakeTimer = 0;
    }

    getSortY() {
      return this.y + (this.isHeld ? 10 : 0);
    }

    updateFacing(dx) {
      if (dx > 2) this.facing = 1;
      else if (dx < -2) this.facing = -1;
    }

    hitTest(mx, my) {
      if (!this.alive) return false;
      const cx = this.x;
      const cy = this.y - this.z - this.drawHeight * 0.45;
      return Math.hypot(mx - cx, my - cy) <= this.pickRadius;
    }

    grab() {
      this.isHeld = true;
      this.isAirborne = true;
      this.wasDroppedByHand = true;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.isMoving = false;
    }

    throwWithVelocity(vx, vy, vz) {
      this.isHeld = false;
      this.isAirborne = true;
      this.handDroppedAt = performance.now();
      this.vx = vx;
      this.vy = vy;
      this.vz = vz;
      this.updateFacing(vx);
    }

    updateZPhysics(dt, island, particles, sfx, onSplashInSea, onLandedOnLand) {
      if (this.isHeld) {
        this.animTime += dt;
        return true;
      }

      if (!this.isAirborne && this.z <= 0) return false;

      this.animTime += dt;
      this.vz -= GRAVITY * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;

      const maxW = (island && island.worldW ? island.worldW : 960) - 24;
      const maxH = (island && island.worldH ? island.worldH : 540) - 24;
      if (this.x < 24) {
        this.x = 24;
        this.vx = Math.abs(this.vx) * 0.5;
      } else if (this.x > maxW) {
        this.x = maxW;
        this.vx = -Math.abs(this.vx) * 0.5;
      }
      if (this.y < 24) {
        this.y = 24;
        this.vy = Math.abs(this.vy) * 0.5;
      } else if (this.y > maxH) {
        this.y = maxH;
        this.vy = -Math.abs(this.vy) * 0.5;
      }

      if (this.z <= 0) {
        this.z = 0;
        const onLand = island.isOnLand(this.x, this.y);

        if (!onLand) {
          this.isAirborne = false;
          this.wasDroppedByHand = false;
          this.vx = 0;
          this.vy = 0;
          this.vz = 0;
          if (sfx) sfx.splash();
          if (particles) {
            particles.spawnRing(this.x, this.y, 44, "#b8f3ff");
            for (let i = 0; i < 16; i++) {
              const ang = Math.random() * Math.PI * 2;
              particles.spawn(this.x, this.y - 4, {
                vx: Math.cos(ang) * (40 + Math.random() * 65),
                vy: -55 - Math.random() * 65,
                size: 4,
                color: i % 2 === 0 ? "#e0faff" : "#62c5db",
                life: 0.55,
                gravity: 220,
              });
            }
          }
          if (onSplashInSea) onSplashInSea(this);
          return true;
        }

        const impactSpeed = Math.abs(this.vz);
        if (impactSpeed > 135) {
          this.vz = impactSpeed * this.restitution;
          this.vx *= 0.62;
          this.vy *= 0.62;
          if (sfx) sfx.bounce(Math.min(1, impactSpeed / 450));
          if (particles) {
            for (let i = 0; i < 6; i++) {
              particles.spawn(this.x + (Math.random() - 0.5) * 18, this.y, {
                vx: (Math.random() - 0.5) * 65,
                vy: -20 - Math.random() * 25,
                size: 3,
                color: "#d4bd8c",
                life: 0.35,
              });
            }
          }
        } else {
          this.vz = 0;
          this.vx = 0;
          this.vy = 0;
          this.isAirborne = false;
          if (this.wasDroppedByHand) {
            this.wasDroppedByHand = false;
            if (onLandedOnLand) onLandedOnLand(this);
          }
        }
      }

      return true;
    }

    getRenderSprite(assets) {
      if (this.customSprite) return this.customSprite;
      return assets ? assets.get(this.spriteKey) : null;
    }

    render(ctx, assets, showDebug = false) {
      if (!this.alive) return;
      const sprite = this.getRenderSprite(assets);
      if (!sprite) return;

      const { canvas, bbox } = sprite;
      const aspect = bbox.w / bbox.h;
      const drawH = Math.max(4, Math.round(this.drawHeight * this.growScale));
      const drawW = Math.max(4, Math.round(drawH * aspect));

      let hopOffset = 0;
      let scaleX = 1;
      let scaleY = 1;
      let swayAngle = 0;

      if (this.isHeld) {
        swayAngle = Math.sin(this.animTime * 12) * 0.14;
        scaleY = 1.04;
        scaleX = 0.96;
      } else if (this.isAirborne) {
        swayAngle = Math.max(-0.45, Math.min(0.45, this.vx * 0.0012));
        scaleY = 1 + Math.min(0.14, Math.abs(this.vz) * 0.00025);
        scaleX = 1 / scaleY;
      } else if (this.isMoving) {
        const wave = Math.sin(this.animTime * this.bounceSpeed);
        const absWave = Math.abs(wave);
        hopOffset = absWave * this.hopHeight;
        const squash = (absWave - 0.5) * 0.12;
        scaleY = 1 + squash;
        scaleX = 1 - squash * 0.85;
        swayAngle = wave * 0.045;
      } else {
        const breath = Math.sin(this.animTime * 2.8);
        scaleY = 1 + breath * 0.022;
        scaleX = 1 - breath * 0.015;
      }

      const shakeX = this.shakeTimer > 0 ? Math.sin(this.animTime * 55) * 3 : 0;

      // 1. Bóng đổ elip mờ dưới chân
      const heightRatio = Math.min(1, (this.z + hopOffset) / 140);
      const shadowScale = 1 - heightRatio * 0.48;
      const shadowAlpha = 0.34 * (1 - heightRatio * 0.55);
      const shadowRx = Math.max(6, Math.round(drawW * this.shadowScale * shadowScale));
      const shadowRy = Math.max(3, Math.round(shadowRx * 0.38));

      ctx.save();
      ctx.fillStyle = `rgba(9, 18, 16, ${shadowAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(Math.round(this.x), Math.round(this.y), shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Vẽ sprite tại độ cao Z
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.translate(Math.round(this.x + shakeX), Math.round(this.y - this.z - hopOffset));

      const flipDir = this.facing * this.defaultFacing;
      ctx.scale(flipDir * scaleX, scaleY);
      if (swayAngle !== 0) ctx.rotate(swayAngle);

      ctx.drawImage(
        canvas,
        bbox.x,
        bbox.y,
        bbox.w,
        bbox.h,
        Math.round(-drawW / 2),
        Math.round(-drawH),
        drawW,
        drawH
      );
      ctx.restore();

      if (showDebug) {
        ctx.save();
        ctx.strokeStyle = this.isHeld ? "#ffe27a" : "rgba(125, 228, 240, 0.78)";
        ctx.lineWidth = 1;
        ctx.strokeRect(
          Math.round(this.x - drawW / 2),
          Math.round(this.y - this.z - drawH),
          drawW,
          drawH
        );
        ctx.fillStyle = "#ffdf6b";
        ctx.fillRect(Math.round(this.x - 2), Math.round(this.y - 2), 4, 4);
        ctx.font = '600 11px "JetBrains Mono", "Be Vietnam Pro", monospace';
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(`y:${Math.round(this.y)}`, Math.round(this.x), Math.round(this.y + 13));
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * 3. LỚP DÂN LÀNG & NGHỀ NGHIỆP DISCIPLES (VILLAGER)
   * ========================================================================== */
  const MALE_NAMES = ["Bác Lâm", "Anh Hùng", "Chú Tám", "Cậu Minh", "Ông Hải"];
  const FEMALE_NAMES = ["Bà Mai", "Chị Lan", "Cô Hoa", "Chị Thu", "Bà Năm"];

  class Villager extends Entity {
    constructor(opts) {
      const isMale = opts.gender !== "female";
      const pool = isMale ? MALE_NAMES : FEMALE_NAMES;

      const isChild = Boolean(opts.isChild);
      super({
        id: opts.id,
        name: opts.name || pool[Math.floor(Math.random() * pool.length)],
        spriteKey: isMale ? "villager_male" : "villager_female",
        x: opts.x,
        y: opts.y,
        speed: (isChild ? 36 : 42) + Math.random() * 14,
        drawHeight: isChild ? 11 : 16, // Trẻ nhỏ 11px -> lớn thành dân 16px (1/3 cây, 1/5 nhà, 1/15 Thần thú)
        defaultFacing: isMale ? 1 : -1,
        hopHeight: isChild ? 3.2 : 2.8,
        bounceSpeed: 12 + Math.random() * 2,
        shadowScale: 0.45,
        pickable: true,
        pickRadius: 20,
        restitution: 0.42,
      });

      this.entityType = "villager";
      this.gender = isMale ? "male" : "female";
      this.villageSprites = opts.villageSprites || null;

      this.isChild = isChild;
      this.childAgeTimer = isChild ? (Number.isFinite(opts.childAgeTimer) ? Math.max(0.5, opts.childAgeTimer) : 25.0) : 0;
      this.breedCooldown = isChild ? 25.0 : (opts.breedCooldown ?? (12 + Math.random() * 12));
      this.workBoostTimer = 0;
      this.workBoostKind = null; // "cheer" (Thiện 1.35x) | "fear" (Ác 1.5x)

      // Nghề nghiệp (Disciples): null | "lumberjack" | "miner" | "farmer" | "fisher" | "worshipper" | "builder"
      this.profession = isChild ? null : (opts.profession || null);
      this.discipleLockTimer = Number.isFinite(opts.discipleLockTimer) ? Math.max(0, opts.discipleLockTimer) : 0;
      this.carrying = null; // null | "wood" | "grain" | "stone" | "fish"

      this.state = "IDLE";
      this.stateTimer = 0.6 + Math.random() * 1.8;
      this.target = null;
      this.workTarget = null;
      this.workTick = 0;
      this.prayAngle = Math.random() * Math.PI * 2;
      this.emote = null;
      this.emoteTimer = 0;
      this.maxHp = isChild ? 26 : 38;
      this.hp = Number.isFinite(opts.hp) ? Math.max(1, Math.min(this.maxHp, opts.hp)) : this.maxHp;

      // Cơ chế vào Nhà Dân sinh sản & hệ số tốc độ từ Trường Học
      this.inHouse = false;
      this.harpyHideTimer = 0;
      this._harpyShelterHouse = null;
      this.breedingState = null; // null | "GOING_TO_HOUSE" | "IN_HOUSE"
      this.breedingHouse = null;
      this.breedingPartner = null;
      this.breedingTimeout = 0;
      this._schoolSpeedMult = 1;
      this._schoolEmoteTimer = 6 + Math.random() * 8;
      this.creatureReactCooldown = 0;
      this.isStranded = false;
      this.devotedMark = Boolean(opts.devotedMark); // Tín Đồ Hữu Duyên (+15% tốc độ lao động vĩnh viễn)
      this.resentfulMark = Boolean(opts.resentfulMark); // Oán Ngầm (-10% tốc độ lao động)
    }

    cancelBreeding() {
      const house = this.breedingHouse;
      const partner = this.breedingPartner;
      this.inHouse = false;
      this.breedingState = null;
      this.breedingHouse = null;
      this.breedingPartner = null;
      this.breedingTimeout = 0;
      if (house && house._breedingCouple && (house._breedingCouple.dad === this || house._breedingCouple.mom === this)) {
        house._breedingCouple = null;
        house.breedingTimer = 0;
      }
      if (partner && partner.breedingPartner === this) {
        partner.inHouse = false;
        partner.breedingState = null;
        partner.breedingHouse = null;
        partner.breedingPartner = null;
        partner.breedingTimeout = 0;
      }
    }

    hitTest(wx, wy) {
      if (this.inHouse) return false;
      return super.hitTest(wx, wy);
    }

    applyWorkBoost(kind = "cheer", duration = 15) {
      this.workBoostKind = kind;
      this.workBoostTimer = Math.max(this.workBoostTimer, duration);
      this.showEmote(kind === "fear" ? "!" : "♥", kind === "fear" ? "#ff6838" : "#8ef7c8", 2.0);
    }

    accelerateChildGrowth(seconds, particles) {
      if (!this.isChild || !this.alive) return;
      this.childAgeTimer = Math.max(0.2, this.childAgeTimer - seconds);
      this.showEmote("★", "#ffe27a", 1.8);
      if (particles) {
        particles.spawnHeart(this.x, this.y - 16, { color: "#ffe27a" });
      }
    }

    getWorkSpeedMult() {
      const schoolMult = this._schoolSpeedMult || 1;
      const starvingMult = this._starving ? 0.75 : 1;
      const pulseMult = Number.isFinite(this._pulseWorkMult) ? this._pulseWorkMult : 1;
      const omenMult = Number.isFinite(this._omenWorkMult) ? this._omenWorkMult : 1;
      const fateMult = this.devotedMark ? 1.15 : this.resentfulMark ? 0.9 : 1;
      const resentSpreadMult = (this._resentSlowTimer || 0) > 0 ? 0.85 : 1;
      if (this.workBoostTimer <= 0) return schoolMult * starvingMult * pulseMult * omenMult * fateMult * resentSpreadMult;
      return (this.workBoostKind === "fear" ? 1.5 : 1.35) * schoolMult * starvingMult * pulseMult * omenMult * fateMult * resentSpreadMult;
    }

    takeDamage(amount, particles, sfx) {
      if (!this.alive) return false;
      this.hp -= amount;
      this.shakeTimer = 0.2;
      this.showEmote("!", "#ff5938", 1.3);
      if (sfx) sfx.hit(false);
      if (particles) {
        for (let i = 0; i < 5; i++) {
          particles.spawn(this.x, this.y - 10, {
            vx: (Math.random() - 0.5) * 80,
            vy: -25 - Math.random() * 45,
            size: 3,
            color: i % 2 === 0 ? "#ff5c47" : "#ffe082",
            life: 0.4,
          });
        }
      }
      if (this.hp <= 0) {
        this.isStranded = false;
        this.cancelBreeding();
        this.alive = false;
        if (particles) particles.spawnText(this.x, this.y - 24, `${this.name} ngã xuống!`, "#ff6647", 19);
        return true;
      }
      return false;
    }

    setProfession(job, particles, sfx, opts = null) {
      if (this.isChild) {
        if (particles) particles.spawnText(this.x, this.y - 22, "Em bé cần lớn trước!", "#ffe27a", 18);
        return;
      }
      if (!job || job === "idle") {
        if (!this.profession) return;
        this.profession = null;
        this.discipleLockTimer = 0;
        this.carrying = null;
        this.workTarget = null;
        this.target = null;
        this.workTick = 0;
        this.state = "IDLE";
        this.stateTimer = 0.2;
        if (sfx) sfx.pickup();
        if (particles) {
          particles.spawnRing(this.x, this.y, 28, "#bfd1d6");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "Rảnh việc", "#dceef3", 18);
        }
        return;
      }
      if (!PROFESSION_INFO[job]) return;
      this.profession = job;
      if (opts && Number.isFinite(opts.lockDuration) && opts.lockDuration > 0) {
        this.discipleLockTimer = opts.lockDuration;
      } else if (opts && opts.clearLock) {
        this.discipleLockTimer = 0;
      }
      this.carrying = null;
      this.workTarget = null;
      this.target = null;
      this.workTick = 0;
      this.state = "IDLE";
      this.stateTimer = 0.15;

      const info = PROFESSION_INFO[job];
      if (sfx) sfx.assignJob();
      if (particles) {
        particles.spawnRing(this.x, this.y, 38, info.color);
        const labelText = opts && opts.customText ? opts.customText : info.label.toUpperCase() + "!";
        particles.spawnText(this.x, this.y - this.drawHeight - 18, labelText, info.color, 20);
      }
    }

    grab() {
      this.isStranded = false;
      this.cancelBreeding();
      super.grab();
      this.target = null;
      this.workTarget = null;
      this.state = "IDLE";
      this.showEmote("?!", "#ffe074", 1.2);
    }

    showEmote(symbol, color, duration = 1.4) {
      this.emote = { symbol, color };
      this.emoteTimer = duration;
    }

    moveStep(tx, ty, spd, dt, island) {
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.isMoving = false;
        return true;
      }
      const effSpd = spd * this.getWorkSpeedMult();
      const vx = (dx / dist) * effSpd;
      const vy = (dy / dist) * effSpd;
      const nx = this.x + vx * dt;
      const ny = this.y + vy * dt;
      if (island.isOnLand(nx, ny)) {
        this.x = nx;
        this.y = ny;
        this.isMoving = true;
        this.updateFacing(vx);
        return false;
      }
      this.isMoving = false;
      return true;
    }

    findNearest(list) {
      let best = null;
      let bestDist = Infinity;
      for (const item of list) {
        const d = Math.hypot(item.x - this.x, item.y - this.y);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      return best;
    }

    update(dt, ctxObj) {
      const {
        island,
        creature,
        village,
        resources,
        enemies = [],
        kraken = null,
        particles,
        sfx,
        onSplashInSea,
        onLandedOnLand,
        onPlantGrain,
        onBuildingComplete,
        bloomBoostMult = 1,
      } = ctxObj;

      if (!this.alive) return;
      if (this.isKidnapped) {
        this.animTime = (this.animTime || 0) + dt * 2.2;
        this.isMoving = true;
        return;
      }
      // Hiệu ứng Trường Học: +20% tốc độ làm việc cơ bản + 10% mỗi cấp Trường học (Lv 1 -> 1.2x, Lv 2 -> 1.3x, Lv 3 -> 1.4x)
      let schoolBonus = 0;
      let builtSchools = null;
      if (village && Array.isArray(village.buildings)) {
        builtSchools = village.buildings.filter((b) => b && b.alive && b.built && b.type === "school");
        if (builtSchools.length > 0) {
          let maxSchoolLv = 1;
          for (const sc of builtSchools) {
            maxSchoolLv = Math.max(maxSchoolLv, Math.max(1, Math.floor(sc.level || 1)));
          }
          schoolBonus = Math.min(0.75, 0.2 + (maxSchoolLv - 1) * 0.1 + Math.max(0, builtSchools.length - 1) * 0.1);
        }
      }
      const villageSchoolMult =
        village && typeof village.getSchoolSpeedMult === "function" ? village.getSchoolSpeedMult() : 1;
      this._schoolSpeedMult = Math.max(1 + schoolBonus, villageSchoolMult);
      this._starving = Boolean(village && village.starving);
      this._pulseWorkMult =
        village && typeof village.getPulseState === "function" ? village.getPulseState().workRateMult : 1;
      if ((this._resentSlowTimer || 0) > 0) {
        this._resentSlowTimer = Math.max(0, this._resentSlowTimer - dt);
      }
      if ((this.discipleLockTimer || 0) > 0) {
        this.discipleLockTimer = Math.max(0, this.discipleLockTimer - dt);
      }
      const vOmen = village && typeof village.getActiveOmen === "function" ? village.getActiveOmen() : null;
      const vEndBuff = village && typeof village.getEndingBuffs === "function" ? village.getEndingBuffs() : null;
      const vBoon = village && typeof village.getBoonBonuses === "function" ? village.getBoonBonuses() : null;
      const omenWork = vOmen && Number.isFinite(vOmen.workSpeedMult) ? vOmen.workSpeedMult : 1;
      const endWork = vEndBuff && Number.isFinite(vEndBuff.workSpeedMult) ? vEndBuff.workSpeedMult : 1;
      const boonWork = vBoon && Number.isFinite(vBoon.workSpeedMult) ? vBoon.workSpeedMult : 1;
      const alignVal = creature && Number.isFinite(creature.alignment) ? creature.alignment : 0;
      const evilFearWorkMult = alignVal < 0 ? 1 + (Math.min(100, Math.abs(alignVal)) / 100) * 0.28 : 1.0;
      this._omenWorkMult = omenWork * endWork * boonWork * evilFearWorkMult;
      const workDt = dt * this.getWorkSpeedMult();
      if (builtSchools && builtSchools.length > 0 && !this.isChild && !this.isHeld) {
        const nearSchool = builtSchools.some((sc) => Math.hypot(sc.x - this.x, sc.y - this.y) <= 135);
        if (this.profession || nearSchool) {
          this._schoolEmoteTimer = (this._schoolEmoteTimer || 8) - dt * (nearSchool ? 2.2 : 1.0);
          if (this._schoolEmoteTimer <= 0) {
            this._schoolEmoteTimer = 11 + Math.random() * 10;
            if (!this.emote) {
              this.showEmote("📖", "#8ceeff", 1.7);
            }
          }
        }
      }
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.creatureReactCooldown > 0) this.creatureReactCooldown = Math.max(0, this.creatureReactCooldown - dt);
      if (this.breedCooldown > 0) this.breedCooldown = Math.max(0, this.breedCooldown - dt * bloomBoostMult);
      if (this.workBoostTimer > 0) {
        this.workBoostTimer = Math.max(0, this.workBoostTimer - dt);
        if (this.workBoostTimer <= 0) this.workBoostKind = null;
      }
      if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 1.2 * dt);

      if (this.emoteTimer > 0) {
        this.emoteTimer -= dt;
        if (this.emoteTimer <= 0) this.emote = null;
      }

      if (this.updateZPhysics(dt, island, particles, sfx, onSplashInSea, onLandedOnLand)) {
        return;
      }

      // Dân bị kẹt ở bãi đá trong Thỉnh Cầu: đứng yên tại chỗ & vẫy tay kêu cứu SOS!
      if (this.isStranded) {
        this.isMoving = false;
        this.carrying = null;
        this.workTarget = null;
        this.target = null;
        if (!this.emote || Math.random() < dt * 1.6) {
          this.showEmote("🆘", "#ff4757", 2.0);
        }
        return;
      }

      this.animTime += dt;

      // Cơ chế cặp đôi đi vào Nhà Dân sinh sản
      if (this.breedingState === "IN_HOUSE") {
        const h = this.breedingHouse;
        const p = this.breedingPartner;
        if (!h || !h.alive || !h.built || !p || !p.alive || p.isHeld || p.isAirborne) {
          this.cancelBreeding();
        } else {
          this.inHouse = true;
          this.isMoving = false;
          this.x = h.x;
          this.y = h.y + 8;
          return;
        }
      } else if (this.breedingState === "GOING_TO_HOUSE") {
        const h = this.breedingHouse;
        const p = this.breedingPartner;
        this.breedingTimeout -= dt;
        if (!h || !h.alive || !h.built || !p || !p.alive || p.isHeld || p.isAirborne || this.breedingTimeout <= 0) {
          this.cancelBreeding();
        } else {
          const doorX = h.x + (this.gender === "male" ? -8 : 8);
          const doorY = h.y + 12;
          const distDoor = Math.hypot(doorX - this.x, doorY - this.y);
          if (distDoor <= 22) {
            this.x = h.x;
            this.y = h.y + 8;
            this.isMoving = false;
            this.inHouse = true;
            this.breedingState = "IN_HOUSE";
            if (p.breedingState === "IN_HOUSE" && h.breedingTimer <= 0) {
              h.breedingTimer = 3.2;
              h.breedingHeartTimer = 0.1;
            }
          } else {
            this.moveStep(doorX, doorY, this.speed * 1.18, dt, island);
          }
          return;
        }
      }

      // Quá trình em bé lớn lên thành dân trưởng thành (sau ~25 giây, nhanh hơn khi có Trường Học & Phước Sinh Sôi!)
      if (this.isChild) {
        this.childAgeTimer -= dt * this._schoolSpeedMult * bloomBoostMult;
        const growRatio = Math.max(0, Math.min(1, 1 - this.childAgeTimer / 25.0));
        this.drawHeight = Math.round(11 + growRatio * 5);
        if (this.childAgeTimer <= 0) {
          this.isChild = false;
          this.drawHeight = 16;
          this.maxHp = 38;
          this.hp = 38;
          this.breedCooldown = 25;
          this.showEmote("★", "#9ef5c8", 2.2);
          if (sfx) sfx.assignJob();
          if (particles) {
            particles.spawnRing(this.x, this.y, 34, "#9ef5c8");
            particles.spawnText(this.x, this.y - 26, `${this.name} TRƯỞNG THÀNH!`, "#9ef5c8", 20);
          }
        }
      }

      // Ẩn nấp tạm thời trong Nhà Dân khi tránh Yêu Điểu Hải Tặc (không ghi đè trạng thái sinh sản breedingHouse)
      if (this.inHouse && !this.breedingHouse && this.breedingState !== "IN_HOUSE") {
        if (this._harpyShelterHouse && !this._harpyShelterHouse.alive) {
          this.harpyHideTimer = 0;
          this.inHouse = false;
          this._harpyShelterHouse = null;
        } else {
          if ((this.harpyHideTimer || 0) > 0) {
            this.harpyHideTimer = Math.max(0, this.harpyHideTimer - dt);
          }
          const harpyStillNear = enemies.some(
            (e) =>
              e &&
              e.alive &&
              e.kind === "harpy_raider" &&
              !e.isHeld &&
              !e.isAirborne &&
              e.carryingVillager !== this &&
              Math.hypot(e.x - this.x, e.y - this.y) <= 180
          );
          if ((this.harpyHideTimer || 0) <= 0 && !harpyStillNear) {
            this.inHouse = false;
            this._harpyShelterHouse = null;
          } else {
            this.isMoving = false;
            return;
          }
        }
      }

      // Ưu tiên #1: Dân biết né Yêu Điểu Hải Tặc (harpy_raider <= 165px) -> hiện ⚠ & chạy nhanh về Tháp Canh -> Nhà Dân -> Đền Thờ
      if (enemies.length > 0 && !this.isKidnapped) {
        let harpyThreat = null;
        let harpyDist = 165;
        for (const e of enemies) {
          if (!e || !e.alive || e.kind !== "harpy_raider" || e.isHeld || e.isAirborne) continue;
          if (e.carryingVillager === this) continue;
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          if (d <= harpyDist) {
            harpyDist = d;
            harpyThreat = e;
          }
        }
        if (harpyThreat) {
          this.showEmote("⚠", "#ffd85e", 1.2);
          let shelter = null;
          if (village && Array.isArray(village.buildings)) {
            const towers = village.buildings.filter((b) => b && b.alive && b.built && b.type === "tower");
            if (towers.length > 0) {
              shelter = this.findNearest(towers);
            } else {
              const houses = village.buildings.filter((b) => b && b.alive && b.built && b.type === "house");
              if (houses.length > 0) shelter = this.findNearest(houses);
            }
          }
          if (!shelter && village && village.altar) {
            shelter = village.altar;
          }
          if (shelter) {
            const sx = shelter.x;
            const sy = shelter.y + 18;
            const distShelter = Math.hypot(sx - this.x, sy - this.y);
            if (distShelter > 24) {
              this.moveStep(sx, sy, this.speed * 1.35, dt, island);
            } else {
              this.isMoving = false;
              this.updateFacing(harpyThreat.x - this.x);
              if (shelter.type === "house" && !this.breedingHouse && this.breedingState !== "IN_HOUSE") {
                this.inHouse = true;
                this.harpyHideTimer = 2.5;
                this._harpyShelterHouse = shelter;
              }
            }
          }
          return;
        }
      }

      // Phản ứng hoảng sợ bỏ chạy khi quái vật / Thần Thú thù địch lại gần
      if (enemies.length > 0) {
        let threat = null;
        let threatDist = 155;
        for (const e of enemies) {
          if (!e.alive || e.isHeld || e.isAirborne) continue;
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          const senseR = e.kind === "devourer" ? 155 : 135;
          if (d < senseR && d < threatDist) {
            threatDist = d;
            threat = e;
          }
        }
        if (threat) {
          const angle = Math.atan2(this.y - threat.y, this.x - threat.x);
          const spd = this.speed * 1.48;
          const nx = this.x + Math.cos(angle) * spd * dt;
          const ny = this.y + Math.sin(angle) * spd * dt;
          if (island.isOnLand(nx, ny)) {
            this.x = nx;
            this.y = ny;
            this.isMoving = true;
            this.updateFacing(Math.cos(angle) * spd);
          } else {
            const cx = Number.isFinite(island.centerX) ? island.centerX : 1440;
            const cy = Number.isFinite(island.centerY) ? island.centerY : 864;
            const toCenterAng = Math.atan2(cy - this.y, cx - this.x);
            const blendVx = Math.cos(toCenterAng) * 0.65 + Math.cos(angle) * 0.35;
            const blendVy = Math.sin(toCenterAng) * 0.65 + Math.sin(angle) * 0.35;
            const candidateAngles = [
              Math.atan2(blendVy, blendVx),
              angle + Math.PI / 3,
              angle - Math.PI / 3,
              toCenterAng,
            ];
            let moved = false;
            for (const candAng of candidateAngles) {
              const tx = this.x + Math.cos(candAng) * spd * dt;
              const ty = this.y + Math.sin(candAng) * spd * dt;
              if (island.isOnLand(tx, ty)) {
                this.x = tx;
                this.y = ty;
                this.isMoving = true;
                this.updateFacing(Math.cos(candAng) * spd);
                moved = true;
                break;
              }
            }
            if (!moved) {
              this.isMoving = false;
            }
          }
          if (
            creature &&
            this.creatureReactCooldown <= 0 &&
            !(typeof creature.isEvil === "function" ? creature.isEvil() : creature.alignment < -20) &&
            Math.hypot(creature.x - this.x, creature.y - this.y) <= 145
          ) {
            const hadBuff = (creature.villagerCheerBuffTimer || 0) > 1.2;
            creature.villagerCheerBuffTimer = Math.max(creature.villagerCheerBuffTimer || 0, 6.0);
            this.showEmote("⚔✨", "#ffe27a", 2.0);
            this.creatureReactCooldown = 9 + Math.random() * 5;
            if (!hadBuff && particles) {
              particles.spawnText(creature.x, creature.y - (creature.drawHeight || 68) - 14, "⚔✨ Dân cổ vũ! (+10% Tốc đánh)", "#ffe27a", 19);
            }
          } else if (!this.emote && Math.random() < dt * 2.5) {
            this.showEmote("!", "#ff5c47", 1.1);
          }
          return;
        }
      }


      // Dân ven biển hoảng hốt chạy lùi vào trong đảo khi Thủy Quái Kraken cảnh báo hoặc trồi lên gần bờ (< 180px)
      const kPhase = kraken && (kraken.phase || kraken.state);
      if (kraken && kraken.alive && (kPhase === "telegraph" || kPhase === "active" || kPhase === "grabbing" || kraken.grabActive)) {
        const kx = Number.isFinite(kraken.shoreX) ? kraken.shoreX : kraken.waterX;
        const ky = Number.isFinite(kraken.shoreY) ? kraken.shoreY : kraken.waterY;
        const distK = Math.hypot(this.x - kx, this.y - ky);
        if (distK < 180) {
          const toCenterAng = Math.atan2((island.centerY || 864) - this.y, (island.centerX || 1440) - this.x);
          const awayAng = Math.atan2(this.y - ky, this.x - kx);
          const fleeVx = Math.cos(toCenterAng) * 0.72 + Math.cos(awayAng) * 0.28;
          const fleeVy = Math.sin(toCenterAng) * 0.72 + Math.sin(awayAng) * 0.28;
          const fleeAng = Math.atan2(fleeVy, fleeVx);
          const spd = this.speed * 1.48;
          const nx = this.x + Math.cos(fleeAng) * spd * dt;
          const ny = this.y + Math.sin(fleeAng) * spd * dt;
          if (island.isOnLand(nx, ny)) {
            this.x = nx;
            this.y = ny;
            this.isMoving = true;
            this.updateFacing(Math.cos(fleeAng) * spd);
          } else {
            this.moveStep(island.centerX || 1440, island.centerY || 864, spd, dt, island);
          }
          if (!this.emote || this.emote.symbol !== "!") {
            this.showEmote("!", "#d08cff", 1.2);
          }
          return;
        }
      }

      // Lễ Hội Làng: dân rảnh hoặc tín đồ tụ tập nhảy múa hân hoan quanh Đền Thờ sinh thêm Niềm Tin!
      if (!this.isChild && village && village.festivalTimer > 0 && village.altar && (!this.profession || this.profession === "worshipper")) {
        const altar = village.altar;
        const distA = Math.hypot(altar.x - this.x, altar.y + 18 - this.y);
        if (distA > 138) {
          this.moveStep(altar.x + (Math.random() - 0.5) * 40, altar.y + 24, this.speed * 1.15, dt, island);
          return;
        }
        const orbitAng = Math.atan2(this.y - (altar.y + 14), this.x - altar.x) + dt * 1.15;
        const seed = (this.id.charCodeAt(this.id.length - 1) || 7) % 36;
        const orbitR = 72 + seed;
        const tx = altar.x + Math.cos(orbitAng) * orbitR;
        const ty = altar.y + 14 + Math.sin(orbitAng) * orbitR * 0.62;
        this.moveStep(tx, ty, this.speed * 0.92, dt, island);
        this.workTick += dt;
        if (this.workTick >= 2.5) {
          this.workTick = 0;
          village.addMana(4 * 0.55);
          this.showEmote("🏮", "#ffe27a", 1.3);
          if (particles) {
            particles.spawn(this.x, this.y - 18, {
              vx: (Math.random() - 0.5) * 18,
              vy: -32 - Math.random() * 18,
              size: 3.5,
              color: Math.random() < 0.5 ? "#ffe27a" : "#ff8f52",
              life: 0.9,
              gravity: -10,
            });
          }
        }
        return;
      }

      // Giai đoạn 2 (Living Village): Chu kỳ nghỉ đêm trong nhà & biểu lộ Lời Khẩn Cầu Bộ Tộc
      const isNightVillager = Boolean(ctxObj && ctxObj.sunState && (ctxObj.sunState.nightFactor > 0.52 || ctxObj.sunState.nightRatio > 0.42));
      if (
        isNightVillager &&
        !this.isChild &&
        !this.carrying &&
        (!this.lockedJobTimer || this.lockedJobTimer <= 0) &&
        (!this.profession || this.profession === "farmer" || this.profession === "lumberjack" || this.profession === "miner")
      ) {
        let restHouse = null;
        let bestDist = Infinity;
        if (village && Array.isArray(village.buildings)) {
          for (const b of village.buildings) {
            if (b && b.alive && b.built && b.type === "house") {
              const d = Math.hypot(b.x - this.x, b.y + 14 - this.y);
              if (d < bestDist) {
                bestDist = d;
                restHouse = b;
              }
            }
          }
        }
        if (restHouse) {
          const doorX = restHouse.x + ((this.id.charCodeAt(this.id.length - 1) || 3) % 2 === 0 ? -10 : 10);
          const doorY = restHouse.y + 14;
          if (Math.hypot(doorX - this.x, doorY - this.y) > 26) {
            this.moveStep(doorX, doorY, this.speed * 0.85, dt, island);
          } else {
            this.isMoving = false;
            this.hp = Math.min(this.maxHp, this.hp + dt * 2.5);
            this._nightRestEmoteCd = Math.max(0, (this._nightRestEmoteCd || 0) - dt);
            if (this._nightRestEmoteCd <= 0 && !this.emote) {
              this._nightRestEmoteCd = 7 + Math.random() * 5;
              this.showEmote("💤", "#b8dcff", 1.8);
            }
          }
          return;
        }
        this._nightRestEmoteCd = Math.max(0, (this._nightRestEmoteCd || 0) - dt);
        if (this._nightRestEmoteCd <= 0 && !this.emote) {
          this._nightRestEmoteCd = 8 + Math.random() * 4;
          this.showEmote("🏠?", "#ffb885", 2.0);
        }
      }

      if (ctxObj && ctxObj.activePrayer && !this.isChild && (this.profession === "worshipper" || !this.profession)) {
        this._prayerEmoteCd = Math.max(0, (this._prayerEmoteCd || 0) - dt);
        if (this._prayerEmoteCd <= 0 && !this.emote) {
          this._prayerEmoteCd = 9 + Math.random() * 6;
          this.showEmote(`${ctxObj.activePrayer.icon || "✦"}?`, "#ffe888", 2.0);
        }
      }

      // Tương tác 2 chiều chuẩn hóa Dân làng ↔ Thần Thú (có cooldown chống spam)
      if (creature) {
        const distToCreature = Math.hypot(creature.x - this.x, creature.y - this.y);
        const isEvilWolf = typeof creature.isEvil === "function" ? creature.isEvil() : creature.alignment < -20;
        const beingHunted =
          (creature.aiState === "HUNT_VILLAGER" && distToCreature < 155) ||
          (creature.alignment <= -40 && distToCreature < 108);
        if (beingHunted) {
          const angle = Math.atan2(this.y - creature.y, this.x - creature.x);
          const spd = this.speed * 1.4;
          const nx = this.x + Math.cos(angle) * spd * dt;
          const ny = this.y + Math.sin(angle) * spd * dt;
          if (island.isWalkable(nx, ny, village.buildings, village.altar)) {
            this.x = nx;
            this.y = ny;
            this.isMoving = true;
            this.updateFacing(Math.cos(angle) * spd);
          } else {
            this.isMoving = false;
          }
          if (this.creatureReactCooldown <= 0) {
            this.applyWorkBoost("fear", 12);
            this.showEmote("😱", "#ff6b57", 1.8);
            this.creatureReactCooldown = 10 + Math.random() * 5;
          } else if (!this.emote && Math.random() < dt * 2) {
            this.showEmote("😱", "#ff6b57", 1.1);
          }
          return;
        }
        if (distToCreature <= 95 && this.creatureReactCooldown <= 0) {
          const wolfFighting =
            creature.aiState === "COMBAT" ||
            Boolean(creature.waveCombatLock) ||
            (Array.isArray(enemies) && enemies.some((e) => e && e.alive && Math.hypot(e.x - creature.x, e.y - creature.y) < 210));
          if (isEvilWolf) {
            // Sói Ác đi gần: dân làng hoảng sợ & nhận tăng tốc lao động vì sợ hãi
            this.applyWorkBoost("fear", 12);
            this.showEmote("😱", "#ff6b57", 1.9);
            this.creatureReactCooldown = 11 + Math.random() * 6;
          } else if (wolfFighting) {
            // Sói Thiện đang chiến đấu bảo vệ làng: dân làng cổ vũ (+10% tốc đánh 6s)
            const hadBuff = (creature.villagerCheerBuffTimer || 0) > 1.2;
            creature.villagerCheerBuffTimer = Math.max(creature.villagerCheerBuffTimer || 0, 6.0);
            this.showEmote("⚔✨", "#ffe27a", 2.0);
            this.creatureReactCooldown = 9 + Math.random() * 5;
            if (!hadBuff && particles) {
              particles.spawnText(creature.x, creature.y - (creature.drawHeight || 68) - 14, "⚔✨ Dân cổ vũ! (+10% Tốc đánh)", "#ffe27a", 19);
            }
          } else if (this.isChild) {
            // Trẻ em chơi đùa quanh Sói Thiện
            this.showEmote("❤", "#ff9ad5", 2.0);
            this.creatureReactCooldown = 12 + Math.random() * 7;
            if ((creature._villagerSocialCd || 0) <= 0) {
              creature.mood = Math.min(100, (creature.mood || 60) + 2.5);
              creature.bond = Math.min(100, (creature.bond || 0) + 1.2);
              creature._villagerSocialCd = 6.0;
              if (particles) {
                particles.spawn(this.x, this.y - 18, {
                  vx: (Math.random() - 0.5) * 18,
                  vy: -28,
                  size: 4,
                  color: "#ff9ad5",
                  life: 0.75,
                });
              }
            }
            if (distToCreature > 38) {
              this.moveStep(creature.x, creature.y + 8, this.speed * 1.15, dt, island);
            }
          } else {
            // Người lớn vẫy tay/cầu chúc khi Sói Thiện đi ngang
            this.showEmote("🙏", "#9ef5c8", 1.9);
            this.creatureReactCooldown = 13 + Math.random() * 8;
            if ((creature._villagerSocialCd || 0) <= 0) {
              creature.mood = Math.min(100, (creature.mood || 60) + 1.8);
              creature.bond = Math.min(100, (creature.bond || 0) + 0.8);
              creature._villagerSocialCd = 6.0;
            }
          }
        }
      }

      /* -------------------- NGHỀ 1: THỢ CHẶT GỖ (LUMBERJACK) -------------------- */
      if (this.profession === "lumberjack") {
        if (this.carrying === "wood") {
          // Mang gỗ về Đền thờ trung tâm
          const altar = village.altar;
          const dropX = altar.x + (this.x < altar.x ? -46 : 46);
          const dropY = altar.y + 14;
          if (this.moveStep(dropX, dropY, this.speed * 1.15, dt, island)) {
            this.carrying = null;
            village.addWood(25, { fromHarvest: true });
            if (sfx) sfx.pickup();
            if (particles) particles.spawnText(altar.x, altar.y - 84, "+25 Gỗ", "#e8be72", 20);
          }
          return;
        }

        // Tìm cây gần nhất để chặt
        if (!this.workTarget || !this.workTarget.alive || this.workTarget.isHeld || this.workTarget.isAirborne) {
          const trees = resources.filter(
            (r) => r.alive && r.kind === "tree" && !r.isHeld && !r.isAirborne && r.growScale >= 0.8
          );
          this.workTarget = this.findNearest(trees);
          this.workTick = 0;
        }

        if (this.workTarget) {
          const tr = this.workTarget;
          const dist = Math.hypot(tr.x - this.x, tr.y - this.y);
          if (dist > 34) {
            this.moveStep(tr.x, tr.y, this.speed * 1.12, dt, island);
          } else {
            this.isMoving = false;
            this.updateFacing(tr.x - this.x);
            this.workTick += workDt;
            if (this.workTick >= 0.5) {
              this.workTick = 0;
              tr.chopHp -= 1;
              tr.shakeTimer = 0.18;
              if (sfx) sfx.chop();
              if (particles) {
                for (let i = 0; i < 4; i++) {
                  particles.spawn(tr.x + (Math.random() - 0.5) * 14, tr.y - 18, {
                    vx: (Math.random() - 0.5) * 60,
                    vy: -28 - Math.random() * 32,
                    size: 3,
                    color: i % 2 === 0 ? "#a37041" : "#62a65c",
                    life: 0.4,
                    gravity: 160,
                  });
                }
              }
              if (tr.chopHp <= 0) {
                tr.alive = false;
                this.workTarget = null;
                this.carrying = "wood";
                this.showEmote("🪵", "#d9a466", 1.2);
              }
            }
          }
          return;
        }
      }

      /* -------------------- NGHỀ 1B: THỢ MỎ (MINER — KHAI THÁC ĐÁ/QUẶNG) -------------------- */
      if (this.profession === "miner") {
        if (this.carrying === "stone") {
          const altar = village.altar;
          const dropX = altar.x + (this.x < altar.x ? -48 : 48);
          const dropY = altar.y + 14;
          if (this.moveStep(dropX, dropY, this.speed * 1.12, dt, island)) {
            this.carrying = null;
            const hasStoneBonus =
              village &&
              Array.isArray(village.buildings) &&
              village.buildings.some(
                (b) => b && b.alive && b.built && (b.type === "school" || (b.type === "granary" && (b.level || 1) >= 2))
              );
            const stoneYield = hasStoneBonus ? Math.round(18 * 1.25) : 18;
            village.addStone(stoneYield, { fromHarvest: true });
            if (sfx) sfx.pickup();
            if (particles) {
              particles.spawnText(
                altar.x,
                altar.y - 84,
                hasStoneBonus ? `+${stoneYield} Đá (+25%)` : `+${stoneYield} Đá`,
                "#b8dcf5",
                20
              );
            }
          }
          return;
        }

        if (!this.workTarget || !this.workTarget.alive || this.workTarget.isHeld || this.workTarget.isAirborne) {
          const ores = resources.filter(
            (r) => r.alive && r.kind === "ore" && !r.isHeld && !r.isAirborne && r.growScale >= 0.8
          );
          this.workTarget = this.findNearest(ores);
          this.workTick = 0;
          this.mineHits = 0;
        }

        if (this.workTarget) {
          const ore = this.workTarget;
          const dist = Math.hypot(ore.x - this.x, ore.y - this.y);
          if (dist > 36) {
            this.moveStep(ore.x, ore.y, this.speed * 1.12, dt, island);
          } else {
            this.isMoving = false;
            this.updateFacing(ore.x - this.x);
            this.workTick += workDt;
            if (this.workTick >= 0.55) {
              this.workTick = 0;
              this.mineHits = (this.mineHits || 0) + 1;
              ore.shakeTimer = 0.16;
              if (sfx) sfx.chop();
              if (particles) {
                for (let i = 0; i < 5; i++) {
                  particles.spawn(ore.x + (Math.random() - 0.5) * 16, ore.y - 14, {
                    vx: (Math.random() - 0.5) * 75,
                    vy: -32 - Math.random() * 38,
                    size: 3,
                    color: i % 2 === 0 ? "#b8f4ff" : "#95a8b5",
                    life: 0.42,
                    gravity: 190,
                  });
                }
              }
              if (this.mineHits >= 4) {
                this.mineHits = 0;
                this.carrying = "stone";
                this.showEmote("▲", "#b8dcf5", 1.2);
              }
            }
          }
          return;
        }
      }

      /* -------------------- NGHỀ 2: NÔNG DÂN (FARMER) -------------------- */
      if (this.profession === "farmer") {
        if (this.carrying === "grain") {
          // Mang lúa về Kho lương thực gần nhất hoặc Đền thờ
          const granaries = village.buildings.filter((b) => b.alive && b.built && b.type === "granary");
          const depot = granaries.length > 0 ? this.findNearest(granaries) : village.altar;
          const dropX = depot.x + (this.x < depot.x ? -44 : 44);
          const dropY = depot.y + 12;
          if (this.moveStep(dropX, dropY, this.speed * 1.15, dt, island)) {
            this.carrying = null;
            const gained = Math.round(20 * village.getGrainMultiplier());
            village.addGrain(20, { fromHarvest: true });
            if (sfx) sfx.pickup();
            if (particles) particles.spawnText(depot.x, depot.y - 78, `+${gained} Lúa`, "#ffe27a", 20);
          }
          return;
        }

        if (!this.workTarget || !this.workTarget.alive || this.workTarget.isHeld || this.workTarget.isAirborne || this.workTarget.growScale < 0.85) {
          const grains = resources.filter(
            (r) => r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne && r.growScale >= 0.85
          );
          if (grains.length > 0) {
            this.workTarget = this.findNearest(grains);
          } else {
            // Chưa có lúa chín -> bỏ mục tiêu cũ & tự gieo trồng 1 bó ngũ cốc mới trên đảo!
            this.workTarget = null;
            this.workTick += dt;
            this.isMoving = false;
            if (this.workTick >= 1.6) {
              this.workTick = 0;
              if (onPlantGrain) onPlantGrain(this.x + this.facing * 18, this.y + 4);
              this.showEmote("✦", "#ffe27a", 1.1);
            }
            return;
          }
          this.workTick = 0;
        }

        if (this.workTarget) {
          const gr = this.workTarget;
          const dist = Math.hypot(gr.x - this.x, gr.y - this.y);
          if (dist > 28) {
            this.moveStep(gr.x, gr.y, this.speed * 1.12, dt, island);
          } else {
            this.isMoving = false;
            this.updateFacing(gr.x - this.x);
            this.workTick += workDt;
            if (this.workTick >= 1.1) {
              this.workTick = 0;
              // Thu hoạch bụi lúa -> giảm growScale xuống 0.25 để chờ mọc lại tự nhiên (~13s), tránh đứng yên thu vô hạn
              gr.shakeTimer = 0.2;
              gr.growScale = 0.25;
              gr.harvestRegrow = true;
              this.carrying = "grain";
              const grainCount = resources.filter((r) => r.alive && r.kind === "grain").length;
              if (grainCount < 5 && onPlantGrain) {
                onPlantGrain(gr.x + (Math.random() - 0.5) * 44, gr.y + (Math.random() - 0.5) * 24);
              }
              this.workTarget = null;
              if (particles) {
                for (let i = 0; i < 6; i++) {
                  particles.spawn(gr.x, gr.y - 12, {
                    vx: (Math.random() - 0.5) * 55,
                    vy: -24 - Math.random() * 28,
                    size: 3,
                    color: "#ffe27a",
                    life: 0.45,
                  });
                }
              }
            }
          }
          return;
        }
      }

      /* -------------------- NGHỀ 2B: NGƯ DÂN (FISHER — ĐÁNH CÁ BẾN THUYỀN / BỜ BIỂN) -------------------- */
      if (this.profession === "fisher") {
        if (this.carrying === "fish") {
          const granaries = village.buildings.filter((b) => b.alive && b.built && b.type === "granary");
          const depot = granaries.length > 0 ? this.findNearest(granaries) : village.altar;
          const dropX = depot.x + (this.x < depot.x ? -44 : 44);
          const dropY = depot.y + 12;
          if (this.moveStep(dropX, dropY, this.speed * 1.12, dt, island)) {
            this.carrying = null;
            const isWinter = village && village.seasonId === "winter";
            const isSummer = village && village.seasonId === "summer";
            const baseFish = isWinter ? 15 : isSummer ? 22 : 18;
            const gained = village.addGrain(baseFish, { skipMultiplier: true });
            if (sfx) sfx.pickup();
            if (particles) particles.spawnText(depot.x, depot.y - 76, `🐟 +${gained || baseFish} Cá`, "#68e8d8", 19);
            if (onResourceDeposited) onResourceDeposited("grain");
          }
          return;
        }

        // Tìm Bến Thuyền gần nhất, nếu chưa có thì ra bãi cát ven biển gần nhất
        const docks = village.buildings.filter((b) => b.alive && b.built && b.type === "dock");
        let spotX = this.x;
        let spotY = this.y;
        if (docks.length > 0) {
          const dock = this.findNearest(docks);
          spotX = dock.x + (this.id % 2 === 0 ? -24 : 24);
          spotY = dock.y + 14;
        } else {
          const ang = Math.atan2(this.y - island.centerY, this.x - island.centerX);
          const shoreAng = Number.isFinite(ang) ? ang : Math.PI * 0.35;
          spotX = island.centerX + Math.cos(shoreAng) * island.radiusX * 0.82;
          spotY = island.centerY + Math.sin(shoreAng) * island.radiusY * 0.82;
        }

        const distSpot = Math.hypot(spotX - this.x, spotY - this.y);
        if (distSpot > 24) {
          this.moveStep(spotX, spotY, this.speed * 1.05, dt, island);
        } else {
          this.isMoving = false;
          this.workTick += workDt;
          if (this.workTick >= 3.2) {
            this.workTick = 0;
            this.carrying = "fish";
            if (particles) {
              for (let i = 0; i < 5; i++) {
                particles.spawn(this.x + (Math.random() - 0.5) * 18, this.y - 6, {
                  vx: (Math.random() - 0.5) * 44,
                  vy: -26 - Math.random() * 24,
                  size: 3,
                  color: i % 2 === 0 ? "#68e8d8" : "#d8fbff",
                  life: 0.45,
                });
              }
            }
          }
        }
        return;
      }

      /* -------------------- NGHỀ 3: TÍN ĐỒ CẦU NGUYỆN (WORSHIPPER) -------------------- */
      if (this.profession === "worshipper") {
        const altar = village.altar;
        const px = altar.x + Math.cos(this.prayAngle) * 76;
        const py = altar.y + 12 + Math.sin(this.prayAngle) * 38;
        const dist = Math.hypot(px - this.x, py - this.y);

        if (dist > 14) {
          this.moveStep(px, py, this.speed * 1.15, dt, island);
        } else {
          // Nhảy múa & cầu nguyện quanh Đền thờ để sinh Mana theo thời gian
          this.prayAngle += dt * 0.32;
          this.isMoving = true; // giữ nhịp nhún nhảy cầu nguyện sinh động
          this.updateFacing(altar.x - this.x);
          this.workTick += dt;
          if (this.workTick >= 1.85) {
            this.workTick = 0;
            const alignVal = creature && Number.isFinite(creature.alignment) ? creature.alignment : 0;
            const goodFaithMult = alignVal > 0 ? 1 + (Math.min(100, alignVal) / 100) * 0.45 : 1.0;
            const manaGain = Number((6 * 0.55 * goodFaithMult).toFixed(1));
            village.addMana(manaGain);
            if (particles) {
              particles.spawn(this.x, this.y - this.drawHeight, {
                vx: (altar.x - this.x) * 0.45,
                vy: -36,
                size: 4,
                color: "#7cf5ff",
                life: 0.85,
              });
              particles.spawnText(this.x, this.y - this.drawHeight - 16, `+${manaGain} Đức Tin`, "#7cf5ff", 18);
            }
          }
        }
        return;
      }

      /* -------------------- NGHỀ 4: THỢ XÂY (BUILDER — XÂY MỚI, SỬA CHỮA & PHỤ VIỆC KHI RẢNH) -------------------- */
      if (this.profession === "builder") {
        // Nếu đang mang tài nguyên phụ việc về kho/đền thì giao xong trước
        if (this.carrying === "grain") {
          const granaries = village.buildings.filter((b) => b.alive && b.built && b.type === "granary");
          const depot = granaries.length > 0 ? this.findNearest(granaries) : village.altar;
          const dropX = depot.x + (this.x < depot.x ? -44 : 44);
          const dropY = depot.y + 12;
          if (this.moveStep(dropX, dropY, this.speed * 1.15, dt, island)) {
            this.carrying = null;
            const gained = Math.round(20 * village.getGrainMultiplier());
            village.addGrain(20, { fromHarvest: true });
            if (sfx) sfx.pickup();
            if (particles) particles.spawnText(depot.x, depot.y - 78, `+${gained} Lúa`, "#ffe27a", 19);
          }
          return;
        }
        if (this.carrying === "wood") {
          const altar = village.altar;
          const dropX = altar.x + (this.x < altar.x ? -46 : 46);
          const dropY = altar.y + 14;
          if (this.moveStep(dropX, dropY, this.speed * 1.15, dt, island)) {
            this.carrying = null;
            village.addWood(25, { fromHarvest: true });
            if (sfx) sfx.pickup();
            if (particles) particles.spawnText(altar.x, altar.y - 84, "+25 Gỗ", "#e8be72", 19);
          }
          return;
        }

        const ruins = village.buildings.filter((b) => b.alive && b.isRuin && !b.built);
        const sites = village.buildings.filter((b) => b.alive && !b.built && !b.isRuin);
        const damaged = village.buildings.filter((b) => b.alive && b.built && b.hp < b.maxHp);
        const hasBuildWork = ruins.length > 0 || sites.length > 0 || damaged.length > 0;

        if (hasBuildWork) {
          const isBuildTarget =
            this.workTarget &&
            this.workTarget.entityType !== "resource" &&
            this.workTarget.alive &&
            (!this.workTarget.built || this.workTarget.hp < this.workTarget.maxHp) &&
            (ruins.length === 0 || this.workTarget.isRuin);
          if (!isBuildTarget) {
            this.workTarget =
              ruins.length > 0
                ? this.findNearest(ruins)
                : sites.length > 0
                  ? this.findNearest(sites)
                  : this.findNearest(damaged);
            this.workTick = 0;
          }
          if (this.workTarget) {
            const site = this.workTarget;
            const bx = site.x + (this.x < site.x ? -44 : 44);
            const by = site.y + 8;
            if (Math.hypot(bx - this.x, by - this.y) > 16) {
              this.moveStep(bx, by, this.speed * 1.2, dt, island);
            } else {
              this.isMoving = false;
              this.updateFacing(site.x - this.x);
              this.workTick += workDt;
              if (this.workTick >= 0.45) {
                this.workTick = 0;
                const done = !site.built
                  ? site.addBuildWork(particles, sfx, onBuildingComplete, village)
                  : site.repair(22, particles, sfx);
                if (done) {
                  this.workTarget = null;
                  this.showEmote("★", "#9ef5c8", 1.8);
                }
              }
            }
            return;
          }
        } else {
          // Smart Fallback: Thợ Xây không có công trình -> tự đi thu hoạch Lúa hoặc chặt Gỗ gần nhất
          const validRes =
            this.workTarget &&
            this.workTarget.entityType === "resource" &&
            this.workTarget.alive &&
            !this.workTarget.isHeld &&
            !this.workTarget.isAirborne &&
            ((this.workTarget.kind === "grain" && this.workTarget.growScale >= 0.85) ||
              (this.workTarget.kind === "tree" && this.workTarget.growScale >= 0.8));
          if (!validRes) {
            const gatherables = resources.filter(
              (r) =>
                r.alive &&
                !r.isHeld &&
                !r.isAirborne &&
                ((r.kind === "grain" && r.growScale >= 0.85) || (r.kind === "tree" && r.growScale >= 0.8))
            );
            this.workTarget = this.findNearest(gatherables);
            this.workTick = 0;
          }
          if (this.workTarget) {
            const res = this.workTarget;
            const dist = Math.hypot(res.x - this.x, res.y - this.y);
            const reach = res.kind === "tree" ? 34 : 28;
            if (dist > reach) {
              this.moveStep(res.x, res.y, this.speed * 1.12, dt, island);
            } else {
              this.isMoving = false;
              this.updateFacing(res.x - this.x);
              this.workTick += workDt;
              if (res.kind === "grain") {
                if (this.workTick >= 1.1) {
                  this.workTick = 0;
                  res.shakeTimer = 0.2;
                  res.growScale = 0.25;
                  res.harvestRegrow = true;
                  this.carrying = "grain";
                  this.workTarget = null;
                  this.showEmote("🌾", "#ffe27a", 1.1);
                }
              } else if (this.workTick >= 0.5) {
                this.workTick = 0;
                res.chopHp -= 1;
                res.shakeTimer = 0.18;
                if (sfx) sfx.chop();
                if (res.chopHp <= 0) {
                  res.alive = false;
                  this.workTarget = null;
                  this.carrying = "wood";
                  this.showEmote("🪵", "#d9a466", 1.1);
                }
              }
            }
            return;
          }
        }
      }

      /* -------------------- DÂN THƯỜNG / RẢNH RỖI: TỰ PHỤ TÁI THIẾT NHÀ ĐỔ NÁT HOẶC ĐI DẠO -------------------- */
      if (!this.isChild && !this.profession && village && Array.isArray(village.buildings)) {
        const ruins = village.buildings.filter((b) => b && b.alive && b.isRuin && !b.built);
        if (ruins.length > 0) {
          const validRuin = this.workTarget && this.workTarget.alive && this.workTarget.isRuin && !this.workTarget.built;
          if (!validRuin) {
            this.workTarget = this.findNearest(ruins);
            this.workTick = 0;
          }
          if (this.workTarget) {
            const site = this.workTarget;
            const bx = site.x + (this.x < site.x ? -44 : 44);
            const by = site.y + 8;
            if (Math.hypot(bx - this.x, by - this.y) > 16) {
              this.moveStep(bx, by, this.speed * 1.12, dt, island);
            } else {
              this.isMoving = false;
              this.updateFacing(site.x - this.x);
              this.workTick += workDt;
              if (this.workTick >= 0.55) {
                this.workTick = 0;
                const done = site.addBuildWork(particles, sfx, onBuildingComplete, village);
                if (done) {
                  this.workTarget = null;
                  this.showEmote("★", "#9ef5c8", 1.6);
                }
              }
            }
            return;
          }
        }
      }

      // Sinh hoạt Ban Đêm quanh lửa trại ở rìa quảng trường Đền Thờ khi yên bình (nightFactor > 0.45)
      const sunState = ctxObj.sunState || null;
      const hasActiveRaid = enemies.some((e) => e && e.alive && !e.isDuelBoss);
      if (sunState && sunState.nightFactor > 0.45 && !hasActiveRaid && village && village.altar) {
        const fireX = village.altar.x + 88;
        const fireY = village.altar.y + 52;
        const seed = this.windPhase || 0.7;
        const seatAng = (seed * 5.7) % (Math.PI * 2);
        const seatR = 32 + Math.abs(Math.sin(seed * 11.3)) * 22;
        const gx = fireX + Math.cos(seatAng) * seatR;
        const gy = fireY + Math.sin(seatAng) * seatR * 0.65;
        if (Math.hypot(gx - this.x, gy - this.y) > 14) {
          this.moveStep(gx, gy, this.speed * 0.94, dt, island);
        } else {
          this.isMoving = false;
          this.updateFacing(fireX - this.x);
          if (!this.emote && Math.random() < dt * 0.14) {
            this.showEmote(Math.random() < 0.55 ? "🔥" : "✨", "#ffbe6b", 1.8);
          }
        }
        return;
      }

      if (this.state === "IDLE") {
        this.isMoving = false;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          const pt = island.getRandomWalkablePoint(village.buildings, village.altar);
          this.target = pt;
          this.state = "WALK";
        }
      } else if (this.state === "WALK" && this.target) {
        if (this.moveStep(this.target.x, this.target.y, this.speed, dt, island)) {
          this.target = null;
          this.state = "IDLE";
          this.stateTimer = 1.4 + Math.random() * 2.4;
        }
      }
    }

    render(ctx, assets, showDebug = false) {
      if (!this.alive || this.inHouse) return;

      // Dấu ấn Nhân Quả (Tín Đồ Hữu Duyên: vòng vàng dịu; Oán Ngầm: vòng tím tro mờ)
      if ((this.devotedMark || this.resentfulMark) && !this.isHeld && this.workBoostTimer <= 0) {
        ctx.save();
        ctx.strokeStyle = this.devotedMark ? "rgba(255, 226, 122, 0.55)" : "rgba(180, 110, 130, 0.42)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y), 10, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Vòng tăng tốc lao động khi được Sói Thiện cổ vũ hoặc Sói Ác thúc giục
      if (this.workBoostTimer > 0 && !this.isHeld) {
        ctx.save();
        ctx.strokeStyle = this.workBoostKind === "fear" ? "rgba(255, 104, 56, 0.78)" : "rgba(142, 247, 200, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y), 11, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      super.render(ctx, assets, showDebug);

      // 0. Huy hiệu em bé đang lớn
      if (this.isChild) {
        const bob = Math.sin(this.animTime * 5) * 1.4;
        const cx = Math.round(this.x);
        const cy = Math.round(this.y - this.z - this.drawHeight - 8 + bob);
        ctx.save();
        ctx.fillStyle = "rgba(14, 22, 20, 0.85)";
        ctx.fillRect(cx - 7, cy - 6, 14, 12);
        ctx.strokeStyle = "#ffe27a";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 7, cy - 6, 14, 12);
        ctx.font = '700 10px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffe27a";
        ctx.fillText("★", cx, cy);
        ctx.restore();
      }

      // 1. Biểu tượng nghề nghiệp Pixel Art nhỏ trên đầu dân làng (Rìu / Lúa / Sao / Búa / Cuốc)
      if (!this.isChild && this.profession && this.villageSprites) {
        const icon = this.villageSprites[`icon_${this.profession}`];
        const info = PROFESSION_INFO[this.profession];
        if (icon && info) {
          const bob = Math.sin(this.animTime * 4.5) * 1.4;
          const ix = Math.round(this.x);
          const iy = Math.round(this.y - this.z - this.drawHeight - 10 + bob);

          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.fillStyle = "rgba(10, 18, 22, 0.85)";
          ctx.fillRect(ix - 7, iy - 7, 14, 14);
          ctx.strokeStyle = this.discipleLockTimer > 0 ? "#ffe27a" : info.color;
          ctx.lineWidth = this.discipleLockTimer > 0 ? 1.8 : 1;
          ctx.strokeRect(ix - 7, iy - 7, 14, 14);
          ctx.drawImage(icon.canvas, ix - 6, iy - 6, 12, 12);
          ctx.restore();
        }
      }

      // 2. Biểu tượng cảm xúc tạm thời
      if (this.emote) {
        const bob = Math.sin(this.animTime * 6) * 1.6;
        const ex = Math.round(this.x);
        const offsetTop = this.profession ? 26 : 10;
        const ey = Math.round(this.y - this.z - this.drawHeight - offsetTop + bob);

        ctx.save();
        ctx.fillStyle = "rgba(15, 22, 20, 0.86)";
        ctx.fillRect(ex - 9, ey - 8, 18, 15);
        ctx.strokeStyle = this.emote.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(ex - 9, ey - 8, 18, 15);
        ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = this.emote.color;
        ctx.fillText(this.emote.symbol, ex, ey - 1);
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * 4. LỚP TÀI NGUYÊN NHẶT/NÉM ĐƯỢC (NGŨ CỐC, ĐÁ, CÂY = 3x NGƯỜI DÂN)
   * ========================================================================== */
  const RESOURCE_CONFIG = {
    grain: { name: "Ngũ cốc", drawHeight: 19, pickRadius: 18, pickable: true, restitution: 0.45, shadowScale: 0.46 },
    rock: { name: "Đá cuội", drawHeight: 16, pickRadius: 18, pickable: true, restitution: 0.55, shadowScale: 0.48 },
    tree: { name: "Cây cổ thụ", drawHeight: 60, pickRadius: 26, pickable: true, restitution: 0.35, shadowScale: 0.38 },
    ore: { name: "Vỉa Quặng Đá", drawHeight: 44, pickRadius: 26, pickable: false, restitution: 0.3, shadowScale: 0.48 },
    sea_meat: { name: "Thịt Hải Quái", drawHeight: 22, pickRadius: 20, pickable: true, restitution: 0.42, shadowScale: 0.48 },
    kraken_meat: { name: "Thịt Kraken Phát Sáng", drawHeight: 24, pickRadius: 22, pickable: true, restitution: 0.4, shadowScale: 0.5 },
    feast: { name: "Mâm Lễ Vật", drawHeight: 24, pickRadius: 22, pickable: true, restitution: 0.35, shadowScale: 0.5 },
    treasure: { name: "Rương Kho Báu Biển", drawHeight: 28, pickRadius: 28, pickable: false, restitution: 0.3, shadowScale: 0.52 },
  };

  class Resource extends Entity {
    constructor(opts) {
      const cfg = RESOURCE_CONFIG[opts.kind] || RESOURCE_CONFIG.grain;
      const heightVar = opts.kind === "tree" ? Math.round((Math.random() - 0.5) * 14) : 0;
      super({
        id: opts.id,
        name: cfg.name,
        x: opts.x,
        y: opts.y,
        drawHeight: cfg.drawHeight + heightVar,
        pickable: cfg.pickable ?? true,
        pickRadius: cfg.pickRadius,
        restitution: cfg.restitution,
        shadowScale: cfg.shadowScale,
        customSprite: opts.sprites[opts.kind],
        growScale: opts.growScale ?? 1,
      });

      this.entityType = "resource";
      this.kind = opts.kind;
      this.sprites = opts.sprites;
      this.chopHp = opts.kind === "tree" ? 4 : 1;
      // Biến thể dáng cây tự nhiên: 0 = Sồi Cổ Thụ, 1 = Thông Linh Khí
      this.treeVariant = opts.kind === "tree" ? (Math.random() < 0.54 ? 0 : 1) : 0;
      this.evilBlend = 0;
      this.windPhase = Math.random() * Math.PI * 2;
    }

    update(dt, island, evilRatio, particles, sfx, onSplashInSea, seasonRegrowMult = 1) {
      if (!this.alive) return;
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.growScale < 1) {
        if (this.kind === "grain" && this.harvestRegrow) {
          const regrowMult = Number.isFinite(seasonRegrowMult) && seasonRegrowMult > 0 ? seasonRegrowMult : 1;
          this.growScale = Math.min(1, this.growScale + dt * 0.056 * regrowMult);
          if (this.growScale >= 1) this.harvestRegrow = false;
        } else {
          this.growScale = Math.min(1, this.growScale + dt * 1.45);
        }
      }

      this.evilBlend = Math.max(0, Math.min(1, evilRatio || 0));
      if (this.kind === "tree") {
        this.customSprite = evilRatio > 0.5 ? this.sprites.tree_evil : this.sprites.tree;
      } else if (this.kind === "ore") {
        this.customSprite = evilRatio > 0.5 ? this.sprites.ore_evil : this.sprites.ore;
      }

      if (this.updateZPhysics(dt, island, particles, sfx, onSplashInSea)) {
        return;
      }
      this.animTime += dt;
    }

    render(ctx, assets, showDebug = false, sunState = null) {
      if (!this.alive) return;

      const hiKey =
        this.kind === "tree"
          ? this.treeVariant === 0
            ? "island_tree_oak"
            : "island_tree_pine"
          : this.kind === "ore"
          ? "island_ore_crystal"
          : null;

      const hiGood = hiKey && assets && assets.get(hiKey);
      const hiEvil = hiKey && assets && assets.get(`${hiKey}_evil`);

      if (!hiGood) {
        // Ngũ cốc & Đá cuội: thêm đung đưa nhẹ theo sóng gió cho lúa
        if (this.kind === "grain" && !this.isHeld && !this.isAirborne) {
          const sprite = this.getRenderSprite(assets);
          if (sprite) {
            const { canvas, bbox } = sprite;
            const aspect = bbox.w / bbox.h;
            const drawH = Math.max(4, Math.round(this.drawHeight * this.growScale));
            const drawW = Math.max(4, Math.round(drawH * aspect));
            const sway = Math.sin(this.animTime * 3.1 + this.x * 0.035 + this.windPhase) * 0.07;
            ctx.save();
            ctx.fillStyle = "rgba(9, 18, 16, 0.28)";
            ctx.beginPath();
            ctx.ellipse(Math.round(this.x + 3), Math.round(this.y), Math.round(drawW * 0.44), 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.translate(Math.round(this.x), Math.round(this.y - this.z));
            ctx.rotate(sway);
            ctx.drawImage(canvas, bbox.x, bbox.y, bbox.w, bbox.h, Math.round(-drawW / 2), -drawH, drawW, drawH);
            ctx.restore();
            return;
          }
        }
        // Rương Kho Báu, Mâm Lễ Vật, Thịt Hải Quái & Thịt Kraken Phát Sáng: hào quang lấp lánh
        if (
          this.kind === "treasure" ||
          this.kind === "feast" ||
          this.kind === "sea_meat" ||
          this.kind === "kraken_meat"
        ) {
          const pulse = 0.5 + Math.sin(this.animTime * 4.5 + this.windPhase) * 0.5;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const auraR = this.kind === "treasure" ? 30 + pulse * 8 : this.kind === "kraken_meat" ? 28 + pulse * 7 : 22 + pulse * 5;
          const g = ctx.createRadialGradient(
            Math.round(this.x),
            Math.round(this.y - this.z - 10),
            3,
            Math.round(this.x),
            Math.round(this.y - this.z - 10),
            auraR
          );
          if (this.kind === "treasure") {
            g.addColorStop(0, `rgba(255, 232, 122, ${(0.45 + pulse * 0.25).toFixed(2)})`);
            g.addColorStop(0.6, `rgba(102, 242, 255, ${(0.22 + pulse * 0.14).toFixed(2)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
          } else if (this.kind === "kraken_meat") {
            g.addColorStop(0, `rgba(255, 230, 122, ${(0.52 + pulse * 0.24).toFixed(2)})`);
            g.addColorStop(0.52, `rgba(62, 245, 216, ${(0.36 + pulse * 0.2).toFixed(2)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
          } else if (this.kind === "feast") {
            g.addColorStop(0, `rgba(255, 214, 102, ${(0.42 + pulse * 0.2).toFixed(2)})`);
            g.addColorStop(1, "rgba(255, 160, 64, 0)");
          } else {
            g.addColorStop(0, `rgba(255, 118, 98, ${(0.3 + pulse * 0.15).toFixed(2)})`);
            g.addColorStop(1, "rgba(255, 70, 58, 0)");
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(Math.round(this.x), Math.round(this.y - this.z - 10), auraR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        super.render(ctx, assets, showDebug);
        if (this.kind === "treasure") {
          ctx.save();
          ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffe885";
          ctx.fillText("🏺 LỘC BIỂN", Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 7));
          ctx.restore();
        } else if (this.kind === "kraken_meat") {
          ctx.save();
          ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(8, 20, 26, 0.9)";
          ctx.lineWidth = 2.5;
          const lbl = "✨ THỊT KRAKEN";
          ctx.strokeText(lbl, Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 7));
          ctx.fillStyle = "#62ffe4";
          ctx.fillText(lbl, Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 7));
          ctx.restore();
        }
        return;
      }

      const aspect = hiGood.bbox.w / Math.max(1, hiGood.bbox.h);
      const drawH = Math.max(6, Math.round(this.drawHeight * this.growScale));
      const drawW = Math.max(6, Math.round(drawH * aspect));

      const shDx = sunState ? sunState.shadowDx : 11;
      const shDy = sunState ? sunState.shadowDy : 4;
      const shAlpha = (sunState ? sunState.shadowAlpha : 0.34) * (1 - Math.min(0.6, this.z / 140));
      const nightF = sunState ? sunState.nightFactor : 0;

      // 1. Bóng đổ nghiêng theo hướng mặt trời
      ctx.save();
      ctx.fillStyle = `rgba(8, 16, 16, ${Math.max(0.08, shAlpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(
        Math.round(this.x + shDx * (this.kind === "tree" ? 0.45 : 0.32)),
        Math.round(this.y + shDy * 0.32),
        Math.max(8, Math.round(drawW * this.shadowScale)),
        Math.max(4, Math.round(drawW * this.shadowScale * 0.4)),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // 2. Vẽ Cây Cổ Thụ / Thông Linh Khí / Vỉa Quặng Pha Lê Hi-Bit + Đung đưa gió nhẹ
      const shakeX = this.shakeTimer > 0 ? Math.sin(this.animTime * 55) * 3 : 0;
      let sway = 0;
      if (this.isHeld) sway = Math.sin(this.animTime * 12) * 0.14;
      else if (this.isAirborne) sway = Math.max(-0.45, Math.min(0.45, this.vx * 0.0012));
      else if (this.kind === "tree") sway = Math.sin(this.animTime * 1.9 + this.x * 0.025 + this.windPhase) * 0.026;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.translate(Math.round(this.x + shakeX), Math.round(this.y - this.z));
      if (sway !== 0) ctx.rotate(sway);

      const dx = Math.round(-drawW / 2);
      const dy = Math.round(-drawH + (this.kind === "tree" ? 5 : 4));
      const eb = this.evilBlend;
      if (!hiEvil || eb <= 0.02) {
        ctx.drawImage(hiGood.canvas, hiGood.bbox.x, hiGood.bbox.y, hiGood.bbox.w, hiGood.bbox.h, dx, dy, drawW, drawH);
      } else if (eb >= 0.98) {
        ctx.drawImage(hiEvil.canvas, hiEvil.bbox.x, hiEvil.bbox.y, hiEvil.bbox.w, hiEvil.bbox.h, dx, dy, drawW, drawH);
      } else {
        ctx.drawImage(hiGood.canvas, hiGood.bbox.x, hiGood.bbox.y, hiGood.bbox.w, hiGood.bbox.h, dx, dy, drawW, drawH);
        ctx.globalAlpha = eb;
        ctx.drawImage(hiEvil.canvas, hiEvil.bbox.x, hiEvil.bbox.y, hiEvil.bbox.w, hiEvil.bbox.h, dx, dy, drawW, drawH);
      }
      ctx.restore();

      // Ánh sáng lấp lánh dịu trên tinh thể quặng vào ban đêm / hoàng hôn
      if (this.kind === "ore" && nightF > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(Math.round(this.x), Math.round(this.y - 18), 2, Math.round(this.x), Math.round(this.y - 18), 22);
        if (eb > 0.5) {
          g.addColorStop(0, `rgba(255, 118, 48, ${(nightF * 0.42).toFixed(2)})`);
          g.addColorStop(1, "rgba(255, 70, 28, 0)");
        } else {
          g.addColorStop(0, `rgba(118, 244, 255, ${(nightF * 0.42).toFixed(2)})`);
          g.addColorStop(1, "rgba(118, 244, 255, 0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(Math.round(this.x), Math.round(this.y - 18), 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.createResourceSprites = createResourceSprites;
  global.BW2.Entity = Entity;
  global.BW2.Villager = Villager;
  global.BW2.Resource = Resource;
})(window);

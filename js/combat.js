/**
 * js/combat.js
 * Hệ thống Quái Vật Xâm Lăng (Wave Raids) & Chiến Đấu Thần Thú (Gói 2):
 * - 3 loại quái Pixel Art giữ đúng chuẩn tỉ lệ so với Dân làng (16px) & Cự Thú Sói (240px):
 *     1. raider (Yêu Tinh Hải Tặc, 24px): nhanh, tấn công dân/lúa, CÓ THỂ NHẶT NÉM RA BIỂN (+12 Mana, 0 phạt Ác!)
 *     2. brute  (Chiến Binh Cua Đá, 46px): giáp dày, không thể nhặt, chuyên húc phá công trình
 *     3. boss   (Hải Quái Cự Thú, 168px): xuất hiện ở Đợt 3, 6, 9..., đối đầu trực diện với Sói Thần!
 * - Projectile: Mũi tên ánh sáng từ Tháp Canh (Gói 3).
 * - WaveManager: Đếm ngược đợt quái, cảnh báo bãi đổ bộ 8s, nút Gọi Đợt sớm (+15 Mana) & thưởng đẩy lùi đợt.
 */
(function (global) {
  "use strict";

  const { createOffscreen, Entity } = global.BW2;

  function makePixelSprite(w, h, drawFn) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return { canvas: c, width: w, height: h, bbox: { x: 0, y: 0, w, h } };
  }

  /* ==========================================================================
   * 1. BỘ SPRITE PIXEL ART 3 LOẠI QUÁI XÂM LĂNG
   * ========================================================================== */
  function createEnemySprites() {
    const s = {};

    // 1. Yêu Tinh Hải Tặc (18x20 -> vẽ 24px)
    s.raider = makePixelSprite(18, 20, (ctx) => {
      // Chân & ủng hải tặc
      ctx.fillStyle = "#261b18";
      ctx.fillRect(5, 16, 3, 4);
      ctx.fillRect(10, 16, 3, 4);
      // Thân áo giáp da tối & đai đỏ
      ctx.fillStyle = "#3b2c2a";
      ctx.fillRect(4, 9, 10, 8);
      ctx.fillStyle = "#b83528";
      ctx.fillRect(4, 13, 10, 2);
      ctx.fillStyle = "#e0b34c";
      ctx.fillRect(8, 13, 2, 2);
      // Đầu yêu tinh xanh rêu + tai nhọn
      ctx.fillStyle = "#4d8a55";
      ctx.fillRect(5, 4, 8, 6);
      ctx.fillRect(3, 5, 2, 2);
      ctx.fillRect(13, 5, 2, 2);
      // Khăn hải tặc đỏ buộc đầu
      ctx.fillStyle = "#c93228";
      ctx.fillRect(4, 2, 10, 3);
      ctx.fillRect(13, 3, 3, 2);
      ctx.fillStyle = "#ff6852";
      ctx.fillRect(5, 2, 6, 1);
      // Mắt vàng hung hăng
      ctx.fillStyle = "#ffe552";
      ctx.fillRect(7, 6, 2, 2);
      ctx.fillRect(11, 6, 2, 2);
      // Dao cong hải tặc cầm tay phải
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(13, 11, 2, 3);
      ctx.fillStyle = "#d9e6eb";
      ctx.fillRect(14, 7, 2, 5);
      ctx.fillRect(15, 5, 2, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(15, 6, 1, 3);
    });

    // 2. Chiến Binh Cua Đá / Phá Thành (30x34 -> vẽ 46px)
    s.brute = makePixelSprite(30, 34, (ctx) => {
      // Chân trụ đá dày
      ctx.fillStyle = "#2b2f38";
      ctx.fillRect(6, 26, 6, 8);
      ctx.fillRect(18, 26, 6, 8);
      ctx.fillStyle = "#495261";
      ctx.fillRect(7, 26, 4, 6);
      ctx.fillRect(19, 26, 4, 6);
      // Thân mai đá bọc giáp gai tím-xám
      ctx.fillStyle = "#373e4a";
      ctx.fillRect(5, 11, 20, 16);
      ctx.fillStyle = "#596475";
      ctx.fillRect(7, 12, 16, 13);
      ctx.fillStyle = "#7a899e";
      ctx.fillRect(8, 12, 10, 4);
      // Gai giáp trên vai
      ctx.fillStyle = "#8a3642";
      ctx.fillRect(4, 8, 5, 5);
      ctx.fillRect(21, 8, 5, 5);
      ctx.fillStyle = "#cf4c5c";
      ctx.fillRect(5, 6, 3, 3);
      ctx.fillRect(22, 6, 3, 3);
      // Lõi năng lượng bóng tối giữa ngực
      ctx.fillStyle = "#a32bff";
      ctx.fillRect(12, 17, 6, 5);
      ctx.fillStyle = "#e6b8ff";
      ctx.fillRect(14, 18, 2, 3);
      // Đầu mũ giáp sừng & mắt đỏ rực
      ctx.fillStyle = "#2f3440";
      ctx.fillRect(10, 5, 10, 7);
      ctx.fillStyle = "#ff4030";
      ctx.fillRect(12, 8, 2, 2);
      ctx.fillRect(17, 8, 2, 2);
      // Càng đá / Chùy phá thành khổng lồ tay phải
      ctx.fillStyle = "#48515e";
      ctx.fillRect(23, 14, 6, 11);
      ctx.fillStyle = "#758496";
      ctx.fillRect(24, 15, 4, 7);
      ctx.fillStyle = "#ff5c38";
      ctx.fillRect(25, 22, 3, 3);
      // Khiên đá tay trái
      ctx.fillStyle = "#3e4654";
      ctx.fillRect(1, 14, 5, 11);
      ctx.fillStyle = "#6c7a8c";
      ctx.fillRect(2, 15, 3, 8);
    });

    // 3. Hải Quái Cự Thú / Boss Bóng Tối (68x76 -> vẽ 168px)
    s.boss = makePixelSprite(68, 76, (ctx) => {
      // Đuôi hải quái vểnh phía sau
      ctx.fillStyle = "#1f1d2e";
      ctx.fillRect(4, 42, 12, 18);
      ctx.fillRect(2, 34, 8, 12);
      ctx.fillStyle = "#4a2859";
      ctx.fillRect(5, 36, 4, 8);

      // Cặp chân cột khổng lồ với móng vuốt
      ctx.fillStyle = "#1c1b29";
      ctx.fillRect(16, 54, 14, 20);
      ctx.fillRect(38, 54, 14, 20);
      ctx.fillStyle = "#35334a";
      ctx.fillRect(18, 54, 9, 17);
      ctx.fillRect(40, 54, 9, 17);
      ctx.fillStyle = "#d9d2c5";
      ctx.fillRect(15, 71, 4, 4);
      ctx.fillRect(21, 71, 4, 4);
      ctx.fillRect(39, 71, 4, 4);
      ctx.fillRect(45, 71, 4, 4);

      // Thân cự thú bọc vỏ san hô đen & giáp vảy sâu thẳm
      ctx.fillStyle = "#201e30";
      ctx.fillRect(13, 22, 42, 35);
      ctx.fillStyle = "#34324d";
      ctx.fillRect(16, 24, 36, 30);
      ctx.fillStyle = "#4d4b6e";
      ctx.fillRect(18, 25, 24, 12);

      // Gai lưng san hô tím & ánh tà năng
      ctx.fillStyle = "#6e2658";
      ctx.fillRect(10, 14, 8, 12);
      ctx.fillRect(50, 14, 8, 12);
      ctx.fillStyle = "#c43b72";
      ctx.fillRect(12, 10, 4, 8);
      ctx.fillRect(52, 10, 4, 8);
      ctx.fillStyle = "#ff7aa8";
      ctx.fillRect(13, 10, 2, 4);
      ctx.fillRect(53, 10, 2, 4);

      // Lõi tim dung nham-hư không giữa ngực
      ctx.fillStyle = "#a82442";
      ctx.fillRect(26, 33, 16, 14);
      ctx.fillStyle = "#ff4f38";
      ctx.fillRect(28, 35, 12, 10);
      ctx.fillStyle = "#ffdf78";
      ctx.fillRect(31, 38, 6, 4);

      // Đầu Hải Quái vương miện sừng khổng lồ
      ctx.fillStyle = "#1d1b2b";
      ctx.fillRect(21, 7, 26, 18);
      ctx.fillStyle = "#3b3957";
      ctx.fillRect(23, 9, 22, 14);
      // Cặp sừng vươn cao
      ctx.fillStyle = "#8a2946";
      ctx.fillRect(17, 2, 6, 11);
      ctx.fillRect(45, 2, 6, 11);
      ctx.fillStyle = "#e85d75";
      ctx.fillRect(18, 1, 3, 6);
      ctx.fillRect(47, 1, 3, 6);
      // Đôi mắt rực lửa + hàm răng nanh
      ctx.fillStyle = "#ff3824";
      ctx.fillRect(26, 13, 5, 4);
      ctx.fillRect(37, 13, 5, 4);
      ctx.fillStyle = "#fff099";
      ctx.fillRect(28, 14, 2, 2);
      ctx.fillRect(39, 14, 2, 2);
      ctx.fillStyle = "#f2ead8";
      ctx.fillRect(26, 20, 3, 4);
      ctx.fillRect(32, 20, 4, 3);
      ctx.fillRect(39, 20, 3, 4);

      // Hai cánh tay vuốt đồ sộ
      ctx.fillStyle = "#262438";
      ctx.fillRect(4, 26, 11, 24);
      ctx.fillRect(53, 26, 11, 24);
      ctx.fillStyle = "#484569";
      ctx.fillRect(6, 28, 7, 18);
      ctx.fillRect(55, 28, 7, 18);
      // Móng vuốt phát sáng đỏ-tím
      ctx.fillStyle = "#ff5538";
      ctx.fillRect(4, 48, 4, 7);
      ctx.fillRect(9, 49, 4, 6);
      ctx.fillRect(55, 49, 4, 6);
      ctx.fillRect(60, 48, 4, 7);
    });

    // 4. Hải Quái Hàm Sắt / Quái Biển Ăn Thịt (32x28 -> vẽ 38px)
    s.devourer = makePixelSprite(32, 28, (ctx) => {
      // Đuôi cá sấu biển vảy xanh đậm
      ctx.fillStyle = "#102833";
      ctx.fillRect(1, 16, 8, 6);
      ctx.fillRect(0, 13, 4, 5);
      ctx.fillStyle = "#1d4d5e";
      ctx.fillRect(2, 17, 6, 3);
      // Thân dài vảy biển sâu & bụng sáng
      ctx.fillStyle = "#112f3d";
      ctx.fillRect(7, 11, 17, 11);
      ctx.fillStyle = "#1e5669";
      ctx.fillRect(9, 12, 13, 7);
      ctx.fillStyle = "#4d8a8f";
      ctx.fillRect(10, 18, 11, 3);
      // Gai lưng đỏ rực báo nguy hiểm
      ctx.fillStyle = "#b52838";
      ctx.fillRect(8, 7, 4, 5);
      ctx.fillRect(14, 6, 4, 6);
      ctx.fillRect(20, 8, 3, 4);
      ctx.fillStyle = "#ff5e5e";
      ctx.fillRect(9, 6, 2, 3);
      ctx.fillRect(15, 5, 2, 3);
      // Chân có màng bám cát
      ctx.fillStyle = "#0e242e";
      ctx.fillRect(9, 21, 4, 6);
      ctx.fillRect(18, 21, 4, 6);
      ctx.fillStyle = "#e6dcc8";
      ctx.fillRect(8, 25, 2, 2);
      ctx.fillRect(21, 25, 2, 2);
      // Đầu cá sấu biển há hàm sắc nhọn
      ctx.fillStyle = "#153d4d";
      ctx.fillRect(20, 8, 11, 7);
      ctx.fillRect(21, 16, 10, 5);
      ctx.fillStyle = "#26687d";
      ctx.fillRect(22, 9, 8, 4);
      // Khoang miệng đỏ thẫm & răng nanh trắng sắc
      ctx.fillStyle = "#7a1420";
      ctx.fillRect(23, 14, 8, 3);
      ctx.fillStyle = "#fff8eb";
      ctx.fillRect(24, 14, 2, 2);
      ctx.fillRect(27, 14, 2, 2);
      ctx.fillRect(29, 14, 2, 2);
      ctx.fillRect(25, 16, 2, 1);
      ctx.fillRect(28, 16, 2, 1);
      // Mắt vàng săn mồi
      ctx.fillStyle = "#ffea52";
      ctx.fillRect(23, 10, 3, 2);
      ctx.fillStyle = "#d92626";
      ctx.fillRect(24, 10, 1, 2);
    });

    return s;
  }

  /* ==========================================================================
   * 2. CẤU HÌNH QUÁI XÂM LĂNG & LỚP ENEMY (KẾ THỪA ENTITY ĐỂ NHẶT/NÉM ĐƯỢC)
   * ========================================================================== */
  const ENEMY_DEFS = {
    raider: {
      kind: "raider",
      name: "Yêu Tinh Hải Tặc",
      drawHeight: 24,
      maxHp: 46,
      atk: 8,
      speed: 62,
      attackRange: 30,
      attackCadence: 1.1,
      pickable: true,
      pickRadius: 22,
      manaReward: 8,
      shadowScale: 0.44,
    },
    brute: {
      kind: "brute",
      name: "Chiến Binh Cua Đá",
      drawHeight: 46,
      maxHp: 145,
      atk: 17,
      speed: 39,
      attackRange: 48,
      attackCadence: 1.45,
      pickable: false,
      pickRadius: 32,
      manaReward: 16,
      shadowScale: 0.48,
    },
    boss: {
      kind: "boss",
      name: "Hải Quái Cự Thú",
      drawHeight: 168,
      maxHp: 560,
      atk: 32,
      speed: 44,
      attackRange: 88,
      attackCadence: 1.75,
      pickable: false,
      pickRadius: 68,
      manaReward: 48,
      shadowScale: 0.44,
    },
    devourer: {
      kind: "devourer",
      name: "Hải Quái Ăn Thịt",
      drawHeight: 38,
      maxHp: 98,
      atk: 14,
      speed: 58,
      attackRange: 30,
      attackCadence: 1.05,
      pickable: false,
      pickRadius: 30,
      manaReward: 22,
      shadowScale: 0.48,
    },
  };

  class Enemy extends Entity {
    constructor(opts) {
      const def = ENEMY_DEFS[opts.kind] || ENEMY_DEFS.raider;
      const hpScale = opts.hpScale ?? 1;
      const scaledMaxHp = Math.round(def.maxHp * hpScale);

      super({
        id: opts.id || `enemy_${def.kind}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: def.name,
        x: opts.x,
        y: opts.y,
        speed: def.speed * (0.94 + Math.random() * 0.12),
        drawHeight: def.drawHeight,
        defaultFacing: 1,
        facing: 1,
        hopHeight: def.kind === "boss" ? 7 : def.kind === "brute" ? 4.5 : 3.5,
        bounceSpeed: def.kind === "boss" ? 6.5 : 10,
        shadowScale: def.shadowScale,
        pickable: def.pickable,
        pickRadius: def.pickRadius,
        restitution: 0.45,
        customSprite: opts.sprites[def.kind],
      });

      this.entityType = "enemy";
      this.kind = def.kind;
      this.def = def;
      this.maxHp = scaledMaxHp;
      this.hp = scaledMaxHp;
      const atkScale = opts.atkScale ?? (1 + (hpScale - 1) * 0.45);
      this.atk = Math.round(def.atk * atkScale);
      this.attackRange = def.attackRange;
      this.attackCadence = def.attackCadence;
      this.attackCooldown = 0.5 + Math.random() * 0.4;
      this.hitCount = 0;
      this.phase2Triggered = false;
      this.pendingSummons = 0;

      // Pha đổ bộ từ bờ biển lên đất liền
      this.landingTarget = opts.landingTarget || null;
      this.hasLanded = false;

      this.hitFlash = 0;
      this.stunTimer = 0;
      this.slowTimer = 0;
      this.aggroWolfTimer = 0;
      this.knockVx = 0;
      this.knockVy = 0;

      // Kỹ năng cổ ngữ có tín hiệu báo trước cho Boss Hải Quái
      this.bossSkillCooldown = def.kind === "boss" ? 7.2 : 999;
      this.bossCastState = null; // null | "tidal_slam" | "tide_call"
      this.bossCastTimer = 0;
      this.bossCastDuration = 2.15;
      this.bossSkillToggle = 0;
      this.bossShieldTimer = 0;

      // Cơ chế Hải Quái Ăn Thịt (devourer): ngoạm & ăn thịt người dân tại chỗ sau 1.8 giây nếu không chặn kịp
      this.isSeaPredator = Boolean(opts.isSeaPredator || def.kind === "devourer");
      this.devourTarget = null;
      this.devourTimer = 0;
      this.devourDuration = 1.8;
      this.devouredCount = 0;
    }

    interruptBossCast(ctx = {}) {
      if (this.kind !== "boss" || !this.bossCastState || !this.alive) return false;
      const { particles, sfx, village } = ctx;
      this.bossCastState = null;
      this.bossCastTimer = 0;
      this.bossSkillCooldown = 9.5;
      this.stunTimer = Math.max(this.stunTimer, 2.2);
      const bonusDmg = Math.max(25, Math.round(this.maxHp * 0.08));
      this.hp = Math.max(1, this.hp - bonusDmg);
      if (village) village.addMana(18);
      if (sfx) sfx.growUp();
      if (particles) {
        if (typeof particles.spawnRuneCircle === "function") {
          particles.spawnRuneCircle(this.x, this.y - 6, {
            radius: 145,
            color: "#ffe27a",
            secondary: "#7cf5ff",
            duration: 1.8,
            glyphs: 12,
            starPoints: 8,
            speed: 1.6,
          });
        }
        particles.spawnRing(this.x, this.y - 14, 155, "#ffe27a");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 28,
          `⚡ NGẮT CHIÊU BOSS! (-${bonusDmg} · +18 Mana)`,
          "#ffe880",
          25
        );
      }
      return true;
    }

    takeDamage(amount, opts = {}) {
      if (!this.alive) return false;
      const {
        particles,
        sfx,
        knockVx = 0,
        knockVy = 0,
        stunDuration = 0,
        slowDuration = 0,
        source = "wolf",
        village = null,
        onKilled = null,
      } = opts;

      // Ngắt chiêu Boss nếu trúng Sét, Thiên Thạch, Combo hoặc Tuyệt Kỹ trong lúc tụ lực cổ ngữ
      if (
        this.kind === "boss" &&
        this.bossCastState &&
        (source === "lightning" || source === "meteor" || source === "combo" || source === "wolf_ult" || stunDuration >= 1.2)
      ) {
        this.interruptBossCast({ particles, sfx, village, source });
      }

      // Ngắt pha ngoạm ăn thịt dân của Hải Quái Ăn Thịt nếu trúng Sét, Thiên Thạch, Đẩy Lùi hoặc Sói/Tháp Canh đánh mạnh
      if (
        this.kind === "devourer" &&
        this.devourTarget &&
        (source === "lightning" ||
          source === "meteor" ||
          source === "wolf" ||
          source === "wolf_ult" ||
          source === "combo" ||
          source === "rock" ||
          stunDuration > 0 ||
          Math.hypot(knockVx, knockVy) > 25)
      ) {
        const saved = this.devourTarget;
        this.devourTarget = null;
        this.devourTimer = 0;
        this.aggroWolfTimer = Math.max(this.aggroWolfTimer, 3.5);
        if (particles && saved && saved.alive) {
          particles.spawnRing(saved.x, saved.y - 6, 46, "#79f2b8");
          particles.spawnText(saved.x, saved.y - 34, "✨ CỨU KỊP DÂN!", "#8ef7c8", 19);
        }
      }

      const shieldMult = this.kind === "boss" && this.bossShieldTimer > 0 ? 0.75 : 1;
      const effAmount = Math.max(1, Math.round(amount * shieldMult));
      this.hp = Math.max(0, this.hp - effAmount);
      this.hitFlash = 0.22;
      this.shakeTimer = 0.18;

      // Boss Pha 2 (HP <= 50%): Cuồng Nộ Biển Sâu — hồi 10% HP, +20% ATK & triệu hồi 3 Yêu Tinh Hải Tặc!
      if (this.kind === "boss" && !this.phase2Triggered && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
        this.phase2Triggered = true;
        this.atk = Math.round(this.atk * 1.2);
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.1));
        this.pendingSummons += 3;
        if (sfx) sfx.warHorn();
        if (particles) {
          particles.spawnRing(this.x, this.y - 18, 175, "#38d8ff");
          particles.spawnText(this.x, this.y - this.drawHeight - 18, "🌊 BOSS CUỒNG NỘ! TRIỆU HỒI VIỆN BINH!", "#66e8ff", 27);
        }
      }
      if (stunDuration > 0) {
        const resist = this.kind === "boss" ? 0.45 : 1;
        this.stunTimer = Math.max(this.stunTimer, stunDuration * resist);
      }
      if (slowDuration > 0) {
        this.slowTimer = Math.max(this.slowTimer, slowDuration);
      }
      if (source === "wolf" || source === "combo" || source === "wolf_ult") {
        this.aggroWolfTimer = 6.5;
      }

      const kbResist = this.kind === "boss" ? 0.2 : this.kind === "brute" ? 0.5 : 1.0;
      this.knockVx += knockVx * kbResist;
      this.knockVy += knockVy * kbResist;

      if (sfx) sfx.hit(this.kind === "boss" || amount >= 28);
      if (particles) {
        particles.spawnText(
          this.x + (Math.random() - 0.5) * 18,
          this.y - this.drawHeight - 4,
          `-${Math.round(amount)}`,
          source === "tower" ? "#aef7ff" : "#ffd257",
          this.kind === "boss" ? 24 : 19
        );
        for (let i = 0; i < (this.kind === "boss" ? 10 : 5); i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 18, this.y - this.drawHeight * 0.45, {
            vx: (Math.random() - 0.5) * 120,
            vy: -30 - Math.random() * 65,
            size: this.kind === "boss" ? 5 : 4,
            color: i % 2 === 0 ? "#ff6838" : "#d99bff",
            life: 0.42,
            gravity: 210,
          });
        }
      }

      if (this.hp <= 0) {
        this.alive = false;
        if (village) village.addMana(this.def.manaReward);
        if (particles) {
          particles.spawnRing(
            this.x,
            this.y - 10,
            this.kind === "boss" ? 160 : this.kind === "brute" ? 72 : 44,
            this.kind === "boss" ? "#ffe27a" : "#c79eff"
          );
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 16,
            this.kind === "boss"
              ? `HẠ GỤC BOSS! +${this.def.manaReward} MANA`
              : `+${this.def.manaReward} Mana`,
            this.kind === "boss" ? "#ffe27a" : "#7cf5ff",
            this.kind === "boss" ? 30 : 20
          );
          const burst = this.kind === "boss" ? 28 : 12;
          for (let i = 0; i < burst; i++) {
            const ang = (Math.PI * 2 * i) / burst;
            particles.spawn(this.x, this.y - this.drawHeight * 0.4, {
              vx: Math.cos(ang) * (60 + Math.random() * 110),
              vy: Math.sin(ang) * (45 + Math.random() * 80) - 25,
              size: this.kind === "boss" ? 6 : 4,
              color: i % 2 === 0 ? "#b85cff" : "#ffe27a",
              life: 0.65,
              gravity: 160,
            });
          }
        }
        if (onKilled) onKilled(this, source);
        return true;
      }
      return false;
    }

    findTarget(creature, villagers, village, resources) {
      // 0. Hải Quái Ăn Thịt chuyên săn người dân trên khắp đảo (chỉ quay sang cắn Sói nếu Sói vừa đánh sát bên)
      if (this.kind === "devourer") {
        if (creature && !creature.isStunned() && this.aggroWolfTimer > 0) {
          const distW = Math.hypot(creature.x - this.x, creature.y - this.y);
          if (distW <= 145) {
            return { kind: "wolf", target: creature, dist: distW };
          }
        }
        let bestV = null;
        let bestVD = Infinity;
        for (const v of villagers) {
          if (!v.alive || v.isHeld || v.isAirborne || v.inHouse) continue;
          const d = Math.hypot(v.x - this.x, v.y - this.y);
          if (d < bestVD) {
            bestVD = d;
            bestV = v;
          }
        }
        if (bestV) return { kind: "villager", target: bestV, dist: bestVD };
      }

      // 1. Ưu tiên giao chiến với Sói Thần nếu Sói đang sống, không bị choáng và ở gần hoặc vừa đánh
      if (creature && !creature.isStunned()) {
        const distW = Math.hypot(creature.x - this.x, creature.y - this.y);
        const aggroDist = this.kind === "boss" ? 360 : this.aggroWolfTimer > 0 ? 320 : 185;
        if (distW <= aggroDist) {
          return { kind: "wolf", target: creature, dist: distW };
        }
      }

      const buildings = village ? village.buildings.filter((b) => b.alive) : [];

      // 2. Chiến Binh Cua Đá & Boss ưu tiên đập công trình phòng thủ/nhà
      if (this.kind === "brute" || this.kind === "boss") {
        let bestB = null;
        let bestD = Infinity;
        for (const b of buildings) {
          const d = Math.hypot(b.x - this.x, b.y - this.y);
          // Ưu tiên Tháp Canh nếu ở gần
          const score = b.type === "tower" ? d * 0.8 : d;
          if (score < bestD) {
            bestD = score;
            bestB = b;
          }
        }
        if (bestB) {
          return { kind: "building", target: bestB, dist: Math.hypot(bestB.x - this.x, bestB.y - this.y) };
        }
      }

      // 3. Yêu Tinh Hải Tặc săn dân làng gần nhất, rồi tới công trình hoặc lúa
      let bestV = null;
      let bestVD = 320;
      for (const v of villagers) {
        if (!v.alive || v.isHeld || v.isAirborne) continue;
        const d = Math.hypot(v.x - this.x, v.y - this.y);
        if (d < bestVD) {
          bestVD = d;
          bestV = v;
        }
      }
      if (bestV) return { kind: "villager", target: bestV, dist: bestVD };

      if (buildings.length > 0) {
        let bestB = null;
        let bestBD = Infinity;
        for (const b of buildings) {
          const d = Math.hypot(b.x - this.x, b.y - this.y);
          if (d < bestBD) {
            bestBD = d;
            bestB = b;
          }
        }
        if (bestB) return { kind: "building", target: bestB, dist: bestBD };
      }

      // 4. Tiến về Đền thờ Trung tâm hoặc Sói
      if (creature && !creature.isStunned()) {
        return { kind: "wolf", target: creature, dist: Math.hypot(creature.x - this.x, creature.y - this.y) };
      }
      if (village && village.altar) {
        return {
          kind: "altar",
          target: village.altar,
          dist: Math.hypot(village.altar.x - this.x, village.altar.y - this.y),
        };
      }
      return null;
    }

    update(dt, ctxObj) {
      const {
        island,
        creature,
        villagers,
        village,
        resources,
        particles,
        sfx,
        triggerShake,
        onSplashInSea,
      } = ctxObj;

      if (!this.alive) return;

      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.aggroWolfTimer > 0) this.aggroWolfTimer = Math.max(0, this.aggroWolfTimer - dt);
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.bossShieldTimer > 0) this.bossShieldTimer = Math.max(0, this.bossShieldTimer - dt);

      // Vật lý trục Z (cho phép Bàn Tay Thần nhặt & ném Yêu Tinh Hải Tặc xuống biển!)
      if (this.updateZPhysics(dt, island, particles, sfx, onSplashInSea)) {
        return;
      }

      this.animTime += dt;

      // Giật lùi khi bị đánh văng
      if (Math.hypot(this.knockVx, this.knockVy) > 12) {
        const nx = this.x + this.knockVx * dt;
        const ny = this.y + this.knockVy * dt;
        if (island.isOnLand(nx, ny)) {
          this.x = nx;
          this.y = ny;
        }
        this.knockVx *= Math.pow(0.015, dt);
        this.knockVy *= Math.pow(0.015, dt);
        this.isMoving = false;
        return;
      }

      // Choáng (do Tiếng Hú Chúc Phúc của Bạch Lang)
      if (this.stunTimer > 0) {
        this.stunTimer = Math.max(0, this.stunTimer - dt);
        this.isMoving = false;
        return;
      }

      // Pha 1: Đổ bộ từ mép biển lên đất liền
      if (!this.hasLanded) {
        if (island.isOnLand(this.x, this.y) && island.getIslandField(this.x, this.y) <= 0.87) {
          this.hasLanded = true;
        } else if (this.landingTarget) {
          const dx = this.landingTarget.x - this.x;
          const dy = this.landingTarget.y - this.y;
          const dist = Math.hypot(dx, dy) || 1;
          const spd = this.speed * 1.15;
          this.x += (dx / dist) * spd * dt;
          this.y += (dy / dist) * spd * dt;
          this.isMoving = true;
          this.updateFacing(dx);
          if (dist < 18) this.hasLanded = true;
          return;
        } else {
          this.hasLanded = true;
        }
      }

      // Pha 1.5: Nếu Hải Quái Ăn Thịt đang ngoạm dân (1.8 giây cảnh báo -> ăn thịt ngay tại chỗ!)
      if (this.kind === "devourer" && this.devourTarget) {
        const victim = this.devourTarget;
        const stillValid =
          victim &&
          victim.alive &&
          !victim.isHeld &&
          !victim.isAirborne &&
          !victim.inHouse &&
          Math.hypot(victim.x - this.x, victim.y - this.y) <= 64;
        if (!stillValid) {
          this.devourTarget = null;
          this.devourTimer = 0;
        } else {
          this.isMoving = false;
          this.updateFacing(victim.x - this.x);
          // Kéo nhẹ nạn nhân sát vào hàm để người chơi dễ nhìn thấy & nhấc cứu kịp
          victim.x += (this.x + this.facing * 12 - victim.x) * Math.min(1, dt * 4.5);
          victim.y += (this.y + 2 - victim.y) * Math.min(1, dt * 4.5);
          this.devourTimer -= dt;
          if (this.devourTimer <= 0) {
            // ĂN THỊT NGƯỜI DÂN NGAY TẠI CHỖ!
            victim.alive = false;
            victim.hp = 0;
            this.devourTarget = null;
            this.devourTimer = 0;
            this.devouredCount += 1;
            const healAmt = Math.round(this.maxHp * 0.25);
            this.hp = Math.min(this.maxHp, this.hp + healAmt);
            this.speed = Math.min(82, this.speed + 5);
            if (village) village.mana = Math.max(0, village.mana - 12);
            if (triggerShake) triggerShake(10, 0.28);
            if (sfx) sfx.hit();
            if (particles) {
              particles.spawnRing(this.x, this.y - 8, 72, "#ff3344");
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 20,
                `🩸 HẢI QUÁI ĂN THỊT ${victim.name || "DÂN LÀNG"}! (-12 Niềm Tin)`,
                "#ff5c6c",
                22
              );
              for (let i = 0; i < 16; i++) {
                const ang = (Math.PI * 2 * i) / 16;
                particles.spawn(this.x, this.y - 12, {
                  vx: Math.cos(ang) * (45 + Math.random() * 80),
                  vy: Math.sin(ang) * (35 + Math.random() * 60) - 20,
                  size: 4,
                  color: i % 2 === 0 ? "#ff3847" : "#ff9470",
                  life: 0.6,
                  gravity: 190,
                });
              }
            }
            if (typeof ctxObj.onVillagerDevoured === "function") {
              ctxObj.onVillagerDevoured(this, victim);
            }
          }
          return;
        }
      }

      // Pha 2: Truy tìm mục tiêu & Tấn công (kèm kỹ năng cổ ngữ có báo trước cho Boss)
      const chosen = this.findTarget(creature, villagers, village, resources);
      if (!chosen || !chosen.target) {
        this.isMoving = false;
        return;
      }

      // Boss Hải Quái: Tụ lực kỹ năng cổ ngữ báo trước 2.15s -> Thủy Triều Chấn / Triệu Hồi Hải Tặc
      if (this.kind === "boss" && this.hasLanded) {
        if (this.bossCastState) {
          this.isMoving = false;
          this.bossCastTimer -= dt;
          if (this.bossCastTimer <= 0) {
            const castKind = this.bossCastState;
            this.bossCastState = null;
            this.bossSkillCooldown = 8.8 + Math.random() * 2.2;
            if (castKind === "tidal_slam") {
              const slamRadius = 215;
              if (triggerShake) triggerShake(15, 0.38);
              if (sfx) sfx.thunder();
              if (particles) {
                if (typeof particles.spawnRuneCircle === "function") {
                  particles.spawnRuneCircle(this.x, this.y - 6, {
                    radius: slamRadius,
                    color: "#ff3b6b",
                    secondary: "#b85cff",
                    duration: 1.9,
                    glyphs: 12,
                    starPoints: 8,
                    speed: 1.45,
                  });
                }
                particles.spawnRing(this.x, this.y - 10, slamRadius, "#ff4275");
                particles.spawnText(this.x, this.y - this.drawHeight - 22, "🌊 THỦY TRIỀU CHẤN!", "#ff6b94", 28);
              }
              if (village && village.buildings) {
                for (const b of village.buildings) {
                  if (b.alive && Math.hypot(b.x - this.x, b.y - this.y) <= slamRadius) {
                    b.takeDamage(Math.round(this.atk * 0.85), particles, null);
                  }
                }
              }
              if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= slamRadius + 18) {
                creature.takeDamage(Math.round(this.atk * 0.8), {
                  particles,
                  sfx: null,
                  triggerShake: null,
                  attacker: this,
                });
              }
            } else {
              this.pendingSummons += 2;
              this.bossShieldTimer = 5.2;
              if (sfx) sfx.warHorn();
              if (particles) {
                if (typeof particles.spawnRuneCircle === "function") {
                  particles.spawnRuneCircle(this.x, this.y - 6, {
                    radius: 145,
                    color: "#b85cff",
                    secondary: "#66e8ff",
                    duration: 2.0,
                    glyphs: 10,
                    starPoints: 6,
                  });
                }
                particles.spawnRing(this.x, this.y - 10, 150, "#c79eff");
                particles.spawnText(this.x, this.y - this.drawHeight - 22, "🔱 TRIỆU HỒI HẢI TẶC · +GIÁP VỎ!", "#c79eff", 25);
              }
            }
          }
          return;
        }
        this.bossSkillCooldown -= dt;
        if (this.bossSkillCooldown <= 0 && chosen.dist <= 340) {
          this.bossSkillToggle = (this.bossSkillToggle + 1) % 2;
          this.bossCastState = this.bossSkillToggle === 1 ? "tidal_slam" : "tide_call";
          this.bossCastDuration = 2.15;
          this.bossCastTimer = this.bossCastDuration;
          this.isMoving = false;
          if (sfx) sfx.warHorn();
          if (particles) {
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 26,
              this.bossCastState === "tidal_slam"
                ? "⚠ BOSS TỤ LỰC THỦY TRIỀU! (Sét/Thiên Thạch để ngắt)"
                : "⚠ BOSS MỞ CỔ NGỮ TRIỆU HỒI! (Sét/Thiên Thạch để ngắt)",
              "#ff9bb8",
              21
            );
          }
          return;
        }
      }

      const t = chosen.target;
      const extraRadius = chosen.kind === "building" ? (t.solidRadius || 28) * 0.75 : chosen.kind === "wolf" ? 44 : 10;
      const reach = this.attackRange + extraRadius;
      const effSpeed = this.speed * (this.slowTimer > 0 ? 0.52 : 1);

      if (chosen.dist > reach) {
        const dx = t.x - this.x;
        const dy = t.y - this.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = this.x + (dx / dist) * effSpeed * dt;
        const ny = this.y + (dy / dist) * effSpeed * dt;
        if (island.isOnLand(nx, ny)) {
          this.x = nx;
          this.y = ny;
          this.isMoving = true;
          this.updateFacing(dx);
        } else {
          // Lệch nhẹ về tâm đảo để không mắc kẹt ở mép bờ biển
          const cx = island.centerX - this.x;
          const cy = island.centerY - this.y;
          const cd = Math.hypot(cx, cy) || 1;
          this.x += (cx / cd) * effSpeed * dt;
          this.y += (cy / cd) * effSpeed * dt;
          this.isMoving = true;
          this.updateFacing(cx);
        }
      } else {
        this.isMoving = false;
        this.updateFacing(t.x - this.x);
        if (this.attackCooldown <= 0) {
          this.attackCooldown = this.attackCadence;
          this.hitCount += 1;

          if (chosen.kind === "wolf") {
            creature.takeDamage(this.atk, { particles, sfx, triggerShake, attacker: this });
          } else if (chosen.kind === "villager") {
            if (this.kind === "devourer" && !this.devourTarget && t.alive && !t.isHeld && !t.isAirborne) {
              this.devourTarget = t;
              this.devourTimer = this.devourDuration;
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(t.x, t.y - 6, 52, "#ff3b4e");
                particles.spawnText(t.x, t.y - 36, "⚠ CỨU DÂN! HẢI QUÁI ĐANG NGOẠM!", "#ff7582", 20);
              }
            } else {
              t.takeDamage(this.atk, particles, sfx);
            }
          } else if (chosen.kind === "building") {
            t.takeDamage(this.atk, particles, sfx);
          } else if (chosen.kind === "altar" && village) {
            village.mana = Math.max(0, village.mana - 6);
            if (particles) particles.spawnText(t.x, t.y - 84, "-6 Mana!", "#ff6647", 20);
          }

          // Boss mỗi đòn thứ 3 tung Sóng Chấn Động (Shockwave) gây sát thương diện rộng!
          if (this.kind === "boss" && this.hitCount % 3 === 0) {
            if (triggerShake) triggerShake(12, 0.32);
            if (particles) {
              particles.spawnRing(this.x, this.y - 12, 165, "#c43b72");
              particles.spawnText(this.x, this.y - this.drawHeight - 16, "SÓNG CHẤN ĐỘNG!", "#ff6b94", 26);
            }
            for (const b of village.buildings) {
              if (b.alive && Math.hypot(b.x - this.x, b.y - this.y) <= 165) {
                b.takeDamage(Math.round(this.atk * 0.55), particles, null);
              }
            }
            if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= 175) {
              creature.takeDamage(Math.round(this.atk * 0.45), { particles, sfx: null, triggerShake: null, attacker: this });
            }
          }
        }
      }
    }

    render(ctx, assets, showDebug = false) {
      if (!this.alive) return;

      // Hào quang bóng tối & Vòng Cổ Ngữ Tụ Lực Báo Trước dưới chân Boss Hải Quái
      if (this.kind === "boss") {
        if (this.bossCastState) {
          const prog = Math.max(0, Math.min(1, 1 - this.bossCastTimer / Math.max(0.1, this.bossCastDuration)));
          const maxR = this.bossCastState === "tidal_slam" ? 215 : 145;
          const col = this.bossCastState === "tidal_slam" ? "#ff3b6b" : "#b85cff";
          const sec = this.bossCastState === "tidal_slam" ? "#ffe27a" : "#66e8ff";
          if (global.BW2 && typeof global.BW2.drawArcaneRuneCircle === "function") {
            global.BW2.drawArcaneRuneCircle(ctx, this.x, this.y - 4, maxR, this.animTime * 2.2, {
              alpha: 0.72 + prog * 0.25,
              color: col,
              secondary: sec,
              glyphs: 12,
              starPoints: 8,
              speed: 1.5,
            });
          }
          ctx.save();
          ctx.fillStyle = this.bossCastState === "tidal_slam"
            ? `rgba(255, 59, 107, ${(0.12 + prog * 0.22).toFixed(2)})`
            : `rgba(184, 92, 255, ${(0.12 + prog * 0.22).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(Math.round(this.x), Math.round(this.y - 4), Math.round(maxR * prog), Math.round(maxR * prog * 0.54), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const pulse = 1 + Math.sin(this.animTime * 3.6) * 0.08;
        const r = Math.round(92 * pulse);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(Math.round(this.x), Math.round(this.y - 8), 8, Math.round(this.x), Math.round(this.y - 8), r);
        g.addColorStop(0, "rgba(210, 48, 108, 0.36)");
        g.addColorStop(0.6, "rgba(116, 36, 168, 0.16)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 6), r, Math.round(r * 0.44), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      if (this.hitFlash > 0) {
        ctx.filter = "brightness(2.3) saturate(1.5)";
      }
      super.render(ctx, assets, showDebug);
      ctx.restore();

      // Vòng cảnh báo đỏ dưới chân Hải Quái Ăn Thịt khi đang ngoạm dân
      if (this.kind === "devourer" && this.devourTarget) {
        const prog = Math.max(0, Math.min(1, 1 - this.devourTimer / Math.max(0.1, this.devourDuration)));
        const rr = Math.round(34 + Math.sin(this.animTime * 16) * 5);
        ctx.save();
        ctx.strokeStyle = "rgba(255, 56, 78, 0.92)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), rr, Math.round(rr * 0.55), 0, 0, Math.PI * 2);
        ctx.stroke();

        // Thanh tiến trình ngoạm ăn thịt trên đầu
        const bw = 64;
        const bh = 7;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - this.z - this.drawHeight - 24);
        ctx.fillStyle = "rgba(18, 6, 10, 0.92)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = "#ff2e4c";
        ctx.fillRect(bx, by, Math.round(bw * prog), bh);

        ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#ff8f9b";
        ctx.fillText(`🩸 NGOẠM DÂN (${this.devourTimer.toFixed(1)}s)`, Math.round(this.x), by - 5);
        ctx.restore();
      }

      // Thanh HP trên đầu quái (luôn hiện cho Boss, Hải Quái Ăn Thịt hoặc khi bị mất máu)
      if (this.hp < this.maxHp || this.kind === "boss" || this.kind === "devourer") {
        const bw = this.kind === "boss" ? 110 : this.kind === "brute" ? 42 : this.kind === "devourer" ? 44 : 28;
        const bh = this.kind === "boss" ? 8 : 5;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - this.z - this.drawHeight - (this.kind === "boss" ? 14 : 9));
        const ratio = Math.max(0, this.hp / this.maxHp);

        ctx.save();
        ctx.fillStyle = "rgba(10, 12, 18, 0.9)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.kind === "boss" ? "#ff4275" : this.kind === "devourer" ? "#ff3b5c" : "#ff5938";
        ctx.fillRect(bx, by, Math.round(bw * ratio), bh);
        ctx.restore();
      }

      // Vòng giáp vỏ Boss khi kích hoạt Triệu Hồi Hải Tặc
      if (this.kind === "boss" && this.bossShieldTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(176, 148, 255, 0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(Math.round(this.x), Math.round(this.y - this.drawHeight * 0.48), 58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Nhãn tụ lực Boss hoặc Choáng / Làm chậm
      if (this.kind === "boss" && this.bossCastState) {
        ctx.save();
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#ff9bb8";
        const castLbl =
          this.bossCastState === "tidal_slam"
            ? `⚠ TỤ LỰC THỦY TRIỀU (${this.bossCastTimer.toFixed(1)}s)`
            : `⚠ TỤ LỰC TRIỆU HỒI (${this.bossCastTimer.toFixed(1)}s)`;
        ctx.fillText(castLbl, Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 22));
        ctx.restore();
      } else if (this.stunTimer > 0) {
        ctx.save();
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe880";
        ctx.fillText("✦ CHOÁNG", Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 16));
        ctx.restore();
      } else if (this.slowTimer > 0) {
        ctx.save();
        ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#9be8ff";
        ctx.fillText("☁ CHẬM", Math.round(this.x), Math.round(this.y - this.z - this.drawHeight - 14));
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * 3. MŨI TÊN ÁNH SÁNG TỪ THÁP CANH (PROJECTILE — GÓI 3)
   * ========================================================================== */
  class Projectile {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.target = opts.target;
      this.damage = opts.damage || 16;
      this.speed = opts.speed || 420;
      this.color = opts.color || "#7cf5ff";
      this.alive = true;
      this.trail = [];
      this.tx = opts.target ? opts.target.x : opts.x;
      this.ty = opts.target ? opts.target.y - opts.target.drawHeight * 0.45 : opts.y;
    }

    update(dt, particles, sfx, village, onEnemyKilled) {
      if (!this.alive) return false;
      if (this.target && this.target.alive) {
        this.tx = this.target.x;
        this.ty = this.target.y - this.target.z - this.target.drawHeight * 0.45;
      }

      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > 6) this.trail.shift();

      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      const step = this.speed * dt;

      if (dist <= step + 10) {
        this.alive = false;
        if (this.target && this.target.alive) {
          this.target.takeDamage(this.damage, {
            particles,
            sfx,
            source: "tower",
            village,
            onKilled: onEnemyKilled,
          });
        }
        return false;
      }

      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      return true;
    }

    render(ctx) {
      if (!this.alive) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      if (this.trail.length >= 2) {
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        this.trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 3), 6, 6);
      ctx.fillStyle = this.color;
      ctx.fillRect(Math.round(this.x - 5), Math.round(this.y - 2), 10, 4);
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 4. TRÌNH QUẢN LÝ ĐỢT XÂM LĂNG VEN BIỂN (WAVE MANAGER)
   * ========================================================================== */
  class WaveManager {
    constructor(island) {
      this.island = island;
      this.sprites = createEnemySprites();
      this.enemies = [];
      this.seaPredators = []; // Quái Biển Ăn Thịt nổi lên ngẫu nhiên ngoài đợt sóng chính
      this.predatorTimer = 54.0; // Thời gian khởi đầu an toàn trước lần đầu Hải Quái rình bờ

      this.waveNumber = 0;
      this.wavesCleared = 0;
      this.totalKilled = 0;

      // Trạng thái: "COUNTDOWN" | "WARNING" | "ACTIVE"
      this.state = "COUNTDOWN";
      this.countdown = 75.0; // Đủ thời gian phát triển làng & chuẩn bị phòng thủ
      this.warningTimer = 0;
      this.activeBeach = null;

      const cx = island.centerX;
      const cy = island.centerY;
      const rx = island.radiusX;
      const ry = island.radiusY;

      this.beaches = [
        {
          id: "south_pier",
          name: "Bến Cảng Nam",
          spawnX: cx + 18,
          spawnY: cy + ry * 1.02,
          inlandX: cx + 18,
          inlandY: cy + ry * 0.7,
        },
        {
          id: "sw_beach",
          name: "Bờ Tây Nam",
          spawnX: cx - rx * 0.68,
          spawnY: cy + ry * 0.72,
          inlandX: cx - rx * 0.44,
          inlandY: cy + ry * 0.45,
        },
        {
          id: "se_beach",
          name: "Bờ Đông Nam",
          spawnX: cx + rx * 0.68,
          spawnY: cy + ry * 0.72,
          inlandX: cx + rx * 0.44,
          inlandY: cy + ry * 0.45,
        },
        {
          id: "nw_beach",
          name: "Bờ Tây Bắc",
          spawnX: cx - rx * 0.72,
          spawnY: cy - ry * 0.62,
          inlandX: cx - rx * 0.44,
          inlandY: cy - ry * 0.36,
        },
        {
          id: "ne_beach",
          name: "Bờ Đông Bắc",
          spawnX: cx + rx * 0.72,
          spawnY: cy - ry * 0.62,
          inlandX: cx + rx * 0.44,
          inlandY: cy - ry * 0.36,
        },
      ];
    }

    getAliveEnemies() {
      const alive = [];
      for (const e of this.enemies) if (e.alive) alive.push(e);
      for (const p of this.seaPredators) if (p.alive) alive.push(p);
      return alive;
    }

    getAliveSeaPredators() {
      return this.seaPredators.filter((p) => p.alive);
    }

    getActiveBoss() {
      return this.enemies.find((e) => e.alive && e.kind === "boss") || null;
    }

    pickBeach() {
      return this.beaches[this.waveNumber % 3];
    }

    /** Thả ngẫu nhiên 1 Hải Quái Ăn Thịt trồi lên từ đại dương (ưu tiên gần Bến Thuyền nếu có!) */
    spawnSeaPredator(ctxObj = {}) {
      const { village, particles, sfx } = ctxObj;
      const docks = village
        ? village.buildings.filter((b) => b.alive && b.built && b.type === "dock")
        : [];
      let spawnX;
      let spawnY;
      let inlandX;
      let inlandY;
      let spotLabel = "Bãi Biển";

      if (docks.length > 0 && Math.random() < 0.58) {
        const dock = docks[Math.floor(Math.random() * docks.length)];
        const ang = Math.atan2(dock.y - this.island.centerY, dock.x - this.island.centerX);
        spawnX = this.island.centerX + Math.cos(ang) * this.island.radiusX * 1.03;
        spawnY = this.island.centerY + Math.sin(ang) * this.island.radiusY * 1.03;
        inlandX = dock.x - Math.cos(ang) * 45;
        inlandY = dock.y - Math.sin(ang) * 35;
        spotLabel = "Gần Bến Thuyền";
      } else {
        const beach = this.beaches[Math.floor(Math.random() * this.beaches.length)];
        const ang = Math.atan2(beach.spawnY - this.island.centerY, beach.spawnX - this.island.centerX) + (Math.random() - 0.5) * 0.35;
        spawnX = this.island.centerX + Math.cos(ang) * this.island.radiusX * 1.02;
        spawnY = this.island.centerY + Math.sin(ang) * this.island.radiusY * 1.02;
        inlandX = this.island.centerX + Math.cos(ang) * this.island.radiusX * 0.72;
        inlandY = this.island.centerY + Math.sin(ang) * this.island.radiusY * 0.72;
        spotLabel = beach.name;
      }

      const hpScale = 1 + Math.max(0, this.waveNumber) * 0.1;
      const predator = new Enemy({
        kind: "devourer",
        isSeaPredator: true,
        x: spawnX,
        y: spawnY,
        hpScale,
        atkScale: 1 + Math.max(0, this.waveNumber) * 0.06,
        sprites: this.sprites,
        landingTarget: { x: inlandX, y: inlandY },
      });
      this.seaPredators.push(predator);

      if (sfx) sfx.warHorn();
      if (particles) {
        particles.spawnRing(spawnX, spawnY, 95, "#ff3b5c");
        particles.spawnText(
          inlandX,
          inlandY - 46,
          `🦈 HẢI QUÁI ĂN THỊT LÊN BỜ (${spotLabel.toUpperCase()})!`,
          "#ff6b7c",
          25
        );
      }
      return predator;
    }

    /** Gọi đợt xâm lăng sớm để thử thách hoặc nhận thưởng +15 Mana */
    callWaveNow(village, particles, sfx) {
      if (this.state === "ACTIVE") return false;
      if (this.state === "COUNTDOWN") {
        this.waveNumber += 1;
        this.activeBeach = this.pickBeach();
        this.state = "WARNING";
        this.warningTimer = 3.5; // Cảnh báo nhanh 3.5s khi chủ động gọi đợt!
        if (village) village.addMana(15);
        if (sfx) sfx.warHorn();
        if (particles && this.activeBeach) {
          particles.spawnRing(this.activeBeach.spawnX, this.activeBeach.spawnY, 130, "#ff5c47");
          particles.spawnText(
            this.activeBeach.inlandX,
            this.activeBeach.inlandY - 40,
            `GỌI ĐỢT ${this.waveNumber} SỚM! (+15 MANA)`,
            "#ffe27a",
            28
          );
        }
        return true;
      }
      if (this.state === "WARNING") {
        this.warningTimer = 0.05;
        return true;
      }
      return false;
    }

    spawnWaveEnemies(particles, sfx) {
      const w = this.waveNumber;
      const beach = this.activeBeach || this.beaches[0];
      const lateWave = Math.max(0, w - 3);
      const hpScale = 1 + (w - 1) * 0.16 + lateWave * 0.08;
      const atkScale = 1 + (w - 1) * 0.06 + lateWave * 0.1;
      const isBossWave = w % 3 === 0;

      const roster = [];
      if (w === 1) {
        for (let i = 0; i < 4; i++) roster.push("raider");
      } else if (w === 2) {
        for (let i = 0; i < 4; i++) roster.push("raider");
        for (let i = 0; i < 2; i++) roster.push("brute");
      } else if (isBossWave) {
        roster.push("boss");
        for (let i = 0; i < Math.min(5, 2 + Math.floor(w / 3)); i++) roster.push("raider");
        for (let i = 0; i < Math.min(3, Math.floor(w / 3)); i++) roster.push("brute");
      } else {
        for (let i = 0; i < Math.min(7, 3 + w); i++) roster.push("raider");
        for (let i = 0; i < Math.min(4, 1 + Math.floor(w / 2)); i++) roster.push("brute");
      }

      roster.forEach((kind, idx) => {
        const spreadAngle = (idx - (roster.length - 1) / 2) * 0.28;
        const sx = beach.spawnX + Math.sin(spreadAngle) * 78 + (Math.random() - 0.5) * 26;
        const sy = beach.spawnY + Math.cos(spreadAngle) * 18 + (Math.random() - 0.5) * 16;
        const enemy = new Enemy({
          kind,
          x: sx,
          y: sy,
          hpScale,
          atkScale,
          sprites: this.sprites,
          landingTarget: {
            x: beach.inlandX + (Math.random() - 0.5) * 90,
            y: beach.inlandY + (Math.random() - 0.5) * 55,
          },
        });
        this.enemies.push(enemy);
      });

      this.state = "ACTIVE";
      if (sfx) sfx.warHorn();
      if (particles) {
        particles.spawnRing(beach.spawnX, beach.spawnY, isBossWave ? 200 : 130, isBossWave ? "#ff3b6b" : "#ff6838");
        particles.spawnText(
          beach.inlandX,
          beach.inlandY - 56,
          isBossWave
            ? `⚠ ĐỢT ${w}: BOSS HẢI QUÁI CỰ THÚ ĐỔ BỘ!`
            : `⚠ ĐỢT ${w} ĐỔ BỘ TẠI ${beach.name.toUpperCase()}!`,
          isBossWave ? "#ff5c8a" : "#ff7c52",
          isBossWave ? 30 : 26
        );
      }
    }

    /** Thả nhanh 1 Yêu Tinh Hải Tặc trinh sát cho sự kiện Sương Mù Hải Tặc */
    spawnSingleRaider(particles) {
      const beach = this.beach || this.beaches[Math.floor(Math.random() * this.beaches.length)];
      if (!beach) return null;
      const sx = beach.spawnX + (Math.random() - 0.5) * 90;
      const sy = beach.spawnY + (Math.random() - 0.5) * 30;
      const enemy = new Enemy({
        kind: "raider",
        x: sx,
        y: sy,
        hpScale: 1 + Math.max(0, this.waveNumber - 1) * 0.12,
        atkScale: 1 + Math.max(0, this.waveNumber - 1) * 0.08,
        sprites: this.sprites,
        landingTarget: {
          x: beach.inlandX + (Math.random() - 0.5) * 80,
          y: beach.inlandY + (Math.random() - 0.5) * 50,
        },
      });
      this.enemies.push(enemy);
      if (particles) particles.spawnRing(sx, sy, 68, "#ff7c52");
      return enemy;
    }

    update(dt, ctxObj) {
      const { village, creature, villagers, particles, sfx, onWaveCleared } = ctxObj;

      // Cập nhật Hải Quái Ăn Thịt ngẫu nhiên ven biển (độc lập với đợt sóng chính)
      for (const p of this.seaPredators) {
        if (p.alive) p.update(dt, ctxObj);
      }
      const prevPredLen = this.seaPredators.length;
      this.seaPredators = this.seaPredators.filter((p) => p.alive);
      if (this.seaPredators.length < prevPredLen) {
        this.totalKilled += prevPredLen - this.seaPredators.length;
      }

      // Sinh Hải Quái Ăn Thịt ngẫu nhiên khi không có Boss đang hoạt động và có đủ dân làng
      const hasActiveBoss = Boolean(this.getActiveBoss());
      const aliveVillagers = villagers ? villagers.filter((v) => v.alive && !v.inHouse).length : 0;
      const dockCount = village ? village.buildings.filter((b) => b.alive && b.built && b.type === "dock").length : 0;
      if (!hasActiveBoss && aliveVillagers >= 2 && this.seaPredators.length < (dockCount >= 2 ? 2 : 1)) {
        // Bến Thuyền tạo mùi cá nên rút ngắn nhẹ chu kỳ Hải Quái rình bờ
        const rateMult = 1 + Math.min(0.45, dockCount * 0.16);
        this.predatorTimer -= dt * rateMult;
        if (this.predatorTimer <= 0) {
          this.spawnSeaPredator(ctxObj);
          this.predatorTimer = 50 + Math.random() * 28;
        }
      }

      if (this.state === "COUNTDOWN") {
        this.countdown -= dt;
        if (this.countdown <= 0) {
          this.waveNumber += 1;
          this.activeBeach = this.pickBeach();
          this.state = "WARNING";
          this.warningTimer = 8.0;
          if (sfx) sfx.warHorn();
          if (particles && this.activeBeach) {
            particles.spawnText(
              this.activeBeach.inlandX,
              this.activeBeach.inlandY - 46,
              `CẢNH BÁO! QUÁI SẮP ĐỔ BỘ ${this.activeBeach.name.toUpperCase()}!`,
              "#ff8c52",
              26
            );
          }
        }
      } else if (this.state === "WARNING") {
        this.warningTimer -= dt;
        if (this.warningTimer <= 0) {
          this.spawnWaveEnemies(particles, sfx);
        }
      } else if (this.state === "ACTIVE") {
        const spawnedExtras = [];
        for (const e of this.enemies) {
          if (e.alive) {
            e.update(dt, ctxObj);
            if (e.kind === "boss" && e.pendingSummons > 0) {
              const count = e.pendingSummons;
              e.pendingSummons = 0;
              const lateWave = Math.max(0, this.waveNumber - 3);
              const hpScale = 1 + (this.waveNumber - 1) * 0.14 + lateWave * 0.06;
              for (let k = 0; k < count; k++) {
                const ang = (Math.PI * 2 * k) / count;
                const rx = e.x + Math.cos(ang) * 76;
                const ry = e.y + Math.sin(ang) * 48;
                const minion = new Enemy({
                  kind: "raider",
                  x: rx,
                  y: ry,
                  hpScale,
                  sprites: this.sprites,
                  landingTarget: { x: rx, y: ry },
                });
                minion.hasLanded = true;
                spawnedExtras.push(minion);
              }
            }
          }
        }
        if (spawnedExtras.length > 0) this.enemies.push(...spawnedExtras);
        const prevLen = this.enemies.length;
        this.enemies = this.enemies.filter((e) => e.alive);
        if (this.enemies.length < prevLen) {
          this.totalKilled += prevLen - this.enemies.length;
        }

        if (this.enemies.length === 0) {
          this.wavesCleared += 1;
          const isBossWave = this.waveNumber % 3 === 0;
          const bonusWood = isBossWave ? 45 : 25;
          const bonusStone = isBossWave ? 35 : 20;
          const bonusMana = isBossWave ? 35 : 20;
          const bonusGrowth = isBossWave ? 4.5 : 2.5;

          if (village) {
            village.addWood(bonusWood);
            village.addStone(bonusStone);
            village.addMana(bonusMana);
          }
          if (creature) {
            creature.addGrowth(bonusGrowth, particles, sfx);
            creature.pushLog(`Đẩy lùi Đợt ${this.waveNumber}! (+${bonusWood}G, +${bonusStone}Đ, +${bonusGrowth}% Lớn)`);
          }
          if (sfx) sfx.victory();
          if (particles && village && village.altar) {
            particles.spawnRing(village.altar.x, village.altar.y - 20, 175, "#ffe27a");
            particles.spawnText(
              village.altar.x,
              village.altar.y - 108,
              `CHIẾN THẮNG ĐỢT ${this.waveNumber}! +${bonusWood} Gỗ · +${bonusStone} Đá · +${bonusMana} Mana`,
              "#ffe27a",
              26
            );
          }

          this.state = "COUNTDOWN";
          this.countdown = 80.0;
          this.activeBeach = null;
          if (onWaveCleared) onWaveCleared(this.waveNumber);
        }
      }
    }

    renderWarningBeacon(ctx, time) {
      if (this.state !== "WARNING" || !this.activeBeach) return;
      const b = this.activeBeach;
      const pulse = 0.5 + Math.sin(time * 8) * 0.5;
      const ringR = 54 + pulse * 24;

      ctx.save();
      ctx.strokeStyle = `rgba(255, 76, 56, ${(0.45 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(Math.round(b.spawnX), Math.round(b.spawnY), Math.round(ringR), Math.round(ringR * 0.52), 0, 0, Math.PI * 2);
      ctx.stroke();

      // Mũi tên cảnh báo hướng đổ bộ vào bờ
      const dx = b.inlandX - b.spawnX;
      const dy = b.inlandY - b.spawnY;
      const ang = Math.atan2(dy, dx);
      const midX = b.spawnX + dx * (0.28 + pulse * 0.14);
      const midY = b.spawnY + dy * (0.28 + pulse * 0.14);
      ctx.save();
      ctx.translate(Math.round(midX), Math.round(midY));
      ctx.rotate(ang);
      ctx.fillStyle = "#ff5938";
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-12, -13);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const label = `⚠ ĐỢT ${this.waveNumber} ĐỔ BỘ: ${Math.ceil(this.warningTimer)}s`;
      ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      const tw = Math.ceil(ctx.measureText(label).width) + 20;
      ctx.fillStyle = "rgba(18, 10, 14, 0.90)";
      ctx.fillRect(Math.round(b.spawnX - tw / 2), Math.round(b.spawnY - 52), tw, 28);
      ctx.strokeStyle = "#ff5938";
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(b.spawnX - tw / 2), Math.round(b.spawnY - 52), tw, 28);
      ctx.fillStyle = "#ffe082";
      ctx.fillText(label, Math.round(b.spawnX), Math.round(b.spawnY - 33));
      ctx.restore();
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.ENEMY_DEFS = ENEMY_DEFS;
  global.BW2.createEnemySprites = createEnemySprites;
  global.BW2.Enemy = Enemy;
  global.BW2.Projectile = Projectile;
  global.BW2.WaveManager = WaveManager;
})(window);

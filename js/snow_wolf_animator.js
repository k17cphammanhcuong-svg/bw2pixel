/**
 * js/snow_wolf_animator.js
 * 
 * Bộ điều khiển và cắt lát Sprite Sheet Sói Băng Tối Thượng (Snow Wolf Master Sprite Sheet — Phiên bản 4 frame)
 * - Kích thước tổng ảnh: 3072 × 1792 px (PNG nền trong suốt)
 * - Bố cục lưới: 8 cột × 7 hàng (mỗi ô cố định 384 × 256 px, không padding/viền)
 * - Điểm neo chân (Foot Anchor): anchorX = 192 (tâm ngang: 384 / 2), anchorY = 243 (đáy chân trong ô 256px)
 * - 13 animation (mỗi animation gồm 4 ô liên tiếp, frame 0 -> 3):
 *     + Hàng 0 (y = 0):    walk_down (cột 0–3)  | walk_up (cột 4–7)
 *     + Hàng 1 (y = 256):  walk_right (cột 0–3) | walk_left (cột 4–7)
 *     + Hàng 2 (y = 512):  attack_down (cột 0–3)| attack_up (cột 4–7)
 *     + Hàng 3 (y = 768):  attack_right (cột 0–3)| attack_left (cột 4–7)
 *     + Hàng 4 (y = 1024): wonder (cột 0–3)     | roar (cột 4–7)
 *     + Hàng 5 (y = 1280): eat (cột 0–3)        | sleep (cột 4–7)
 *     + Hàng 6 (y = 1536): work (cột 0–3)
 * - Tốc độ hoạt ảnh:
 *     + Đi lại / biểu cảm: ~7–8 FPS
 *     + Tấn công: ~12 FPS
 * - Điều khiển: WASD / Phím mũi tên (4 hướng), Space (tấn công), 1–5 (biểu cảm)
 * - HTML5 Canvas + Vanilla JavaScript thuần không dùng thư viện ngoài.
 */

(function (global) {
  "use strict";

  // Cấu hình kỹ thuật sprite sheet 4-frame chuẩn xác
  const SHEET_CONFIG = {
    FRAME_W: 384,
    FRAME_H: 256,
    ANCHOR_X: 192, // Tâm chân theo chiều ngang (384 / 2)
    ANCHOR_Y: 243, // Đáy chân nhân vật trong ô 256px
    DEFAULT_DISPLAY_W: 192, // Scale 0.5 (192 × 128 px, tỉ lệ 384:256)
    DEFAULT_DISPLAY_H: 128,
  };

  // Định nghĩa 13 hoạt ảnh (8 cột x 7 hàng, 4 frame mỗi animation)
  const ANIMATIONS = {
    // 1. Đi lại 4 hướng (7–8 FPS, lặp vòng 0 -> 3)
    walk_down:    { row: 0, cols: [0, 1, 2, 3], fps: 8, loop: true,  name: "Đi xuống" },
    walk_up:      { row: 0, cols: [4, 5, 6, 7], fps: 8, loop: true,  name: "Đi lên" },
    walk_right:   { row: 1, cols: [0, 1, 2, 3], fps: 8, loop: true,  name: "Sang phải" },
    walk_left:    { row: 1, cols: [4, 5, 6, 7], fps: 8, loop: true,  name: "Sang trái" },

    // 2. Tấn công 4 hướng (12 FPS, 0 -> 3 xong kết thúc)
    attack_down:  { row: 2, cols: [0, 1, 2, 3], fps: 12, loop: false, name: "Chém xuống" },
    attack_up:    { row: 2, cols: [4, 5, 6, 7], fps: 12, loop: false, name: "Chém lên" },
    attack_right: { row: 3, cols: [0, 1, 2, 3], fps: 12, loop: false, name: "Chém phải" },
    attack_left:  { row: 3, cols: [4, 5, 6, 7], fps: 12, loop: false, name: "Chém trái" },

    // 3. Biểu cảm & Hành vi đặc biệt (Phím 1–5, 7–8 FPS)
    wonder:       { row: 4, cols: [0, 1, 2, 3], fps: 7.5, loop: false, name: "1: Thắc mắc (Wonder)" },
    roar:         { row: 4, cols: [4, 5, 6, 7], fps: 8,   loop: false, name: "2: Gầm thét (Roar)" },
    eat:          { row: 5, cols: [0, 1, 2, 3], fps: 8,   loop: false, name: "3: Ăn thịt (Eat)" },
    sleep:        { row: 5, cols: [4, 5, 6, 7], fps: 5,   loop: true,  name: "4: Ngủ (Sleep)" },
    work:         { row: 6, cols: [0, 1, 2, 3], fps: 8,   loop: false, name: "5: Rèn đe (Work)" },
  };

  class SnowWolfAnimator {
    /**
     * @param {HTMLImageElement|HTMLCanvasElement} spriteImage Ảnh sprite sheet nạp từ file
     * @param {Object} options Tùy chọn kích thước hiển thị & vận tốc di chuyển
     */
    constructor(spriteImage = null, options = {}) {
      this.image = spriteImage;
      this.displayW = options.displayWidth || SHEET_CONFIG.DEFAULT_DISPLAY_W;
      this.displayH = options.displayHeight || SHEET_CONFIG.DEFAULT_DISPLAY_H;

      // Trạng thái vị trí & chuyển động
      this.x = options.x || 0;
      this.y = options.y || 0;
      this.speed = options.speed || 160; // pixel / giây
      this.facing = "down"; // "down" | "up" | "right" | "left"
      this.isMoving = false;

      // Trạng thái animation
      this.currentAnim = "walk_down";
      this.frameIndex = 0;
      this.animTimer = 0;
      this.isAttacking = false;
      this.isEmoting = false;
      this.onCompleteCallback = null;

      // Bàn phím đang giữ
      this.keys = {
        up: false,
        down: false,
        left: false,
        right: false,
        space: false,
      };
    }

    /** Đổi ảnh sprite sheet nếu nạp bất đồng bộ */
    setImage(image) {
      this.image = image;
    }

    /**
     * Phát một animation bất kỳ
     * @param {string} animName Tên animation trong danh sách ANIMATIONS
     * @param {Function} onComplete Hàm gọi khi kết thúc (dành cho animation không lặp)
     */
    play(animName, onComplete = null) {
      if (!ANIMATIONS[animName]) return;
      if (this.currentAnim === animName && !this.isAttacking && !this.isEmoting) return;

      this.currentAnim = animName;
      this.frameIndex = 0;
      this.animTimer = 0;
      this.onCompleteCallback = onComplete;

      if (animName.startsWith("attack_")) {
        this.isAttacking = true;
        this.isEmoting = false;
      } else if (["wonder", "roar", "eat", "sleep", "work"].includes(animName)) {
        this.isEmoting = true;
        this.isAttacking = false;
      } else {
        this.isAttacking = false;
        this.isEmoting = false;
      }
    }

    /** Kích hoạt đòn tấn công theo hướng mặt hiện tại (~12 FPS) */
    attack() {
      const attackAnim = `attack_${this.facing}`;
      this.play(attackAnim, () => {
        // Sau khi chém xong 4 frame, tự động trở về thế đi bộ / đứng yên theo hướng mặt
        this.play(`walk_${this.facing}`);
      });
    }

    /** Kích hoạt 5 biểu cảm đặc biệt (1–5) */
    triggerEmote(emoteKey) {
      const validEmotes = ["wonder", "roar", "eat", "sleep", "work"];
      if (!validEmotes.includes(emoteKey)) return;

      // Ngủ có thể lặp tuần hoàn cho tới khi di chuyển
      this.play(emoteKey, () => {
        if (emoteKey !== "sleep") {
          this.play(`walk_${this.facing}`);
        }
      });
    }

    /**
     * Xử lý sự kiện nhấn phím
     * WASD / Mũi tên: 4 hướng di chuyển
     * Space: Tấn công hướng hiện tại (12 FPS)
     * 1–5: Kích hoạt 5 biểu cảm (7–8 FPS)
     */
    handleKeyDown(code) {
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          this.keys.up = true;
          break;
        case "KeyS":
        case "ArrowDown":
          this.keys.down = true;
          break;
        case "KeyA":
        case "ArrowLeft":
          this.keys.left = true;
          break;
        case "KeyD":
        case "ArrowRight":
          this.keys.right = true;
          break;
        case "Space":
          if (!this.keys.space && !this.isAttacking) {
            this.keys.space = true;
            this.attack();
          }
          break;
        case "Digit1":
        case "Numpad1":
          this.triggerEmote("wonder");
          break;
        case "Digit2":
        case "Numpad2":
          this.triggerEmote("roar");
          break;
        case "Digit3":
        case "Numpad3":
          this.triggerEmote("eat");
          break;
        case "Digit4":
        case "Numpad4":
          this.triggerEmote("sleep");
          break;
        case "Digit5":
        case "Numpad5":
          this.triggerEmote("work");
          break;
      }
    }

    /** Xử lý sự kiện nhả phím */
    handleKeyUp(code) {
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          this.keys.up = false;
          break;
        case "KeyS":
        case "ArrowDown":
          this.keys.down = false;
          break;
        case "KeyA":
        case "ArrowLeft":
          this.keys.left = false;
          break;
        case "KeyD":
        case "ArrowRight":
          this.keys.right = false;
          break;
        case "Space":
          this.keys.space = false;
          break;
      }
    }

    /**
     * Cập nhật chuyển động và chuyển đổi frame animation
     * @param {number} deltaTime Thời gian trôi qua giữa 2 khung hình tính bằng GIÂY (dt = ms / 1000)
     * @param {Object} bounds Giới hạn di chuyển tùy chọn { minX, maxX, minY, maxY }
     */
    update(deltaTime, bounds = null) {
      // 1. Tính toán hướng di chuyển từ bàn phím nếu không đang trong chiêu tấn công hoặc biểu cảm đơn
      let moveX = 0;
      let moveY = 0;

      if (!this.isAttacking && (!this.isEmoting || this.currentAnim === "sleep")) {
        if (this.keys.up) moveY -= 1;
        if (this.keys.down) moveY += 1;
        if (this.keys.left) moveX -= 1;
        if (this.keys.right) moveX += 1;
      }

      const length = Math.hypot(moveX, moveY);
      if (length > 0) {
        // Chuẩn hóa vector di chuyển chéo không bị nhanh hơn
        const normX = moveX / length;
        const normY = moveY / length;

        this.x += normX * this.speed * deltaTime;
        this.y += normY * this.speed * deltaTime;
        this.isMoving = true;

        // Nếu đang ngủ mà di chuyển -> thức dậy ngay
        if (this.isEmoting && this.currentAnim === "sleep") {
          this.isEmoting = false;
        }

        // Cập nhật hướng mặt ưu tiên theo trục chuyển động mạnh hơn
        if (Math.abs(normX) > Math.abs(normY)) {
          this.facing = normX > 0 ? "right" : "left";
        } else {
          this.facing = normY > 0 ? "down" : "up";
        }

        // Nếu không đang tấn công hay biểu cảm -> chuyển sang hoạt ảnh đi bộ tương ứng
        if (!this.isAttacking && !this.isEmoting) {
          const targetWalk = `walk_${this.facing}`;
          if (this.currentAnim !== targetWalk) {
            this.currentAnim = targetWalk;
            this.frameIndex = 0;
            this.animTimer = 0;
          }
        }
      } else {
        this.isMoving = false;
        // Đứng yên (idle): giữ ở frame 0 của hướng hiện tại
        if (!this.isAttacking && !this.isEmoting) {
          this.currentAnim = `walk_${this.facing}`;
        }
      }

      // Giới hạn trong màn hình / bản đồ nếu có truyền bounds
      if (bounds) {
        if (Number.isFinite(bounds.minX)) this.x = Math.max(bounds.minX, this.x);
        if (Number.isFinite(bounds.maxX)) this.x = Math.min(bounds.maxX, this.x);
        if (Number.isFinite(bounds.minY)) this.y = Math.max(bounds.minY, this.y);
        if (Number.isFinite(bounds.maxY)) this.y = Math.min(bounds.maxY, this.y);
      }

      // 2. Cập nhật thời gian chuyển frame của animation hiện tại
      const anim = ANIMATIONS[this.currentAnim];
      if (!anim) return;

      // Khi đứng yên (idle), giữ nguyên frame 0 của hướng hiện tại
      if (!this.isMoving && !this.isAttacking && !this.isEmoting) {
        this.frameIndex = 0;
        this.animTimer = 0;
        return;
      }

      this.animTimer += deltaTime;
      const frameDuration = 1 / anim.fps;

      if (this.animTimer >= frameDuration) {
        this.animTimer -= frameDuration;
        this.frameIndex += 1;

        if (this.frameIndex >= anim.cols.length) {
          if (anim.loop) {
            this.frameIndex = 0;
          } else {
            // Hoạt ảnh 1 lần (tấn công 4 frame, biểu cảm 4 frame) hoàn tất
            this.frameIndex = anim.cols.length - 1;
            const cb = this.onCompleteCallback;
            this.onCompleteCallback = null;
            this.isAttacking = false;
            this.isEmoting = false;
            this.currentAnim = `walk_${this.facing}`;
            if (typeof cb === "function") cb();
          }
        }
      }
    }

    /**
     * Cắt (slice) và vẽ sprite sheet lên Canvas bằng ctx.drawImage()
     * Đặt tâm chân nhân vật chuẩn xác tại vị trí (x, y)
     * 
     * @param {CanvasRenderingContext2D} ctx Context 2D của Canvas
     * @param {number} x Tọa độ X vị trí chân nhân vật trên màn hình / thế giới
     * @param {number} y Tọa độ Y vị trí chân nhân vật trên màn hình / thế giới
     * @param {Object} options Tùy chọn: displayWidth, displayHeight, alpha, shadow
     */
    draw(ctx, x = this.x, y = this.y, options = {}) {
      const img = this.image;
      if (!img) return;

      const anim = ANIMATIONS[this.currentAnim] || ANIMATIONS.walk_down;
      const safeFrame = Math.min(this.frameIndex, anim.cols.length - 1);
      const col = anim.cols[safeFrame];
      const row = anim.row;

      // 1. Tọa độ CẮT (Source Slice) trên Sprite Sheet (ảnh gốc 3072 × 1792 px)
      //    Lưới 8 cột × 7 hàng, mỗi ô 384 × 256 px
      const sx = col * SHEET_CONFIG.FRAME_W;
      const sy = row * SHEET_CONFIG.FRAME_H;
      const sw = SHEET_CONFIG.FRAME_W;
      const sh = SHEET_CONFIG.FRAME_H;

      // 2. Kích thước & Tỉ lệ hiển thị (Destination Scale)
      const targetW = options.displayWidth || this.displayW;
      const targetH = options.displayHeight || this.displayH;
      const scale = targetW / SHEET_CONFIG.FRAME_W; // Mặc định scale = 192 / 384 = 0.5

      // 3. Tọa độ ĐẶT (Destination Placement) để tâm chân (anchorX=192, anchorY=243) nằm tại đúng (x, y)
      //    dx = x - (anchorX * scale)
      //    dy = y - (anchorY * scale)
      const dx = Math.round(x - SHEET_CONFIG.ANCHOR_X * scale);
      const dy = Math.round(y - SHEET_CONFIG.ANCHOR_Y * scale);
      const dw = Math.round(sw * scale);
      const dh = Math.round(sh * scale);

      ctx.save();

      // Vẽ bóng đổ mềm dưới chân (nếu bật tùy chọn shadow)
      if (options.shadow !== false) {
        ctx.save();
        ctx.fillStyle = "rgba(10, 20, 30, 0.32)";
        ctx.beginPath();
        const shadowRx = targetW * 0.28;
        const shadowRy = targetW * 0.11;
        ctx.ellipse(x, y - 2, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (options.alpha !== undefined && options.alpha < 1) {
        ctx.globalAlpha = options.alpha;
      }

      // Giữ pixel art sắc nét không bị nhòe mờ khi co giãn
      ctx.imageSmoothingEnabled = false;

      // LỆNH VẼ CHÍNH: CẮT 9 THAM SỐ VỚI ctx.drawImage()
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

      ctx.restore();
    }
  }

  // Xuất ra phạm vi toàn cục hoặc module
  global.SHEET_CONFIG = SHEET_CONFIG;
  global.SNOW_WOLF_ANIMATIONS = ANIMATIONS;
  global.SnowWolfAnimator = SnowWolfAnimator;

})(typeof window !== "undefined" ? window : globalThis);

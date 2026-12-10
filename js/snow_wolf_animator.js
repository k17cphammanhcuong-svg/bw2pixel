/**
 * js/snow_wolf_animator.js
 * 
 * Bộ điều khiển và cắt lát Sprite Sheet Sói Băng Tối Thượng (Snow Wolf Master Sprite Sheet — Phiên bản 4 frame)
 * Tích hợp sẵn 2 thư viện toàn cục:
 *   1. Proton.js (biến toàn cục Proton): Hiệu ứng hào quang điện & tia lửa sét định hướng
 *   2. PathFinding.js (biến toàn cục PF): Thuật toán tìm đường A* (AStarFinder + smoothenPath)
 * 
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
 *     + Đi lại & biểu cảm: ~8 FPS
 *     + Tấn công: ~12 FPS
 * - Điều khiển:
 *     + Click chuột / AI: Tự tìm đường né vật cản (PF.AStarFinder + PF.Util.smoothenPath)
 *     + WASD / Mũi tên: Đi 4 hướng trực tiếp
 *     + Space: Tấn công hướng hiện tại + Bắn tia lửa sét Proton (polar)
 *     + 1–5: Kích hoạt 5 biểu cảm (Phím 2 Roar nổ hào quang điện CircleZone)
 */

(function (global) {
  "use strict";

  // Chuẩn hóa biến toàn cục Proton nếu nạp dạng bundle module (Proton.default)
  if (global.Proton && typeof global.Proton !== "function" && global.Proton.default) {
    global.Proton = global.Proton.default;
  }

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
     * @param {Object} options Tùy chọn kích thước hiển thị, vận tốc di chuyển, canvas hiệu ứng
     */
    constructor(spriteImage = null, options = {}) {
      // Cấp độ nhân vật (Lv 1–10: Lv 1–6 dạng 4 chân, Lv 7–10 dạng 2 chân chiến binh)
      this.level = Math.max(1, Math.min(10, options.level || 1));
      this.fourLeggedImage = options.fourLeggedImage || null;
      this.twoLeggedImage = options.twoLeggedImage || null;
      if (spriteImage) {
        if (!this.fourLeggedImage && !this.twoLeggedImage) {
          if (this.level >= 7) this.twoLeggedImage = spriteImage;
          else this.fourLeggedImage = spriteImage;
        }
      }
      this.image = spriteImage || (this.level >= 7 ? this.twoLeggedImage : this.fourLeggedImage);
      this.onLevelChange = options.onLevelChange || null;

      this.displayW = options.displayWidth || SHEET_CONFIG.DEFAULT_DISPLAY_W;
      this.displayH = options.displayHeight || SHEET_CONFIG.DEFAULT_DISPLAY_H;

      // Trạng thái vị trí & chuyển động
      this.x = options.x || 0;
      this.y = options.y || 0;
      this.speed = options.speed || 165; // pixel / giây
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

      // Tích hợp PathFinding.js
      this.pfGrid = options.pfGrid || null;
      this.gridCellSize = options.gridCellSize || 32;
      this.path = [];
      this.currentPathIndex = 0;
      this.isPathfinding = false;

      // Tích hợp Proton.js
      this.proton = null;
      this.auraEmitter = null;
      this.sparkEmitter = null;
      this.auraCircleZone = null;
      this.fxCanvas = options.fxCanvas || null;

      if (this.fxCanvas) {
        this.initProton(this.fxCanvas);
      }
    }

    /** Đổi ảnh sprite sheet nếu nạp bất đồng bộ */
    setImage(image) {
      this.image = image;
      if (this.level >= 7) this.twoLeggedImage = image;
      else this.fourLeggedImage = image;
    }

    /** Thiết lập 2 sprite sheet riêng biệt cho 2 dạng tiến hóa */
    setImages({ fourLegged = null, twoLegged = null } = {}) {
      if (fourLegged) this.fourLeggedImage = fourLegged;
      if (twoLegged) this.twoLeggedImage = twoLegged;
      this.image = this.level >= 7
        ? (this.twoLeggedImage || this.fourLeggedImage || this.image)
        : (this.fourLeggedImage || this.twoLeggedImage || this.image);
    }

    /**
     * Thiết lập cấp độ nhân vật (Lv 1–10).
     * Khi vượt mốc Lv 6 <-> Lv 7 (tiến hóa), giữ nguyên tọa độ và trạng thái anim,
     * đồng thời kích hoạt 1 đợt nổ hạt ánh sáng/sét từ Proton quanh nhân vật.
     * @param {number} newLevel Cấp độ (1–10)
     * @returns {number} Cấp độ mới
     */
    setLevel(newLevel) {
      const target = Math.max(1, Math.min(10, Math.round(newLevel)));
      const oldForm = this.level >= 7 ? "two_legged" : "four_legged";
      const newForm = target >= 7 ? "two_legged" : "four_legged";
      const evolved = oldForm !== newForm;
      this.level = target;

      if (evolved) {
        this.triggerEvolutionBurst();
      }

      if (typeof this.onLevelChange === "function") {
        this.onLevelChange(this.level, evolved, newForm);
      }
      return this.level;
    }

    /**
     * Nổ đợt hạt ánh sáng & hào quang sét Proton quanh nhân vật khi tiến hóa qua mốc Lv 6 <-> Lv 7
     */
    triggerEvolutionBurst() {
      if (!this.proton) return;
      try {
        if (this.auraCircleZone && this.auraEmitter) {
          this.auraCircleZone.x = this.x;
          this.auraCircleZone.y = this.y - 48;
          this.auraEmitter.emit("once", 55);
        }
        if (this.sparkEmitter) {
          this.sparkEmitter.p.x = this.x;
          this.sparkEmitter.p.y = this.y - 44;
          this.sparkEmitter.emit("once", 35);
        }
      } catch (err) {
        console.warn("Proton evolution burst warning:", err);
      }
    }

    /**
     * Khởi tạo hệ thống hạt hiệu ứng sét Proton.js trên canvas lớp phủ riêng (mix-blend-mode: screen)
     * @param {HTMLCanvasElement} fxCanvas Thẻ canvas lớp phủ bên trên
     */
    initProton(fxCanvas) {
      let ProtonLib = global.Proton;
      if (!ProtonLib || !fxCanvas) return;
      if (typeof ProtonLib !== "function" && ProtonLib.default) {
        ProtonLib = ProtonLib.default;
        if (typeof global.Proton !== "function") {
          global.Proton = ProtonLib;
        }
      }
      if (typeof ProtonLib !== "function") return;

      try {
        this.fxCanvas = fxCanvas;
        this.proton = new ProtonLib();
        const renderer = new ProtonLib.CanvasRenderer(fxCanvas);
        this.proton.addRenderer(renderer);

        // Emitter 1: Tụ hào quang điện quanh thân nhân vật (CircleZone + RandomDrift khi Roar)
        this.auraEmitter = new ProtonLib.Emitter();
        this.auraEmitter.rate = new ProtonLib.Rate(new ProtonLib.Span(10, 20), 0.08);
        this.auraEmitter.addInitialize(new ProtonLib.Mass(1));
        this.auraEmitter.addInitialize(new ProtonLib.Life(0.35, 0.7));
        this.auraEmitter.addInitialize(new ProtonLib.Radius(2, 5));
        this.auraCircleZone = new ProtonLib.CircleZone(this.x, this.y - 48, 42);
        this.auraEmitter.addInitialize(new ProtonLib.Position(this.auraCircleZone));
        this.auraEmitter.addBehaviour(new ProtonLib.Color(['#7cf5ff', '#c4f8ff', '#ffe27a', '#ffffff']));
        this.auraEmitter.addBehaviour(new ProtonLib.Alpha(1, 0.05));
        this.auraEmitter.addBehaviour(new ProtonLib.RandomDrift(24, 24, 0.05));
        this.auraEmitter.addBehaviour(new ProtonLib.Scale(1.2, 0.25));
        this.proton.addEmitter(this.auraEmitter);

        // Emitter 2: Bắn tia lửa sét theo hướng quay mặt (Velocity chế độ "polar" + emit("once"))
        this.sparkEmitter = new ProtonLib.Emitter();
        this.sparkEmitter.rate = new ProtonLib.Rate(1, 0.1);
        this.sparkEmitter.addInitialize(new ProtonLib.Mass(1));
        this.sparkEmitter.addInitialize(new ProtonLib.Life(0.2, 0.45));
        this.sparkEmitter.addInitialize(new ProtonLib.Radius(2, 6));
        this.sparkEmitter.addBehaviour(new ProtonLib.Color(['#9ef7ff', '#7cf5ff', '#ffffff', '#ffd764']));
        this.sparkEmitter.addBehaviour(new ProtonLib.Alpha(1, 0.1));
        this.sparkEmitter.addBehaviour(new ProtonLib.Scale(1.4, 0.2));
        this.proton.addEmitter(this.sparkEmitter);
      } catch (err) {
        console.warn("Failed to initialize Proton VFX:", err);
        this.proton = null;
      }
    }

    /**
     * Bắn tia lửa sét Proton định hướng theo hướng quay mặt của Sói Thần
     */
    triggerProtonSparks() {
      if (!this.proton || !this.sparkEmitter || !global.Proton) return;
      let ProtonLib = global.Proton;
      if (typeof ProtonLib !== "function" && ProtonLib.default) {
        ProtonLib = ProtonLib.default;
      }
      if (typeof ProtonLib !== "function") return;

      try {
        let angleDeg = 90; // "down"
        if (this.facing === "right") angleDeg = 0;
        else if (this.facing === "up") angleDeg = 270;
        else if (this.facing === "left") angleDeg = 180;

        // Đặt vị trí xuất phát tia sét tại ngực/vuốt Sói
        this.sparkEmitter.p.x = this.x;
        this.sparkEmitter.p.y = this.y - 44;

        // Xóa các Velocity cũ và áp dụng Velocity 'polar' mới theo góc hướng mặt
        this.sparkEmitter.initializes = this.sparkEmitter.initializes.filter(
          (init) => !(init instanceof ProtonLib.Velocity)
        );
        this.sparkEmitter.addInitialize(
          new ProtonLib.Velocity(
            new ProtonLib.Span(180, 320),
            new ProtonLib.Span(angleDeg - 22, angleDeg + 22),
            "polar"
          )
        );

        // Bắn 1 chùm 22 tia lửa điện
        this.sparkEmitter.emit("once", 22);
      } catch (err) {
        console.warn("Proton sparks warning:", err);
      }
    }

    /**
     * Nổ hào quang điện giật quanh thân Sói Thần khi Gào Thét (Roar)
     */
    triggerProtonAura() {
      if (!this.proton || !this.auraEmitter || !this.auraCircleZone) return;
      try {
        this.auraCircleZone.x = this.x;
        this.auraCircleZone.y = this.y - 48;
        this.auraEmitter.emit("once", 36);
      } catch (err) {
        console.warn("Proton aura warning:", err);
      }
    }

    /**
     * Thiết lập lưới vật cản PathFinding.js
     * @param {PF.Grid} grid Bản đồ lưới
     * @param {number} cellSize Kích thước mỗi ô lưới (mặc định 32px)
     */
    setGrid(grid, cellSize = 32) {
      this.pfGrid = grid;
      this.gridCellSize = cellSize;
    }

    /**
     * Tìm đường né vật cản tới tọa độ (targetX, targetY) bằng A* (AStarFinder + smoothenPath)
     * @param {number} targetX Tọa độ X thế giới đích đến
     * @param {number} targetY Tọa độ Y thế giới đích đến
     * @returns {boolean} Thành công hay không
     */
    moveTo(targetX, targetY) {
      const PFLib = global.PF;
      if (!PFLib || !this.pfGrid) {
        // Fallback di chuyển thẳng nếu chưa có PF
        this.path = [{ x: targetX, y: targetY }];
        this.currentPathIndex = 0;
        this.isPathfinding = true;
        this.isMoving = true;
        return true;
      }

      const startNodeX = Math.floor(this.x / this.gridCellSize);
      const startNodeY = Math.floor(this.y / this.gridCellSize);
      const endNodeX = Math.floor(targetX / this.gridCellSize);
      const endNodeY = Math.floor(targetY / this.gridCellSize);

      // Kiểm tra biên lưới
      if (
        startNodeX < 0 || startNodeX >= this.pfGrid.width ||
        startNodeY < 0 || startNodeY >= this.pfGrid.height ||
        endNodeX < 0 || endNodeX >= this.pfGrid.width ||
        endNodeY < 0 || endNodeY >= this.pfGrid.height
      ) {
        return false;
      }

      // Clone lưới để A* không làm biến đổi trạng thái gốc
      const gridClone = this.pfGrid.clone();

      // Nếu ô đích đang là vật cản, tìm ô trống gần nhất lân cận
      if (!gridClone.isWalkableAt(endNodeX, endNodeY)) {
        let found = false;
        for (let r = 1; r <= 3 && !found; r++) {
          for (let dy = -r; dy <= r && !found; dy++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              const nx = endNodeX + dx;
              const ny = endNodeY + dy;
              if (nx >= 0 && nx < gridClone.width && ny >= 0 && ny < gridClone.height) {
                if (gridClone.isWalkableAt(nx, ny)) {
                  endNodeX = nx;
                  endNodeY = ny;
                  found = true;
                }
              }
            }
          }
        }
        if (!found) return false;
      }

      const finder = new PFLib.AStarFinder({
        allowDiagonal: true,
        dontCrossCorners: true,
      });

      let rawPath = finder.findPath(startNodeX, startNodeY, endNodeX, endNodeY, gridClone);

      if (rawPath && rawPath.length > 0) {
        // Làm mượt đường đi (PF.Util.smoothenPath) loại bỏ các khúc cua thừa
        if (PFLib.Util && typeof PFLib.Util.smoothenPath === "function") {
          try {
            rawPath = PFLib.Util.smoothenPath(this.pfGrid, rawPath);
          } catch (e) {
            // bỏ qua nếu lỗi
          }
        }

        // Chuyển đổi tọa độ grid sang tọa độ thế giới (tâm mỗi ô)
        this.path = rawPath.map(([gx, gy]) => ({
          x: gx * this.gridCellSize + this.gridCellSize * 0.5,
          y: gy * this.gridCellSize + this.gridCellSize * 0.5,
        }));

        // Bỏ điểm xuất phát nếu trùng vị trí hiện tại
        if (this.path.length > 1 && Math.hypot(this.path[0].x - this.x, this.path[0].y - this.y) < this.gridCellSize * 0.6) {
          this.path.shift();
        }

        // Điểm kết thúc luôn là tọa độ click chính xác
        if (this.path.length > 0) {
          this.path[this.path.length - 1] = { x: targetX, y: targetY };
        }

        this.currentPathIndex = 0;
        this.isPathfinding = true;
        this.isMoving = true;
        return true;
      }

      return false;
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
        this.triggerProtonSparks();
      } else if (["wonder", "roar", "eat", "sleep", "work"].includes(animName)) {
        this.isEmoting = true;
        this.isAttacking = false;
        if (animName === "roar") {
          this.triggerProtonAura();
        }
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

      this.play(emoteKey, () => {
        if (emoteKey !== "sleep") {
          this.play(`walk_${this.facing}`);
        }
      });
    }

    /**
     * Xử lý sự kiện nhấn phím
     * WASD / Mũi tên: 4 hướng di chuyển (ngắt tìm đường A* chuyển sang lái tay trực tiếp)
     * Space: Tấn công hướng hiện tại (12 FPS + bắn tia sét)
     * 1–5: Kích hoạt 5 biểu cảm (Phím 2 Roar nổ hào quang điện)
     */
    handleKeyDown(code) {
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          this.keys.up = true;
          this.isPathfinding = false;
          this.path = [];
          break;
        case "KeyS":
        case "ArrowDown":
          this.keys.down = true;
          this.isPathfinding = false;
          this.path = [];
          break;
        case "KeyA":
        case "ArrowLeft":
          this.keys.left = true;
          this.isPathfinding = false;
          this.path = [];
          break;
        case "KeyD":
        case "ArrowRight":
          this.keys.right = true;
          this.isPathfinding = false;
          this.path = [];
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
        case "Equal":
        case "NumpadAdd":
          this.setLevel(this.level + 1);
          break;
        case "Minus":
        case "NumpadSubtract":
          this.setLevel(this.level - 1);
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
     * Cập nhật chuyển động (Bàn phím + Tìm đường A*) và chuyển đổi frame animation
     * @param {number} deltaTime Thời gian trôi qua giữa 2 khung hình tính bằng GIÂY (dt = ms / 1000)
     * @param {Object} bounds Giới hạn di chuyển tùy chọn { minX, maxX, minY, maxY }
     */
    update(deltaTime, bounds = null) {
      // Cập nhật hệ thống hạt Proton
      if (this.proton) {
        if (this.auraCircleZone) {
          this.auraCircleZone.x = this.x;
          this.auraCircleZone.y = this.y - 48;
        }
        this.proton.update();
      }

      // 1. Xử lý chuyển động: Ưu tiên di chuyển theo đường tìm đường A* nếu đang có path
      let moveX = 0;
      let moveY = 0;

      if (this.isPathfinding && this.path.length > 0) {
        const wp = this.path[this.currentPathIndex];
        if (wp) {
          const dx = wp.x - this.x;
          const dy = wp.y - this.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 6) {
            this.currentPathIndex += 1;
            if (this.currentPathIndex >= this.path.length) {
              this.isPathfinding = false;
              this.path = [];
              this.isMoving = false;
            }
          } else {
            moveX = dx / dist;
            moveY = dy / dist;
          }
        } else {
          this.isPathfinding = false;
          this.path = [];
        }
      } else if (!this.isAttacking && (!this.isEmoting || this.currentAnim === "sleep")) {
        // Lái tay trực tiếp bằng bàn phím
        if (this.keys.up) moveY -= 1;
        if (this.keys.down) moveY += 1;
        if (this.keys.left) moveX -= 1;
        if (this.keys.right) moveX += 1;
      }

      const length = Math.hypot(moveX, moveY);
      if (length > 0) {
        const normX = moveX / length;
        const normY = moveY / length;

        this.x += normX * this.speed * deltaTime;
        this.y += normY * this.speed * deltaTime;
        this.isMoving = true;

        if (this.isEmoting && this.currentAnim === "sleep") {
          this.isEmoting = false;
        }

        // Hướng mặt theo trục di chuyển lớn hơn
        if (Math.abs(normX) > Math.abs(normY)) {
          this.facing = normX > 0 ? "right" : "left";
        } else {
          this.facing = normY > 0 ? "down" : "up";
        }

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
        // ĐỨNG YÊN (IDLE): Giữ ở frame 0 của hướng hiện tại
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

      // 2. Chuyển đổi frame animation (0 → 3)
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
            // Hoạt ảnh 1 lần hoàn tất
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
      // Tự động chọn sprite sheet theo cấp độ: Lv 1–6 (4 chân), Lv 7–10 (2 chân chiến binh)
      let img = this.image;
      if (this.level >= 7) {
        img = this.twoLeggedImage || this.image;
      } else {
        img = this.fourLeggedImage || this.image;
      }
      if (!img) return;

      const anim = ANIMATIONS[this.currentAnim] || ANIMATIONS.walk_down;
      const safeIndex = Math.min(this.frameIndex, anim.cols.length - 1);
      const col = anim.cols[safeIndex];
      const row = anim.row;

      // 1. Tọa độ CẮT (Source Slice) trên Sprite Sheet (3072 × 1792 px)
      //    Lưới 8 cột × 7 hàng, mỗi ô 384 × 256 px
      const sx = col * SHEET_CONFIG.FRAME_W;
      const sy = row * SHEET_CONFIG.FRAME_H;
      const sw = SHEET_CONFIG.FRAME_W;
      const sh = SHEET_CONFIG.FRAME_H;

      // 2. Kích thước & Tỉ lệ hiển thị (Destination Scale: 0.5)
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

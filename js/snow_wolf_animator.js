/**
 * js/snow_wolf_animator.js
 * ============================================================================
 * Hệ thống điều khiển hoạt ảnh Sói Thần 8×7 (3072×1792 px · 384×256 px/ô · neo chân y = 243)
 * Hỗ trợ:
 *  - Tiến hóa theo Level 1–10:
 *      + Level 1–6: wolf_good_master_4frames_v2.png (dạng 4 chân)
 *      + Level 7–10: snow_wolf_master_4frames.png (dạng 2 chân chiến binh)
 *  - Giữ nguyên tọa độ (x, y) & trạng thái hoạt ảnh khi tiến hóa Lv 6 -> Lv 7,
 *    kèm nổ hạt ánh sáng/sét từ Proton.js trên canvas lớp phủ riêng.
 *  - Tích hợp Proton.js (tụ hào quang điện khi roar, tia sét polar khi attack, nổ tiến hóa).
 *  - Tích hợp Pathfinding.js (PF.Grid + PF.AStarFinder + PF.Util.smoothenPath).
 *  - Xuất nhân logic thuần `WolfAnimCore` dùng chung cho `Creature` và unit test.
 */
(function (global) {
  "use strict";

  const SHEET_COLS = 8;
  const SHEET_ROWS = 7;
  const CELL_WIDTH = 384;
  const CELL_HEIGHT = 256;
  const FOOT_ANCHOR_X = 192;
  const FOOT_ANCHOR_Y = 243;

  /** Cấu hình 13 hoạt ảnh chuẩn (mỗi hoạt ảnh 4 khung hình liên tiếp) dùng chung cho cả 2 sprite sheet */
  const ANIMS = {
    walk_down:    { row: 0, cols: [0, 1, 2, 3], fps: 8,  loop: true,  idleCol: 0 },
    walk_up:      { row: 0, cols: [4, 5, 6, 7], fps: 8,  loop: true,  idleCol: 4 },
    walk_right:   { row: 1, cols: [0, 1, 2, 3], fps: 8,  loop: true,  idleCol: 0 },
    walk_left:    { row: 1, cols: [4, 5, 6, 7], fps: 8,  loop: true,  idleCol: 4 },
    attack_down:  { row: 2, cols: [0, 1, 2, 3], fps: 12, loop: false, idleCol: 0 },
    attack_up:    { row: 2, cols: [4, 5, 6, 7], fps: 12, loop: false, idleCol: 4 },
    attack_right: { row: 3, cols: [0, 1, 2, 3], fps: 12, loop: false, idleCol: 0 },
    attack_left:  { row: 3, cols: [4, 5, 6, 7], fps: 12, loop: false, idleCol: 4 },
    wonder:       { row: 4, cols: [0, 1, 2, 3], fps: 6,  loop: true,  idleCol: 0 },
    roar:         { row: 4, cols: [4, 5, 6, 7], fps: 8,  loop: true,  idleCol: 4 },
    eat:          { row: 5, cols: [0, 1, 2, 3], fps: 7,  loop: true,  idleCol: 0 },
    sleep:        { row: 5, cols: [4, 5, 6, 7], fps: 3,  loop: true,  idleCol: 4 },
    work:         { row: 6, cols: [0, 1, 2, 3], fps: 8,  loop: true,  idleCol: 0 },
  };

  /**
   * Chuẩn hóa Level về khoảng [1, 10] và xác định dạng sprite sheet + sự kiện vượt mốc tiến hóa.
   */
  function clampLevel(level) {
    const n = Number(level);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(10, Math.round(n)));
  }

  function getSheetFormForLevel(level) {
    return clampLevel(level) >= 7 ? "twoLegged" : "fourLegged";
  }

  function didCrossEvolution(prevLevel, nextLevel) {
    return clampLevel(prevLevel) <= 6 && clampLevel(nextLevel) >= 7;
  }

  /**
   * Tính hướng di chuyển kèm trễ (hysteresis) để tránh rung lắc khi đi chéo gần 45 độ.
   */
  function resolveDirectionWithHysteresis(dx, dy, prevDir = "down", prevFacing = 1) {
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    let facing = prevFacing === -1 ? -1 : 1;
    let moveDir = prevDir || "down";

    if (adx < 3 && ady < 3) {
      return { moveDir, facing };
    }

    // Cập nhật trái/phải chỉ khi thành phần ngang đủ rõ
    if (adx > 3 && (ady <= adx * 1.45 || adx > 16)) {
      if (dx > 0) facing = 1;
      else if (dx < 0) facing = -1;
    }

    const wasVertical = prevDir === "up" || prevDir === "down";
    // Hysteresis: nếu đang đi dọc thì giữ dọc trừ khi ngang trội rõ; nếu đang đi ngang thì cần dọc trội > 1.38x mới đổi
    const verticalThreshold = wasVertical ? 0.72 : 1.38;
    if (ady > 5 && ady > adx * verticalThreshold) {
      moveDir = dy > 0 ? "down" : "up";
    } else if (adx > 3) {
      moveDir = facing === -1 ? "left" : "right";
    }

    return { moveDir, facing };
  }

  /**
   * Bộ ánh xạ trạng thái sinh vật -> tên hoạt ảnh + bộ khung hình tối ưu cho cả sheet 4 chân & 2 chân.
   */
  function resolveCreatureMasterAnim(state = {}) {
    const {
      actKey = null,
      aiState = "IDLE",
      islandActKey = null,
      isMoving = false,
      moveDir = "down",
      facing = 1,
      isCasting = false,
      isSleeping = false,
      isStunned = false,
      usingBipedSheet = false,
      isCombatSprint = false,
    } = state;

    const dirSuffix =
      moveDir === "up"
        ? "up"
        : moveDir === "down"
        ? "down"
        : facing === -1
        ? "left"
        : "right";

    const isMeleeStrike = actKey === "wolf_attack_bite" || actKey === "wolf_fish_pounce";
    const isRoaringState =
      isCasting ||
      actKey === "wolf_roar_howl" ||
      actKey === "wolf_titan_burst" ||
      actKey === "wolf_cast_rain" ||
      actKey === "wolf_attack_lightning" ||
      aiState === "OVERSEER_ROAR";
    const isEating = actKey === "wolf_eat" || actKey === "wolf_feast";
    const isSleepingState = isSleeping || isStunned || actKey === "wolf_sleep";
    const isWorkingState =
      actKey === "wolf_build" ||
      actKey === "wolf_repair" ||
      actKey === "wolf_carry_work" ||
      (!isMoving &&
        (aiState === "HELP_BUILD" ||
          aiState === "HELP_STONE" ||
          aiState === "HELP_WOOD" ||
          aiState === "HELP_FARM" ||
          (aiState === "MOVE_TO_ISLAND_ACT" &&
            (islandActKey === "DIG_ORE_CRYSTAL" ||
              islandActKey === "REPAIR_BUILDING" ||
              islandActKey === "SCAVENGE_BEACH"))));
    const isWonderingState =
      actKey === "wolf_wonder" ||
      actKey === "wolf_teach" ||
      actKey === "wolf_happy_pet" ||
      actKey === "wolf_yawn_stretch" ||
      actKey === "wolf_hurt_shame" ||
      actKey === "wolf_idle_sit" ||
      (!isMoving &&
        (aiState === "THINKING" ||
          aiState === "WAITING_DECREE" ||
          aiState === "OBSERVE_VILLAGER"));

    let animName = `walk_${dirSuffix}`;
    let isIdlePose = false;
    let isOneShot = false;

    if (isMeleeStrike) {
      animName = `attack_${dirSuffix}`;
      isOneShot = true;
    } else if (isRoaringState) {
      animName = "roar";
    } else if (isEating) {
      animName = "eat";
    } else if (isSleepingState) {
      animName = "sleep";
    } else if (isWorkingState) {
      animName = "work";
    } else if (isWonderingState) {
      animName = "wonder";
    } else if (isMoving) {
      animName = `walk_${dirSuffix}`;
    } else {
      animName = `walk_${dirSuffix}`;
      isIdlePose = true;
    }

    const baseDef = ANIMS[animName] || ANIMS.walk_down;
    let cols = baseDef.cols.slice();
    let fps = baseDef.fps;

    // Sheet 4 chân (wolf_good_master_4frames_v2):
    // Cột 0 (walk_right) & Cột 4 (walk_left) là tư thế phóng nước đại (gallop).
    // Khi đứng yên hoặc đi dạo thường: dùng [1, 2, 3] / [5, 6, 7] để dáng đứng tự nhiên & bước đều;
    // Khi chạy nước rút chiến đấu (COMBAT): dùng đủ 4 khung [0, 1, 2, 3] / [4, 5, 6, 7].
    // Hoạt ảnh wonder: dùng [0, 1, 3] để tránh khung ngồi đột ngột ở cột 2.
    if (!usingBipedSheet) {
      if (animName === "walk_right") {
        cols = isCombatSprint && isMoving ? [0, 1, 2, 3] : [1, 2, 3];
        fps = isCombatSprint && isMoving ? 9.0 : 6.2;
      } else if (animName === "walk_left") {
        cols = isCombatSprint && isMoving ? [4, 5, 6, 7] : [5, 6, 7];
        fps = isCombatSprint && isMoving ? 9.0 : 6.2;
      } else if (animName === "wonder") {
        cols = [0, 1, 3];
        fps = 3.2;
      } else if (animName === "attack_up") {
        cols = [4, 5, 7];
      } else if (animName === "walk_down") {
        cols = facing === -1 ? [0, 1] : [2, 3];
        fps = isCombatSprint ? 6.5 : 5.0;
      } else if (animName === "walk_up") {
        cols = facing === -1 ? [4, 5] : [6, 7];
        fps = isCombatSprint ? 6.5 : 5.0;
      }
    } else if (animName.startsWith("walk_")) {
      fps = isCombatSprint ? 9.0 : 6.8;
    }

    return {
      animName,
      row: baseDef.row,
      cols,
      fps,
      loop: !isOneShot && baseDef.loop !== false,
      isIdlePose,
      isOneShot,
    };
  }

  /**
   * Tính chỉ số khung hình (0 .. colsLength-1) hoàn toàn tất định, không giật ngược.
   */
  function selectFrameIndex({
    isIdlePose = false,
    isOneShot = false,
    animTimer = 0,
    actionTimer = null,
    actionDuration = null,
    colsLength = 4,
    fps = 8,
  }) {
    const len = Math.max(1, colsLength | 0);
    if (isIdlePose) return 0;

    if (isOneShot && Number.isFinite(actionTimer) && Number.isFinite(actionDuration) && actionDuration > 0) {
      const prog = Math.min(0.9999, Math.max(0, actionTimer / actionDuration));
      return Math.min(len - 1, Math.floor(prog * len));
    }

    const t = Math.max(0, Number.isFinite(animTimer) ? animTimer : 0);
    const rate = Math.max(0.1, Number.isFinite(fps) ? fps : 8);
    if (isOneShot) {
      return Math.min(len - 1, Math.floor(t * rate));
    }
    return Math.floor(t * rate) % len;
  }

  /**
   * Tính tọa độ cắt nguồn (sx, sy, sw, sh) chính xác trên lưới 8×7.
   */
  function computeSpriteSlice(sheetW, sheetH, col, row) {
    const w = Math.max(SHEET_COLS, Number(sheetW) || CELL_WIDTH * SHEET_COLS);
    const h = Math.max(SHEET_ROWS, Number(sheetH) || CELL_HEIGHT * SHEET_ROWS);
    const sw = w / SHEET_COLS;
    const sh = h / SHEET_ROWS;
    const safeCol = Math.max(0, Math.min(SHEET_COLS - 1, col | 0));
    const safeRow = Math.max(0, Math.min(SHEET_ROWS - 1, row | 0));
    return {
      sx: safeCol * sw,
      sy: safeRow * sh,
      sw,
      sh,
      anchorRatioX: FOOT_ANCHOR_X / CELL_WIDTH,
      anchorRatioY: FOOT_ANCHOR_Y / CELL_HEIGHT,
    };
  }

  /** Lấy hàm tạo Proton tương thích cả UMD (`window.Proton.default`) và global function */
  function resolveProtonConstructor(candidate = global.Proton) {
    if (typeof candidate === "function") return candidate;
    if (candidate && typeof candidate.default === "function") return candidate.default;
    return null;
  }

  function isImageReady(img) {
    if (!img) return false;
    if (typeof HTMLImageElement !== "undefined" && img instanceof HTMLImageElement) {
      return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
    }
    return (img.width || 0) > 0 && (img.height || 0) > 0;
  }

  /**
   * Lớp SnowWolfAnimator dùng cho Đấu trường Sói (snow_wolf_demo.html) và tích hợp độc lập.
   */
  class SnowWolfAnimator {
    constructor(spriteSheet, options = {}) {
      this.fourLeggedImage = options.fourLeggedImage || null;
      this.twoLeggedImage = options.twoLeggedImage || spriteSheet || null;
      this.spriteSheet = spriteSheet || this.twoLeggedImage || this.fourLeggedImage;

      this.level = clampLevel(options.level ?? 1);
      this.x = options.x ?? 480;
      this.y = options.y ?? 340;
      this.scale = options.scale ?? 0.5;
      this.displayWidth = options.displayWidth ?? Math.round(CELL_WIDTH * this.scale);
      this.displayHeight = options.displayHeight ?? Math.round(CELL_HEIGHT * this.scale);
      this.speed = options.speed ?? 190;

      // Trạng thái hoạt ảnh
      this.facing = "down";
      this.lastHorizontalFacing = 1;
      this.currentAnim = "walk_down";
      this.frameIndex = 0;
      this.frameTimer = 0;
      this.isMoving = false;
      this.isAttacking = false;
      this.activeEmote = null;
      this.emoteTimer = 0;

      // Tiến hóa visual flash
      this.evolveFlashTimer = 0;
      this.onLevelChange = typeof options.onLevelChange === "function" ? options.onLevelChange : null;

      // Bàn phím
      this.keys = { up: false, down: false, left: false, right: false };

      // Pathfinding (PF.js)
      this.gridCols = options.gridCols ?? 20;
      this.gridRows = options.gridRows ?? 12;
      this.cellSize = options.cellSize ?? 48;
      this.obstacles = Array.isArray(options.obstacles) ? options.obstacles : [];
      this.pfGrid = null;
      this.pfFinder = null;
      this.path = [];
      this.pathIndex = 0;
      this._initPathfinding();

      // Proton.js VFX trên lớp phủ riêng
      this.fxCanvas = options.fxCanvas || null;
      this.proton = null;
      this.protonRenderer = null;
      this.roarEmitter = null;
      this.attackEmitter = null;
      this.evolveEmitter = null;
      if (this.fxCanvas) {
        this.initProton(this.fxCanvas);
      }
    }

    _initPathfinding() {
      const PF = global.PF;
      if (!PF || !PF.Grid || !PF.AStarFinder) return;
      this.pfGrid = new PF.Grid(this.gridCols, this.gridRows);
      for (const obs of this.obstacles) {
        if (obs && obs.col >= 0 && obs.col < this.gridCols && obs.row >= 0 && obs.row < this.gridRows) {
          this.pfGrid.setWalkableAt(obs.col, obs.row, false);
        }
      }
      this.pfFinder = new PF.AStarFinder({
        allowDiagonal: true,
        dontCrossCorners: true,
      });
    }

    setObstacles(obstacles = []) {
      this.obstacles = obstacles;
      this._initPathfinding();
    }

    moveToWorldPoint(targetX, targetY) {
      if (!this.pfGrid || !this.pfFinder || !global.PF) {
        this.path = [{ x: targetX, y: targetY }];
        this.pathIndex = 0;
        return true;
      }
      const startCol = Math.max(0, Math.min(this.gridCols - 1, Math.floor(this.x / this.cellSize)));
      const startRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor(this.y / this.cellSize)));
      const endCol = Math.max(0, Math.min(this.gridCols - 1, Math.floor(targetX / this.cellSize)));
      const endRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor(targetY / this.cellSize)));

      const gridClone = this.pfGrid.clone();
      if (!gridClone.isWalkableAt(endCol, endRow)) {
        return false;
      }

      const rawPath = this.pfFinder.findPath(startCol, startRow, endCol, endRow, gridClone);
      if (!rawPath || rawPath.length === 0) return false;

      const smooth =
        global.PF.Util && typeof global.PF.Util.smoothenPath === "function"
          ? global.PF.Util.smoothenPath(gridClone, rawPath)
          : rawPath;

      this.path = smooth.slice(1).map(([c, r]) => ({
        x: c * this.cellSize + this.cellSize * 0.5,
        y: r * this.cellSize + this.cellSize * 0.5,
      }));
      if (this.path.length > 0) {
        this.path[this.path.length - 1] = { x: targetX, y: targetY };
      } else {
        this.path = [{ x: targetX, y: targetY }];
      }
      this.pathIndex = 0;
      this.activeEmote = null;
      return true;
    }

    initProton(fxCanvas) {
      const ProtonLib = resolveProtonConstructor();
      if (!ProtonLib || !fxCanvas) return false;
      try {
        this.fxCanvas = fxCanvas;
        this.proton = new ProtonLib();

        // 1. Emitter hào quang điện quanh thân khi kích hoạt roar
        const roarEm = new ProtonLib.Emitter();
        roarEm.rate = new ProtonLib.Rate(new ProtonLib.Span(5, 9), new ProtonLib.Span(0.03, 0.06));
        roarEm.addInitialize(new ProtonLib.Mass(1));
        roarEm.addInitialize(new ProtonLib.Radius(2.5, 5.5));
        roarEm.addInitialize(new ProtonLib.Life(0.28, 0.62));
        roarEm.addInitialize(new ProtonLib.Position(new ProtonLib.CircleZone(0, 0, 56)));
        roarEm.addBehaviour(new ProtonLib.Alpha(0.95, 0));
        roarEm.addBehaviour(new ProtonLib.Color("#7cf5ff", "#ffffff"));
        roarEm.addBehaviour(new ProtonLib.Scale(1.15, 0.25));
        roarEm.addBehaviour(new ProtonLib.RandomDrift(26, 26, 0.06));
        roarEm.p.x = this.x;
        roarEm.p.y = this.y - this.displayHeight * 0.45;
        this.proton.addEmitter(roarEm);
        this.roarEmitter = roarEm;

        // 2. Emitter tia lửa sét bắn theo hướng quay mặt khi tấn công (Velocity chế độ "polar" + emit("once"))
        const atkEm = new ProtonLib.Emitter();
        atkEm.rate = new ProtonLib.Rate(new ProtonLib.Span(18, 26), 0.02);
        atkEm.addInitialize(new ProtonLib.Mass(1));
        atkEm.addInitialize(new ProtonLib.Radius(2.5, 6));
        atkEm.addInitialize(new ProtonLib.Life(0.22, 0.45));
        this._attackVelocity = new ProtonLib.Velocity(new ProtonLib.Span(5, 11), new ProtonLib.Span(0, 30), "polar");
        atkEm.addInitialize(this._attackVelocity);
        atkEm.addBehaviour(new ProtonLib.Alpha(1, 0));
        atkEm.addBehaviour(new ProtonLib.Color(["#7cf5ff", "#ffe27a", "#ffffff"]));
        atkEm.addBehaviour(new ProtonLib.Scale(1.2, 0.15));
        atkEm.p.x = this.x;
        atkEm.p.y = this.y - this.displayHeight * 0.45;
        this.proton.addEmitter(atkEm);
        this.attackEmitter = atkEm;

        // 3. Emitter bùng nổ ánh sáng/sét khi tiến hóa Lv 6 -> Lv 7
        const evoEm = new ProtonLib.Emitter();
        evoEm.rate = new ProtonLib.Rate(new ProtonLib.Span(38, 52), 0.02);
        evoEm.addInitialize(new ProtonLib.Mass(1));
        evoEm.addInitialize(new ProtonLib.Radius(3.5, 8));
        evoEm.addInitialize(new ProtonLib.Life(0.45, 0.95));
        evoEm.addInitialize(new ProtonLib.Velocity(new ProtonLib.Span(3.5, 10.5), new ProtonLib.Span(0, 360), "polar"));
        evoEm.addBehaviour(new ProtonLib.Alpha(1, 0));
        evoEm.addBehaviour(new ProtonLib.Color(["#ffe880", "#7cf5ff", "#ffffff"]));
        evoEm.addBehaviour(new ProtonLib.Scale(1.4, 0.1));
        evoEm.addBehaviour(new ProtonLib.RandomDrift(18, 18, 0.08));
        evoEm.p.x = this.x;
        evoEm.p.y = this.y - this.displayHeight * 0.48;
        this.proton.addEmitter(evoEm);
        this.evolveEmitter = evoEm;

        this.protonRenderer = new ProtonLib.CanvasRenderer(fxCanvas);
        this.proton.addRenderer(this.protonRenderer);
        return true;
      } catch (err) {
        console.warn("[SnowWolfAnimator] Không thể khởi tạo Proton:", err);
        this.proton = null;
        return false;
      }
    }

    getActiveSpriteSheet() {
      const form = getSheetFormForLevel(this.level);
      if (form === "twoLegged") {
        return isImageReady(this.twoLeggedImage)
          ? this.twoLeggedImage
          : isImageReady(this.fourLeggedImage)
          ? this.fourLeggedImage
          : this.spriteSheet;
      }
      return isImageReady(this.fourLeggedImage)
        ? this.fourLeggedImage
        : isImageReady(this.twoLeggedImage)
        ? this.twoLeggedImage
        : this.spriteSheet;
    }

    getFormLabel() {
      return this.level >= 7 ? "Chiến Binh 2 Chân" : "Linh Sói 4 Chân";
    }

    /**
     * Đổi Level (1–10), giữ nguyên tọa độ (x, y) và trạng thái hoạt ảnh đang chạy.
     * Khi vượt mốc Lv 6 -> Lv 7, kích hoạt nổ hạt ánh sáng/sét từ Proton quanh nhân vật.
     */
    setLevel(nextLevel) {
      const prevLevel = this.level;
      const clamped = clampLevel(nextLevel);
      if (clamped === prevLevel) return this.level;
      this.level = clamped;
      const activeCols = this._getActiveCols(this.currentAnim);
      if (this.frameIndex >= activeCols.length) {
        this.frameIndex = Math.max(0, activeCols.length - 1);
      }

      if (didCrossEvolution(prevLevel, clamped)) {
        this.evolveFlashTimer = 0.75;
        this.triggerEvolutionBurst();
      }
      if (this.onLevelChange) {
        this.onLevelChange(this.level, prevLevel, didCrossEvolution(prevLevel, clamped));
      }
      return this.level;
    }

    changeLevel(delta) {
      return this.setLevel(this.level + delta);
    }

    triggerEvolutionBurst() {
      if (!this.evolveEmitter) return;
      this.evolveEmitter.p.x = this.x;
      this.evolveEmitter.p.y = this.y - this.displayHeight * 0.45;
      this.evolveEmitter.emit("once");
    }

    _triggerAttackSparks() {
      if (!this.attackEmitter || !this._attackVelocity) return;
      // Góc polar của Proton: 0 = lên trên, 90 = phải, 180 = xuống, 270 = trái
      let angleDeg = 180;
      let ox = 0;
      let oy = 0;
      if (this.facing === "up") {
        angleDeg = 0;
        oy = -22;
      } else if (this.facing === "right") {
        angleDeg = 90;
        ox = 26;
      } else if (this.facing === "down") {
        angleDeg = 180;
        oy = 16;
      } else if (this.facing === "left") {
        angleDeg = 270;
        ox = -26;
      }

      const ProtonLib = resolveProtonConstructor();
      if (ProtonLib && ProtonLib.Span) {
        if (typeof this._attackVelocity.reset === "function") {
          this._attackVelocity.reset(
            new ProtonLib.Span(5, 11),
            new ProtonLib.Span(angleDeg - 26, angleDeg + 26),
            "polar"
          );
        } else {
          this._attackVelocity.tha = new ProtonLib.Span(angleDeg - 26, angleDeg + 26);
        }
      }
      this.attackEmitter.p.x = this.x + ox;
      this.attackEmitter.p.y = this.y - this.displayHeight * 0.42 + oy;
      this.attackEmitter.emit("once");
    }

    setAnim(animName, resetFrame = true) {
      if (!ANIMS[animName]) return;
      if (this.currentAnim !== animName) {
        this.currentAnim = animName;
        if (resetFrame) {
          this.frameIndex = 0;
          this.frameTimer = 0;
        }
      }
    }

    handleKeyDown(code) {
      if (code === "KeyW" || code === "ArrowUp") {
        this.keys.up = true;
        this.path = [];
      } else if (code === "KeyS" || code === "ArrowDown") {
        this.keys.down = true;
        this.path = [];
      } else if (code === "KeyA" || code === "ArrowLeft") {
        this.keys.left = true;
        this.path = [];
      } else if (code === "KeyD" || code === "ArrowRight") {
        this.keys.right = true;
        this.path = [];
      } else if (code === "Space") {
        this.attack();
      } else if (code === "Digit1") {
        this.triggerEmote("wonder");
      } else if (code === "Digit2") {
        this.triggerEmote("roar");
      } else if (code === "Digit3") {
        this.triggerEmote("eat");
      } else if (code === "Digit4") {
        this.triggerEmote("sleep");
      } else if (code === "Digit5") {
        this.triggerEmote("work");
      } else if (code === "Equal" || code === "NumpadAdd") {
        this.changeLevel(1);
      } else if (code === "Minus" || code === "NumpadSubtract") {
        this.changeLevel(-1);
      }
    }

    handleKeyUp(code) {
      if (code === "KeyW" || code === "ArrowUp") this.keys.up = false;
      else if (code === "KeyS" || code === "ArrowDown") this.keys.down = false;
      else if (code === "KeyA" || code === "ArrowLeft") this.keys.left = false;
      else if (code === "KeyD" || code === "ArrowRight") this.keys.right = false;
    }

    attack() {
      if (this.isAttacking) return;
      this.isAttacking = true;
      this.activeEmote = null;
      this.path = [];
      this.setAnim(`attack_${this.facing}`, true);
      this._triggerAttackSparks();
    }

    triggerEmote(emoteName) {
      if (!ANIMS[emoteName] || this.isAttacking) return;
      this.path = [];
      if (this.activeEmote === emoteName) {
        this.activeEmote = null;
        this.setAnim(`walk_${this.facing}`, true);
        return;
      }
      this.activeEmote = emoteName;
      this.setAnim(emoteName, true);
    }

    _getActiveCols(animName) {
      const def = ANIMS[animName] || ANIMS.walk_down;
      // Dùng 3 khung bước đều cho Sói 4 chân khi đi ngang để dáng đứng idle và bước đi tự nhiên
      if (this.level <= 6) {
        if (animName === "walk_down") return this.lastHorizontalFacing === -1 ? [0, 1] : [2, 3];
        if (animName === "walk_up") return this.lastHorizontalFacing === -1 ? [4, 5] : [6, 7];
        if (animName === "walk_right") return [1, 2, 3];
        if (animName === "walk_left") return [5, 6, 7];
        if (animName === "wonder") return [0, 1, 3];
        if (animName === "attack_up") return [4, 5, 7];
      }
      return def.cols;
    }

    update(deltaTime, bounds = null) {
      const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(deltaTime) ? deltaTime : 0.016));
      if (this.evolveFlashTimer > 0) {
        this.evolveFlashTimer = Math.max(0, this.evolveFlashTimer - dt);
      }

      // 1. Điều khiển bàn phím hoặc A* Pathfinding
      let dx = 0;
      let dy = 0;
      if (this.keys.left) dx -= 1;
      if (this.keys.right) dx += 1;
      if (this.keys.up) dy -= 1;
      if (this.keys.down) dy += 1;

      if (!this.isAttacking) {
        if (dx !== 0 || dy !== 0) {
          this.activeEmote = null;
          this.isMoving = true;
          const len = Math.hypot(dx, dy);
          const vx = (dx / len) * this.speed;
          const vy = (dy / len) * this.speed;
          this.x += vx * dt;
          this.y += vy * dt;
          const dirRes = resolveDirectionWithHysteresis(vx, vy, this.facing, this.lastHorizontalFacing);
          this.facing = dirRes.moveDir;
          if (this.facing === "left" || this.facing === "right") {
            this.lastHorizontalFacing = this.facing === "left" ? -1 : 1;
          }
          this.setAnim(`walk_${this.facing}`, false);
        } else if (this.path.length > 0 && this.pathIndex < this.path.length) {
          const wp = this.path[this.pathIndex];
          const pdx = wp.x - this.x;
          const pdy = wp.y - this.y;
          const dist = Math.hypot(pdx, pdy);
          const step = this.speed * dt;
          if (dist <= Math.max(6, step)) {
            this.x = wp.x;
            this.y = wp.y;
            this.pathIndex += 1;
            if (this.pathIndex >= this.path.length) {
              this.path = [];
              this.pathIndex = 0;
              this.isMoving = false;
            }
          } else {
            this.activeEmote = null;
            this.isMoving = true;
            const vx = (pdx / dist) * this.speed;
            const vy = (pdy / dist) * this.speed;
            this.x += vx * dt;
            this.y += vy * dt;
            const dirRes = resolveDirectionWithHysteresis(vx, vy, this.facing, this.facing === "left" ? -1 : 1);
            this.facing = dirRes.moveDir;
            this.setAnim(`walk_${this.facing}`, false);
          }
        } else {
          this.isMoving = false;
          if (!this.activeEmote) {
            this.setAnim(`walk_${this.facing}`, false);
            this.frameIndex = 0;
            this.frameTimer = 0;
          }
        }
      }

      if (bounds) {
        this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
        this.y = Math.max(bounds.minY, Math.min(bounds.maxY, this.y));
      }

      // 2. Cập nhật khung hình hoạt ảnh
      const def = ANIMS[this.currentAnim] || ANIMS.walk_down;
      const cols = this._getActiveCols(this.currentAnim);
      const shouldAdvance = this.isAttacking || this.isMoving || Boolean(this.activeEmote);

      if (shouldAdvance) {
        this.frameTimer += dt;
        const frameDuration = 1 / Math.max(1, def.fps);
        while (this.frameTimer >= frameDuration) {
          this.frameTimer -= frameDuration;
          this.frameIndex += 1;
          if (this.frameIndex >= cols.length) {
            if (this.isAttacking || !def.loop) {
              this.isAttacking = false;
              this.frameIndex = 0;
              this.frameTimer = 0;
              this.setAnim(`walk_${this.facing}`, true);
              break;
            } else {
              this.frameIndex = 0;
            }
          }
        }
      } else {
        this.frameIndex = 0;
        this.frameTimer = 0;
      }

      // 3. Cập nhật Proton.js (bật emitter tụ điện khi roar)
      if (this.roarEmitter) {
        this.roarEmitter.p.x = this.x;
        this.roarEmitter.p.y = this.y - this.displayHeight * 0.46;
        const shouldRoarEmit = this.currentAnim === "roar";
        if (shouldRoarEmit && !this._roarEmitting) {
          this.roarEmitter.emit();
          this._roarEmitting = true;
        } else if (!shouldRoarEmit && this._roarEmitting) {
          this.roarEmitter.stop();
          this._roarEmitting = false;
        }
      }
      if (this.proton) {
        this.proton.update(dt);
      }
    }

    draw(ctx) {
      const sheet = this.getActiveSpriteSheet();
      if (!isImageReady(sheet)) return;

      const def = ANIMS[this.currentAnim] || ANIMS.walk_down;
      const cols = this._getActiveCols(this.currentAnim);
      const safeIdx = Math.max(0, Math.min(cols.length - 1, this.frameIndex));
      const col = cols[safeIdx];
      const slice = computeSpriteSlice(
        sheet.naturalWidth || sheet.width,
        sheet.naturalHeight || sheet.height,
        col,
        def.row
      );

      const dw = this.displayWidth;
      const dh = this.displayHeight;
      const drawX = Math.round(this.x - dw * slice.anchorRatioX);
      const drawY = Math.round(this.y - dh * slice.anchorRatioY);

      ctx.save();
      // Bóng đổ mặt đất dưới tâm chân
      ctx.fillStyle = "rgba(6, 14, 24, 0.42)";
      ctx.beginPath();
      ctx.ellipse(Math.round(this.x), Math.round(this.y), Math.round(dw * 0.25), Math.round(dh * 0.08), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sheet, slice.sx, slice.sy, slice.sw, slice.sh, drawX, drawY, dw, dh);

      // Chớp sáng tiến hóa Lv 6 -> Lv 7
      if (this.evolveFlashTimer > 0) {
        const alpha = Math.min(0.85, (this.evolveFlashTimer / 0.75) * 0.85);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        ctx.drawImage(sheet, slice.sx, slice.sy, slice.sw, slice.sh, drawX, drawY, dw, dh);
      }
      ctx.restore();
    }
  }

  const WolfAnimCore = {
    SHEET_COLS,
    SHEET_ROWS,
    CELL_WIDTH,
    CELL_HEIGHT,
    FOOT_ANCHOR_X,
    FOOT_ANCHOR_Y,
    ANIMS,
    clampLevel,
    getSheetFormForLevel,
    didCrossEvolution,
    resolveDirectionWithHysteresis,
    resolveCreatureMasterAnim,
    selectFrameIndex,
    computeSpriteSlice,
    resolveProtonConstructor,
  };

  global.WolfAnimCore = WolfAnimCore;
  global.SnowWolfAnimator = SnowWolfAnimator;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { WolfAnimCore, SnowWolfAnimator };
  }
})(typeof window !== "undefined" ? window : globalThis);

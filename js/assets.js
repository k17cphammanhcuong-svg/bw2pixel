/**
 * js/assets.js
 * - Nạp tài nguyên Pixel Art trong thư mục assets/
 * - Hàm removeBackground(img, tolerance=30) tách nền tự động bằng Offscreen Canvas từ góc (0,0)
 * - Bộ tổng hợp âm thanh 8-bit tự sinh bằng Web Audio API (nhặt, ném, vuốt ve, tát, ăn, bắn nước)
 * - Luôn giữ imageSmoothingEnabled = false cho đồ họa Hi-Bit Pixel Art sắc nét.
 */
(function (global) {
  "use strict";

  const ASSET_MANIFEST = {
    snow_wolf_master: "assets/snow_wolf_master_4frames.webp?v=4",
    wolf_good_master: "assets/wolf_good_master_4frames_v2.webp?v=4",
    wolf_good: "assets/wolf_good.png",
    wolf_evil: "assets/wolf_evil.png",
    villager_male: "assets/villager_male.png",
    villager_female: "assets/villager_female.png",
    island_altar: "assets/island/altar.png",
    island_house: "assets/island/house.png",
    island_granary: "assets/island/granary.png",
    island_shrine: "assets/island/shrine.png",
    island_wonder: "assets/island/wonder.png",
    island_tower: "assets/island/tower.png",
    island_tree_oak: "assets/island/tree_oak.png",
    island_tree_pine: "assets/island/tree_pine.png",
    island_ore_crystal: "assets/island/ore_crystal.png",
    island_boat: "assets/island/boat.png",
    island_mine_tunnel: "assets/island/mine_tunnel.png",
    island_windmill: "assets/island/windmill.png",
    island_market: "assets/island/market.png",
    island_school: "assets/island/school.png",
  };

  const ISLAND_EVIL_KEYS = [
    "island_altar",
    "island_shrine",
    "island_wonder",
    "island_tower",
    "island_market",
    "island_school",
    "island_tree_oak",
    "island_tree_pine",
    "island_ore_crystal",
  ];

  function createOffscreen(width, height) {
    if (typeof OffscreenCanvas !== "undefined") {
      return new OffscreenCanvas(width, height);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function isDrawableReady(source) {
    if (!source) return false;
    if (typeof HTMLImageElement !== "undefined" && source instanceof HTMLImageElement) {
      return source.complete && source.naturalWidth > 0 && source.naturalHeight > 0;
    }
    return (source.width || 0) > 0 && (source.height || 0) > 0;
  }

  /**
   * Tách nền tự động cho ảnh sprite Pixel Art:
   * - Lấy màu tại pixel góc trên cùng bên trái (0, 0).
   * - Chuyển toàn bộ pixel trùng màu đó (trong ngưỡng tolerance ~30) thành trong suốt (alpha = 0).
   * - Làm sạch thêm viền chroma-key hồng tím (#FF00FF) còn sót quanh ảnh RGBA.
   * - Đo bounding box thực của nhân vật để căn chân chính xác lên mặt đất.
   */
  function removeBackground(img, tolerance = 30, skipPixelScanIfTransparent = false) {
    if (!isDrawableReady(img)) {
      return null;
    }
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;
    const defaultBbox = { x: 0, y: 0, w: width, h: height };

    const offscreen = createOffscreen(width, height);
    const ctx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return isDrawableReady(img) ? { canvas: img, width, height, bbox: defaultBbox } : null;
    }
    ctx.imageSmoothingEnabled = false;

    let drewToCanvas = false;
    try {
      ctx.drawImage(img, 0, 0, width, height);
      drewToCanvas = true;

      // Kiểm tra nhanh pixel góc (0,0): nếu ảnh sheet Sói đã tách nền trong suốt sẵn -> không cần quét 500k pixel!
      if (skipPixelScanIfTransparent) {
        const corner = ctx.getImageData(0, 0, 1, 1).data;
        if (corner[3] === 0) {
          return { canvas: offscreen, width, height, bbox: defaultBbox };
        }
      }

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];
      const bgA = data[3];
      const hasOpaqueCorner = bgA > 10;
      const tolSq = tolerance * tolerance;

      let minX = width;
      let minY = height;
      let maxX = 0;
      let maxY = 0;
      let modified = false;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const a = data[i + 3];
          if (a === 0) continue;

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          let shouldRemove = false;

          if (hasOpaqueCorner) {
            const dr = r - bgR;
            const dg = g - bgG;
            const db = b - bgB;
            if (dr * dr + dg * dg + db * db <= tolSq) {
              shouldRemove = true;
            }
          }

          if (!shouldRemove) {
            if (r > 135 && b > 135 && g < 115 && r - g > 45 && b - g > 45) {
              shouldRemove = true;
            }
          }

          if (shouldRemove) {
            data[i + 3] = 0;
            modified = true;
          } else {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (modified) {
        ctx.putImageData(imageData, 0, 0);
      }

      const bbox =
        maxX >= minX && maxY >= minY
          ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
          : defaultBbox;

      return { canvas: offscreen, width, height, bbox };
    } catch (_securityErr) {
      if (drewToCanvas) {
        return { canvas: offscreen, width, height, bbox: defaultBbox };
      }
      return isDrawableReady(img) ? { canvas: img, width, height, bbox: defaultBbox } : null;
    }
  }



  /**
   * Tạo biến thể Bóng Tối / Hắc Diện Thạch cho công trình & cây cối khi hòn đảo chuyển sang Ác:
   * - Tinh thể lam / cổ ngữ xanh -> Lửa dung nham đỏ cam phát sáng
   * - Tán lá xanh rậm -> Tán lá héo tro xám ám khói đỏ đồng
   * - Đá cẩm thạch sáng -> Đá bazan sẫm màu
   */
  function createEvilIslandSprite(sprite, key) {
    const { canvas: srcCanvas, width, height, bbox } = sprite;
    const out = createOffscreen(width, height);
    const ctx = out.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(srcCanvas, 0, 0);

    const isTree = key === "island_tree_oak" || key === "island_tree_pine";
    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];

        const isCyanCrystal = (g - r) > 36 && (b - r) > 36 && g > 130 && b > 140;
        if (isCyanCrystal) {
          const core = g > 215 && b > 215;
          d[i] = 255;
          d[i + 1] = core ? 185 : Math.min(130, Math.round(g * 0.42 + 18));
          d[i + 2] = core ? 52 : 20;
        } else if (isTree && g > r + 10 && g > b + 6) {
          // Tán lá xanh -> Lá khô cháy xám tro & đỏ đồng âm ỉ
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          d[i] = Math.min(255, Math.round(lum * 0.62 + 22));
          d[i + 1] = Math.min(255, Math.round(lum * 0.36 + 10));
          d[i + 2] = Math.min(255, Math.round(lum * 0.34 + 12));
        } else {
          // Đá & thân cây -> Sẫm hơn theo tông hắc diện thạch (vẫn giữ sắc vàng đồng)
          const isGold = r > 165 && g > 115 && b < 110 && (r - b) > 55;
          if (isGold) {
            d[i] = Math.min(255, Math.round(r * 1.05));
            d[i + 1] = Math.round(g * 0.66);
            d[i + 2] = Math.round(b * 0.45);
          } else {
            d[i] = Math.round(r * 0.52);
            d[i + 1] = Math.round(g * 0.48);
            d[i + 2] = Math.round(b * 0.54);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } catch (_err) {}

    return { canvas: out, width, height, bbox };
  }



  class AssetManager {
    constructor(manifest = ASSET_MANIFEST) {
      this.manifest = manifest;
      this.sprites = {};
      this.loadedCount = 0;
      this.totalCount = Object.keys(manifest).length;
    }

    loadImage(src, retries = 3) {
      const attempt = (left) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = async () => {
            try {
              if (typeof img.decode === "function") {
                await img.decode();
              }
            } catch (_decodeErr) {
              // Nếu decode lỗi dù onload đã chạy, kiểm tra lại naturalWidth ở bước dưới
            }
            if (isDrawableReady(img)) {
              resolve(img);
            } else if (left > 0) {
              setTimeout(() => attempt(left - 1).then(resolve, reject), 120);
            } else {
              reject(new Error(`Ảnh lỗi không thể giải mã: ${src}`));
            }
          };
          img.onerror = () => {
            if (left > 0) {
              setTimeout(() => attempt(left - 1).then(resolve, reject), 160);
            } else {
              reject(new Error(`Không thể tải ảnh: ${src}`));
            }
          };
          const baseUrl = src.includes("island/") ? `${src}?v=20261209p` : src;
          const retryTag = left < retries ? `${baseUrl.includes("?") ? "&" : "?"}r=${retries - left}` : "";
          img.src = `${baseUrl}${retryTag}`;
        });
      return attempt(retries);
    }

    _processLoadedSprite(key, img, tolerance = 30) {
      if (!img) return null;
      const isSheet = key.includes("snow_wolf") || key.includes("wolf_good_master") || key.includes("master") || key.includes("spritesheet");
      const processed = isSheet
        ? { canvas: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }
        : removeBackground(img, tolerance, false);
      if (!processed || !isDrawableReady(processed.canvas)) return null;

      const isIslandEvil = ISLAND_EVIL_KEYS.includes(key);
      if (isIslandEvil) {
        this.sprites[`${key}_evil`] = createEvilIslandSprite(processed, key);
      }
      this.sprites[key] = processed;
      return processed;
    }

    async loadAll(onProgress, tolerance = 30) {
      const entries = Object.entries(this.manifest);
      this.loadedCount = 0;
      this.totalCount = entries.length;

      const loadedImgs = [];
      const BATCH_SIZE = 8;
      for (let start = 0; start < entries.length; start += BATCH_SIZE) {
        const slice = entries.slice(start, start + BATCH_SIZE);
        const batchResults = await Promise.all(
          slice.map(async ([key, src]) => {
            try {
              const img = await this.loadImage(src, 3);
              return [key, img];
            } catch (err) {
              console.warn(`[Assets] Bỏ qua sprite lỗi (${key}):`, err.message);
              return [key, null];
            }
          })
        );
        loadedImgs.push(...batchResults);
      }

      for (let i = 0; i < loadedImgs.length; i++) {
        const [key, img] = loadedImgs[i];
        this._processLoadedSprite(key, img, tolerance);
        this.loadedCount += 1;
        if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        if (i % 6 === 5) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      return this.sprites;
    }

    prewarmEvilWolfSheets() {}

    get(key) {
      if (typeof key !== "string") return null;
      const cached = this.sprites[key];
      return cached && isDrawableReady(cached.canvas) ? cached : null;
    }
  }

  /* ==========================================================================
   * BỘ TỔNG HỢP ÂM THANH 8-BIT (WEB AUDIO API)
   * ========================================================================== */
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.ambienceNodes = null;
      this.ambienceTime = 0;
      this.ambienceCricketTimer = 2.6;
      this.ambienceDrumTimer = 0.25;
      this._lastAmbienceMode = "idle";
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.noiseBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const out = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          out[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    playTone({ freq = 440, endFreq = null, duration = 0.1, type = "square", volume = 0.08, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const nowMs = performance.now();
      if (delay === 0 && this._lastToneMs && nowMs - this._lastToneMs < 40) return;
      if (delay === 0) this._lastToneMs = nowMs;

      try {
        const start = ctx.currentTime + Math.max(0, delay);
        const safeDur = Math.max(0.02, Math.min(2.0, duration));
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freq), start);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + safeDur);
        }

        gain.gain.setValueAtTime(Math.max(0.001, volume), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + safeDur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + safeDur + 0.01);
      } catch {}
    }

    playNoise({ duration = 0.12, filterFreq = 1200, filterType = "bandpass", volume = 0.12, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;

      const start = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(start);
      src.stop(start + duration + 0.01);
    }

    /** Âm nhặt vật lên */
    pickup() {
      this.playTone({ freq: 280, endFreq: 560, duration: 0.09, type: "square", volume: 0.07 });
      this.playTone({ freq: 560, endFreq: 740, duration: 0.07, type: "triangle", volume: 0.06, delay: 0.06 });
    }

    /** Âm vẩy tay ném vật đi */
    throwObj() {
      this.playTone({ freq: 520, endFreq: 160, duration: 0.14, type: "triangle", volume: 0.09 });
      this.playNoise({ duration: 0.09, filterFreq: 1600, filterType: "highpass", volume: 0.06 });
    }

    /** Âm nảy khi chạm mặt đất */
    bounce(strength = 1) {
      const vol = Math.min(0.11, 0.04 + strength * 0.06);
      this.playTone({ freq: 145, endFreq: 58, duration: 0.08, type: "triangle", volume: vol });
    }

    /** Âm rơi tũm xuống biển */
    splash() {
      this.playNoise({ duration: 0.22, filterFreq: 900, filterType: "bandpass", volume: 0.14 });
      this.playTone({ freq: 240, endFreq: 70, duration: 0.18, type: "sine", volume: 0.08 });
    }

    /** Âm vuốt ve êm dịu */
    pet() {
      this.playTone({ freq: 523, endFreq: 659, duration: 0.1, type: "triangle", volume: 0.07 });
      this.playTone({ freq: 659, endFreq: 784, duration: 0.12, type: "sine", volume: 0.07, delay: 0.07 });
    }

    /** Âm tát "BỐP" mạnh mẽ */
    slap() {
      this.playNoise({ duration: 0.1, filterFreq: 1500, filterType: "bandpass", volume: 0.2 });
      this.playTone({ freq: 190, endFreq: 48, duration: 0.14, type: "sawtooth", volume: 0.14 });
    }

    /** Âm Sói nhai / ăn */
    eat(isEvilMeal = false) {
      if (isEvilMeal) {
        this.playTone({ freq: 160, endFreq: 90, duration: 0.1, type: "sawtooth", volume: 0.1 });
        this.playTone({ freq: 130, endFreq: 65, duration: 0.14, type: "sawtooth", volume: 0.11, delay: 0.11 });
      } else {
        this.playTone({ freq: 290, endFreq: 210, duration: 0.07, type: "square", volume: 0.06 });
        this.playTone({ freq: 340, endFreq: 230, duration: 0.07, type: "square", volume: 0.06, delay: 0.09 });
        this.playTone({ freq: 420, endFreq: 310, duration: 0.08, type: "triangle", volume: 0.07, delay: 0.18 });
      }
    }

    /** Âm khi Sói cập nhật bài học Reinforcement Learning */
    learn(rewarded) {
      if (rewarded) {
        [523, 659, 784].forEach((f, i) =>
          this.playTone({ freq: f, duration: 0.09, type: "triangle", volume: 0.07, delay: i * 0.06 })
        );
      } else {
        [330, 247, 185].forEach((f, i) =>
          this.playTone({ freq: f, duration: 0.1, type: "sawtooth", volume: 0.07, delay: i * 0.06 })
        );
      }
    }

    /** Âm biến đổi hình dạng Thiện <-> Ác */
    morph(toEvil) {
      if (toEvil) {
        this.playTone({ freq: 240, endFreq: 65, duration: 0.35, type: "sawtooth", volume: 0.11 });
      } else {
        this.playTone({ freq: 330, endFreq: 880, duration: 0.32, type: "triangle", volume: 0.1 });
      }
    }

    /** Âm chặt cây (tiếng rìu gỗ 8-bit) */
    chop() {
      this.playNoise({ duration: 0.06, filterFreq: 850, filterType: "bandpass", volume: 0.1 });
      this.playTone({ freq: 185, endFreq: 82, duration: 0.07, type: "square", volume: 0.06 });
    }

    /** Âm gõ búa xây nhà */
    build() {
      this.playTone({ freq: 420, endFreq: 210, duration: 0.055, type: "triangle", volume: 0.06 });
      this.playNoise({ duration: 0.04, filterFreq: 1900, filterType: "highpass", volume: 0.05 });
    }

    /** Âm hoàn thành xây nhà gỗ */
    buildDone() {
      [392, 494, 587, 784].forEach((f, idx) =>
        this.playTone({ freq: f, duration: 0.11, type: "triangle", volume: 0.075, delay: idx * 0.065 })
      );
    }

    /** Âm Phép Mưa (hạt nước & hợp âm êm dịu) */
    rain() {
      this.playNoise({ duration: 0.24, filterFreq: 1800, filterType: "bandpass", volume: 0.07 });
      [587, 740, 880].forEach((f, idx) =>
        this.playTone({ freq: f, endFreq: f * 1.05, duration: 0.14, type: "sine", volume: 0.055, delay: idx * 0.07 })
      );
    }

    /** Âm Phép Sét đánh (tiếng nổ chói & sấm rền 8-bit) */
    thunder() {
      this.playNoise({ duration: 0.24, filterFreq: 2200, filterType: "highpass", volume: 0.22 });
      this.playNoise({ duration: 0.25, filterFreq: 280, filterType: "lowpass", volume: 0.22, delay: 0.06 });
      this.playTone({ freq: 620, endFreq: 42, duration: 0.28, type: "sawtooth", volume: 0.13 });
    }

    /** Âm phong nghề (Disciple assigned) */
    assignJob() {
      this.playTone({ freq: 440, duration: 0.07, type: "triangle", volume: 0.07 });
      this.playTone({ freq: 660, duration: 0.11, type: "triangle", volume: 0.08, delay: 0.06 });
    }

    /** Âm đặt bản thiết kế công trình */
    blueprint() {
      this.playTone({ freq: 350, endFreq: 520, duration: 0.09, type: "square", volume: 0.06 });
    }

    /** Âm báo thiếu tài nguyên / Mana */
    error() {
      this.playTone({ freq: 180, endFreq: 120, duration: 0.12, type: "sawtooth", volume: 0.07 });
    }

    /** Âm Thần thú lớn sang giai đoạn mới */
    growUp() {
      [330, 440, 554, 659, 880].forEach((f, idx) =>
        this.playTone({ freq: f, duration: 0.12, type: "triangle", volume: 0.08, delay: idx * 0.07 })
      );
    }

    /** Âm Tuyệt kỹ Bạch Lang: Tiếng Hú Chúc Phúc */
    creatureBless() {
      this.playTone({ freq: 340, endFreq: 760, duration: 0.28, type: "triangle", volume: 0.11 });
      this.playTone({ freq: 680, endFreq: 520, duration: 0.35, type: "sine", volume: 0.09, delay: 0.18 });
      [587, 740, 880].forEach((f, i) =>
        this.playTone({ freq: f, duration: 0.15, type: "sine", volume: 0.06, delay: 0.25 + i * 0.07 })
      );
    }

    /** Âm Tuyệt kỹ Hỏa Lang: Gầm Lửa Dung Nham */
    creatureInferno() {
      this.playNoise({ duration: 0.28, filterFreq: 480, filterType: "lowpass", volume: 0.22 });
      this.playTone({ freq: 210, endFreq: 52, duration: 0.38, type: "sawtooth", volume: 0.14 });
      this.playTone({ freq: 140, endFreq: 42, duration: 0.34, type: "square", volume: 0.1, delay: 0.1 });
    }

    /** Âm nhảy múa làm dân vui */
    dance() {
      [440, 554, 659, 554].forEach((f, i) =>
        this.playTone({ freq: f, duration: 0.08, type: "triangle", volume: 0.06, delay: i * 0.07 })
      );
    }

    /** Âm gầm hù dọa dân */
    roar() {
      this.playTone({ freq: 175, endFreq: 68, duration: 0.26, type: "sawtooth", volume: 0.12 });
      this.playNoise({ duration: 0.18, filterFreq: 600, filterType: "bandpass", volume: 0.12 });
    }

    /** Âm hú cảnh báo / khai chiến uy nghiêm của Sói Thần */
    wolfHowl(isEvil = false) {
      if (isEvil) {
        this.roar();
        this.playTone({ freq: 145, endFreq: 52, duration: 0.34, type: "sawtooth", volume: 0.11, delay: 0.08 });
      } else {
        this.playTone({ freq: 290, endFreq: 490, duration: 0.22, type: "triangle", volume: 0.1 });
        this.playTone({ freq: 490, endFreq: 370, duration: 0.28, type: "sine", volume: 0.09, delay: 0.18 });
      }
    }

    /** Âm bước chân nặng nề, uy nghiêm khi Sói hóa hình 2 chân (Mức 7-10) */
    heavyStep(isMega = false) {
      const vol = isMega ? 0.085 : 0.055;
      this.playTone({ freq: isMega ? 78 : 92, endFreq: 34, duration: isMega ? 0.14 : 0.11, type: "triangle", volume: vol });
      this.playNoise({ duration: 0.055, filterFreq: isMega ? 240 : 320, filterType: "lowpass", volume: vol * 0.7 });
    }

    /** Âm chơi ném-nhặt vui vẻ */
    fetch() {
      this.playTone({ freq: 480, endFreq: 720, duration: 0.09, type: "triangle", volume: 0.08 });
      this.playTone({ freq: 720, endFreq: 960, duration: 0.1, type: "sine", volume: 0.07, delay: 0.07 });
    }

    /** Âm thưởng Bánh Thưởng (nhai giòn + chime vui) */
    treat() {
      this.playTone({ freq: 380, endFreq: 260, duration: 0.06, type: "square", volume: 0.06 });
      this.playTone({ freq: 460, endFreq: 310, duration: 0.06, type: "square", volume: 0.06, delay: 0.07 });
      [587, 784, 988].forEach((f, i) =>
        this.playTone({ freq: f, duration: 0.1, type: "triangle", volume: 0.07, delay: 0.14 + i * 0.055 })
      );
    }

    /** Âm Còi Quát Nhẹ (nghiêm khắc, không gây đau) */
    scold() {
      this.playTone({ freq: 880, endFreq: 620, duration: 0.09, type: "square", volume: 0.07 });
      this.playTone({ freq: 620, endFreq: 420, duration: 0.12, type: "square", volume: 0.07, delay: 0.1 });
    }

    /** Âm Roi Sét Kỷ Luật (tia điện giật lách tách) */
    whip() {
      this.playNoise({ duration: 0.14, filterFreq: 2600, filterType: "highpass", volume: 0.22 });
      this.playTone({ freq: 920, endFreq: 140, duration: 0.12, type: "sawtooth", volume: 0.13 });
      this.playTone({ freq: 520, endFreq: 75, duration: 0.15, type: "square", volume: 0.12, delay: 0.06 });
    }

    /** Âm Tháp Canh bắn cung tên ánh sáng */
    arrow() {
      this.playTone({ freq: 960, endFreq: 420, duration: 0.09, type: "triangle", volume: 0.065 });
      this.playNoise({ duration: 0.05, filterFreq: 2800, filterType: "highpass", volume: 0.05 });
    }

    /** Âm va chạm chiến đấu (nặng khi Boss/Sói đánh) */
    hit(heavy = false) {
      if (heavy) {
        this.playNoise({ duration: 0.13, filterFreq: 520, filterType: "lowpass", volume: 0.18 });
        this.playTone({ freq: 185, endFreq: 55, duration: 0.14, type: "sawtooth", volume: 0.12 });
      } else {
        this.playNoise({ duration: 0.08, filterFreq: 1100, filterType: "bandpass", volume: 0.1 });
        this.playTone({ freq: 290, endFreq: 110, duration: 0.08, type: "square", volume: 0.07 });
      }
    }

    /** Âm tù và cảnh báo đợt quái đổ bộ */
    warHorn() {
      this.playTone({ freq: 146, endFreq: 138, duration: 0.42, type: "sawtooth", volume: 0.12 });
      this.playTone({ freq: 220, endFreq: 206, duration: 0.46, type: "triangle", volume: 0.09, delay: 0.06 });
      this.playTone({ freq: 146, endFreq: 122, duration: 0.42, type: "sawtooth", volume: 0.1, delay: 0.42 });
    }

    /** Âm khải hoàn khi đẩy lùi xong 1 đợt xâm lăng */
    victory() {
      [523, 659, 784, 1046].forEach((f, i) =>
        this.playTone({ freq: f, duration: i === 3 ? 0.28 : 0.11, type: "triangle", volume: 0.095, delay: i * 0.085 })
      );
    }

    /** Tạo lớp nhiễu sóng biển & gió đêm êm dịu (chỉ gọi khi AudioContext đã running) */
    _initAmbienceNodes() {
      if (this.ambienceNodes || !this.ctx || this.ctx.state !== "running") return this.ambienceNodes;
      try {
        const ctx = this.ctx;
        const len = Math.floor(ctx.sampleRate * 2.0);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const out = buf.getChannelData(0);
        // Pink noise (Paul Kellet filter) mềm mại, tự nhiên cho tiếng sóng & gió
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        }

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);

        // Kênh sóng biển (lowpass ấm)
        const oceanSrc = ctx.createBufferSource();
        oceanSrc.buffer = buf;
        oceanSrc.loop = true;
        const oceanFilter = ctx.createBiquadFilter();
        oceanFilter.type = "lowpass";
        oceanFilter.frequency.setValueAtTime(380, ctx.currentTime);
        const oceanGain = ctx.createGain();
        oceanGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        oceanSrc.connect(oceanFilter);
        oceanFilter.connect(oceanGain);
        oceanGain.connect(masterGain);
        oceanSrc.start();

        // Kênh gió đêm dịu nhẹ (bandpass hẹp)
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = buf;
        windSrc.loop = true;
        const windFilter = ctx.createBiquadFilter();
        windFilter.type = "bandpass";
        windFilter.frequency.setValueAtTime(620, ctx.currentTime);
        windFilter.Q.setValueAtTime(2.0, ctx.currentTime);
        const windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(masterGain);
        windSrc.start();

        this.ambienceNodes = {
          masterGain,
          oceanSrc,
          oceanFilter,
          oceanGain,
          windSrc,
          windFilter,
          windGain,
        };
      } catch {
        this.ambienceNodes = null;
      }
      return this.ambienceNodes;
    }

    /** Tắt tiếng môi trường ngay lập tức (khi bấm Mute) */
    stopAmbience(immediate = true) {
      if (!this.ambienceNodes || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const g = this.ambienceNodes.masterGain.gain;
        g.cancelScheduledValues(now);
        if (immediate) {
          g.setValueAtTime(0.0001, now);
        } else {
          g.setTargetAtTime(0.0001, now, 0.08);
        }
      } catch {}
    }

    /** Tiếng dế đêm rất dịu cách quãng (không chói) */
    _playCricketChirp() {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      try {
        const ctx = this.ctx;
        const baseFreq = 3550 + Math.random() * 420;
        const pulses = Math.random() < 0.5 ? 2 : 3;
        for (let i = 0; i < pulses; i++) {
          const start = ctx.currentTime + i * 0.068;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(baseFreq, start);
          osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, start + 0.042);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.0085, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.048);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.055);
        }
      } catch {}
    }

    /** Nhịp trống trầm khi có Đợt Quái hoặc Thủy Quái Kraken */
    _playCombatDrum(isKraken = false) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      try {
        const ctx = this.ctx;
        const start = ctx.currentTime;
        const dur = isKraken ? 0.26 : 0.19;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(isKraken ? 68 : 88, start);
        osc.frequency.exponentialRampToValueAtTime(isKraken ? 27 : 36, start + dur);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(isKraken ? 0.052 : 0.036, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);

        if (isKraken) {
          const sub = ctx.createOscillator();
          const subGain = ctx.createGain();
          sub.type = "triangle";
          sub.frequency.setValueAtTime(44, start);
          sub.frequency.exponentialRampToValueAtTime(24, start + 0.3);
          subGain.gain.setValueAtTime(0.001, start);
          subGain.gain.linearRampToValueAtTime(0.024, start + 0.018);
          subGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.3);
          sub.connect(subGain);
          subGain.connect(ctx.destination);
          sub.start(start);
          sub.stop(start + 0.32);
        }
      } catch {}
    }

    /** Cập nhật âm thanh môi trường động theo Ngày/Đêm & Chiến đấu/Kraken */
    updateAmbience(dt, state = {}) {
      const { isNight = false, isCombat = false, hasKraken = false } = state || {};
      this._lastAmbienceMode = hasKraken ? "kraken" : isCombat ? "combat" : isNight ? "night" : "day";

      if (this.muted || !this.ctx || this.ctx.state !== "running") {
        if (this.ambienceNodes) this.stopAmbience(true);
        return;
      }

      const nodes = this._initAmbienceNodes();
      if (!nodes) return;

      const stepDt = Math.min(0.15, Math.max(0, dt || 0));
      this.ambienceTime += stepDt;
      const now = this.ctx.currentTime;
      const waveLfo = 0.5 + 0.5 * Math.sin(this.ambienceTime * 0.45);
      const breezeLfo = 0.5 + 0.5 * Math.sin(this.ambienceTime * 0.27 + 1.3);

      try {
        nodes.masterGain.gain.setTargetAtTime(1.0, now, 0.14);

        if (isNight) {
          // Ban đêm: giảm tiếng sóng, nổi gió đêm rất dịu + dế cách quãng
          nodes.oceanGain.gain.setTargetAtTime(0.0045 + waveLfo * 0.0045, now, 0.22);
          nodes.oceanFilter.frequency.setTargetAtTime(240 + waveLfo * 95, now, 0.25);
          nodes.windGain.gain.setTargetAtTime(0.006 + breezeLfo * 0.0065, now, 0.25);
          nodes.windFilter.frequency.setTargetAtTime(520 + breezeLfo * 210, now, 0.3);
        } else {
          // Ban ngày: sóng biển rì rào rất nhẹ dao động theo sin
          nodes.oceanGain.gain.setTargetAtTime(0.011 + waveLfo * 0.013, now, 0.2);
          nodes.oceanFilter.frequency.setTargetAtTime(340 + waveLfo * 185, now, 0.22);
          nodes.windGain.gain.setTargetAtTime(0.0012 + breezeLfo * 0.0012, now, 0.25);
          nodes.windFilter.frequency.setTargetAtTime(680, now, 0.3);
        }
      } catch {}

      if (isNight && !isCombat && !hasKraken) {
        this.ambienceCricketTimer -= stepDt;
        if (this.ambienceCricketTimer <= 0) {
          this._playCricketChirp();
          this.ambienceCricketTimer = 3.2 + Math.random() * 2.8;
        }
      } else {
        this.ambienceCricketTimer = Math.max(this.ambienceCricketTimer, 1.4);
      }

      if (isCombat || hasKraken) {
        this.ambienceDrumTimer -= stepDt;
        if (this.ambienceDrumTimer <= 0) {
          this._playCombatDrum(Boolean(hasKraken));
          this.ambienceDrumTimer = hasKraken ? 0.8 : 0.74;
        }
      } else {
        this.ambienceDrumTimer = 0.25;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopAmbience(true);
      } else if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.muted;
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.ASSET_MANIFEST = ASSET_MANIFEST;
  global.BW2.createOffscreen = createOffscreen;
  global.BW2.isDrawableReady = isDrawableReady;
  global.BW2.removeBackground = removeBackground;
  global.BW2.AssetManager = AssetManager;
  global.BW2.SoundFX = SoundFX;
})(window);

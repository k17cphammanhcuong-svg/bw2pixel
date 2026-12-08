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
    wolf_good: "assets/wolf_good.png",
    wolf_evil: "assets/wolf_evil.png",
    wolf_walk_right: "assets/wolf_anim/01_walk_right.png",
    wolf_walk_down: "assets/wolf_anim/02_walk_down_front.png",
    wolf_walk_up: "assets/wolf_anim/03_walk_up_back.png",
    wolf_walk_up_diag: "assets/wolf_anim/04_walk_up_diagonal.png",
    wolf_walk_right_alt: "assets/wolf_anim/05_walk_right_alt.png",
    wolf_attack_lightning: "assets/wolf_anim/06_attack_lightning.png",
    wolf_attack_bite: "assets/wolf_anim/07_attack_bite.png",
    wolf_idle_sit: "assets/wolf_anim/08_idle_sit_curious.png",
    wolf_sleep: "assets/wolf_anim/09_sleep_curl.png",
    wolf_happy_pet: "assets/wolf_anim/10_happy_pet.png",
    wolf_hurt_shame: "assets/wolf_anim/11_hurt_shame.png",
    wolf_eat: "assets/wolf_anim/12_eat_feed.png",
    wolf_cast_rain: "assets/wolf_anim/13_cast_rain_bless.png",
    wolf_carry_work: "assets/wolf_anim/14_carry_work.png",
    wolf_walk_down_diag: "assets/wolf_anim/15_walk_down_diagonal.png",
    wolf_run_sprint: "assets/wolf_anim/16_run_sprint.png",
    wolf_roar_howl: "assets/wolf_anim/17_roar_howl.png",
    wolf_yawn_stretch: "assets/wolf_anim/18_yawn_stretch.png",
    wolf_fish_pounce: "assets/wolf_anim/20_fish_pounce.png",
    wolf_biped_idle: "assets/wolf_biped/biped_01_idle.png",
    wolf_biped_idle_lv8: "assets/wolf_biped/biped_01_idle_lv8.png",
    wolf_biped_idle_lv9: "assets/wolf_biped/biped_01_idle_lv9.png",
    wolf_biped_idle_lv10: "assets/wolf_biped/biped_01_idle_lv10.png",
    wolf_biped_walk: "assets/wolf_biped/biped_02_walk.png",
    wolf_biped_sprint: "assets/wolf_biped/biped_03_sprint.png",
    wolf_biped_attack: "assets/wolf_biped/biped_04_attack_claw.png",
    wolf_biped_lightning: "assets/wolf_biped/biped_05_cast_lightning.png",
    wolf_biped_rain: "assets/wolf_biped/biped_06_cast_rain.png",
    wolf_biped_roar: "assets/wolf_biped/biped_07_roar.png",
    wolf_biped_praise_hurt: "assets/wolf_biped/biped_08_praise_hurt.png",
    wolf_biped_walk_down: "assets/wolf_biped/biped_09_walk_down.png",
    wolf_biped_walk_up: "assets/wolf_biped/biped_10_walk_up.png",
    wolf_biped_walk_down_diag: "assets/wolf_biped/biped_11_walk_down_diag.png",
    wolf_biped_walk_up_diag: "assets/wolf_biped/biped_12_walk_up_diag.png",
    wolf_biped_carry_work: "assets/wolf_biped/biped_13_carry_work.png",
    wolf_biped_meditate: "assets/wolf_biped/biped_14_meditate.png",
    wolf_biped_heavy_slam: "assets/wolf_biped/biped_15_heavy_slam.png",
    wolf_biped_gather_hunt: "assets/wolf_biped/biped_16_gather_hunt.png",
    wolf_biped_feast_absorb: "assets/wolf_biped/biped_17_feast_absorb.png",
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
  };

  const ISLAND_EVIL_KEYS = [
    "island_altar",
    "island_shrine",
    "island_wonder",
    "island_tower",
    "island_tree_oak",
    "island_tree_pine",
    "island_ore_crystal",
  ];

  const WOLF_ANIM_KEYS = [
    "wolf_walk_right",
    "wolf_walk_down",
    "wolf_walk_up",
    "wolf_walk_up_diag",
    "wolf_walk_right_alt",
    "wolf_attack_lightning",
    "wolf_attack_bite",
    "wolf_idle_sit",
    "wolf_sleep",
    "wolf_happy_pet",
    "wolf_hurt_shame",
    "wolf_eat",
    "wolf_cast_rain",
    "wolf_carry_work",
    "wolf_walk_down_diag",
    "wolf_run_sprint",
    "wolf_roar_howl",
    "wolf_yawn_stretch",
    "wolf_fish_pounce",
    "wolf_biped_idle",
    "wolf_biped_idle_lv8",
    "wolf_biped_idle_lv9",
    "wolf_biped_idle_lv10",
    "wolf_biped_walk",
    "wolf_biped_sprint",
    "wolf_biped_attack",
    "wolf_biped_lightning",
    "wolf_biped_rain",
    "wolf_biped_roar",
    "wolf_biped_praise_hurt",
    "wolf_biped_walk_down",
    "wolf_biped_walk_up",
    "wolf_biped_walk_down_diag",
    "wolf_biped_walk_up_diag",
    "wolf_biped_carry_work",
    "wolf_biped_meditate",
    "wolf_biped_heavy_slam",
    "wolf_biped_gather_hunt",
    "wolf_biped_feast_absorb",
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
   * Tạo biến thể Hỏa Lang Bóng Tối (Evil Shadow-Fire Wolf) đồng bộ chuẩn bảng màu với assets/wolf_evil.png mới:
   * - Lông trắng xanh -> Hắc diện thạch than sẫm (#191b22 .. #4e505e) giữ nguyên chi tiết bím lông Bạch Lang
   * - Mắt xanh lam rực & sóng phép/tia sét -> Lửa dung nham đỏ cam / vàng rực (#ff4c1a .. #ffca3a)
   * - Dải khí vàng & hoa văn sáng -> Tàn lửa đỏ cam rực cháy (#ff561c)
   */
  function createEvilWolfSheet(sprite, baseKey = "") {
    const { canvas: srcCanvas, width, height, bbox, frameCount, frameWidth, frameHeight, feetY } = sprite;
    const out = createOffscreen(width, height);
    const ctx = out.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(srcCanvas, 0, 0);

    const isCarrySheet = baseKey === "wolf_biped_carry_work" || baseKey === "wolf_carry_work";

    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a === 0) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];

        // Chỉ bắt đúng vùng phát sáng xanh lam bão hòa (mắt, tia sét, sóng gầm, vòng nước) — không làm cam hóa lông trắng!
        const isBrightCyanGlow = (g - r) > 54 && (b - r) > 56 && g > 155 && b > 165;
        // Trên sheet mang vác (gỗ/lúa), tách vật mang màu nâu đất sang gỗ cháy sẫm thay vì phát sáng dung nham rực
        const isCarryWoodOrHay = isCarrySheet && (r - b) > 22 && r > 70 && g > 40 && b < 140;
        const isWarmGoldWisp = !isCarryWoodOrHay && (r - b) > 34 && (g - b) > 12 && r > 125;

        if (isBrightCyanGlow) {
          const core = g > 225 && b > 225;
          d[i] = 255;
          d[i + 1] = core ? 185 : Math.min(160, Math.round(g * 0.45 + 24));
          d[i + 2] = core ? 46 : 18;
        } else if (isCarryWoodOrHay) {
          // Gỗ / bó lúa vác trên vai Hỏa Lang -> sắc gỗ cháy than ấm, tự nhiên
          d[i] = Math.min(255, Math.round(r * 0.62 + 12));
          d[i + 1] = Math.round(g * 0.44 + 6);
          d[i + 2] = Math.round(b * 0.36 + 6);
        } else if (isWarmGoldWisp) {
          // Dải khí vàng & hoa văn sáng -> ngọn lửa cam đỏ dung nham
          d[i] = Math.min(255, Math.round(r * 1.18 + 38));
          d[i + 1] = Math.min(185, Math.round(g * 0.44 + 8));
          d[i + 2] = Math.max(10, Math.round(b * 0.16));
        } else {
          // Lông trắng / lam băng -> Hắc diện thạch than sẫm đúng chuẩn wolf_evil.png mới
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const dark = Math.pow(lum / 255, 1.38);
          d[i] = Math.min(255, Math.round(14 + dark * 68));
          d[i + 1] = Math.min(255, Math.round(14 + dark * 65));
          d[i + 2] = Math.min(255, Math.round(18 + dark * 78));
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } catch (_err) {
      // Fallback giữ nguyên nếu canvas bị taint
    }

    return {
      canvas: out,
      width,
      height,
      bbox,
      frameCount,
      frameWidth,
      frameHeight,
      feetY,
      frameSockets: sprite.frameSockets,
    };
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

  /**
   * Đo nhanh dòng pixel đục thấp nhất (feetY) của sprite sheet từ dưới lên trên
   * để mọi tư thế Sói (kể cả biped_06_cast_rain hay 16_run_sprint) đều bám sát bóng đất không bị lơ lửng.
   */
  function measureSheetFeetY(canvas, width, height, fallbackY) {
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return fallbackY;
      // Quét từ đáy lên trên theo bước ngang 2px, chỉ cần quét vùng đáy (tối đa 48px) là đủ cực nhanh (<0.5ms)
      const scanDepth = Math.min(height, 64);
      const startY = Math.max(0, height - scanDepth);
      const imgData = ctx.getImageData(0, startY, width, height - startY).data;
      const rows = height - startY;
      for (let ry = rows - 1; ry >= 0; ry--) {
        let opaqueCount = 0;
        const rowOffset = ry * width * 4;
        for (let x = 0; x < width; x += 2) {
          if (imgData[rowOffset + x * 4 + 3] > 28) {
            opaqueCount++;
            if (opaqueCount >= 3) {
              return startY + ry + 1;
            }
          }
        }
      }
    } catch (_err) {
      // Fallback nếu canvas bị taint
    }
    return fallbackY;
  }

  /**
   * Đo tọa độ Socket Đầu / Vương Miện / Hào Quang / Vai / Mắt cho TỪNG KHUNG HÌNH (0..fc-1) của Sói Thần:
   * - Bỏ qua tia chém cyan, giọt nước phép, hạt lửa nhỏ và khúc gỗ vác vai để khóa chính xác vào bờm/đầu/vai thực sự.
   * - Giúp Vương miện Mức 10, Hào quang Cổ ngữ Mức 9, Cổ ngữ Vai/Tay Mức 8 và Ánh mắt bám dính 100% theo từng nhịp thở, chạy, bật nhảy, đập đất!
   */
  function measureWolfSheetSockets(canvas, fc, fw, fh, feetY, key = "") {
    const isBiped = key.startsWith("wolf_biped_");
    const isSym =
      key.includes("idle") && isBiped ||
      key.endsWith("_walk_down") ||
      key.endsWith("_walk_up");
    const fallbackSockets = [];
    for (let f = 0; f < fc; f++) {
      const defTop = Math.round(fh * (isBiped ? 0.11 : 0.24));
      const defBodyH = Math.max(48, feetY - defTop);
      const defHx = Math.round(fw * (isSym ? 0.54 : isBiped ? 0.58 : 0.64));
      const defShY = Math.min(feetY - 18, defTop + Math.round(defBodyH * 0.29));
      fallbackSockets.push({
        topY: defTop,
        headX: defHx,
        foreheadY: defTop + Math.round(defBodyH * 0.08),
        crownY: Math.max(4, defTop - 4),
        haloX: defHx - (isSym ? 0 : 4),
        haloY: defTop + Math.round(defBodyH * 0.22),
        shY: defShY,
        shLeftX: defHx - 28,
        shRightX: defHx + 28,
        eyeX: defHx + (isSym ? 0 : 12),
        eyeY: defTop + 18,
        hasEye: false,
      });
    }

    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return fallbackSockets;
      const width = canvas.width;
      const data = ctx.getImageData(0, 0, width, fh).data;
      const xScanMin = Math.round(fw * (isSym ? 0.22 : 0.34));
      const xScanMax = Math.round(fw * (isSym ? 0.80 : 0.86));
      const minRun = Math.max(14, Math.round(fw * (isBiped ? 0.085 : 0.07)));
      const out = [];

      const isBodyPixel = (idx) => {
        const a = data[idx + 3];
        if (a <= 90) return false;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        // Loại trừ vệt chém sáng rực / giọt phép cyan thuần và khúc gỗ nâu vác trên vai
        const isVfx = ((g - r) > 42 && (b - r) > 42 && g > 165) || (r > 218 && g > 246 && b > 246);
        const isWood = (r - b) > 22 && r > 65 && b < 135;
        return !isVfx && !isWood;
      };

      const yScanStart = fh > 260 ? Math.floor(fh * 0.36) : 0;
      for (let f = 0; f < fc; f++) {
        const x0 = f * fw;
        let topY = null;
        for (let y = yScanStart; y < fh - 28; y++) {
          let bestRun = 0;
          let run = 0;
          const rowBase = y * width * 4;
          for (let lx = xScanMin; lx < xScanMax; lx++) {
            if (isBodyPixel(rowBase + (x0 + lx) * 4)) {
              run++;
              if (run > bestRun) bestRun = run;
            } else {
              run = 0;
            }
          }
          if (bestRun >= minRun) {
            topY = y;
            break;
          }
        }
        if (topY === null) {
          out.push(fallbackSockets[f]);
          continue;
        }

        // Trọng tâm đầu & phát hiện pixel mắt phát sáng thật trên khung hình
        let sumHx = 0;
        let cntH = 0;
        let sumEx = 0;
        let sumEy = 0;
        let cntE = 0;
        const hEnd = Math.min(fh, topY + 38);
        for (let y = Math.min(fh - 1, topY + 4); y < hEnd; y++) {
          const rowBase = y * width * 4;
          for (let lx = xScanMin; lx < xScanMax; lx += 2) {
            const idx = rowBase + (x0 + lx) * 4;
            const a = data[idx + 3];
            if (a <= 95) continue;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            if (y >= topY + 8 && g > 175 && (g - r) > 46 && (b - r) > 38) {
              sumEx += lx;
              sumEy += y;
              cntE++;
            }
            if (y <= topY + 32 && isBodyPixel(idx)) {
              sumHx += lx;
              cntH++;
            }
          }
        }

        const headX = cntH > 0 ? Math.round(sumHx / cntH) : fallbackSockets[f].headX;
        const bodyH = Math.max(52, feetY - topY);
        const shY = Math.min(feetY - 20, topY + Math.round(bodyH * 0.29));

        // Quét bề rộng 2 bờ vai/bắp tay quanh shY (kẹp biên hợp lý quanh thân trên để tay vung chém xa không kéo lệch cổ ngữ vai)
        let rawL = fw;
        let rawR = 0;
        const shMinX = Math.max(16, headX - Math.round(fw * 0.28));
        const shMaxX = Math.min(fw - 16, headX + Math.round(fw * 0.25));
        for (let y = Math.max(0, shY - 5); y <= Math.min(fh - 1, shY + 5); y += 2) {
          const rowBase = y * width * 4;
          for (let lx = shMinX; lx <= shMaxX; lx += 2) {
            if (isBodyPixel(rowBase + (x0 + lx) * 4)) {
              if (lx < rawL) rawL = lx;
              if (lx > rawR) rawR = lx;
            }
          }
        }
        if (rawL > rawR) {
          rawL = headX - 34;
          rawR = headX + 34;
        }
        const torsoX = Math.round((rawL + rawR + headX) / 3);
        const shLeftX = Math.max(torsoX - 44, Math.min(torsoX - 15, rawL + 10));
        const shRightX = Math.min(torsoX + 44, Math.max(torsoX + 15, rawR - 10));

        out.push({
          topY,
          headX,
          foreheadY: topY + Math.round(Math.max(10, bodyH * 0.075)),
          crownY: Math.max(4, topY - 4),
          haloX: torsoX,
          haloY: topY + Math.round(bodyH * 0.21),
          shY,
          shLeftX,
          shRightX,
          eyeX: cntE >= 2 ? Math.round(sumEx / cntE) : headX + (isSym ? 0 : 12),
          eyeY: cntE >= 2 ? Math.round(sumEy / cntE) : topY + 18,
          hasEye: cntE >= 2,
        });
      }
      return out;
    } catch (_err) {
      return fallbackSockets;
    }
  }

  class AssetManager {
    constructor(manifest = ASSET_MANIFEST) {
      this.manifest = manifest;
      this.sprites = {};
      this.loadedCount = 0;
      this.totalCount = Object.keys(manifest).length;
    }

    loadImage(src, retries = 2) {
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
          const baseUrl =
            src.includes("wolf_biped/") || src.includes("wolf_anim/")
              ? `${src}?v=20261208h`
              : src;
          const retryTag = left < retries ? `${baseUrl.includes("?") ? "&" : "?"}r=${retries - left}` : "";
          img.src = `${baseUrl}${retryTag}`;
        });
      return attempt(retries);
    }

    async loadAll(onProgress, tolerance = 30) {
      const entries = Object.entries(this.manifest);
      this.loadedCount = 0;
      this.totalCount = entries.length;
      const wolfAnimSet = new Set(WOLF_ANIM_KEYS);
      const islandEvilSet = new Set(ISLAND_EVIL_KEYS);

      // Tải theo đợt 8 ảnh song song để tránh nghẽn giải mã trình duyệt/proxy gây broken HTMLImageElement
      const loadedImgs = [];
      const BATCH_SIZE = 8;
      for (let start = 0; start < entries.length; start += BATCH_SIZE) {
        const slice = entries.slice(start, start + BATCH_SIZE);
        const batchResults = await Promise.all(
          slice.map(async ([key, src]) => {
            try {
              const img = await this.loadImage(src, 2);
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
        const isWolfAnim = wolfAnimSet.has(key);
        const processed = img ? removeBackground(img, tolerance, isWolfAnim) : null;
        if (processed && isDrawableReady(processed.canvas)) {
          if (isWolfAnim) {
            const fc = Math.max(1, Math.round(processed.width / 256));
            processed.frameCount = fc;
            processed.frameWidth = Math.floor(processed.width / fc);
            processed.frameHeight = processed.height;
            const fallbackFeetY = processed.height > 260 ? 344 : processed.height >= 230 ? 231 : 196;
            processed.feetY = measureSheetFeetY(processed.canvas, processed.width, processed.height, fallbackFeetY);
            processed.frameSockets = measureWolfSheetSockets(
              processed.canvas,
              fc,
              processed.frameWidth,
              processed.frameHeight,
              processed.feetY,
              key
            );
          } else if (islandEvilSet.has(key)) {
            this.sprites[`${key}_evil`] = createEvilIslandSprite(processed, key);
          }
          this.sprites[key] = processed;
        }
        this.loadedCount += 1;
        if (onProgress) onProgress(this.loadedCount, this.totalCount, key);
        if (i % 6 === 5) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      return this.sprites;
    }

    /**
     * Tiền xử lý từng sheet Hỏa Lang Ác theo nhịp rảnh (idle slice) để tránh khựng khung hình
     * ngay khoảnh khắc Sói chuyển sang Ác hoặc lần đầu tung đòn/chạy nước rút.
     */
    prewarmEvilWolfSheets(preferBiped = false) {
      if (this._evilPrewarmStarted) return;
      this._evilPrewarmStarted = true;
      const skipUnused = new Set([
        "wolf_biped_idle_lv8",
        "wolf_biped_idle_lv9",
        "wolf_biped_idle_lv10",
        "wolf_biped_sprint",
        "wolf_biped_carry_work",
      ]);
      const ordered = WOLF_ANIM_KEYS.filter((k) => !skipUnused.has(k)).sort((a, b) => {
        const aBiped = a.startsWith("wolf_biped_");
        const bBiped = b.startsWith("wolf_biped_");
        if (aBiped !== bBiped) return aBiped === preferBiped ? -1 : 1;
        return 0;
      });
      let idx = 0;
      const schedule =
        typeof global.requestIdleCallback === "function"
          ? (fn) => global.requestIdleCallback(fn, { timeout: 120 })
          : (fn) => setTimeout(fn, 28);

      const step = () => {
        while (idx < ordered.length) {
          const baseKey = ordered[idx++];
          const evilKey = `${baseKey}_evil`;
          if (!this.sprites[evilKey] && this.sprites[baseKey] && isDrawableReady(this.sprites[baseKey].canvas)) {
            this.sprites[evilKey] = createEvilWolfSheet(this.sprites[baseKey], baseKey);
            break; // Mỗi nhịp rảnh chỉ xử lý tối đa 1 sheet để giữ 60fps mượt
          }
        }
        if (idx < ordered.length) {
          schedule(step);
        }
      };
      schedule(step);
    }

    get(key) {
      const cached = this.sprites[key];
      if (cached) {
        return isDrawableReady(cached.canvas) ? cached : null;
      }
      // Tạo bản Hỏa Lang Ác theo nhu cầu (lazy) lần đầu tiên được gọi -> tăng tốc khởi động gấp 3 lần!
      if (typeof key === "string" && key.endsWith("_evil")) {
        const baseKey = key.slice(0, -5);
        const baseSprite = this.sprites[baseKey];
        if (baseSprite && isDrawableReady(baseSprite.canvas) && WOLF_ANIM_KEYS.includes(baseKey)) {
          const evilSheet = createEvilWolfSheet(baseSprite, baseKey);
          this.sprites[key] = evilSheet;
          return isDrawableReady(evilSheet.canvas) ? evilSheet : null;
        }
      }
      return null;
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

    toggleMute() {
      this.muted = !this.muted;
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

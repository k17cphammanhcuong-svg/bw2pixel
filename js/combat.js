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

  let WET_DROPLET_SPRITE = null;
  function getWetDropletSprite() {
    if (WET_DROPLET_SPRITE) return WET_DROPLET_SPRITE;
    let c = null;
    let ctx = null;
    try {
      c = createOffscreen(10, 12);
      ctx = c && typeof c.getContext === "function" ? c.getContext("2d") : null;
    } catch (_) {
      c = null;
      ctx = null;
    }
    if (!ctx && typeof document !== "undefined" && typeof document.createElement === "function") {
      c = document.createElement("canvas");
      c.width = 10;
      c.height = 12;
      ctx = typeof c.getContext === "function" ? c.getContext("2d") : null;
    }
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    // Viền xanh đậm tạo độ tương phản rõ trên mọi nền
    ctx.fillStyle = "#0e5a7a";
    ctx.fillRect(4, 0, 2, 2);
    ctx.fillRect(3, 2, 4, 2);
    ctx.fillRect(2, 4, 6, 2);
    ctx.fillRect(1, 6, 8, 4);
    ctx.fillRect(2, 10, 6, 2);
    // Thân giọt nước xanh lam sáng
    ctx.fillStyle = "#5be4ff";
    ctx.fillRect(4, 2, 2, 2);
    ctx.fillRect(3, 4, 4, 2);
    ctx.fillRect(2, 6, 6, 4);
    ctx.fillRect(3, 10, 4, 1);
    // Phản chiếu sáng
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(3, 6, 1, 2);
    ctx.fillRect(4, 5, 1, 1);
    WET_DROPLET_SPRITE = c;
    return c;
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

    // 5. Sứ Giả Thần Thú Địch: Hổ Lửa Vô Diện (68x72 -> vẽ 156px)
    s.rival_tiger = makePixelSprite(68, 72, (ctx) => {
      // Đuôi lửa rực phía sau
      ctx.fillStyle = "#d94218";
      ctx.fillRect(4, 34, 10, 20);
      ctx.fillRect(2, 22, 8, 14);
      ctx.fillStyle = "#ff9a38";
      ctx.fillRect(5, 24, 5, 12);
      ctx.fillStyle = "#fff08a";
      ctx.fillRect(4, 18, 5, 8);
      // Bốn chân hổ cơ bắp & móng vuốt sáng
      ctx.fillStyle = "#8c2614";
      ctx.fillRect(15, 50, 12, 20);
      ctx.fillRect(41, 50, 12, 20);
      ctx.fillStyle = "#d95b1e";
      ctx.fillRect(17, 50, 8, 16);
      ctx.fillRect(43, 50, 8, 16);
      ctx.fillStyle = "#ffe8a3";
      ctx.fillRect(15, 67, 4, 4);
      ctx.fillRect(22, 67, 4, 4);
      ctx.fillRect(41, 67, 4, 4);
      ctx.fillRect(48, 67, 4, 4);
      // Thân hổ vằn cam-đen & giáp vai hỏa diệm
      ctx.fillStyle = "#a63216";
      ctx.fillRect(13, 22, 42, 32);
      ctx.fillStyle = "#e86e22";
      ctx.fillRect(16, 24, 36, 26);
      ctx.fillStyle = "#ff9d3b";
      ctx.fillRect(19, 25, 26, 12);
      // Vằn hổ đen đặc trưng
      ctx.fillStyle = "#2b120e";
      ctx.fillRect(20, 27, 4, 16);
      ctx.fillRect(29, 29, 4, 18);
      ctx.fillRect(38, 27, 4, 16);
      ctx.fillRect(46, 30, 4, 14);
      // Bờm lửa quanh cổ
      ctx.fillStyle = "#ff5924";
      ctx.fillRect(11, 14, 46, 12);
      ctx.fillStyle = "#ffb840";
      ctx.fillRect(14, 10, 40, 10);
      ctx.fillStyle = "#fff29e";
      ctx.fillRect(18, 7, 32, 6);
      // Đầu Hổ Lửa Vô Diện + Mặt nạ vàng rực + mắt lửa
      ctx.fillStyle = "#361410";
      ctx.fillRect(22, 8, 24, 18);
      ctx.fillStyle = "#d95b1e";
      ctx.fillRect(20, 6, 6, 6);
      ctx.fillRect(42, 6, 6, 6);
      ctx.fillStyle = "#f2c96b";
      ctx.fillRect(24, 11, 20, 13);
      ctx.fillStyle = "#ff2b1c";
      ctx.fillRect(27, 15, 5, 3);
      ctx.fillRect(36, 15, 5, 3);
      ctx.fillStyle = "#fff8b8";
      ctx.fillRect(28, 15, 2, 2);
      ctx.fillRect(37, 15, 2, 2);
      // Nanh lửa & ấn trán
      ctx.fillStyle = "#ff5924";
      ctx.fillRect(32, 11, 4, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(27, 23, 3, 4);
      ctx.fillRect(38, 23, 3, 4);
    });

    // 6. Sứ Giả Thần Thú Địch: Gấu Băng Bắc Cực (68x74 -> vẽ 164px)
    s.rival_bear = makePixelSprite(68, 74, (ctx) => {
      // Cặp chân cột băng tuyết cực lớn
      ctx.fillStyle = "#3b6587";
      ctx.fillRect(13, 50, 16, 22);
      ctx.fillRect(39, 50, 16, 22);
      ctx.fillStyle = "#7cb5db";
      ctx.fillRect(15, 50, 11, 18);
      ctx.fillRect(41, 50, 11, 18);
      ctx.fillStyle = "#e6faff";
      ctx.fillRect(13, 68, 5, 4);
      ctx.fillRect(22, 68, 5, 4);
      ctx.fillRect(39, 68, 5, 4);
      ctx.fillRect(48, 68, 5, 4);
      // Thân gấu trắng-băng đồ sộ
      ctx.fillStyle = "#5283a8";
      ctx.fillRect(10, 20, 48, 36);
      ctx.fillStyle = "#a8d8f0";
      ctx.fillRect(13, 22, 42, 30);
      ctx.fillStyle = "#dff6ff";
      ctx.fillRect(16, 23, 34, 16);
      // Gai pha lê băng nhọn trên hai vai
      ctx.fillStyle = "#3eb8e6";
      ctx.fillRect(6, 12, 10, 14);
      ctx.fillRect(52, 12, 10, 14);
      ctx.fillStyle = "#9ef5ff";
      ctx.fillRect(8, 6, 6, 10);
      ctx.fillRect(54, 6, 6, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(10, 6, 2, 6);
      ctx.fillRect(56, 6, 2, 6);
      // Lõi băng cổ đại giữa ngực
      ctx.fillStyle = "#2b8ec4";
      ctx.fillRect(27, 31, 14, 13);
      ctx.fillStyle = "#8ef7ff";
      ctx.fillRect(29, 33, 10, 9);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(32, 35, 4, 5);
      // Đầu gấu Bắc Cực + tai tròn + mắt băng phát sáng
      ctx.fillStyle = "#88c2e0";
      ctx.fillRect(20, 7, 28, 19);
      ctx.fillRect(18, 5, 7, 7);
      ctx.fillRect(43, 5, 7, 7);
      ctx.fillStyle = "#e8fbff";
      ctx.fillRect(23, 9, 22, 15);
      ctx.fillStyle = "#194366";
      ctx.fillRect(30, 18, 8, 4);
      ctx.fillStyle = "#38e8ff";
      ctx.fillRect(25, 13, 4, 3);
      ctx.fillRect(39, 13, 4, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(26, 13, 2, 2);
      ctx.fillRect(40, 13, 2, 2);
    });

    // 7. Dân Quân / Lính Gác Làng (18x22 -> vẽ 23px)
    const makeMilitiaSprite = (plumeColor, shieldTrim) =>
      makePixelSprite(18, 22, (ctx) => {
        // Ủng sắt
        ctx.fillStyle = "#2b2f38";
        ctx.fillRect(5, 17, 3, 5);
        ctx.fillRect(10, 17, 3, 5);
        // Áo giáp vảy thép & áo choàng
        ctx.fillStyle = "#4b596b";
        ctx.fillRect(4, 9, 10, 9);
        ctx.fillStyle = "#7a8da6";
        ctx.fillRect(5, 10, 8, 6);
        ctx.fillStyle = plumeColor;
        ctx.fillRect(4, 15, 10, 2);
        // Mũ giáp sắt & mào lông
        ctx.fillStyle = plumeColor;
        ctx.fillRect(7, 1, 4, 3);
        ctx.fillStyle = "#62738a";
        ctx.fillRect(5, 3, 8, 6);
        ctx.fillStyle = "#f2cfb0";
        ctx.fillRect(6, 6, 6, 3);
        ctx.fillStyle = "#1b2430";
        ctx.fillRect(7, 7, 1, 1);
        ctx.fillRect(10, 7, 1, 1);
        // Khiên tròn tay trái
        ctx.fillStyle = shieldTrim;
        ctx.fillRect(1, 10, 5, 7);
        ctx.fillStyle = "#c8d9eb";
        ctx.fillRect(2, 11, 3, 5);
        // Giáo dài tay phải
        ctx.fillStyle = "#6b472a";
        ctx.fillRect(14, 5, 2, 15);
        ctx.fillStyle = "#e6f4ff";
        ctx.fillRect(13, 1, 4, 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(14, 1, 2, 3);
      });

    s.militia_good = makeMilitiaSprite("#7cf5ff", "#ffe27a");
    s.militia_neutral = makeMilitiaSprite("#79f2b8", "#d4b46a");
    s.militia_evil = makeMilitiaSprite("#ff5c38", "#b83528");

    // 8. Yêu Điểu Hải Tặc (harpy_raider — chim/dơi biển cánh sải rộng, 36x24)
    s.harpy_raider = makePixelSprite(36, 24, (ctx) => {
      // Cánh sải rộng tối thẫm + viền lông tím biển
      ctx.fillStyle = "#241938";
      ctx.fillRect(1, 5, 12, 8);
      ctx.fillRect(23, 5, 12, 8);
      ctx.fillRect(4, 3, 9, 4);
      ctx.fillRect(23, 3, 9, 4);
      ctx.fillStyle = "#4d3273";
      ctx.fillRect(3, 6, 9, 5);
      ctx.fillRect(24, 6, 9, 5);
      ctx.fillStyle = "#8a5fd1";
      ctx.fillRect(5, 7, 6, 2);
      ctx.fillRect(25, 7, 6, 2);
      // Thân giữa & lông ức
      ctx.fillStyle = "#1d152e";
      ctx.fillRect(13, 6, 10, 11);
      ctx.fillStyle = "#5c3f8a";
      ctx.fillRect(15, 8, 6, 7);
      // Đầu & mào lông chim biển
      ctx.fillStyle = "#2b1d45";
      ctx.fillRect(14, 2, 8, 6);
      ctx.fillStyle = "#ff4e6a";
      ctx.fillRect(16, 1, 4, 2);
      // Mắt vàng sắc & mỏ nhọn
      ctx.fillStyle = "#ffe047";
      ctx.fillRect(15, 4, 2, 2);
      ctx.fillRect(19, 4, 2, 2);
      ctx.fillStyle = "#ffaa38";
      ctx.fillRect(17, 6, 2, 3);
      // Móng vuốt quắp dân sáng sắc
      ctx.fillStyle = "#ffd66b";
      ctx.fillRect(13, 17, 3, 5);
      ctx.fillRect(20, 17, 3, 5);
      ctx.fillRect(12, 21, 2, 2);
      ctx.fillRect(22, 21, 2, 2);
    });

    // 8B. Pháp Sư Hải Tặc (pirate_shaman — mũ đầu lâu + gậy pha lê xanh ngọc phát sáng, 32x34)
    s.pirate_shaman = makePixelSprite(32, 34, (ctx) => {
      // Áo choàng hải tặc thẫm viền ngọc lục bảo
      ctx.fillStyle = "#16202b";
      ctx.fillRect(8, 14, 14, 17);
      ctx.fillStyle = "#223644";
      ctx.fillRect(10, 15, 10, 14);
      ctx.fillStyle = "#27b870";
      ctx.fillRect(8, 28, 14, 3);
      ctx.fillRect(13, 16, 4, 12);
      // Khăn cổ & mặt tối + mắt xanh phát sáng
      ctx.fillStyle = "#12151f";
      ctx.fillRect(10, 9, 10, 6);
      ctx.fillStyle = "#4dff91";
      ctx.fillRect(12, 11, 2, 2);
      ctx.fillRect(16, 11, 2, 2);
      // Mũ hải tặc 3 góc + đầu lâu trắng
      ctx.fillStyle = "#191c26";
      ctx.fillRect(6, 5, 18, 5);
      ctx.fillRect(9, 2, 12, 4);
      ctx.fillStyle = "#e8f2ee";
      ctx.fillRect(13, 4, 4, 4);
      ctx.fillStyle = "#191c26";
      ctx.fillRect(14, 5, 1, 1);
      ctx.fillRect(16, 5, 1, 1);
      // Gậy pha lê phép thuật phát sáng xanh ngọc bên tay phải
      ctx.fillStyle = "#6e4726";
      ctx.fillRect(24, 10, 3, 21);
      ctx.fillStyle = "#20c96f";
      ctx.fillRect(22, 4, 7, 7);
      ctx.fillStyle = "#66ffaa";
      ctx.fillRect(23, 5, 5, 5);
      ctx.fillStyle = "#e6fff2";
      ctx.fillRect(25, 6, 2, 2);
    });

    // 9. Sói Bóng Đêm (rival_shadow_wolf — dự phòng nếu sheet 4 chân chưa tải, 64x52)
    s.rival_shadow_wolf = makePixelSprite(64, 52, (ctx) => {
      ctx.fillStyle = "#120a1f";
      ctx.fillRect(10, 20, 40, 18);
      ctx.fillRect(12, 36, 7, 14);
      ctx.fillRect(22, 36, 7, 14);
      ctx.fillRect(37, 36, 7, 14);
      ctx.fillRect(46, 36, 7, 14);
      ctx.fillRect(4, 14, 12, 10);
      ctx.fillStyle = "#2c1442";
      ctx.fillRect(14, 22, 34, 12);
      // Đầu sói bóng đêm & tai nhọn
      ctx.fillStyle = "#1a0c2c";
      ctx.fillRect(42, 10, 18, 16);
      ctx.fillRect(44, 4, 5, 7);
      ctx.fillRect(52, 4, 5, 7);
      // Mắt đỏ rực & bờm tím đen
      ctx.fillStyle = "#ff2442";
      ctx.fillRect(51, 15, 4, 3);
      ctx.fillStyle = "#ff99aa";
      ctx.fillRect(53, 15, 2, 2);
      ctx.fillStyle = "#7a24b8";
      ctx.fillRect(36, 16, 8, 12);
    });

    // 10. Ưng Bão Thần (rival_storm_hawk — đại bàng lôi điện sải cánh rộng, 68x54)
    s.rival_storm_hawk = makePixelSprite(68, 54, (ctx) => {
      // Cánh lôi điện sải rộng
      ctx.fillStyle = "#183354";
      ctx.fillRect(2, 10, 24, 18);
      ctx.fillRect(42, 10, 24, 18);
      ctx.fillRect(6, 6, 18, 8);
      ctx.fillRect(44, 6, 18, 8);
      ctx.fillStyle = "#2b6ea6";
      ctx.fillRect(5, 13, 20, 11);
      ctx.fillRect(43, 13, 20, 11);
      // Tia sét vàng/xanh trên viền cánh
      ctx.fillStyle = "#ffe866";
      ctx.fillRect(4, 24, 18, 3);
      ctx.fillRect(46, 24, 18, 3);
      ctx.fillStyle = "#7cf5ff";
      ctx.fillRect(8, 16, 14, 3);
      ctx.fillRect(46, 16, 14, 3);
      // Thân đại bàng giáp bão
      ctx.fillStyle = "#1f4770";
      ctx.fillRect(25, 12, 18, 28);
      ctx.fillStyle = "#d8f5ff";
      ctx.fillRect(28, 16, 12, 18);
      // Đầu & mào sét vàng
      ctx.fillStyle = "#ffe252";
      ctx.fillRect(29, 2, 10, 5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(27, 7, 14, 10);
      ctx.fillStyle = "#12263d";
      ctx.fillRect(29, 10, 3, 3);
      ctx.fillRect(36, 10, 3, 3);
      ctx.fillStyle = "#7cf5ff";
      ctx.fillRect(30, 11, 2, 2);
      ctx.fillRect(37, 11, 2, 2);
      // Mỏ & móng vuốt vàng
      ctx.fillStyle = "#ffb82e";
      ctx.fillRect(32, 14, 4, 5);
      ctx.fillRect(26, 40, 5, 10);
      ctx.fillRect(37, 40, 5, 10);
    });

    // 11. Huyền Vũ Thạch Quy (rival_stone_turtle — rùa cổ đại mai đá pha lê, 68x54)
    s.rival_stone_turtle = makePixelSprite(68, 54, (ctx) => {
      // 4 chân cột đá
      ctx.fillStyle = "#3a454d";
      ctx.fillRect(10, 36, 12, 16);
      ctx.fillRect(46, 36, 12, 16);
      ctx.fillStyle = "#697985";
      ctx.fillRect(12, 38, 8, 10);
      ctx.fillRect(48, 38, 8, 10);
      // Mai đá cổ đại đồ sộ
      ctx.fillStyle = "#2c3842";
      ctx.fillRect(8, 14, 50, 26);
      ctx.fillRect(14, 8, 38, 10);
      ctx.fillStyle = "#4d616e";
      ctx.fillRect(12, 16, 42, 20);
      // Tinh thể pha lê ngọc lục bảo phát sáng trên mai
      ctx.fillStyle = "#38e8b0";
      ctx.fillRect(22, 6, 8, 10);
      ctx.fillRect(36, 5, 9, 12);
      ctx.fillRect(16, 18, 10, 10);
      ctx.fillRect(30, 18, 12, 12);
      ctx.fillRect(46, 20, 8, 9);
      ctx.fillStyle = "#c4ffea";
      ctx.fillRect(24, 8, 4, 6);
      ctx.fillRect(38, 7, 4, 7);
      ctx.fillRect(33, 21, 5, 5);
      // Đầu rùa đá cứng cáp hướng phải
      ctx.fillStyle = "#3c4d57";
      ctx.fillRect(54, 22, 13, 14);
      ctx.fillStyle = "#5f7480";
      ctx.fillRect(56, 24, 9, 8);
      ctx.fillStyle = "#ffe866";
      ctx.fillRect(61, 26, 3, 3);
    });

    // 12. Huyết Trư Cổ Thú (rival_crimson_boar — lợn rừng khổng lồ giáp lửa, 68x54)
    s.rival_crimson_boar = makePixelSprite(68, 54, (ctx) => {
      // Chân guốc lửa
      ctx.fillStyle = "#2e1214";
      ctx.fillRect(12, 38, 9, 14);
      ctx.fillRect(24, 38, 9, 14);
      ctx.fillRect(42, 38, 9, 14);
      ctx.fillRect(52, 38, 8, 14);
      ctx.fillStyle = "#ff5e2b";
      ctx.fillRect(13, 47, 7, 4);
      ctx.fillRect(43, 47, 7, 4);
      // Thân đồ sộ màu đỏ thẫm + giáp vai dung nham
      ctx.fillStyle = "#4d1219";
      ctx.fillRect(8, 16, 48, 25);
      ctx.fillStyle = "#7a1d24";
      ctx.fillRect(12, 19, 40, 18);
      // Bờm lửa dọc sống lưng
      ctx.fillStyle = "#ff5c1c";
      ctx.fillRect(14, 9, 34, 9);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(18, 6, 8, 6);
      ctx.fillRect(30, 5, 10, 7);
      ctx.fillRect(42, 8, 7, 5);
      // Đầu & cặp nanh trắng cong khổng lồ
      ctx.fillStyle = "#61151d";
      ctx.fillRect(46, 18, 18, 20);
      ctx.fillStyle = "#ff2b44";
      ctx.fillRect(55, 22, 4, 3);
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(61, 28, 6, 4);
      ctx.fillRect(63, 21, 4, 8);
      ctx.fillRect(58, 33, 7, 4);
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
      drawHeight: 32,
      maxHp: 46,
      atk: 8,
      speed: 62,
      attackRange: 30,
      attackCadence: 1.1,
      pickable: true,
      pickRadius: 24,
      manaReward: 8,
      shadowScale: 0.44,
    },
    brute: {
      kind: "brute",
      name: "Chiến Binh Cua Đá",
      drawHeight: 54,
      maxHp: 135,
      atk: 16,
      speed: 39,
      attackRange: 48,
      attackCadence: 1.45,
      pickable: false,
      pickRadius: 34,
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
      drawHeight: 44,
      maxHp: 98,
      atk: 14,
      speed: 58,
      attackRange: 30,
      attackCadence: 1.05,
      pickable: false,
      pickRadius: 32,
      manaReward: 22,
      shadowScale: 0.48,
    },
    rival_tiger: {
      kind: "rival_tiger",
      name: "🔥 Hổ Lửa Vô Diện",
      drawHeight: 158,
      maxHp: 440,
      atk: 28,
      speed: 56,
      attackRange: 86,
      attackCadence: 1.45,
      pickable: false,
      pickRadius: 64,
      manaReward: 60,
      shadowScale: 0.46,
    },
    rival_bear: {
      kind: "rival_bear",
      name: "❄️ Gấu Băng Bắc Cực",
      drawHeight: 164,
      maxHp: 640,
      atk: 28,
      speed: 38,
      attackRange: 92,
      attackCadence: 1.85,
      pickable: false,
      pickRadius: 68,
      manaReward: 65,
      shadowScale: 0.48,
    },
    harpy_raider: {
      kind: "harpy_raider",
      name: "🦅 Yêu Điểu Hải Tặc",
      isFlying: true,
      drawHeight: 48,
      maxHp: 68,
      atk: 10,
      speed: 108,
      attackRange: 30,
      attackCadence: 1.25,
      pickable: false,
      pickRadius: 36,
      manaReward: 14,
      shadowScale: 0.36,
    },
    pirate_shaman: {
      kind: "pirate_shaman",
      name: "🧙 Pháp Sư Hải Tặc",
      isShaman: true,
      drawHeight: 42,
      maxHp: 94,
      atk: 9,
      speed: 58,
      attackRange: 175,
      attackCadence: 1.5,
      pickable: true,
      pickRadius: 28,
      manaReward: 18,
      shadowScale: 0.46,
    },
    rival_shadow_wolf: {
      kind: "rival_shadow_wolf",
      name: "🌑 Sói Bóng Đêm",
      drawHeight: 150,
      maxHp: 560,
      atk: 30,
      speed: 68,
      attackRange: 84,
      attackCadence: 1.25,
      pickable: false,
      pickRadius: 62,
      manaReward: 65,
      shadowScale: 0.46,
    },
    rival_storm_hawk: {
      kind: "rival_storm_hawk",
      name: "⚡ Ưng Bão Thần",
      drawHeight: 158,
      maxHp: 540,
      atk: 27,
      speed: 64,
      attackRange: 88,
      attackCadence: 1.35,
      pickable: false,
      pickRadius: 64,
      manaReward: 65,
      shadowScale: 0.44,
    },
    rival_stone_turtle: {
      kind: "rival_stone_turtle",
      name: "🪨 Huyền Vũ Thạch Quy",
      drawHeight: 158,
      maxHp: 740,
      atk: 26,
      speed: 34,
      attackRange: 92,
      attackCadence: 1.9,
      pickable: false,
      pickRadius: 68,
      manaReward: 70,
      shadowScale: 0.52,
    },
    rival_crimson_boar: {
      kind: "rival_crimson_boar",
      name: "🐗 Huyết Trư Cổ Thú",
      drawHeight: 156,
      maxHp: 650,
      atk: 31,
      speed: 52,
      attackRange: 88,
      attackCadence: 1.55,
      pickable: false,
      pickRadius: 66,
      manaReward: 65,
      shadowScale: 0.48,
    },
  };

  const RIVAL_BEAST_KINDS = [
    "rival_tiger",
    "rival_bear",
    "rival_shadow_wolf",
    "rival_storm_hawk",
    "rival_stone_turtle",
    "rival_crimson_boar",
  ];

  const RIVAL_BEAST_META = {
    rival_tiger: {
      label: "🔥 Hổ Thần",
      shortLabel: "🔥 HỔ LỬA",
      color: "#ff9248",
      secondary: "#ffe27a",
      aura0: "rgba(255, 118, 36, 0.44)",
      aura1: "rgba(218, 42, 22, 0.18)",
    },
    rival_bear: {
      label: "❄️ Gấu Băng",
      shortLabel: "❄️ GẤU BĂNG",
      color: "#7cf5ff",
      secondary: "#d8f8ff",
      aura0: "rgba(104, 226, 255, 0.42)",
      aura1: "rgba(44, 132, 210, 0.18)",
    },
    rival_shadow_wolf: {
      label: "🌑 Sói Bóng Đêm",
      shortLabel: "🌑 SÓI BÓNG ĐÊM",
      color: "#b85cff",
      secondary: "#ff476e",
      aura0: "rgba(138, 43, 226, 0.46)",
      aura1: "rgba(180, 18, 60, 0.22)",
    },
    rival_storm_hawk: {
      label: "⚡ Ưng Bão Thần",
      shortLabel: "⚡ ƯNG BÃO",
      color: "#ffe866",
      secondary: "#7cf5ff",
      aura0: "rgba(255, 226, 92, 0.44)",
      aura1: "rgba(72, 208, 255, 0.20)",
    },
    rival_stone_turtle: {
      label: "🪨 Huyền Vũ Thạch Quy",
      shortLabel: "🪨 THẠCH QUY",
      color: "#4ef0b8",
      secondary: "#ffe27a",
      aura0: "rgba(62, 226, 174, 0.40)",
      aura1: "rgba(42, 122, 108, 0.20)",
    },
    rival_crimson_boar: {
      label: "🐗 Huyết Trư Cổ Thú",
      shortLabel: "🐗 HUYẾT TRƯ",
      color: "#ff5442",
      secondary: "#ffb84d",
      aura0: "rgba(255, 72, 48, 0.46)",
      aura1: "rgba(168, 24, 24, 0.22)",
    },
  };

  const MILESTONE_BOSSES = {
    dread_admiral: {
      id: "dread_admiral",
      name: "☠️ Hải Tặc Vương Hắc Triều",
      short: "Hải Tặc Vương",
      badgeId: "milestone_admiral",
      tint: "#ff5c7a",
      hpMult: 1.45,
      atkMult: 1.25,
    },
    abyssal_leviathan: {
      id: "abyssal_leviathan",
      name: "❄️ Cự Thú Băng Hải",
      short: "Cự Thú Băng",
      badgeId: "milestone_leviathan",
      tint: "#6ce6ff",
      hpMult: 1.65,
      atkMult: 1.15,
    },
    void_archmage: {
      id: "void_archmage",
      name: "🔥 Pháp Sư Hư Không",
      short: "Pháp Sư Hư Không",
      badgeId: "milestone_archmage",
      tint: "#c084fc",
      hpMult: 1.35,
      atkMult: 1.3,
    },
  };

  const MILESTONE_BOSS_ORDER = ["dread_admiral", "abyssal_leviathan", "void_archmage"];

  const ENEMY_ASSET_KEYS = Object.freeze({
    dread_admiral: "boss_dread_admiral",
    abyssal_leviathan: "boss_abyssal_leviathan",
    void_archmage: "boss_void_archmage",
    raider: "enemy_raider",
    brute: "enemy_brute",
    devourer: "enemy_devourer",
    harpy_raider: "enemy_harpy_raider",
    pirate_shaman: "enemy_pirate_shaman",
    boss: "enemy_boss",
    rival_tiger: "rival_tiger",
    rival_bear: "rival_bear",
    rival_storm_hawk: "rival_storm_hawk",
    rival_stone_turtle: "rival_stone_turtle",
    rival_crimson_boar: "rival_crimson_boar",
  });

  function getMilestoneBossForWave(w) {
    const waveNum = Math.floor(Number(w) || 0);
    if (waveNum < 20 || waveNum % 10 !== 0) return null;
    const idx = (Math.floor(waveNum / 10) - 2) % 3;
    return MILESTONE_BOSSES[MILESTONE_BOSS_ORDER[idx]] || null;
  }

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
        hopHeight: def.isFlying ? 0 : def.kind === "boss" ? 7 : def.kind === "brute" ? 4.5 : 3.5,
        bounceSpeed: def.kind === "boss" ? 6.5 : 10,
        shadowScale: def.shadowScale,
        pickable: def.pickable,
        pickRadius: def.pickRadius,
        restitution: 0.45,
        customSprite: opts.sprites ? opts.sprites[def.kind] : null,
      });

      this.entityType = "enemy";
      this.kind = def.kind;
      this.def = def;
      this.isFlying = Boolean(def.isFlying);
      this.maxHp = Number.isFinite(opts.maxHp) ? Math.max(40, Math.round(opts.maxHp)) : scaledMaxHp;
      this.hp = this.maxHp;
      const atkScale = opts.atkScale ?? (1 + (hpScale - 1) * 0.45);
      this.atk = Number.isFinite(opts.atk) ? Math.max(8, Math.round(opts.atk)) : Math.round(def.atk * atkScale);
      this.attackRange = def.attackRange;
      this.attackCadence = def.attackCadence;
      this.attackCooldown = 0.5 + Math.random() * 0.4;
      this.hitCount = 0;
      this.phase2Triggered = false;
      this.pendingSummons = 0;

      // Pha đổ bộ từ bờ biển lên đất liền
      this.landingTarget = opts.landingTarget || null;
      this.hasLanded = Boolean(opts.hasLanded || opts.isDuelBoss || this.isFlying);
      if (this.isFlying) {
        this.z = 26;
      }

      // Cơ chế Quái Bay Bắt Dân (harpy_raider)
      this.carryingVillager = null;
      this.escapePoint = null;
      this.swoopTimer = 0;

      // Cơ chế Pháp Sư Hải Tặc (pirate_shaman): giữ tầm sau lưng đồng đội, hồi máu + tạo khiên giảm sát thương
      this.isShaman = Boolean(def.isShaman);
      this.shamanHealCd = 3.0;
      this.shamanBeamTargets = [];
      this.shamanBeamTimer = 0;
      this.shamanShieldTimer = 0;

      this.hitFlash = 0;
      this.lungeTimer = 0;
      this.recoilTimer = 0;
      this.recoilDir = -1;
      this.stunTimer = 0;
      this.slowTimer = 0;
      this.atkDebuffTimer = 0;
      this.atkDebuffPct = 0;
      this.wetTimer = 0;
      this.waveModifierId = opts.waveModifierId || null;
      this.aggroWolfTimer = 0;
      this.knockVx = 0;
      this.knockVy = 0;

      // Đại Boss Mốc 10 Đợt (W20 / W30 / W40+ lặp vòng)
      this.milestoneBossId = opts.milestoneBossId || null;
      this.iceShieldHp = 0;
      this.iceShieldTimer = 0;
      this._iceShieldStage = 0; // 0 -> chưa bật, 1 -> đã bật mốc 60%, 2 -> đã bật mốc 30%
      this.milestoneSkillCd = 11.0;
      this.speedBoostTimer = 0;
      this.pendingMilestoneSummons = false;

      // Kỹ năng cổ ngữ có tín hiệu báo trước cho Boss Hải Quái & 6 Thần Thú Địch
      this.isRivalBeast = RIVAL_BEAST_KINDS.includes(def.kind);
      this.isDuelBoss = Boolean(opts.isDuelBoss);
      this.duelFadeAlpha = 1.0;
      this.bossSkillCooldown = this.isBossLike() ? 5.8 : 999;
      this.bossCastState = null;
      this.bossCastTimer = 0;
      this.bossCastDuration = 2.1;
      this.bossSkillToggle = 0;
      this.bossShieldTimer = 0;
      this.shadowFrenzyTimer = 0;
      this.reflectShieldTimer = 0;
      this.diveTarget = null;
      this.chargeDir = null;
      this.chargeDashTimer = 0;
      this.chargeHitDone = false;

      // Cơ chế Hải Quái Ăn Thịt (devourer): ngoạm & ăn thịt người dân tại chỗ sau 1.8 giây nếu không chặn kịp
      this.isSeaPredator = Boolean(opts.isSeaPredator || def.kind === "devourer");
      this.devourTarget = null;
      this.devourTimer = 0;
      this.devourDuration = 1.8;
      this.devouredCount = 0;
    }

    isBossLike() {
      return this.kind === "boss" || this.isRivalBeast || Boolean(this.milestoneBossId);
    }

    getEnemyAssetKey() {
      if (this.milestoneBossId && ENEMY_ASSET_KEYS[this.milestoneBossId]) {
        return ENEMY_ASSET_KEYS[this.milestoneBossId];
      }
      return ENEMY_ASSET_KEYS[this.kind] || null;
    }

    getRenderSprite(assets) {
      const key = this.getEnemyAssetKey();
      if (key && assets && typeof assets.get === "function") {
        const hi = assets.get(key);
        if (hi && hi.canvas) return hi;
      }
      return super.getRenderSprite(assets);
    }

    releaseKidnappedVillager(opts = {}) {
      const v = this.carryingVillager;
      if (!v) return false;
      const { particles = null, sfx = null, village = null, creature = null, island = null, reward = true } = opts;
      this.carryingVillager = null;
      this.escapePoint = null;
      v.isKidnapped = false;
      v.z = 0;
      v.vz = 0;
      v.isAirborne = false;
      if (island && typeof island.isOnLand === "function" && !island.isOnLand(v.x, v.y)) {
        const dx = (island.centerX || 0) - v.x;
        const dy = (island.centerY || 0) - v.y;
        const len = Math.hypot(dx, dy) || 1;
        v.x += (dx / len) * 65;
        v.y += (dy / len) * 65;
      }
      if (reward && v.alive) {
        if (village && typeof village.addMana === "function") village.addMana(10);
        if (creature && creature.equipment) {
          creature.equipment.essence = (creature.equipment.essence || 0) + 6;
        }
        if (sfx && typeof sfx.growUp === "function") sfx.growUp();
        if (particles) {
          particles.spawnRing(v.x, v.y - 6, 56, "#79f2b8");
          particles.spawnText(v.x, v.y - 38, "✨ CỨU DÂN KHỎI YÊU ĐIỂU! (+10M · +6💎)", "#8ef7c8", 21);
        }
      }
      return true;
    }

    interruptBossCast(ctx = {}) {
      if (!this.isBossLike() || !this.bossCastState || !this.alive) return false;
      const { particles, sfx, village } = ctx;
      const prevCast = this.bossCastState;
      this.bossCastState = null;
      this.bossCastTimer = 0;
      this.bossSkillCooldown = 9.5;
      if (prevCast === "fleet_barrage" || prevCast === "void_portal") {
        this.milestoneSkillCd = Math.max(this.milestoneSkillCd || 0, prevCast === "void_portal" ? 14.0 : 12.0);
        this.stunTimer = Math.max(this.stunTimer, 3.0);
      } else {
        this.stunTimer = Math.max(this.stunTimer, 2.2);
      }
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

    _checkAbyssalIceShield(particles = null, sfx = null) {
      if (this.milestoneBossId !== "abyssal_leviathan" || !this.alive || this.hp <= 0) return false;
      const hpRatio = this.hp / Math.max(1, this.maxHp);
      let triggered = false;
      if (hpRatio <= 0.3 && this._iceShieldStage < 2) {
        this._iceShieldStage = 2;
        triggered = true;
      } else if (hpRatio <= 0.6 && this._iceShieldStage < 1) {
        this._iceShieldStage = 1;
        triggered = true;
      }
      if (triggered) {
        this.iceShieldHp = Math.max(1, Math.round(this.maxHp * 0.18));
        this.iceShieldTimer = 8.0;
        if (sfx) sfx.warHorn();
        if (particles) {
          particles.spawnRing(this.x, this.y - 16, 165, "#7cf5ff");
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 30,
            "❄️ GIÁP BĂNG HẢI! (Dùng Sét/Thiên Thạch ×2 để phá!)",
            "#7cf5ff",
            24
          );
        }
      }
      return triggered;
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
        slowPct = 0,
        source = "wolf",
        isLightning = false,
        village = null,
        creature = null,
        attacker = null,
        island = null,
        onKilled = null,
      } = opts;

      // Quái bay bắt dân (harpy_raider): hễ trúng đòn (Tháp Canh / Sét / Thiên Thạch / Bàn Tay / Sói) lập tức thả dân an toàn!
      if (this.isFlying && this.carryingVillager) {
        this.releaseKidnappedVillager({
          particles,
          sfx,
          village,
          creature: creature || (attacker && attacker.equipment ? attacker : null),
          island,
          reward: true,
        });
        this.stunTimer = Math.max(this.stunTimer, 0.45);
      }

      // Ngắt chiêu Boss / Thần Thú Địch nếu trúng Sét, Thiên Thạch, Combo hoặc Tuyệt Kỹ trong lúc tụ lực cổ ngữ
      if (
        this.isBossLike() &&
        this.bossCastState &&
        (source === "lightning" || source === "meteor" || source === "combo" || source === "wolf_ult" || stunDuration >= 1.2)
      ) {
        this.interruptBossCast({ particles, sfx, village, source });
      }

      // Ngắt pha ngoạm ăn thịt dân của Hải Quái Ăn Thịt nếu trúng Sét, Thiên Thạch, Đẩy Lùi hoặc Sói/Tháp Canh/Dân Quân đánh mạnh
      if (
        this.kind === "devourer" &&
        this.devourTarget &&
        (source === "lightning" ||
          source === "meteor" ||
          source === "wolf" ||
          source === "wolf_ult" ||
          source === "militia" ||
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

      // Giáp Phản Đòn của Huyền Vũ Thạch Quy (-45% sát thương, phản lại 35% sát thương cận chiến) + Khiên Pháp Sư Hải Tặc (-25% ST)
      let shieldMult = this.isBossLike() && this.bossShieldTimer > 0 ? 0.72 : 1;
      if ((this.shamanShieldTimer || 0) > 0) {
        shieldMult *= 0.75;
      }
      if (this.reflectShieldTimer > 0) {
        shieldMult *= 0.55;
        const meleeReflect = source === "wolf" || source === "militia";
        if (meleeReflect && attacker && attacker !== this && typeof attacker.takeDamage === "function") {
          const refDmg = Math.max(4, Math.round(amount * 0.35));
          attacker.takeDamage(refDmg, {
            particles,
            sfx: null,
            attacker: null,
            village,
          });
          if (particles) {
            particles.spawnRing(this.x, this.y - 24, 62, "#4ef0b8");
            particles.spawnText(this.x, this.y - this.drawHeight - 16, `🪨 PHẢN ĐÒN -${refDmg}!`, "#7effd4", 20);
          }
        }
      }
      let modAmount = amount;
      // Combo Mưa + Sét: kẻ địch đang Ướt nhận +30% sát thương từ Sét
      const lightningHit = source === "lightning" || isLightning === true;
      if ((this.wetTimer || 0) > 0 && lightningHit) {
        modAmount *= 1.3;
        if (particles) {
          particles.spawnText(this.x, this.y - (this.drawHeight || 30) - 24, "⚡ DẪN ĐIỆN!", "#7cf5ff", 17);
        }
      }
      // Đột biến Đợt Quái: Giáp Thép (-25% Vật lý · +25% Phép)
      if (this.waveModifierId === "iron_carapace") {
        if (source === "wolf" || source === "militia" || source === "tower") {
          modAmount *= 0.75;
        } else if (source === "lightning" || source === "meteor" || source === "spell" || isLightning === true) {
          modAmount *= 1.25;
        }
      }
      let effAmount = Math.max(1, Math.round(modAmount * shieldMult));
      // Giáp Băng Cự Thú Băng Hải (abyssal_leviathan): Vật lý -50%, Sét/Thiên Thạch ×2 phá giáp tức thì
      if (this.iceShieldHp > 0 && this.iceShieldTimer > 0) {
        const isPhysIceHit = source === "wolf" || source === "militia" || source === "tower";
        const isIceBreaker = source === "lightning" || isLightning === true || source === "meteor";
        const iceMult = isIceBreaker ? 2.0 : isPhysIceHit ? 0.5 : 1.0;
        const shieldDmg = Math.max(1, Math.round(effAmount * iceMult));
        if (shieldDmg >= this.iceShieldHp) {
          const overflow = Math.max(0, Math.round((shieldDmg - this.iceShieldHp) / iceMult));
          this.iceShieldHp = 0;
          this.iceShieldTimer = 0;
          if (particles) {
            particles.spawnRing(this.x, this.y - 16, 145, "#7cf5ff");
            if (typeof particles.spawnIceShatter === "function") {
              particles.spawnIceShatter(this.x, this.y - this.z - this.drawHeight * 0.45, 18);
            } else if (typeof particles.spawnBurst === "function") {
              particles.spawnBurst(this.x, this.y - this.z - this.drawHeight * 0.45, 16, ["#dffcff", "#7cf5ff", "#38b6ff"], 135);
            }
            if (typeof particles.spawnGroundDecal === "function") {
              particles.spawnGroundDecal(this.x, this.y, { kind: "frost", radius: 96, duration: 1.5 });
            }
            particles.spawnText(this.x, this.y - this.drawHeight - 28, "💥 VỠ GIÁP BĂNG!", "#7cf5ff", 24);
          }
          if (typeof opts.onHitStop === "function") {
            opts.onHitStop(0.048);
          } else if (global.BW2 && typeof global.BW2.triggerHitStop === "function") {
            global.BW2.triggerHitStop(0.048);
          }
          effAmount = overflow;
        } else {
          this.iceShieldHp -= shieldDmg;
          if (particles) {
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 22,
              isIceBreaker ? `⚡ PHÁ GIÁP -${shieldDmg}` : `❄️ GIÁP BĂNG -${shieldDmg}`,
              "#7cf5ff",
              20
            );
          }
          effAmount = 0;
        }
      }

      if (effAmount > 0) {
        this.hp = Math.max(0, this.hp - effAmount);
      }
      this.hitFlash = 0.22;
      this.recoilTimer = 0.13;
      this.recoilDir = opts.knockVx ? (opts.knockVx >= 0 ? 1 : -1) : -(this.facing || 1);
      this.shakeTimer = 0.18;

      // Cự Thú Băng Hải (abyssal_leviathan): tự dựng Giáp Băng ở mốc <= 60% và <= 30% HP
      this._checkAbyssalIceShield(particles, sfx);

      // Pha 2 (HP <= 50%): Boss Hải Quái gọi viện binh / 6 Thần Thú Địch bùng nổ Cuồng Nộ!
      if (this.isBossLike() && !this.phase2Triggered && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
        this.phase2Triggered = true;
        this.atk = Math.round(this.atk * 1.2);
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.1));
        if (this.kind === "boss") this.pendingSummons += 3;
        else if (this.kind === "rival_stone_turtle") this.reflectShieldTimer = Math.max(this.reflectShieldTimer, 3.5);
        else if (this.kind === "rival_shadow_wolf") this.shadowFrenzyTimer = Math.max(this.shadowFrenzyTimer, 4.0);
        else this.bossShieldTimer = 5.5;
        if (sfx) sfx.warHorn();
        if (particles) {
          const meta = RIVAL_BEAST_META[this.kind];
          const p2Col = meta ? meta.color : "#38d8ff";
          const p2Txt = meta
            ? `${meta.label.toUpperCase()} CUỒNG NỘ! +20% ATK!`
            : "🌊 BOSS CUỒNG NỘ! TRIỆU HỒI VIỆN BINH!";
          particles.spawnRing(this.x, this.y - 18, 175, p2Col);
          particles.spawnText(this.x, this.y - this.drawHeight - 18, p2Txt, p2Col, 26);
        }
      }
      if (stunDuration > 0) {
        const resist = this.isBossLike() ? 0.45 : 1;
        this.stunTimer = Math.max(this.stunTimer, stunDuration * resist);
      }
      if (slowDuration > 0) {
        if (slowPct > 0) {
          this.frostSlowTimer = Math.max(this.frostSlowTimer || 0, slowDuration);
          this.frostSlowPct = Math.max(this.frostSlowPct || 0, slowPct);
        } else {
          this.slowTimer = Math.max(this.slowTimer, slowDuration);
        }
      }
      if (source === "wolf" || source === "combo" || source === "wolf_ult") {
        this.aggroWolfTimer = 6.5;
      }

      const kbResist = this.isBossLike() ? 0.2 : this.kind === "brute" ? 0.5 : 1.0;
      this.knockVx += knockVx * kbResist;
      this.knockVy += knockVy * kbResist;

      if (sfx) sfx.hit(this.isBossLike() || effAmount >= 28);
      if (particles) {
        if (effAmount > 0) {
          particles.spawnText(
            this.x + (Math.random() - 0.5) * 18,
            this.y - this.z - this.drawHeight - 4,
            `-${Math.round(effAmount)}`,
            source === "tower" ? "#aef7ff" : source === "militia" ? "#9ef5c8" : "#ffd257",
            this.isBossLike() ? 24 : 19
          );
        }
        for (let i = 0; i < (this.isBossLike() ? 10 : 5); i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 18, this.y - this.z - this.drawHeight * 0.45, {
            vx: (Math.random() - 0.5) * 120,
            vy: -30 - Math.random() * 65,
            size: this.isBossLike() ? 5 : 4,
            color: i % 2 === 0 ? "#ff6838" : "#d99bff",
            life: 0.42,
            gravity: 210,
          });
        }
      }

      if (this.hp <= 0) {
        if (this.carryingVillager) {
          this.releaseKidnappedVillager({
            particles,
            sfx,
            village,
            creature: creature || (attacker && attacker.equipment ? attacker : null),
            island,
            reward: true,
          });
        }
        this.alive = false;
        if (village) village.addMana(this.def.manaReward);
        if (particles) {
          particles.spawnRing(
            this.x,
            this.y - 10,
            this.isBossLike() ? 165 : this.kind === "brute" ? 72 : 44,
            this.isBossLike() ? "#ffe27a" : "#c79eff"
          );
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 16,
            this.isRivalBeast
              ? `🏆 HẠ THẦN THÚ ĐỊCH ${this.def.name}! +${this.def.manaReward} MANA`
              : this.kind === "boss"
                ? `HẠ GỤC BOSS! +${this.def.manaReward} MANA`
                : `+${this.def.manaReward} Mana`,
            this.isBossLike() ? "#ffe27a" : "#7cf5ff",
            this.isBossLike() ? 28 : 20
          );
          const burst = this.isBossLike() ? 28 : 12;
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

    findTarget(creature, villagers, village, resources, militia = []) {
      // -2. Đấu Tay Đôi Thần Thú 1v1: chỉ giao đấu danh dự với Sói Thần, không bao giờ đánh dân hay phá nhà
      if (this.isDuelBoss) {
        if (creature && !creature.isStunned()) {
          return { kind: "wolf", target: creature, dist: Math.hypot(creature.x - this.x, creature.y - this.y) };
        }
        return null;
      }

      // -1. Khi Sói Thần bật Khiên Thánh / Khiêu Khích (tauntShieldTimer > 0), ép quái trong bán kính 420px tập trung đánh Sói!
      if (creature && !creature.isStunned() && (creature.tauntShieldTimer || 0) > 0) {
        const distTaunt = Math.hypot(creature.x - this.x, creature.y - this.y);
        if (distTaunt <= 420) {
          return { kind: "wolf", target: creature, dist: distTaunt };
        }
      }

      // 0. Hải Quái Ăn Thịt chuyên săn người dân trên khắp đảo (chỉ quay sang cắn Sói/Dân Quân nếu bị đánh sát bên)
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

      // 1. Ưu tiên giao chiến với Sói Thần nếu Sói đang sống (Thần Thú Địch chủ động truy lùng Sói để đấu tay đôi!)
      if (creature && !creature.isStunned()) {
        const distW = Math.hypot(creature.x - this.x, creature.y - this.y);
        const aggroDist = this.isRivalBeast ? 620 : this.kind === "boss" ? 360 : this.aggroWolfTimer > 0 ? 320 : 185;
        if (distW <= aggroDist) {
          return { kind: "wolf", target: creature, dist: distW };
        }
      }

      // 1.5. Dân Quân / Lính Gác chắn đường gần đó
      if (Array.isArray(militia) && militia.length > 0 && !this.isRivalBeast) {
        let bestM = null;
        let bestMD = 135;
        for (const m of militia) {
          if (!m || !m.alive) continue;
          const d = Math.hypot(m.x - this.x, m.y - this.y);
          if (d < bestMD) {
            bestMD = d;
            bestM = m;
          }
        }
        if (bestM) return { kind: "militia", target: bestM, dist: bestMD };
      }

      const buildings = village ? village.buildings.filter((b) => b.alive && !b.isRuin) : [];

      // 2. Chiến Binh Cua Đá, Boss & Thần Thú Địch ưu tiên đập công trình phòng thủ/nhà
      if (this.kind === "brute" || this.isBossLike()) {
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
        if (!v.alive || v.isHeld || v.isAirborne || v.inHouse) continue;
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
      if (this.lungeTimer > 0) this.lungeTimer = Math.max(0, this.lungeTimer - dt);
      if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.aggroWolfTimer > 0) this.aggroWolfTimer = Math.max(0, this.aggroWolfTimer - dt);
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.atkDebuffTimer > 0) {
        this.atkDebuffTimer = Math.max(0, this.atkDebuffTimer - dt);
        if (this.atkDebuffTimer <= 0) this.atkDebuffPct = 0;
      }
      if (this.wetTimer > 0) {
        this.wetTimer = Math.max(0, this.wetTimer - dt);
        if (particles && Math.random() < dt * 5.0) {
          particles.spawn(
            this.x + (Math.random() - 0.5) * 18,
            this.y - this.drawHeight * (0.25 + Math.random() * 0.5),
            {
              vx: (Math.random() - 0.5) * 16,
              vy: 24 + Math.random() * 24,
              size: 2.5,
              color: "#7cf5ff",
              life: 0.42,
              gravity: 135,
            }
          );
        }
      }
      if (this.bossShieldTimer > 0) this.bossShieldTimer = Math.max(0, this.bossShieldTimer - dt);
      if (this.shadowFrenzyTimer > 0) this.shadowFrenzyTimer = Math.max(0, this.shadowFrenzyTimer - dt);
      if (this.reflectShieldTimer > 0) this.reflectShieldTimer = Math.max(0, this.reflectShieldTimer - dt);
      if (this.shamanShieldTimer > 0) this.shamanShieldTimer = Math.max(0, this.shamanShieldTimer - dt);
      if (this.iceShieldTimer > 0) {
        this.iceShieldTimer = Math.max(0, this.iceShieldTimer - dt);
        if (this.iceShieldTimer <= 0) this.iceShieldHp = 0;
      }
      if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
      if (this.milestoneBossId === "abyssal_leviathan") {
        this._checkAbyssalIceShield(particles, sfx);
      }
      if (this.shamanBeamTimer > 0) {
        this.shamanBeamTimer = Math.max(0, this.shamanBeamTimer - dt);
        if (this.shamanBeamTimer <= 0) this.shamanBeamTargets = [];
      }
      if (this.swoopTimer > 0) this.swoopTimer = Math.max(0, this.swoopTimer - dt);

      // Hành vi riêng cho Quái Bay Bắt Dân (harpy_raider): bay vượt địa hình, quắp dân và bay ra biển
      if (this.isFlying) {
        this.animTime += dt;
        if (this.frostSlowTimer > 0) this.frostSlowTimer = Math.max(0, this.frostSlowTimer - dt);
        this.z = this.swoopTimer > 0 ? 10 : 26 + Math.sin(this.animTime * 8) * 5;

        if (Math.hypot(this.knockVx, this.knockVy) > 12) {
          this.x += this.knockVx * dt;
          this.y += this.knockVy * dt;
          this.knockVx *= Math.pow(0.015, dt);
          this.knockVy *= Math.pow(0.015, dt);
          return;
        }
        if (this.stunTimer > 0) {
          this.stunTimer = Math.max(0, this.stunTimer - dt);
          return;
        }

        const hasWonderFrostFly = Boolean(
          village && typeof village.hasWonderRelic === "function" && village.hasWonderRelic("eternal_frost")
        );
        const frostMultFly = this.frostSlowTimer > 0 ? Math.max(0.4, 1 - (this.frostSlowPct || 0) / 100) : 1;
        const wetSlowFly = (this.wetTimer || 0) > 0 ? 0.85 : 1.0;
        const modSpeedFly = this.waveModifierId === "swift_tide" ? 1.25 : 1.0;
        const flySpeed =
          this.speed *
          (this.slowTimer > 0 ? 0.55 : 1) *
          frostMultFly *
          wetSlowFly *
          (hasWonderFrostFly ? 0.82 : 1.0) *
          modSpeedFly *
          (this.speedBoostTimer > 0 ? 1.2 : 1.0);

        if (this.carryingVillager) {
          const v = this.carryingVillager;
          if (!v.alive || !v.isKidnapped) {
            this.carryingVillager = null;
          } else {
            if (!this.escapePoint && island) {
              const outAng = Math.atan2(this.y - island.centerY, this.x - island.centerX);
              this.escapePoint = {
                x: island.centerX + Math.cos(outAng) * island.radiusX * 1.38,
                y: island.centerY + Math.sin(outAng) * island.radiusY * 1.38,
              };
            }
            const ex = this.escapePoint ? this.escapePoint.x : this.x + 400;
            const ey = this.escapePoint ? this.escapePoint.y : this.y;
            const dx = ex - this.x;
            const dy = ey - this.y;
            const dist = Math.hypot(dx, dy) || 1;
            const carrySpd = flySpeed * 0.76;
            this.x += (dx / dist) * carrySpd * dt;
            this.y += (dy / dist) * carrySpd * dt;
            this.isMoving = true;
            this.updateFacing(dx);
            v.x = this.x;
            v.y = this.y + 4;
            v.z = Math.max(0, this.z - 14);

            const field = island && typeof island.getIslandField === "function" ? island.getIslandField(this.x, this.y) : 0;
            if (field > 1.24 || dist < 24) {
              v.alive = false;
              v.hp = 0;
              v.isKidnapped = false;
              this.carryingVillager = null;
              this.alive = false;
              if (sfx) sfx.hit(true);
              if (particles) {
                particles.spawnRing(this.x, this.y - 10, 68, "#ff3b5c");
                particles.spawnText(this.x, this.y - 46, "☠ YÊU ĐIỂU ĐÃ BẮT MẤT DÂN LÀNG!", "#ff6677", 24);
              }
            }
            return;
          }
        }

        // Chưa quắp dân -> khóa mục tiêu vào 1 dân làng còn sống chưa bị bắt
        let victim = null;
        let bestD = Infinity;
        for (const v of villagers || []) {
          if (!v || !v.alive || v.isKidnapped || v.isHeld || v.isAirborne || v.inHouse) continue;
          const d = Math.hypot(v.x - this.x, v.y - this.y);
          if (d < bestD) {
            bestD = d;
            victim = v;
          }
        }
        if (victim) {
          const dx = victim.x - this.x;
          const dy = victim.y - this.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist <= 34) {
            this.carryingVillager = victim;
            victim.isKidnapped = true;
            victim.isHeld = false;
            this.swoopTimer = 0.35;
            if (island) {
              const outAng = Math.atan2(this.y - island.centerY, this.x - island.centerX);
              this.escapePoint = {
                x: island.centerX + Math.cos(outAng) * island.radiusX * 1.38,
                y: island.centerY + Math.sin(outAng) * island.radiusY * 1.38,
              };
            }
            if (sfx) sfx.warHorn();
            if (particles) {
              particles.spawnRing(victim.x, victim.y - 8, 56, "#ff4d6a");
              particles.spawnText(victim.x, victim.y - 48, "🦅 YÊU ĐIỂU BẮT DÂN! (Bấm/Bắn để cứu!)", "#ff758f", 22);
            }
          } else {
            this.x += (dx / dist) * flySpeed * dt;
            this.y += (dy / dist) * flySpeed * dt;
            this.isMoving = true;
            this.updateFacing(dx);
          }
          return;
        }

        // Nếu không còn dân ngoài trời -> lao vào quấy rối Sói hoặc Đền Thờ
        const fallbackTarget = creature && !creature.isStunned() ? creature : village && village.altar ? village.altar : null;
        if (fallbackTarget) {
          const dx = fallbackTarget.x - this.x;
          const dy = fallbackTarget.y - this.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist > 48) {
            this.x += (dx / dist) * flySpeed * dt;
            this.y += (dy / dist) * flySpeed * dt;
            this.isMoving = true;
            this.updateFacing(dx);
          } else if (this.attackCooldown <= 0) {
            this.attackCooldown = this.attackCadence * (hasWonderFrostFly ? 1.12 : 1.0);
            this.lungeTimer = 0.18;
            const harpyAtk = Math.max(1, Math.round(this.atk * (this.waveModifierId === "blood_frenzy" ? 1.18 : 1.0)));
            if (fallbackTarget === creature) {
              creature.takeDamage(harpyAtk, { particles, sfx, attacker: this, village });
            } else if (village && village.altar && typeof village.altar.takeDamage === "function") {
              village.altar.takeDamage(harpyAtk, particles, null);
            }
          }
        }
        return;
      }

      // Vật lý trục Z (cho phép Bàn Tay Thần nhặt & ném Yêu Tinh Hải Tặc xuống biển!)
      if (this.updateZPhysics(dt, island, particles, sfx, onSplashInSea)) {
        return;
      }

      this.animTime += dt;
      if (this.frostSlowTimer > 0) {
        this.frostSlowTimer = Math.max(0, this.frostSlowTimer - dt);
      }
      if (this.burnTimer > 0 && this.alive) {
        this.burnTimer = Math.max(0, this.burnTimer - dt);
        this._burnTickTimer = (this._burnTickTimer || 0) - dt;
        if (this._burnTickTimer <= 0) {
          this._burnTickTimer = 0.5;
          const pct = Math.max(0, Number(this.burnPctPerSec) || 0);
          if (pct > 0) {
            const effPct = this.isBossLike() ? Math.min(3.5, pct * 0.35) : pct;
            const burnDmg = Math.max(2, Math.round(this.maxHp * (effPct / 100) * 0.5));
            this.takeDamage(burnDmg, {
              particles,
              sfx: null,
              source: "wolf",
              village: this.burnVillage || village,
              onKilled: ctxObj.onEnemyKilled,
            });
            if (particles) {
              particles.spawn(this.x + (Math.random() - 0.5) * 18, this.y - 16, {
                vx: (Math.random() - 0.5) * 28,
                vy: -32 - Math.random() * 24,
                size: 3.5,
                color: "#ff6b35",
                life: 0.45,
                gravity: -15,
              });
              particles.spawnText(this.x + 8, this.y - 38, `🔥-${burnDmg}`, "#ff8a4c", 16);
            }
            if (!this.alive) return;
          }
        }
      }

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

      // Pha 2: Truy tìm mục tiêu & Tấn công (kèm kỹ năng cổ ngữ cho Boss & Thần Thú Địch + buff Đêm Huyết Nguyệt)
      const isBloodMoon = ctxObj.weatherKind === "bloodmoon";
      this._bloodMoonActive = isBloodMoon;
      const bmAtkMult = (isBloodMoon ? 1.35 : 1.0) * (this.waveModifierId === "blood_frenzy" ? 1.18 : 1.0);
      const bmSpdMult = isBloodMoon ? 1.25 : 1.0;
      const chosen = this.findTarget(creature, villagers, village, resources, ctxObj.militia || []);
      if (!chosen || !chosen.target) {
        this.isMoving = false;
        return;
      }

      // Pha lao Húc Cuồng Nộ đang thực thi của Huyết Trư Cổ Thú
      if (this.chargeDashTimer > 0 && this.chargeDir) {
        this.chargeDashTimer = Math.max(0, this.chargeDashTimer - dt);
        const dashSpd = 325;
        const nx = this.x + this.chargeDir.x * dashSpd * dt;
        const ny = this.y + this.chargeDir.y * dashSpd * dt;
        if (!island || island.isOnLand(nx, ny)) {
          this.x = nx;
          this.y = ny;
        }
        this.isMoving = true;
        this.updateFacing(this.chargeDir.x);
        if (particles && Math.random() < dt * 22) {
          particles.spawn(this.x - this.chargeDir.x * 16, this.y - 16, {
            vx: -this.chargeDir.x * 55 + (Math.random() - 0.5) * 40,
            vy: -25 - Math.random() * 35,
            size: 5,
            color: Math.random() < 0.5 ? "#ff5442" : "#ffe27a",
            life: 0.42,
            gravity: 90,
          });
        }
        if (!this.chargeHitDone && creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= 78) {
          this.chargeHitDone = true;
          const chargeDmg = Math.round(this.atk * bmAtkMult * 1.65);
          creature.takeDamage(chargeDmg, {
            particles,
            sfx,
            triggerShake,
            attacker: this,
            village,
            onEnemyKilled: ctxObj.onEnemyKilled,
            onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
          });
          if (island) {
            const px = creature.x + this.chargeDir.x * 68;
            const py = creature.y + this.chargeDir.y * 68;
            if (island.isOnLand(px, py)) {
              creature.x = px;
              creature.y = py;
            }
          }
          if (triggerShake) triggerShake(14, 0.35);
          if (particles) {
            particles.spawnRing(creature.x, creature.y - 14, 115, "#ff5442");
            particles.spawnText(creature.x, creature.y - (creature.drawHeight || 64) - 24, `🐗 HÚC CUỒNG NỘ! (-${chargeDmg})`, "#ff755c", 25);
          }
        }
        if (this.chargeDashTimer <= 0) {
          this.chargeDir = null;
          this.chargeHitDone = false;
        }
        return;
      }

      // Boss Hải Quái & 6 Thần Thú Địch: Tụ lực & thi triển kỹ năng đặc trưng
      if (this.isBossLike() && this.hasLanded) {
        if (this.bossCastState) {
          this.isMoving = false;
          this.bossCastTimer -= dt;
          if (this.bossCastTimer <= 0) {
            const castKind = this.bossCastState;
            this.bossCastState = null;
            this.lungeTimer = 0.18;
            this.bossSkillCooldown = this.isRivalBeast ? 6.6 + Math.random() * 1.8 : 8.4 + Math.random() * 2.0;
            const skillAtk = Math.round(this.atk * bmAtkMult);
            const auraWeakenPctSkill =
              creature &&
              typeof creature.getApexBonuses === "function" &&
              Math.hypot(creature.x - this.x, creature.y - this.y) <= 240
                ? creature.getApexBonuses().auraWeakenPct || 0
                : 0;
            const skillAuraMult = Math.max(0.7, 1 - auraWeakenPctSkill / 100);

            if (castKind === "shadow_step") {
              // 🌑 Sói Bóng Đêm — Ảnh Bộ: dịch chuyển chớp nhoáng sau lưng Sói & chém chí mạng
              if (creature) {
                const bx = creature.x - (creature.facing || 1) * 56;
                const by = creature.y + (Math.random() - 0.5) * 18;
                if (!island || island.isOnLand(bx, by)) {
                  this.x = bx;
                  this.y = by;
                }
                this.updateFacing(creature.x - this.x);
                const critDmg = Math.round(skillAtk * 1.5 * skillAuraMult);
                if (!creature.isStunned()) {
                  creature.takeDamage(critDmg, {
                    particles,
                    sfx,
                    triggerShake,
                    attacker: this,
                    village,
                    onEnemyKilled: ctxObj.onEnemyKilled,
                    onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
                  });
                }
              }
              if (triggerShake) triggerShake(10, 0.25);
              if (particles) {
                particles.spawnRing(this.x, this.y - 16, 125, "#b85cff");
                particles.spawnText(this.x, this.y - this.drawHeight - 20, "🌑 ẢNH BỘ CHÍ MẠNG!", "#d88aff", 25);
              }
            } else if (castKind === "shadow_howl") {
              // 🌑 Sói Bóng Đêm — Hú Bóng Đêm: +40% tốc đánh trong 4s
              this.shadowFrenzyTimer = 4.0;
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(this.x, this.y - 14, 155, "#ff476e");
                particles.spawnText(this.x, this.y - this.drawHeight - 22, "🌑 HÚ BÓNG ĐÊM! (+40% Tốc Đánh 4s)", "#ff7597", 24);
              }
            } else if (castKind === "storm_dive") {
              // ⚡ Ưng Bão Thần — Lao Kích Lôi Điện: lao xuống vòng cảnh báo vàng gây ST + Choáng 0.8s
              const dtgt = this.diveTarget || (creature ? { x: creature.x, y: creature.y } : { x: this.x, y: this.y });
              this.diveTarget = null;
              if (!island || island.isOnLand(dtgt.x, dtgt.y)) {
                this.x = dtgt.x;
                this.y = dtgt.y;
              }
              if (triggerShake) triggerShake(13, 0.34);
              if (sfx) sfx.thunder();
              if (particles) {
                particles.spawnRing(this.x, this.y - 10, 150, "#ffe866");
                particles.spawnRing(this.x, this.y - 10, 95, "#7cf5ff");
                particles.spawnText(this.x, this.y - this.drawHeight - 22, "⚡ LAO KÍCH LÔI ĐIỆN!", "#ffe866", 26);
              }
              if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= 118) {
                creature.takeDamage(Math.round(skillAtk * 1.32 * skillAuraMult), {
                  particles,
                  sfx: null,
                  triggerShake: null,
                  attacker: this,
                  village,
                  onEnemyKilled: ctxObj.onEnemyKilled,
                  onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
                });
                if ((creature.tauntShieldTimer || 0) <= 0 && (creature.titanTimer || 0) <= 0) {
                  creature.combatStunTimer = Math.max(creature.combatStunTimer || 0, 0.8);
                }
              }
            } else if (castKind === "reflect_shell") {
              // 🪨 Huyền Vũ Thạch Quy — Giáp Phản Đòn: 3.5s giảm 45% ST & phản 35% ST cận chiến
              this.reflectShieldTimer = 3.5;
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(this.x, this.y - 14, 145, "#4ef0b8");
                particles.spawnText(this.x, this.y - this.drawHeight - 22, "🪨 GIÁP PHẢN ĐÒN! (-45% ST · Phản 35%)", "#7effd4", 24);
              }
            } else if (castKind === "boar_charge") {
              // 🐗 Huyết Trư Cổ Thú — Húc Cuồng Nộ: khởi động cú lao tốc độ cao
              if (!this.chargeDir && creature) {
                const dxC = creature.x - this.x;
                const dyC = creature.y - this.y;
                const lenC = Math.hypot(dxC, dyC) || 1;
                this.chargeDir = { x: dxC / lenC, y: dyC / lenC };
              }
              this.chargeDashTimer = 0.65;
              this.chargeHitDone = false;
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(this.x, this.y - 12, 125, "#ff5442");
                particles.spawnText(this.x, this.y - this.drawHeight - 20, "🐗 HÚC CUỒNG NỘ!", "#ff755c", 25);
              }
            } else if (castKind === "tidal_slam" || castKind === "flame_leap" || castKind === "glacial_slam" || castKind === "earth_quake") {
              const slamRadius = castKind === "flame_leap" ? 200 : castKind === "earth_quake" ? 195 : 215;
              if (triggerShake) triggerShake(15, 0.38);
              if (sfx) sfx.thunder();
              if (particles) {
                const c1 =
                  castKind === "flame_leap"
                    ? "#ff6828"
                    : castKind === "glacial_slam"
                      ? "#66e8ff"
                      : castKind === "earth_quake"
                        ? "#4ef0b8"
                        : "#ff3b6b";
                const c2 = castKind === "flame_leap" ? "#ffe27a" : castKind === "glacial_slam" ? "#ffffff" : "#b85cff";
                const txt =
                  castKind === "flame_leap"
                    ? "🔥 LƯỚT TRẢM LỬA! (Thiêu Đốt 3s)"
                    : castKind === "glacial_slam"
                      ? "❄️ ĐẬP BĂNG! (Làm Chậm 30% + Giáp Băng)"
                      : castKind === "earth_quake"
                        ? "🪨 ĐỊA CHẤN THẠCH QUY!"
                        : "🌊 THỦY TRIỀU CHẤN!";
                if (typeof particles.spawnRuneCircle === "function") {
                  particles.spawnRuneCircle(this.x, this.y - 6, {
                    radius: slamRadius,
                    color: c1,
                    secondary: c2,
                    duration: 1.9,
                    glyphs: 12,
                    starPoints: 8,
                    speed: 1.45,
                  });
                }
                particles.spawnRing(this.x, this.y - 10, slamRadius, c1);
                particles.spawnText(this.x, this.y - this.drawHeight - 22, txt, c1, 27);
              }
              if (castKind === "flame_leap" && island && typeof island.addScorch === "function") {
                island.addScorch(this.x, this.y);
              }
              if (castKind === "glacial_slam") {
                this.bossShieldTimer = Math.max(this.bossShieldTimer, 4.5);
              }
              if (village && village.buildings) {
                for (const b of village.buildings) {
                  if (b.alive && Math.hypot(b.x - this.x, b.y - this.y) <= slamRadius) {
                    b.takeDamage(Math.round(skillAtk * 0.85 * skillAuraMult), particles, null);
                  }
                }
              }
              if (Array.isArray(villagers)) {
                for (const v of villagers) {
                  if (v && v.alive && !v.isHeld && !v.isAirborne && !v.inHouse && Math.hypot(v.x - this.x, v.y - this.y) <= slamRadius) {
                    v.takeDamage(Math.round(skillAtk * 0.75 * skillAuraMult), particles, null);
                  }
                }
              }
              if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= slamRadius + 18) {
                creature.takeDamage(Math.round(skillAtk * 0.85 * skillAuraMult), {
                  particles,
                  sfx: null,
                  triggerShake: null,
                  attacker: this,
                  village,
                  onEnemyKilled: ctxObj.onEnemyKilled,
                  onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
                });
                if (castKind === "flame_leap") {
                  creature.enemyBurnTimer = 3.0;
                  creature.enemyBurnDps = Math.max(8, Math.round(skillAtk * 0.42));
                } else if (castKind === "glacial_slam") {
                  creature.enemySlowTimer = 3.5;
                  creature.enemySlowPct = 30;
                }
              }
            } else if (castKind === "fleet_barrage") {
              // ☠️ Hải Tặc Vương Hắc Triều — Loạt Đại Bác Hắc Triều: AOE lên Sói/làng + buff +20% tốc chạy (4s) cho quái đồng minh
              const barrageR = 260;
              this.milestoneSkillCd = 12.0;
              this.bossSkillCooldown = Math.max(this.bossSkillCooldown || 0, 4.0);
              if (triggerShake) triggerShake(14, 0.36);
              if (sfx) sfx.thunder();
              if (particles) {
                particles.spawnRing(this.x, this.y - 10, barrageR, "#ff5c7a");
                particles.spawnText(
                  this.x,
                  this.y - this.drawHeight - 26,
                  "☠️ LOẠT ĐẠI BÁC HẮC TRIỀU! (+20% Tốc Quái 4s)",
                  "#ff5c7a",
                  26
                );
              }
              if (village && village.buildings) {
                for (const b of village.buildings) {
                  if (b.alive && Math.hypot(b.x - this.x, b.y - this.y) <= barrageR) {
                    b.takeDamage(Math.round(skillAtk * 0.8 * skillAuraMult), particles, null);
                  }
                }
              }
              if (Array.isArray(villagers)) {
                for (const v of villagers) {
                  if (v && v.alive && !v.isHeld && !v.isAirborne && !v.inHouse && Math.hypot(v.x - this.x, v.y - this.y) <= barrageR) {
                    v.takeDamage(Math.round(skillAtk * 0.7 * skillAuraMult), particles, null);
                  }
                }
              }
              if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= barrageR + 18) {
                creature.takeDamage(Math.round(skillAtk * 0.9 * skillAuraMult), {
                  particles,
                  sfx: null,
                  triggerShake: null,
                  attacker: this,
                  village,
                  onEnemyKilled: ctxObj.onEnemyKilled,
                  onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
                });
              }
              const allyPool = Array.isArray(ctxObj.allies) ? ctxObj.allies : Array.isArray(ctxObj.enemies) ? ctxObj.enemies : [];
              for (const ally of allyPool) {
                if (ally && ally.alive && Math.hypot(ally.x - this.x, ally.y - this.y) <= 340) {
                  ally.speedBoostTimer = Math.max(ally.speedBoostTimer || 0, 4.0);
                }
              }
              this.speedBoostTimer = Math.max(this.speedBoostTimer || 0, 4.0);
            } else if (castKind === "void_portal") {
              // 🔥 Pháp Sư Hư Không — Cổng Hư Không: mở cổng triệu hồi Yêu Điểu & Pháp Sư (trần 9 quái phụ) + làm chậm Dân Quân
              this.milestoneSkillCd = 14.0;
              this.bossSkillCooldown = Math.max(this.bossSkillCooldown || 0, 4.0);
              const allyPool = Array.isArray(ctxObj.allies) ? ctxObj.allies : Array.isArray(ctxObj.enemies) ? ctxObj.enemies : [];
              const activeAllies = allyPool.filter((a) => a && a.alive && a !== this).length;
              if (activeAllies < 9) {
                this.pendingMilestoneSummons = true;
              }
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(this.x, this.y - 12, 220, "#c084fc");
                particles.spawnText(
                  this.x,
                  this.y - this.drawHeight - 28,
                  activeAllies < 9
                    ? "🔥 CỔNG HƯ KHÔNG! TRIỆU HỒI YÊU ĐIỂU & PHÁP SƯ!"
                    : "🔥 SÓNG HƯ KHÔNG! LÀM CHẬM DÂN QUÂN!",
                  "#c084fc",
                  24
                );
              }
              if (Array.isArray(ctxObj.militia)) {
                for (const m of ctxObj.militia) {
                  if (m && m.alive && Math.hypot(m.x - this.x, m.y - this.y) <= 280) {
                    m.voidSlowTimer = Math.max(m.voidSlowTimer || 0, 3.5);
                  }
                }
              }
            } else {
              if (this.kind === "boss") this.pendingSummons += 2;
              this.bossShieldTimer = 5.4;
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
                particles.spawnText(
                  this.x,
                  this.y - this.drawHeight - 22,
                  this.kind === "boss" ? "🔱 TRIỆU HỒI HẢI TẶC · +GIÁP VỎ!" : "🛡 KHIÊN THẦN THÚ ĐỊCH!",
                  "#c79eff",
                  24
                );
              }
            }
            if (this.milestoneBossId && castKind !== "fleet_barrage" && castKind !== "void_portal") {
              this.milestoneSkillCd = Math.max(this.milestoneSkillCd || 0, 4.0);
            }
          }
          return;
        }

        // Kỹ năng riêng của 3 Đại Boss Mốc 10 Đợt (khi không đang niệm chiêu khác)
        if (this.milestoneBossId === "dread_admiral") {
          this.milestoneSkillCd -= dt;
          if (this.milestoneSkillCd <= 0) {
            this.milestoneSkillCd = 12.0;
            this.bossCastState = "fleet_barrage";
            this.bossCastDuration = 2.5;
            this.bossCastTimer = 2.5;
            this.isMoving = false;
            if (sfx) sfx.warHorn();
            if (particles) {
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 28,
                "☠️ HẢI TẶC VƯƠNG NẠP ĐẠI BÁC! (Sét/Thiên Thạch để ngắt)",
                "#ff5c7a",
                22
              );
            }
            return;
          }
        } else if (this.milestoneBossId === "void_archmage") {
          this.milestoneSkillCd -= dt;
          if (this.milestoneSkillCd <= 0) {
            this.milestoneSkillCd = 14.0;
            this.bossCastState = "void_portal";
            this.bossCastDuration = 2.2;
            this.bossCastTimer = 2.2;
            this.isMoving = false;
            if (sfx) sfx.warHorn();
            if (particles) {
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 28,
                "🔥 PHÁP SƯ HƯ KHÔNG MỞ CỔNG! (Sét/Thiên Thạch để ngắt)",
                "#c084fc",
                22
              );
            }
            return;
          }
        }

        this.bossSkillCooldown -= dt;
        if (this.bossSkillCooldown <= 0 && chosen.dist <= 340) {
          this.bossSkillToggle = (this.bossSkillToggle + 1) % 2;
          if (this.kind === "rival_tiger") {
            this.bossCastState = "flame_leap";
            this.bossCastDuration = 1.65;
          } else if (this.kind === "rival_bear") {
            this.bossCastState = this.bossSkillToggle === 1 ? "glacial_slam" : "tide_call";
            this.bossCastDuration = 1.85;
          } else if (this.kind === "rival_shadow_wolf") {
            this.bossCastState = this.bossSkillToggle === 1 ? "shadow_step" : "shadow_howl";
            this.bossCastDuration = 0.78;
          } else if (this.kind === "rival_storm_hawk") {
            this.bossCastState = "storm_dive";
            this.bossCastDuration = 0.9;
            this.diveTarget = creature ? { x: creature.x, y: creature.y } : { x: this.x, y: this.y };
          } else if (this.kind === "rival_stone_turtle") {
            this.bossCastState = this.bossSkillToggle === 1 ? "reflect_shell" : "earth_quake";
            this.bossCastDuration = this.bossCastState === "reflect_shell" ? 0.85 : 1.45;
          } else if (this.kind === "rival_crimson_boar") {
            this.bossCastState = "boar_charge";
            this.bossCastDuration = 0.85;
            const txC = creature ? creature.x : chosen.target.x;
            const tyC = creature ? creature.y : chosen.target.y;
            const dxC = txC - this.x;
            const dyC = tyC - this.y;
            const lenC = Math.hypot(dxC, dyC) || 1;
            this.chargeDir = { x: dxC / lenC, y: dyC / lenC };
            this.updateFacing(dxC);
          } else {
            this.bossCastState = this.bossSkillToggle === 1 ? "tidal_slam" : "tide_call";
            this.bossCastDuration = 2.1;
          }
          this.bossCastTimer = this.bossCastDuration;
          this.isMoving = false;
          if (sfx) sfx.warHorn();
          if (particles) {
            const warnMap = {
              flame_leap: "⚠ HỔ THẦN TỤ LƯỚT TRẢM LỬA!",
              glacial_slam: "⚠ GẤU BĂNG TỤ ĐẬP BĂNG!",
              shadow_step: "⚠ SÓI BÓNG ĐÊM TỤ ẢNH BỘ!",
              shadow_howl: "⚠ SÓI BÓNG ĐÊM HÚ CUỒNG NỘ!",
              storm_dive: "⚡ ƯNG BÃO KHÓA MỤC TIÊU LAO KÍCH!",
              reflect_shell: "🪨 THẠCH QUY KÍCH HOẠT GIÁP PHẢN ĐÒN!",
              earth_quake: "🪨 THẠCH QUY TỤ LỰC ĐỊA CHẤN!",
              boar_charge: "🐗 HUYẾT TRƯ TỤ LỰC HÚC CUỒNG NỘ!",
              tidal_slam: "⚠ BOSS TỤ LỰC THỦY TRIỀU! (Sét/Thiên Thạch để ngắt)",
              tide_call: "⚠ BOSS MỞ CỔ NGỮ TRIỆU HỒI! (Sét/Thiên Thạch để ngắt)",
            };
            particles.spawnText(this.x, this.y - this.drawHeight - 26, warnMap[this.bossCastState] || "⚠ TỤ LỰC!", "#ffe088", 21);
          }
          return;
        }
      }

      const t = chosen.target;
      const extraRadius = chosen.kind === "building" ? (t.solidRadius || 28) * 0.75 : chosen.kind === "wolf" ? 44 : 12;
      const reach = this.attackRange + extraRadius;
      const hasWonderFrost = Boolean(
        village && typeof village.hasWonderRelic === "function" && village.hasWonderRelic("eternal_frost")
      );
      const wonderFrostCdMult = hasWonderFrost ? 1.12 : 1.0;
      const frostMult = this.frostSlowTimer > 0 ? Math.max(0.35, 1 - (this.frostSlowPct || 0) / 100) : 1;
      const wetSlowMult = (this.wetTimer || 0) > 0 ? 0.85 : 1.0;
      const modSpeedMult = this.waveModifierId === "swift_tide" ? 1.25 : 1.0;
      const effSpeed =
        this.speed *
        (this.slowTimer > 0 ? 0.52 : 1) *
        frostMult *
        wetSlowMult *
        bmSpdMult *
        (hasWonderFrost ? 0.82 : 1.0) *
        modSpeedMult *
        (this.speedBoostTimer > 0 ? 1.2 : 1.0);

      // Hành vi hỗ trợ hậu phương của Pháp Sư Hải Tặc (pirate_shaman): giữ tầm 150–210px & hồi +14% HP + khiên -25% ST mỗi 5.5s
      if (this.isShaman && this.hasLanded) {
        const allyPool = Array.isArray(ctxObj.allies) ? ctxObj.allies : Array.isArray(ctxObj.enemies) ? ctxObj.enemies : [];
        this.shamanHealCd = (this.shamanHealCd ?? 3.0) - dt;
        if (this.shamanHealCd <= 0) {
          const candidates = allyPool
            .filter(
              (a) =>
                a &&
                a.alive &&
                a !== this &&
                !a.isHeld &&
                !a.isAirborne &&
                Math.hypot(a.x - this.x, a.y - this.y) <= 280
            )
            .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))
            .slice(0, 3);
          if (candidates.length > 0) {
            this.shamanHealCd = 5.5;
            this.shamanBeamTargets = candidates;
            this.shamanBeamTimer = 1.3;
            for (const ally of candidates) {
              const healPct = typeof ally.isBossLike === "function" && ally.isBossLike() ? 0.045 : 0.14;
              const healAmt = Math.max(6, Math.round(ally.maxHp * healPct));
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              ally.shamanShieldTimer = Math.max(ally.shamanShieldTimer || 0, 3.5);
              if (particles) {
                particles.spawnRing(ally.x, ally.y - 10, 44, "#4dff91");
                particles.spawnText(ally.x, ally.y - (ally.drawHeight || 30) - 10, `+${healAmt} 🛡`, "#7dffb2", 18);
              }
            }
            if (sfx) sfx.rain();
            if (particles) {
              particles.spawnRing(this.x, this.y - 14, 72, "#4dff91");
              particles.spawnText(this.x, this.y - this.drawHeight - 18, "🌿 +14% HP & Khiên!", "#62ff9e", 21);
            }
          } else {
            this.shamanHealCd = 1.2;
          }
        }

        // Giữ vị trí hậu phương cách tuyến đầu / mục tiêu khoảng 150–210px
        const frontAllies = allyPool.filter(
          (a) => a && a.alive && a !== this && !a.isShaman && !a.isFlying && !a.isHeld && !a.isAirborne
        );
        let anchorX = t.x;
        let anchorY = t.y;
        let desiredMin = 150;
        let desiredMax = 210;
        if (frontAllies.length > 0) {
          let nearestFront = frontAllies[0];
          let bestFD = Math.hypot(nearestFront.x - this.x, nearestFront.y - this.y);
          for (let i = 1; i < frontAllies.length; i++) {
            const fd = Math.hypot(frontAllies[i].x - this.x, frontAllies[i].y - this.y);
            if (fd < bestFD) {
              bestFD = fd;
              nearestFront = frontAllies[i];
            }
          }
          // Đứng lùi sau đồng đội tuyến đầu so với mục tiêu khoảng 165px
          const fx = nearestFront.x - t.x;
          const fy = nearestFront.y - t.y;
          const flen = Math.hypot(fx, fy) || 1;
          anchorX = nearestFront.x + (fx / flen) * 165;
          anchorY = nearestFront.y + (fy / flen) * 165;
          const distAnchor = Math.hypot(anchorX - this.x, anchorY - this.y);
          if (distAnchor > 34) {
            const nx = this.x + ((anchorX - this.x) / distAnchor) * effSpeed * dt;
            const ny = this.y + ((anchorY - this.y) / distAnchor) * effSpeed * dt;
            if (!island || island.isOnLand(nx, ny)) {
              this.x = nx;
              this.y = ny;
              this.isMoving = true;
              this.updateFacing(anchorX - this.x);
              return;
            }
          }
          this.isMoving = false;
          this.updateFacing(t.x - this.x);
          return;
        }
        // Không còn đồng đội tuyến đầu -> giữ khoảng cách 150–210px với mục tiêu và bắn phép nhẹ
        const dxT = t.x - this.x;
        const dyT = t.y - this.y;
        const distT = Math.hypot(dxT, dyT) || 1;
        if (distT < desiredMin) {
          const rx = this.x - (dxT / distT) * effSpeed * 0.85 * dt;
          const ry = this.y - (dyT / distT) * effSpeed * 0.85 * dt;
          if (!island || island.isOnLand(rx, ry)) {
            this.x = rx;
            this.y = ry;
            this.isMoving = true;
            this.updateFacing(-dxT);
            return;
          }
        } else if (distT > desiredMax) {
          const ax = this.x + (dxT / distT) * effSpeed * dt;
          const ay = this.y + (dyT / distT) * effSpeed * dt;
          if (!island || island.isOnLand(ax, ay)) {
            this.x = ax;
            this.y = ay;
            this.isMoving = true;
            this.updateFacing(dxT);
            return;
          }
          // Bị chặn bởi mép nước: trượt dọc trục hoặc lùi vào tâm đảo, tuyệt đối không bắn xuyên màn hình!
          if (island.isOnLand(ax, this.y)) {
            this.x = ax;
            this.isMoving = true;
            this.updateFacing(dxT);
            return;
          }
          if (island.isOnLand(this.x, ay)) {
            this.y = ay;
            this.isMoving = true;
            this.updateFacing(dxT);
            return;
          }
          const cx = island.centerX || 1440;
          const cy = island.centerY || 864;
          const dcx = cx - this.x;
          const dcy = cy - this.y;
          const dcl = Math.hypot(dcx, dcy) || 1;
          const sx = this.x + (dcx / dcl) * effSpeed * dt;
          const sy = this.y + (dcy / dcl) * effSpeed * dt;
          if (island.isOnLand(sx, sy)) {
            this.x = sx;
            this.y = sy;
            this.isMoving = true;
            this.updateFacing(dcx);
          } else {
            this.isMoving = false;
          }
          return;
        }
        this.isMoving = false;
        this.updateFacing(dxT);
        const maxShamanAttackRange = Math.max(desiredMax + 15, this.attackRange || 175);
        if (distT > maxShamanAttackRange) return;
        if (this.attackCooldown <= 0) {
          const frostAtkMultS = this.frostSlowTimer > 0 ? Math.max(0.5, 1 - (this.frostSlowPct || 0) / 100) : 1;
          this.attackCooldown = (this.attackCadence / frostAtkMultS) * wonderFrostCdMult;
          this.lungeTimer = 0.18;
          const atkDebuffMultS = this.atkDebuffTimer > 0 ? Math.max(0.5, 1 - (this.atkDebuffPct || 30) / 100) : 1;
          const effAtk = Math.max(1, Math.round(this.atk * bmAtkMult * atkDebuffMultS));
          if (chosen.kind === "wolf") {
            creature.takeDamage(effAtk, { particles, sfx, triggerShake, attacker: this, village, onEnemyKilled: ctxObj.onEnemyKilled });
          } else if (chosen.kind === "militia") {
            t.takeDamage(effAtk, particles, sfx, creature ? creature.alignment : 0, village);
          } else if (chosen.kind === "building") {
            t.takeDamage(effAtk, particles, sfx);
          }
          if (particles) {
            particles.spawnRing(t.x, t.y - 12, 34, "#4dff91");
          }
        }
        return;
      }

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
          const frostAtkMult = this.frostSlowTimer > 0 ? Math.max(0.5, 1 - (this.frostSlowPct || 0) / 100) : 1;
          const baseCd = ((this.shadowFrenzyTimer > 0 ? this.attackCadence / 1.4 : this.attackCadence) / frostAtkMult) * wonderFrostCdMult;
          const allyPool = Array.isArray(ctxObj.allies) ? ctxObj.allies : Array.isArray(ctxObj.enemies) ? ctxObj.enemies : [];
          let crowdExtraCd = 0;
          if (chosen.kind === "wolf" && !this.isBossLike() && creature) {
            const nearWolf = allyPool
              .filter(
                (a) =>
                  a &&
                  a.alive &&
                  !a.isHeld &&
                  !a.isAirborne &&
                  !a.isFlying &&
                  !a.isShaman &&
                  !a.isBossLike() &&
                  Math.hypot(a.x - creature.x, a.y - creature.y) <= 75
              )
              .sort((a, b) => Math.hypot(a.x - creature.x, a.y - creature.y) - Math.hypot(b.x - creature.x, b.y - creature.y));
            const myRank = nearWolf.indexOf(this);
            if (nearWolf.length >= 5 && (myRank === -1 || myRank >= 4)) {
              crowdExtraCd = 0.45;
            }
          }
          this.attackCooldown = baseCd + crowdExtraCd;
          this.lungeTimer = 0.18;
          this.hitCount += 1;
          const auraWeakenPct =
            creature &&
            typeof creature.getApexBonuses === "function" &&
            Math.hypot(creature.x - this.x, creature.y - this.y) <= 240
              ? creature.getApexBonuses().auraWeakenPct || 0
              : 0;
          const auraMult = Math.max(0.7, 1 - auraWeakenPct / 100);
          const atkDebuffMult = this.atkDebuffTimer > 0 ? Math.max(0.5, 1 - (this.atkDebuffPct || 30) / 100) : 1;
          const effAtk = Math.max(1, Math.round(this.atk * bmAtkMult * auraMult * atkDebuffMult));

          if (chosen.kind === "wolf") {
            creature.takeDamage(effAtk, {
              particles,
              sfx,
              triggerShake,
              attacker: this,
              enemies: allyPool,
              village,
              onEnemyKilled: ctxObj.onEnemyKilled,
              onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
            });
          } else if (chosen.kind === "militia") {
            t.takeDamage(effAtk, particles, sfx, creature ? creature.alignment : 0, village);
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
              t.takeDamage(effAtk, particles, sfx);
            }
          } else if (chosen.kind === "building") {
            t.takeDamage(effAtk, particles, sfx);
          } else if (chosen.kind === "altar" && village) {
            let altarFallen = false;
            if (village.altar && typeof village.altar.takeDamage === "function") {
              altarFallen = village.altar.takeDamage(effAtk, particles, null);
            }
            if (village.mana > 0) {
              village.mana = Math.max(0, village.mana - 8);
            } else {
              village.wood = Math.max(0, village.wood - 5);
              village.grain = Math.max(0, village.grain - 5);
              if (particles) {
                particles.spawnText(village.altar.x, village.altar.y - 64, "⚠ ĐỀN THỜ BỊ CƯỚP (-5 Gỗ · -5 Lúa)!", "#ff6647", 18);
              }
            }
            if (village.festivalBlessing > 0) {
              village.festivalBlessing = Math.max(0, village.festivalBlessing - 6);
            }
            if (triggerShake) triggerShake(8, 0.22);
            if (sfx) sfx.hit(true);
            if (particles) {
              particles.spawnRing(t.x, t.y - 10, 85, "#ff3b4e");
              particles.spawnText(t.x, t.y - 88, `⚠ ĐỀN THỜ BỊ TẤN CÔNG! (-${effAtk} HP · -8 Mana)`, "#ff596b", 22);
            }
            if (altarFallen && typeof ctxObj.onAltarDestroyed === "function") {
              ctxObj.onAltarDestroyed();
            }
          }

          // Boss & 6 Thần Thú Địch mỗi đòn thứ 3 tung đòn đặc trưng!
          if (this.isBossLike() && this.hitCount % 3 === 0) {
            if (triggerShake) triggerShake(12, 0.32);
            const meta3 = RIVAL_BEAST_META[this.kind];
            if (particles) {
              const swCol = meta3 ? meta3.color : "#c43b72";
              const swTxt =
                this.kind === "rival_tiger"
                  ? "🔥 LƯỚT TRẢM LỬA!"
                  : this.kind === "rival_bear"
                    ? "❄️ ĐẬP BĂNG!"
                    : this.kind === "rival_shadow_wolf"
                      ? "🌑 TRẢM BÓNG ĐÊM!"
                      : this.kind === "rival_storm_hawk"
                        ? "⚡ LÔI ĐIỆN TRẢM!"
                        : this.kind === "rival_stone_turtle"
                          ? "🪨 THẠCH CHẤN!"
                          : this.kind === "rival_crimson_boar"
                            ? "🐗 HÚC NỔ LỬA!"
                            : "SÓNG CHẤN ĐỘNG!";
              particles.spawnRing(this.x, this.y - 12, 165, swCol);
              particles.spawnText(this.x, this.y - this.drawHeight - 16, swTxt, swCol, 25);
            }
            if (this.kind === "rival_bear") {
              this.bossShieldTimer = Math.max(this.bossShieldTimer, 3.5);
            }
            if (village && village.buildings) {
              for (const b of village.buildings) {
                if (b.alive && Math.hypot(b.x - this.x, b.y - this.y) <= 165) {
                  b.takeDamage(Math.round(effAtk * 0.55), particles, null);
                }
              }
            }
            if (Array.isArray(villagers)) {
              for (const v of villagers) {
                if (v && v.alive && !v.isHeld && !v.isAirborne && !v.inHouse && Math.hypot(v.x - this.x, v.y - this.y) <= 165) {
                  v.takeDamage(Math.round(effAtk * 0.5), particles, null);
                }
              }
            }
            if (creature && !creature.isStunned() && Math.hypot(creature.x - this.x, creature.y - this.y) <= 175) {
              creature.takeDamage(Math.round(effAtk * 0.45), {
                particles,
                sfx: null,
                triggerShake: null,
                attacker: this,
                village,
                onEnemyKilled: ctxObj.onEnemyKilled,
                onDuelWolfDefeated: ctxObj.onDuelWolfDefeated,
              });
              if (this.kind === "rival_tiger") {
                creature.enemyBurnTimer = 3.0;
                creature.enemyBurnDps = Math.max(8, Math.round(effAtk * 0.42));
              } else if (this.kind === "rival_bear") {
                creature.enemySlowTimer = 3.5;
                creature.enemySlowPct = 30;
              }
            }
          }
        }
      }
    }

    render(ctx, assets, showDebug = false) {
      if (!this.alive && !(this.isDuelBoss && this.duelFadeAlpha > 0.02)) return;
      if (assets) this._lastAssets = assets;
      const lungeP = Math.max(0, Math.min(1, (this.lungeTimer || 0) / 0.18));
      const recoilP = Math.max(0, Math.min(1, (this.recoilTimer || 0) / 0.13));
      const animShiftX = Math.sin(lungeP * Math.PI) * (this.facing || 1) * 9 + recoilP * (this.recoilDir || -1) * 6;
      const animTilt = Math.sin(lungeP * Math.PI) * (this.facing || 1) * 0.12 - recoilP * (this.recoilDir || -1) * 0.14;
      const animScaleX = 1 + Math.sin(lungeP * Math.PI) * 0.08 - recoilP * 0.06;
      const animScaleY = 1 - Math.sin(lungeP * Math.PI) * 0.06 + recoilP * 0.07;
      const hasAnimPose = lungeP > 0 || recoilP > 0;
      const useFade = this.isDuelBoss && this.duelFadeAlpha < 0.999;
      if (useFade) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, this.duelFadeAlpha));
      }

      // Hào quang Đêm Huyết Nguyệt cho mọi quái
      if (this._bloodMoonActive && !this.isBossLike()) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 58, 72, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), 16, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Hào quang & Tín hiệu kỹ năng báo trước cho Boss Hải Quái / 6 Thần Thú Địch
      if (this.isBossLike()) {
        const rivalMeta = RIVAL_BEAST_META[this.kind] || null;
        // Vòng cảnh báo vàng dưới chân Sói cho Ưng Bão Thần (Lao Kích Lôi Điện)
        if (this.bossCastState === "storm_dive" && this.diveTarget) {
          const prog = Math.max(0, Math.min(1, 1 - this.bossCastTimer / Math.max(0.1, this.bossCastDuration)));
          const rDive = 96;
          ctx.save();
          ctx.fillStyle = `rgba(255, 226, 82, ${(0.14 + prog * 0.28).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(Math.round(this.diveTarget.x), Math.round(this.diveTarget.y), rDive, Math.round(rDive * 0.54), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#ffe866";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(Math.round(this.diveTarget.x), Math.round(this.diveTarget.y), Math.round(rDive * (1 - prog * 0.35)), Math.round(rDive * 0.54 * (1 - prog * 0.35)), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Vệt lao đỏ báo trước cho Huyết Trư Cổ Thú (Húc Cuồng Nộ)
        if (this.bossCastState === "boar_charge" && this.chargeDir) {
          const prog = Math.max(0, Math.min(1, 1 - this.bossCastTimer / Math.max(0.1, this.bossCastDuration)));
          const ex = this.x + this.chargeDir.x * 230;
          const ey = this.y + this.chargeDir.y * 230;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 68, 52, ${(0.45 + prog * 0.48).toFixed(2)})`;
          ctx.lineWidth = 26;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(Math.round(this.x), Math.round(this.y - 6));
          ctx.lineTo(Math.round(ex), Math.round(ey - 6));
          ctx.stroke();
          ctx.strokeStyle = "#ffe27a";
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(Math.round(this.x), Math.round(this.y - 6));
          ctx.lineTo(Math.round(ex), Math.round(ey - 6));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        const mBossMeta = this.milestoneBossId ? MILESTONE_BOSSES[this.milestoneBossId] : null;
        if (this.bossCastState && this.bossCastState !== "storm_dive" && this.bossCastState !== "boar_charge") {
          const prog = Math.max(0, Math.min(1, 1 - this.bossCastTimer / Math.max(0.1, this.bossCastDuration)));
          const maxR = this.bossCastState === "tide_call" || this.bossCastState === "reflect_shell" || this.bossCastState === "shadow_howl" ? 145 : this.bossCastState === "fleet_barrage" ? 245 : 205;
          const col = mBossMeta ? mBossMeta.tint : rivalMeta ? rivalMeta.color : this.bossCastState === "tidal_slam" ? "#ff3b6b" : "#b85cff";
          const sec = rivalMeta ? rivalMeta.secondary : "#ffffff";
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
          ctx.globalAlpha = 0.16 + prog * 0.22;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(Math.round(this.x), Math.round(this.y - 4), Math.round(maxR * prog), Math.round(maxR * prog * 0.54), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const pulse = 1 + Math.sin(this.animTime * 3.6) * 0.08;
        const r = Math.round((mBossMeta ? 114 : 92) * pulse);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(Math.round(this.x), Math.round(this.y - 8), 8, Math.round(this.x), Math.round(this.y - 8), r);
        if (rivalMeta) {
          g.addColorStop(0, rivalMeta.aura0);
          g.addColorStop(0.6, rivalMeta.aura1);
        } else {
          g.addColorStop(0, "rgba(210, 48, 108, 0.36)");
          g.addColorStop(0.6, "rgba(116, 36, 168, 0.16)");
        }
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 6), r, Math.round(r * 0.44), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Hào quang nền & ấn ký HD-2D đặc trưng của 3 Đại Boss Mốc 10 Đợt
        if (mBossMeta) {
          ctx.save();
          const cxB = Math.round(this.x);
          const cyB = Math.round(this.y - 3);
          const rxB = Math.round(this.drawHeight * 0.56);
          const ryB = Math.round(rxB * 0.44);
          const rotPulse = this.animTime * 1.4;
          ctx.strokeStyle = mBossMeta.tint;
          ctx.globalAlpha = 0.62 + Math.sin(this.animTime * 4.5) * 0.16;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([10, 6]);
          ctx.lineDashOffset = -this.animTime * 28;
          ctx.beginPath();
          ctx.ellipse(cxB, cyB, rxB, ryB, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          // 4 điểm sáng xoay quanh ấn ký chân Đại Boss
          ctx.fillStyle = "#ffffff";
          for (let k = 0; k < 4; k++) {
            const a = rotPulse + (Math.PI * 0.5) * k;
            const gx = Math.round(cxB + Math.cos(a) * rxB);
            const gy = Math.round(cyB + Math.sin(a) * ryB);
            ctx.fillRect(gx - 2, gy - 2, 4, 4);
          }
          ctx.restore();
        }
      }

      // Vẽ riêng cho 🌑 Sói Bóng Đêm từ sprite sheet Sói 4 chân (wolf_good_master) — cache trước strip 4x2 nhỏ để mượt 60FPS & không lag filter mỗi khung hình
      const quadWolfAsset = this.kind === "rival_shadow_wolf" && assets && typeof assets.get === "function" ? assets.get("wolf_good_master") : null;
      const quadWolfSheet = quadWolfAsset && (quadWolfAsset.canvas || (quadWolfAsset.tagName ? quadWolfAsset : null));
      if (this.kind === "rival_shadow_wolf" && quadWolfSheet && quadWolfSheet.width > 0 && quadWolfSheet.height > 0) {
        const cols = 8;
        const rows = 7;
        const cw = quadWolfSheet.width / cols;
        const ch = quadWolfSheet.height / rows;
        const drawH = this.drawHeight;
        const drawW = Math.round(drawH * (cw / ch));
        let shadowStrip = quadWolfSheet._shadowWolfStripV2;
        if (!shadowStrip && typeof document !== "undefined" && document.createElement) {
          const cellW = 148;
          const cellH = Math.max(68, Math.round(cellW * (ch / cw)));
          shadowStrip = document.createElement("canvas");
          shadowStrip.width = cellW * 4;
          shadowStrip.height = cellH * 2;
          const sctx = shadowStrip.getContext("2d");
          // Tạo lớp thân đã nhuộm tím hắc ám và lớp bóng viền đen Hi-Bit 1px để khớp nét 5 Thần Thú Địch
          const tinted = document.createElement("canvas");
          tinted.width = shadowStrip.width;
          tinted.height = shadowStrip.height;
          const tctx = tinted.getContext("2d");
          const outline = document.createElement("canvas");
          outline.width = shadowStrip.width;
          outline.height = shadowStrip.height;
          const octx = outline.getContext("2d");
          if (sctx && tctx && octx) {
            sctx.imageSmoothingEnabled = false;
            tctx.imageSmoothingEnabled = false;
            octx.imageSmoothingEnabled = false;
            tctx.filter = "brightness(0.64) contrast(1.36) saturate(1.48) hue-rotate(232deg)";
            for (let r = 0; r < 2; r++) {
              for (let c = 0; c < 4; c++) {
                tctx.drawImage(quadWolfSheet, c * cw, r * ch, cw, ch, c * cellW + 2, r * cellH + 2, cellW - 4, cellH - 4);
              }
            }
            tctx.filter = "none";
            // Phủ lớp tím hoàng hôn nhẹ source-atop để giữ rõ từng nét lông pixel & tương thích cả Safari/iOS
            tctx.globalCompositeOperation = "source-atop";
            tctx.fillStyle = "rgba(62, 22, 114, 0.28)";
            tctx.fillRect(0, 0, tinted.width, tinted.height);
            tctx.globalCompositeOperation = "source-over";

            // Tạo mask viền đen 1px kiểu Hi-Bit quanh thân Sói Bóng Đêm
            octx.drawImage(tinted, 0, 0);
            octx.globalCompositeOperation = "source-in";
            octx.fillStyle = "#090510";
            octx.fillRect(0, 0, outline.width, outline.height);
            octx.globalCompositeOperation = "source-over";

            sctx.drawImage(outline, -1, 0);
            sctx.drawImage(outline, 1, 0);
            sctx.drawImage(outline, 0, -1);
            sctx.drawImage(outline, 0, 1);
            sctx.drawImage(tinted, 0, 0);
          }
          shadowStrip._cellW = cellW;
          shadowStrip._cellH = cellH;
          quadWolfSheet._shadowWolfStripV2 = shadowStrip;
        }
        ctx.save();
        const row = this.isMoving ? 1 : 0;
        const col = Math.floor(this.animTime * (this.isMoving ? 9 : 4.5)) % 4;
        const px = Math.round(this.x);
        const py = Math.round(this.y - this.z);
        // Bóng đất tím đen
        ctx.fillStyle = "rgba(18, 6, 34, 0.46)";
        ctx.beginPath();
        ctx.ellipse(px, Math.round(this.y + 3), Math.round(drawW * 0.36), Math.round(drawW * 0.15), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(px + animShiftX, py);
        if (hasAnimPose) {
          ctx.rotate(animTilt);
          ctx.scale(animScaleX, animScaleY);
        }
        if (this.facing < 0) ctx.scale(-1, 1);
        if (shadowStrip && shadowStrip._cellW) {
          ctx.drawImage(
            shadowStrip,
            col * shadowStrip._cellW,
            row * shadowStrip._cellH,
            shadowStrip._cellW,
            shadowStrip._cellH,
            Math.round(-drawW * 0.5),
            Math.round(-drawH * 0.92),
            drawW,
            drawH
          );
        } else {
          ctx.drawImage(quadWolfSheet, col * cw, row * ch, cw, ch, Math.round(-drawW * 0.5), Math.round(-drawH * 0.92), drawW, drawH);
        }
        if (this.hitFlash > 0) {
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = "#ffe8f0";
          ctx.beginPath();
          ctx.ellipse(0, Math.round(-drawH * 0.45), Math.round(drawW * 0.34), Math.round(drawH * 0.34), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Mắt đỏ rực đặc trưng Sói Bóng Đêm
        ctx.fillStyle = "#ff2442";
        ctx.fillRect(Math.round(drawW * 0.14), Math.round(-drawH * 0.58), 5, 4);
        ctx.fillStyle = "#ffb8c6";
        ctx.fillRect(Math.round(drawW * 0.16), Math.round(-drawH * 0.58), 2, 2);
        ctx.restore();
      } else if (this.isFlying) {
        // Vẽ Quái Bay Bắt Dân (harpy_raider): bóng mờ bên dưới + chuyển động chao cánh mượt cho sprite Hi-Bit
        ctx.save();
        const px = Math.round(this.x);
        const py = Math.round(this.y);
        const flyY = Math.round(this.y - this.z);
        const hasHiHarpy = Boolean(assets && typeof assets.get === "function" && assets.get("enemy_harpy_raider"));
        ctx.fillStyle = "rgba(12, 16, 28, 0.34)";
        ctx.beginPath();
        ctx.ellipse(px, py + 2, hasHiHarpy ? 20 : 18, hasHiHarpy ? 8 : 7, 0, 0, Math.PI * 2);
        ctx.fill();

        const flap = Math.sin(this.animTime * 11);
        if (!hasHiHarpy) {
          // Dự phòng khi chưa tải sprite Hi-Bit: vẽ cánh vector cũ
          const wingY = flyY - this.drawHeight * 0.62 + flap * 7;
          ctx.strokeStyle = "#5a3c8c";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(px - 8, flyY - this.drawHeight * 0.58);
          ctx.quadraticCurveTo(px - 22, wingY - 8, px - 30, wingY + flap * 5);
          ctx.moveTo(px + 8, flyY - this.drawHeight * 0.58);
          ctx.quadraticCurveTo(px + 22, wingY - 8, px + 30, wingY + flap * 5);
          ctx.stroke();
          ctx.save();
          if (hasAnimPose) {
            ctx.translate(px + animShiftX, flyY);
            ctx.rotate(animTilt);
            ctx.scale(animScaleX, animScaleY);
            ctx.translate(-px, -flyY);
          }
          super.render(ctx, assets, showDebug);
          ctx.restore();
        } else {
          // Nhịp vỗ cánh nhẹ theo trục dọc & nghiêng nhẹ khi lượn trên không + Lao Đánh / Giật Lùi
          const hoverY = Math.round(flap * 3.5);
          ctx.save();
          ctx.translate(px + animShiftX, flyY + hoverY);
          ctx.rotate(flap * 0.045 * (this.facing >= 0 ? 1 : -1) + animTilt);
          if (hasAnimPose) ctx.scale(animScaleX, animScaleY);
          ctx.translate(-px, -flyY);
          super.render(ctx, assets, showDebug);
          ctx.restore();
        }
        if (this.hitFlash > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(0.62, (this.hitFlash / 0.22) * 0.62);
          ctx.fillStyle = "#fff4d6";
          ctx.beginPath();
          ctx.ellipse(px, flyY - Math.round(this.drawHeight * 0.48), Math.round(this.drawHeight * 0.34), Math.round(this.drawHeight * 0.34), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Vẽ nhãn cảnh báo khi đang quắp dân
        if (this.carryingVillager && this.carryingVillager.alive) {
          ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(18, 6, 14, 0.94)";
          ctx.lineWidth = 3;
          const tag = "🦅 BẮT DÂN! (Bấm/Bắn cứu!)";
          ctx.strokeText(tag, px, flyY - this.drawHeight - 16);
          ctx.fillStyle = "#ff859d";
          ctx.fillText(tag, px, flyY - this.drawHeight - 16);
        }
        ctx.restore();
      } else {
        ctx.save();
        if (hasAnimPose) {
          const ax = Math.round(this.x);
          const ay = Math.round(this.y - this.z);
          ctx.translate(ax + animShiftX, ay);
          ctx.rotate(animTilt);
          ctx.scale(animScaleX, animScaleY);
          ctx.translate(-ax, -ay);
        }
        super.render(ctx, assets, showDebug);
        if (this.hitFlash > 0) {
          const flashRatio = Math.min(1, this.hitFlash / 0.22);
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = flashRatio * 0.52;
          ctx.fillStyle = "#fff5dc";
          const rxF = Math.max(12, Math.round(this.drawHeight * 0.36));
          const ryF = Math.max(14, Math.round(this.drawHeight * 0.42));
          ctx.beginPath();
          ctx.ellipse(Math.round(this.x), Math.round(this.y - this.z - this.drawHeight * 0.48), rxF, ryF, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Hiệu ứng Pháp Sư Hải Tặc (pirate_shaman): tia nối hồi máu & buff xanh ngọc tới đồng đội
      if (this.isShaman && this.shamanBeamTimer > 0 && Array.isArray(this.shamanBeamTargets) && this.shamanBeamTargets.length > 0) {
        const beamAlpha = Math.max(0.18, Math.min(1, this.shamanBeamTimer / 0.85));
        const sx = Math.round(this.x + this.facing * 12);
        const sy = Math.round(this.y - this.z - this.drawHeight * 0.68);
        ctx.save();
        ctx.lineCap = "round";
        for (const ally of this.shamanBeamTargets) {
          if (!ally || !ally.alive) continue;
          const ax = Math.round(ally.x);
          const ay = Math.round(ally.y - (ally.z || 0) - (ally.drawHeight || 28) * 0.48);
          ctx.strokeStyle = `rgba(54, 245, 138, ${(0.55 * beamAlpha).toFixed(2)})`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ax, ay);
          ctx.stroke();

          ctx.strokeStyle = `rgba(214, 255, 232, ${(0.9 * beamAlpha).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ax, ay);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Khiên giảm -25% sát thương từ Pháp Sư Hải Tặc (vòng ngọc lục bảo quanh quái được buff)
      if ((this.shamanShieldTimer || 0) > 0) {
        ctx.save();
        const sr = Math.max(18, Math.round(this.drawHeight * 0.56));
        ctx.strokeStyle = "rgba(77, 255, 145, 0.84)";
        ctx.fillStyle = "rgba(42, 214, 118, 0.14)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(
          Math.round(this.x),
          Math.round(this.y - this.z - this.drawHeight * 0.42),
          sr,
          Math.round(sr * 0.72),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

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

      // Thanh HP trên đầu quái (luôn hiện cho Boss / 6 Thần Thú Địch / Hải Quái Ăn Thịt / Yêu Điểu bắt dân hoặc khi mất máu)
      if (this.hp < this.maxHp || this.isBossLike() || this.kind === "devourer" || this.isFlying) {
        const isBig = this.isBossLike();
        const rivalMeta = RIVAL_BEAST_META[this.kind] || null;
        const mBossMeta = this.milestoneBossId ? MILESTONE_BOSSES[this.milestoneBossId] : null;
        const bw = isBig ? (mBossMeta ? 142 : 124) : this.kind === "brute" ? 42 : this.kind === "devourer" ? 44 : this.isFlying ? 36 : 28;
        const bh = isBig ? 8 : 5;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - this.z - this.drawHeight - (isBig ? 16 : 9));
        const ratio = Math.max(0, this.hp / this.maxHp);

        ctx.save();
        ctx.fillStyle = "rgba(10, 12, 18, 0.9)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = mBossMeta
          ? mBossMeta.tint
          : rivalMeta
            ? rivalMeta.color
            : this.kind === "boss"
              ? "#ff4275"
              : this.kind === "devourer"
                ? "#ff3b5c"
                : this.isFlying
                  ? "#b67dff"
                  : "#ff5938";
        ctx.fillRect(bx, by, Math.round(bw * ratio), bh);
        if (mBossMeta) {
          const title = `👑 ${mBossMeta.short}`;
          ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(10, 12, 18, 0.95)";
          ctx.lineWidth = 3.5;
          ctx.strokeText(title, Math.round(this.x), by - 6);
          ctx.fillStyle = mBossMeta.tint;
          ctx.fillText(title, Math.round(this.x), by - 6);
        } else if (this.isRivalBeast) {
          const title = this.isDuelBoss ? `⚔ ${this.def.name} (1v1)` : this.def.name;
          ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(10, 12, 18, 0.92)";
          ctx.lineWidth = 3;
          ctx.strokeText(title, Math.round(this.x), by - 5);
          ctx.fillStyle = this.isDuelBoss ? "#ffe880" : rivalMeta ? rivalMeta.secondary : "#aef7ff";
          ctx.fillText(title, Math.round(this.x), by - 5);
        }
        ctx.restore();
      }

      // Hiệu ứng trực quan Quái đang bị ƯỚT (Dẫn Điện +30% ST Sét): vòng gợn nước chân + 3 giọt nước rơi quanh thân
      if ((this.wetTimer || 0) > 0) {
        ctx.save();
        const rFoot = Math.max(14, (this.drawWidth || 32) * 0.48);
        const ripplePulse = 0.92 + Math.sin((this.animTime || 0) * 6.5) * 0.08;
        ctx.strokeStyle = "rgba(104, 224, 255, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(
          Math.round(this.x),
          Math.round(this.y + 2),
          Math.round(rFoot * 0.9 * ripplePulse),
          Math.round(rFoot * 0.36 * ripplePulse),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        const hBody = Math.max(26, this.drawHeight || 36);
        const dropSpanX = Math.max(10, rFoot * 0.65);
        for (let k = 0; k < 3; k++) {
          const cyc = ((this.animTime || 0) * 2.8 + k * 0.33) % 1;
          const dx = Math.round(this.x + (k - 1) * dropSpanX + Math.sin((this.animTime || 0) * 4 + k * 2.1) * 2);
          const dy = Math.round(this.y - this.z - hBody * 0.92 + cyc * hBody * 0.88);
          ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.92;
          ctx.fillStyle = "#7cf5ff";
          ctx.fillRect(dx - 1, dy - 2, 3, 5);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(dx - 1, dy - 1, 1, 2);
        }
        ctx.globalAlpha = 1;

        const bob = Math.sin(this.animTime * 8) * 2;
        const wx = Math.round(this.x + (this.isBossLike() ? 66 : 18));
        const wy = Math.round(this.y - this.z - this.drawHeight - (this.isBossLike() ? 30 : 18) + bob);
        const dropSpr = getWetDropletSprite();
        if (dropSpr) {
          ctx.drawImage(dropSpr, wx - 5, wy - 10, 10, 12);
        } else {
          ctx.fillStyle = "#7cf5ff";
          ctx.fillRect(wx - 2, wy - 7, 4, 6);
          ctx.fillRect(wx - 1, wy - 9, 2, 2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(wx - 1, wy - 5, 1, 2);
        }
        ctx.restore();
      }

      // Vòng giáp vỏ Boss / Giáp Băng / Giáp Phản Đòn Thạch Quy / Cuồng Nộ Sói Bóng Đêm
      if (this.isBossLike() && (this.bossShieldTimer > 0 || this.reflectShieldTimer > 0 || this.shadowFrenzyTimer > 0)) {
        ctx.save();
        ctx.strokeStyle =
          this.reflectShieldTimer > 0
            ? "rgba(78, 240, 184, 0.95)"
            : this.shadowFrenzyTimer > 0
              ? "rgba(255, 71, 110, 0.9)"
              : this.kind === "rival_bear"
                ? "rgba(124, 245, 255, 0.9)"
                : "rgba(176, 148, 255, 0.85)";
        ctx.lineWidth = this.reflectShieldTimer > 0 ? 4 : 3;
        ctx.beginPath();
        ctx.arc(Math.round(this.x), Math.round(this.y - this.drawHeight * 0.48), 58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Khiên lăng kính tinh thể băng 2 tầng HD-2D (#7cf5ff) của Cự Thú Băng Hải khi có Giáp Băng
      if (this.iceShieldHp > 0 && this.iceShieldTimer > 0) {
        ctx.save();
        const cxI = Math.round(this.x);
        const cyI = Math.round(this.y - this.z - this.drawHeight * 0.48);
        const pulseI = 1 + Math.sin(this.animTime * 6.2) * 0.035;
        const rxI = Math.round(Math.max(66, this.drawHeight * 0.48) * pulseI);
        const ryI = Math.round(Math.max(58, this.drawHeight * 0.44) * pulseI);
        const rotInner = this.animTime * 0.55;

        // Lớp nền lục giác băng trong suốt + viền sáng tinh thể
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const vx = cxI + Math.cos(ang) * rxI;
          const vy = cyI + Math.sin(ang) * ryI;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(108, 230, 255, 0.16)";
        ctx.fill();
        ctx.strokeStyle = "#7cf5ff";
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Lớp lăng kính xoay bên trong + ánh tinh thể 6 đỉnh
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i + rotInner;
          const vx = cxI + Math.cos(ang) * (rxI * 0.82);
          const vy = cyI + Math.sin(ang) * (ryI * 0.82);
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.strokeStyle = "rgba(220, 252, 255, 0.58)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = "#e6fcff";
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const vx = Math.round(cxI + Math.cos(ang) * rxI);
          const vy = Math.round(cyI + Math.sin(ang) * ryI);
          ctx.fillRect(vx - 3, vy - 3, 6, 6);
        }

        // Nhãn số giáp băng rõ ràng (non-hue-only affordance)
        ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(6, 20, 34, 0.94)";
        ctx.lineWidth = 3.2;
        const shLbl = `❄ GIÁP BĂNG ${Math.round(this.iceShieldHp)} · DÙNG SÉT ×2`;
        ctx.strokeText(shLbl, cxI, cyI - ryI - 8);
        ctx.fillStyle = "#b8f7ff";
        ctx.fillText(shLbl, cxI, cyI - ryI - 8);
        ctx.restore();
      }

      // Nhãn tụ lực Boss / 6 Thần Thú Địch
      if (this.isBossLike() && this.bossCastState) {
        ctx.save();
        const flash = 0.65 + 0.35 * Math.sin(this.animTime * 14);
        const castMap = {
          flame_leap: "LƯỚT TRẢM LỬA",
          glacial_slam: "ĐẬP BĂNG",
          shadow_step: "ẢNH BỘ",
          shadow_howl: "HÚ BÓNG ĐÊM",
          storm_dive: "LAO KÍCH LÔI ĐIỆN",
          reflect_shell: "GIÁP PHẢN ĐÒN",
          earth_quake: "ĐỊA CHẤN",
          boar_charge: "HÚC CUỒNG NỘ",
          tidal_slam: "THỦY TRIỀU",
          tide_call: "TRIỆU HỒI",
          fleet_barrage: "ĐẠI BÁC HẮC TRIỀU",
          void_portal: "CỔNG HƯ KHÔNG",
        };
        const castName = castMap[this.bossCastState] || "KỸ NĂNG";
        const castLbl = this.isDuelBoss
          ? `⚠ ${castName} (${this.bossCastTimer.toFixed(1)}s)`
          : `⚡ NGẮT CHIÊU ${castName} (${this.bossCastTimer.toFixed(1)}s) · DÙNG SÉT!`;
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        const tw = Math.ceil(ctx.measureText(castLbl).width) + 20;
        const bx = Math.round(this.x - tw / 2);
        const by = Math.round(this.y - this.z - this.drawHeight - 44);
        ctx.fillStyle = "rgba(32, 8, 18, 0.92)";
        ctx.fillRect(bx, by, tw, 24);
        ctx.strokeStyle = `rgba(255, 224, 112, ${flash.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, tw, 24);
        ctx.fillStyle = "#ffe880";
        ctx.fillText(castLbl, Math.round(this.x), by + 16);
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
      if (useFade) ctx.restore();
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
      this.chainArc = Boolean(opts.chainArc);
      const lvl = Math.max(1, Math.min(3, Math.floor(opts.towerLevel || 1)));
      this.towerLevel = lvl;
      this.hpPct = Number.isFinite(opts.hpPct)
        ? Math.max(0, opts.hpPct)
        : lvl >= 3
          ? 0.03
          : lvl === 2
            ? 0.022
            : 0.015;
      this.slowDuration = Number.isFinite(opts.slowDuration) ? opts.slowDuration : 1.8;
      this.slowPct = Number.isFinite(opts.slowPct) ? opts.slowPct : 25;
      this.alive = true;
      this.trail = [];
      this.tx = opts.target ? opts.target.x : opts.x;
      this.ty = opts.target ? opts.target.y - opts.target.drawHeight * 0.45 : opts.y;
    }

    update(dt, particles, sfx, village, onEnemyKilled, aliveEnemies = null, creature = null) {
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
          const isBoss = Boolean(this.target.isBossLike && this.target.isBossLike());
          const effPct = isBoss ? this.hpPct * 0.5 : this.hpPct;
          const pctDmg = Math.round((this.target.maxHp || 0) * effPct);
          const totalDmg = Math.max(1, Math.round(this.damage + pctDmg));
          this.target.takeDamage(totalDmg, {
            particles,
            sfx,
            slowDuration: this.slowDuration,
            slowPct: this.slowPct,
            source: "tower",
            village,
            creature,
            onKilled: onEnemyKilled,
          });
          // Pháo Đài Thần Lực (Tháp Canh gần Đài Chiến Thần): nhảy tia sét lan sang 1 quái gần đó!
          if (this.chainArc && Array.isArray(aliveEnemies)) {
            let bestBounce = null;
            let bestD = 168;
            for (const other of aliveEnemies) {
              if (!other || !other.alive || other === this.target || other.isHeld) continue;
              const d = Math.hypot(other.x - this.target.x, other.y - this.target.y);
              if (d < bestD) {
                bestD = d;
                bestBounce = other;
              }
            }
            if (bestBounce) {
              const bounceBoss = Boolean(bestBounce.isBossLike && bestBounce.isBossLike());
              const bouncePct = bounceBoss ? this.hpPct * 0.25 : this.hpPct * 0.5;
              const arcDmg = Math.max(4, Math.round(this.damage * 0.55 + (bestBounce.maxHp || 0) * bouncePct));
              bestBounce.takeDamage(arcDmg, {
                particles,
                sfx: null,
                slowDuration: Math.max(0.8, this.slowDuration * 0.7),
                slowPct: this.slowPct,
                source: "tower",
                village,
                creature,
                onKilled: onEnemyKilled,
              });
              if (particles) {
                particles.spawnRing(bestBounce.x, bestBounce.y - 10, 38, "#7cf5ff");
                particles.spawnText(bestBounce.x, bestBounce.y - 36, `⚡-${arcDmg}`, "#7cf5ff", 16);
                if (particles.protonLightning) {
                  particles.protonLightning.emitChainArc(
                    this.target.x,
                    this.target.y - 18,
                    bestBounce.x,
                    bestBounce.y - 18,
                    { color: "#c49bff", width: 4.2 }
                  );
                }
              }
            }
          }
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
  const WAVE_MODIFIERS = {
    swift_tide: {
      id: "swift_tide",
      name: "⚡ Bão Tốc",
      short: "⚡ Bão Tốc (+25% tốc)",
      speedMult: 1.25,
    },
    iron_carapace: {
      id: "iron_carapace",
      name: "🛡 Giáp Thép",
      short: "🛡 Giáp Thép (-25% Vật lý · +25% Phép)",
      physMult: 0.75,
      spellMult: 1.25,
    },
    dark_skies: {
      id: "dark_skies",
      name: "🦅 Bầu Trời Đen",
      short: "🦅 Bầu Trời Đen (Đông Harpy & Pháp Sư)",
    },
    blood_frenzy: {
      id: "blood_frenzy",
      name: "🩸 Huyết Cuồng",
      short: "🩸 Huyết Cuồng (+18% ATK · +35% 💎)",
      atkMult: 1.18,
      diamondMult: 1.35,
    },
  };

  const ENDLESS_CHALLENGES = {
    dual_tide: {
      id: "dual_tide",
      name: "⚔️ Song Triều Đổ Bộ",
      short: "⚔️ Song Triều",
      risk: "Mọi đợt đều đổ bộ gọng kìm từ 2 bãi biển",
      reward: "+45% Kim Cương thưởng dọn đợt",
      diamondMult: 1.45,
      forcePincer: true,
    },
    ocean_bloodlust: {
      id: "ocean_bloodlust",
      name: "🩸 Khát Máu Đại Dương",
      short: "🩸 Khát Máu",
      risk: "Quái +20% HP & +25% ATK",
      reward: "×2 tỷ lệ rớt đồ Sử Thi / Thần Thoại từ Boss & Brute",
      hpMult: 1.2,
      atkMult: 1.25,
      rareDropMult: 2.0,
    },
    relentless_storm: {
      id: "relentless_storm",
      name: "⚡ Bão Tố Không Nghỉ",
      short: "⚡ Bão Tố",
      risk: "Nghỉ giữa đợt rút còn 45s",
      reward: "-25% hồi chiêu Phép Thần & Kỹ năng Sói · +30% Kim Cương",
      countdownCap: 45,
      cooldownMult: 0.75,
      diamondMult: 1.3,
    },
    no_retreat: {
      id: "no_retreat",
      name: "🌑 Trận Chiến Không Lùi",
      short: "🌑 Không Lùi",
      risk: "Công trình ngừng tự hồi máu",
      reward: "Sói nhận +25% ATK & +30% tốc đánh",
      disableBuildingRegen: true,
      wolfAtkMult: 1.25,
      wolfAtkSpeedMult: 1.3,
    },
  };

  class WaveManager {
    constructor(island) {
      this.island = island;
      this.sprites = createEnemySprites();
      this.enemies = [];
      this.seaPredators = []; // Quái Biển Ăn Thịt nổi lên ngẫu nhiên ngoài đợt sóng chính
      this.deathGhosts = []; // Dư ảnh hạ gục (ngã nghiêng + mờ dần) tách riêng khỏi danh sách địch sống
      this._assets = null;
      this.predatorTimer = 150.0; // Thời gian khởi đầu bình yên trước lần đầu Hải Quái rình bờ

      this.waveNumber = 0;
      this.wavesCleared = 0;
      this.totalKilled = 0;

      this.difficulty = "normal"; // "normal" | "nightmare"
      this.peacePause = false; // Tạm dừng đồng hồ đợt quái & Hải Quái rình bờ ở chế độ Chuẩn
      // Trạng thái: "COUNTDOWN" | "WARNING" | "ACTIVE"
      this.state = "COUNTDOWN";
      this.countdown = 120.0; // Nhịp mở màn bình yên 120s ở chế độ Chuẩn (Ác Mộng dùng 60s)
      this.warningTimer = 0;
      this.activeBeach = null;
      this.secondaryBeach = null;
      this.activeModifier = null;
      this._lastModifierId = null;
      this.activeChallengeId = null;
      this.challengeWavesLeft = 0;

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
      return this.enemies.find((e) => e.alive && e.isBossLike()) || null;
    }

    getDifficultyMult() {
      return this.difficulty === "nightmare" ? 1.35 : 1.0;
    }

    getActiveChallenge() {
      if (this.activeChallengeId && this.challengeWavesLeft > 0) {
        return ENDLESS_CHALLENGES[this.activeChallengeId] || null;
      }
      return null;
    }

    setChallenge(id, waves = 5) {
      if (!id || !ENDLESS_CHALLENGES[id]) {
        this.activeChallengeId = null;
        this.challengeWavesLeft = 0;
        return null;
      }
      this.activeChallengeId = id;
      this.challengeWavesLeft = Math.max(1, Math.floor(waves));
      return ENDLESS_CHALLENGES[id];
    }

    rollChallengeChoices(count = 3) {
      const allKeys = Object.keys(ENDLESS_CHALLENGES);
      const targetCount = Math.min(allKeys.length, Math.max(1, Math.floor(count || 3)));
      const shuffle = (arr) => {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = a[i];
          a[i] = a[j];
          a[j] = tmp;
        }
        return a;
      };
      const others = shuffle(allKeys.filter((k) => k !== this.activeChallengeId));
      const ordered = this.activeChallengeId && ENDLESS_CHALLENGES[this.activeChallengeId]
        ? others.concat([this.activeChallengeId])
        : others;
      return ordered.slice(0, targetCount).map((k) => ENDLESS_CHALLENGES[k]);
    }

    isPincerWave(w = this.waveNumber) {
      const ch = this.getActiveChallenge();
      if (ch && ch.forcePincer) return true;
      return w >= 6 && w % 2 === 0;
    }

    getMilestoneBossForWave(w = this.waveNumber) {
      return getMilestoneBossForWave(w);
    }

    /** Thời gian bình yên giữa 2 đợt: Chuẩn 140-155s (W1-10) / 90-105s (Endless W11+); Ác Mộng sàn 48s giữ mở 1v1 */
    getNextWaveCountdown(clearedWave = this.waveNumber) {
      const w = Math.max(0, Math.floor(Number(clearedWave) || 0));
      let res;
      if (this.difficulty !== "nightmare") {
        res = w < 10 ? Math.min(155.0, 140.0 + (w % 4) * 5.0) : Math.min(105.0, 90.0 + (w % 4) * 5.0);
      } else if (w < 4) {
        res = 80.0;
      } else {
        res = Math.max(48.0, Math.round(64 - (w - 4) * 4));
      }
      const ch = this.getActiveChallenge();
      if (ch && ch.countdownCap) {
        res = Math.min(res, ch.countdownCap);
      }
      return res;
    }

    pickBeach() {
      const idx = Math.max(0, this.waveNumber - 1);
      // Đợt 1-3 đổ bộ 3 bãi phía Nam dễ quan sát; từ Đợt 4 mở rộng toàn bộ 5 bãi biển cả Bắc & Nam!
      if (this.waveNumber <= 3) {
        return this.beaches[idx % 3];
      }
      return this.beaches[idx % this.beaches.length];
    }

    /** Chọn bãi biển thứ 2 cách xa bãi chính nhất cho đợt đổ bộ gọng kìm 2 hướng */
    pickSecondaryBeach(primaryBeach) {
      if (!primaryBeach || !Array.isArray(this.beaches) || this.beaches.length < 2) return null;
      let farthest = null;
      let maxDist = -1;
      for (const b of this.beaches) {
        if (!b || b === primaryBeach || (b.id && b.id === primaryBeach.id)) continue;
        const d = Math.hypot((b.spawnX || 0) - (primaryBeach.spawnX || 0), (b.spawnY || 0) - (primaryBeach.spawnY || 0));
        if (d > maxDist) {
          maxDist = d;
          farthest = b;
        }
      }
      return farthest;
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

      const diffMult = this.getDifficultyMult();
      const hpScale = (1 + Math.max(0, this.waveNumber) * 0.1) * diffMult;
      const predator = new Enemy({
        kind: "devourer",
        isSeaPredator: true,
        x: spawnX,
        y: spawnY,
        hpScale,
        atkScale: (1 + Math.max(0, this.waveNumber) * 0.06) * diffMult,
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

    /** Kiểm tra xem đợt hiện tại có phải Đại Thử Thách Chế Độ Vô Tận (đợt >= 15 và chia hết cho 5) không */
    isGrandTrialWave(w = this.waveNumber) {
      return w >= 15 && w % 5 === 0;
    }

    /** Gọi đợt xâm lăng sớm: luôn thưởng Kim Cương (12/6💎 ×1.25 Ác Mộng), -6s hồi chiêu Sói, +10 G/Đ/L và +12M nếu Mana < 85% */
    callWaveNow(village, particles, sfx, creature = null) {
      if (this.state === "ACTIVE") return false;
      if (this.state === "COUNTDOWN") {
        const earlyBase = this.countdown > 15 ? 12 : 6;
        const earlyDiamonds = this.difficulty === "nightmare" ? Math.round(earlyBase * 1.25) : earlyBase;
        this.waveNumber += 1;
        this.activeBeach = this.pickBeach();
        this.secondaryBeach = this.isPincerWave(this.waveNumber) ? this.pickSecondaryBeach(this.activeBeach) : null;
        this.state = "WARNING";
        this.warningTimer = 3.5; // Cảnh báo nhanh 3.5s khi chủ động gọi đợt!

        if (creature && creature.equipment) {
          creature.equipment.essence = (creature.equipment.essence || 0) + earlyDiamonds;
        }
        // Giảm 6s hồi chiêu các kỹ năng đang hồi của Sói
        if (creature) {
          if (creature.lv7SkillCooldown > 0) creature.lv7SkillCooldown = Math.max(0, creature.lv7SkillCooldown - 6);
          if (creature.quakeRoarCooldown > 0) creature.quakeRoarCooldown = Math.max(0, creature.quakeRoarCooldown - 6);
          if (creature.aegisCoatCooldown > 0) creature.aegisCoatCooldown = Math.max(0, creature.aegisCoatCooldown - 6);
          if (creature.spellCooldown > 0) creature.spellCooldown = Math.max(0, creature.spellCooldown - 6);
        }
        let gainedMana = 0;
        if (village) {
          if (typeof village.addWood === "function") village.addWood(10);
          if (typeof village.addStone === "function") village.addStone(10);
          if (typeof village.addGrain === "function") village.addGrain(10);
          const hasCap = Number.isFinite(village.mana) && Number.isFinite(village.maxMana) && village.maxMana > 0;
          if (hasCap && village.mana < village.maxMana * 0.85) {
            village.addMana(12);
            gainedMana = 12;
          }
        }

        if (sfx) sfx.warHorn();
        if (particles && this.activeBeach) {
          particles.spawnRing(this.activeBeach.spawnX, this.activeBeach.spawnY, 130, "#ff5c47");
          if (this.secondaryBeach) {
            particles.spawnRing(this.secondaryBeach.spawnX, this.secondaryBeach.spawnY, 130, "#ff3b5c");
          }
          const tx = village && village.altar ? village.altar.x : this.activeBeach.inlandX;
          const ty = village && village.altar ? village.altar.y - 96 : this.activeBeach.inlandY - 40;
          const manaSuffix = gainedMana > 0 ? " · +12M" : "";
          particles.spawnText(
            tx,
            ty,
            `⚔ Gọi đợt sớm! +${earlyDiamonds}💎 · -6s Hồi Chiêu · +10 G/Đ/L${manaSuffix}`,
            "#9be8ff",
            25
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

    spawnWaveEnemies(particles, sfx, onWaveStarted = null) {
      const w = this.waveNumber;
      const primaryBeach = this.activeBeach || this.pickBeach() || this.beaches[0];
      const isPincer = this.isPincerWave(w) && this.beaches.length >= 2;
      const secondaryBeach = isPincer ? (this.secondaryBeach || this.pickSecondaryBeach(primaryBeach)) : null;
      this.activeBeach = primaryBeach;
      this.secondaryBeach = secondaryBeach;

      // Đột biến Đợt Quái Endless từ Wave 12+ (tránh trùng đợt ngay trước đó)
      if (w >= 12) {
        const allMods = Object.values(WAVE_MODIFIERS);
        const pool = allMods.filter((m) => m.id !== this._lastModifierId);
        const picked = pool[Math.floor(Math.random() * pool.length)] || allMods[0];
        this.activeModifier = picked;
        this._lastModifierId = picked ? picked.id : null;
      } else {
        this.activeModifier = null;
      }

      const diffMult = this.getDifficultyMult();
      const wLin = Math.min(w, 10);
      const endlessHpMult = w > 10 ? Math.pow(1.11, w - 10) : 1.0;
      const endlessRegularAtkMult = w > 10 ? Math.pow(1.075, w - 10) : 1.0;
      const endlessBossAtkMult = w > 10 ? Math.pow(1.095, w - 10) : 1.0;
      const activeCh = this.getActiveChallenge();
      const rawHpScale = (1 + (wLin - 1) * 0.14 + Math.max(0, wLin - 4) * 0.14) * endlessHpMult * diffMult;
      const rawBaseAtkScale = (1 + (wLin - 1) * 0.06 + Math.max(0, wLin - 4) * 0.10) * diffMult;
      const chHpMult = activeCh && activeCh.hpMult ? activeCh.hpMult : 1.0;
      const chAtkMult = activeCh && activeCh.atkMult ? activeCh.atkMult : 1.0;
      const hpScale = rawHpScale * chHpMult;
      const baseAtkScale = rawBaseAtkScale * chAtkMult;
      const mBoss = this.getMilestoneBossForWave(w);
      const isBossWave = w % 3 === 0 || w === 10 || Boolean(mBoss);

      const roster = [];
      let bossKind = "boss";
      if (w === 1) {
        for (let i = 0; i < 4; i++) roster.push("raider");
      } else if (w === 2) {
        for (let i = 0; i < 4; i++) roster.push("raider");
        roster.push("brute");
      } else if (w === 3) {
        bossKind = "rival_tiger";
        roster.push("rival_tiger", "raider", "raider");
      } else if (w === 4) {
        for (let i = 0; i < 5; i++) roster.push("raider");
        for (let i = 0; i < 2; i++) roster.push("brute");
      } else if (w === 5) {
        for (let i = 0; i < 6; i++) roster.push("raider");
        for (let i = 0; i < 2; i++) roster.push("brute");
      } else if (w === 6) {
        bossKind = "rival_bear";
        roster.push("rival_bear", "raider", "raider", "raider", "brute");
      } else if (w === 7) {
        for (let i = 0; i < 6; i++) roster.push("raider");
        for (let i = 0; i < 3; i++) roster.push("brute");
      } else if (w === 8) {
        for (let i = 0; i < 7; i++) roster.push("raider");
        for (let i = 0; i < 3; i++) roster.push("brute");
      } else if (w === 9) {
        bossKind = "boss";
        roster.push("boss", "raider", "raider", "raider", "brute", "brute");
      } else if (w === 10) {
        bossKind = "boss";
        roster.push("boss", "rival_tiger", "raider", "raider", "raider", "brute", "brute");
      } else if (isBossWave) {
        // Chế độ Vô Tận (> Đợt 10): Đại Boss Mốc 10 Đợt (W20/W30/W40+...) hoặc luân phiên Sứ Giả Thần Thú Địch & Hải Quái Cự Thú
        if (mBoss) {
          bossKind = "boss";
        } else {
          const cycle = Math.floor(w / 3) % 3;
          bossKind = cycle === 1 ? "rival_tiger" : cycle === 2 ? "rival_bear" : "boss";
        }
        roster.push(bossKind);
        for (let i = 0; i < Math.min(5, 2 + Math.floor(w / 3)); i++) roster.push("raider");
        for (let i = 0; i < Math.min(3, Math.floor(w / 3)); i++) roster.push("brute");
      } else {
        for (let i = 0; i < Math.min(7, 3 + w); i++) roster.push("raider");
        for (let i = 0; i < Math.min(4, 1 + Math.floor(w / 2)); i++) roster.push("brute");
      }

      // Từ Đợt 3 trở đi: bổ sung 1–3 Yêu Điểu Hải Tặc (harpy_raider) bay bắt dân
      if (w >= 3) {
        const harpyCount = Math.min(3, 1 + Math.floor((w - 3) / 3));
        for (let i = 0; i < harpyCount; i++) roster.push("harpy_raider");
      }

      // Từ Đợt 5 trở đi: bổ sung 1–2 Pháp Sư Hải Tặc (pirate_shaman) hỗ trợ hồi máu & tạo khiên từ hậu phương
      let hasShamanInWave = false;
      if (w >= 5) {
        const shamanCount = w >= 8 ? 2 : 1;
        for (let i = 0; i < shamanCount; i++) roster.push("pirate_shaman");
        hasShamanInWave = true;
      }

      // Đột biến Bầu Trời Đen: thêm +2 Yêu Điểu & +1 Pháp Sư Hải Tặc
      if (this.activeModifier && this.activeModifier.id === "dark_skies") {
        roster.push("harpy_raider", "harpy_raider", "pirate_shaman");
        hasShamanInWave = true;
      }

      const isBossKind = (k) => k === "boss" || RIVAL_BEAST_KINDS.includes(k);
      const primaryRoster = [];
      const secondaryRoster = [];
      if (isPincer && secondaryBeach) {
        const regularIndices = [];
        roster.forEach((kind, idx) => {
          if (!isBossKind(kind)) regularIndices.push(idx);
        });
        const secondaryCount = Math.max(1, Math.round(regularIndices.length * 0.38));
        const secondaryIndexSet = new Set(regularIndices.slice(regularIndices.length - secondaryCount));
        roster.forEach((kind, idx) => {
          if (secondaryIndexSet.has(idx)) secondaryRoster.push(kind);
          else primaryRoster.push(kind);
        });
      } else {
        primaryRoster.push(...roster);
      }

      const activeModId = this.activeModifier ? this.activeModifier.id : null;
      let milestoneBossAssigned = false;

      const spawnGroupAtBeach = (group, targetBeach) => {
        group.forEach((kind, idx) => {
          const spreadAngle = (idx - (group.length - 1) / 2) * 0.28;
          const sx = targetBeach.spawnX + Math.sin(spreadAngle) * 78 + (Math.random() - 0.5) * 26;
          const sy = targetBeach.spawnY + Math.cos(spreadAngle) * 18 + (Math.random() - 0.5) * 16;
          const ssWave = global.BW2 && global.BW2.SoulSystem;
          const omenWave =
            this.activeOmenId && ssWave && ssWave.SEASONAL_OMENS ? ssWave.SEASONAL_OMENS[this.activeOmenId] : null;
          const omenAtkMult = omenWave && Number.isFinite(omenWave.enemyAtkMult) ? omenWave.enemyAtkMult : 1.0;
          const assignMilestone = Boolean(mBoss && !milestoneBossAssigned && isBossKind(kind));
          // Đại Boss mốc 10 đợt (W20/W30/W40...) không bị nhân chồng debuff tăng HP/ATK từ Thẻ Thử Thách 5 đợt
          const unitHpScale = assignMilestone ? rawHpScale * Math.min(1.0, chHpMult) : hpScale;
          const unitBaseAtkScale = assignMilestone ? rawBaseAtkScale * Math.min(1.0, chAtkMult) : baseAtkScale;
          const enemyAtkScale = unitBaseAtkScale * (isBossKind(kind) ? endlessBossAtkMult : endlessRegularAtkMult) * omenAtkMult;
          const enemy = new Enemy({
            kind,
            x: sx,
            y: sy,
            hpScale: unitHpScale,
            atkScale: enemyAtkScale,
            waveModifierId: activeModId,
            milestoneBossId: assignMilestone ? mBoss.id : null,
            sprites: this.sprites,
            landingTarget: {
              x: targetBeach.inlandX + (Math.random() - 0.5) * 90,
              y: targetBeach.inlandY + (Math.random() - 0.5) * 55,
            },
          });
          if (assignMilestone) {
            milestoneBossAssigned = true;
            enemy.maxHp = Math.round(enemy.maxHp * mBoss.hpMult);
            enemy.hp = enemy.maxHp;
            enemy.atk = Math.round(enemy.atk * mBoss.atkMult);
            enemy.drawHeight = Math.round(enemy.drawHeight * 1.28);
            enemy.name = mBoss.name;
          }
          enemy.spawnBeachId = targetBeach.id || null;
          this.enemies.push(enemy);
        });
      };

      spawnGroupAtBeach(primaryRoster, primaryBeach);
      if (secondaryBeach && secondaryRoster.length > 0) {
        spawnGroupAtBeach(secondaryRoster, secondaryBeach);
      }

      this.state = "ACTIVE";
      const isGrandTrial = this.isGrandTrialWave(w);
      if (sfx) sfx.warHorn();
      if (particles) {
        const isTiger = isBossWave && bossKind === "rival_tiger";
        const isBear = isBossWave && bossKind === "rival_bear";
        const ringCol = mBoss
          ? mBoss.tint
          : isGrandTrial
            ? "#ff5277"
            : isTiger
              ? "#ff7a38"
              : isBear
                ? "#66e8ff"
                : isBossWave
                  ? "#ff3b6b"
                  : "#ff6838";
        const bannerTxt = mBoss
          ? `👑 ĐẠI BOSS ĐỢT ${w}: ${mBoss.name.toUpperCase()} ĐỔ BỘ!`
          : isGrandTrial
          ? `🔥 ĐẠI THỬ THÁCH ĐỢT ${w}!`
          : isTiger
          ? `🔥 ĐỢT ${w}: SỨ GIẢ THẦN THÚ ĐỊCH — HỔ LỬA VÔ DIỆN ĐỔ BỘ!`
          : isBear
            ? `❄️ ĐỢT ${w}: SỨ GIẢ THẦN THÚ ĐỊCH — GẤU BĂNG BẮC CỰC ĐỔ BỘ!`
            : w === 10
              ? `🔥 ĐỢT 10 CHUNG KẾT: HẢI QUÁI CỰ THÚ & HỔ LỬA ĐỔ BỘ!`
              : isBossWave
                ? `⚠ ĐỢT ${w}: BOSS HẢI QUÁI CỰ THÚ ĐỔ BỘ!`
              : `⚠ ĐỢT ${w} ĐỔ BỘ TẠI ${primaryBeach.name.toUpperCase()}!`;
        particles.spawnRing(primaryBeach.spawnX, primaryBeach.spawnY, mBoss ? 255 : isGrandTrial ? 230 : isBossWave ? 200 : 135, mBoss ? mBoss.tint : "#ff3b5c");
        particles.spawnText(
          primaryBeach.inlandX,
          primaryBeach.inlandY - 56,
          bannerTxt,
          ringCol,
          mBoss ? 32 : isGrandTrial ? 31 : isBossWave ? 29 : 26
        );
        if (secondaryBeach && secondaryRoster.length > 0) {
          particles.spawnRing(secondaryBeach.spawnX, secondaryBeach.spawnY, 175, "#ff3b5c");
          particles.spawnText(
            secondaryBeach.inlandX,
            secondaryBeach.inlandY - 56,
            `⚔ QUÁI ĐỔ BỘ GỌNG KÌM 2 HƯỚNG! (${secondaryBeach.name.toUpperCase()})`,
            "#ff6b81",
            26
          );
          if (this.island) {
            particles.spawnText(
              this.island.centerX,
              this.island.centerY - 138,
              "⚔ QUÁI ĐỔ BỘ GỌNG KÌM 2 HƯỚNG!",
              "#ff5277",
              28
            );
          }
        }
        if (hasShamanInWave && !this._shamanAlertShown) {
          this._shamanAlertShown = true;
          particles.spawnText(
            primaryBeach.inlandX,
            primaryBeach.inlandY - 92,
            "🧙 PHÁP SƯ HẢI TẶC XUẤT HIỆN! Nhấc ném biển hoặc giáng Sét trước!",
            "#62ff9e",
            23
          );
        }
      }
      if (typeof onWaveStarted === "function") {
        onWaveStarted(w, {
          isGrandTrial,
          isBossWave,
          bossKind,
          milestoneBoss: mBoss,
          isPincer,
          primaryBeach,
          secondaryBeach,
          modifier: this.activeModifier,
        });
      }
    }

    /** Thả nhanh 1 Yêu Tinh Hải Tặc trinh sát cho sự kiện Sương Mù Hải Tặc (đưa vào seaPredators để luôn hoạt động cả ngoài đợt sóng) */
    spawnSingleRaider(particles) {
      const beach = this.activeBeach || this.beaches[Math.floor(Math.random() * this.beaches.length)];
      if (!beach) return null;
      const sx = beach.spawnX + (Math.random() - 0.5) * 90;
      const sy = beach.spawnY + (Math.random() - 0.5) * 30;
      const diffMult = this.getDifficultyMult();
      const enemy = new Enemy({
        kind: "raider",
        isSeaPredator: true,
        x: sx,
        y: sy,
        hpScale: (1 + Math.max(0, this.waveNumber - 1) * 0.12) * diffMult,
        atkScale: (1 + Math.max(0, this.waveNumber - 1) * 0.08) * diffMult,
        sprites: this.sprites,
        landingTarget: {
          x: beach.inlandX + (Math.random() - 0.5) * 80,
          y: beach.inlandY + (Math.random() - 0.5) * 50,
        },
      });
      this.seaPredators.push(enemy);
      if (particles) particles.spawnRing(sx, sy, 68, "#ff7c52");
      return enemy;
    }

    /** Triệu hồi 1–2 Hải Quái con lên bờ khi Kraken Cuồng Nộ tung Đập Sóng Đại Dương */
    spawnKrakenMinions(shoreX, shoreY, count = 1, particles = null) {
      const w = Math.max(1, this.waveNumber || 1);
      const wLin = Math.min(w, 10);
      const diffMult = this.getDifficultyMult();
      const endlessHpMult = w > 10 ? Math.pow(1.11, w - 10) : 1.0;
      const endlessRegularAtkMult = w > 10 ? Math.pow(1.075, w - 10) : 1.0;
      const hpScale = (1 + (wLin - 1) * 0.14 + Math.max(0, wLin - 4) * 0.14) * endlessHpMult * diffMult;
      const atkScale = (1 + (wLin - 1) * 0.06 + Math.max(0, wLin - 4) * 0.10) * endlessRegularAtkMult * diffMult;
      const spawned = [];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.6;
        let rx = shoreX + Math.cos(ang) * 44;
        let ry = shoreY + Math.sin(ang) * 32;
        if (this.island && !this.island.isOnLand(rx, ry)) {
          const dx = this.island.centerX - shoreX;
          const dy = this.island.centerY - shoreY;
          const len = Math.hypot(dx, dy) || 1;
          rx = shoreX + (dx / len) * 48 + (i - 0.5) * 24;
          ry = shoreY + (dy / len) * 48;
          if (!this.island.isOnLand(rx, ry)) {
            rx = shoreX;
            ry = shoreY;
          }
        }
        const minion = new Enemy({
          kind: "raider",
          isSeaPredator: true,
          x: rx,
          y: ry,
          hpScale,
          atkScale,
          sprites: this.sprites,
          landingTarget: { x: rx, y: ry },
        });
        minion.hasLanded = true;
        this.seaPredators.push(minion);
        spawned.push(minion);
        if (particles) particles.spawnRing(rx, ry, 54, "#ff5c7a");
      }
      return spawned;
    }

    spawnDeathGhost(e) {
      if (!e || e._deathGhostSpawned) return;
      e._deathGhostSpawned = true;
      if (e._lastAssets && !this._assets) this._assets = e._lastAssets;
      const isBig = Boolean((e.isBossLike && e.isBossLike()) || e.kind === "boss" || e.milestoneBossId);
      const dur = isBig ? 0.52 : 0.28;
      const spriteKey =
        typeof e.getEnemyAssetKey === "function" ? e.getEnemyAssetKey() : ENEMY_ASSET_KEYS[e.kind] || null;
      const drawH = e.drawHeight || 48;
      let drawW = e.drawWidth || drawH;
      const activeAssets = this._assets || (global.__bw2Game && global.__bw2Game.assets) || null;
      const spr =
        (spriteKey && activeAssets && typeof activeAssets.get === "function" ? activeAssets.get(spriteKey) : null) ||
        e.customSprite ||
        null;
      if (!e.drawWidth && spr) {
        const bw = spr.bbox ? spr.bbox.w : spr.width || (spr.canvas && spr.canvas.width) || 0;
        const bh = spr.bbox ? spr.bbox.h : spr.height || (spr.canvas && spr.canvas.height) || 0;
        if (bw > 0 && bh > 0) drawW = Math.round(drawH * (bw / bh));
      }
      if (this.deathGhosts.length >= 18) {
        this.deathGhosts.shift();
      }
      this.deathGhosts.push({
        x: e.x,
        y: e.y - (e.z || 0),
        facing: e.facing || 1,
        drawHeight: drawH,
        drawWidth: drawW,
        spriteKey,
        fallbackSprite: e.customSprite || null,
        timer: dur,
        maxTime: dur,
        isBig,
      });
    }

    reset() {
      this.enemies = [];
      this.seaPredators = [];
      this.deathGhosts = [];
      this.waveNumber = 0;
      this.wavesCleared = 0;
      this.totalKilled = 0;
      this.state = "COUNTDOWN";
      this.warningTimer = 0;
      this.activeBeach = null;
      this.secondaryBeach = null;
      this.activeModifier = null;
      this.activeChallengeId = null;
      this.challengeWavesLeft = 0;
    }

    update(dt, ctxObj = {}) {
      const { village, creature, villagers, particles, sfx, onWaveCleared, onWaveStarted } = ctxObj;
      if (ctxObj && ctxObj.assets && !this._assets) this._assets = ctxObj.assets;

      // Cập nhật hiệu ứng Hạ Gục (deathGhosts) độc lập, tự xóa khi hết thời gian
      if (this.deathGhosts.length > 0) {
        for (let i = this.deathGhosts.length - 1; i >= 0; i--) {
          const g = this.deathGhosts[i];
          g.timer -= dt;
          if (g.timer <= 0) {
            this.deathGhosts.splice(i, 1);
          }
        }
      }

      // Cập nhật Hải Quái Ăn Thịt ngẫu nhiên ven biển (độc lập với đợt sóng chính)
      for (const p of this.seaPredators) {
        if (p.alive) p.update(dt, ctxObj);
      }
      for (const p of this.seaPredators) {
        if (p && !p.alive && !p._deathGhostSpawned) {
          this.spawnDeathGhost(p);
        }
      }
      const prevPredLen = this.seaPredators.length;
      this.seaPredators = this.seaPredators.filter((p) => p.alive);
      if (this.seaPredators.length < prevPredLen) {
        this.totalKilled += prevPredLen - this.seaPredators.length;
      }

      // Sinh Hải Quái Ăn Thịt ngẫu nhiên CHỈ ngoài đợt sóng chính, không có Boss, không bật Bình Yên & không trong thời gian hồi phục sau đợt
      const peacePaused = Boolean((ctxObj.peacePause || this.peacePause) && this.difficulty !== "nightmare");
      const hasActiveBoss = Boolean(this.getActiveBoss());
      const suppressPredators = Boolean(
        peacePaused || ctxObj.suppressPredators || this.state === "ACTIVE" || this.state === "WARNING"
      );
      const aliveVillagers = villagers ? villagers.filter((v) => v.alive && !v.inHouse).length : 0;
      const dockCount = village ? village.buildings.filter((b) => b.alive && b.built && b.type === "dock").length : 0;
      if (!suppressPredators && !hasActiveBoss && aliveVillagers >= 2 && this.seaPredators.length < (dockCount >= 2 ? 2 : 1)) {
        // Bến Thuyền tạo mùi cá nên rút ngắn nhẹ chu kỳ Hải Quái rình bờ; ban đêm tiến nhanh hơn +25%
        const isNight = Boolean(
          ctxObj.isNight ||
            (ctxObj.sunState && (ctxObj.sunState.nightFactor > 0.45 || ctxObj.sunState.nightRatio > 0.35))
        );
        let rateMult = 1 + Math.min(0.45, dockCount * 0.16);
        if (isNight) rateMult *= 1.25;
        this.predatorTimer -= dt * rateMult;
        if (this.predatorTimer <= 0) {
          this.spawnSeaPredator(ctxObj);
          this.predatorTimer =
            this.difficulty === "nightmare" ? 70 + Math.random() * 30 : 150 + Math.random() * 50;
        }
      }

      if (this.state === "COUNTDOWN") {
        if (!peacePaused) {
          this.countdown -= dt;
        }
        if (this.countdown <= 0) {
          this.waveNumber += 1;
          this.activeBeach = this.pickBeach();
          this.secondaryBeach = this.isPincerWave(this.waveNumber) ? this.pickSecondaryBeach(this.activeBeach) : null;
          this.state = "WARNING";
          this.warningTimer = 8.0;
          if (sfx) sfx.warHorn();
          if (particles && this.activeBeach) {
            particles.spawnText(
              this.activeBeach.inlandX,
              this.activeBeach.inlandY - 46,
              this.secondaryBeach
                ? `⚔ CẢNH BÁO GỌNG KÌM 2 HƯỚNG! (${this.activeBeach.name.toUpperCase()} & ${this.secondaryBeach.name.toUpperCase()})`
                : `CẢNH BÁO! QUÁI SẮP ĐỔ BỘ ${this.activeBeach.name.toUpperCase()}!`,
              "#ff8c52",
              26
            );
            if (this.secondaryBeach) {
              particles.spawnRing(this.secondaryBeach.spawnX, this.secondaryBeach.spawnY, 130, "#ff3b5c");
            }
          }
        }
      } else if (this.state === "WARNING") {
        this.warningTimer -= dt;
        if (this.warningTimer <= 0) {
          this.spawnWaveEnemies(particles, sfx, onWaveStarted);
        }
      } else if (this.state === "ACTIVE") {
        const spawnedExtras = [];
        const enemyCtx = Object.assign({}, ctxObj, { allies: this.enemies });
        for (const e of this.enemies) {
          if (e.alive) {
            e.update(dt, enemyCtx);
            if (e.kind === "boss" && e.pendingSummons > 0) {
              const count = e.pendingSummons;
              e.pendingSummons = 0;
              const w = Math.max(1, this.waveNumber || 1);
              const wLin = Math.min(w, 10);
              const diffMult = this.getDifficultyMult();
              const endlessHpMult = w > 10 ? Math.pow(1.11, w - 10) : 1.0;
              const endlessRegularAtkMult = w > 10 ? Math.pow(1.075, w - 10) : 1.0;
              const hpScale = (1 + (wLin - 1) * 0.14 + Math.max(0, wLin - 4) * 0.14) * endlessHpMult * diffMult;
              const atkScale = (1 + (wLin - 1) * 0.06 + Math.max(0, wLin - 4) * 0.10) * endlessRegularAtkMult * diffMult;
              for (let k = 0; k < count; k++) {
                const ang = (Math.PI * 2 * k) / count;
                let rx = e.x + Math.cos(ang) * 76;
                let ry = e.y + Math.sin(ang) * 48;
                if (ctxObj.island && !ctxObj.island.isOnLand(rx, ry)) {
                  const midX = e.x + Math.cos(ang) * 32;
                  const midY = e.y + Math.sin(ang) * 22;
                  if (ctxObj.island.isOnLand(midX, midY)) {
                    rx = midX;
                    ry = midY;
                  } else {
                    rx = e.x;
                    ry = e.y;
                  }
                }
                const minion = new Enemy({
                  kind: "raider",
                  x: rx,
                  y: ry,
                  hpScale,
                  atkScale,
                  sprites: this.sprites,
                  landingTarget: { x: rx, y: ry },
                });
                minion.hasLanded = true;
                spawnedExtras.push(minion);
              }
            }
            if (e.pendingMilestoneSummons) {
              e.pendingMilestoneSummons = false;
              const summonKinds = ["harpy_raider", "harpy_raider", "pirate_shaman"];
              const w = Math.max(1, this.waveNumber || 1);
              const wLin = Math.min(w, 10);
              const diffMult = this.getDifficultyMult();
              const endlessHpMult = w > 10 ? Math.pow(1.11, w - 10) : 1.0;
              const endlessRegularAtkMult = w > 10 ? Math.pow(1.075, w - 10) : 1.0;
              const hpScale = (1 + (wLin - 1) * 0.14 + Math.max(0, wLin - 4) * 0.14) * endlessHpMult * diffMult;
              const atkScale = (1 + (wLin - 1) * 0.06 + Math.max(0, wLin - 4) * 0.10) * endlessRegularAtkMult * diffMult;
              summonKinds.forEach((sKind, k) => {
                const ang = (Math.PI * 2 * k) / summonKinds.length;
                let rx = e.x + Math.cos(ang) * 74;
                let ry = e.y + Math.sin(ang) * 48;
                if (ctxObj.island && !ctxObj.island.isOnLand(rx, ry)) {
                  const midX = e.x + Math.cos(ang) * 30;
                  const midY = e.y + Math.sin(ang) * 20;
                  if (ctxObj.island.isOnLand(midX, midY)) {
                    rx = midX;
                    ry = midY;
                  } else {
                    rx = e.x;
                    ry = e.y;
                  }
                }
                const minion = new Enemy({
                  kind: sKind,
                  x: rx,
                  y: ry,
                  hpScale,
                  atkScale,
                  sprites: this.sprites,
                  landingTarget: { x: rx, y: ry },
                });
                minion.hasLanded = true;
                spawnedExtras.push(minion);
                if (particles) particles.spawnRing(rx, ry, 52, "#c084fc");
              });
            }
          }
        }
        if (spawnedExtras.length > 0) this.enemies.push(...spawnedExtras);
        for (const e of this.enemies) {
          if (e && !e.alive && !e._deathGhostSpawned) {
            this.spawnDeathGhost(e);
          }
        }
        const prevLen = this.enemies.length;
        this.enemies = this.enemies.filter((e) => e.alive);
        if (this.enemies.length < prevLen) {
          this.totalKilled += prevLen - this.enemies.length;
        }

        if (this.enemies.length === 0) {
          this.wavesCleared += 1;
          const w = this.waveNumber;
          const isBossWave = w % 3 === 0 || w === 10 || Boolean(this.getMilestoneBossForWave(w));
          const bonusWood = (isBossWave ? 40 : 20) + w * 4;
          const bonusStone = (isBossWave ? 30 : 15) + w * 3;
          const bonusMana = (isBossWave ? 30 : 18) + w * 2;
          const bonusGrowth = isBossWave ? 4.5 : 2.5;

          if (village) {
            village.addWood(bonusWood);
            village.addStone(bonusStone);
            village.addMana(bonusMana, { overflowToDiamond: true, creature, particles });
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

          const clearedModifier = this.activeModifier;
          const clearedChallenge = this.getActiveChallenge();
          if (this.challengeWavesLeft > 0) {
            this.challengeWavesLeft -= 1;
            if (this.challengeWavesLeft <= 0) {
              this.challengeWavesLeft = 0;
              this.activeChallengeId = null;
            }
          }
          this.state = "COUNTDOWN";
          this.countdown = this.getNextWaveCountdown(this.waveNumber);
          this.activeBeach = null;
          this.secondaryBeach = null;
          this.activeModifier = null;
          if (onWaveCleared) onWaveCleared(this.waveNumber, { modifier: clearedModifier, challenge: clearedChallenge });
        }
      }
    }

    renderDeathGhosts(ctx, assets = null) {
      if (!ctx || !this.deathGhosts || this.deathGhosts.length === 0) return;
      const activeAssets = assets || this._assets || (global.__bw2Game && global.__bw2Game.assets) || null;
      for (const g of this.deathGhosts) {
        if (!g || g.timer <= 0) continue;
        const p = Math.max(0, Math.min(1, g.timer / Math.max(0.01, g.maxTime)));
        const fallProg = 1 - p;
        const spr =
          (g.spriteKey && activeAssets && typeof activeAssets.get === "function" ? activeAssets.get(g.spriteKey) : null) ||
          g.fallbackSprite ||
          null;
        const srcCanvas = spr && (spr.canvas || spr.image || (spr.width > 0 ? spr : null));
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = p * 0.85;
        ctx.translate(Math.round(g.x), Math.round(g.y));
        ctx.rotate((g.facing || 1) * fallProg * 0.95);
        ctx.scale(1 + fallProg * 0.08, Math.max(0.25, 1 - fallProg * 0.65));

        if (srcCanvas) {
          const drawH = g.drawHeight || 48;
          const bx = spr.bbox ? spr.bbox.x : 0;
          const by = spr.bbox ? spr.bbox.y : 0;
          const bw = spr.bbox ? spr.bbox.w : spr.width || srcCanvas.naturalWidth || srcCanvas.width || 32;
          const bh = spr.bbox ? spr.bbox.h : spr.height || srcCanvas.naturalHeight || srcCanvas.height || 32;
          const drawW = g.drawWidth || Math.round(drawH * (bw / Math.max(1, bh)));
          if (g.facing < 0) ctx.scale(-1, 1);
          ctx.drawImage(srcCanvas, bx, by, bw, bh, Math.round(-drawW * 0.5), Math.round(-drawH * 0.92), drawW, drawH);
        } else {
          const puffR = Math.max(4, Math.round((g.isBig ? 26 : 15) * p));
          ctx.fillStyle = g.isBig ? "#d8b4fe" : "#cbd5e1";
          ctx.beginPath();
          ctx.arc(0, Math.round(-(g.drawHeight || 32) * 0.35), puffR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    render(ctx, assets = null) {
      this.renderDeathGhosts(ctx, assets);
    }

    renderWarningBeacon(ctx, time, assets = null) {
      this.renderDeathGhosts(ctx, assets);
      if (this.state !== "WARNING" || !this.activeBeach) return;
      const targets = this.secondaryBeach ? [this.activeBeach, this.secondaryBeach] : [this.activeBeach];
      const pulse = 0.5 + Math.sin(time * 8) * 0.5;
      const ringR = 54 + pulse * 24;

      for (let i = 0; i < targets.length; i++) {
        const b = targets[i];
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

        const label =
          targets.length > 1
            ? `⚔ GỌNG KÌM ${i + 1}/2 (ĐỢT ${this.waveNumber}): ${Math.ceil(this.warningTimer)}s`
            : `⚠ ĐỢT ${this.waveNumber} ĐỔ BỘ: ${Math.ceil(this.warningTimer)}s`;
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
  }

  /* ==========================================================================
   * 4. DÂN QUÂN / LÍNH GÁC LÀNG (MILITIA UNIT — TUẦN TRA & ĐÁNH CHẶN HẢI QUÁI)
   * ========================================================================== */
  class MilitiaUnit extends Entity {
    constructor({ x, y, sprites, slotIndex = 0 }) {
      super({
        id: `militia_${slotIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: "Dân Quân",
        x,
        y,
        speed: 78,
        drawHeight: 23,
        defaultFacing: 1,
        facing: 1,
        hopHeight: 3.2,
        bounceSpeed: 10.5,
        shadowScale: 0.44,
        pickable: false,
        pickRadius: 18,
        customSprite: sprites.militia_neutral,
      });
      this.entityType = "militia";
      this.sprites = sprites;
      this.slotIndex = slotIndex;
      this.baseMaxHp = 95;
      this.maxHp = 95;
      this.hp = 95;
      this.baseAtk = 14;
      this.scaledAtk = 14;
      this.attackCooldown = 0;
      this.holyFervorTimer = 0;
      this.voidSlowTimer = 0;
      this.hitFlash = 0;
      this.patrolAngle = slotIndex * ((Math.PI * 2) / 6);
      this.alignmentMode = "neutral"; // "good" | "neutral" | "evil"
    }

    syncScaledStats(village, waveNumber = 0, creature = null) {
      const bStats = village && typeof village.getMilitiaBonusStats === "function"
        ? village.getMilitiaBonusStats()
        : { hpBonus: 0, atkBonus: 0 };
      const techMult = village && typeof village.getMilitaryTechMult === "function"
        ? village.getMilitaryTechMult()
        : 1;
      const apex = creature && typeof creature.getApexBonuses === "function" ? creature.getApexBonuses() : null;
      const endlessHpResonance = 1 + (((apex && apex.endlessMaxHpPct) || 0) * 0.35) / 100;
      const endlessAtkResonance = 1 + (((apex && apex.endlessAtkPct) || 0) * 0.35) / 100;
      const waveLv = Math.max(0, Math.floor(waveNumber || 0));
      const wolfHpShare = creature && Number.isFinite(creature.maxHp) ? creature.maxHp * 0.18 : 0;
      const wolfAtkShare = creature && Number.isFinite(creature.atk) ? creature.atk * 0.14 : 0;
      const nextMaxHp = Math.round(
        (this.baseMaxHp + bStats.hpBonus + waveLv * 18 + wolfHpShare) * techMult * endlessHpResonance
      );
      const nextAtk = Math.round(
        (this.baseAtk + bStats.atkBonus + waveLv * 2.6 + wolfAtkShare) * techMult * endlessAtkResonance
      );
      if (nextMaxHp > this.maxHp) {
        this.hp = Math.min(nextMaxHp, this.hp + (nextMaxHp - this.maxHp));
      }
      this.maxHp = nextMaxHp;
      this.hp = Math.min(this.maxHp, this.hp);
      this.scaledAtk = nextAtk;
    }

    takeDamage(amount, particles, sfx, alignment = 0, village = null) {
      if (!this.alive) return false;
      // Sói Thiện (>= 20): Khiên Quang Minh giảm 25% ST; đứng gần Tháp Canh / Sói Thần: giảm thêm 30% ST; Lễ Hội Thánh Đảo: -25% ST!
      const shieldMult = alignment >= 20 ? 0.75 : 1.0;
      const auraMult = this._nearDefenseAura ? 0.7 : 1.0;
      const festHolyMult = (village && village.festivalTimer > 0 && alignment >= 30) || this._festivalHolyShield ? 0.75 : 1.0;
      const dmg = Math.max(1, Math.round(amount * shieldMult * auraMult * festHolyMult));
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 0.2;
      if (sfx) sfx.hit(false);
      if (particles) {
        particles.spawnText(this.x, this.y - this.drawHeight - 4, `-${dmg}`, alignment >= 20 ? "#8cf4ff" : "#ff8a66", 15);
      }
      if (this.hp <= 0) {
        this.alive = false;
        if (particles) {
          particles.spawnRing(this.x, this.y - 4, 30, "#ff7c61");
          particles.spawnText(this.x, this.y - 28, "⚔ Dân Quân tử trận (tự bổ sung sau 16s)", "#ff9c8a", 16);
        }
        return true;
      }
      return false;
    }

    update(dt, ctxObj) {
      if (!this.alive) return;
      const { island, village, creature, enemies = [], particles, sfx, onEnemyKilled, waveNumber = 0 } = ctxObj;
      this.syncScaledStats(village, waveNumber, creature);
      this.animTime += dt;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.holyFervorTimer > 0) this.holyFervorTimer = Math.max(0, this.holyFervorTimer - dt);
      if (this.voidSlowTimer > 0) this.voidSlowTimer = Math.max(0, this.voidSlowTimer - dt);

      const alignment = creature ? creature.alignment : 0;
      const isGood = alignment >= 20;
      const isEvil = alignment <= -20;
      this.alignmentMode = isGood ? "good" : isEvil ? "evil" : "neutral";
      if (this.sprites) {
        this.customSprite = isGood
          ? this.sprites.militia_good
          : isEvil
            ? this.sprites.militia_evil
            : this.sprites.militia_neutral;
      }

      // Điểm đóng quân: ưu tiên Tháp Canh nếu có, không thì quanh Đền Thờ
      const towers = village
        ? (village.buildings || []).filter((b) => b && b.alive && b.built && b.type === "tower")
        : [];
      const nearTower = towers.some((tw) => Math.hypot(tw.x - this.x, tw.y - this.y) <= 220);
      const nearWolf = Boolean(creature && Math.hypot(creature.x - this.x, creature.y - this.y) <= 220);
      this._nearDefenseAura = nearTower || nearWolf;

      const anchor =
        towers.length > 0
          ? towers[this.slotIndex % towers.length]
          : village && village.altar
            ? village.altar
            : { x: island.centerX, y: island.centerY };

      // Sói Thiện: Hồi máu khi đứng gần Đền Thờ hoặc Tháp Canh
      if (isGood && this.hp < this.maxHp && Math.hypot(this.x - anchor.x, this.y - anchor.y) <= 220) {
        this.hp = Math.min(this.maxHp, this.hp + Math.max(4.5, this.maxHp * 0.015) * dt);
      }

      // Tìm kẻ địch gần nhất để chặn đánh (Sói Ác: Tiên Phong Cuồng Nộ tầm phát hiện xa hơn & chạy nhanh hơn!)
      const detectRange = isEvil ? 480 : 360;
      let target = null;
      let bestD = detectRange;
      for (const e of enemies) {
        if (!e || !e.alive || e.isHeld || e.isAirborne || e.isFlying) continue;
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        if (d < bestD) {
          bestD = d;
          target = e;
        }
      }

      const moveSpd = this.speed * (isEvil ? 1.24 : 1.0) * (this.voidSlowTimer > 0 ? 0.75 : 1.0);
      if (target) {
        const reach = 30 + (target.isBossLike && target.isBossLike() ? 32 : 0);
        if (bestD > reach) {
          const dx = target.x - this.x;
          const dy = target.y - this.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = this.x + (dx / len) * moveSpd * dt;
          const ny = this.y + (dy / len) * moveSpd * dt;
          if (!island || island.isOnLand(nx, ny)) {
            this.x = nx;
            this.y = ny;
          }
          this.isMoving = true;
          this.updateFacing(dx);
        } else {
          this.isMoving = false;
          this.updateFacing(target.x - this.x);
          if (this.attackCooldown <= 0) {
            const fervorDiv = (this.holyFervorTimer || 0) > 0 ? 1.2 : 1.0;
            this.attackCooldown = (isEvil ? 0.72 : 0.92) / fervorDiv;
            const allyMult =
              creature && typeof creature.getApexBonuses === "function"
                ? 1 + (creature.getApexBonuses().allyDmgBonusPct || 0) / 100
                : 1;
            const atkDmg = Math.round((this.scaledAtk || this.baseAtk) * (isEvil ? 1.4 : 1.0) * allyMult);
            const ang = Math.atan2(target.y - this.y, target.x - this.x);
            target.takeDamage(atkDmg, {
              particles,
              sfx,
              knockVx: Math.cos(ang) * 55,
              knockVy: Math.sin(ang) * 55,
              source: "militia",
              village,
              onKilled: onEnemyKilled,
            });
          }
        }
      } else {
        // Tuần tra vòng tròn quanh Tháp Canh hoặc Đền Thờ
        this.patrolAngle += dt * 0.42;
        const rad = towers.length > 0 ? 74 : 138;
        const tx = anchor.x + Math.cos(this.patrolAngle) * rad;
        const ty = anchor.y + Math.sin(this.patrolAngle) * rad * 0.65;
        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          const nx = this.x + (dx / dist) * moveSpd * 0.72 * dt;
          const ny = this.y + (dy / dist) * moveSpd * 0.72 * dt;
          if (!island || island.isOnLand(nx, ny)) {
            this.x = nx;
            this.y = ny;
          }
          this.isMoving = true;
          this.updateFacing(dx);
        } else {
          this.isMoving = false;
        }
      }
    }

    render(ctx, assets, showDebug = false) {
      if (!this.alive) return;
      ctx.save();
      // Hào quang Khiên Quang Minh (Sói Thiện) hoặc Tiên Phong Cuồng Nộ (Sói Ác)
      if (this.alignmentMode === "good") {
        ctx.strokeStyle = "rgba(124, 245, 255, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.alignmentMode === "evil") {
        ctx.strokeStyle = "rgba(255, 92, 56, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      super.render(ctx, assets, showDebug);
      if (this.hitFlash > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(0.45, this.hitFlash * 2.2);
        ctx.fillStyle = "#e6f6ff";
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - this.drawHeight * 0.45), 10, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (this.hp < this.maxHp) {
        const bw = 24;
        const bh = 4;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - this.drawHeight - 8);
        ctx.save();
        ctx.fillStyle = "rgba(10, 12, 18, 0.88)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.alignmentMode === "good" ? "#7cf5ff" : this.alignmentMode === "evil" ? "#ff7a52" : "#79f2b8";
        ctx.fillRect(bx, by, Math.round(bw * Math.max(0, this.hp / this.maxHp)), bh);
        ctx.restore();
      }
    }
  }

  /**
   * Luồng Cá Thần ven mép biển (tồn tại 35 giây):
   * Vẽ bằng Canvas 2D gọn nhẹ (vòng sóng lấp lánh + 3 bóng cá bơi vòng tròn).
   */
  class FishSchool {
    constructor(opts = {}) {
      this.standX = Math.round(opts.standX || opts.x || 0);
      this.standY = Math.round(opts.standY || opts.y || 0);
      this.waterX = Math.round(opts.waterX || this.standX);
      this.waterY = Math.round(opts.waterY || this.standY);
      this.x = this.standX;
      this.y = this.standY;
      this.angle = Number.isFinite(opts.angle) ? opts.angle : 0;
      this.ttl = Number.isFinite(opts.ttl) ? opts.ttl : 35.0;
      this.maxTtl = this.ttl;
      this.time = Math.random() * 6;
      this.alive = true;
      this.source = "ocean";
    }

    update(dt) {
      if (!this.alive) return false;
      this.time += dt;
      this.ttl -= dt;
      if (this.ttl <= 0) {
        this.alive = false;
        return false;
      }
      return true;
    }

    hitTest(wx, wy, pad = 42) {
      if (!this.alive) return false;
      return (
        Math.hypot(wx - this.waterX, wy - this.waterY) <= 58 + pad ||
        Math.hypot(wx - this.standX, wy - this.standY) <= 46 + pad
      );
    }

    render(ctx) {
      if (!this.alive) return;
      const cx = Math.round(this.waterX);
      const cy = Math.round(this.waterY);
      const fade = this.ttl < 4.0 ? Math.max(0.2, this.ttl / 4.0) : 1.0;

      ctx.save();
      ctx.globalAlpha = fade;

      // Vòng sóng lấp lánh đồng tâm ngoài mép nước
      for (let i = 0; i < 2; i++) {
        const phase = (this.time * 0.9 + i * 0.5) % 1;
        const rx = 20 + phase * 30;
        const ry = rx * 0.56;
        ctx.strokeStyle = i === 0 ? `rgba(124, 245, 255, ${(1 - phase) * 0.78})` : `rgba(255, 232, 128, ${(1 - phase) * 0.65})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Đĩa nước ánh ngọc lam nổi bật
      ctx.fillStyle = "rgba(56, 208, 232, 0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3 bóng cá thần bơi vòng tròn (pixel-art gọn nhẹ)
      for (let i = 0; i < 3; i++) {
        const a = this.time * 2.15 + (i * Math.PI * 2) / 3;
        const rOrbit = 16 + (i % 2) * 7;
        const fx = cx + Math.cos(a) * rOrbit;
        const fy = cy + Math.sin(a) * rOrbit * 0.55;
        const dir = Math.atan2(Math.cos(a) * 0.55, -Math.sin(a));
        const tailWag = Math.sin(this.time * 13 + i * 2) * 0.28;

        ctx.save();
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(dir);
        ctx.fillStyle = i === 0 ? "#ffe478" : "#8cf6ff";
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-11, -3.5 + tailWag * 5);
        ctx.lineTo(-11, 3.5 + tailWag * 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4 hạt lấp lánh vàng-ngọc trên mặt nước
      for (let s = 0; s < 4; s++) {
        const sp = Math.sin(this.time * 5.2 + s * 1.9);
        if (sp > 0.2) {
          const sx = cx + Math.cos(s * 1.6 + this.time * 0.4) * 26;
          const sy = cy + Math.sin(s * 2.1) * 12;
          ctx.fillStyle = s % 2 === 0 ? "#fff5b8" : "#c8fbff";
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
        }
      }

      // Nhãn gọn Luồng Cá Thần + thời gian còn lại
      const bob = Math.sin(this.time * 4) * 2;
      ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(8, 22, 34, 0.9)";
      ctx.lineWidth = 3;
      const lbl = `🐟 Luồng Cá Thần (${Math.ceil(this.ttl)}s)`;
      ctx.strokeText(lbl, cx, Math.round(cy - 24 + bob));
      ctx.fillStyle = "#ffe888";
      ctx.fillText(lbl, cx, Math.round(cy - 24 + bob));

      ctx.restore();
    }
  }

  /**
   * Thủy Quái Khổng Lồ — Kraken (Bạch Tuộc/Mực khổng lồ, to ~2.5–3x Thần Thú):
   * - Pha 1 "telegraph" (2.8s, +1.5s nếu có Bến Thuyền Lv >= 2): xoáy nước đen tím + cảnh báo.
   * - Pha 2 "active":
   *   + Sói 4 chân (Lv 1–6): bị xúc tu quấn giữ 4s (-10% maxHp/s, không giết tức thì);
   *     cứu bằng Bàn Tay Thần nhấc Sói, ⚡ Phép Sét (x2 ST + choáng + đẩy lui), hoặc 🛡 Khiên Thánh.
   *   + Sói 2 chân (Lv 7–10): tự động phản công chém đứt xúc tu để hạ Kraken nhận thưởng lớn + Ấn Ký Hiếm/Sử Thi.
   * - Pha 3 "retreating": lặn xuống biển sâu.
   */
  class KrakenBoss {
    constructor(opts = {}) {
      this.shoreX = Math.round(opts.shoreX || 0);
      this.shoreY = Math.round(opts.shoreY || 0);
      this.waterX = Math.round(opts.waterX || this.shoreX);
      this.waterY = Math.round(opts.waterY || this.shoreY);
      this.x = this.waterX;
      this.y = this.waterY;
      this.angle = Number.isFinite(opts.angle)
        ? opts.angle
        : Math.atan2(this.waterY - this.shoreY, this.waterX - this.shoreX);
      this.waveNumber = Math.max(0, opts.waveNumber || 0);
      this.hasUpgradedDock = Boolean(opts.hasUpgradedDock);

      this.phase = "telegraph"; // "telegraph" | "active" | "retreating"
      this.telegraphDuration = 2.8 + (this.hasUpgradedDock ? 1.5 : 0);
      this.telegraphTimer = this.telegraphDuration;
      this.activeTimer = 38.0;
      this.submergeTimer = 1.25;
      this.submergeDuration = 1.25;

      this.difficulty = opts.difficulty === "nightmare" ? "nightmare" : "normal";
      this.difficultyMult = this.difficulty === "nightmare" ? 1.35 : 1.0;
      const elapsedMinutes = Math.max(0, Number(opts.elapsedMinutes) || 0);
      const killedCount = Math.max(0, Number(opts.krakenKilled) || 0);
      this.sizeScale = Math.min(1.65, Number((1 + elapsedMinutes * 0.035 + killedCount * 0.08).toFixed(2)));
      const baseHp = 520 + this.waveNumber * 120 + killedCount * 280;
      const scaleByWolf = Math.round((opts.creatureAtk || 25) * 18 + (opts.creatureMaxHp || 180) * 1.35);
      const endlessBossFloor =
        this.waveNumber > 10 ? Math.round(560 * 3.1 * Math.pow(1.11, this.waveNumber - 10) * 0.85) : 0;
      this.maxHp = Math.round(Math.max(baseHp, scaleByWolf, endlessBossFloor) * this.difficultyMult * this.sizeScale);
      this.hp = this.maxHp;
      this.alive = true;
      this.defeated = false;
      this.enraged = false;

      this.grabActive = false;
      this.grabTimer = 0;
      this.grabDuration = 4.0;
      this.stunTimer = 0;
      this.hitFlash = 0;
      this.attackCooldown = 1.45;
      this.slamCooldown = 7.5;
      this.slamWindupTimer = 0;
      this.slamWindupDuration = 1.4;
      this.slamImpactTimer = 0;
      this.animTime = 0;
      this.drawHeight = Math.round(148 * this.sizeScale);
      this._metHandled = false;
    }

    getReachMult() {
      return 0.9 + (this.sizeScale || 1) * 0.15;
    }

    isInWhirlpool(px, py) {
      const rm = this.getReachMult();
      return (
        Math.hypot(px - this.shoreX, py - this.shoreY) <= Math.round(135 * rm) ||
        Math.hypot(px - this.waterX, py - this.waterY) <= Math.round(155 * rm)
      );
    }

    releaseWolf(reason, creature, particles = null, sfx = null, island = null) {
      if (this.grabActive) {
        this.grabActive = false;
        this.grabTimer = 0;
      }
      if (creature) {
        creature.krakenGrabbed = false;
        creature.krakenRef = null;
        if (reason === "hand" || reason === "lightning" || reason === "shield") {
          // Đưa Sói lùi nhẹ vào bờ an toàn hướng về tâm đảo
          if (island) {
            const dx = island.centerX - creature.x;
            const dy = island.centerY - creature.y;
            const len = Math.hypot(dx, dy) || 1;
            const safeX = creature.x + (dx / len) * 68;
            const safeY = creature.y + (dy / len) * 68;
            if (island.isOnLand(safeX, safeY)) {
              creature.x = safeX;
              creature.y = safeY;
            }
          }
          creature.aiState = "IDLE";
          creature.decisionCooldown = 1.8;
          creature.playActionAnim("wolf_happy_pet", 0.7);
          creature.currentThought =
            reason === "hand"
              ? "✋ Cảm ơn Thần đã nhấc con thoát khỏi xúc tu!"
              : reason === "lightning"
              ? "⚡ Sét giật tê liệt Thủy Quái rồi!"
              : "🛡 Khiên Thánh đã phá tan vòng trói xúc tu!";
        }
      }
      if (particles && creature) {
        particles.spawnRing(creature.x, creature.y - 12, 95, "#8ef7ff");
        const msg =
          reason === "hand"
            ? "✋ CỨU SÓI KHỎI KRAKEN!"
            : reason === "lightning"
            ? "⚡ SÉT TÊ LIỆT XÚC TU · GIẢI CỨU SÓI!"
            : reason === "shield"
            ? "🛡 KHIÊN PHÁ TRÓI · SÓI THOÁT HIỂM!"
            : "🐙 Sói vùng thoát khỏi xúc tu!";
        particles.spawnText(creature.x, creature.y - (creature.drawHeight || 64) - 24, msg, "#8ef7ff", 23);
      }
      if (sfx && reason !== "timeout") sfx.growUp();
      // Nếu Sói 4 chân đã được cứu bằng Khiên hoặc Bàn Tay hoặc Sét -> Kraken rút lui dần
      if (
        creature &&
        creature.getStageLevel() < 7 &&
        (reason === "lightning" || reason === "shield" || reason === "hand") &&
        this.phase === "active"
      ) {
        this.phase = "retreating";
        this.submergeTimer = this.submergeDuration;
      }
    }

    triggerEnrage(particles = null, sfx = null, triggerShake = null) {
      if (this.enraged) return false;
      this.enraged = true;
      if (sfx) sfx.warHorn();
      if (triggerShake) triggerShake(14, 0.45);
      if (particles) {
        particles.spawnRing(this.waterX, this.waterY - 10, 175, "#ff3b5c");
        particles.spawnText(
          this.waterX,
          this.waterY - 122,
          "🐙 KRAKEN CUỒNG NỘ! (Giáp Vỏ Mực -35% sát thương thường · ⚡ Sét xuyên giáp x2!)",
          "#ff7a90",
          23
        );
      }
      return true;
    }

    takeDamage(amount, opts = {}) {
      if (!this.alive || this.phase === "retreating") return 0;
      const {
        source = "wolf",
        creature = null,
        particles = null,
        sfx = null,
        island = null,
        triggerShake = null,
        onKrakenDefeated = null,
      } = opts;
      const isLightning = source === "lightning";
      const isBurn = source === "burn";
      const dmgMult = isLightning ? 2.0 : isBurn ? 1.0 : this.enraged ? 0.65 : 1.0;
      const finalDmg = Math.max(4, Math.round(amount * dmgMult));
      this.hp = Math.max(0, this.hp - finalDmg);
      this.hitFlash = 0.22;

      if (isLightning) {
        const interruptedSlam = this.slamWindupTimer > 0;
        if (interruptedSlam) {
          this.slamWindupTimer = 0;
          this.slamCooldown = 7.5;
          this.stunTimer = Math.max(this.stunTimer, 3.0);
          if (triggerShake) triggerShake(11, 0.3);
        } else {
          this.stunTimer = Math.max(this.stunTimer, 2.6);
        }
        if (this.grabActive) {
          this.releaseWolf("lightning", creature, particles, sfx, island);
        } else if (creature && creature.getStageLevel() < 7 && this.phase === "active") {
          this.phase = "retreating";
          this.submergeTimer = this.submergeDuration;
        }
        if (particles) {
          particles.spawnRing(this.waterX, this.waterY - 12, interruptedSlam ? 155 : 130, interruptedSlam ? "#ffe27a" : "#7cf5ff");
          particles.spawnText(
            this.waterX,
            this.waterY - 110,
            interruptedSlam
              ? `⚡ NGẮT CHIÊU KRAKEN! CHOÁNG 3s! (-${finalDmg})`
              : `⚡ NƯỚC DẪN ĐIỆN x2! (-${finalDmg} · CHOÁNG KRAKEN)`,
            interruptedSlam ? "#ffe880" : "#7cf5ff",
            24
          );
        }
      } else if (particles && !isBurn) {
        particles.spawnText(
          this.waterX + (Math.random() - 0.5) * 44,
          this.waterY - 82,
          this.enraged ? `-${finalDmg} (🛡)` : `-${finalDmg}`,
          this.enraged ? "#ffb8a8" : "#ffe27a",
          24
        );
      }

      if (sfx && !isLightning && !isBurn) sfx.hit(finalDmg >= 45);

      if (this.hp > 0 && !this.enraged && this.hp <= this.maxHp * 0.5) {
        this.triggerEnrage(particles, sfx, triggerShake);
      }

      if (this.hp <= 0 && !this.defeated) {
        this.defeated = true;
        this.slamWindupTimer = 0;
        if (this.grabActive) {
          this.releaseWolf("defeated", creature, particles, sfx, island);
        }
        if (creature && creature.krakenTarget === this) {
          creature.krakenTarget = null;
        }
        this.phase = "retreating";
        this.submergeTimer = this.submergeDuration;
        if (typeof onKrakenDefeated === "function") {
          onKrakenDefeated(this);
        }
      }
      return finalDmg;
    }

    update(dt, ctxObj = {}) {
      if (!this.alive) return false;
      const { creature = null, island = null, particles = null, sfx = null, triggerShake = null } = ctxObj;
      this.animTime += dt;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.slamImpactTimer > 0) this.slamImpactTimer = Math.max(0, this.slamImpactTimer - dt);

      if (this.phase === "telegraph") {
        this.telegraphTimer -= dt;
        if (particles && Math.random() < dt * 16) {
          const a = Math.random() * Math.PI * 2;
          const r = 24 + Math.random() * 68;
          particles.spawn(this.waterX + Math.cos(a) * r, this.waterY + Math.sin(a) * r * 0.55, {
            vx: -Math.sin(a) * 55,
            vy: -25 - Math.random() * 35,
            size: 3.5,
            color: Math.random() < 0.5 ? "#7a4cff" : "#a8f0ff",
            life: 0.55,
            gravity: 65,
          });
        }
        if (this.telegraphTimer <= 0) {
          this.phase = "active";
          if (triggerShake) triggerShake(13, 0.42);
          if (sfx) sfx.warHorn();
          if (particles) {
            particles.spawnRing(this.waterX, this.waterY, 165, "#8b5cf6");
            particles.spawnText(this.waterX, this.waterY - 96, "🐙 KRAKEN ĐẠI DƯƠNG TRỒI LÊN!", "#d8b4fe", 26);
            if (particles.protonLightning && typeof particles.protonLightning.emitKrakenSplash === "function") {
              particles.protonLightning.emitKrakenSplash(this.waterX, this.waterY);
            }
          }

          if (creature && !this._metHandled) {
            this._metHandled = true;
            if (typeof creature.onMeetKraken === "function") {
              creature.onMeetKraken({ particles, sfx });
            }
            const isBiped = typeof creature.getStageLevel === "function" && creature.getStageLevel() >= 7;
            if (isBiped) {
              creature.krakenTarget = this;
              creature.currentThought = "🐙 Thủy Quái dám nổi lên sao?! Ta sẽ chém đứt xúc tu ngươi!";
              creature.playActionAnim("wolf_roar_howl", 0.8);
            } else if (this.isInWhirlpool(creature.x, creature.y)) {
              if ((creature.tauntShieldTimer || 0) > 0) {
                this.releaseWolf("shield", creature, particles, sfx, island);
              } else {
                this.grabActive = true;
                this.grabTimer = this.grabDuration;
                creature.krakenGrabbed = true;
                creature.krakenRef = this;
                creature.isMoving = false;
                creature.currentThought = "🐙 Xúc tu quấn chặt quá! Cứu con với Thần ơi!";
                if (particles) {
                  particles.spawnText(
                    creature.x,
                    creature.y - (creature.drawHeight || 60) - 24,
                    "🐙 SÓI BỊ XÚC TU QUẤN! (✋ Nhấc · ⚡ Sét · 🛡 Khiên)",
                    "#ff7a90",
                    22
                  );
                }
              }
            }
          }
        }
        return true;
      }

      if (this.phase === "active") {
        this.activeTimer -= dt;

        // Kiểm tra ngưỡng Cuồng Nộ (< 50% HP) nếu HP bị giảm trực tiếp
        if (this.hp > 0 && !this.enraged && this.hp <= this.maxHp * 0.5) {
          this.triggerEnrage(particles, sfx, triggerShake);
        }

        // Thiêu đốt từ Cổ Ngữ Hỏa Ngục Thiêu Đốt (giảm còn 35% hiệu lực, tối đa 3.5% Max HP/giây lên Kraken)
        if (this.burnTimer > 0 && this.alive) {
          this.burnTimer = Math.max(0, this.burnTimer - dt);
          this._burnTickTimer = (this._burnTickTimer || 0) - dt;
          if (this._burnTickTimer <= 0) {
            this._burnTickTimer = 0.5;
            const pct = Math.max(0, Number(this.burnPctPerSec) || 0);
            if (pct > 0) {
              const effPct = Math.min(3.5, pct * 0.35);
              const burnDmg = Math.max(4, Math.round(this.maxHp * (effPct / 100) * 0.5));
              this.takeDamage(burnDmg, {
                source: "burn",
                creature,
                particles,
                sfx: null,
                island,
                triggerShake,
                onKrakenDefeated: ctxObj.onKrakenDefeated,
              });
              if (particles) {
                particles.spawnText(this.waterX, this.waterY - 46, `🔥-${burnDmg}`, "#ff8a4c", 18);
              }
              if (!this.alive) return false;
            }
          }
        }

        // Xúc tu quấn giữ Sói 4 chân (4s, rút 10% maxHp/s, KHÔNG giết ngay lập tức; giảm theo Sát Tinh Đại Dương)
        if (this.grabActive && creature) {
          if ((creature.tauntShieldTimer || 0) > 0) {
            this.releaseWolf("shield", creature, particles, sfx, island);
            return true;
          }
          // Giữ Sói sát mép nước nơi xúc tu siết
          creature.x += (this.shoreX - creature.x) * Math.min(1, dt * 7);
          creature.y += (this.shoreY - creature.y) * Math.min(1, dt * 7);
          const krakenReduceMult =
            typeof creature.getApexBonuses === "function"
              ? Math.max(0.4, 1 - (creature.getApexBonuses().bossDmgReducePct || 0) / 100)
              : 1;
          const drain = creature.maxHp * 0.1 * krakenReduceMult * dt;
          creature.hp = Math.max(1, creature.hp - drain);
          this.grabTimer -= dt;
          if (particles && Math.random() < dt * 7) {
            particles.spawn(creature.x + (Math.random() - 0.5) * 32, creature.y - 18, {
              vx: (Math.random() - 0.5) * 45,
              vy: -30 - Math.random() * 35,
              size: 3,
              color: "#ff5c7a",
              life: 0.45,
              gravity: 90,
            });
          }
          if (this.grabTimer <= 0) {
            this.releaseWolf("timeout", creature, particles, sfx, island);
            this.phase = "retreating";
            this.submergeTimer = this.submergeDuration;
          }
          return true;
        }

        // Giao chiến với Sói 2 chân (Lv 7–10): vả xúc tu co giãn + Chiêu Gồng Đập Sóng Đại Dương (ngắt bằng ⚡ Sét)
        if (this.stunTimer <= 0 && creature && creature.getStageLevel() >= 7 && !creature.isStunned()) {
          const distWolf = Math.hypot(creature.x - this.shoreX, creature.y - this.shoreY);

          if (this.slamWindupTimer > 0) {
            this.slamWindupTimer -= dt;
            if (particles && Math.random() < dt * 14) {
              const a = Math.random() * Math.PI * 2;
              const r = 34 + Math.random() * 68;
              particles.spawn(this.shoreX + Math.cos(a) * r, this.shoreY + Math.sin(a) * r * 0.55, {
                vx: (Math.random() - 0.5) * 45,
                vy: -38 - Math.random() * 40,
                size: 4,
                color: Math.random() < 0.55 ? "#ff4055" : "#ffba52",
                life: 0.42,
                gravity: 85,
              });
            }
            if (this.slamWindupTimer <= 0) {
              this.slamWindupTimer = 0;
              this.slamImpactTimer = 0.38;
              this.slamCooldown = 7.5;
              if (particles && particles.protonLightning && typeof particles.protonLightning.emitKrakenSplash === "function") {
                particles.protonLightning.emitKrakenSplash(this.shoreX, this.shoreY);
              }
              const slamDmg = Math.round(Math.max(48, (creature.maxHp || 200) * 0.22) * (this.difficultyMult || 1));
              const reachMult = this.getReachMult();
              if (distWolf <= Math.round(240 * reachMult)) {
                creature.takeDamage(slamDmg, {
                  particles,
                  sfx,
                  triggerShake,
                  attacker: null,
                  isKraken: true,
                });
                // Đẩy lùi nhẹ về phía đất liền
                if (island) {
                  const dx = island.centerX - creature.x;
                  const dy = island.centerY - creature.y;
                  const len = Math.hypot(dx, dy) || 1;
                  const pushX = creature.x + (dx / len) * 52;
                  const pushY = creature.y + (dy / len) * 52;
                  if (island.isOnLand(pushX, pushY)) {
                    creature.x = pushX;
                    creature.y = pushY;
                  }
                }
                if ((creature.tauntShieldTimer || 0) <= 0 && (creature.titanTimer || 0) <= 0) {
                  creature.combatStunTimer = Math.max(creature.combatStunTimer || 0, 1.1);
                }
              }
              if (triggerShake) triggerShake(15, 0.45);
              if (sfx) sfx.thunder();
              if (particles) {
                particles.spawnRing(this.shoreX, this.shoreY - 6, Math.round(195 * reachMult), "#ff3b5c");
                particles.spawnRing(this.shoreX, this.shoreY - 6, Math.round(128 * reachMult), "#7cf5ff");
                particles.spawnText(this.shoreX, this.shoreY - 92, "🌊 KRAKEN ĐẬP SÓNG ĐẠI DƯƠNG!", "#ff6b81", 26);
              }
              if (this.enraged && typeof ctxObj.onSummonMinions === "function") {
                const summonCount = Math.random() < 0.5 ? 2 : 1;
                ctxObj.onSummonMinions(this.shoreX, this.shoreY, summonCount);
              }
            }
          } else {
            const reachMult = this.getReachMult();
            this.slamCooldown -= dt;
            if (distWolf <= Math.round(220 * reachMult) && this.slamCooldown <= 0) {
              this.slamWindupTimer = this.slamWindupDuration;
              if (sfx) sfx.warHorn();
              if (particles) {
                particles.spawnRing(this.shoreX, this.shoreY - 4, Math.round(150 * reachMult), "#ff3b5c");
                particles.spawnText(
                  this.shoreX,
                  this.shoreY - 88,
                  "⚠ KRAKEN GỒNG ĐẬP SÓNG! (⚡ Sét để ngắt!)",
                  "#ff7a90",
                  24
                );
              }
            } else {
              this.attackCooldown -= dt;
              if (distWolf <= Math.round(175 * reachMult) && this.attackCooldown <= 0) {
                this.attackCooldown = 1.45;
                const slapDmg = Math.round(
                  Math.max(36 + this.waveNumber * 8, (creature.maxHp || 200) * 0.11) * (this.difficultyMult || 1)
                );
                creature.takeDamage(slapDmg, {
                  particles,
                  sfx,
                  triggerShake,
                  attacker: null,
                  isKraken: true,
                });
                if (particles) {
                  particles.spawnRing(creature.x, creature.y - 10, 66, this.enraged ? "#ff476e" : "#a855f7");
                }
              }
            }
          }
        }

        if (this.activeTimer <= 0) {
          this.phase = "retreating";
          this.submergeTimer = this.submergeDuration;
        }
        return true;
      }

      // Pha "retreating"
      this.submergeTimer -= dt;
      if (this.submergeTimer <= 0) {
        if (creature && creature.krakenTarget === this) creature.krakenTarget = null;
        if (creature && creature.krakenRef === this) {
          creature.krakenGrabbed = false;
          creature.krakenRef = null;
        }
        this.alive = false;
        return false;
      }
      return true;
    }

    /** Vẽ xúc tu phân đốt động học (10-12 đốt) có viền tối, sống lưng sáng và giác hút đồng bộ bảng màu kraken.webp */
    drawKinematicTentacle(ctx, pts, baseR, opts = {}) {
      if (!Array.isArray(pts) || pts.length < 2) return;
      const n = pts.length;
      const enraged = Boolean(opts.enraged);
      const outlineCol = enraged ? "#1a0818" : "#091826";
      const bodyCol = enraged ? "#5c1f48" : "#175066";
      const ridgeCol = enraged ? "#a8386b" : "#2e8fa3";
      const suckerCol = enraged ? "#f2c2d4" : "#bcdad2";
      const suckerSide = opts.suckerSide || 0;

      const radii = new Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        radii[i] = Math.max(2.2, baseR * Math.pow(1 - t, 1.15));
      }

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Lớp 1: Viền tối nối liền & từng đốt (r + 2.2)
      ctx.strokeStyle = outlineCol;
      ctx.fillStyle = outlineCol;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const rOut = radii[i] + 2.2;
        if (i < n - 1) {
          const pNext = pts[i + 1];
          ctx.lineWidth = rOut * 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pNext.x, pNext.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, rOut, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lớp 2: Thân màu chính (r) + sống lưng sáng lệch nhẹ lên trên (r * 0.45)
      ctx.strokeStyle = bodyCol;
      ctx.fillStyle = bodyCol;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const r = radii[i];
        if (i < n - 1) {
          const pNext = pts[i + 1];
          ctx.lineWidth = r * 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pNext.x, pNext.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = ridgeCol;
      for (let i = 0; i < n - 1; i++) {
        const p = pts[i];
        const r = radii[i];
        ctx.beginPath();
        ctx.arc(p.x - suckerSide * r * 0.14, p.y - r * 0.34, Math.max(1.2, r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      // Lớp 3: Giác hút kem nhạt ở các đốt lẻ lệch về phía dưới/trong đốt (r * 0.36)
      ctx.fillStyle = suckerCol;
      for (let i = 1; i < n - 1; i += 2) {
        const p = pts[i];
        const r = radii[i];
        ctx.beginPath();
        ctx.arc(p.x + suckerSide * r * 0.28, p.y + r * 0.42, Math.max(1.2, r * 0.36), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    render(ctx, creature = null, assets = null) {
      if (!this.alive) return;
      const cx = Math.round(this.waterX);
      const cy = Math.round(this.waterY);
      const sx = Math.round(this.shoreX);
      const sy = Math.round(this.shoreY);

      ctx.save();

      // 1. Vùng xoáy nước đen tím (nhân theo sizeScale của Kraken Cổ Đại)
      const sc = this.sizeScale || 1;
      const sinkRatio =
        this.phase === "retreating" ? Math.max(0, this.submergeTimer / this.submergeDuration) : 1.0;
      const visualScale = sinkRatio * sc;
      const whirlR = (this.phase === "telegraph" ? 62 + Math.sin(this.animTime * 9) * 8 : 88 * sinkRatio) * sc;

      ctx.globalAlpha = 0.85 * sinkRatio;
      ctx.fillStyle = "rgba(18, 10, 38, 0.72)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, whirlR * 1.15, whirlR * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 3; r++) {
        const rot = this.animTime * (2.6 + r * 0.6) * (r % 2 === 0 ? 1 : -1);
        ctx.strokeStyle = r === 0 ? "rgba(168, 85, 247, 0.75)" : "rgba(124, 245, 255, 0.55)";
        ctx.lineWidth = r === 0 ? 3.5 : 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, whirlR * (0.55 + r * 0.25), whirlR * (0.3 + r * 0.14), 0, rot, rot + Math.PI * 1.35);
        ctx.stroke();
      }

      if (this.phase === "telegraph") {
        // Bóng xúc tu tối đen lượn dưới mặt nước nông + bọt nước sủi lên báo trước điểm Kraken sắp trồi
        const prog = Math.max(0, Math.min(1, 1 - this.telegraphTimer / Math.max(0.1, this.telegraphDuration)));
        const dxS = sx - cx;
        const dyS = sy - cy;
        const angS = Math.atan2(dyS, dxS);
        ctx.save();
        ctx.lineCap = "round";
        for (let t = 0; t < 4; t++) {
          const sp = (t - 1.5) * 0.36;
          const a = angS + sp;
          const reachLen = (68 + prog * 74 + (t % 2) * 18) * sc;
          const wave = Math.sin(this.animTime * 6.5 + t * 1.6) * 18 * sc;
          const px = -Math.sin(a);
          const py = Math.cos(a);
          const endX = cx + Math.cos(a) * reachLen + px * wave;
          const endY = cy + Math.sin(a) * reachLen * 0.72 + py * wave * 0.6;
          const midX = (cx + endX) * 0.5 + px * wave * 1.1;
          const midY = (cy + endY) * 0.5 + py * wave * 0.55;
          ctx.strokeStyle = "rgba(5, 18, 32, 0.55)";
          ctx.lineWidth = (18 + prog * 8) * sc;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 4);
          ctx.quadraticCurveTo(midX, midY, endX, endY);
          ctx.stroke();
        }
        // Bọt nước sủi lên tại vùng trồi & mép bờ nông
        for (let b = 0; b < 7; b++) {
          const ph = (this.animTime * 1.9 + b * 0.37) % 1;
          const ba = b * 0.92 + this.animTime * 0.8;
          const br = (20 + b * 9) * sc;
          const bxB = cx + Math.cos(ba) * br + dxS * 0.25 * prog;
          const byB = cy + Math.sin(ba) * br * 0.55 + dyS * 0.25 * prog - ph * 14;
          ctx.strokeStyle = `rgba(175, 245, 255, ${(0.62 * (1 - ph)).toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(Math.round(bxB), Math.round(byB), 3 + ph * 6.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Bóng đen khổng lồ đang trồi từ đáy biển + thanh đếm ngược cảnh báo
        ctx.fillStyle = `rgba(5, 18, 32, ${(0.45 + prog * 0.32).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, (48 + prog * 30) * sc, (30 + prog * 19) * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        const bw = 148;
        const bh = 8;
        const bx = cx - bw / 2;
        const by = cy - Math.round(68 * sc);
        ctx.fillStyle = "rgba(12, 8, 24, 0.92)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = "#c084fc";
        ctx.fillRect(bx, by, Math.round(bw * prog), bh);

        ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(8, 6, 18, 0.95)";
        ctx.lineWidth = 3.5;
        const warnText = `🐙 KRAKEN CỔ ĐẠI (×${sc.toFixed(2)}) ĐANG TRỒI LÊN! (${this.telegraphTimer.toFixed(1)}s)`;
        ctx.strokeText(warnText, cx, by - 7);
        ctx.fillStyle = "#ffd86b";
        ctx.fillText(warnText, cx, by - 7);
        ctx.restore();
        return;
      }

      // Trước khi quật xúc tu lên bờ (slamWindupTimer > 0): vẽ bóng xúc tu tối lượn dưới nước nông + bọt nước sủi lên tại điểm sắp đập!
      if (this.slamWindupTimer > 0) {
        const sProg = Math.max(0, Math.min(1, 1 - this.slamWindupTimer / Math.max(0.1, this.slamWindupDuration || 1.2)));
        ctx.save();
        ctx.lineCap = "round";
        const slamWave = Math.sin(this.animTime * 11) * 16 * sc;
        ctx.strokeStyle = "rgba(5, 18, 32, 0.55)";
        ctx.lineWidth = (24 + sProg * 12) * sc;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 4);
        ctx.quadraticCurveTo((cx + sx) * 0.5 + slamWave, (cy + sy) * 0.5 - 12, sx, sy + 4);
        ctx.stroke();

        ctx.fillStyle = "rgba(5, 18, 32, 0.55)";
        ctx.beginPath();
        ctx.ellipse(sx, sy + 4, (36 + sProg * 30) * sc, (18 + sProg * 15) * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let b = 0; b < 6; b++) {
          const ph = (this.animTime * 2.5 + b * 0.31) % 1;
          const ba = b * 1.05 + this.animTime * 1.4;
          const bxB = sx + Math.cos(ba) * (16 + b * 6) * sc;
          const byB = sy + Math.sin(ba) * (9 + b * 3) * sc - ph * 12;
          ctx.strokeStyle = `rgba(175, 245, 255, ${(0.65 * (1 - ph)).toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(Math.round(bxB), Math.round(byB), 2.5 + ph * 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Thân / Đầu Kraken Hybrid (sprite pixel-art RGBA + không dùng ctx.filter nặng máy trên iOS)
      const riseOffset = (1 - sinkRatio) * 58 * sc;
      const bob = Math.sin(this.animTime * 2.8) * 4;
      const bodyX = cx;
      const bodyY = cy - Math.round(26 * sc) + bob + riseOffset;
      const isSlamming = (this.slamWindupTimer || 0) > 0;
      const isImpact = (this.slamImpactTimer || 0) > 0;
      const isStunned = (this.stunTimer || 0) > 0;

      const krakenSprite = assets && typeof assets.get === "function" ? assets.get("kraken") : null;
      if (krakenSprite && krakenSprite.canvas) {
        const bobY = Math.sin(this.animTime * 2.8) * 5 * sc;
        const breath = Math.sin(this.animTime * 3.4) * 0.032;
        const scaleX = (isImpact ? 1.12 : isSlamming ? 0.93 : 1 + breath) * (this.enraged ? 1.05 : 1);
        const scaleY = (isImpact ? 0.88 : isSlamming ? 1.12 : 1 - breath) * (this.enraged ? 1.05 : 1);
        const liftY = isSlamming ? -12 * sc : isImpact ? 5 * sc : 0;
        const shakeX = isSlamming
          ? Math.sin(this.animTime * 38) * 3.2
          : isStunned
            ? Math.sin(this.animTime * 18) * 2.2
            : 0;
        const tilt = Math.sin(this.animTime * 1.9) * 0.042 + (isStunned ? 0.08 : 0);
        const drawSize = Math.round(208 * visualScale);

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(cx + shakeX, cy + 12 * visualScale + bobY + liftY + riseOffset);
        ctx.rotate(tilt);
        ctx.scale(scaleX, scaleY);

        if (this.enraged) {
          ctx.fillStyle = "rgba(220, 48, 92, 0.28)";
          ctx.beginPath();
          ctx.ellipse(0, -drawSize * 0.34, drawSize * 0.44, drawSize * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.drawImage(krakenSprite.canvas, -drawSize * 0.5, -drawSize * 0.82, drawSize, drawSize);

        if ((this.hitFlash || 0) > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(0.58, this.hitFlash * 2.6);
          ctx.drawImage(krakenSprite.canvas, -drawSize * 0.5, -drawSize * 0.82, drawSize, drawSize);
        }
        ctx.restore();
      } else {
        // Fallback đầu procedural cũ khi ảnh chưa tải (đã loại bỏ hoàn toàn ctx.filter)
        const headCol = this.hitFlash > 0 ? "#7c4aa8" : isStunned ? "#295878" : this.enraged ? "#4c1738" : "#2b104d";
        const hiCol = this.hitFlash > 0 ? "#c084fc" : isStunned ? "#5aa8c8" : this.enraged ? "#80285c" : "#5b2491";

        ctx.fillStyle = headCol;
        ctx.strokeStyle = "#16072b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(bodyX, bodyY - 12 * sc, 62 * visualScale, 54 * visualScale, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(bodyX + 66 * visualScale, bodyY + 18 * visualScale);
        ctx.ellipse(bodyX, bodyY + 18 * visualScale, 66 * visualScale, 24 * visualScale, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hiCol;
        ctx.beginPath();
        ctx.ellipse(bodyX - 14 * visualScale, bodyY - 32 * visualScale, 26 * visualScale, 16 * visualScale, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7e3bc4";
        ctx.fillRect(Math.round(bodyX - 24 * visualScale), Math.round(bodyY - 40 * visualScale), Math.round(10 * sc), Math.round(6 * sc));
        ctx.fillRect(Math.round(bodyX + 18 * visualScale), Math.round(bodyY - 28 * visualScale), Math.round(8 * sc), Math.round(6 * sc));

        const eyeLookX = creature ? Math.max(-4, Math.min(4, (creature.x - bodyX) * 0.025)) : 0;
        const eyeLookY = creature ? Math.max(-2, Math.min(3, (creature.y - bodyY) * 0.02)) : 0;
        const eyeY = bodyY - 6 * visualScale;
        for (const side of [-1, 1]) {
          const ex = bodyX + side * 24 * visualScale;
          ctx.fillStyle = "rgba(255, 214, 68, 0.35)";
          ctx.beginPath();
          ctx.arc(ex, eyeY, 14 * visualScale, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#ffe047";
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, 9.5 * visualScale, 7.5 * visualScale, side * 0.18, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#140621";
          ctx.fillRect(Math.round(ex + eyeLookX - 2 * sc), Math.round(eyeY + eyeLookY - 5 * sc), Math.round(4 * sc), Math.round(10 * sc));
        }

        ctx.strokeStyle = "rgba(196, 245, 255, 0.78)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(bodyX, bodyY + 22 * visualScale, 72 * visualScale, 23 * visualScale, 0, 0.08, Math.PI - 0.08);
        ctx.stroke();
      }

      // 3. Lớp Xúc Tu Chiến Đấu Động Học phía trước (phân đốt + giác hút đồng bộ màu)
      const tentBaseY = cy + 10 * visualScale + riseOffset;
      const tentOpts = { enraged: this.enraged };

      // 3a) 2 xúc tu sườn (trái/phải): 10 đốt uốn chữ S bằng sóng sin trễ pha + vòng bọt trắng ở gốc chạm mặt biển
      for (const side of [-1, 1]) {
        const rootX = cx + side * 72 * visualScale;
        const rootY = tentBaseY + 2 * visualScale;

        const sidePts = [];
        const segs = 10;
        for (let i = 0; i < segs; i++) {
          const u = i / (segs - 1);
          const wave = Math.sin(this.animTime * 3.8 - i * 0.48 + side * 1.4);
          const curl = u > 0.65 ? (u - 0.65) * 32 * visualScale : 0;
          const px = rootX + side * (u * 58 * visualScale - curl * 0.45) + wave * (5 + u * 16) * visualScale;
          const py = rootY - u * 74 * visualScale + Math.cos(this.animTime * 3.1 - i * 0.42 + side) * (3 + u * 8) * visualScale + curl * 0.45;
          sidePts.push({ x: px, y: py });
        }
        this.drawKinematicTentacle(ctx, sidePts, 9.5 * visualScale, { enraged: this.enraged, suckerSide: -side });

        // Vòng bọt biển trắng ôm gốc xúc tu chạm mặt nước
        ctx.save();
        ctx.strokeStyle = "rgba(220, 250, 255, 0.85)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(Math.round(rootX), Math.round(rootY + 4), 14 * visualScale, 5.5 * visualScale, 0, 0.05, Math.PI - 0.05);
        ctx.stroke();
        ctx.restore();
      }

      // 3b) 2 xúc tu chiến đấu phía trước hướng về (sx, sy) theo 3 pha: Idle / Tụ lực Đập Sóng / Vừa Đập Sóng
      const dxShore = sx - cx;
      const dyShore = sy - tentBaseY;
      const shoreLen = Math.hypot(dxShore, dyShore) || 1;
      const dirX = dxShore / shoreLen;
      const dirY = dyShore / shoreLen;
      const perpX = -dirY;
      const perpY = dirX;

      if (isSlamming) {
        const sProg = Math.max(0, Math.min(1, 1 - this.slamWindupTimer / Math.max(0.1, this.slamWindupDuration || 1.4)));
        for (const side of [-1, 1]) {
          const rootX = cx + side * 40 * visualScale;
          const rootY = tentBaseY - 1 * visualScale;
          const fPts = [];
          const segs = 11;
          const vib = Math.sin(this.animTime * 34 + side * 1.3) * 4 * sc;
          const peakX = cx + side * (50 + sProg * 14) * visualScale + vib;
          const peakY = cy - (95 + sProg * 22) * sc + riseOffset;
          for (let i = 0; i < segs; i++) {
            const u = i / (segs - 1);
            const archX = side * Math.sin(u * Math.PI) * 26 * visualScale;
            const tipCurlX = u > 0.72 ? -side * Math.pow((u - 0.72) / 0.28, 2) * 20 * visualScale : 0;
            const tipCurlY = u > 0.72 ? Math.pow((u - 0.72) / 0.28, 2) * 14 * visualScale : 0;
            const sway = Math.sin(this.animTime * 14 - i * 0.55 + side) * (2.5 + u * 5) * sc;
            fPts.push({
              x: rootX + (peakX - rootX) * u + archX + tipCurlX + sway,
              y: rootY + (peakY - rootY) * u + tipCurlY,
            });
          }
          this.drawKinematicTentacle(ctx, fPts, 10.5 * visualScale, { enraged: this.enraged, suckerSide: -side });

          // Chấm sáng cảnh báo ở đầu xúc tu đang tụ lực Đập Sóng
          const tip = fPts[fPts.length - 1];
          const glowCol = this.enraged ? "#ff5c7a" : "#7cf5ff";
          const orbR = (5.5 + Math.sin(this.animTime * 24 + side) * 2.0) * sc;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = this.enraged ? "rgba(255, 92, 122, 0.42)" : "rgba(124, 245, 255, 0.42)";
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, orbR * 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = glowCol;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, orbR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, orbR * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (isImpact) {
        const impFrac = Math.max(0, Math.min(1, this.slamImpactTimer / 0.38));
        const whipProg = 1 - impFrac;
        for (const side of [-1, 1]) {
          const rootX = cx + side * 38 * visualScale;
          const rootY = tentBaseY - 1 * visualScale;
          const targetX = sx + side * 24 * sc;
          const targetY = sy + 4;
          const fPts = [];
          const segs = 11;
          for (let i = 0; i < segs; i++) {
            const u = i / (segs - 1);
            const bow = Math.sin(u * Math.PI) * (18 * impFrac) * sc;
            const bendSide = side * Math.sin(u * Math.PI) * 18 * visualScale;
            fPts.push({
              x: rootX + (targetX - rootX) * u + bendSide,
              y: rootY + (targetY - rootY) * u - bow,
            });
          }
          this.drawKinematicTentacle(ctx, fPts, 11 * visualScale, { enraged: this.enraged, suckerSide: -side });

          // Vệt chém cong mờ theo đường vụt xuống bờ
          ctx.save();
          ctx.lineCap = "round";
          ctx.strokeStyle = this.enraged
            ? `rgba(255, 132, 168, ${(0.62 * impFrac).toFixed(2)})`
            : `rgba(160, 245, 255, ${(0.65 * impFrac).toFixed(2)})`;
          ctx.lineWidth = (10 + 8 * impFrac) * sc;
          ctx.beginPath();
          ctx.moveTo(cx + side * 42 * visualScale, cy - 68 * sc + riseOffset);
          ctx.quadraticCurveTo(
            (cx + targetX) * 0.5 + side * 38 * sc,
            (cy + targetY) * 0.5 - 46 * sc,
            targetX,
            targetY
          );
          ctx.stroke();
          ctx.restore();
        }

        // Vòng sóng nước vỡ tung tại (sx, sy)
        ctx.save();
        const splashR = (38 + whipProg * 88) * sc;
        ctx.strokeStyle = `rgba(176, 248, 255, ${(0.85 * impFrac).toFixed(2)})`;
        ctx.lineWidth = (3.5 + 2.5 * impFrac);
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, splashR, splashR * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 * impFrac).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, splashR * 0.65, splashR * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // Pha thường (idle): 2 xúc tu trước uốn lượn mềm hướng vào bờ, chóp cuộn nhẹ
        const reach = Math.min(shoreLen * 0.62, 108 * visualScale);
        for (const side of [-1, 1]) {
          const rootX = cx + side * 38 * visualScale;
          const rootY = tentBaseY + 2 * visualScale;
          const fPts = [];
          const segs = 10;
          for (let i = 0; i < segs; i++) {
            const u = i / (segs - 1);
            const sway = Math.sin(this.animTime * (isStunned ? 15 : 4.2) - i * 0.52 + side * 1.1) * (4 + u * 14) * visualScale;
            const spread = side * (12 + u * 26) * visualScale;
            const lift = -Math.sin(u * Math.PI) * 18 * visualScale;
            const curlX = u > 0.72 ? -side * Math.pow((u - 0.72) / 0.28, 2) * 14 * visualScale : 0;
            const curlY = u > 0.72 ? -Math.pow((u - 0.72) / 0.28, 2) * 10 * visualScale : 0;
            fPts.push({
              x: rootX + dirX * reach * u + perpX * (spread + sway) + curlX,
              y: rootY + dirY * reach * u + perpY * (spread * 0.55 + sway * 0.6) + lift + curlY,
            });
          }
          this.drawKinematicTentacle(ctx, fPts, 9.8 * visualScale, { enraged: this.enraged, suckerSide: -side });
        }
      }

      // 3c) Xúc tu Quấn Sói (11 đốt từ (cx, cy + 6) tới thân Sói + 2 vòng xoắn ốc siết ngang co bóp)
      if (this.grabActive && creature && creature.alive) {
        const startX = cx;
        const startY = cy + 6 + riseOffset;
        const endX = creature.x;
        const endY = creature.y - 26;
        const gPts = [];
        const segs = 11;
        for (let i = 0; i < segs; i++) {
          const u = i / (segs - 1);
          const wave = Math.sin(this.animTime * 6.5 - i * 0.55) * Math.sin(u * Math.PI) * 16 * sc;
          const archY = -Math.sin(u * Math.PI) * 24 * sc;
          gPts.push({
            x: startX + (endX - startX) * u + wave,
            y: startY + (endY - startY) * u + archY,
          });
        }
        this.drawKinematicTentacle(ctx, gPts, 10.5 * visualScale, tentOpts);

        // 2 vòng xoắn ốc siết ngang thân Sói co bóp theo Math.sin(animTime * 8)
        const squeeze = 1 + Math.sin(this.animTime * 8) * 0.09;
        const coilRx = 26 * squeeze;
        const coilRy = 9 * squeeze;
        ctx.save();
        ctx.lineCap = "round";
        for (let band = 0; band < 2; band++) {
          const byCoil = endY + (band === 0 ? -7 : 7);
          const tiltCoil = band === 0 ? 0.16 : -0.14;
          ctx.strokeStyle = this.enraged ? "#1a0818" : "#091826";
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.ellipse(endX, byCoil, coilRx, coilRy, tiltCoil, Math.PI, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = this.enraged ? "#5c1f48" : "#175066";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.ellipse(endX, byCoil, coilRx, coilRy, tiltCoil, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Thanh HP Kraken, vòng cảnh báo Đập Sóng & nhãn cứu Sói khi đang quấn
      if (this.phase === "active") {
        const bw = 152;
        const bh = 9;
        const bx = bodyX - bw / 2;
        const by = bodyY - Math.round((krakenSprite && krakenSprite.canvas ? 116 : 76) * sc);

        if (this.slamWindupTimer > 0) {
          const prog = Math.max(0, Math.min(1, 1 - this.slamWindupTimer / Math.max(0.1, this.slamWindupDuration)));
          const pulseR = (115 + prog * 45 + Math.sin(this.animTime * 20) * 6) * this.getReachMult();
          ctx.fillStyle = `rgba(255, 52, 82, ${0.14 + prog * 0.22})`;
          ctx.beginPath();
          ctx.ellipse(sx, sy, pulseR, pulseR * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#ff476e";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(sx, sy, pulseR, pulseR * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(8, 6, 18, 0.95)";
          ctx.lineWidth = 3.5;
          const slamHint = `⚠ KRAKEN GỒNG ĐẬP SÓNG (${this.slamWindupTimer.toFixed(1)}s) · ⚡ Sét để ngắt!`;
          const slamHintY = Math.min(sy - 58, by - 26);
          ctx.strokeText(slamHint, sx, slamHintY);
          ctx.fillStyle = "#ffe066";
          ctx.fillText(slamHint, sx, slamHintY);
        }

        ctx.fillStyle = "rgba(10, 8, 22, 0.92)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.stunTimer > 0 ? "#7cf5ff" : this.enraged ? "#ff476e" : "#c084fc";
        ctx.fillRect(bx, by, Math.round(bw * Math.max(0, this.hp / this.maxHp)), bh);

        ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(8, 6, 18, 0.95)";
        ctx.lineWidth = 3;
        const scaleTag = `×${sc.toFixed(2)}`;
        const title =
          this.stunTimer > 0
            ? `⚡ KRAKEN CHOÁNG (${scaleTag}) (${this.hp}/${this.maxHp})`
            : this.enraged
              ? `🔥 KRAKEN CUỒNG NỘ (${scaleTag}) (${this.hp}/${this.maxHp})`
              : `🐙 KRAKEN CỔ ĐẠI (${scaleTag}) (${this.hp}/${this.maxHp})`;
        ctx.strokeText(title, bodyX, by - 6);
        ctx.fillStyle = this.enraged ? "#ffb8c8" : "#f3d5ff";
        ctx.fillText(title, bodyX, by - 6);

        if (this.grabActive && creature) {
          const hint = `🐙 ĐANG QUẤN SÓI (${this.grabTimer.toFixed(1)}s) · ✋ Nhấc Sói | ⚡ Sét | 🛡 Khiên!`;
          ctx.strokeText(hint, Math.round(creature.x), Math.round(creature.y - (creature.drawHeight || 64) - 34));
          ctx.fillStyle = "#ffe880";
          ctx.fillText(hint, Math.round(creature.x), Math.round(creature.y - (creature.drawHeight || 64) - 34));
        }
      }

      ctx.restore();
    }

    /** Vẽ lớp xúc tu siết đè lên thân Sói sau drawList để tạo cảm giác quấn chặt thực sự (đồng bộ màu Hybrid) */
    renderGrabOverlay(ctx, creature) {
      if (!this.alive || !this.grabActive || !creature) return;
      const wx = Math.round(creature.x);
      const wy = Math.round(creature.y - 26);
      const squeeze = 1 + Math.sin(this.animTime * 8) * 0.09;
      const coilRx = 26 * squeeze;
      const coilRy = 9 * squeeze;
      const outlineCol = this.enraged ? "#1a0818" : "#091826";
      const bodyCol = this.enraged ? "#5c1f48" : "#175066";
      const ridgeCol = this.enraged ? "#a8386b" : "#2e8fa3";
      const suckerCol = this.enraged ? "#f2c2d4" : "#bcdad2";
      ctx.save();
      ctx.lineCap = "round";
      for (let band = 0; band < 2; band++) {
        const yOff = wy + (band === 0 ? -7 : 7);
        const tilt = band === 0 ? 0.16 : -0.14;
        ctx.strokeStyle = outlineCol;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.ellipse(wx, yOff, coilRx, coilRy, tilt, 0.12, Math.PI - 0.12);
        ctx.stroke();

        ctx.strokeStyle = bodyCol;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(wx, yOff, coilRx, coilRy, tilt, 0.12, Math.PI - 0.12);
        ctx.stroke();

        ctx.strokeStyle = ridgeCol;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(wx, yOff - 1.5, coilRx * 0.92, coilRy * 0.85, tilt, 0.25, Math.PI - 0.25);
        ctx.stroke();

        ctx.fillStyle = suckerCol;
        ctx.beginPath();
        ctx.arc(wx - 10, yOff + 6, 2.5, 0, Math.PI * 2);
        ctx.arc(wx + 8, yOff + 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.ENEMY_DEFS = ENEMY_DEFS;
  global.BW2.WAVE_MODIFIERS = WAVE_MODIFIERS;
  global.BW2.ENDLESS_CHALLENGES = ENDLESS_CHALLENGES;
  global.BW2.MILESTONE_BOSSES = MILESTONE_BOSSES;
  global.BW2.ENEMY_ASSET_KEYS = ENEMY_ASSET_KEYS;
  global.BW2.getMilestoneBossForWave = getMilestoneBossForWave;
  global.BW2.RIVAL_BEAST_KINDS = RIVAL_BEAST_KINDS;
  global.BW2.RIVAL_BEAST_META = RIVAL_BEAST_META;
  global.BW2.createEnemySprites = createEnemySprites;
  global.BW2.Enemy = Enemy;
  global.BW2.MilitiaUnit = MilitiaUnit;
  global.BW2.Projectile = Projectile;
  global.BW2.WaveManager = WaveManager;
  global.BW2.FishSchool = FishSchool;
  global.BW2.KrakenBoss = KrakenBoss;
})(window);

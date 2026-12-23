/**
 * js/village.js
 * Hệ thống Quản lý Làng mạc, Đế chế, Công trình & Đền thờ Trung tâm (Black & White 2):
 * - Tài nguyên: Dân số (Pop/MaxPop), Gỗ (Wood), Lương thực (Grain), Niềm tin (Mana), Độ tráng lệ (Impressiveness).
 * - Đền thờ trung tâm (TownAltar) ở giữa đảo làm nơi nộp tài nguyên và cầu nguyện sinh Mana.
 * - Các công trình xây dựng từ Bản thiết kế (Blueprint):
 *     + Nhà dân (house): tốn Gỗ -> tăng dân số tối đa
 *     + Kho lương thực (granary): tốn Gỗ -> tăng tốc độ & sản lượng thu hoạch lúa
 *     + Tượng Thần / Kỳ quan (wonder): tốn Gỗ + Mana -> tăng mạnh Độ tráng lệ & mở rộng Vòng ảnh hưởng
 * - Biểu tượng nghề nghiệp Pixel Art cho 4 loại Tín đồ/Thợ (Disciples): Rìu, Bông lúa, Ngôi sao, Búa.
 */
(function (global) {
  "use strict";

  const { createOffscreen } = global.BW2;

  const SPELL_COSTS = {
    rain: 15,
    lightning: 25,
    shield: 20,
    meteor: 35,
  };

  const MAX_TOTAL_POP = 45;
  // Bước 3: Gỡ giới hạn cứng cho 7 công trình cơ bản (giới hạn tự nhiên bằng Vòng Ảnh Hưởng & chi phí lũy tiến +18%), chỉ giữ Tượng Thần duy nhất (1)
  const BUILDING_LIMITS = {
    house: 99,
    granary: 99,
    dock: 99,
    tower: 99,
    shrine: 99,
    market: 99,
    school: 99,
    wonder: 1,
  };

  const BUILDING_DEFS = {
    house: {
      type: "house",
      name: "Nhà Dân",
      woodCost: 40,
      stoneCost: 0,
      manaCost: 0,
      popBonus: 4,
      impressiveness: 18,
      w: 90,
      h: 80, // = 5x người dân (16px)
      solidRadius: 34,
      buildSteps: 5,
      maxHp: 145,
    },
    granary: {
      type: "granary",
      name: "Kho Lương Thực",
      woodCost: 55,
      stoneCost: 15,
      manaCost: 0,
      popBonus: 0,
      impressiveness: 30,
      w: 90,
      h: 80, // = 5x người dân (16px)
      solidRadius: 35,
      buildSteps: 6,
      maxHp: 130,
    },
    tower: {
      type: "tower",
      name: "Hải Đăng",
      woodCost: 45,
      stoneCost: 25,
      manaCost: 0,
      popBonus: 0,
      impressiveness: 32,
      w: 66,
      h: 92,
      solidRadius: 28,
      buildSteps: 6,
      maxHp: 210,
      range: 275,
      damage: 16,
      fireRate: 1.1,
    },
    shrine: {
      type: "shrine",
      name: "Đài Thần",
      woodCost: 35,
      stoneCost: 45,
      manaCost: 25,
      popBonus: 0,
      impressiveness: 55,
      w: 78,
      h: 96,
      solidRadius: 32,
      buildSteps: 7,
      maxHp: 240,
      hpBonus: 60,
      atkBonus: 12,
      healRange: 220,
    },
    wonder: {
      type: "wonder",
      name: "Tượng Thần / Kỳ Quan",
      woodCost: 90,
      stoneCost: 50,
      manaCost: 60,
      popBonus: 2,
      impressiveness: 140,
      w: 114,
      h: 144, // = 9x người dân
      solidRadius: 40,
      buildSteps: 8,
      maxHp: 360,
    },
    market: {
      type: "market",
      name: "Chợ Giao Thương",
      woodCost: 60,
      stoneCost: 25,
      manaCost: 0,
      popBonus: 0,
      impressiveness: 42,
      w: 94,
      h: 88,
      solidRadius: 36,
      buildSteps: 6,
      maxHp: 155,
    },
    school: {
      type: "school",
      name: "Trường Học",
      woodCost: 55,
      stoneCost: 35,
      manaCost: 15,
      popBonus: 0,
      impressiveness: 48,
      w: 88,
      h: 92,
      solidRadius: 35,
      buildSteps: 6,
      maxHp: 160,
    },
    dock: {
      type: "dock",
      name: "Bến Thuyền Đánh Cá",
      woodCost: 50,
      stoneCost: 15,
      manaCost: 0,
      popBonus: 0,
      impressiveness: 34,
      w: 96,
      h: 82,
      solidRadius: 34,
      buildSteps: 5,
      maxHp: 180,
      coastalOnly: true,
    },
  };

  const PROFESSION_INFO = {
    lumberjack: { label: "Thợ Chặt Gỗ", color: "#d9a466" },
    miner: { label: "Thợ Mỏ", color: "#b8dcf5" },
    farmer: { label: "Nông Dân", color: "#ffe27a" },
    fisher: { label: "Ngư Dân", color: "#68e8d8" },
    worshipper: { label: "Tín Đồ Cầu Nguyện", color: "#7cf5ff" },
    builder: { label: "Thợ Xây", color: "#9ef5c8" },
  };

  function makeSprite(w, h, drawFn) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return { canvas: c, width: w, height: h };
  }

  /* ==========================================================================
   * 1. BỘ SPRITE PIXEL ART: ĐỀN THỜ, 3 CÔNG TRÌNH & 4 ICON NGHỀ NGHIỆP
   * ========================================================================== */
  function createVillageSprites() {
    const s = {};

    // Đền thờ Trung tâm (Altar / Town Center — 64x54 -> vẽ 128x108)
    s.altar = makeSprite(64, 54, (ctx) => {
      // Bậc tam cấp đá cẩm thạch
      ctx.fillStyle = "#546066";
      ctx.fillRect(6, 42, 52, 9);
      ctx.fillStyle = "#7a888f";
      ctx.fillRect(8, 39, 48, 6);
      ctx.fillStyle = "#9aa8af";
      ctx.fillRect(11, 36, 42, 4);

      // 4 cột đá thần điện
      [13, 23, 37, 47].forEach((cx) => {
        ctx.fillStyle = "#69777d";
        ctx.fillRect(cx, 17, 4, 20);
        ctx.fillStyle = "#adbcc2";
        ctx.fillRect(cx, 17, 2, 19);
        ctx.fillStyle = "#d8b464";
        ctx.fillRect(cx - 1, 16, 6, 2);
      });

      // Bệ thờ trung tâm & tinh thể Niềm tin
      ctx.fillStyle = "#4d595e";
      ctx.fillRect(26, 27, 12, 10);
      ctx.fillStyle = "#d9b45b";
      ctx.fillRect(28, 25, 8, 3);
      ctx.fillStyle = "#72e8f7";
      ctx.fillRect(30, 19, 4, 6);
      ctx.fillStyle = "#d9fbff";
      ctx.fillRect(31, 20, 2, 3);

      // Mái đền tam giác cổ điển viền vàng
      for (let r = 0; r < 12; r++) {
        const inset = Math.max(0, 11 - r) * 2;
        ctx.fillStyle = r % 2 === 0 ? "#8a999e" : "#a9b8bd";
        ctx.fillRect(7 + inset, 5 + r, 50 - inset * 2, 1);
      }
      ctx.fillStyle = "#c9a04c";
      ctx.fillRect(6, 15, 52, 2);
      ctx.fillStyle = "#ffe596";
      ctx.fillRect(30, 2, 4, 4);
    });

    // Khung đang xây chung (56x50)
    s.scaffold = makeSprite(56, 50, (ctx) => {
      ctx.fillStyle = "#565e61";
      ctx.fillRect(8, 39, 40, 7);
      ctx.fillStyle = "#768185";
      ctx.fillRect(9, 39, 38, 2);
      ctx.fillStyle = "#634229";
      ctx.fillRect(10, 18, 4, 22);
      ctx.fillRect(42, 18, 4, 22);
      ctx.fillRect(26, 20, 4, 20);
      ctx.fillStyle = "#8a5f3b";
      ctx.fillRect(10, 19, 36, 3);
      ctx.fillRect(10, 30, 36, 3);
      ctx.fillStyle = "#bd8a57";
      ctx.fillRect(14, 34, 10, 4);
    });

    // 1. Nhà dân hoàn thiện (56x50)
    s.house = makeSprite(56, 50, (ctx) => {
      ctx.fillStyle = "#4d5558";
      ctx.fillRect(8, 40, 40, 6);
      ctx.fillStyle = "#747f83";
      ctx.fillRect(22, 43, 12, 4);
      ctx.fillStyle = "#d1be9b";
      ctx.fillRect(10, 22, 36, 19);
      ctx.fillStyle = "#b5a07d";
      ctx.fillRect(10, 35, 36, 6);
      ctx.fillStyle = "#4d321f";
      ctx.fillRect(10, 22, 3, 19);
      ctx.fillRect(43, 22, 3, 19);
      ctx.fillRect(10, 22, 36, 2);
      ctx.fillRect(10, 39, 36, 2);
      ctx.fillStyle = "#362114";
      ctx.fillRect(23, 29, 10, 12);
      ctx.fillStyle = "#6b452a";
      ctx.fillRect(24, 30, 8, 11);
      ctx.fillStyle = "#e8c46b";
      ctx.fillRect(30, 35, 1, 2);
      [13, 37].forEach((wx) => {
        ctx.fillStyle = "#362114";
        ctx.fillRect(wx, 26, 6, 7);
        ctx.fillStyle = "#f7c454";
        ctx.fillRect(wx + 1, 27, 4, 5);
        ctx.fillStyle = "#fff0a8";
        ctx.fillRect(wx + 1, 27, 2, 2);
      });
      ctx.fillStyle = "#525a5e";
      ctx.fillRect(37, 5, 7, 14);
      for (let r = 0; r < 17; r++) {
        const inset = Math.max(0, 15 - r);
        ctx.fillStyle = r % 3 === 0 ? "#7a3f29" : r % 3 === 1 ? "#995135" : "#8c482e";
        ctx.fillRect(3 + inset, 6 + r, 50 - inset * 2, 1);
      }
      ctx.fillStyle = "#4d271a";
      ctx.fillRect(3, 22, 50, 2);
    });

    // 2. Kho lương thực hoàn thiện (56x50)
    s.granary = makeSprite(56, 50, (ctx) => {
      // Móng đá rộng
      ctx.fillStyle = "#52595c";
      ctx.fillRect(6, 39, 44, 7);
      // Thân kho bằng gỗ ván ngang ấm
      ctx.fillStyle = "#8a5e36";
      ctx.fillRect(9, 21, 38, 19);
      ctx.fillStyle = "#704927";
      for (let y = 24; y < 40; y += 4) ctx.fillRect(9, y, 38, 1);
      // Đai sắt & trụ gỗ
      ctx.fillStyle = "#452c18";
      ctx.fillRect(9, 21, 3, 19);
      ctx.fillRect(44, 21, 3, 19);
      // Cửa kho rộng chứa đầy lúa vàng
      ctx.fillStyle = "#2e1c0f";
      ctx.fillRect(19, 27, 18, 13);
      ctx.fillStyle = "#e0b342";
      ctx.fillRect(21, 32, 14, 8);
      ctx.fillStyle = "#ffe580";
      ctx.fillRect(23, 30, 10, 5);
      // Bao tải ngũ cốc bên ngoài
      ctx.fillStyle = "#c9a86b";
      ctx.fillRect(11, 35, 6, 5);
      ctx.fillRect(39, 35, 6, 5);
      // Mái rơm vàng vòm cong đặc trưng của Kho lúa
      for (let r = 0; r < 15; r++) {
        const inset = Math.floor(Math.pow(Math.max(0, 13 - r), 1.08));
        ctx.fillStyle = r % 3 === 0 ? "#c49435" : "#dfb24b";
        ctx.fillRect(4 + inset, 7 + r, 48 - inset * 2, 1);
      }
      ctx.fillStyle = "#8c6420";
      ctx.fillRect(4, 21, 48, 2);
    });

    // 3. Tượng Thần / Kỳ quan hoàn thiện (52x66 -> vẽ 104x132)
    s.wonder = makeSprite(52, 66, (ctx) => {
      // Đế đá bậc thang tráng lệ
      ctx.fillStyle = "#485257";
      ctx.fillRect(5, 56, 42, 8);
      ctx.fillStyle = "#6c7a80";
      ctx.fillRect(9, 50, 34, 7);
      ctx.fillStyle = "#91a1a8";
      ctx.fillRect(13, 45, 26, 6);
      // Viền vàng đế kỳ quan
      ctx.fillStyle = "#dfb555";
      ctx.fillRect(13, 45, 26, 2);

      // Thân tháp tượng đá cẩm thạch khắc vàng
      ctx.fillStyle = "#7a888f";
      ctx.fillRect(18, 20, 16, 25);
      ctx.fillStyle = "#b0bfc7";
      ctx.fillRect(19, 20, 8, 25);
      // Đôi cánh / vòm vàng hai bên
      ctx.fillStyle = "#c79a3c";
      ctx.fillRect(12, 24, 6, 16);
      ctx.fillRect(34, 24, 6, 16);
      ctx.fillStyle = "#f2cf6b";
      ctx.fillRect(13, 25, 3, 13);
      ctx.fillRect(36, 25, 3, 13);

      // Đầu tượng Sói vàng uy nghi trên đỉnh
      ctx.fillStyle = "#d9ad48";
      ctx.fillRect(19, 10, 14, 11);
      ctx.fillStyle = "#ffe282";
      ctx.fillRect(20, 6, 3, 5); // tai trái
      ctx.fillRect(29, 6, 3, 5); // tai phải
      ctx.fillRect(21, 11, 10, 8);
      // Mắt tinh thể sáng rực
      ctx.fillStyle = "#72f5ff";
      ctx.fillRect(22, 14, 2, 2);
      ctx.fillRect(28, 14, 2, 2);
      // Hào quang vương miện đỉnh kỳ quan
      ctx.fillStyle = "#fff4bd";
      ctx.fillRect(24, 2, 4, 4);
    });

    // 4. Tháp Canh phòng thủ (33x46 -> vẽ 66x92)
    s.tower = makeSprite(33, 46, (ctx) => {
      // Móng đá kiên cố
      ctx.fillStyle = "#3f4a50";
      ctx.fillRect(5, 39, 23, 6);
      ctx.fillStyle = "#5c6b73";
      ctx.fillRect(6, 36, 21, 5);
      // Thân tháp đá hẹp dần
      ctx.fillStyle = "#6c7c85";
      ctx.fillRect(9, 17, 15, 20);
      ctx.fillStyle = "#8a9ca6";
      ctx.fillRect(10, 17, 7, 20);
      // Vân gạch đá ngang
      ctx.fillStyle = "#4c5961";
      for (let y = 21; y < 37; y += 4) {
        ctx.fillRect(9, y, 15, 1);
      }
      // Lỗ châu mai & cửa gỗ nhỏ
      ctx.fillStyle = "#1c2429";
      ctx.fillRect(15, 22, 3, 6);
      ctx.fillRect(14, 34, 5, 6);
      ctx.fillStyle = "#6e482b";
      ctx.fillRect(15, 35, 3, 5);
      // Sàn gỗ chòi canh trên cao
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(5, 15, 23, 4);
      ctx.fillStyle = "#8c5c36";
      ctx.fillRect(6, 13, 21, 3);
      // Răng cưa pháo đài đá
      ctx.fillStyle = "#7a8c96";
      ctx.fillRect(5, 9, 4, 5);
      ctx.fillRect(11, 9, 4, 5);
      ctx.fillRect(18, 9, 4, 5);
      ctx.fillRect(24, 9, 4, 5);
      ctx.fillStyle = "#a8bac4";
      ctx.fillRect(5, 9, 4, 1);
      ctx.fillRect(11, 9, 4, 1);
      ctx.fillRect(18, 9, 4, 1);
      ctx.fillRect(24, 9, 4, 1);
      // Cột đèn tín hiệu / nỏ ánh sáng trên đỉnh tháp
      ctx.fillStyle = "#4d301b";
      ctx.fillRect(15, 4, 3, 9);
      ctx.fillStyle = "#e0b34c";
      ctx.fillRect(13, 4, 7, 2);
      ctx.fillStyle = "#7cf5ff";
      ctx.fillRect(15, 1, 3, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(16, 2, 1, 2);
    });

    // 5. Đài Chiến Thần bổ trợ Sói Thần (39x48 -> vẽ 78x96)
    s.shrine = makeSprite(39, 48, (ctx) => {
      // Bệ đá bậc thang uy nghiêm viền đồng
      ctx.fillStyle = "#3c464d";
      ctx.fillRect(3, 40, 33, 7);
      ctx.fillStyle = "#5c6a73";
      ctx.fillRect(6, 36, 27, 6);
      ctx.fillStyle = "#81929c";
      ctx.fillRect(9, 32, 21, 5);
      ctx.fillStyle = "#d9ad48";
      ctx.fillRect(9, 32, 21, 2);

      // Hai trụ đá khắc cổ ngữ hai bên
      [8, 26].forEach((px) => {
        ctx.fillStyle = "#54626b";
        ctx.fillRect(px, 14, 5, 19);
        ctx.fillStyle = "#8a9ba6";
        ctx.fillRect(px, 14, 2, 18);
        ctx.fillStyle = "#d9ad48";
        ctx.fillRect(px - 1, 12, 7, 3);
        ctx.fillStyle = "#7cf5ff";
        ctx.fillRect(px + 2, 18, 1, 9);
      });

      // Vòm đồng kết nối đỉnh Đài
      ctx.fillStyle = "#9c752b";
      ctx.fillRect(7, 10, 25, 3);
      ctx.fillStyle = "#f0c965";
      ctx.fillRect(11, 7, 17, 4);
      ctx.fillStyle = "#ffe89e";
      ctx.fillRect(16, 4, 7, 4);

      // Bệ thờ chiến hồn ở giữa
      ctx.fillStyle = "#48545c";
      ctx.fillRect(15, 25, 9, 8);
      ctx.fillStyle = "#e0b551";
      ctx.fillRect(16, 24, 7, 2);
      // Cờ chiến đỏ-vàng rủ hai bên trụ
      ctx.fillStyle = "#b83c28";
      ctx.fillRect(5, 15, 3, 12);
      ctx.fillRect(31, 15, 3, 12);
      ctx.fillStyle = "#f0c85b";
      ctx.fillRect(5, 25, 3, 2);
      ctx.fillRect(31, 25, 3, 2);
    });

    // 6. Chợ Giao Thương (56x52 -> tạo Kim Cương & trao đổi hàng hóa)
    s.market = makeSprite(56, 52, (ctx) => {
      ctx.fillStyle = "#4d5558";
      ctx.fillRect(6, 42, 44, 7);
      ctx.fillStyle = "#c9b58e";
      ctx.fillRect(9, 24, 38, 19);
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(9, 24, 3, 19);
      ctx.fillRect(44, 24, 3, 19);
      // Mái bạt kẻ sọc đỏ-vàng đặc trưng khu chợ
      for (let x = 6; x < 50; x += 6) {
        ctx.fillStyle = (x / 6) % 2 === 0 ? "#b83b2c" : "#f0d388";
        ctx.fillRect(x, 14, 6, 10);
      }
      ctx.fillStyle = "#6e271d";
      ctx.fillRect(6, 23, 44, 2);
      // Sạp hàng & đá quý
      ctx.fillStyle = "#7a4e2a";
      ctx.fillRect(14, 32, 28, 8);
      ctx.fillStyle = "#7cf5ff";
      ctx.fillRect(18, 30, 5, 4);
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(26, 30, 5, 4);
      ctx.fillStyle = "#ff8fb8";
      ctx.fillRect(34, 30, 5, 4);
    });

    // 7. Trường Học (54x56 -> tăng tốc độ dân & tốc độ học phép Sói Thần)
    s.school = makeSprite(54, 56, (ctx) => {
      ctx.fillStyle = "#485258";
      ctx.fillRect(6, 46, 42, 7);
      ctx.fillStyle = "#d9c9a8";
      ctx.fillRect(9, 24, 36, 23);
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(9, 24, 3, 23);
      ctx.fillRect(42, 24, 3, 23);
      // Cửa vòm & cửa sổ sáng đèn
      ctx.fillStyle = "#4a2e1a";
      ctx.fillRect(22, 33, 10, 14);
      [13, 35].forEach((wx) => {
        ctx.fillStyle = "#362114";
        ctx.fillRect(wx, 29, 6, 7);
        ctx.fillStyle = "#8ceeff";
        ctx.fillRect(wx + 1, 30, 4, 5);
      });
      // Mái ngói xanh lam học viện + tháp chuông
      for (let r = 0; r < 14; r++) {
        const inset = Math.max(0, 12 - r);
        ctx.fillStyle = r % 2 === 0 ? "#2c5b7a" : "#3a7396";
        ctx.fillRect(4 + inset, 11 + r, 46 - inset * 2, 1);
      }
      ctx.fillStyle = "#6c7c85";
      ctx.fillRect(22, 4, 10, 10);
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(25, 7, 4, 5);
    });

    // 8. Bến Thuyền Đánh Cá (60x52 -> đặt ven bãi cát, cầu gỗ cọc tre + chòi lưới + thuyền buồm)
    s.dock = makeSprite(60, 52, (ctx) => {
      // Bọt sóng & mặt nước nông dưới cọc cầu gỗ
      ctx.fillStyle = "#2b7fa3";
      ctx.fillRect(26, 36, 32, 13);
      ctx.fillStyle = "#5fc7de";
      ctx.fillRect(28, 38, 28, 4);
      ctx.fillStyle = "#d9fbff";
      ctx.fillRect(30, 44, 10, 2);
      ctx.fillRect(46, 46, 8, 2);
      // Cọc gỗ cắm xuống cát & nước
      ctx.fillStyle = "#4d3019";
      [8, 18, 28, 38, 48].forEach((px) => {
        ctx.fillRect(px, 34, 4, 14);
      });
      // Mặt sàn cầu tàu gỗ vươn ra biển
      ctx.fillStyle = "#6b4322";
      ctx.fillRect(6, 30, 48, 6);
      ctx.fillStyle = "#9e6b3b";
      ctx.fillRect(7, 30, 46, 3);
      ctx.fillStyle = "#543318";
      for (let x = 10; x < 52; x += 6) {
        ctx.fillRect(x, 30, 1, 6);
      }
      // Chòi lưới cá trên bãi cát bên trái
      ctx.fillStyle = "#59371d";
      ctx.fillRect(8, 17, 19, 14);
      ctx.fillStyle = "#8a5a32";
      ctx.fillRect(10, 18, 15, 12);
      ctx.fillStyle = "#362011";
      ctx.fillRect(15, 22, 6, 8);
      // Mái tranh ấm áp
      ctx.fillStyle = "#c99a3e";
      ctx.fillRect(5, 13, 25, 5);
      ctx.fillStyle = "#e8c468";
      ctx.fillRect(7, 10, 21, 4);
      ctx.fillStyle = "#f7df94";
      ctx.fillRect(10, 8, 15, 2);
      // Đèn bão treo trước cầu tàu
      ctx.fillStyle = "#402814";
      ctx.fillRect(29, 18, 2, 12);
      ctx.fillStyle = "#ffe57a";
      ctx.fillRect(28, 20, 4, 4);
      // Thuyền gỗ buồm trắng neo cạnh cầu tàu
      ctx.fillStyle = "#6e3d1e";
      ctx.fillRect(36, 26, 18, 5);
      ctx.fillStyle = "#9c5c2e";
      ctx.fillRect(38, 25, 14, 3);
      ctx.fillStyle = "#4a2c16";
      ctx.fillRect(44, 12, 2, 14);
      ctx.fillStyle = "#f5efe0";
      ctx.fillRect(46, 13, 8, 9);
      ctx.fillStyle = "#d94b38";
      ctx.fillRect(46, 12, 6, 2);
    });

    // Biểu tượng nghề nghiệp Pixel Art 10x10 (vẽ trên đầu dân làng)
    // 1) Rìu - Thợ chặt gỗ
    s.icon_lumberjack = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#9c6738";
      ctx.fillRect(4, 2, 2, 7);
      ctx.fillStyle = "#cfdbe0";
      ctx.fillRect(5, 1, 4, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(7, 2, 2, 2);
    });

    // 2) Bông lúa - Nông dân
    s.icon_farmer = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#a37b29";
      ctx.fillRect(4, 5, 2, 4);
      ctx.fillStyle = "#ffd95c";
      ctx.fillRect(3, 2, 4, 4);
      ctx.fillRect(4, 1, 2, 2);
      ctx.fillStyle = "#fff6b8";
      ctx.fillRect(4, 2, 2, 2);
    });

    // 3) Ngôi sao niềm tin - Tín đồ cầu nguyện
    s.icon_worshipper = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#72e8f7";
      ctx.fillRect(4, 1, 2, 8);
      ctx.fillRect(1, 4, 8, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(3, 3, 4, 4);
    });

    // 4) Búa gỗ - Thợ xây
    s.icon_builder = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#a6713d";
      ctx.fillRect(4, 4, 2, 5);
      ctx.fillStyle = "#b8c7cc";
      ctx.fillRect(1, 1, 8, 3);
      ctx.fillStyle = "#eef6f8";
      ctx.fillRect(2, 1, 5, 1);
    });

    // 5) Cuốc chim - Thợ Mỏ (Khai thác Đá & Quặng)
    s.icon_miner = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#9c6738";
      ctx.fillRect(4, 3, 2, 6);
      ctx.fillStyle = "#9ec4de";
      ctx.fillRect(2, 1, 6, 2);
      ctx.fillRect(1, 2, 2, 2);
      ctx.fillRect(7, 2, 2, 2);
      ctx.fillStyle = "#e6f6ff";
      ctx.fillRect(3, 1, 4, 1);
    });

    // 6) Cá biển bạc - Ngư Dân (Đánh bắt ven bờ & Bến Thuyền)
    s.icon_fisher = makeSprite(10, 10, (ctx) => {
      ctx.fillStyle = "#5ee3f5";
      ctx.fillRect(2, 3, 5, 4);
      ctx.fillRect(7, 4, 2, 2);
      ctx.fillStyle = "#a8f7ff";
      ctx.fillRect(3, 4, 3, 2);
      ctx.fillStyle = "#0e3b4e";
      ctx.fillRect(3, 4, 1, 1);
      ctx.fillStyle = "#3bb8d6";
      ctx.fillRect(1, 3, 1, 1);
      ctx.fillRect(1, 6, 1, 1);
    });

    return s;
  }

  /* ==========================================================================
   * 2. ĐỀN THỜ TRUNG TÂM (TOWN ALTAR)
   * ========================================================================== */
  class TownAltar {
    constructor(x, y, sprites) {
      this.x = x;
      this.y = y;
      this.w = 132;
      this.h = 112;
      this.solidRadius = 46;
      this.sprites = sprites;
      this.baseMaxHp = 600;
      this.maxHp = 600;
      this.hp = 600;
      this.hitFlash = 0;
      this.shakeTimer = 0;
    }

    syncMaxHp(buildings = []) {
      let bonus = 0;
      for (const b of buildings) {
        if (!b || !b.alive || !b.built) continue;
        const lv = Math.max(1, Math.floor(b.level || 1));
        if (b.type === "shrine") bonus += 60 * lv;
        else if (b.type === "wonder") bonus += 120 * lv;
      }
      const nextMax = this.baseMaxHp + bonus;
      if (nextMax > this.maxHp) {
        this.hp = Math.min(nextMax, this.hp + (nextMax - this.maxHp));
      }
      this.maxHp = nextMax;
      this.hp = Math.max(0, Math.min(this.maxHp, this.hp));
    }

    takeDamage(amount, particles = null, sfx = null) {
      const festMult = this.festivalHolyShield ? 0.75 : 1.0;
      const dmg = Math.max(1, Math.round((Number(amount) || 0) * festMult));
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 0.25;
      this.shakeTimer = 0.22;
      if (sfx) sfx.hit(true);
      if (particles) {
        particles.spawnText(this.x, this.y - 108, `-${dmg} HP Đền Thờ`, "#ff6659", 20);
      }
      return this.hp <= 0;
    }

    repair(amount, particles = null) {
      if (this.hp >= this.maxHp || amount <= 0) return 0;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      const gained = Math.round(this.hp - before);
      if (gained >= 10 && particles) {
        particles.spawnText(this.x, this.y - 106, `+${gained} HP Đền Thờ`, "#8ef7c8", 18);
      }
      return gained;
    }

    getSortY() {
      return this.y;
    }

    render(ctx, time, isEvil, assets = null, sunState = null, evilRatio = 0, alignment = null) {
      const shDx = sunState ? sunState.shadowDx : 14;
      const shDy = sunState ? sunState.shadowDy : 5;
      const shAlpha = sunState ? sunState.shadowAlpha : 0.34;
      const nightF = sunState ? sunState.nightFactor : 0;
      const alignVal = Number.isFinite(alignment) ? alignment : (isEvil ? -Math.max(50, evilRatio * 100) : (1 - evilRatio) * 35);

      ctx.save();
      // Bóng đổ đồng bộ theo hướng nắng
      ctx.fillStyle = `rgba(8, 16, 18, ${shAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(Math.round(this.x + shDx * 0.65), Math.round(this.y - 2 + shDy * 0.45), 68, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const goodHi = assets && assets.get("island_altar");
      const evilHi = assets && assets.get("island_altar_evil");
      const blend = Math.max(0, Math.min(1, evilRatio > 0 ? evilRatio : isEvil ? 1 : 0));

      if (goodHi) {
        const drawH = 132;
        const drawW = Math.round(drawH * (goodHi.bbox.w / Math.max(1, goodHi.bbox.h)));
        const dx = Math.round(this.x - drawW / 2);
        const dy = Math.round(this.y - drawH + 14);
        if (blend <= 0.02 || !evilHi) {
          ctx.drawImage(goodHi.canvas, goodHi.bbox.x, goodHi.bbox.y, goodHi.bbox.w, goodHi.bbox.h, dx, dy, drawW, drawH);
        } else if (blend >= 0.98) {
          ctx.drawImage(evilHi.canvas, evilHi.bbox.x, evilHi.bbox.y, evilHi.bbox.w, evilHi.bbox.h, dx, dy, drawW, drawH);
        } else {
          ctx.drawImage(goodHi.canvas, goodHi.bbox.x, goodHi.bbox.y, goodHi.bbox.w, goodHi.bbox.h, dx, dy, drawW, drawH);
          ctx.globalAlpha = blend;
          ctx.drawImage(evilHi.canvas, evilHi.bbox.x, evilHi.bbox.y, evilHi.bbox.w, evilHi.bbox.h, dx, dy, drawW, drawH);
          ctx.globalAlpha = 1;
        }
        // Hào quang tinh thể Đền Thờ: ban ngày tắt để tránh chói, ban đêm phát sáng dịu gọn
        if (nightF > 0.22) {
          const pulse = 0.24 + Math.sin(time * 3.4) * 0.06;
          const alpha = Math.min(0.42, pulse * nightF);
          ctx.globalCompositeOperation = "lighter";
          const cX = Math.round(this.x);
          const cY = Math.round(this.y - 68);
          const rad = 22 + nightF * 12;
          const g = ctx.createRadialGradient(cX, cY, 2, cX, cY, rad);
          if (isEvil) {
            g.addColorStop(0, `rgba(255, 130, 56, ${alpha.toFixed(2)})`);
            g.addColorStop(1, "rgba(255, 68, 28, 0)");
          } else {
            g.addColorStop(0, `rgba(124, 245, 255, ${alpha.toFixed(2)})`);
            g.addColorStop(1, "rgba(124, 245, 255, 0)");
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cX, cY, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.drawImage(
          this.sprites.altar.canvas,
          Math.round(this.x - this.w / 2),
          Math.round(this.y - this.h),
          this.w,
          this.h
        );
        const bob = Math.round(Math.sin(time * 4) * 2);
        ctx.fillStyle = isEvil ? "#ff5c2b" : "#7cf5ff";
        ctx.fillRect(Math.round(this.x - 4), Math.round(this.y - 74 + bob), 8, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(this.x - 2), Math.round(this.y - 72 + bob), 4, 5);
      }

      // Dấu ấn Kiến Trúc Thiện – Ác trực quan quanh Đền Thờ (ngưỡng nổi bật ở ±50)
      const gsAltar = global.BW2 && global.BW2.GodgameSystems;
      const altarVis = gsAltar && typeof gsAltar.getAlignmentVisualProfile === "function"
        ? gsAltar.getAlignmentVisualProfile(alignVal)
        : null;
      if (altarVis && (altarVis.goodIntensity > 0.08 || altarVis.evilIntensity > 0.08)) {
        ctx.save();
        const ax = Math.round(this.x);
        const ay = Math.round(this.y);
        if (altarVis.goodIntensity > 0.08) {
          const gi = altarVis.goodIntensity;
          // Hoa nở & thềm sáng ấm quanh bậc Đền khi Thiện cao (>= +50)
          if (altarVis.strongGood) {
            const flowerOffsets = [
              { dx: -52, dy: 4, col: "#ffe57a" },
              { dx: -38, dy: 12, col: "#ffb8d2" },
              { dx: 38, dy: 12, col: "#a4f7c8" },
              { dx: 52, dy: 4, col: "#ffe57a" },
              { dx: -60, dy: -8, col: "#fff6d6" },
              { dx: 60, dy: -8, col: "#ffb8d2" },
            ];
            for (let i = 0; i < flowerOffsets.length; i++) {
              const f = flowerOffsets[i];
              const sway = Math.sin(time * 2.6 + i) * 1.2;
              ctx.fillStyle = "#4ea854";
              ctx.fillRect(Math.round(ax + f.dx - 3), Math.round(ay + f.dy - 1), 7, 3);
              ctx.fillStyle = f.col;
              ctx.fillRect(Math.round(ax + f.dx - 1 + sway), Math.round(ay + f.dy - 4), 3, 3);
            }
            // Vòng hào quang nắng vàng sau đỉnh Đền Thờ
            ctx.globalCompositeOperation = "lighter";
            const sunPulse = 0.24 + Math.sin(time * 2.8) * 0.06;
            const sg = ctx.createRadialGradient(ax, ay - 76, 6, ax, ay - 76, 54);
            sg.addColorStop(0, `rgba(255, 242, 178, ${(sunPulse + gi * 0.24).toFixed(2)})`);
            sg.addColorStop(0.55, `rgba(255, 214, 112, ${(sunPulse * 0.55).toFixed(2)})`);
            sg.addColorStop(1, "rgba(255, 214, 112, 0)");
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(ax, ay - 76, 54, 0, Math.PI * 2);
            ctx.fill();
            // Cánh hoa / hạt nắng bay nhẹ
            for (let p = 0; p < 5; p++) {
              const ph = (time * 0.35 + p * 0.21) % 1;
              const px = ax + Math.sin(time * 1.9 + p * 1.7) * 52;
              const py = ay - 12 - ph * 96;
              ctx.fillStyle = `rgba(255, 240, 165, ${((1 - ph) * 0.65).toFixed(2)})`;
              ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
            }
          }
        } else if (altarVis.evilIntensity > 0.08) {
          const ei = altarVis.evilIntensity;
          // Gai đá hắc diện thạch & đuốc lửa đỏ quanh thềm Đền khi Ác cao (<= -50)
          if (altarVis.strongEvil) {
            const spikeOffsets = [
              { dx: -58, dy: 4, h: 24, dir: -1 },
              { dx: -44, dy: 12, h: 16, dir: -1 },
              { dx: 44, dy: 12, h: 16, dir: 1 },
              { dx: 58, dy: 4, h: 24, dir: 1 },
            ];
            for (const sp of spikeOffsets) {
              ctx.fillStyle = "#261824";
              ctx.strokeStyle = "rgba(255, 76, 48, 0.52)";
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(ax + sp.dx - 5, ay + sp.dy);
              ctx.lineTo(ax + sp.dx + sp.dir * 5, ay + sp.dy - sp.h);
              ctx.lineTo(ax + sp.dx + 5, ay + sp.dy);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            // Ngọn lửa đỏ u ám rực trên đỉnh Đền Thờ + tàn tro bay lên
            ctx.globalCompositeOperation = "lighter";
            const ePulse = 0.28 + Math.sin(time * 5.2) * 0.09;
            const eg = ctx.createRadialGradient(ax, ay - 72, 4, ax, ay - 72, 52);
            eg.addColorStop(0, `rgba(255, 92, 46, ${(ePulse + ei * 0.28).toFixed(2)})`);
            eg.addColorStop(0.55, `rgba(196, 38, 56, ${(ePulse * 0.52).toFixed(2)})`);
            eg.addColorStop(1, "rgba(180, 24, 38, 0)");
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(ax, ay - 72, 52, 0, Math.PI * 2);
            ctx.fill();
            for (let p = 0; p < 6; p++) {
              const ph = (time * 0.65 + p * 0.17) % 1;
              const px = ax + Math.sin(time * 3.4 + p * 1.9) * 48;
              const py = ay - 8 - ph * 92;
              ctx.fillStyle = p % 2 === 0
                ? `rgba(255, 86, 46, ${((1 - ph) * 0.72).toFixed(2)})`
                : `rgba(255, 178, 72, ${((1 - ph) * 0.58).toFixed(2)})`;
              ctx.fillRect(Math.round(px), Math.round(py), 2.5, 2.5);
            }
          }
        }
        ctx.restore();
      }
      // Hào quang Lễ Hội Làng & vòng cổ ngữ vàng quanh Đền Thờ khi Lễ Hội đang diễn ra!
      if (this.festivalActive) {
        ctx.save();
        if (global.BW2 && typeof global.BW2.drawArcaneRuneCircle === "function") {
          global.BW2.drawArcaneRuneCircle(ctx, this.x, this.y + 4, 132, time * 0.9, {
            alpha: 0.72,
            color: "#ffe27a",
            secondary: "#ff8c52",
            glyphs: 12,
            starPoints: 8,
            speed: 0.85,
          });
        }
        ctx.globalCompositeOperation = "lighter";
        const festPulse = 0.28 + Math.sin(time * 4.5) * 0.08;
        const fg = ctx.createRadialGradient(Math.round(this.x), Math.round(this.y - 34), 10, Math.round(this.x), Math.round(this.y - 34), 120);
        fg.addColorStop(0, `rgba(255, 224, 118, ${festPulse.toFixed(2)})`);
        fg.addColorStop(0.6, `rgba(255, 140, 72, ${(festPulse * 0.45).toFixed(2)})`);
        fg.addColorStop(1, "rgba(255, 120, 48, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(Math.round(this.x), Math.round(this.y - 34), 120, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Thanh Độ Bền Đền Thờ (hiển thị nổi khi Đền Thờ bị hư hại)
      if (this.hp < this.maxHp) {
        const ratio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
        const bw = 96;
        const bh = 7;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - 122);
        ctx.save();
        ctx.fillStyle = "rgba(10, 14, 20, 0.92)";
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.strokeStyle = ratio <= 0.3 ? "#ff4d5a" : "#e3c17a";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.fillStyle = ratio > 0.55 ? "#7cf0a2" : ratio > 0.28 ? "#ffd452" : "#ff4d5a";
        ctx.fillRect(bx, by, Math.round(bw * ratio), bh);
        ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = ratio <= 0.3 ? "#ff8a94" : "#fff2d0";
        ctx.fillText(`⛩ Đền Thờ ${Math.ceil(this.hp)}/${this.maxHp}`, Math.round(this.x), by - 5);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 3. LỚP CÔNG TRÌNH (NHÀ DÂN / KHO LƯƠNG THỰC / TƯỢNG THẦN KỲ QUAN)
   * ========================================================================== */
  class Building {
    constructor(opts) {
      const def = BUILDING_DEFS[opts.type] || BUILDING_DEFS.house;
      this.id = opts.id || `bld_${opts.type}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      this.type = def.type;
      this.name = def.name;
      this.def = def;
      this.x = opts.x;
      this.y = opts.y;
      this.w = def.w;
      this.h = def.h;
      this.solidRadius = def.solidRadius;
      this.sprites = opts.sprites;

      this.isRuin = Boolean(opts.isRuin);
      this.built = this.isRuin ? false : Boolean(opts.built);
      this.progress = this.isRuin
        ? Number.isFinite(opts.progress)
          ? Math.max(0, Math.min(1, opts.progress))
          : 0
        : Number.isFinite(opts.progress)
          ? Math.max(0.08, Math.min(1, opts.progress))
          : this.built
            ? 1
            : 0.08;
      this.buildProgress = Math.round(this.progress * 100);
      this._ruinCostPaid = Boolean(opts._ruinCostPaid || (this.isRuin && this.progress > 0));
      this.level = Math.max(1, Math.min(3, Math.floor(opts.level || 1)));
      this.maxLevel = 3;
      let scaledMaxHp = def.maxHp || 120;
      for (let lv = 1; lv < this.level; lv++) {
        scaledMaxHp = Math.round(scaledMaxHp * 1.45);
      }
      this.maxHp = scaledMaxHp;
      this.hp = Number.isFinite(opts.hp) ? Math.max(1, Math.min(this.maxHp, opts.hp)) : this.maxHp;
      this.fireCooldown = 0;
      this.wolfBoostTimer = 0;
      this.alive = true;
      this.smokeTimer = Math.random() * 1.2;
      this.shakeTimer = 0;
      this.marketTimer = 14 + Math.random() * 6;
      this.dockTimer = 10 + Math.random() * 4;
      this.boatPhase = Math.random() * Math.PI * 2;
      this.breedingTimer = 0;
      this.breedingHeartTimer = 0;
      this._breedingCouple = null;
    }

    getUpgradeCost() {
      if (this.level >= this.maxLevel) return null;
      const mult = this.level;
      return {
        wood: Math.round((this.def.woodCost || 35) * (0.75 * mult)),
        stone: Math.round(Math.max(15, this.def.stoneCost || 20) * (0.8 * mult)),
        mana: this.level >= 2 ? 35 : 0,
        essence: 0,
      };
    }

    upgrade(village, creature, particles, sfx) {
      if (!this.alive || !this.built || this.level >= this.maxLevel) return { ok: false, reason: "Đã đạt cấp tối đa!" };
      const cost = this.getUpgradeCost();
      const manaNeed = cost.mana || 0;
      if (village.wood < cost.wood || village.stone < cost.stone || (village.mana || 0) < manaNeed) {
        if (sfx) sfx.error();
        return {
          ok: false,
          reason: `Cần ${cost.wood} Gỗ · ${cost.stone} Đá${manaNeed ? ` · ${manaNeed} Đức Tin` : ""}!`,
        };
      }
      village.wood -= cost.wood;
      village.stone -= cost.stone;
      if (manaNeed > 0) {
        village.mana = Math.max(0, (village.mana || 0) - manaNeed);
      }
      this.level += 1;
      this.maxHp = Math.round(this.maxHp * 1.45);
      this.hp = this.maxHp;
      if (sfx) sfx.growUp();
      if (particles) {
        particles.spawnRing(this.x, this.y - 24, 96, "#ffe27a");
        particles.spawnText(this.x, this.y - 68, `⬆ ${this.name} CẤP ${this.level}!`, "#ffe27a", 23);
      }
      return { ok: true, level: this.level };
    }

    getSortY() {
      return this.y;
    }

    takeDamage(amount, particles, sfx) {
      if (!this.alive || this.isRuin) return false;
      const effAmount = this.festivalHolyShield ? Math.max(1, Math.round(amount * 0.75)) : amount;
      this.hp = Math.max(0, this.hp - effAmount);
      this.shakeTimer = 0.2;
      if (sfx) sfx.hit(false);
      if (particles) {
        for (let i = 0; i < 6; i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 34, this.y - 24 - Math.random() * 24, {
            vx: (Math.random() - 0.5) * 95,
            vy: -35 - Math.random() * 55,
            size: 4,
            color: i % 2 === 0 ? "#8a98a0" : "#b87a4b",
            life: 0.45,
            gravity: 200,
          });
        }
      }
      if (this.hp <= 0) {
        this.destroy(particles);
        if (particles) {
          particles.spawnText(this.x, this.y - this.h, `${this.name.toUpperCase()} ĐỔ NÁT — CẦN TÁI THIẾT!`, "#ff8a5c", 22);
        }
        return true;
      }
      return false;
    }

    repair(amount, particles, sfx) {
      if (!this.alive || !this.built || this.hp >= this.maxHp) return true;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      this.shakeTimer = 0.1;
      if (sfx) sfx.build();
      if (particles) {
        for (let i = 0; i < 3; i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 32, this.y - 24 - Math.random() * 20, {
            vx: (Math.random() - 0.5) * 45,
            vy: -28 - Math.random() * 26,
            size: 3,
            color: "#9ef5c8",
            life: 0.42,
          });
        }
      }
      if (this.hp >= this.maxHp) {
        if (particles) particles.spawnText(this.x, this.y - this.h - 4, `Đã sửa xong ${this.name}!`, "#9ef5c8", 19);
        return true;
      }
      return false;
    }

    /** Trừ 50% gỗ/đá khi bắt đầu tái thiết nếu kho đủ; miễn phí nếu kho thiếu để tránh kẹt làng */
    payRuinRebuildCost(village, particles = null) {
      if (!this.isRuin || this._ruinCostPaid) return false;
      this._ruinCostPaid = true;
      if (!village) return false;
      const woodCost = Math.round((this.def.woodCost || 0) * 0.5);
      const stoneCost = Math.round((this.def.stoneCost || 0) * 0.5);
      if (village.wood >= woodCost && village.stone >= stoneCost && (woodCost > 0 || stoneCost > 0)) {
        village.wood = Math.max(0, village.wood - woodCost);
        village.stone = Math.max(0, village.stone - stoneCost);
        if (particles) {
          const parts = [];
          if (woodCost > 0) parts.push(`-${woodCost}🪵`);
          if (stoneCost > 0) parts.push(`-${stoneCost}🪨`);
          particles.spawnText(this.x, this.y - 54, `🔨 Tái thiết (${parts.join(" ")})`, "#ffd694", 18);
        }
        return true;
      }
      if (particles) {
        particles.spawnText(this.x, this.y - 54, "🔨 Tái thiết miễn phí!", "#b6f5cf", 18);
      }
      return false;
    }

    addBuildWork(particles, sfx, onComplete, village = null) {
      if (this.built || !this.alive) return true;
      if (this.isRuin && !this._ruinCostPaid) {
        this.payRuinRebuildCost(village, particles);
      }
      this.progress = Math.min(1, this.progress + 1 / this.def.buildSteps);
      this.buildProgress = Math.round(this.progress * 100);
      this.shakeTimer = 0.14;
      if (sfx) sfx.build();

      if (particles) {
        for (let i = 0; i < 4; i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 40, this.y - 22 - Math.random() * 20, {
            vx: (Math.random() - 0.5) * 55,
            vy: -30 - Math.random() * 35,
            size: 3,
            color: this.type === "wonder" || this.type === "shrine" ? "#ffe28a" : "#d9a96c",
            life: 0.42,
            gravity: 160,
          });
        }
      }

      if (this.progress >= 1 || this.buildProgress >= 100) {
        const wasRuin = this.isRuin;
        this.isRuin = false;
        this._ruinCostPaid = false;
        this.built = true;
        this.progress = 1;
        this.buildProgress = 100;
        this.hp = this.maxHp;
        if (sfx) sfx.buildDone();
        if (particles) {
          particles.spawnRing(this.x, this.y - 8, this.type === "wonder" ? 120 : 72, "#ffe28a");
          particles.spawnText(
            this.x,
            this.y - this.h + 4,
            wasRuin ? `🔨 ĐÃ TÁI THIẾT ${this.name.toUpperCase()}!` : `HOÀN THÀNH ${this.name.toUpperCase()}!`,
            "#9ef5c8",
            22
          );
        }
        if (onComplete) onComplete(this);
        return true;
      }
      return false;
    }

    /** Hỗ trợ tăng tiến độ xây dựng theo lượng liên tục (dùng cho dân hậu phương & hỗ trợ xây) */
    addProgress(amount, particles, sfx, onComplete, village = null) {
      if (this.built || !this.alive) return false;
      const step = Math.max(0, Number(amount) || 0);
      if (step <= 0) return false;
      if (this.isRuin && !this._ruinCostPaid) {
        this.payRuinRebuildCost(village, particles);
      }
      this.progress = Math.min(1, this.progress + step);
      this.buildProgress = Math.round(this.progress * 100);
      this.shakeTimer = Math.max(this.shakeTimer, 0.08);
      if (this.progress >= 1 || this.buildProgress >= 100) {
        const wasRuin = this.isRuin;
        this.isRuin = false;
        this._ruinCostPaid = false;
        this.built = true;
        this.progress = 1;
        this.buildProgress = 100;
        this.hp = this.maxHp;
        if (sfx) sfx.buildDone();
        if (particles) {
          particles.spawnRing(this.x, this.y - 8, this.type === "wonder" ? 120 : 72, "#ffe28a");
          particles.spawnText(
            this.x,
            this.y - this.h + 4,
            wasRuin ? `🔨 ĐÃ TÁI THIẾT ${this.name.toUpperCase()}!` : `HOÀN THÀNH ${this.name.toUpperCase()}!`,
            "#9ef5c8",
            22
          );
        }
        if (onComplete) onComplete(this);
        return true;
      }
      return false;
    }

    destroy(particles) {
      if (!this.alive || this.isRuin) return;
      // Công trình bị quái/thiên tai phá hủy chuyển thành nền móng đổ nát để Thợ Xây tự tái thiết
      this.isRuin = true;
      this.built = false;
      this.progress = 0;
      this.buildProgress = 0;
      this.alive = true;
      this.hp = Math.max(20, Math.round(this.maxHp * 0.2));
      this._ruinCostPaid = false;
      this.breedingTimer = 0;
      this._breedingCouple = null;
      if (particles) {
        for (let i = 0; i < 22; i++) {
          particles.spawn(this.x + (Math.random() - 0.5) * 48, this.y - 16 - Math.random() * 44, {
            vx: (Math.random() - 0.5) * 165,
            vy: -55 - Math.random() * 115,
            size: 5,
            color: i % 3 === 0 ? "#ff6829" : i % 3 === 1 ? "#7a4a2c" : "#382f2c",
            life: 0.72,
            gravity: 240,
          });
        }
      }
    }

    update(dt, particles, ctxObj = {}) {
      if (!this.alive) return;
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.wolfBoostTimer > 0) this.wolfBoostTimer = Math.max(0, this.wolfBoostTimer - dt);

      if (this.built && this.type === "house" && particles) {
        this.smokeTimer -= dt;
        if (this.smokeTimer <= 0) {
          this.smokeTimer = 0.65 + Math.random() * 0.45;
          particles.spawn(this.x + 20, this.y - this.h + 8, {
            vx: 6 + Math.random() * 6,
            vy: -15 - Math.random() * 9,
            size: 4,
            color: "rgba(225, 232, 236, 0.52)",
            life: 1.1,
          });
        }
        // Nhà đang có cặp vợ chồng vào sinh con -> tỏa tim hồng ấm áp từ mái nhà
        if (this.breedingTimer > 0) {
          this.breedingHeartTimer -= dt;
          if (this.breedingHeartTimer <= 0) {
            this.breedingHeartTimer = 0.55;
            particles.spawnHeart(this.x + (Math.random() - 0.5) * 26, this.y - this.h + 10, {
              color: "#ff8fb8",
              vy: -36,
            });
          }
        }
      }

      // Chợ Giao Thương định kỳ tạo Đức Tin, Tài Nguyên & Phúc Lành Lễ Hội cho Đế chế (Bước 1: bỏ Kim Cương)
      if (this.built && this.type === "market") {
        const { villagers = [], sfx, village } = ctxObj;
        const seasonMarketMult = village && village.seasonId === "summer" ? 1.25 : 1.0;
        this.marketTimer -= dt * seasonMarketMult;
        if (this.marketTimer <= 0) {
          const lv = Math.max(1, Math.floor(this.level || 1));
          this.marketTimer = lv === 1 ? 22 : lv === 2 ? 18 : 15;
          const alivePop =
            village && typeof village.getTotalPop === "function"
              ? village.getTotalPop(villagers)
              : villagers
                ? villagers.filter((v) => v && v.alive).length
                : 4;
          const popBonus = Math.min(10, Math.floor(alivePop / 5));
          const syn = village && typeof village.getBuildingSynergy === "function" ? village.getBuildingSynergy(this) : null;
          const synBonus = syn ? syn.marketHouseBonus || 0 : 0;
          const faithGain = (lv === 1 ? 6 : lv === 2 ? 10 : 15) + popBonus + synBonus * 2;
          if (village) {
            village.addMana(faithGain);
            village.addWood(5 + lv * 3);
            village.addStone(2 + lv);
            if (typeof village.addFestivalBlessing === "function") {
              village.addFestivalBlessing(3 + (synBonus > 0 ? 2 : 0), ctxObj);
            }
          }
          if (sfx) sfx.pickup();
          if (particles) {
            particles.spawnBurst(this.x, this.y - 34, 8, ["#7cf5ff", "#ffe27a", "#ffffff"], 55);
            particles.spawnText(
              this.x,
              this.y - this.h - 6,
              synBonus > 0 ? `+${faithGain}✦ Phố Thương Mại` : `+${faithGain}✦ Chợ Giao Thương`,
              "#ffe27a",
              20
            );
          }
        }
      }

      // Bến Thuyền Đánh Cá: thuyền tự ra khơi đánh cá & giao Lương Thực đều đặn (tạm nghỉ khi có Bão Biển!)
      if (this.built && this.type === "dock") {
        const { village, sfx, weatherKind } = ctxObj;
        const isStorm = weatherKind === "storm";
        this.stormPaused = isStorm;
        this.boatPhase = (this.boatPhase || 0) + dt * (isStorm ? 0.18 : 0.72 + (this.level || 1) * 0.14);
        if (!isStorm) {
          this.dockTimer -= dt;
          if (this.dockTimer <= 0) {
            const lv = Math.max(1, Math.floor(this.level || 1));
            this.dockTimer = lv === 1 ? 16 : lv === 2 ? 13 : 10;
            const syn = village && typeof village.getBuildingSynergy === "function" ? village.getBuildingSynergy(this) : null;
            const portMult = syn && syn.portBonus ? 1.25 : 1.0;
            const seasonFishMult =
              village && village.seasonId === "summer"
                ? 1.25
                : village && village.seasonId === "winter"
                  ? 0.7
                  : 1.0;
            const fishYield = Math.round((lv === 1 ? 12 : lv === 2 ? 18 : 26) * portMult * seasonFishMult);
            if (village) {
              village.addGrain(fishYield, { skipMultiplier: true });
              if (typeof village.addFestivalBlessing === "function") {
                village.addFestivalBlessing(3.5, ctxObj);
              }
            }
            if (sfx) sfx.pickup();
            if (particles) {
              particles.spawnBurst(this.x, this.y - 26, 7, ["#66e8ff", "#ffe27a", "#ffffff"], 50);
              particles.spawnText(
                this.x,
                this.y - this.h - 6,
                syn && syn.portBonus ? `🐟 +${fishYield} Cá · Cảng Trù Phú` : `🐟 +${fishYield} Cá · Bến Thuyền`,
                "#8ceeff",
                19
              );
            }
            // Cộng hưởng Bến Thuyền + Chợ Giao Thương: 30% cơ hội bán cá thu thêm +4 Đá hoặc +6 Đức Tin
            const hasMarket =
              village &&
              Array.isArray(village.buildings) &&
              village.buildings.some((b) => b && b.alive && b.built && b.type === "market");
            if (hasMarket) {
              const rand = typeof ctxObj.rng === "function" ? ctxObj.rng : Math.random;
              if (rand() < 0.3) {
                const tradeStone = rand() < 0.5;
                if (tradeStone) {
                  village.addStone(4);
                  if (particles) {
                    particles.spawnText(this.x + 10, this.y - this.h - 28, "⛵🤝 Bán cá Chợ: +4 Đá", "#c5e4ff", 16);
                  }
                } else {
                  village.addMana(6);
                  if (particles) {
                    particles.spawnText(this.x + 10, this.y - this.h - 28, "⛵🤝 Bán cá Chợ: +6✦ Đức Tin", "#9be8ff", 16);
                  }
                }
              }
            }
          }
        }
      }
    }

    render(ctx, time, assets = null, sunState = null, evilRatio = 0, village = null, alignment = null) {
      if (!this.alive) return;
      const shakeX = this.shakeTimer > 0 ? Math.sin(this.shakeTimer * 90) * 2.5 : 0;
      const shDx = sunState ? sunState.shadowDx : 12;
      const shDy = sunState ? sunState.shadowDy : 4;
      const shAlpha = sunState ? sunState.shadowAlpha : 0.32;
      const alignVal = Number.isFinite(alignment) ? alignment : (evilRatio > 0.5 ? -evilRatio * 100 : (1 - evilRatio) * 35);

      ctx.save();
      // Bóng đổ nghiêng đồng bộ theo hướng nắng (kéo dài vào Hoàng hôn)
      ctx.fillStyle = `rgba(8, 16, 18, ${shAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(
        Math.round(this.x + shDx * 0.55),
        Math.round(this.y - 2 + shDy * 0.4),
        Math.round(this.w * 0.48),
        14,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (!this.built && this.isRuin) {
        // Nền móng đổ nát (gỗ/đá vỡ mờ) kèm nhãn 🔨 Tái thiết
        const rx = Math.round(this.x + shakeX);
        const ry = Math.round(this.y);
        ctx.strokeStyle = "rgba(255, 178, 92, 0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(rx, ry - 2, Math.round(this.w * 0.48), 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Đống đá vỡ & xà gỗ sập mờ
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = "#5b554e";
        ctx.fillRect(rx - 26, ry - 14, 18, 10);
        ctx.fillStyle = "#7a7268";
        ctx.fillRect(rx - 10, ry - 18, 22, 12);
        ctx.fillStyle = "#4d4740";
        ctx.fillRect(rx + 10, ry - 13, 16, 9);
        // Thanh gỗ gãy chéo
        ctx.strokeStyle = "#8a5a32";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(rx - 22, ry - 6);
        ctx.lineTo(rx + 18, ry - 22);
        ctx.moveTo(rx - 12, ry - 22);
        ctx.lineTo(rx + 20, ry - 8);
        ctx.stroke();
        if (this.progress > 0 && this.sprites && this.sprites.scaffold) {
          ctx.globalAlpha = 0.35 + this.progress * 0.45;
          const sw = Math.round(this.w * 0.9);
          const sh = Math.round(Math.min(this.h, 76));
          ctx.drawImage(this.sprites.scaffold.canvas, Math.round(rx - sw / 2), Math.round(ry - sh), sw, sh);
        }
        ctx.restore();

        const bw = 66;
        const bx = Math.round(rx - bw / 2);
        const by = Math.round(ry - 42);
        ctx.fillStyle = "rgba(18, 13, 10, 0.9)";
        ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
        ctx.fillStyle = "#ffb85c";
        ctx.fillRect(bx, by, Math.round(bw * Math.max(0, Math.min(1, this.progress))), 6);

        ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffd99e";
        const pct = Math.round((this.progress || 0) * 100);
        ctx.fillText(pct > 0 ? `🔨 Tái thiết (${pct}%)` : `🔨 Tái thiết`, rx, by - 5);
      } else if (!this.built) {
        ctx.strokeStyle = "rgba(114, 232, 247, 0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), Math.round(this.w * 0.48), 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const sprite = this.sprites.scaffold;
        const sw = Math.round(this.w * 0.96);
        const sh = Math.round(Math.min(this.h, 84));
        ctx.drawImage(sprite.canvas, Math.round(this.x - sw / 2 + shakeX), Math.round(this.y - sh), sw, sh);

        const bw = 64;
        const bx = Math.round(this.x - bw / 2);
        const by = Math.round(this.y - sh - 6);
        ctx.fillStyle = "rgba(10, 18, 24, 0.9)";
        ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
        ctx.fillStyle = "#72e8f7";
        ctx.fillRect(bx, by, Math.round(bw * this.progress), 6);

        ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#c9f7ff";
        ctx.fillText(this.name, Math.round(this.x), by - 5);
      } else {
        const hiMap = {
          house: { key: "island_house", h: 90, yPad: 10 },
          granary: { key: "island_granary", h: 96, yPad: 11 },
          shrine: { key: "island_shrine", h: 92, yPad: 10 },
          wonder: { key: "island_wonder", h: 136, yPad: 12 },
          tower: { key: "island_tower", h: 124, yPad: 10 },
          market: { key: "island_market", h: 98, yPad: 11 },
          school: { key: "island_school", h: 102, yPad: 11 },
        };
        const spec = hiMap[this.type];
        const hiSprite = spec && assets && assets.get(spec.key);
        const hiEvil = spec && assets && assets.get(`${spec.key}_evil`);

        if (hiSprite) {
          const drawH = spec.h;
          const drawW = Math.round(drawH * (hiSprite.bbox.w / Math.max(1, hiSprite.bbox.h)));
          const dx = Math.round(this.x - drawW / 2 + shakeX);
          const dy = Math.round(this.y - drawH + spec.yPad);

          if (!hiEvil || evilRatio <= 0.02) {
            ctx.drawImage(hiSprite.canvas, hiSprite.bbox.x, hiSprite.bbox.y, hiSprite.bbox.w, hiSprite.bbox.h, dx, dy, drawW, drawH);
          } else if (evilRatio >= 0.98) {
            ctx.drawImage(hiEvil.canvas, hiEvil.bbox.x, hiEvil.bbox.y, hiEvil.bbox.w, hiEvil.bbox.h, dx, dy, drawW, drawH);
          } else {
            ctx.drawImage(hiSprite.canvas, hiSprite.bbox.x, hiSprite.bbox.y, hiSprite.bbox.w, hiSprite.bbox.h, dx, dy, drawW, drawH);
            ctx.globalAlpha = evilRatio;
            ctx.drawImage(hiEvil.canvas, hiEvil.bbox.x, hiEvil.bbox.y, hiEvil.bbox.w, hiEvil.bbox.h, dx, dy, drawW, drawH);
            ctx.globalAlpha = 1;
          }

          // Ánh sáng ấm áp khi nhà đang có cặp đôi sinh con bên trong
          if (this.type === "house" && this.breedingTimer > 0) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const pulse = 0.34 + Math.sin(time * 5.2) * 0.1;
            const gx = Math.round(this.x);
            const gy = Math.round(this.y - 28);
            const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 34);
            g.addColorStop(0, `rgba(255, 166, 206, ${pulse.toFixed(2)})`);
            g.addColorStop(1, "rgba(255, 140, 180, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(gx, gy, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (this.type === "tower" && (this.wolfBoostTimer || 0) > 0) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const cy = this.y - drawH + 16;
            const pulse = 0.42 + Math.sin(time * 9 + this.x) * 0.14;
            const g = ctx.createRadialGradient(Math.round(this.x), Math.round(cy), 2, Math.round(this.x), Math.round(cy), 24);
            g.addColorStop(0, `rgba(124, 245, 255, ${pulse.toFixed(2)})`);
            g.addColorStop(0.55, `rgba(255, 226, 122, ${(pulse * 0.65).toFixed(2)})`);
            g.addColorStop(1, "rgba(124, 245, 255, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(Math.round(this.x), Math.round(cy), 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else {
          const sprite = this.sprites[this.type] || this.sprites.house;
          ctx.drawImage(
            sprite.canvas,
            Math.round(this.x - this.w / 2 + shakeX),
            Math.round(this.y - this.h),
            this.w,
            this.h
          );
        }

        // Dấu ấn kiến trúc Thiện – Ác lên Nhà Dân & Công trình đã xây khi |alignment| >= 50
        const gsBld = global.BW2 && global.BW2.GodgameSystems;
        const bldVis = gsBld && typeof gsBld.getAlignmentVisualProfile === "function"
          ? gsBld.getAlignmentVisualProfile(alignVal)
          : null;
        if (bldVis && (bldVis.strongGood || bldVis.strongEvil) && this.type !== "dock") {
          const bx0 = Math.round(this.x + shakeX);
          const by0 = Math.round(this.y);
          ctx.save();
          if (bldVis.strongGood) {
            // Khóm hoa cỏ tươi quanh hiên nhà + đốm nắng vàng ấm áp
            ctx.fillStyle = "#52b359";
            ctx.fillRect(bx0 - 22, by0 - 3, 8, 3);
            ctx.fillRect(bx0 + 14, by0 - 3, 8, 3);
            ctx.fillStyle = "#ffe57a";
            ctx.fillRect(bx0 - 20, by0 - 6, 3, 3);
            ctx.fillStyle = "#ffb8d2";
            ctx.fillRect(bx0 + 16, by0 - 6, 3, 3);
            const ph = (time * 0.45 + bx0 * 0.01) % 1;
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = `rgba(255, 240, 168, ${((1 - ph) * 0.55).toFixed(2)})`;
            ctx.fillRect(Math.round(bx0 + Math.sin(time * 2 + bx0) * 14), Math.round(by0 - 36 - ph * 26), 2.5, 2.5);
          } else if (bldVis.strongEvil) {
            // Đuốc sắt lửa đỏ hai bên cửa + gai đá tối
            for (const side of [-1, 1]) {
              const tx = bx0 + side * 22;
              const ty = by0 - 4;
              ctx.fillStyle = "#2b1d28";
              ctx.fillRect(tx - 2, ty - 11, 4, 11);
              const flick = Math.sin(time * 13 + bx0 + side) * 1.5;
              ctx.fillStyle = "#ff4e2e";
              ctx.fillRect(tx - 2, Math.round(ty - 15 - flick), 4, 5);
              ctx.fillStyle = "#ffd15c";
              ctx.fillRect(tx - 1, Math.round(ty - 14 - flick * 0.6), 2, 3);
            }
          }
          ctx.restore();
        }

        // Thuyền đánh cá mini tự lượn vòng ngoài khơi cạnh Bến Thuyền
        if (this.type === "dock") {
          const bp = this.boatPhase || time * 0.8;
          const outAng = Math.atan2(this.y - 864, this.x - 1440);
          const bx = this.x + Math.cos(outAng) * (54 + Math.sin(bp) * 30) + Math.cos(outAng + Math.PI / 2) * Math.cos(bp) * 34;
          const by = this.y + Math.sin(outAng) * (42 + Math.sin(bp) * 22) + Math.sin(outAng + Math.PI / 2) * Math.cos(bp) * 22;
          const bob = Math.sin(time * 4.2 + this.x) * 2;
          ctx.save();
          // Bọt sóng nhỏ quanh mạn thuyền
          ctx.strokeStyle = "rgba(204, 248, 255, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(Math.round(bx), Math.round(by + 3), 13, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Thân thuyền gỗ
          ctx.fillStyle = "#6e3d1e";
          ctx.fillRect(Math.round(bx - 10), Math.round(by - 2 + bob), 20, 5);
          ctx.fillStyle = "#a36333";
          ctx.fillRect(Math.round(bx - 8), Math.round(by - 3 + bob), 16, 3);
          // Cột buồm & cánh buồm trắng căng gió
          ctx.fillStyle = "#472914";
          ctx.fillRect(Math.round(bx - 1), Math.round(by - 15 + bob), 2, 12);
          ctx.fillStyle = "#fff8e8";
          ctx.fillRect(Math.round(bx + 1), Math.round(by - 14 + bob), 8, 9);
          ctx.fillStyle = "#d94c38";
          ctx.fillRect(Math.round(bx + 1), Math.round(by - 15 + bob), 5, 2);
          ctx.restore();
        }

        // Hiệu ứng thị giác đỉnh Kỳ Quan cho Thánh Tích Endless (🔥 Lò Đúc Cổ Thần & 🗼 Hải Đăng Thiên Nhãn)
        if (this.type === "wonder" && village && typeof village.hasWonderRelic === "function") {
          const peakX = Math.round(this.x + shakeX);
          const peakY = Math.round(this.y - 116);
          const t = time || 0;
          if (village.hasWonderRelic("ancient_forge")) {
            ctx.save();
            const flick = Math.sin(t * 11 + this.x) * 2.2;
            const flameH = 14 + flick;
            ctx.fillStyle = "#ff9c3b";
            ctx.beginPath();
            ctx.moveTo(peakX - 7, peakY + 2);
            ctx.quadraticCurveTo(peakX - 5, peakY - flameH * 0.7, peakX + Math.sin(t * 8) * 1.5, peakY - flameH);
            ctx.quadraticCurveTo(peakX + 5, peakY - flameH * 0.7, peakX + 7, peakY + 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#ffe880";
            ctx.beginPath();
            ctx.moveTo(peakX - 3.5, peakY + 1);
            ctx.quadraticCurveTo(peakX - 2, peakY - flameH * 0.48, peakX, peakY - flameH * 0.68);
            ctx.quadraticCurveTo(peakX + 2, peakY - flameH * 0.48, peakX + 3.5, peakY + 1);
            ctx.closePath();
            ctx.fill();
            for (let k = 0; k < 2; k++) {
              const ph = (t * 1.15 + k * 0.5) % 1;
              ctx.globalAlpha = 1 - ph;
              ctx.fillStyle = k === 0 ? "#ffe880" : "#ff9c3b";
              ctx.fillRect(Math.round(peakX + Math.sin(t * 5 + k * 3) * 6), Math.round(peakY - 8 - ph * 18), 2, 2);
            }
            ctx.restore();
          }
          if (village.hasWonderRelic("celestial_beacon")) {
            ctx.save();
            ctx.translate(peakX, peakY - 4);
            ctx.rotate(t * 1.4);
            ctx.strokeStyle = "#7cf5ff";
            ctx.lineWidth = 2.2;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffe880";
            ctx.globalAlpha = 0.75 + Math.sin(t * 4.5) * 0.25;
            ctx.beginPath();
            ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Hiệu ứng thị giác đỉnh Kỳ Quan cho Thánh Tích Endless (🔥 Lò Đúc Cổ Thần & 🗼 Hải Đăng Thiên Nhãn)
        if (this.type === "wonder" && village && typeof village.hasWonderRelic === "function") {
          const peakX = Math.round(this.x + shakeX);
          const peakY = Math.round(this.y - 116);
          const t = time || 0;
          if (village.hasWonderRelic("ancient_forge")) {
            ctx.save();
            const flick = Math.sin(t * 11 + this.x) * 2.2;
            const flameH = 14 + flick;
            ctx.fillStyle = "#ff9c3b";
            ctx.beginPath();
            ctx.moveTo(peakX - 7, peakY + 2);
            ctx.quadraticCurveTo(peakX - 5, peakY - flameH * 0.7, peakX + Math.sin(t * 8) * 1.5, peakY - flameH);
            ctx.quadraticCurveTo(peakX + 5, peakY - flameH * 0.7, peakX + 7, peakY + 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#ffe880";
            ctx.beginPath();
            ctx.moveTo(peakX - 3.5, peakY + 1);
            ctx.quadraticCurveTo(peakX - 2, peakY - flameH * 0.48, peakX, peakY - flameH * 0.68);
            ctx.quadraticCurveTo(peakX + 2, peakY - flameH * 0.48, peakX + 3.5, peakY + 1);
            ctx.closePath();
            ctx.fill();
            for (let k = 0; k < 2; k++) {
              const ph = (t * 1.15 + k * 0.5) % 1;
              ctx.globalAlpha = 1 - ph;
              ctx.fillStyle = k === 0 ? "#ffe880" : "#ff9c3b";
              ctx.fillRect(Math.round(peakX + Math.sin(t * 5 + k * 3) * 6), Math.round(peakY - 8 - ph * 18), 2, 2);
            }
            ctx.restore();
          }
          if (village.hasWonderRelic("celestial_beacon")) {
            ctx.save();
            ctx.translate(peakX, peakY - 4);
            ctx.rotate(t * 1.4);
            ctx.strokeStyle = "#7cf5ff";
            ctx.lineWidth = 2.2;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffe880";
            ctx.globalAlpha = 0.75 + Math.sin(t * 4.5) * 0.25;
            ctx.beginPath();
            ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Giai đoạn 2: Kiến trúc biến đổi theo trục Thiện ↔ Ác (nhẹ FPS: chỉ vài fillRect)
        const bAlign =
          village && Number.isFinite(village._alignment)
            ? village._alignment
            : evilRatio > 0.35
            ? -evilRatio * 100
            : 0;
        if (
          Math.abs(bAlign) >= 25 &&
          (this.type === "house" ||
            this.type === "shrine" ||
            this.type === "granary" ||
            this.type === "market" ||
            this.type === "school" ||
            this.type === "tower" ||
            this.type === "wonder")
        ) {
          const isGoodArch = bAlign >= 25;
          const archAlpha = Math.min(0.92, (Math.abs(bAlign) - 20) / 55);
          const bx = Math.round(this.x + shakeX);
          const baseY = Math.round(this.y);
          const halfW = Math.max(16, Math.round(this.w * 0.32));
          ctx.save();
          ctx.globalAlpha = archAlpha;
          if (isGoodArch) {
            // Thiện: viền vàng mái + cụm hoa nhỏ ven chân công trình
            ctx.fillStyle = "#ffe27a";
            ctx.fillRect(bx - halfW + 4, Math.round(baseY - this.h * 0.56), (halfW - 4) * 2, 2);
            ctx.fillStyle = "#62d68a";
            ctx.fillRect(bx - halfW - 3, baseY - 3, 7, 3);
            ctx.fillRect(bx + halfW - 4, baseY - 3, 7, 3);
            ctx.fillStyle = "#ffe888";
            ctx.fillRect(bx - halfW - 1, baseY - 4, 2, 2);
            ctx.fillStyle = "#ff9ecb";
            ctx.fillRect(bx + halfW - 1, baseY - 4, 2, 2);
          } else {
            // Ác: viền đá hắc diện + 2 chậu lửa đỏ thẫm 2 bên cửa
            ctx.fillStyle = "#261922";
            ctx.fillRect(bx - halfW + 4, Math.round(baseY - this.h * 0.56), (halfW - 4) * 2, 2);
            const fl = Math.sin((time || 0) * 10 + this.x) > 0 ? 1 : 0;
            ctx.fillStyle = "#3a232b";
            ctx.fillRect(bx - halfW - 3, baseY - 5, 5, 5);
            ctx.fillRect(bx + halfW - 2, baseY - 5, 5, 5);
            ctx.fillStyle = "#ff4b36";
            ctx.fillRect(bx - halfW - 2, baseY - 8 - fl, 3, 3 + fl);
            ctx.fillRect(bx + halfW - 1, baseY - 8 - fl, 3, 3 + fl);
            ctx.fillStyle = "#ffb85c";
            ctx.fillRect(bx - halfW - 1, baseY - 7, 1, 2);
            ctx.fillRect(bx + halfW, baseY - 7, 1, 2);
          }
          ctx.restore();
        }

        // Huy hiệu sao vàng cho công trình đã nâng cấp (Cấp 2 -> ★★, Cấp 3 -> ★★★)
        if (this.level > 1) {
          ctx.save();
          ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffe27a";
          ctx.strokeStyle = "#16100a";
          ctx.lineWidth = 3;
          const stars = "★".repeat(this.level);
          const sy = Math.round(this.y - this.h - 14);
          ctx.strokeText(stars, Math.round(this.x), sy);
          ctx.fillText(stars, Math.round(this.x), sy);
          ctx.restore();
        }

        // Thanh máu công trình khi bị quái đánh hỏng
        if (this.hp < this.maxHp) {
          const ratio = Math.max(0, this.hp / this.maxHp);
          const bw = 58;
          const bx = Math.round(this.x - bw / 2);
          const by = Math.round(this.y - this.h - 10);
          ctx.fillStyle = "rgba(10, 16, 20, 0.9)";
          ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
          ctx.fillStyle = ratio > 0.5 ? "#7cf08d" : ratio > 0.25 ? "#ffd452" : "#ff5938";
          ctx.fillRect(bx, by, Math.round(bw * ratio), 5);
        }
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * 4. TRÌNH QUẢN LÝ TÀI NGUYÊN & ĐẾ CHẾ (VILLAGE MANAGER)
   * ========================================================================== */
  class VillageManager {
    constructor(altar, sprites) {
      this.altar = altar;
      this.sprites = sprites;
      this.buildings = [];

      this.wood = 95;
      this.stone = 45;
      this.grain = 55;
      this.mana = 80;
      this.baseMaxMana = 250;
      this.maxMana = 250;
      this.basePop = 6;
      this.reservePop = 0; // Dân hậu phương khi tổng dân vượt quá giới hạn hiển thị 20 người trên đảo
      this.baseImpressiveness = 30;
      this.petitionImpressivenessBonus = 0; // Thưởng Tráng Lệ vĩnh viễn từ Thỉnh Cầu Dân Làng & Thần Thú Địch

      // Hệ thống Lễ Hội Làng & Cống Phẩm Đền Thờ
      this.festivalBlessing = 18; // 0..100 -> đạt 100 tự mở Lễ Hội 22 giây!
      this.festivalTimer = 0;
      this.festivalOfferingTick = 0;
      this.festivalLanternTick = 0;
      this.festivalsHeld = 0;
      this._apexSpellCostReducePct = 0;
      this._apexHarvestBonusPct = 0;
      this._doctrine = null;
      this._doctrineHarvestBonusPct = 0;
      this.seasonId = "spring";
      this.militaryTechLv = 0;
      this.wonderRelics = [];
      this.grainUpkeepTimer = 0;
      this.starving = false;
      this.villagePulse = { devotion: 55, dread: 15 };
      this.tribeTraitId = null;
      this.activeOmenId = null;
      this.islandEndingId = null;
      this.islandBoons = [];
    }

    getActiveOmen() {
      if (!this.activeOmenId) return null;
      const ss = global.BW2 && global.BW2.SoulSystem;
      return ss && ss.SEASONAL_OMENS && ss.SEASONAL_OMENS[this.activeOmenId] ? ss.SEASONAL_OMENS[this.activeOmenId] : null;
    }

    getEndingBuffs() {
      if (!this.islandEndingId) return null;
      const ss = global.BW2 && global.BW2.SoulSystem;
      const ending = ss && ss.ISLAND_ENDINGS ? ss.ISLAND_ENDINGS[this.islandEndingId] : null;
      return ending && ending.buffs ? ending.buffs : null;
    }

    getBoonBonuses() {
      const ss = global.BW2 && global.BW2.SoulSystem;
      if (ss && typeof ss.computeIslandBoonBonuses === "function") {
        return ss.computeIslandBoonBonuses(this.islandBoons);
      }
      return { faithRegenMult: 1, workSpeedMult: 1, diamondMult: 1, spellCostReducePct: 0, wolfAtkMult: 1, ultGainMult: 1, altarRegenMult: 1 };
    }

    getPulseState() {
      const ss = global.BW2 && global.BW2.SoulSystem;
      if (ss && typeof ss.computeVillagePulseState === "function") {
        return ss.computeVillagePulseState(this.villagePulse, { festivalActive: (this.festivalTimer || 0) > 0 });
      }
      const p = this.villagePulse || { devotion: 55, dread: 15 };
      return {
        devotion: p.devotion,
        dread: p.dread,
        moodId: "harmonious",
        label: "Bình Ổn",
        color: "#c8dce6",
        workRateMult: 1.0,
        faithRateMult: 1.0,
        hint: "",
      };
    }

    shiftPulse(devDelta, dreadDelta, doctrine = null) {
      const ss = global.BW2 && global.BW2.SoulSystem;
      const doc = doctrine || this._doctrine || null;
      const omen = this.getActiveOmen();
      const pMult = omen && Number.isFinite(omen.pulseImpactMult) ? omen.pulseImpactMult : 1.0;
      const scaleDelta = (d) => {
        const n = Number(d) || 0;
        if (n === 0 || pMult === 1) return n;
        const scaled = Math.round(n * pMult);
        return scaled === 0 ? (n > 0 ? 1 : -1) : scaled;
      };
      const effDev = scaleDelta(devDelta);
      const effDread = scaleDelta(dreadDelta);
      if (ss && typeof ss.shiftVillagePulse === "function") {
        this.villagePulse = ss.shiftVillagePulse(this.villagePulse, effDev, effDread, doc);
      } else {
        const p = this.villagePulse || { devotion: 55, dread: 15 };
        p.devotion = Math.max(0, Math.min(100, Math.round(p.devotion + effDev)));
        p.dread = Math.max(0, Math.min(100, Math.round(p.dread + effDread)));
        this.villagePulse = p;
      }
      return this.getPulseState();
    }

    /** Cộng/trừ điểm Phúc Lành Lễ Hội (đạt 100% sẽ tự mở Lễ Hội Làng quanh Đền Thờ!) */
    addFestivalBlessing(amount, ctx = {}) {
      if (this.festivalTimer > 0 && amount > 0) return false;
      this.festivalBlessing = Math.max(0, Math.min(100, (this.festivalBlessing || 0) + amount));
      if (this.festivalBlessing >= 100 && this.festivalTimer <= 0) {
        this.startFestival(ctx);
        return true;
      }
      return false;
    }

    /** Kích hoạt Lễ Hội Làng 22 giây quanh Đền Thờ: x2 Đức Tin, tăng Uy Danh & dâng Mâm Lễ Vật cho Sói! */
    startFestival(ctx = {}) {
      const { creature, particles, sfx, onSpawnFeast } = ctx;
      this.festivalTimer = 22.0;
      this.festivalBlessing = 0;
      this.festivalOfferingTick = 4.2;
      this.festivalLanternTick = 0.15;
      this.festivalsHeld = (this.festivalsHeld || 0) + 1;
      if (typeof this.onFestivalStart === "function") {
        this.onFestivalStart(ctx);
      }
      if (typeof ctx.onFestivalStarted === "function") {
        ctx.onFestivalStarted();
      }

      this.addMana(22);
      this.petitionImpressivenessBonus = Math.max(0, Math.floor(this.petitionImpressivenessBonus || 0)) + 10;
      if (creature) {
        creature.addGrowth(1.5, particles, null);
        if (typeof creature.pushLog === "function") {
          creature.pushLog("🏮 Lễ Hội Làng bùng nổ quanh Đền Thờ! Dân dâng Đức Tin, Uy Danh & Mâm Lễ Vật.");
        }
      }
      if (sfx) sfx.victory();
      if (particles && this.altar) {
        if (typeof particles.spawnRuneCircle === "function") {
          particles.spawnRuneCircle(this.altar.x, this.altar.y + 4, {
            radius: 155,
            color: "#ffe27a",
            secondary: "#ff8c52",
            duration: 2.6,
            glyphs: 12,
            starPoints: 8,
            speed: 1.1,
          });
        }
        particles.spawnRing(this.altar.x, this.altar.y - 16, 175, "#ffe27a");
        particles.spawnText(
          this.altar.x,
          this.altar.y - 116,
          "🏮 LỄ HỘI LÀNG TẠ ƠN! (x2 ĐỨC TIN · +10★ UY DANH · MÂM LỄ VẬT)",
          "#ffe880",
          27
        );
      }
      if (typeof onSpawnFeast === "function" && this.altar) {
        onSpawnFeast(this.altar.x + (Math.random() < 0.5 ? -56 : 56), this.altar.y + 52);
      }
    }

    /** Tính chi tiết trần Tinh Thần Lực (Đức Tin) động theo Đền, Đài Thần, Kỳ Quan và Cấp Sói */
    getMaxManaBreakdown(creature = null) {
      const base = this.baseMaxMana || 250;
      let shrineBonus = 0;
      let wonderBonus = 0;
      for (const b of this.buildings) {
        if (!b.alive || !b.built) continue;
        const lv = Math.max(1, Math.floor(b.level || 1));
        if (b.type === "shrine") {
          shrineBonus += 60 + (lv - 1) * 30;
        } else if (b.type === "wonder") {
          wonderBonus += 150 + (lv - 1) * 75;
        }
      }

      let stageBonus = 0;
      let apexBonus = 0;
      if (creature) {
        const stageLv =
          typeof creature.getStageLevel === "function"
            ? creature.getStageLevel()
            : typeof creature.getStageInfo === "function"
              ? creature.getStageInfo().level
              : 1;
        stageBonus = Math.max(0, (Number.isFinite(stageLv) ? stageLv : 1) - 1) * 25;
        if (creature.apexUpgrades && typeof creature.apexUpgrades === "object") {
          const totalApex =
            Math.max(0, Math.floor(creature.apexUpgrades.hp || 0)) +
            Math.max(0, Math.floor(creature.apexUpgrades.atk || 0)) +
            Math.max(0, Math.floor(creature.apexUpgrades.speed || 0)) +
            Math.max(0, Math.floor(creature.apexUpgrades.magic || 0)) +
            Math.max(0, Math.floor(creature.apexUpgrades.defense || 0));
          apexBonus = totalApex * 20;
        }
      }

      const rawTotal = Math.max(base, base + shrineBonus + wonderBonus + stageBonus + apexBonus);
      const total = Math.min(600, rawTotal);
      return { base, shrineBonus, wonderBonus, stageBonus, apexBonus, rawTotal, total };
    }

    recalculateMaxMana(creature = null) {
      const info = this.getMaxManaBreakdown(creature);
      this.maxMana = Math.min(600, info.total);
      if (this.mana > this.maxMana) this.mana = this.maxMana;
      if (creature && typeof creature.getApexBonuses === "function") {
        const apex = creature.getApexBonuses();
        this._apexSpellCostReducePct = Math.min(40, Math.max(0, Number(apex.spellCostReducePct) || 0));
        this._apexHarvestBonusPct = Math.max(0, Number(apex.harvestBonusPct) || 0);
      }
      if (creature && typeof creature.getAlignmentDoctrine === "function") {
        const doctrine = creature.getAlignmentDoctrine();
        this._doctrine = doctrine;
        this._doctrineHarvestBonusPct = doctrine ? Math.max(0, Number(doctrine.harvestBonusPct) || 0) : 0;
      }
      return this.maxMana;
    }

    /** Trần kho chứa Gỗ / Đá / Lúa: mặc định 1200, +800 mỗi Kho Lúa (+400/cấp trên Lv1), +300 mỗi Chợ */
    getResourceCap() {
      let cap = 1200;
      for (const b of this.buildings) {
        if (!b || !b.alive || !b.built) continue;
        const lv = Math.max(1, Math.floor(b.level || 1));
        if (b.type === "granary") {
          cap += 800 + (lv - 1) * 400;
        } else if (b.type === "market") {
          cap += 300;
        }
      }
      return cap;
    }

    hasWonderRelic(id) {
      return Array.isArray(this.wonderRelics) && this.wonderRelics.includes(id);
    }

    getUnlockedWonderRelicSlots(waveNumber = 0) {
      const w = Math.max(0, Math.floor(Number(waveNumber) || 0));
      if (w < 15 || this.getBuiltCount("wonder") <= 0) return 0;
      if (w >= 25) return 2;
      return 1;
    }

    getNextWonderRelicCost() {
      const count = Array.isArray(this.wonderRelics) ? this.wonderRelics.length : 0;
      if (count >= 2) return null;
      const table = [
        { wood: 600, stone: 450, grain: 800 },
        { wood: 1100, stone: 850, grain: 1400 },
      ];
      const raw = table[count];
      const maxAllowed = Math.floor(this.getResourceCap() * 0.92);
      return {
        wood: Math.min(maxAllowed, raw.wood),
        stone: Math.min(maxAllowed, raw.stone),
        grain: Math.min(maxAllowed, raw.grain),
      };
    }

    getSwapWonderRelicCost() {
      const cap = Math.floor(this.getResourceCap() * 0.92);
      return {
        wood: Math.min(cap, 350),
        stone: Math.min(cap, 250),
        grain: Math.min(cap, 450),
      };
    }

    unlockWonderRelic(relicId, waveNumber = 0, particles = null, sfx = null) {
      const def = WONDER_RELICS[relicId];
      if (!def) return { ok: false, reason: "Thánh Tích không hợp lệ." };
      if (!Array.isArray(this.wonderRelics)) this.wonderRelics = [];
      if (this.wonderRelics.includes(relicId)) {
        return { ok: false, reason: "Thánh Tích này đã được khắc!" };
      }
      const slots = this.getUnlockedWonderRelicSlots(waveNumber);
      if (this.wonderRelics.length >= slots) {
        if (this.wonderRelics.length >= 2) {
          return { ok: false, reason: "Đã khắc tối đa 2/3 Thánh Tích! Hãy dùng nút Đổi Thánh Tích để thay đổi build." };
        }
        const nextWave = this.wonderRelics.length === 0 ? 15 : 25;
        return { ok: false, reason: `Cần Kỳ Quan và đạt Đợt ${nextWave} để mở thêm slot Thánh Tích!` };
      }
      const cost = this.getNextWonderRelicCost();
      if (!cost) return { ok: false, reason: "Đã khắc tối đa 2/3 Thánh Tích Kỳ Quan!" };
      if (this.wood < cost.wood || this.stone < cost.stone || this.grain < cost.grain) {
        return {
          ok: false,
          reason: `Thiếu tài nguyên (${Math.floor(this.wood)}/${cost.wood}G · ${Math.floor(this.stone)}/${cost.stone}Đ · ${Math.floor(this.grain)}/${cost.grain}L)`,
        };
      }
      this.wood -= cost.wood;
      this.stone -= cost.stone;
      this.grain -= cost.grain;
      this.wonderRelics.push(relicId);
      const wonder = this.buildings.find((b) => b && b.alive && b.built && b.type === "wonder") || this.altar;
      if (sfx) {
        if (typeof sfx.victory === "function") sfx.victory();
        else if (typeof sfx.buildComplete === "function") sfx.buildComplete();
      }
      if (particles && wonder) {
        particles.spawnRing(wonder.x, wonder.y - 16, 135, "#ffe880");
        particles.spawnText(wonder.x, wonder.y - (wonder.h || 78) - 22, `✨ KHẮC THÁNH TÍCH: ${def.name}!`, "#ffe880", 23);
      }
      return { ok: true, relicId, total: this.wonderRelics.length, cost };
    }

    swapWonderRelic(oldId, newId, particles = null, sfx = null) {
      const def = WONDER_RELICS[newId];
      if (!def) return { ok: false, reason: "Thánh Tích mới không hợp lệ." };
      if (!Array.isArray(this.wonderRelics)) this.wonderRelics = [];
      const idx = this.wonderRelics.indexOf(oldId);
      if (idx === -1) return { ok: false, reason: "Không tìm thấy Thánh Tích cần thay thế." };
      if (this.wonderRelics.includes(newId)) {
        return { ok: false, reason: "Thánh Tích này đã được kích hoạt!" };
      }
      const cost = this.getSwapWonderRelicCost();
      if (this.wood < cost.wood || this.stone < cost.stone || this.grain < cost.grain) {
        return {
          ok: false,
          reason: `Thiếu tài nguyên để đổi (${Math.floor(this.wood)}/${cost.wood}G · ${Math.floor(this.stone)}/${cost.stone}Đ · ${Math.floor(this.grain)}/${cost.grain}L)`,
        };
      }
      this.wood -= cost.wood;
      this.stone -= cost.stone;
      this.grain -= cost.grain;
      this.wonderRelics[idx] = newId;
      const wonder = this.buildings.find((b) => b && b.alive && b.built && b.type === "wonder") || this.altar;
      if (sfx) {
        if (typeof sfx.victory === "function") sfx.victory();
        else if (typeof sfx.buildComplete === "function") sfx.buildComplete();
      }
      if (particles && wonder) {
        particles.spawnRing(wonder.x, wonder.y - 16, 135, "#7cf5ff");
        particles.spawnText(wonder.x, wonder.y - (wonder.h || 78) - 22, `🔄 ĐỔI THÁNH TÍCH: ${def.name}!`, "#7cf5ff", 23);
      }
      return { ok: true, oldId, newId, cost };
    }

    clampResources() {
      const cap = this.getResourceCap();
      if (this.wood > cap) this.wood = cap;
      if (this.stone > cap) this.stone = cap;
      if (this.grain > cap) this.grain = cap;
      if (this.wood < 0) this.wood = 0;
      if (this.stone < 0) this.stone = 0;
      if (this.grain < 0) this.grain = 0;
      if (this.mana > this.maxMana) this.mana = this.maxMana;
      if (this.mana < 0) this.mana = 0;
      return cap;
    }

    /** Chi phí Rèn Quân Đảo (tăng mượt 1.25^lv và luôn giới hạn <= 88% trần kho chứa để không bao giờ kẹt trần ở Lv.10+) */
    getMilitaryTechCost() {
      const lv = Math.max(0, Math.floor(this.militaryTechLv || 0));
      const scale = Math.pow(1.25, lv);
      const maxCost = Math.floor(this.getResourceCap() * 0.88);
      return {
        wood: Math.min(maxCost, Math.round(250 * scale)),
        stone: Math.min(maxCost, Math.round(250 * scale)),
        grain: Math.min(maxCost, Math.round(400 * scale)),
      };
    }

    getMaxMilitaryTechLevel() {
      return 12;
    }

    getMilitaryTechMult() {
      return 1 + Math.max(0, Math.floor(this.militaryTechLv || 0)) * 0.15;
    }

    canAffordMilitaryTech() {
      if (Math.max(0, Math.floor(this.militaryTechLv || 0)) >= this.getMaxMilitaryTechLevel()) return false;
      const c = this.getMilitaryTechCost();
      return this.wood >= c.wood && this.stone >= c.stone && this.grain >= c.grain;
    }

    upgradeMilitaryTech(particles = null, sfx = null) {
      const maxLv = this.getMaxMilitaryTechLevel();
      const curLv = Math.max(0, Math.floor(this.militaryTechLv || 0));
      if (curLv >= maxLv) {
        if (sfx) sfx.error();
        if (particles && this.altar) {
          particles.spawnText(
            this.altar.x,
            this.altar.y - 96,
            `⚔ Rèn Quân Đảo đã đạt cấp tối đa (Lv.${maxLv})!`,
            "#ffe27a",
            20
          );
        }
        return { ok: false, maxed: true, level: curLv };
      }
      const c = this.getMilitaryTechCost();
      if (this.wood < c.wood || this.stone < c.stone || this.grain < c.grain) {
        if (sfx) sfx.error();
        if (particles && this.altar) {
          particles.spawnText(
            this.altar.x,
            this.altar.y - 96,
            `Thiếu tài nguyên Rèn Quân (${c.wood}G · ${c.stone}Đ · ${c.grain}L)!`,
            "#ff8a75",
            19
          );
        }
        return { ok: false, cost: c };
      }
      this.wood = Math.max(0, this.wood - c.wood);
      this.stone = Math.max(0, this.stone - c.stone);
      this.grain = Math.max(0, this.grain - c.grain);
      this.militaryTechLv = curLv + 1;
      const pct = Math.round((this.getMilitaryTechMult() - 1) * 100);
      if (sfx && typeof sfx.buildDone === "function") sfx.buildDone();
      else if (sfx && typeof sfx.growUp === "function") sfx.growUp();
      if (particles && this.altar) {
        particles.spawnRing(this.altar.x, this.altar.y - 10, 145, "#9ef5ff");
        particles.spawnText(
          this.altar.x,
          this.altar.y - 108,
          `⚔ RÈN QUÂN ĐẢO Lv.${this.militaryTechLv}! (+${pct}% HP & ST Dân Quân + Tháp Canh)`,
          "#9ef5ff",
          23
        );
      }
      return { ok: true, level: this.militaryTechLv, mult: this.getMilitaryTechMult() };
    }

    getBuiltCount(type) {
      return this.buildings.filter((b) => b.alive && b.built && b.type === type).length;
    }

    /** Buff chiến đấu vĩnh viễn cho Sói Thần từ các Đài Chiến Thần (tối đa 3 đài, tăng mạnh theo Cấp 1-3!) */
    getShrineBuffs() {
      const shrines = this.buildings.filter((b) => b.alive && b.built && b.type === "shrine");
      const count = shrines.length;
      const top = shrines.slice(0, 3);
      let hpBonus = 0;
      let atkBonus = 0;
      for (const s of top) {
        const mult = 1 + ((s.level || 1) - 1) * 0.4;
        hpBonus += Math.round((BUILDING_DEFS.shrine.hpBonus || 60) * mult);
        atkBonus += Math.round((BUILDING_DEFS.shrine.atkBonus || 12) * mult);
      }
      return {
        count,
        effectiveCount: top.length,
        hpBonus,
        atkBonus,
      };
    }

    /** Buff chiến đấu cho Dân Quân dựa theo số lượng & cấp độ Tháp Canh + Đài Chiến Thần */
    getMilitiaBonusStats() {
      let towerLevels = 0;
      let shrineLevels = 0;
      for (const b of this.buildings) {
        if (!b.alive || !b.built) continue;
        const lv = Math.max(1, Math.floor(b.level || 1));
        if (b.type === "tower") towerLevels += lv;
        else if (b.type === "shrine") shrineLevels += lv;
      }
      return {
        hpBonus: Math.min(180, towerLevels * 18 + shrineLevels * 24),
        atkBonus: Math.min(28, towerLevels * 2 + shrineLevels * 4),
      };
    }

    getBuildingCount(type) {
      return this.buildings.filter((b) => b && b.alive && b.type === type).length;
    }

    getBuildingLimit(type) {
      return BUILDING_LIMITS[type] || 99;
    }

    canBuildMore(type) {
      return this.getBuildingCount(type) < this.getBuildingLimit(type);
    }

    getDemolishRefund(bld) {
      const def = (bld && bld.def) || (bld && BUILDING_DEFS[bld.type]) || null;
      if (!def) return { wood: 0, stone: 0, mana: 0 };
      const lvl = Math.max(1, Math.floor(bld.level || 1));
      const rate = lvl >= 2 ? 0.75 : 0.5;
      return {
        wood: Math.round((def.woodCost || 0) * rate),
        stone: Math.round((def.stoneCost || 0) * rate),
        mana: Math.round((def.manaCost || 0) * rate),
      };
    }

    getMaxPop() {
      let cap = this.basePop;
      for (const b of this.buildings) {
        if (b.alive && b.built) {
          const lvl = b.level || 1;
          cap += b.def.popBonus + (b.def.popBonus > 0 ? (lvl - 1) * 2 : 0);
        }
      }
      return Math.min(MAX_TOTAL_POP, cap);
    }

    /** Tổng dân số thực tế của làng = dân đang hiển thị trên đảo + dân hậu phương */
    getTotalPop(villagers = []) {
      const visibleAlive = Array.isArray(villagers)
        ? villagers.filter((v) => v && v.alive).length
        : 0;
      const reserve = Math.max(0, Math.floor(this.reservePop || 0));
      return visibleAlive + reserve;
    }

    /** Tính & đồng bộ toàn bộ Cộng Hưởng Quy Hoạch Làng + Hào Quang Quy Hoạch (Bước 3) */
    refreshSynergies() {
      if (global.BW2Blessings && typeof global.BW2Blessings.computeBuildingSynergies === "function") {
        this.synergies = global.BW2Blessings.computeBuildingSynergies(this.buildings, this.altar);
      } else {
        this.synergies = { byId: {}, links: [], academyManaRegen: 0, academyLearnBonus: 0, portGranaryBonus: 0, martialGarrisonCount: 0 };
      }
      if (global.BW2Blessings && typeof global.BW2Blessings.computePlanningAura === "function") {
        this.planningAura = global.BW2Blessings.computePlanningAura(this.buildings, this.altar);
      } else {
        this.planningAura = {
          mode: "balanced",
          label: "Quy hoạch Hài Hòa",
          faithRegenMult: 1.0,
          impressBonus: 0,
          towerDmgMult: 1.0,
          alignmentDriftPerMin: 0,
        };
      }
      return this.synergies;
    }

    getPlanningAura() {
      if (!this.planningAura) this.refreshSynergies();
      return this.planningAura;
    }

    getBuildingSynergy(bld) {
      if (!bld) return null;
      if (!this.synergies) this.refreshSynergies();
      return (this.synergies && this.synergies.byId && this.synergies.byId[bld.id]) || null;
    }

    /** Hệ số nhân tốc độ/sản lượng lúa từ các Kho lương thực (tăng theo cấp 1-3 & Cảng Trù Phú) */
    getGrainMultiplier() {
      let bonus = 0;
      for (const b of this.buildings) {
        if (b.alive && b.built && b.type === "granary") {
          const lvl = b.level || 1;
          bonus += lvl === 1 ? 0.45 : lvl === 2 ? 0.75 : 1.1;
        }
      }
      const portBonus = this.synergies ? this.synergies.portGranaryBonus || 0 : 0;
      return 1 + bonus + portBonus;
    }

    /** Hệ số tăng tốc độ lao động & lớn nhanh của dân làng từ Trường Học (Cấp 1-3, tối đa 1.75x) */
    getSchoolSpeedMult() {
      let bonus = 0;
      for (const b of this.buildings) {
        if (b.alive && b.built && b.type === "school") {
          const lvl = Math.max(1, Math.floor(b.level || 1));
          bonus += 0.18 * (1 + (lvl - 1) * 0.4);
        }
      }
      return Math.min(1.75, 1 + bonus);
    }

    /** Hệ số tăng tốc độ học phép của Sói Thần từ Trường Học (Cấp 1-3 & Học Viện Thánh Điện) */
    getSchoolSpellLearnMult() {
      let bonus = 0;
      for (const b of this.buildings) {
        if (b.alive && b.built && b.type === "school") {
          const lvl = Math.max(1, Math.floor(b.level || 1));
          bonus += 0.45 * (1 + (lvl - 1) * 0.45);
        }
      }
      const acadBonus = this.synergies ? this.synergies.academyLearnBonus || 0 : 0;
      return Math.min(2.75, 1 + bonus + acadBonus);
    }

    /** Tổng Độ tráng lệ / Uy Danh ★ (Impressiveness) của đế chế */
    getImpressiveness() {
      let score = this.baseImpressiveness + Math.max(0, Math.floor(this.petitionImpressivenessBonus || 0));
      for (const b of this.buildings) {
        if (b.alive && b.built) {
          const lvl = b.level || 1;
          score += Math.round(b.def.impressiveness * (1 + (lvl - 1) * 0.45));
        }
      }
      if (this.planningAura && Number.isFinite(this.planningAura.impressBonus)) {
        score += Math.max(0, Math.round(this.planningAura.impressBonus));
      }
      if (Number.isFinite(this._alignment) && this._alignment > 0) {
        score += Math.round((Math.min(100, this._alignment) / 100) * 40);
      }
      return score;
    }

    /** Trả về danh sách mốc Độ Tráng Lệ mới vượt qua mà chưa nhận thưởng */
    getUnclaimedImpressMilestones(claimedList = []) {
      const imp = this.getImpressiveness();
      const claimed = new Set(Array.isArray(claimedList) ? claimedList.map((n) => Number(n)) : []);
      return IMPRESSIVENESS_MILESTONES.filter((m) => imp >= m && !claimed.has(m));
    }

    /** Bước 1: 4 Tầng Vòng Ảnh Hưởng theo Uy Danh ★ (0 / 180 / 380 / 650) */
    getInfluenceTier() {
      const imp = this.getImpressiveness();
      let tier = 1;
      let label = "Làng Khởi Nguyên";
      let nextReq = 180;
      if (imp >= 650) {
        tier = 4;
        label = "Chủ Quyền Toàn Đảo";
        nextReq = null;
      } else if (imp >= 380) {
        tier = 3;
        label = "Thánh Địa Phồn Vinh";
        nextReq = 650;
      } else if (imp >= 180) {
        tier = 2;
        label = "Lãnh Địa Mở Rộng";
        nextReq = 380;
      }
      return { tier, label, nextReq, impressiveness: imp };
    }

    /** Giai đoạn 4: 4 Kỷ Nguyên Văn Minh (Bộ Lạc Sơ Khai -> Làng Biển Thịnh Vượng -> Thánh Địa Đảo -> Đế Chế Huyền Thoại) */
    getCivilizationEra() {
      const imp = this.getImpressiveness();
      if (imp >= 550) {
        return { era: 4, id: "mythic_empire", icon: "👑", name: "Đế Chế Huyền Thoại", nextReq: null, workMult: 1.22, faithMult: 1.22, canAscend: true, impressiveness: imp };
      }
      if (imp >= 280) {
        return { era: 3, id: "island_sanctuary", icon: "⛩", name: "Thánh Địa Đảo", nextReq: 550, workMult: 1.14, faithMult: 1.15, canAscend: false, impressiveness: imp };
      }
      if (imp >= 120) {
        return { era: 2, id: "prosperous_port", icon: "⛵", name: "Làng Biển Thịnh Vượng", nextReq: 280, workMult: 1.08, faithMult: 1.08, canAscend: false, impressiveness: imp };
      }
      return { era: 1, id: "primal_tribe", icon: "🏕", name: "Bộ Lạc Sơ Khai", nextReq: 120, workMult: 1.0, faithMult: 1.0, canAscend: false, impressiveness: imp };
    }

    /** Bán kính Vòng Ảnh Hưởng thực tế trên bản đồ (mở rộng mượt theo Uy Danh ★ qua 4 tầng) */
    getInfluenceRadii() {
      const tierInfo = this.getInfluenceTier();
      const imp = tierInfo.impressiveness;
      // Tầng 1: 580x360 -> Tầng 2 (180★): 780x480 -> Tầng 3 (380★): 980x590 -> Tầng 4 (650★): 1160x685
      const frac = Math.max(0, Math.min(1, imp / 650));
      const rx = Math.round(560 + frac * 600);
      const ry = Math.round(350 + frac * 335);
      return {
        tier: tierInfo.tier,
        tierName: tierInfo.label,
        nextThreshold: tierInfo.nextReq,
        impressiveness: imp,
        rx,
        ry,
      };
    }

    /** Kiểm tra tọa độ (x, y) có nằm trong Vòng Ảnh Hưởng hiện tại quanh Đền Thờ không */
    isInsideInfluence(x, y, centerX = null, centerY = null) {
      const cx = Number.isFinite(centerX) ? centerX : this.altar ? this.altar.x : 1440;
      const cy = Number.isFinite(centerY) ? centerY : this.altar ? this.altar.y : 881;
      const { rx, ry } = this.getInfluenceRadii();
      if (rx <= 0 || ry <= 0) return true;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      return dx * dx + dy * dy <= 1.0;
    }

    /** Hệ số mở rộng Vòng ảnh hưởng theo Độ tráng lệ (tăng rõ rệt khi có Kỳ quan!) */
    getInfluenceScale() {
      const imp = this.getImpressiveness();
      return Math.min(1.35, 0.92 + (imp / 650) * 0.43);
    }

    /** Bước 3: Chi phí xây dựng lũy tiến (+18% mỗi công trình cùng loại đã có; riêng Kỳ Quan giữ giá gốc) */
    getBuildingCost(type) {
      const def = BUILDING_DEFS[type];
      if (!def) return null;
      const count = this.getBuildingCount(type);
      const mult = type === "wonder" ? 1 : Math.pow(1.18, Math.max(0, count));
      return {
        wood: Math.round((def.woodCost || 0) * mult),
        stone: Math.round((def.stoneCost || 0) * mult),
        mana: Math.round((def.manaCost || 0) * mult),
        count,
        scalePct: Math.round((mult - 1) * 100),
      };
    }

    canAffordBuilding(type) {
      const cost = this.getBuildingCost(type);
      if (!cost) return false;
      return this.wood >= cost.wood && this.stone >= cost.stone && this.mana >= cost.mana;
    }

    placeBlueprint(type, x, y, particles, sfx) {
      const def = BUILDING_DEFS[type];
      if (!def) return null;
      if (!this.canBuildMore(type)) {
        const limit = this.getBuildingLimit(type);
        if (sfx) sfx.error();
        if (particles) {
          particles.spawnText(x, y - 28, `Đã đạt giới hạn tối đa (${limit})!`, "#ff7c61", 20);
        }
        return false;
      }
      const cost = this.getBuildingCost(type);
      if (!this.canAffordBuilding(type)) {
        if (sfx) sfx.error();
        if (particles) {
          const parts = [];
          if (cost.wood > 0) parts.push(`${cost.wood} Gỗ`);
          if (cost.stone > 0) parts.push(`${cost.stone} Đá`);
          if (cost.mana > 0) parts.push(`${cost.mana} Đức Tin`);
          particles.spawnText(x, y - 28, `Cần ${parts.join(" + ")}!`, "#ff7c61", 20);
        }
        return null;
      }

      this.wood -= cost.wood;
      this.stone -= cost.stone;
      this.mana -= cost.mana;

      const bld = new Building({
        type,
        x,
        y,
        sprites: this.sprites,
        built: false,
      });
      this.buildings.push(bld);
      if (sfx) sfx.blueprint();
      if (particles) {
        particles.spawnRing(x, y, 48, "#72e8f7");
        particles.spawnText(x, y - 54, `Đặt bản thiết kế ${def.name}!`, "#9ef4ff", 20);
      }
      return bld;
    }

    demolishBuilding(bld, particles, sfx, villagers = null) {
      if (!bld || !bld.alive) return null;
      const refund = this.getDemolishRefund(bld);
      const bx = bld.x;
      const by = bld.y;

      bld.alive = false;
      this.buildings = this.buildings.filter((b) => b && b !== bld && b.alive);

      if (refund.wood > 0) this.addWood(refund.wood, { skipMultiplier: true });
      if (refund.stone > 0) this.addStone(refund.stone, { skipMultiplier: true });
      if (refund.mana > 0) this.addMana(refund.mana);

      if (sfx && typeof sfx.hit === "function") sfx.hit(false);
      if (particles) {
        if (typeof particles.spawnRing === "function") {
          particles.spawnRing(bx, by - 12, 68, "#f0b878");
        }
        for (let i = 0; i < 16; i++) {
          particles.spawn(bx + (Math.random() - 0.5) * 44, by - 14 - Math.random() * 34, {
            vx: (Math.random() - 0.5) * 120,
            vy: -36 - Math.random() * 72,
            size: 4,
            color: i % 3 === 0 ? "#d9b88c" : i % 3 === 1 ? "#8a98a0" : "#7a5436",
            life: 0.62,
            gravity: 210,
          });
        }
        const parts = [];
        if (refund.wood > 0) parts.push(`+${refund.wood} Gỗ`);
        if (refund.stone > 0) parts.push(`+${refund.stone} Đá`);
        if (refund.mana > 0) parts.push(`+${refund.mana} Mana`);
        const refundText = parts.length > 0 ? parts.join(" · ") : "+0";
        particles.spawnText(bx, by - (bld.h || 72) - 4, `🔨 Đã phá dỡ (${refundText})`, "#ffd6a0", 21);
      }

      if (typeof this.recalcImpressiveness === "function") {
        this.recalcImpressiveness();
      }
      if (typeof this.refreshSynergies === "function") {
        this.refreshSynergies();
      }
      if (this.altar && typeof this.altar.syncMaxHp === "function") {
        this.altar.syncMaxHp(this.buildings);
      }

      const newMaxPop = this.getMaxPop();
      const visibleAlive = Array.isArray(villagers)
        ? villagers.filter((v) => v && v.alive).length
        : 0;
      const reserve = Math.max(0, Math.floor(this.reservePop || 0));
      if (reserve > 0) {
        const maxAllowedReserve = Math.max(0, newMaxPop - visibleAlive);
        if (reserve > maxAllowedReserve) {
          this.reservePop = maxAllowedReserve;
        }
      }

      return refund;
    }

    getSpellCost(spellKey) {
      const base = SPELL_COSTS[spellKey] ?? 0;
      if (base <= 0) return 0;
      const omen = this.getActiveOmen();
      const boon = this.getBoonBonuses();
      const isCoreSpell = spellKey === "rain" || spellKey === "lightning";
      const omenSpellReduce = omen && Number.isFinite(omen.spellCostReducePct) && isCoreSpell ? omen.spellCostReducePct : 0;
      const boonSpellReduce = boon && Number.isFinite(boon.spellCostReducePct) && isCoreSpell ? boon.spellCostReducePct : 0;
      const reducePct = Math.min(50, Math.max(0, (Number(this._apexSpellCostReducePct) || 0) + omenSpellReduce + boonSpellReduce));
      return Math.max(1, Math.round(base * (1 - reducePct / 100)));
    }

    canCastSpell(spellKey) {
      const cost = this.getSpellCost(spellKey);
      return this.mana >= cost;
    }

    spendManaForSpell(spellKey, x, y, particles, sfx) {
      const cost = this.getSpellCost(spellKey);
      if (this.mana < cost) {
        if (sfx) sfx.error();
        if (particles) {
          particles.spawnText(x, Math.max(48, y - 34), `Thiếu Mana! (Cần ${cost})`, "#ff7c61", 21);
        }
        return false;
      }
      this.mana = Math.max(0, this.mana - cost);
      return true;
    }

    getDoctrineHarvestMult(opts = null) {
      if (opts && opts.skipMultiplier) return 1;
      const doc = this._doctrine;
      if (!doc || !doc.harvestBonusPct) return 1;
      if (doc.id === "evil") return 1 + Math.max(0, Number(doc.harvestBonusPct) || 0) / 100;
      if (doc.id === "neutral" && opts && opts.fromHarvest) {
        return 1 + Math.max(0, Number(doc.harvestBonusPct) || 0) / 100;
      }
      return 1;
    }

    addWood(amount, opts = null) {
      const seasonMult = opts && opts.skipMultiplier ? 1 : this.seasonId === "autumn" ? 1.3 : 1;
      const docMult = this.getDoctrineHarvestMult(opts);
      const mult = opts && opts.skipMultiplier ? 1 : (1 + Math.max(0, Number(this._apexHarvestBonusPct) || 0) / 100) * seasonMult * docMult;
      const cap = this.getResourceCap();
      this.wood = Math.min(cap, Math.max(0, this.wood + Math.round(amount * mult)));
    }

    addStone(amount, opts = null) {
      const docMult = this.getDoctrineHarvestMult(opts);
      const mult = opts && opts.skipMultiplier ? 1 : (1 + Math.max(0, Number(this._apexHarvestBonusPct) || 0) / 100) * docMult;
      const cap = this.getResourceCap();
      this.stone = Math.min(cap, Math.max(0, this.stone + Math.round(amount * mult)));
    }

    addGrain(amount, opts = null) {
      const seasonMult = opts && opts.skipMultiplier ? 1 : this.seasonId === "autumn" ? 1.3 : 1;
      const docMult = this.getDoctrineHarvestMult(opts);
      const harvestMult = opts && opts.skipMultiplier ? 1 : (1 + Math.max(0, Number(this._apexHarvestBonusPct) || 0) / 100) * seasonMult * docMult;
      const mult = opts && opts.skipMultiplier ? 1 : this.getGrainMultiplier() * harvestMult;
      const cap = this.getResourceCap();
      this.grain = Math.min(cap, Math.max(0, this.grain + Math.round(amount * mult)));
      if (this.grain > 0 && this.starving) this.starving = false;
    }

    addMana(amount, opts = null) {
      const gain = Number(amount) || 0;
      let convertedImp = 0;
      const overflow = Math.max(0, this.mana + gain - this.maxMana);
      if (opts && opts.overflowToDiamond && overflow >= 8) {
        convertedImp = Math.max(1, Math.min(8, Math.floor(overflow / 8)));
        this.petitionImpressivenessBonus = (this.petitionImpressivenessBonus || 0) + convertedImp;
        const particles = opts.particles || null;
        if (particles && typeof particles.spawnText === "function") {
          const tx = this.altar ? this.altar.x : (opts.creature && opts.creature.x) || 0;
          const ty = this.altar ? this.altar.y - 116 : ((opts.creature && opts.creature.y) || 0) - 96;
          particles.spawnText(tx, ty, `+${convertedImp}★ Uy Danh (Đức Tin tràn đầy)`, "#ffe885", 20);
        }
      }
      this.mana = Math.min(this.maxMana, Math.max(0, this.mana + gain));
      return { overflow, convertedDiamonds: 0, convertedImp };
    }

    update(dt, particles, creature = null, villagers = [], sfx = null, onSpawnFeast = null, weatherKind = "sunny", seasonId = null) {
      if (seasonId) this.seasonId = seasonId;
      if (creature) {
        this.recalculateMaxMana(creature);
        this._alignment = Number.isFinite(creature.alignment) ? Math.max(-100, Math.min(100, creature.alignment)) : 0;
        if (Math.abs(this._alignment) >= 18) {
          this._alignPulseTimer = (this._alignPulseTimer || 0) + dt;
          if (this._alignPulseTimer >= 14.0) {
            this._alignPulseTimer = 0;
            const doc = typeof creature.getAlignmentDoctrine === "function" ? creature.getAlignmentDoctrine() : null;
            if (this._alignment > 0) this.shiftPulse(+1, -1, doc);
            else this.shiftPulse(-1, +1, doc);
          }
        }
      }
      const syn = this.refreshSynergies();
      const endingBuff = this.getEndingBuffs();
      const boonBuff = this.getBoonBonuses();
      if (this.altar) {
        this.altar.syncMaxHp(this.buildings);
        if (this.altar.hitFlash > 0) this.altar.hitFlash = Math.max(0, this.altar.hitFlash - dt);
        if (this.altar.shakeTimer > 0) this.altar.shakeTimer = Math.max(0, this.altar.shakeTimer - dt);
        const blockBuildingRegen = Boolean(this._activeChallenge && this._activeChallenge.disableBuildingRegen);
        if (!blockBuildingRegen && this.altar.hp > 0 && this.altar.hp < this.altar.maxHp && this.altar.hitFlash <= 0) {
          const endAltarMult = endingBuff && Number.isFinite(endingBuff.altarRegenMult) ? endingBuff.altarRegenMult : 1.0;
          const boonAltarMult = boonBuff && Number.isFinite(boonBuff.altarRegenMult) ? boonBuff.altarRegenMult : 1.0;
          const altarRegen = (this.festivalTimer > 0 ? 14 : 3.2) * endAltarMult * boonAltarMult;
          this.altar.hp = Math.min(this.altar.maxHp, this.altar.hp + altarRegen * dt);
        }
      }
      // Đền thờ trung tâm tự hồi phục Tinh Thần Lực (tăng thêm theo Kỳ Quan, Đài Thần, Học Viện, Sói Mức 10 & x2 trong Lễ Hội!)
      let wonderRate = 0;
      let shrineRate = 0;
      for (const b of this.buildings) {
        if (!b.alive || !b.built) continue;
        const lv = Math.max(1, Math.floor(b.level || 1));
        if (b.type === "wonder") wonderRate += 2.5 + (lv - 1) * 1.2;
        else if (b.type === "shrine") shrineRate += 0.8 + (lv - 1) * 0.4;
      }
      const academyRegen = syn ? syn.academyManaRegen || 0 : 0;
      const apexRegen = creature && typeof creature.isApexUnlocked === "function" && creature.isApexUnlocked() ? 1.5 : 0;
      const festMult = this.festivalTimer > 0 ? 2.0 : 1.0;
      const docManaMult =
        this._doctrine && Number.isFinite(this._doctrine.manaRegenMult) ? this._doctrine.manaRegenMult : 1.0;
      const pulseState = this.getPulseState();
      const pulseFaithMult = pulseState && Number.isFinite(pulseState.faithRateMult) ? pulseState.faithRateMult : 1.0;
      const devotionDoctrineMult =
        this._doctrine &&
        Number.isFinite(this._doctrine.devotionFaithBonusPct) &&
        this._doctrine.devotionFaithBonusPct > 0 &&
        pulseState &&
        pulseState.devotion >= 60
          ? 1 + this._doctrine.devotionFaithBonusPct / 100
          : 1.0;
      const activeOmen = this.getActiveOmen();
      const omenFaithMult = activeOmen && Number.isFinite(activeOmen.faithRegenMult) ? activeOmen.faithRegenMult : 1.0;
      const endFaithMult = endingBuff && Number.isFinite(endingBuff.faithRegenMult) ? endingBuff.faithRegenMult : 1.0;
      const boonFaithMult = boonBuff && Number.isFinite(boonBuff.faithRegenMult) ? boonBuff.faithRegenMult : 1.0;
      let devotedOmenRegen = 0;
      if (activeOmen && Number.isFinite(activeOmen.devotedFaithBonus) && Array.isArray(villagers)) {
        const devotedCnt = villagers.filter((v) => v && v.alive && v.devotedMark).length;
        devotedOmenRegen = Math.min(2.1, devotedCnt * activeOmen.devotedFaithBonus);
      }
      if (this.festivalTimer > 0 && this.villagePulse && this.villagePulse.dread > 10) {
        this.villagePulse.dread = Math.max(10, this.villagePulse.dread - 0.65 * dt);
      }
      this.addMana(
        ((1.2 + wonderRate + shrineRate + academyRegen + apexRegen) *
          0.55 *
          festMult *
          docManaMult *
          pulseFaithMult *
          devotionDoctrineMult *
          omenFaithMult *
          endFaithMult *
          boonFaithMult +
          devotedOmenRegen) *
          dt
      );

      // Tiêu thụ Lúa nuôi dân định kỳ mỗi 15 giây (Mùa Đông tốn hơn; cạn Lúa -> đói lương thực, làm chậm -25%)
      const totalPopUpkeep = this.getTotalPop(villagers);
      if (totalPopUpkeep > 0) {
        this.grainUpkeepTimer = (this.grainUpkeepTimer || 0) + dt;
        if (this.grainUpkeepTimer >= 15.0) {
          this.grainUpkeepTimer -= 15.0;
          const perPop = this.seasonId === "winter" ? 1.2 : 0.75;
          const upkeep = Math.max(1, Math.round(totalPopUpkeep * perPop));
          this.grain = Math.max(0, this.grain - upkeep);
          if (this.grain <= 0) {
            this.starving = true;
            if (particles && this.altar) {
              particles.spawnText(this.altar.x, this.altar.y - 102, "⚠ THIẾU LƯƠNG THỰC! Dân làm chậm -25%", "#ff8a66", 20);
            }
          } else {
            this.starving = false;
          }
        } else if (this.grain > 0 && this.starving) {
          this.starving = false;
        }
      } else {
        this.starving = false;
      }

      const bCtx = { creature, villagers, sfx, village: this, particles, onSpawnFeast, weatherKind };

      // Cập nhật Lễ Hội Làng & tích lũy Phúc Lành khi làng no ấm
      if (this.altar) {
        this.altar.festivalActive = this.festivalTimer > 0;
      }
      if (this.festivalTimer > 0) {
        this.festivalTimer = Math.max(0, this.festivalTimer - dt);
        this.festivalLanternTick -= dt;
        if (this.festivalLanternTick <= 0 && particles && this.altar) {
          this.festivalLanternTick = 0.34;
          particles.spawn(this.altar.x + (Math.random() - 0.5) * 140, this.altar.y - 10 + (Math.random() - 0.5) * 32, {
            vx: (Math.random() - 0.5) * 18,
            vy: -38 - Math.random() * 24,
            size: 4.5,
            color: Math.random() < 0.55 ? "#ffe27a" : "#ff7b52",
            life: 1.6,
            gravity: -6,
          });
        }
        this.festivalOfferingTick -= dt;
        if (this.festivalOfferingTick <= 0 && this.altar) {
          this.festivalOfferingTick = 4.6;
          this.addMana(12);
          this.petitionImpressivenessBonus = Math.max(0, Math.floor(this.petitionImpressivenessBonus || 0)) + 3;
          if (particles) {
            particles.spawnRing(this.altar.x, this.altar.y - 10, 96, "#ffe27a");
            particles.spawnText(this.altar.x, this.altar.y - 98, "🏮 Cống phẩm Lễ Hội: +12 Đức Tin · +3★", "#ffe27a", 21);
          }
        }
        if (this.festivalTimer <= 0 && particles && this.altar) {
          particles.spawnText(this.altar.x, this.altar.y - 96, "✨ Lễ Hội Làng khép lại trong hân hoan!", "#9ef5c8", 21);
        }
      } else {
        const alivePop = this.getTotalPop(villagers);
        if (alivePop >= 3 && this.grain >= 20) {
          // Tích lũy Phúc Lành thụ động khi làng an bình & đủ lương thực (tính cả dân hậu phương)
          this.addFestivalBlessing((0.45 + Math.min(1.1, alivePop * 0.04)) * dt, bCtx);
        }
      }

      // Học thuyết Thánh Đảo / Trung Lập: tự hồi máu công trình & Đền Thờ + Khiên Lễ Hội -25% sát thương
      const activeDoctrine =
        creature && typeof creature.getAlignmentDoctrine === "function" ? creature.getAlignmentDoctrine() : this._doctrine;
      const holyFestShield = Boolean(this.festivalTimer > 0 && activeDoctrine && activeDoctrine.festivalReducePct > 0);
      if (this.altar) {
        this.altar.festivalHolyShield = holyFestShield;
      }
      const disableBuildingRegen = Boolean(this._activeChallenge && this._activeChallenge.disableBuildingRegen);
      const regenPct = disableBuildingRegen
        ? 0
        : activeDoctrine && activeDoctrine.buildingRegenPct > 0
          ? this.festivalTimer > 0
            ? 2.5
            : activeDoctrine.buildingRegenPct
          : 0;
      if (regenPct > 0 && this.altar && this.altar.hp > 0 && this.altar.hp < this.altar.maxHp) {
        this.altar.hp = Math.min(this.altar.maxHp, this.altar.hp + (regenPct / 100) * this.altar.maxHp * dt);
      }

      for (const b of this.buildings) {
        if (b.alive) {
          b.festivalHolyShield = holyFestShield;
          if (regenPct > 0 && b.built && !b.isRuin && b.hp > 0 && b.hp < b.maxHp) {
            b.hp = Math.min(b.maxHp, b.hp + (regenPct / 100) * b.maxHp * dt);
          }
          b.update(dt, particles, bCtx);
        }
      }
      this.buildings = this.buildings.filter((b) => b.alive);
    }
  }

  const WONDER_RELICS = {
    eternal_frost: {
      id: "eternal_frost",
      name: "❄️ Sương Giá Vĩnh Cửu",
      desc: "Làm dịu cơn cuồng nộ của Kraken & Hải Thú (-18% tốc độ di chuyển & tấn công)",
    },
    ancient_forge: {
      id: "ancient_forge",
      name: "🔥 Lò Đúc Cổ Thần",
      desc: "+20% tốc độ xây dựng & +25% sản lượng Gỗ/Đá toàn đảo",
    },
    celestial_beacon: {
      id: "celestial_beacon",
      name: "🗼 Hải Đăng Thiên Nhãn",
      desc: "Kỳ Quan tỏa Thánh Quang dẫn đường (+25% hồi Đức Tin & soi sáng toàn bờ biển ban đêm)",
    },
  };

  const IMPRESSIVENESS_MILESTONES = [300, 600, 1000, 1500, 2200, 3000];

  global.BW2 = global.BW2 || {};
  global.BW2.WONDER_RELICS = WONDER_RELICS;
  global.BW2.IMPRESSIVENESS_MILESTONES = IMPRESSIVENESS_MILESTONES;
  global.BW2.SPELL_COSTS = SPELL_COSTS;
  global.BW2.MAX_TOTAL_POP = MAX_TOTAL_POP;
  global.BW2.BUILDING_LIMITS = BUILDING_LIMITS;
  global.BW2.BUILDING_DEFS = BUILDING_DEFS;
  global.BW2.PROFESSION_INFO = PROFESSION_INFO;
  global.BW2.createVillageSprites = createVillageSprites;
  global.BW2.TownAltar = TownAltar;
  global.BW2.Building = Building;
  global.BW2.VillageManager = VillageManager;
})(window);

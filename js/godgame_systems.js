/**
 * js/godgame_systems.js
 * Hệ thống thuần logic Godgame (Black & White 2) cho Đảo Thần Thoại:
 * 1. Cờ Nhu Cầu nổi trực tiếp trên làng (Desire Flags)
 * 2. Nhận diện cử chỉ xúc giác trên Sói Thần (Xoa đầu Khen / Gõ nhắc Phạt)
 * 3. Đích đến văn minh: 4 Kỷ Nguyên, Thuyền Hành Hương / Triều Cống & Khải Hoàn Văn Minh
 * 4. Hồ sơ hiển thị Thiện – Ác trực quan cho Đền Thờ, Nhà Dân & Ngoại hình Sói Thần
 * 5. Định dạng mốc lịch Năm / Mùa thống nhất (thay thế hoàn toàn mốc Đợt 0)
 */
(function (global) {
  "use strict";

  global.BW2 = global.BW2 || {};

  const SEASON_NAMES = ["Xuân", "Hạ", "Thu", "Đông"];

  /** Định dạng mốc thời gian Năm / Mùa thống nhất cho Biên Niên Sử & Sổ Nhân Quả */
  function formatCalendarStamp(year = 1, seasonIndex = 0) {
    const y = Number.isFinite(Number(year)) ? Math.max(1, Math.floor(Number(year))) : 1;
    const idx = Number.isFinite(Number(seasonIndex)) ? ((Math.floor(Number(seasonIndex)) % 4) + 4) % 4 : 0;
    return `Năm ${y} · Mùa ${SEASON_NAMES[idx]}`;
  }

  /**
   * Tính danh sách Cờ Nhu Cầu nổi trên làng (tối đa 3 cờ ưu tiên cao nhất, tránh rối màn hình).
   * @param {object} state
   * @returns {Array<{id:string, kind:string, icon:string, label:string, shortLabel:string, urgent:boolean, color:string, x:number, y:number, hint:string}>}
   */
  function computeVillageDesires(state = {}) {
    const pop = Math.max(0, Number(state.pop) || 0);
    const popCap = Math.max(4, Number(state.popCap) || 10);
    const food = Math.max(0, Number(state.food) || 0);
    const wood = Math.max(0, Number(state.wood) || 0);
    const stone = Math.max(0, Number(state.stone) || 0);
    const mana = Math.max(0, Number(state.mana) || 0);
    const maxMana = Math.max(100, Number(state.maxMana) || 250);
    const priests = Math.max(0, Number(state.priests) || 0);
    const festival = Math.max(0, Number(state.festival) || 0);
    const seasonId = state.seasonId || "spring";
    const buildings = Array.isArray(state.buildings) ? state.buildings : [];
    const altar = state.altar || { x: 1440, y: 881 };
    const farmAnchor = state.farmAnchor || { x: altar.x, y: altar.y + 230 };

    const builtOf = (type) => buildings.find((b) => b && b.alive !== false && b.built && b.type === type) || null;
    const unbuiltSite = buildings.find((b) => b && b.alive !== false && !b.built) || null;

    const desires = [];

    // 1. Nhu cầu Lúa (ưu tiên cao nhất — đặc biệt trước/trong mùa Đông)
    const foodNeedThreshold = seasonId === "winter" || seasonId === "autumn" ? Math.max(30, pop * 7.5) : Math.max(24, pop * 5.5);
    const foodUrgentThreshold = Math.max(14, pop * 3.0);
    if (food < foodNeedThreshold) {
      const granary = builtOf("granary");
      const anchor = granary ? { x: granary.x, y: granary.y - 68 } : { x: farmAnchor.x, y: farmAnchor.y - 42 };
      const urgent = food < foodUrgentThreshold;
      desires.push({
        id: "desire_food",
        kind: "food",
        priority: urgent ? 100 : 80,
        icon: "🌾",
        label: urgent ? "Đói Lúa!" : "Cần Lúa",
        shortLabel: urgent ? "Đói!" : "Lúa",
        urgent,
        color: urgent ? "#ff6f59" : "#ffd666",
        x: anchor.x,
        y: anchor.y,
        anchorKey: granary ? `b_${granary.x}_${granary.y}` : "farm",
        hint: "Niệm ☁ Mưa lên ruộng hoặc thả dân ra đồng/Bến Thuyền để tích trữ Lúa!",
      });
    }

    // 2. Nhu cầu Nhà Dân (sắp đầy hoặc đã đầy sức chứa dân)
    if (pop >= Math.max(4, popCap - 1)) {
      const house = builtOf("house");
      const anchor = house ? { x: house.x, y: house.y - 66 } : { x: altar.x - 110, y: altar.y - 64 };
      const urgent = pop >= popCap;
      desires.push({
        id: "desire_housing",
        kind: "housing",
        priority: urgent ? 92 : 68,
        icon: "🏠",
        label: urgent ? "Đầy Nhà!" : "Cần Nhà",
        shortLabel: "Nhà",
        urgent,
        color: urgent ? "#ff9f59" : "#9ce8ff",
        x: anchor.x,
        y: anchor.y,
        anchorKey: house ? `b_${house.x}_${house.y}` : "altar_left",
        hint: "Xây thêm Nhà Dân trong Vòng Ảnh Hưởng để làng tiếp tục sinh dân và đón Khách Hành Hương!",
      });
    }

    // 3. Nhu cầu Gỗ / Đá (có công trình chờ xây mà thiếu vật liệu hoặc kho quá cạn)
    const needWood = wood < 22;
    const needStone = stone < 14;
    if ((unbuiltSite && (wood < 35 || stone < 20)) || (needWood && needStone)) {
      const anchor = unbuiltSite ? { x: unbuiltSite.x, y: unbuiltSite.y - 62 } : { x: altar.x + 92, y: altar.y - 68 };
      const isStoneFocus = !needWood && needStone;
      desires.push({
        id: "desire_materials",
        kind: "materials",
        priority: unbuiltSite ? 76 : 58,
        icon: isStoneFocus ? "🪨" : "🪵",
        label: unbuiltSite ? "Cần Thợ/Gỗ" : isStoneFocus ? "Cần Đá" : "Cần Gỗ",
        shortLabel: isStoneFocus ? "Đá" : "Gỗ",
        urgent: Boolean(unbuiltSite && wood < 15),
        color: "#e6b87a",
        x: anchor.x,
        y: anchor.y,
        anchorKey: unbuiltSite ? `b_${unbuiltSite.x}_${unbuiltSite.y}` : "altar_right",
        hint: "Nhấc dân thả vào Rừng/Mỏ Đá hoặc nhấc trực tiếp Cây/Đá thả vào công trình để giúp dân!",
      });
    }

    // 4. Nhu cầu Cầu Nguyện / Đức Tin
    if (mana < maxMana * 0.36 && (priests <= 0 || festival < 30)) {
      const shrine = builtOf("shrine");
      const anchor = shrine ? { x: shrine.x, y: shrine.y - 68 } : { x: altar.x, y: altar.y - 104 };
      const urgent = mana < maxMana * 0.16;
      desires.push({
        id: "desire_prayer",
        kind: "prayer",
        priority: urgent ? 84 : 54,
        icon: "✦",
        label: "Cầu Nguyện",
        shortLabel: "Đức Tin",
        urgent,
        color: "#7cf5ff",
        x: anchor.x,
        y: anchor.y,
        anchorKey: shrine ? `b_${shrine.x}_${shrine.y}` : "altar",
        hint: "Thả 1 dân vào Đền Thờ/Đài Thần để cầu nguyện, hoặc dâng tài nguyên lên Đền lấy Đức Tin!",
      });
    }

    // Sắp xếp theo độ ưu tiên & giữ tối đa 3 cờ gọn gàng
    desires.sort((a, b) => b.priority - a.priority);
    const selected = desires.slice(0, 3);

    // Tách ngang nhẹ nếu có 2 cờ rơi sát nhau (< 62px)
    for (let i = 1; i < selected.length; i++) {
      for (let j = 0; j < i; j++) {
        if (Math.hypot(selected[i].x - selected[j].x, selected[i].y - selected[j].y) < 62) {
          selected[i].x += 58;
        }
      }
    }

    return selected;
  }

  /**
   * 4 Kỷ Nguyên Văn Minh & điều kiện Khải Hoàn Văn Minh (đích đến Godgame phi-wave).
   */
  const CIVILIZATION_ERAS = [
    { index: 1, minImp: 0, nextReq: 180, name: "Làng Khởi Nguyên", icon: "🌱" },
    { index: 2, minImp: 180, nextReq: 380, name: "Thánh Địa Phồn Vinh", icon: "🏛" },
    { index: 3, minImp: 380, nextReq: 650, name: "Vương Quốc Huyền Thoại", icon: "👑" },
    { index: 4, minImp: 650, nextReq: null, name: "Đế Chế Bất Tử", icon: "✨" },
  ];

  function evaluateCivilizationEra(state = {}) {
    const imp = Math.max(0, Number(state.impressiveness) || 0);
    const pop = Math.max(0, Number(state.pop) || 0);
    const hasWonder = Boolean(state.hasWonder);
    const influenceTier = Math.max(1, Number(state.influenceTier) || 1);
    const alignment = Math.max(-100, Math.min(100, Number(state.alignment) || 0));

    let era = CIVILIZATION_ERAS[0];
    for (let i = CIVILIZATION_ERAS.length - 1; i >= 0; i--) {
      if (imp >= CIVILIZATION_ERAS[i].minImp) {
        era = CIVILIZATION_ERAS[i];
        break;
      }
    }

    const prevReq = era.minImp;
    const progressPct = era.nextReq
      ? Math.max(0, Math.min(100, Math.round(((imp - prevReq) / Math.max(1, era.nextReq - prevReq)) * 100)))
      : 100;

    let victoryPath;
    if (alignment >= 15) {
      victoryPath = {
        id: "sanctuary",
        icon: "☀",
        title: "ĐẢO THÁNH ĐỊA BẤT TỬ",
        subtitle: "Ánh sáng Nhân Từ lan tỏa khắp đại dương",
        color: "#ffe27a",
        summary:
          "Bằng Đức Tin thuần khiết, Kỳ Quan uy nghi và lòng từ bi, Ngài cùng Sói Thần đã biến hòn đảo thành Thánh Địa vĩnh cửu mà muôn dân ngoài khơi tự tìm đến quy phục.",
        buffText: "Phúc Lành Vĩnh Cửu: +20% tốc hồi Đức Tin & Thuyền Hành Hương cập bến thường xuyên hơn.",
      };
    } else if (alignment <= -15) {
      victoryPath = {
        id: "dominion",
        icon: "🔥",
        title: "ĐẾ CHẾ HẮC ÁM VĨNH HẰNG",
        subtitle: "Uy quyền tuyệt đối khuất phục cả biển khơi",
        color: "#ff785a",
        summary:
          "Trước uy quyền sấm sét và Kỳ Quan sừng sững, khắp vùng biển đều kính sợ dâng cống phẩm về Đế Chế Hắc Ám bất khả xâm phạm của Ngài.",
        buffText: "Sắc Lệnh Vĩnh Cửu: Thuyền Triều Cống mang đậm Gỗ/Đá hơn & Sói Thần tăng +15% uy lực.",
      };
    } else {
      victoryPath = {
        id: "balance",
        icon: "⚖",
        title: "CÂN BẰNG THIÊN ĐỊA",
        subtitle: "Âm dương hòa hợp giữa ánh sáng và sấm sét",
        color: "#9ef7d4",
        summary:
          "Vừa che chở vừa răn đe, Ngài đã dựng nên nền văn minh huyền thoại hài hòa giữa tự do và trật tự, đứng vững qua mọi mùa gió bão.",
        buffText: "Phúc Lành Vĩnh Cửu: +15% tốc độ lao động toàn làng & giảm 15% tiêu hao Đức Tin phép thuật.",
      };
    }

    const isVictoryEligible = imp >= 650 && hasWonder && influenceTier >= 4;

    return {
      eraIndex: era.index,
      eraName: era.name,
      eraIcon: era.icon,
      nextEraReq: era.nextReq,
      progressPct,
      impressiveness: imp,
      pop,
      hasWonder,
      influenceTier,
      isVictoryEligible,
      victoryPath,
    };
  }

  /** Điều kiện gọi Thuyền Hành Hương / Thuyền Triều Cống từ ngoài khơi theo Uy Danh ★ */
  function shouldSpawnPilgrimShip(state = {}) {
    const imp = Math.max(0, Number(state.impressiveness) || 0);
    const pop = Math.max(0, Number(state.pop) || 0);
    const popCap = Math.max(4, Number(state.popCap) || 10);
    if (imp < 120) return false;
    if (state.hasActiveShip) return false;
    if ((Number(state.cooldown) || 0) > 0) return false;
    if (state.inCombat || state.hasUrgentEvent || state.hasKraken) return false;
    // Cho phép cập bến nếu còn chỗ đón dân, hoặc đã xây Tượng Thần (mang lễ vật/cống phẩm)
    return pop < popCap || Boolean(state.hasWonder);
  }

  function createPilgrimShip(opts = {}) {
    const alignment = Math.max(-100, Math.min(100, Number(opts.alignment) || 0));
    const isTribute = alignment <= -25;
    const dockX = Number.isFinite(opts.dockX) ? opts.dockX : 1440;
    const dockY = Number.isFinite(opts.dockY) ? opts.dockY : 1390;
    const startX = Number.isFinite(opts.startX) ? opts.startX : dockX + (Math.random() < 0.5 ? -340 : 340);
    const startY = Number.isFinite(opts.startY) ? opts.startY : dockY + 260;
    const imp = Math.max(120, Number(opts.impressiveness) || 120);
    const pilgrimCount = imp >= 380 ? 2 : 1;

    return {
      id: `pilgrim_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: isTribute ? "tribute" : "pilgrim",
      title: isTribute ? "⛵ Thuyền Triều Cống" : "⛵ Thuyền Hành Hương",
      x: startX,
      y: startY,
      startX,
      startY,
      targetX: dockX,
      targetY: dockY,
      state: "arriving", // "arriving" -> "docked" -> "departing" -> "done"
      dockTimer: 3.2,
      phase: 0,
      pilgrimCount,
      delivered: false,
      alive: true,
    };
  }

  /**
   * Hồ sơ hiển thị Thiện – Ác trực quan lên Đền Thờ, Nhà Dân & Sói Thần.
   * Ngưỡng nổi bật rõ nhất ở |alignment| >= 50, chuyển mượt từ ±20.
   */
  function getAlignmentVisualProfile(alignment = 0) {
    const a = Math.max(-100, Math.min(100, Number(alignment) || 0));
    const goodIntensity = a > 20 ? Math.min(1, (a - 20) / 80) : 0;
    const evilIntensity = a < -20 ? Math.min(1, (-a - 20) / 80) : 0;
    const strongGood = a >= 50;
    const strongEvil = a <= -50;

    const templeStyle = strongGood
      ? "radiant"
      : a >= 20
        ? "warm"
        : strongEvil
          ? "obsidian"
          : a <= -20
            ? "dread"
            : "neutral";

    const wolfStyle = strongGood
      ? "angelic"
      : a >= 20
        ? "bright"
        : strongEvil
          ? "infernal"
          : a <= -20
            ? "fierce"
            : "neutral";

    return {
      alignment: a,
      goodIntensity,
      evilIntensity,
      strongGood,
      strongEvil,
      templeStyle,
      wolfStyle,
    };
  }

  /**
   * Bộ nhận diện cử chỉ xúc giác trực tiếp lên Sói Thần bằng Bàn Tay Thần:
   * - Xoa qua lại trên người Sói (>= 2 lần đảo chiều + quãng đường >= 52px) -> "pet" (Khen / Xoa đầu)
   * - Vuốt gõ mạnh xuống dứt khoát (dy >= 42px, dọc > ngang * 1.35, <= 280ms) -> "slap" (Vỗ nhắc Phạt)
   */
  function createWolfTouchTracker(startX, startY, nowMs) {
    return {
      active: true,
      startX,
      startY,
      lastX: startX,
      lastY: startY,
      startTime: nowMs,
      totalDist: 0,
      lastDirX: 0,
      reversals: 0,
      triggered: null,
    };
  }

  function updateWolfTouchTracker(tracker, x, y, nowMs, isOnWolf = true) {
    if (!tracker || !tracker.active || tracker.triggered) return null;
    const dxStep = x - tracker.lastX;
    const dyStep = y - tracker.lastY;
    const step = Math.hypot(dxStep, dyStep);
    tracker.lastX = x;
    tracker.lastY = y;

    const elapsed = Math.max(0, nowMs - tracker.startTime);
    const totalDx = x - tracker.startX;
    const totalDy = y - tracker.startY;

    // 1. Cử chỉ gõ/vuốt mạnh xuống dứt khoát -> Vỗ nhắc Phạt
    if (elapsed <= 280 && totalDy >= 42 && Math.abs(totalDy) >= Math.abs(totalDx) * 1.35) {
      tracker.triggered = "slap";
      return { kind: "slap", progress: 1 };
    }

    // 2. Cử chỉ xoa qua lại trên thân Sói -> Xoa đầu Khen
    if (isOnWolf && step >= 3) {
      tracker.totalDist += step;
      if (Math.abs(dxStep) >= 4) {
        const dir = dxStep > 0 ? 1 : -1;
        if (tracker.lastDirX !== 0 && dir !== tracker.lastDirX) {
          tracker.reversals += 1;
        }
        tracker.lastDirX = dir;
      }
      if (tracker.reversals >= 2 && tracker.totalDist >= 52) {
        tracker.triggered = "pet";
        return { kind: "pet", progress: 1 };
      }
      const progress = Math.min(0.95, (tracker.reversals * 0.35) + (tracker.totalDist / 85) * 0.45);
      if (progress >= 0.25) {
        return { kind: "petting", progress };
      }
    }

    return null;
  }

  global.BW2.GodgameSystems = {
    SEASON_NAMES,
    CIVILIZATION_ERAS,
    formatCalendarStamp,
    computeVillageDesires,
    evaluateCivilizationEra,
    shouldSpawnPilgrimShip,
    createPilgrimShip,
    getAlignmentVisualProfile,
    createWolfTouchTracker,
    updateWolfTouchTracker,
  };
})(window);

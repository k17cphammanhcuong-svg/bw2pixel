(function (global) {
  "use strict";

  /**
   * 13 Cổ Ngữ Chiến Đấu ngẫu nhiên cho Sói Thần (7 cốt lõi + 6 cơ chế mới)
   * và 3 Thẻ Siêu Việt Vô Hạn khi các Cổ Ngữ thường đã đạt tối đa.
   */
  const BLESSING_DEFS = {
    cleave: {
      id: "cleave",
      name: "Trảm Sóng Đánh Lan",
      shortName: "Đánh Lan",
      icon: "⚔",
      accent: "#ffb454",
      category: "Tấn Công",
      maxStack: 5,
      describeNext: (nextLv) =>
        `Đòn đánh lan ${Math.round((0.45 + (nextLv - 1) * 0.14) * 100)}% ATK trong bán kính ${115 + (nextLv - 1) * 12}px`,
      describeCurrent: (lv) =>
        `Lan ${Math.round((0.45 + (lv - 1) * 0.14) * 100)}% ATK (${115 + (lv - 1) * 12}px)`,
    },
    chain_lightning: {
      id: "chain_lightning",
      name: "Lôi Trảo Giật Sét",
      shortName: "Giật Sét",
      icon: "⚡",
      accent: "#7cf5ff",
      category: "Nguyên Tố",
      maxStack: 5,
      describeNext: (nextLv) =>
        `${Math.min(95, 35 + (nextLv - 1) * 15)}% tỷ lệ phóng sét nhảy ${2 + nextLv} quái (${Math.round((0.42 + (nextLv - 1) * 0.12) * 100)}% ATK · Choáng 0.35s)`,
      describeCurrent: (lv) =>
        `${Math.min(95, 35 + (lv - 1) * 15)}% giật ${2 + lv} quái (${Math.round((0.42 + (lv - 1) * 0.12) * 100)}% ATK)`,
    },
    atk_up: {
      id: "atk_up",
      name: "Cuồng Chiến Ấn",
      shortName: "Tăng Công",
      icon: "🔥",
      accent: "#ff6b4a",
      category: "Sức Mạnh",
      maxStack: 6,
      describeNext: (nextLv) => `+18% ATK (Tổng +${nextLv * 18}% sức mạnh công kích)`,
      describeCurrent: (lv) => `+${lv * 18}% ATK`,
    },
    def_up: {
      id: "def_up",
      name: "Thần Giáp Cổ Ngữ",
      shortName: "Tăng Thủ",
      icon: "🛡",
      accent: "#6ec6ff",
      category: "Phòng Thủ",
      maxStack: 5,
      describeNext: (nextLv) => `+9% Giảm ST & +6% Phản đòn (Tổng -${nextLv * 9}% ST · Phản ${nextLv * 6}%)`,
      describeCurrent: (lv) => `-${lv * 9}% ST · Phản ${lv * 6}%`,
    },
    hp_up: {
      id: "hp_up",
      name: "Huyết Mạch Cự Thú",
      shortName: "Tăng Máu",
      icon: "❤️",
      accent: "#6ef0a0",
      category: "Sinh Lực",
      maxStack: 6,
      describeNext: (nextLv) => `+20% HP tối đa (Tổng +${nextLv * 20}% HP) & hồi ngay 25% HP`,
      describeCurrent: (lv) => `+${lv * 20}% HP tối đa`,
    },
    atk_speed: {
      id: "atk_speed",
      name: "Cuồng Phong Trảo",
      shortName: "Tốc Đánh",
      icon: "💨",
      accent: "#9ef5ff",
      category: "Nhanh Nhẹn",
      maxStack: 5,
      describeNext: (nextLv) => `+18% Tốc độ đánh (Tổng +${nextLv * 18}% tốc đánh liên hoàn)`,
      describeCurrent: (lv) => `+${lv * 18}% Tốc đánh`,
    },
    crit_up: {
      id: "crit_up",
      name: "Thiên Nhãn Chí Mạng",
      shortName: "Tỷ Lệ Crit",
      icon: "🎯",
      accent: "#ffe27a",
      category: "Chí Mạng",
      maxStack: 5,
      describeNext: (nextLv) => `+12% Tỷ lệ Crit & +15% ST Crit (Tổng +${nextLv * 12}% Crit · +${nextLv * 15}% ST)`,
      describeCurrent: (lv) => `+${lv * 12}% Crit · +${lv * 15}% ST`,
    },
    lifesteal: {
      id: "lifesteal",
      name: "Huyết Thực Trảo",
      shortName: "Hút Máu",
      icon: "🩸",
      accent: "#ff5c7c",
      category: "Sinh Tồn",
      maxStack: 5,
      describeNext: (nextLv) => `Mỗi đòn đánh thường hồi ${nextLv * 5}% sát thương gây ra thành HP (+5%/cấp)`,
      describeCurrent: (lv) => `Hút ${lv * 5}% HP mỗi đòn đánh`,
    },
    frost_bite: {
      id: "frost_bite",
      name: "Băng Ấn Hàn Phong",
      shortName: "Hàn Phong",
      icon: "❄",
      accent: "#7ce8ff",
      category: "Khống Chế",
      maxStack: 5,
      describeNext: (nextLv) => `Đòn đánh làm chậm địch ${nextLv * 12}% trong 2.5s (+12%/cấp)`,
      describeCurrent: (lv) => `Làm chậm ${lv * 12}% trong 2.5s`,
    },
    burn_dot: {
      id: "burn_dot",
      name: "Hỏa Ngục Thiêu Đốt",
      shortName: "Thiêu Đốt",
      icon: "🔥",
      accent: "#ff7a3d",
      category: "Thiêu Đốt",
      maxStack: 5,
      describeNext: (nextLv) =>
        `Đốt cháy mục tiêu gây ${(nextLv * 2.2).toFixed(1)}% Max HP/giây trong 3s (cực mạnh với Boss & Kraken)`,
      describeCurrent: (lv) => `Đốt ${(lv * 2.2).toFixed(1)}% Max HP/s (3s)`,
    },
    ult_haste: {
      id: "ult_haste",
      name: "Nộ Khí Bùng Nổ",
      shortName: "Tích Nộ",
      icon: "⚡",
      accent: "#c49bff",
      category: "Tuyệt Kỹ",
      maxStack: 5,
      describeNext: (nextLv) => `+16% tốc độ tích Nộ Tuyệt Kỹ (Tổng +${nextLv * 16}% nạp Nộ)`,
      describeCurrent: (lv) => `+${lv * 16}% tốc tích Nộ`,
    },
    loot_luck: {
      id: "loot_luck",
      name: "Tầm Bảo Thần Thú",
      shortName: "Tầm Bảo",
      icon: "💎",
      accent: "#72f5ff",
      category: "Tài Phú",
      maxStack: 5,
      describeNext: (nextLv) =>
        `+${nextLv * 12}% Kim Cương rơi ra & tăng tỉ lệ rớt Ấn Ký Hiếm/Sử Thi (+12%/cấp)`,
      describeCurrent: (lv) => `+${lv * 12}% 💎 & tăng tỉ lệ rớt đồ`,
    },
    combat_regen: {
      id: "combat_regen",
      name: "Hộ Mệnh Tái Sinh",
      shortName: "Tái Sinh",
      icon: "🛡",
      accent: "#7df5b8",
      category: "Bền Bỉ",
      maxStack: 5,
      describeNext: (nextLv) =>
        `Hồi +${(nextLv * 2.5).toFixed(1)} HP/giây khi giao tranh & +${nextLv * 8}% phản đòn`,
      describeCurrent: (lv) => `+${(lv * 2.5).toFixed(1)} HP/s giao tranh · +${lv * 8}% phản đòn`,
    },
    thorns_armor: {
      id: "thorns_armor",
      name: "Giáp Gai Phản Đòn",
      shortName: "Giáp Gai",
      icon: "🌵",
      accent: "#9cf26d",
      category: "Phòng Thủ",
      maxStack: 3,
      describeNext: (nextLv) => {
        const vals = [18, 32, 48];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, nextLv - 1))];
        return `Phản ${pct}% sát thương cận chiến lên mọi quái đánh trúng Sói (cộng dồn với Khiên Nguyên Tố)`;
      },
      describeCurrent: (lv) => {
        const vals = [18, 32, 48];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, lv - 1))];
        return `Phản ${pct}% sát thương cận chiến`;
      },
    },
    swarm_ward: {
      id: "swarm_ward",
      name: "Kháng Vây Đông",
      shortName: "Kháng Vây",
      icon: "🛡",
      accent: "#7ad6ff",
      category: "Phòng Thủ",
      maxStack: 3,
      describeNext: (nextLv) => {
        const vals = [8, 15, 22];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, nextLv - 1))];
        return `Giảm thêm ${pct}% sát thương nhận vào khi có ≥3 quái vây quanh Sói`;
      },
      describeCurrent: (lv) => {
        const vals = [8, 15, 22];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, lv - 1))];
        return `-${pct}% ST khi ≥3 quái vây`;
      },
    },
    combo_barrier: {
      id: "combo_barrier",
      name: "Khiên Liên Kích",
      shortName: "Khiên Kích",
      icon: "💠",
      accent: "#66f2ff",
      category: "Sinh Tồn",
      maxStack: 3,
      describeNext: (nextLv) => {
        const vals = [8, 13, 18];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, nextLv - 1))];
        return `Mỗi đòn đánh thứ 5 tự tạo lớp khiên hấp thụ ${pct}% Max HP trong 4s`;
      },
      describeCurrent: (lv) => {
        const vals = [8, 13, 18];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, lv - 1))];
        return `Đòn thứ 5: Khiên ${pct}% MaxHP (4s)`;
      },
    },
    corpse_blast: {
      id: "corpse_blast",
      name: "Hồn Bạo Diệt Quái",
      shortName: "Hồn Bạo",
      icon: "💥",
      accent: "#ff8c42",
      category: "Tấn Công",
      maxStack: 3,
      describeNext: (nextLv) => {
        const vals = [10, 16, 22];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, nextLv - 1))];
        return `Quái bị Sói hạ gục nổ tung 125px gây ${pct}% Max HP của quái vừa chết lên địch xung quanh (giảm một nửa lên Boss)`;
      },
      describeCurrent: (lv) => {
        const vals = [10, 16, 22];
        const pct = vals[Math.min(vals.length - 1, Math.max(0, lv - 1))];
        return `Nổ lan 125px: ${pct}% MaxHP (1/2 lên Boss)`;
      },
    },
    undying_will: {
      id: "undying_will",
      name: "Bất Tử Ý Chí",
      shortName: "Bất Tử",
      icon: "🔥",
      accent: "#ffd452",
      category: "Sinh Tồn",
      maxStack: 2,
      describeNext: (nextLv) => {
        const dur = nextLv >= 2 ? "3.0s" : "2.2s";
        const cd = nextLv >= 2 ? "45s" : "60s";
        return `Chống đòn chí mạng: giữ lại 15% Max HP & bất tử ${dur} (hồi ${cd})`;
      },
      describeCurrent: (lv) => {
        const dur = lv >= 2 ? "3.0s" : "2.2s";
        const cd = lv >= 2 ? "45s" : "60s";
        return `Giữ 15% HP + Bất tử ${dur} (${cd})`;
      },
    },
    frost_aura: {
      id: "frost_aura",
      name: "Vòng Bão Băng",
      shortName: "Bão Băng",
      icon: "❄️",
      accent: "#8ee8ff",
      category: "Khống Chế",
      maxStack: 2,
      describeNext: (nextLv) => {
        const slow = nextLv >= 2 ? 32 : 20;
        return `Mỗi 2.2s tỏa xung băng 145px làm chậm ${slow}% tốc chạy & tốc đánh quái quanh Sói + gây ST băng`;
      },
      describeCurrent: (lv) => {
        const slow = lv >= 2 ? 32 : 20;
        return `Xung băng 145px/2.2s: chậm ${slow}% chạy & đánh`;
      },
    },
    soul_harvest: {
      id: "soul_harvest",
      name: "Hút Hồn Cổ Thần",
      shortName: "Hút Hồn",
      icon: "✨",
      accent: "#d9a7ff",
      category: "Sinh Lực",
      maxStack: 3,
      describeNext: (nextLv) => {
        const vals = [3, 5, 7];
        const perKill = vals[Math.min(vals.length - 1, Math.max(0, nextLv - 1))];
        return `Mỗi quái Sói hạ gục tăng vĩnh viễn +${perKill} Max HP (tối đa +1200 Max HP mỗi ván)`;
      },
      describeCurrent: (lv) => {
        const vals = [3, 5, 7];
        const perKill = vals[Math.min(vals.length - 1, Math.max(0, lv - 1))];
        return `+${perKill} MaxHP/quái hạ (tối đa +1200)`;
      },
    },
  };

  const BLESSING_ORDER = [
    "cleave",
    "chain_lightning",
    "atk_up",
    "def_up",
    "hp_up",
    "atk_speed",
    "crit_up",
    "lifesteal",
    "frost_bite",
    "burn_dot",
    "ult_haste",
    "loot_luck",
    "combat_regen",
    "thorns_armor",
    "swarm_ward",
    "combo_barrier",
    "corpse_blast",
    "undying_will",
    "frost_aura",
    "soul_harvest",
  ];

  const TRANSCENDENT_DEFS = {
    transcend_power: {
      id: "transcend_power",
      name: "Huyết Ấn Vô Cực",
      shortName: "Siêu Việt",
      icon: "🔥",
      accent: "#ff7847",
      category: "Siêu Việt",
      isInfinite: true,
      describeNext: () => "Vĩnh viễn +4% ATK & +4% Max HP cho Sói Thần (cộng dồn vô hạn ở Chế Độ Vô Tận)",
    },
    transcend_vault: {
      id: "transcend_vault",
      name: "Kho Báu Cổ Thần",
      shortName: "Kho Báu",
      icon: "💎",
      accent: "#72f5ff",
      category: "Siêu Việt",
      isInfinite: true,
      describeNext: () => "Nhận ngay +45 Kim Cương và sinh 1 Ấn Ký cấp Sử Thi/Thần Thoại vào Kho Đền Thờ",
    },
    transcend_revive: {
      id: "transcend_revive",
      name: "Hồi Sinh Thần Lực",
      shortName: "Hồi Sinh",
      icon: "✨",
      accent: "#ffe27a",
      category: "Siêu Việt",
      isInfinite: true,
      describeNext: () => "Hồi 100% HP Sói, 100% HP Đền Thờ và nạp đầy 100% Nộ Tuyệt Kỹ ngay lập tức",
    },
  };

  const TRANSCENDENT_ORDER = ["transcend_power", "transcend_vault", "transcend_revive"];

  function sanitizeBlessings(raw) {
    const clean = {};
    if (!raw || typeof raw !== "object") return clean;
    for (const id of BLESSING_ORDER) {
      const def = BLESSING_DEFS[id];
      const v = Math.floor(Number(raw[id]) || 0);
      if (v > 0) clean[id] = Math.min(def.maxStack, v);
    }
    return clean;
  }

  function computeBlessingBonuses(stacks = {}) {
    const s = sanitizeBlessings(stacks);
    const cleaveLv = s.cleave || 0;
    const chainLv = s.chain_lightning || 0;
    const atkLv = s.atk_up || 0;
    const defLv = s.def_up || 0;
    const hpLv = s.hp_up || 0;
    const spdLv = s.atk_speed || 0;
    const critLv = s.crit_up || 0;
    const lifestealLv = s.lifesteal || 0;
    const frostLv = s.frost_bite || 0;
    const burnLv = s.burn_dot || 0;
    const ultHasteLv = s.ult_haste || 0;
    const lootLuckLv = s.loot_luck || 0;
    const combatRegenLv = s.combat_regen || 0;
    const thornsLv = s.thorns_armor || 0;
    const swarmWardLv = s.swarm_ward || 0;
    const comboBarrierLv = s.combo_barrier || 0;
    const corpseBlastLv = s.corpse_blast || 0;
    const undyingWillLv = s.undying_will || 0;
    const frostAuraLv = s.frost_aura || 0;
    const soulHarvestLv = s.soul_harvest || 0;

    const pickTier = (lv, arr) => (lv > 0 ? arr[Math.min(arr.length - 1, lv - 1)] : 0);
    const thornsReflectPct = pickTier(thornsLv, [18, 32, 48]);
    const swarmWardPct = pickTier(swarmWardLv, [8, 15, 22]);
    const comboBarrierPct = pickTier(comboBarrierLv, [8, 13, 18]);
    const corpseBlastPct = pickTier(corpseBlastLv, [10, 16, 22]);
    const undyingDuration = pickTier(undyingWillLv, [2.2, 3.0]);
    const undyingCooldown = pickTier(undyingWillLv, [60, 45]);
    const frostAuraSlowPct = pickTier(frostAuraLv, [20, 32]);
    const frostAuraAtkMult = pickTier(frostAuraLv, [0.24, 0.38]);
    const soulHarvestPerKill = pickTier(soulHarvestLv, [3, 5, 7]);

    return {
      stacks: s,
      totalStacks:
        cleaveLv +
        chainLv +
        atkLv +
        defLv +
        hpLv +
        spdLv +
        critLv +
        lifestealLv +
        frostLv +
        burnLv +
        ultHasteLv +
        lootLuckLv +
        combatRegenLv +
        thornsLv +
        swarmWardLv +
        comboBarrierLv +
        corpseBlastLv +
        undyingWillLv +
        frostAuraLv +
        soulHarvestLv,
      cleaveLevel: cleaveLv,
      cleaveRadius: cleaveLv > 0 ? 115 + (cleaveLv - 1) * 12 : 0,
      cleaveDmgMult: cleaveLv > 0 ? 0.45 + (cleaveLv - 1) * 0.14 : 0,
      chainLevel: chainLv,
      chainChance: chainLv > 0 ? Math.min(0.95, 0.35 + (chainLv - 1) * 0.15) : 0,
      chainTargets: chainLv > 0 ? 2 + chainLv : 0,
      chainDmgMult: chainLv > 0 ? 0.42 + (chainLv - 1) * 0.12 : 0,
      atkPctMult: 1 + atkLv * 0.18,
      damageReduceBonus: Math.min(45, defLv * 9),
      reflectBonus: defLv * 6 + combatRegenLv * 8 + thornsReflectPct,
      thornsLevel: thornsLv,
      thornsReflectPct,
      swarmWardLevel: swarmWardLv,
      swarmWardPct,
      comboBarrierLevel: comboBarrierLv,
      comboBarrierPct,
      comboBarrierDuration: comboBarrierLv > 0 ? 4.0 : 0,
      corpseBlastLevel: corpseBlastLv,
      corpseBlastPct,
      corpseBlastRadius: corpseBlastLv > 0 ? 125 : 0,
      undyingWillLevel: undyingWillLv,
      undyingDuration,
      undyingCooldown,
      frostAuraLevel: frostAuraLv,
      frostAuraInterval: frostAuraLv > 0 ? 2.2 : 0,
      frostAuraRadius: frostAuraLv > 0 ? 145 : 0,
      frostAuraSlowPct,
      frostAuraAtkMult,
      soulHarvestLevel: soulHarvestLv,
      soulHarvestPerKill,
      soulHarvestCap: 1200,
      hpPctMult: 1 + hpLv * 0.2,
      atkSpeedMult: 1 + spdLv * 0.18,
      critChanceBonus: critLv * 12,
      critDmgMultBonus: critLv * 0.15,
      lifestealLevel: lifestealLv,
      lifestealPct: lifestealLv * 5,
      frostLevel: frostLv,
      frostSlowPct: Math.min(60, frostLv * 12),
      frostSlowDuration: frostLv > 0 ? 2.5 : 0,
      burnLevel: burnLv,
      burnPctPerSec: Math.round(burnLv * 2.2 * 10) / 10,
      burnDuration: burnLv > 0 ? 3.0 : 0,
      ultHasteLevel: ultHasteLv,
      ultHastePct: ultHasteLv * 16,
      lootLuckLevel: lootLuckLv,
      diamondBonusPct: lootLuckLv * 12,
      rareDropBonus: lootLuckLv * 0.04,
      combatRegenLevel: combatRegenLv,
      combatRegenPerSec: Math.round(combatRegenLv * 2.5 * 10) / 10,
    };
  }

  const MAX_BLESSING_SLOTS = 15;

  function getTotalBlessingPoints(raw = {}) {
    const clean = sanitizeBlessings(raw);
    let total = 0;
    for (const id of BLESSING_ORDER) {
      total += clean[id] || 0;
    }
    return total;
  }

  function canAddNormalBlessing(raw = {}) {
    return getTotalBlessingPoints(raw) < MAX_BLESSING_SLOTS;
  }

  /**
   * Bốc ngẫu nhiên `count` (mặc định 3) hiệu ứng Cổ Ngữ không trùng lặp:
   * - Tầng 1: CHỈ lấy từ các Cổ Ngữ chưa đạt maxStack khi tổng Cổ Ngữ thường < MAX_BLESSING_SLOTS (15).
   * - Tầng 2: Nếu đã đạt trần 15/15 Cổ Ngữ thường hoặc số thẻ chưa max < count, điền các slot thiếu bằng 3 Thẻ Siêu Việt Vô Hạn.
   */
  function rollBlessingChoices(currentStacks = {}, count = 3, rng = Math.random) {
    const clean = sanitizeBlessings(currentStacks);
    const totalNormal = getTotalBlessingPoints(clean);
    const unmaxed = [];
    if (totalNormal < MAX_BLESSING_SLOTS) {
      for (const id of BLESSING_ORDER) {
        const def = BLESSING_DEFS[id];
        const cur = clean[id] || 0;
        if (cur < def.maxStack) unmaxed.push(id);
      }
    }

    const pickFrom = (pool, needed) => {
      const copy = pool.slice();
      const out = [];
      while (copy.length > 0 && out.length < needed) {
        const idx = Math.floor(rng() * copy.length);
        out.push(copy.splice(idx, 1)[0]);
      }
      return out;
    };

    const chosenNormal = pickFrom(unmaxed, count);
    const results = chosenNormal.map((id) => {
      const def = BLESSING_DEFS[id];
      const currentLevel = clean[id] || 0;
      const nextLevel = Math.min(def.maxStack, currentLevel + 1);
      return {
        id,
        def,
        currentLevel,
        nextLevel,
        isMaxed: false,
        isInfinite: false,
        nextEffectText: def.describeNext(nextLevel),
      };
    });

    if (results.length < count) {
      const needed = count - results.length;
      const chosenTranscendent = pickFrom(TRANSCENDENT_ORDER, needed);
      for (const tid of chosenTranscendent) {
        const tdef = TRANSCENDENT_DEFS[tid];
        results.push({
          id: tid,
          def: tdef,
          currentLevel: 0,
          nextLevel: 1,
          isMaxed: false,
          isInfinite: true,
          nextEffectText: tdef.describeNext(),
        });
      }
    }

    return results;
  }

  /**
   * Tính Cộng Hưởng Quy Hoạch Làng (Building Adjacency Synergies):
   * - Chợ gần Nhà Dân (<= 230px): +2💎/nhà (tối đa +8💎 mỗi chu kỳ Chợ) — Phố Thương Mại
   * - Tháp Canh gần Đài Chiến Thần (<= 260px): Bắn tia sét lan thêm 1 quái & +20% tốc bắn — Pháo Đài Thần Lực
   * - Bến Thuyền gần Kho Lương Thực (<= 280px): +25% sản lượng cá & lúa — Cảng Trù Phú
   * - Trường Học gần Đền Thờ (<= 260px): +1.2 Mana/giây & +15% tốc học phép — Học Viện Thánh Điện
   */
  const SYNERGY_RULES = [
    { kind: "trade_district", from: "market", to: "house", range: 230, color: "#ffe27a", label: "Phố Thương Mại" },
    { kind: "arcane_tower", from: "tower", to: "shrine", range: 260, color: "#7cf5ff", label: "Pháo Đài Thần Lực" },
    { kind: "prosperous_port", from: "dock", to: "granary", range: 280, color: "#8ef7c8", label: "Cảng Trù Phú" },
    { kind: "sacred_academy", from: "school", to: "altar", range: 260, color: "#c99eff", label: "Học Viện Thánh Điện" },
  ];

  function computeBuildingSynergies(buildings = [], altar = null) {
    const built = (Array.isArray(buildings) ? buildings : []).filter((b) => b && b.alive && b.built);
    const byId = Object.create(null);
    const ensure = (id) => {
      if (!byId[id]) {
        byId[id] = {
          marketHouseBonus: 0,
          towerArcane: false,
          portBonus: false,
          sacredAcademy: false,
          labels: [],
        };
      }
      return byId[id];
    };

    const links = [];
    let academyManaRegen = 0;
    let academyLearnBonus = 0;
    let portGranaryBonus = 0;

    for (const b of built) {
      if (b.type === "market") {
        let nearHouses = 0;
        for (const h of built) {
          if (h.type === "house" && Math.hypot(h.x - b.x, h.y - b.y) <= 230) {
            nearHouses++;
            if (nearHouses <= 4) {
              links.push({
                fromId: b.id,
                toId: h.id,
                kind: "trade_district",
                label: "Phố Thương Mại (+2💎)",
                x1: b.x,
                y1: b.y,
                x2: h.x,
                y2: h.y,
                color: "#ffe27a",
              });
            }
          }
        }
        if (nearHouses > 0) {
          const bonus = Math.min(8, nearHouses * 2);
          const rec = ensure(b.id);
          rec.marketHouseBonus = bonus;
          rec.labels.push(`✨ Phố Thương Mại: +${bonus}💎/kỳ (${Math.min(4, nearHouses)} Nhà gần)`);
        }
      } else if (b.type === "tower") {
        let linkedShrine = null;
        for (const s of built) {
          if (s.type === "shrine" && Math.hypot(s.x - b.x, s.y - b.y) <= 260) {
            linkedShrine = s;
            break;
          }
        }
        if (linkedShrine) {
          const rec = ensure(b.id);
          rec.towerArcane = true;
          rec.labels.push("⚡ Pháo Đài Thần Lực: +20% tốc bắn & tia sét lan thêm 1 quái");
          links.push({
            fromId: b.id,
            toId: linkedShrine.id,
            kind: "arcane_tower",
            label: "Pháo Đài Thần Lực",
            x1: b.x,
            y1: b.y,
            x2: linkedShrine.x,
            y2: linkedShrine.y,
            color: "#7cf5ff",
          });
        }
      } else if (b.type === "dock") {
        let linkedGranary = null;
        for (const g of built) {
          if (g.type === "granary" && Math.hypot(g.x - b.x, g.y - b.y) <= 280) {
            linkedGranary = g;
            break;
          }
        }
        if (linkedGranary) {
          const recD = ensure(b.id);
          recD.portBonus = true;
          recD.labels.push("🐟 Cảng Trù Phú: +25% sản lượng Cá (gần Kho Lương)");
          const recG = ensure(linkedGranary.id);
          if (!recG.portBonus) {
            recG.portBonus = true;
            recG.labels.push("🌾 Cảng Trù Phú: +25% sản lượng Lúa (gần Bến Thuyền)");
            portGranaryBonus += 0.25;
          }
          links.push({
            fromId: b.id,
            toId: linkedGranary.id,
            kind: "prosperous_port",
            label: "Cảng Trù Phú (+25%)",
            x1: b.x,
            y1: b.y,
            x2: linkedGranary.x,
            y2: linkedGranary.y,
            color: "#8ef7c8",
          });
        }
      } else if (b.type === "school" && altar) {
        if (Math.hypot(altar.x - b.x, altar.y - b.y) <= 260) {
          const rec = ensure(b.id);
          rec.sacredAcademy = true;
          rec.labels.push("📚 Học Viện Thánh Điện: +1.2 Mana/s & +15% tốc học phép");
          academyManaRegen += 1.2;
          academyLearnBonus += 0.15;
          links.push({
            fromId: b.id,
            toId: "altar",
            kind: "sacred_academy",
            label: "Học Viện Thánh Điện",
            x1: b.x,
            y1: b.y,
            x2: altar.x,
            y2: altar.y,
            color: "#c99eff",
          });
        }
      }
    }

    return {
      byId,
      links,
      academyManaRegen: Math.min(3.6, academyManaRegen),
      academyLearnBonus: Math.min(0.45, academyLearnBonus),
      portGranaryBonus: Math.min(0.5, portGranaryBonus),
    };
  }

  /** Xem trước các đường cộng hưởng khi người chơi đang kéo đặt bản thiết kế */
  function previewBlueprintSynergies(type, x, y, buildings = [], altar = null) {
    const built = (Array.isArray(buildings) ? buildings : []).filter((b) => b && b.alive && b.built);
    const previews = [];
    for (const b of built) {
      const d = Math.hypot(b.x - x, b.y - y);
      if ((type === "market" && b.type === "house" && d <= 230) || (type === "house" && b.type === "market" && d <= 230)) {
        previews.push({ x: b.x, y: b.y, color: "#ffe27a", label: "Phố Thương Mại (+2💎)" });
      } else if ((type === "tower" && b.type === "shrine" && d <= 260) || (type === "shrine" && b.type === "tower" && d <= 260)) {
        previews.push({ x: b.x, y: b.y, color: "#7cf5ff", label: "Pháo Đài Thần Lực (+20% bắn · Sét lan)" });
      } else if ((type === "dock" && b.type === "granary" && d <= 280) || (type === "granary" && b.type === "dock" && d <= 280)) {
        previews.push({ x: b.x, y: b.y, color: "#8ef7c8", label: "Cảng Trù Phú (+25% Cá & Lúa)" });
      }
    }
    if (type === "school" && altar && Math.hypot(altar.x - x, altar.y - y) <= 260) {
      previews.push({ x: altar.x, y: altar.y, color: "#c99eff", label: "Học Viện Thánh Điện (+1.2M/s)" });
    }
    return previews;
  }

  const api = {
    MAX_BLESSING_SLOTS,
    BLESSING_DEFS,
    BLESSING_ORDER,
    TRANSCENDENT_DEFS,
    TRANSCENDENT_ORDER,
    SYNERGY_RULES,
    sanitizeBlessings,
    getTotalBlessingPoints,
    canAddNormalBlessing,
    computeBlessingBonuses,
    rollBlessingChoices,
    computeBuildingSynergies,
    previewBlueprintSynergies,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BW2Blessings = api;
  }
})(typeof window !== "undefined" ? window : globalThis);

(function (global) {
  "use strict";

  const Entity = global.BW2.Entity;

  const EQUIP_SLOTS = {
    armor: { id: "armor", label: "Ấn Giáp", icon: "🛡", short: "Giáp" },
    crest: { id: "crest", label: "Thần Ấn", icon: "🔮", short: "Ấn" },
    claw: { id: "claw", label: "Ấn Trảo", icon: "⚔", short: "Trảo" },
    collar: { id: "collar", label: "Ấn Vòng", icon: "💠", short: "Vòng" },
  };

  const SLOT_ORDER = ["armor", "crest", "claw", "collar"];

  const RARITIES = {
    common: {
      id: "common",
      name: "Thường",
      color: "#dfe6ed",
      bg: "rgba(223, 230, 237, 0.12)",
      border: "#8c9aa8",
      salvageEssence: 6,
      statMult: 1.0,
    },
    rare: {
      id: "rare",
      name: "Hiếm",
      color: "#63c5ff",
      bg: "rgba(99, 197, 255, 0.14)",
      border: "#449be0",
      salvageEssence: 16,
      statMult: 1.35,
    },
    epic: {
      id: "epic",
      name: "Sử Thi",
      color: "#c97bff",
      bg: "rgba(201, 123, 255, 0.16)",
      border: "#9b52e0",
      salvageEssence: 36,
      statMult: 1.75,
    },
    mythic: {
      id: "mythic",
      name: "Thần Thoại",
      color: "#ffd764",
      bg: "rgba(255, 215, 100, 0.18)",
      border: "#e6aa32",
      salvageEssence: 85,
      statMult: 2.25,
    },
  };

  const AUTO_SALVAGE_TIERS = ["off", "common", "rare", "epic"];
  const RARITY_RANK = { common: 1, rare: 2, epic: 3, mythic: 4 };

  const ELEMENTS = {
    light: { id: "light", label: "Thủy Quang", goodLabel: "Thánh", evilLabel: "U Quang", color: "#7cf5ff" },
    flame: { id: "flame", label: "Hỏa Ám", goodLabel: "Thánh Hỏa", evilLabel: "Ma", color: "#ff7242" },
    sea: { id: "sea", label: "Hải Thần", goodLabel: "Hải", evilLabel: "Hải", color: "#8ee6c8" },
  };

  const SET_DEFS = {
    ocean_god: {
      id: "ocean_god",
      name: "Bộ Hải Thần",
      color: "#72e8f7",
      twoPieceDesc: "2 món: +14% HP tối đa · +15% Uy lực Phép",
      fourPieceDesc: "4 món: Mưa gọi Sóng Thần đẩy lùi · Sét giáng thêm tia phụ",
    },
    war_wolf: {
      id: "war_wolf",
      name: "Bộ Chiến Lang",
      color: "#ffb454",
      twoPieceDesc: "2 món: +14% ATK · +10% Tỷ lệ Chí mạng",
      fourPieceDesc: "4 món: Đòn thứ 3 tung Trảm Sóng lan rộng & hồi 4% HP",
    },
  };

  const ITEM_TEMPLATES = {
    armor: {
      common: [
        { baseGood: "Giáp Vảy San Hô", baseEvil: "Giáp Xương Cua Đá" },
        { baseGood: "Chiến Giáp Bờ Biển", baseEvil: "Chiến Giáp Đá Đen" },
      ],
      rare: [
        { baseGood: "Thánh Giáp Sóng Bạc", baseEvil: "Hắc Giáp Đáy Vực" },
        { baseGood: "Giáp Lân Bạch Ngọc", baseEvil: "Giáp Dung Nham Cứng" },
      ],
      epic: [
        { baseGood: "Long Lân Thủy Vệ", baseEvil: "Hắc Long Hỏa Giáp", setId: "ocean_god" },
        { baseGood: "Chiến Bào Thủ Lĩnh", baseEvil: "Huyết Giáp Cuồng Lang", setId: "war_wolf" },
      ],
      mythic: [
        { baseGood: "Thần Giáp Hải Vương", baseEvil: "Ma Giáp Thâm Uyên", setId: "ocean_god" },
        { baseGood: "Bất Diệt Lang Giáp", baseEvil: "Diệt Thế Huyết Giáp", setId: "war_wolf" },
      ],
    },
    crest: {
      common: [
        { baseGood: "Ấn Thủy Tinh Nhỏ", baseEvil: "Ấn Tro Tàn Nhỏ" },
        { baseGood: "Phù Chú Gió Biển", baseEvil: "Phù Chú Bóng Đêm" },
      ],
      rare: [
        { baseGood: "Thần Ấn Triều Dâng", baseEvil: "Ma Ấn Lửa Thiêng" },
        { baseGood: "Ngọc Ấn Thiên Thanh", baseEvil: "Huyết Ấn Sấm Sét" },
      ],
      epic: [
        { baseGood: "Thủy Thần Cổ Ấn", baseEvil: "Hỏa Ngục Cổ Ấn", setId: "ocean_god" },
        { baseGood: "Chiến Hồn Pháp Ấn", baseEvil: "Cuồng Nộ Pháp Ấn", setId: "war_wolf" },
      ],
      mythic: [
        { baseGood: "Thiên Nhãn Hải Thần", baseEvil: "Ma Nhãn Cự Thú", setId: "ocean_god" },
        { baseGood: "Thánh Ấn Thái Dương", baseEvil: "Tà Ấn Nhật Thực", setId: "war_wolf" },
      ],
    },
    claw: {
      common: [
        { baseGood: "Vuốt Vỏ Sò Sắc", baseEvil: "Vuốt Gai Biển" },
        { baseGood: "Nanh Sói Sóng Xanh", baseEvil: "Nanh Đá Núi Lửa" },
      ],
      rare: [
        { baseGood: "Ngân Trảo Bạch Lang", baseEvil: "Xích Trảo Hỏa Lang" },
        { baseGood: "Nanh Bạc Phá Sóng", baseEvil: "Nanh Đỏ Xé Mây" },
      ],
      epic: [
        { baseGood: "Thần Trảo Triều Cường", baseEvil: "Ma Trảo Liệt Diệm", setId: "ocean_god" },
        { baseGood: "Cuồng Trảo Chiến Lang", baseEvil: "Huyết Trảo Sát Phạt", setId: "war_wolf" },
      ],
      mythic: [
        { baseGood: "Nanh Thần Leviathan", baseEvil: "Ma Nanh Hỗn Mang", setId: "ocean_god" },
        { baseGood: "Thiên Phạt Lang Trảo", baseEvil: "Địa Ngục Lang Trảo", setId: "war_wolf" },
      ],
    },
    collar: {
      common: [
        { baseGood: "Vòng Ngọc Trai Biển", baseEvil: "Vòng Răng Cá Mập" },
        { baseGood: "Dây Chuyền Bọt Sóng", baseEvil: "Dây Chuyền Xỉ Than" },
      ],
      rare: [
        { baseGood: "Vòng Cổ Thanh Phong", baseEvil: "Vòng Cổ Lửa Rừng" },
        { baseGood: "Khuyên Bờm Bạc Trắng", baseEvil: "Khuyên Bờm Hắc Diện" },
      ],
      epic: [
        { baseGood: "Vòng Cổ Hải Lưu", baseEvil: "Vòng Cổ Bão Tố", setId: "ocean_god" },
        { baseGood: "Vòng Hồn Chiến Thú", baseEvil: "Xiềng Hồn Ma Lang", setId: "war_wolf" },
      ],
      mythic: [
        { baseGood: "Vương Miện Sóng Thần", baseEvil: "Vương Miện Lửa Ngục", setId: "ocean_god" },
        { baseGood: "Thánh Vòng Bất Tử", baseEvil: "Ma Vòng Khát Máu", setId: "war_wolf" },
      ],
    },
  };

  let nextItemUid = 1;

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function createLootSprite(rarityId, slotId) {
    const r = RARITIES[rarityId] || RARITIES.common;
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 24;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const rim = r.color;
    const dark = "#1a1418";
    const wood = "#5e3c26";
    const woodHi = "#8b5a36";

    // Hòm báu / Thánh vật Hi-Bit 24x24
    ctx.fillStyle = dark;
    ctx.fillRect(3, 7, 18, 13);
    ctx.fillStyle = wood;
    ctx.fillRect(4, 8, 16, 11);
    ctx.fillStyle = woodHi;
    ctx.fillRect(5, 9, 14, 4);

    // Viền kim loại theo phẩm chất
    ctx.fillStyle = rim;
    ctx.fillRect(4, 8, 16, 2);
    ctx.fillRect(4, 17, 16, 2);
    ctx.fillRect(4, 8, 2, 11);
    ctx.fillRect(18, 8, 2, 11);

    // Viên ngọc trung tâm theo ô trang bị
    const gemColor =
      slotId === "armor" ? "#7cf5ff" : slotId === "crest" ? "#c97bff" : slotId === "claw" ? "#ff7b54" : "#8ef7c8";
    ctx.fillStyle = dark;
    ctx.fillRect(10, 11, 4, 5);
    ctx.fillStyle = gemColor;
    ctx.fillRect(11, 12, 2, 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(11, 12, 1, 1);

    return { canvas: c, width: 24, height: 24 };
  }

  class LootDrop extends Entity {
    constructor({ item, x, y }) {
      super({
        id: `loot_${item.uid}`,
        name: item.baseGood,
        x,
        y,
        z: 18,
        drawHeight: 28,
        pickable: true,
        pickRadius: 24,
        restitution: 0.4,
        shadowScale: 0.5,
      });
      this.entityType = "loot";
      this.item = item;
      this.age = 0;
      this.maxGroundTime = 60.0;
      this.bobPhase = Math.random() * Math.PI * 2;
      this.sprite = createLootSprite(item.rarity, item.slot);
      this.vz = 150;
      this.vx = (Math.random() - 0.5) * 70;
      this.vy = (Math.random() - 0.5) * 45;
      this.isAirborne = true;
    }

    update(dt, island, evilRatio, particles, sfx, onSplashInSea, onAutoStore) {
      this.age += dt;
      this.bobPhase += dt * 3.4;

      if (!this.isHeld && this.isAirborne) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.z += this.vz * dt;
        this.vz -= 760 * dt;

        if (this.z <= 0) {
          this.z = 0;
          if (island && !island.isOnLand(this.x, this.y)) {
            // Đẩy ngược vào bờ nếu rơi sát mép biển để không mất đồ rơi
            const dx = island.centerX - this.x;
            const dy = island.centerY - this.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            this.x += (dx / len) * 56;
            this.y += (dy / len) * 56;
          }
          this.isAirborne = false;
          this.vx = 0;
          this.vy = 0;
          this.vz = 0;
          if (sfx) sfx.bounce(0.35);
        }
      }

      if (!this.isHeld && this.age >= this.maxGroundTime) {
        this.alive = false;
        if (onAutoStore) onAutoStore(this);
      }
    }

    render(ctx) {
      if (!this.alive) return;
      const r = RARITIES[this.item.rarity] || RARITIES.common;
      const bob = this.isHeld ? 0 : Math.sin(this.bobPhase) * 3;
      const drawY = Math.round(this.y - this.z + bob);
      const drawX = Math.round(this.x);

      // Bóng đổ trên mặt đất
      ctx.save();
      ctx.fillStyle = "rgba(10, 14, 18, 0.36)";
      ctx.beginPath();
      ctx.ellipse(drawX, Math.round(this.y + 2), 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cột sáng màu theo phẩm chất (đứng trên mặt đất)
      if (!this.isHeld) {
        const beamH = this.item.rarity === "mythic" ? 68 : this.item.rarity === "epic" ? 54 : this.item.rarity === "rare" ? 42 : 28;
        const beamW = this.item.rarity === "mythic" ? 18 : 12;
        ctx.globalCompositeOperation = "lighter";
        const grad = ctx.createLinearGradient(drawX, drawY - 12, drawX, drawY - 12 - beamH);
        grad.addColorStop(0, r.color);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = this.item.rarity === "common" ? 0.25 : 0.46;
        ctx.fillStyle = grad;
        ctx.fillRect(drawX - beamW / 2, drawY - 12 - beamH, beamW, beamH);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }

      // Hòm báu HD
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this.sprite.canvas, drawX - 15, drawY - 28, 30, 30);

      // Nhãn phẩm chất nhỏ phía trên khi hiếm+ hoặc đang cầm
      if (this.item.rarity !== "common" || this.isHeld) {
        const slotMeta = EQUIP_SLOTS[this.item.slot];
        const tag = `${slotMeta.icon} ${r.name}`;
        ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = "center";
        const tw = Math.ceil(ctx.measureText(tag).width) + 12;
        ctx.fillStyle = "rgba(12, 18, 22, 0.88)";
        ctx.fillRect(drawX - tw / 2, drawY - 46, tw, 18);
        ctx.strokeStyle = r.border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(drawX - tw / 2, drawY - 46, tw, 18);
        ctx.fillStyle = r.color;
        ctx.fillText(tag, drawX, drawY - 33);
      }
      ctx.restore();
    }
  }

  class EquipmentManager {
    constructor() {
      this.equipped = {
        armor: null,
        crest: null,
        claw: null,
        collar: null,
      };
      this.inventory = [];
      this.maxInventory = 16;
      this.essence = 0; // Kim Cương (giữ tên trường essence để tương thích bản lưu cũ)
      this.selectedItemId = null;
      this.autoSalvageTier = "off";
      this.salvageBonusMult = 1.0;

      // Bảo hiểm (Pity)
      this.nonBossDryKills = 0;
      this.bossDryMythic = 0;
      this.firstBossDropped = false;
    }

    setSalvageBonusMult(mult) {
      this.salvageBonusMult = Math.max(1.0, Number(mult) || 1.0);
    }

    setAutoSalvageTier(tier) {
      this.autoSalvageTier = AUTO_SALVAGE_TIERS.includes(tier) ? tier : "off";
      return this.autoSalvageTier;
    }

    cycleAutoSalvageTier() {
      const idx = AUTO_SALVAGE_TIERS.indexOf(this.autoSalvageTier);
      const nextIdx = (idx + 1) % AUTO_SALVAGE_TIERS.length;
      this.autoSalvageTier = AUTO_SALVAGE_TIERS[nextIdx];
      return this.autoSalvageTier;
    }

    shouldAutoSalvage(item) {
      if (!item || item.locked || item.rarity === "mythic" || this.autoSalvageTier === "off") {
        return false;
      }
      return (RARITY_RANK[item.rarity] || 1) <= (RARITY_RANK[this.autoSalvageTier] || 0);
    }

    /** Đồng bộ bộ đếm UID sau khi nạp bản lưu & chuẩn hóa đồ cũ lên trần +15 */
    syncNextUidFromState() {
      let maxNum = nextItemUid;
      const scan = (item) => {
        if (!item || typeof item.uid !== "string") return;
        const m = /^eq_(\d+)_/.exec(item.uid);
        if (m) {
          const n = parseInt(m[1], 10);
          if (Number.isFinite(n) && n >= maxNum) maxNum = n + 1;
        }
        if (!item.maxLevel || item.maxLevel < 15) item.maxLevel = 15;
        item.locked = Boolean(item.locked);
        if (item.level >= 10 && !item.hiddenStat10) {
          item.hiddenStat10 = this.getMilestoneStat(item.slot, 10);
        }
        if (item.level >= 15 && !item.hiddenStat15) {
          item.hiddenStat15 = this.getMilestoneStat(item.slot, 15);
        }
      };
      for (const slot of SLOT_ORDER) {
        scan(this.equipped[slot]);
      }
      if (Array.isArray(this.inventory)) {
        for (const it of this.inventory) scan(it);
      }
      nextItemUid = maxNum;
      if (!this.selectedItemId || !this.getItemById(this.selectedItemId)) {
        this.selectedItemId =
          (this.inventory[0] && this.inventory[0].uid) ||
          SLOT_ORDER.map((s) => this.equipped[s] && this.equipped[s].uid).find(Boolean) ||
          null;
      }
    }

    getMilestoneStat(slot, tier) {
      if (tier === 5) {
        const pool5 = {
          armor: { key: "maxHp", value: 45, label: "Dòng Ẩn +5: +45 HP tối đa" },
          crest: { key: "spellPower", value: 18, label: "Dòng Ẩn +5: +18% Uy lực Phép" },
          claw: { key: "atk", value: 12, label: "Dòng Ẩn +5: +12 ATK" },
          collar: { key: "speedBonus", value: 12, label: "Dòng Ẩn +5: +12% Tốc độ chạy" },
        };
        return pool5[slot] ? Object.assign({}, pool5[slot]) : null;
      }
      if (tier === 10) {
        const pool10 = {
          armor: { key: "damageReduce", value: 12, label: "Đột Phá +10: +12% Giảm ST" },
          crest: { key: "lifestealPct", value: 10, label: "Đột Phá +10: +10% Hút Máu" },
          claw: { key: "cleaveBonusPct", value: 18, label: "Đột Phá +10: +18% ST Đánh Lan" },
          collar: { key: "maxHpPct", value: 15, label: "Đột Phá +10: +15% MaxHP" },
        };
        return pool10[slot] ? Object.assign({}, pool10[slot]) : null;
      }
      if (tier === 15) {
        const pool15 = {
          armor: { key: "reflectPct", value: 25, label: "Thần Khí +15: Phản 25% ST cận chiến" },
          crest: { key: "cooldownReduce", value: 12, label: "Thần Khí +15: -12% Hồi chiêu kỹ năng" },
          claw: { key: "critChance", value: 20, label: "Thần Khí +15: +20% Chí Mạng" },
          collar: { key: "maxHpRegenPct", value: 1.5, label: "Thần Khí +15: Hồi 1.5% MaxHP/giây" },
        };
        return pool15[slot] ? Object.assign({}, pool15[slot]) : null;
      }
      return null;
    }

    rollBaseStats(chosenSlot, chosenRarity) {
      const mult = (RARITIES[chosenRarity] || RARITIES.common).statMult;
      const roll = () => 0.9 + Math.random() * 0.22;
      const stats = {};
      if (chosenSlot === "armor") {
        stats.maxHp = Math.round((26 + Math.random() * 14) * mult * roll());
        if (chosenRarity !== "common") {
          stats.damageReduce = Math.min(28, Math.round((4 + Math.random() * 3.5) * mult * 10) / 10);
        }
        if (chosenRarity === "mythic") {
          stats.reflectPct = Math.round(10 + Math.random() * 8);
        }
      } else if (chosenSlot === "crest") {
        stats.cooldownReduce = Math.min(36, Math.round((7 + Math.random() * 4) * mult));
        if (chosenRarity !== "common") {
          stats.spellPower = Math.round((10 + Math.random() * 6) * mult);
        }
        if (chosenRarity === "mythic") {
          stats.spellRadius = Math.round(15 + Math.random() * 10);
        }
      } else if (chosenSlot === "claw") {
        stats.atk = Math.round((5 + Math.random() * 3.5) * mult * roll());
        if (chosenRarity !== "common") {
          stats.critChance = Math.min(35, Math.round((5 + Math.random() * 3.5) * mult));
        }
        if (chosenRarity === "mythic") {
          stats.lifestealPct = Math.round(6 + Math.random() * 5);
        }
      } else if (chosenSlot === "collar") {
        stats.speedBonus = Math.round((6 + Math.random() * 4) * mult);
        if (chosenRarity !== "common") {
          stats.hpRegen = Math.round((1.4 + Math.random() * 1.1) * mult * 10) / 10;
        }
        if (chosenRarity === "mythic") {
          stats.energyRegen = Math.round((1.5 + Math.random() * 1.2) * 10) / 10;
        }
      }
      return stats;
    }

    pickAffixForSlot(chosenSlot) {
      const affixPool = {
        armor: [
          { id: "low_hp_shield", label: "Khiên Hộ Mệnh: Giảm thêm 20% sát thương khi HP < 40%" },
          { id: "thorns", label: "Gai Phản Đòn: Phản lại 12% sát thương cận chiến" },
        ],
        crest: [
          { id: "rain_heal", label: "Mưa Thánh: Phép Mưa hồi +28 HP cho Sói & dân làng" },
          { id: "lightning_chain", label: "Sét Lan: Phép Sét giật lan thêm 2 kẻ địch gần" },
        ],
        claw: [
          { id: "lifesteal", label: "Hút Sinh Lực: Đòn cắn hồi 8% sát thương gây ra" },
          { id: "heavy_knock", label: "Cuồng Lực: Tăng 40% đẩy lùi & +10% choáng" },
        ],
        collar: [
          { id: "swift_hunt", label: "Thần Hành: Tăng 12% tốc độ đánh khi truy kích" },
          { id: "sea_luck", label: "Phúc Hải Thần: +15% Kim Cương khi phân giải" },
        ],
      };
      return affixPool[chosenSlot] ? pickRandom(affixPool[chosenSlot]) : null;
    }

    getItemById(uid) {
      for (const slot of SLOT_ORDER) {
        if (this.equipped[slot] && this.equipped[slot].uid === uid) return this.equipped[slot];
      }
      return this.inventory.find((it) => it.uid === uid) || null;
    }

    isEquipped(uid) {
      return SLOT_ORDER.some((s) => this.equipped[s] && this.equipped[s].uid === uid);
    }

    getItemDisplayName(item, isEvil = false) {
      if (!item) return "";
      const base = isEvil ? item.baseEvil : item.baseGood;
      return item.level > 0 ? `${base} +${item.level}` : base;
    }

    createItem({ slot = null, rarity = "common", element = null, setId = null } = {}) {
      const chosenSlot = slot || pickRandom(SLOT_ORDER);
      const chosenRarity = RARITIES[rarity] ? rarity : "common";
      const tplList = ITEM_TEMPLATES[chosenSlot][chosenRarity];
      const tpl = pickRandom(tplList);
      const chosenElement = element || pickRandom(["light", "flame", "sea"]);
      const stats = this.rollBaseStats(chosenSlot, chosenRarity);

      // Hiệu ứng đặc biệt cho Sử Thi & Thần Thoại
      const affix = chosenRarity === "epic" || chosenRarity === "mythic" ? this.pickAffixForSlot(chosenSlot) : null;

      return {
        uid: `eq_${nextItemUid++}_${Math.random().toString(36).slice(2, 5)}`,
        slot: chosenSlot,
        rarity: chosenRarity,
        element: chosenElement,
        baseGood: tpl.baseGood,
        baseEvil: tpl.baseEvil,
        setId: setId || tpl.setId || null,
        level: 0,
        maxLevel: 15,
        locked: false,
        stats,
        affix,
        hiddenStat: null, // Mở khóa ở +5
        hiddenStat10: null, // Mở khóa ở +10
        hiddenStat15: null, // Mở khóa ở +15 (Thần Khí)
      };
    }

    /** Tạo trang bị Thần Thoại cường hóa sẵn (mặc định +5, mở sẵn dòng ẩn mốc +5 cho phần thưởng Đại Boss) */
    createEnchantedMythic(level = 5) {
      const item = this.createItem({ rarity: "mythic" });
      const targetLv = Math.min(item.maxLevel || 15, Math.max(0, Math.floor(Number(level) || 0)));
      // Không nhân trực tiếp vào item.stats vì computeStats() đã nhân (1 + item.level * 0.15) giống enchantItem()
      item.level = targetLv;
      if (item.level >= 5 && !item.hiddenStat) {
        item.hiddenStat = this.getMilestoneStat(item.slot, 5);
      }
      if (item.level >= 10 && !item.hiddenStat10) {
        item.hiddenStat10 = this.getMilestoneStat(item.slot, 10);
      }
      if (item.level >= 15 && !item.hiddenStat15) {
        item.hiddenStat15 = this.getMilestoneStat(item.slot, 15);
      }
      return item;
    }

    /** Tạo Ấn Ký Độc Quyền từ Thần Thú Địch (Hổ Lửa Vô Diện / Gấu Băng Bắc Cực) */
    createRivalArtifact(rivalKind = "rival_tiger", rareLuck = 0) {
      const isTiger = rivalKind === "rival_tiger";
      const mythicChance = Math.min(0.85, 0.42 * (1 + Math.max(0, Number(rareLuck) || 0) * 1.1));
      const isMythic = Math.random() < mythicChance;
      const rarity = isMythic ? "mythic" : "epic";
      const slot = isTiger ? "claw" : "armor";
      const item = this.createItem({
        slot,
        rarity,
        element: isTiger ? "flame" : "sea",
        setId: isTiger ? "war_wolf" : "ocean_god",
      });
      if (isTiger) {
        item.baseGood = isMythic ? "🔥 Trảo Hổ Lửa Vô Diện" : "🔥 Nanh Hổ Lửa Cổ Đại";
        item.baseEvil = isMythic ? "🔥 Ma Trảo Hổ Lửa Đế Vương" : "🔥 Huyết Trảo Hổ Lửa";
        item.stats.atk = Math.round((item.stats.atk || 10) * 1.24 + 4);
        item.stats.critChance = Math.min(40, (item.stats.critChance || 12) + 6);
        item.affix = {
          id: "lifesteal",
          label: "Hổ Diệm Độc Quyền: Đòn cắn thiêu đốt & hút 10% sinh lực",
        };
      } else {
        item.baseGood = isMythic ? "❄️ Thánh Giáp Gấu Băng Vương" : "❄️ Giáp Gấu Băng Bắc Cực";
        item.baseEvil = isMythic ? "❄️ Băng Giáp Cự Thú Thâm Uyên" : "❄️ Giáp Băng Giá Cổ Thần";
        item.stats.maxHp = Math.round((item.stats.maxHp || 65) * 1.28 + 30);
        item.stats.damageReduce = Math.min(30, Math.round(((item.stats.damageReduce || 8) + 3.5) * 10) / 10);
        item.affix = {
          id: "thorns",
          label: "Băng Cốt Độc Quyền: Phản 14% sát thương & làm chậm địch",
        };
      }
      return item;
    }

    /**
     * Bảng tỷ lệ rơi hiếm hơn từ Quái Vật Biển & Thần Thú Địch:
     * - raider: 4.5% (75% Thường, 22% Hiếm, 3% Sử Thi, 0% Thần Thoại)
     * - brute:  16%   (40% Thường, 44% Hiếm, 14.5% Sử Thi, 1.5% Thần Thoại)
     * - boss:   100% món 1 + 25% món 2 (hưởng trọn rareLuckBonus từ Khát Máu Đại Dương / Lò Rèn / Tầm Bảo)
     * - rival_tiger / rival_bear: 100% Ấn Ký Độc Quyền Sử Thi/Thần Thoại + 35% món 2
     * - bloodMoon: +50% tỷ lệ rơi đồ
     */
    rollDropForEnemy(enemy, waveNumber = 1, opts = {}) {
      if (!enemy) return [];
      const kind = enemy.kind || "raider";
      const bloodMoonMult = opts && opts.bloodMoon ? 1.5 : 1.0;
      const rareLuck = Math.max(0, Number(opts && opts.rareLuckBonus) || 0);
      const waveBonus = Math.min(0.1, Math.max(0, (waveNumber - 1) * 0.006));
      const dropped = [];

      const rollRarity = (weights) => {
        const r = Math.random();
        let acc = 0;
        for (const [key, w] of weights) {
          acc += w;
          if (r <= acc) return key;
        }
        return weights[0][0];
      };

      if (kind === "rival_tiger" || kind === "rival_bear") {
        dropped.push(this.createRivalArtifact(kind, rareLuck));
        const bonusDropChance = Math.min(0.85, 0.35 * bloodMoonMult * (1 + rareLuck * 0.7));
        if (Math.random() < bonusDropChance) {
          const epicRate = Math.min(0.85, 0.4 * (1 + rareLuck * 0.8));
          dropped.push(this.createItem({ rarity: Math.random() < epicRate ? "epic" : "rare" }));
        }
        return dropped;
      }

      if (kind === "boss") {
        let r1;
        if (!this.firstBossDropped) {
          this.firstBossDropped = true;
          r1 = Math.random() < Math.min(0.45, 0.14 * (1 + rareLuck * 1.4)) ? "mythic" : "epic";
        } else if (this.bossDryMythic >= 5) {
          r1 = "mythic";
        } else {
          const mythicW = Math.min(0.48, (0.1 + waveBonus * 0.5) * bloodMoonMult * (1 + rareLuck * 1.6));
          const epicW = Math.min(0.62, (0.38 + waveBonus * 0.5) * (1 + rareLuck * 0.45));
          const rareW = Math.max(0.05, 1 - mythicW - epicW);
          r1 = rollRarity([
            ["mythic", mythicW],
            ["epic", epicW],
            ["rare", rareW],
          ]);
        }
        if (r1 === "mythic") this.bossDryMythic = 0;
        else this.bossDryMythic += 1;

        dropped.push(this.createItem({ rarity: r1 }));

        // 25% cơ hội rơi món thứ 2 từ Boss (tăng khi Huyết Nguyệt & rareLuck)
        const secondChance = Math.min(0.75, 0.25 * bloodMoonMult * (1 + rareLuck * 0.8));
        if (Math.random() < secondChance) {
          const r2 = Math.random() < Math.min(0.75, 0.32 * (1 + rareLuck * 0.9)) ? "epic" : "rare";
          dropped.push(this.createItem({ rarity: r2 }));
        }
        return dropped;
      }

      const baseDropChance = (kind === "brute" ? 0.16 : 0.045) * bloodMoonMult * (1 + rareLuck * 1.6);
      const pityTriggered = this.nonBossDryKills >= 22;
      if (pityTriggered || Math.random() < baseDropChance + waveBonus * 0.25) {
        this.nonBossDryKills = 0;
        let rarity;
        if (kind === "brute") {
          const mythicW = Math.min(0.16, (0.015 + waveBonus * 0.15) * (1 + rareLuck * 1.8));
          const epicW = Math.min(0.48, (0.145 + waveBonus * 0.45) * (1 + rareLuck * 1.3));
          const rareW = Math.min(0.5, 0.44 + waveBonus * 0.4);
          const commonW = Math.max(0.05, 1 - mythicW - epicW - rareW);
          rarity = rollRarity([
            ["mythic", mythicW],
            ["epic", epicW],
            ["rare", rareW],
            ["common", commonW],
          ]);
        } else {
          const epicW = Math.min(0.28, 0.03 + waveBonus * 0.3 + rareLuck * 0.3);
          const rareW = Math.min(0.55, 0.22 + waveBonus * 0.7 + rareLuck * 0.45);
          const commonW = Math.max(0.2, 1 - epicW - rareW);
          rarity = rollRarity([
            ["epic", epicW],
            ["rare", rareW],
            ["common", commonW],
          ]);
        }
        dropped.push(this.createItem({ rarity }));
      } else {
        this.nonBossDryKills += 1;
      }

      return dropped;
    }

    addToInventory(item) {
      if (!item) return { stored: false, salvagedEssence: 0 };
      if (this.shouldAutoSalvage(item)) {
        const gained = this.getSalvageValue(item);
        this.essence += gained;
        return { stored: false, salvagedEssence: gained, autoSalvaged: true };
      }
      if (this.inventory.length < this.maxInventory) {
        this.inventory.push(item);
        if (!this.selectedItemId) this.selectedItemId = item.uid;
        return { stored: true, salvagedEssence: 0 };
      }
      // Kho đầy -> tự phân giải món Thường chưa khóa cũ nhất hoặc chính món mới
      const commonIdx = this.inventory.findIndex((it) => it.rarity === "common" && !it.locked);
      if (commonIdx >= 0 && item.rarity !== "common") {
        const removed = this.inventory.splice(commonIdx, 1)[0];
        const gained = this.getSalvageValue(removed);
        this.essence += gained;
        this.inventory.push(item);
        return { stored: true, salvagedEssence: gained };
      }
      const gained = this.getSalvageValue(item);
      this.essence += gained;
      return { stored: false, salvagedEssence: gained };
    }

    equipItem(item) {
      if (!item || !EQUIP_SLOTS[item.slot]) return null;
      // Nếu đang ở trong kho -> rút ra khỏi kho
      const invIdx = this.inventory.findIndex((it) => it.uid === item.uid);
      if (invIdx >= 0) this.inventory.splice(invIdx, 1);

      const previous = this.equipped[item.slot];
      this.equipped[item.slot] = item;
      if (previous && previous.uid !== item.uid) {
        this.addToInventory(previous);
      }
      this.selectedItemId = item.uid;
      return previous;
    }

    unequipSlot(slot) {
      const item = this.equipped[slot];
      if (!item) return false;
      if (this.inventory.length >= this.maxInventory) return false;
      this.equipped[slot] = null;
      this.inventory.push(item);
      this.selectedItemId = item.uid;
      return true;
    }

    getSalvageValue(item) {
      if (!item) return 0;
      const base = (RARITIES[item.rarity] || RARITIES.common).salvageEssence;
      const levelBonus = item.level * 8;
      const luckBonus = item.affix && item.affix.id === "sea_luck" ? 1.15 : 1.0;
      const relicBonus = Math.max(1.0, Number(this.salvageBonusMult) || 1.0);
      return Math.round((base + levelBonus) * luckBonus * relicBonus);
    }

    salvageItem(uid) {
      const idx = this.inventory.findIndex((it) => it.uid === uid);
      if (idx < 0) return { ok: false, essence: 0, reason: "Không thể phân giải đồ đang mặc!" };
      if (this.inventory[idx].locked) {
        return { ok: false, essence: 0, reason: "Trang bị đang khóa 🔒 — mở khóa trước khi rã!" };
      }
      const item = this.inventory.splice(idx, 1)[0];
      const gained = this.getSalvageValue(item);
      this.essence += gained;
      if (this.selectedItemId === uid) {
        this.selectedItemId = this.inventory[0]?.uid || null;
      }
      return { ok: true, essence: gained, item };
    }

    salvageAllCommon() {
      let count = 0;
      let totalEssence = 0;
      for (let i = this.inventory.length - 1; i >= 0; i--) {
        if (this.inventory[i].rarity === "common" && !this.inventory[i].locked) {
          const item = this.inventory.splice(i, 1)[0];
          totalEssence += this.getSalvageValue(item);
          count += 1;
        }
      }
      this.essence += totalEssence;
      if (this.selectedItemId && !this.getItemById(this.selectedItemId)) {
        this.selectedItemId = this.inventory[0]?.uid || null;
      }
      return { count, essence: totalEssence };
    }

    /** Rã 1 chạm toàn bộ đồ Thường + Hiếm chưa khóa trong kho */
    salvageUpToRare() {
      let count = 0;
      let totalEssence = 0;
      for (let i = this.inventory.length - 1; i >= 0; i--) {
        const it = this.inventory[i];
        if (!it || it.locked) continue;
        if (it.rarity === "common" || it.rarity === "rare") {
          this.inventory.splice(i, 1);
          totalEssence += this.getSalvageValue(it);
          count += 1;
        }
      }
      this.essence += totalEssence;
      if (this.selectedItemId && !this.getItemById(this.selectedItemId)) {
        this.selectedItemId = this.inventory[0]?.uid || null;
      }
      return { count, essence: totalEssence };
    }

    /** Rã 1 chạm toàn bộ trang bị chưa khóa trong kho (không đụng đồ đang mặc hoặc đang khóa) */
    salvageAllUnlocked() {
      let count = 0;
      let totalEssence = 0;
      for (let i = this.inventory.length - 1; i >= 0; i--) {
        const it = this.inventory[i];
        if (!it || it.locked) continue;
        this.inventory.splice(i, 1);
        totalEssence += this.getSalvageValue(it);
        count += 1;
      }
      this.essence += totalEssence;
      if (this.selectedItemId && !this.getItemById(this.selectedItemId)) {
        this.selectedItemId = this.inventory[0]?.uid || null;
      }
      return { count, essence: totalEssence };
    }

    toggleLockItem(uid) {
      const item = this.getItemById(uid);
      if (!item) return { ok: false, reason: "Không tìm thấy trang bị." };
      item.locked = !item.locked;
      return { ok: true, item, locked: item.locked };
    }

    getRerollCost() {
      return { diamond: 35 };
    }

    /** Tẩy Dòng (35💎): roll lại chỉ số cơ bản ngẫu nhiên, giữ nguyên phẩm chất, slot, bộ, cấp & mốc đột phá */
    rerollItemStats(uid) {
      const item = this.getItemById(uid);
      if (!item) return { ok: false, reason: "Không tìm thấy trang bị." };
      const cost = this.getRerollCost().diamond;
      if (this.essence < cost) {
        return { ok: false, reason: `Thiếu Kim Cương (${this.essence}/${cost}💎)` };
      }
      this.essence -= cost;
      const newStats = this.rollBaseStats(item.slot, item.rarity);
      item.stats = newStats;
      return { ok: true, item, cost };
    }

    getAscendCost(item) {
      if (!item) return null;
      const map = {
        common: { nextRarity: "rare", diamond: 60 },
        rare: { nextRarity: "epic", diamond: 140 },
        epic: { nextRarity: "mythic", diamond: 300 },
      };
      return map[item.rarity] || null;
    }

    /** Thăng Phẩm: Thường -> Hiếm (60💎) -> Sử Thi (140💎) -> Thần Thoại (300💎) */
    ascendItemRarity(uid) {
      const item = this.getItemById(uid);
      if (!item) return { ok: false, reason: "Không tìm thấy trang bị." };
      const plan = this.getAscendCost(item);
      if (!plan) return { ok: false, reason: "Đã đạt phẩm chất tối đa (Thần Thoại)!" };
      if (this.essence < plan.diamond) {
        return { ok: false, reason: `Thiếu Kim Cương (${this.essence}/${plan.diamond}💎)` };
      }
      const prevRarity = item.rarity;
      const nextRarity = plan.nextRarity;
      this.essence -= plan.diamond;
      item.rarity = nextRarity;

      const prevMult = (RARITIES[prevRarity] || RARITIES.common).statMult;
      const nextMult = (RARITIES[nextRarity] || RARITIES.mythic).statMult;
      const ratio = nextMult / Math.max(0.5, prevMult);
      const rolled = this.rollBaseStats(item.slot, nextRarity);
      const curStats = item.stats || {};
      const merged = {};
      for (const [k, v] of Object.entries(curStats)) {
        if (k === "damageReduce" || k === "hpRegen" || k === "energyRegen") {
          merged[k] = Math.round(v * ratio * 10) / 10;
        } else {
          merged[k] = Math.max(1, Math.round(v * ratio));
        }
      }
      for (const [k, v] of Object.entries(rolled)) {
        if (merged[k] === undefined) merged[k] = v;
      }
      if (merged.damageReduce) merged.damageReduce = Math.min(28, merged.damageReduce);
      if (merged.cooldownReduce) merged.cooldownReduce = Math.min(36, merged.cooldownReduce);
      if (merged.critChance) merged.critChance = Math.min(35, merged.critChance);
      item.stats = merged;

      if ((nextRarity === "epic" || nextRarity === "mythic") && !item.affix) {
        item.affix = this.pickAffixForSlot(item.slot);
      }
      if (!item.maxLevel || item.maxLevel < 15) item.maxLevel = 15;
      return { ok: true, item, fromRarity: prevRarity, toRarity: nextRarity, cost: plan.diamond };
    }

    getEnchantCost(item) {
      if (!item) return null;
      const maxLv = Math.max(15, item.maxLevel || 15);
      if (item.level >= maxLv) return null;
      const rarityFactor = item.rarity === "mythic" ? 2.0 : item.rarity === "epic" ? 1.5 : item.rarity === "rare" ? 1.2 : 1.0;
      const nextLv = item.level + 1;
      const baseCost = 10 + nextLv * 7 + Math.max(0, nextLv - 5) * 4 + Math.max(0, nextLv - 10) * 8;
      return {
        essence: Math.round(baseCost * rarityFactor),
        mana: 0,
      };
    }

    enchantItem(uid, village) {
      const item = this.getItemById(uid);
      if (!item) return { ok: false, reason: "Không tìm thấy trang bị." };
      if (!item.maxLevel || item.maxLevel < 15) item.maxLevel = 15;
      if (item.level >= item.maxLevel) return { ok: false, reason: `Đã đạt cấp tối đa +${item.maxLevel}!` };
      const cost = this.getEnchantCost(item);
      if (this.essence < cost.essence) {
        return { ok: false, reason: `Thiếu Kim Cương (${this.essence}/${cost.essence}💎)` };
      }

      this.essence -= cost.essence;
      item.level += 1;

      // Mở khóa 3 mốc đột phá: +5 (Dòng Ẩn), +10 (Đột Phá), +15 (Thần Khí)
      let unlockedHidden = false;
      let unlockedMilestone = 0;
      if (item.level === 5 && !item.hiddenStat) {
        unlockedHidden = true;
        unlockedMilestone = 5;
        item.hiddenStat = this.getMilestoneStat(item.slot, 5);
      } else if (item.level === 10 && !item.hiddenStat10) {
        unlockedHidden = true;
        unlockedMilestone = 10;
        item.hiddenStat10 = this.getMilestoneStat(item.slot, 10);
      } else if (item.level === 15 && !item.hiddenStat15) {
        unlockedHidden = true;
        unlockedMilestone = 15;
        item.hiddenStat15 = this.getMilestoneStat(item.slot, 15);
      }

      return { ok: true, item, unlockedHidden, unlockedMilestone };
    }

    /** Tính tổng chỉ số cộng thêm + hiệu ứng cộng hưởng Thiện/Ác + Hiệu ứng Bộ 2/4 món */
    computeStats(isEvil = false) {
      const total = {
        maxHp: 0,
        maxHpPct: 0,
        atk: 0,
        damageReduce: 0,
        reflectPct: 0,
        cooldownReduce: 0,
        spellPower: 0,
        spellRadius: 0,
        critChance: 0,
        lifestealPct: 0,
        cleaveBonusPct: 0,
        speedBonus: 0,
        hpRegen: 0,
        maxHpRegenPct: 0,
        energyRegen: 0,
        affixes: new Set(),
        setCounts: { ocean_god: 0, war_wolf: 0 },
        activeSets: [],
        hpPctMult: 1,
        atkPctMult: 1,
        hasOcean4: false,
        hasWarWolf4: false,
      };

      for (const slot of SLOT_ORDER) {
        const item = this.equipped[slot];
        if (!item) continue;

        // Cộng hưởng bản chất: Thủy Quang (+20% cho Bạch Lang), Hỏa Ám (+20% cho Hỏa Lang)
        const resonance =
          (item.element === "light" && !isEvil) || (item.element === "flame" && isEvil) ? 1.2 : 1.0;
        const levelMult = 1 + item.level * 0.15;
        const mult = resonance * levelMult;

        const s = item.stats || {};
        if (s.maxHp) total.maxHp += Math.round(s.maxHp * mult);
        if (s.atk) total.atk += Math.round(s.atk * mult);
        if (s.damageReduce) total.damageReduce += s.damageReduce * mult;
        if (s.reflectPct) total.reflectPct += Math.round(s.reflectPct * mult);
        if (s.cooldownReduce) total.cooldownReduce += s.cooldownReduce * mult;
        if (s.spellPower) total.spellPower += Math.round(s.spellPower * mult);
        if (s.spellRadius) total.spellRadius += Math.round(s.spellRadius * mult);
        if (s.critChance) total.critChance += s.critChance * mult;
        if (s.lifestealPct) total.lifestealPct += s.lifestealPct * mult;
        if (s.speedBonus) total.speedBonus += s.speedBonus * mult;
        if (s.hpRegen) total.hpRegen += s.hpRegen * mult;
        if (s.energyRegen) total.energyRegen += s.energyRegen * mult;

        for (const ms of [item.hiddenStat, item.hiddenStat10, item.hiddenStat15]) {
          if (ms && ms.key) {
            total[ms.key] = (total[ms.key] || 0) + ms.value;
          }
        }
        if (item.affix) {
          total.affixes.add(item.affix.id);
        }
        if (item.setId && total.setCounts[item.setId] !== undefined) {
          total.setCounts[item.setId] += 1;
        }
      }

      // Hiệu ứng Bộ (2 món & 4 món)
      if (total.setCounts.ocean_god >= 2) {
        total.hpPctMult += 0.14;
        total.spellPower += 15;
        total.activeSets.push({ id: "ocean_god", tier: total.setCounts.ocean_god >= 4 ? 4 : 2 });
      }
      if (total.setCounts.ocean_god >= 4) {
        total.hasOcean4 = true;
      }

      if (total.setCounts.war_wolf >= 2) {
        total.atkPctMult += 0.14;
        total.critChance += 10;
        total.activeSets.push({ id: "war_wolf", tier: total.setCounts.war_wolf >= 4 ? 4 : 2 });
      }
      if (total.setCounts.war_wolf >= 4) {
        total.hasWarWolf4 = true;
      }

      total.damageReduce = Math.min(58, Math.round(total.damageReduce));
      total.cooldownReduce = Math.min(52, Math.round(total.cooldownReduce));
      total.critChance = Math.min(75, Math.round(total.critChance));
      total.speedBonus = Math.min(48, Math.round(total.speedBonus));
      if (total.affixes.has("lifesteal")) total.lifestealPct += 8;
      if (total.affixes.has("thorns")) total.reflectPct += 12;

      return total;
    }

    getStatSummaryLines(item, isEvil = false) {
      if (!item) return [];
      const resonance =
        (item.element === "light" && !isEvil) || (item.element === "flame" && isEvil) ? 1.2 : 1.0;
      const mult = resonance * (1 + item.level * 0.15);
      const s = item.stats || {};
      const lines = [];
      if (s.maxHp) lines.push(`+${Math.round(s.maxHp * mult)} HP tối đa`);
      if (s.damageReduce) lines.push(`-${(s.damageReduce * mult).toFixed(1)}% Sát thương nhận`);
      if (s.reflectPct) lines.push(`Phản ${Math.round(s.reflectPct * mult)}% sát thương`);
      if (s.cooldownReduce) lines.push(`-${Math.round(s.cooldownReduce * mult)}% Hồi chiêu phép`);
      if (s.spellPower) lines.push(`+${Math.round(s.spellPower * mult)}% Uy lực phép`);
      if (s.spellRadius) lines.push(`+${Math.round(s.spellRadius * mult)}% Phạm vi phép`);
      if (s.atk) lines.push(`+${Math.round(s.atk * mult)} Sức mạnh ATK`);
      if (s.critChance) lines.push(`+${Math.round(s.critChance * mult)}% Tỷ lệ chí mạng`);
      if (s.lifestealPct) lines.push(`Hút ${Math.round(s.lifestealPct * mult)}% máu khi cắn`);
      if (s.speedBonus) lines.push(`+${Math.round(s.speedBonus * mult)}% Tốc độ di chuyển`);
      if (s.hpRegen) lines.push(`+${(s.hpRegen * mult).toFixed(1)} HP/giây`);
      if (s.energyRegen) lines.push(`+${(s.energyRegen * mult).toFixed(1)} Thể lực/giây`);
      if (item.affix) lines.push(`✦ ${item.affix.label}`);
      if (item.hiddenStat) lines.push(`★ ${item.hiddenStat.label}`);
      if (item.hiddenStat10) lines.push(`★★ ${item.hiddenStat10.label}`);
      if (item.hiddenStat15) lines.push(`👑 ${item.hiddenStat15.label}`);
      if (resonance > 1.0) lines.push(`✧ Cộng hưởng ${ELEMENTS[item.element].label} (+20%)`);
      return lines;
    }

    /** Tính bảng chỉ số thực tế của 1 món (đã gồm cộng hưởng bản chất, cấp cường hóa và các mốc +5/+10/+15) */
    getItemEffectiveStats(item, isEvil = false) {
      if (!item) return {};
      const resonance =
        (item.element === "light" && !isEvil) || (item.element === "flame" && isEvil) ? 1.2 : 1.0;
      const mult = resonance * (1 + (item.level || 0) * 0.15);
      const s = item.stats || {};
      const out = {};
      const rInt = (v) => Math.round(v * mult);
      const rDec = (v) => Math.round(v * mult * 10) / 10;

      if (s.maxHp) out.maxHp = rInt(s.maxHp);
      if (s.atk) out.atk = rInt(s.atk);
      if (s.def) out.def = rInt(s.def);
      if (s.damageReduce) out.damageReduce = rDec(s.damageReduce);
      if (s.reflectPct) out.reflectPct = rInt(s.reflectPct);
      if (s.cooldownReduce) out.cooldownReduce = rInt(s.cooldownReduce);
      if (s.spellPower) out.spellPower = rInt(s.spellPower);
      if (s.spellRadius) out.spellRadius = rInt(s.spellRadius);
      if (s.atkSpeed) out.atkSpeed = rInt(s.atkSpeed);
      if (s.critChance) out.critChance = rInt(s.critChance);
      if (s.lifestealPct) out.lifestealPct = rInt(s.lifestealPct);
      if (s.speedBonus) out.speedBonus = rInt(s.speedBonus);
      if (s.hpRegen) out.hpRegen = rDec(s.hpRegen);
      if (s.energyRegen) out.energyRegen = rDec(s.energyRegen);

      for (const ms of [item.hiddenStat, item.hiddenStat10, item.hiddenStat15]) {
        if (ms && ms.key) {
          const hk = ms.key;
          out[hk] = Math.round(((out[hk] || 0) + ms.value) * 10) / 10;
        }
      }
      return out;
    }

    /** So sánh 1 món trang bị với món đang mặc cùng ô (chênh lệch chỉ số + cảnh báo kích/mất mốc bộ 2/4, 4/4) */
    compareItemToEquipped(item, isEvil = false) {
      if (!item) return { isEquipped: false, currentItem: null, statRows: [], extraLines: [], setNotices: [] };
      const isEq = this.isEquipped(item.uid);
      const cur = isEq ? null : this.equipped[item.slot] || null;
      const newStats = this.getItemEffectiveStats(item, isEvil);
      const curStats = cur ? this.getItemEffectiveStats(cur, isEvil) : {};

      const statMeta = [
        { key: "maxHp", unit: "", dec: false, fmt: (v) => `+${v} HP tối đa` },
        { key: "maxHpPct", unit: "%", dec: false, fmt: (v) => `+${v}% MaxHP` },
        { key: "atk", unit: "", dec: false, fmt: (v) => `+${v} Sức mạnh ATK` },
        { key: "def", unit: "", dec: false, fmt: (v) => `+${v} Phòng thủ DEF` },
        { key: "damageReduce", unit: "%", dec: true, fmt: (v) => `-${v.toFixed(1)}% Sát thương nhận` },
        { key: "reflectPct", unit: "%", dec: false, fmt: (v) => `Phản ${v}% sát thương` },
        { key: "cooldownReduce", unit: "%", dec: false, fmt: (v) => `-${v}% Hồi chiêu kỹ năng` },
        { key: "spellPower", unit: "%", dec: false, fmt: (v) => `+${v}% Uy lực phép` },
        { key: "spellRadius", unit: "%", dec: false, fmt: (v) => `+${v}% Phạm vi phép` },
        { key: "atkSpeed", unit: "%", dec: false, fmt: (v) => `+${v}% Tốc độ đánh` },
        { key: "critChance", unit: "%", dec: false, fmt: (v) => `+${v}% Tỷ lệ chí mạng` },
        { key: "lifestealPct", unit: "%", dec: false, fmt: (v) => `Hút ${v}% máu khi cắn` },
        { key: "cleaveBonusPct", unit: "%", dec: false, fmt: (v) => `+${v}% ST Đánh Lan` },
        { key: "speedBonus", unit: "%", dec: false, fmt: (v) => `+${v}% Tốc độ di chuyển` },
        { key: "hpRegen", unit: "", dec: true, fmt: (v) => `+${v.toFixed(1)} HP/giây` },
        { key: "maxHpRegenPct", unit: "%", dec: true, fmt: (v) => `Hồi ${v.toFixed(1)}% MaxHP/giây` },
        { key: "energyRegen", unit: "", dec: true, fmt: (v) => `+${v.toFixed(1)} Thể lực/giây` },
      ];

      const statRows = [];
      for (const m of statMeta) {
        const nv = newStats[m.key] || 0;
        const cv = isEq ? nv : curStats[m.key] || 0;
        if (!nv && !cv) continue;
        const rawDiff = isEq ? 0 : nv - cv;
        const diff = m.dec ? Math.round(rawDiff * 10) / 10 : Math.round(rawDiff);
        statRows.push({
          key: m.key,
          label: m.fmt(nv),
          newVal: nv,
          curVal: cv,
          diff,
          unit: m.unit,
          dec: m.dec,
          isLossOnly: !isEq && nv === 0 && cv > 0,
        });
      }

      const resonance =
        (item.element === "light" && !isEvil) || (item.element === "flame" && isEvil) ? 1.2 : 1.0;
      const extraLines = [];
      if (item.affix) extraLines.push(`✦ ${item.affix.label}`);
      if (item.hiddenStat) extraLines.push(`★ ${item.hiddenStat.label}`);
      if (item.hiddenStat10) extraLines.push(`★★ ${item.hiddenStat10.label}`);
      if (item.hiddenStat15) extraLines.push(`👑 ${item.hiddenStat15.label}`);
      if (resonance > 1.0) extraLines.push(`✧ Cộng hưởng ${ELEMENTS[item.element].label} (+20%)`);

      // Đếm số món từng bộ trước & sau khi đổi / tháo
      const beforeCounts = {};
      const afterCounts = {};
      for (const sid of Object.keys(SET_DEFS)) {
        beforeCounts[sid] = 0;
        afterCounts[sid] = 0;
      }
      for (const sl of SLOT_ORDER) {
        const eqIt = this.equipped[sl];
        if (eqIt && eqIt.setId && beforeCounts[eqIt.setId] !== undefined) {
          beforeCounts[eqIt.setId] += 1;
        }
        const simIt = sl === item.slot ? (isEq ? null : item) : eqIt;
        if (simIt && simIt.setId && afterCounts[simIt.setId] !== undefined) {
          afterCounts[simIt.setId] += 1;
        }
      }

      const fmtSetName = (sd) => (/^bộ\s/i.test(sd.name) ? sd.name : `bộ ${sd.name}`);
      const setNotices = [];
      if (!isEq) {
        if (item.setId && SET_DEFS[item.setId]) {
          const sd = SET_DEFS[item.setId];
          const b = beforeCounts[item.setId] || 0;
          const a = afterCounts[item.setId] || 0;
          if (b < 4 && a >= 4) {
            setNotices.push({ kind: "gain", text: `✦ Kích ${fmtSetName(sd)} (4/4)` });
          } else if (b < 2 && a >= 2) {
            setNotices.push({ kind: "gain", text: `✦ Kích ${fmtSetName(sd)} (2/4)` });
          }
        }
        if (cur && cur.setId && cur.setId !== item.setId && SET_DEFS[cur.setId]) {
          const csd = SET_DEFS[cur.setId];
          const b = beforeCounts[cur.setId] || 0;
          const a = afterCounts[cur.setId] || 0;
          if (b >= 4 && a < 4) {
            setNotices.push({ kind: "loss", text: `⚠ Thay món này sẽ mất ${fmtSetName(csd)} (4/4)` });
          } else if (b >= 2 && a < 2) {
            setNotices.push({ kind: "loss", text: `⚠ Thay món này sẽ mất ${fmtSetName(csd)} (2/4)` });
          }
        }
      } else if (item.setId && SET_DEFS[item.setId]) {
        const sd = SET_DEFS[item.setId];
        const b = beforeCounts[item.setId] || 0;
        if (b === 4) {
          setNotices.push({ kind: "loss", text: `⚠ Tháo món này sẽ mất ${fmtSetName(sd)} (4/4)` });
        } else if (b === 2) {
          setNotices.push({ kind: "loss", text: `⚠ Tháo món này sẽ mất ${fmtSetName(sd)} (2/4)` });
        }
      }

      return { isEquipped: isEq, currentItem: cur, statRows, extraLines, setNotices };
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.EQUIP_SLOTS = EQUIP_SLOTS;
  global.BW2.SLOT_ORDER = SLOT_ORDER;
  global.BW2.RARITIES = RARITIES;
  global.BW2.ELEMENTS = ELEMENTS;
  global.BW2.SET_DEFS = SET_DEFS;
  global.BW2.LootDrop = LootDrop;
  global.BW2.EquipmentManager = EquipmentManager;
})(window);

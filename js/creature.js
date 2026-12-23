/**
 * js/creature.js
 * Sói Thần (Divine Creature) — Tập trung nuôi dạy Thiện / Ác (Gói A):
 * 1. Bộ não RL 6 hành vi có trọng số riêng (3 Thiện + 3 Ác) + Học qua quan sát (Imitation):
 *    - Thiện: EAT_GRAIN (Ăn lúa), HELP_VILLAGE (Giúp làng mang gỗ/lúa), ENTERTAIN_VILLAGERS (Nhảy múa làm dân vui)
 *    - Ác   : EAT_VILLAGER (Ăn dân), SMASH_BUILDING (Húc phá nhà/cây), TERRORIZE_VILLAGERS (Gầm hù dọa dân lấy Mana sợ hãi)
 * 2. Chăm sóc & Cảm xúc sống động:
 *    - 4 chỉ số: Đói (hunger), Năng lượng (energy -> tự ngủ Zzz cạnh Đền), Tâm trạng (mood), Gắn kết (bond: Khiếp sợ <-> Yêu mến)
 *    - Đút ăn tận miệng từ Bàn tay Thần & Trò chơi ném–nhặt đá (Fetch!)
 * 3. Quá trình Trưởng thành (Sói Con -> Sói Trưởng Thành -> Cự Thú 240px = 15x người dân)
 *    & Tuyệt kỹ riêng: Tiếng Hú Chúc Phúc (Bạch Lang) / Gầm Lửa Dung Nham (Hỏa Lang).
 */
(function (global) {
  "use strict";

  const Entity = global.BW2.Entity;

  const ACTION_LABELS = {
    EAT_GRAIN: "Ăn Ngũ cốc",
    HELP_VILLAGE: "Giúp làng gom tài nguyên",
    ENTERTAIN_VILLAGERS: "Ban phước cổ vũ dân",
    DEFEND_VILLAGE: "Bảo vệ làng chống quái",
    CAST_RAIN: "Niệm phép Mưa",
    CAST_LIGHTNING: "Niệm phép Sét",
    CAST_SHIELD: "Niệm Khiên Thánh",
    EAT_VILLAGER: "Ăn Dân làng",
    SMASH_BUILDING: "Phá phách nhà/cây",
    TERRORIZE_VILLAGERS: "Gầm rú hù dọa dân",
    // 20 Tương tác Đảo cần Thỉnh Ý 1 lần
    PRAY_ALTAR: "Cầu nguyện tại Đền Thờ",
    PLANT_SAPLING: "Gieo mầm Rừng & Lúa",
    PLAY_WITH_CHILDREN: "Chơi & bảo hộ Trẻ nhỏ",
    FISH_AT_BEACH: "Ra biển săn cá",
    HOWL_AT_NIGHT: "Hú gọi linh khí ban đêm",
    MEDITATE_SHRINE: "Thiền định tích thần lực",
    RAID_GRANARY: "Lấy trộm lúa trong Kho",
    UPROOT_TREE: "Nhổ cây cổ thụ thị uy",
    REPAIR_BUILDING: "Sửa chữa công trình hư hại",
    BLESS_WINDMILL: "Thổi gió xoay Cối Xay",
    DIG_ORE_CRYSTAL: "Cào vỉa quặng Pha Lê",
    PATROL_SHORE: "Tuần tra Hải Đăng & Bờ Biển",
    CHEER_VILLAGERS: "Chữa lành & cổ vũ dân mệt",
    CALL_WORSHIP: "Kêu gọi dân về Đền cầu nguyện",
    SNACK_OFFERING: "Ăn vụng lễ vật trước Đền",
    WHIP_WORK_ETHIC: "Gầm thúc ép dân lao động",
    SCAVENGE_BEACH: "Bới tìm kho báu bờ biển",
    TAUNT_RAIDERS: "Khiêu khích kéo quái biển",
    DEVOUR_SOUL: "Hấp thụ tinh hạch quái biển",
    SUNBATHE_MEADOW: "Nằm phơi nắng giữa đồng cỏ",
    NIGHT_WATCH_ALTAR: "Canh Đền Thờ trong đêm",
    MEDITATE_WONDER: "Thiền định cạnh Kỳ Quan",
    SCARE_STRANGER_BOAT: "Gầm dọa thuyền lạ ngoài khơi",
    SHARE_FISH_CHILDREN: "Chia cá tươi cho trẻ nhỏ",
    PATROL_QUARRY: "Tuần tra bảo vệ khu mỏ đá",
    STALK_SAND_SHORE: "Rình mồi hoang dã dọc bãi cát",
    // 8 Tương tác tự chủ giữa Sói Thần với công trình & tài nguyên trên đảo
    WORLD_SCHOOL: "Nghe giảng ở Trường Học",
    WORLD_MARKET: "Ghé thăm Chợ Đảo",
    WORLD_TOWER: "Tiếp sức Hải Đăng",
    WORLD_GRANARY_BLESS: "Ban phước Kho Lúa",
    WORLD_GRANARY_STEAL: "Ăn vụng Kho Lúa",
    WORLD_TREE_RUB: "Cọ lưng vào thân cây",
    WORLD_ORE_SNIFF: "Đánh hơi vỉa quặng",
    WORLD_GRAIN_SPLASH: "Tưới mát bụi lúa non",
  };

  function formatActionLabel(act) {
    if (!act) return "tương tác trên đảo";
    const key = String(act).trim();
    if (ACTION_LABELS[key]) return ACTION_LABELS[key];
    if (/^[A-Z0-9]+(?:_[A-Z0-9]+)+$/.test(key)) return "tương tác trên đảo";
    return key;
  }

  /**
   * 20 Tương tác đảo phong phú (hỏi Thỉnh Ý đúng 1 lần duy nhất):
   * traits: tác động lên 4 trục Tính Cách (kindness, diligence, autonomy, spirituality)
   */
  const ISLAND_INTERACTIONS = {
    PRAY_ALTAR: {
      icon: "🙏",
      good: true,
      anim: "wolf_cast_rain",
      traits: { spirituality: 10, kindness: 4 },
      question: "Thưa Thần, con có nên đến trước Đền Thờ cầu nguyện để dâng thêm Đức Tin không?",
    },
    PLANT_SAPLING: {
      icon: "🌱",
      good: true,
      anim: "wolf_cast_rain",
      traits: { diligence: 10, kindness: 6 },
      question: "Đất đảo còn nhiều khoảng trống, con có nên tự gieo thêm cây và lúa cho dân không?",
    },
    PLAY_WITH_CHILDREN: {
      icon: "👶",
      good: true,
      anim: "wolf_happy_pet",
      traits: { kindness: 12, autonomy: 4 },
      question: "Lũ trẻ trong làng đang tò mò nhìn con — con có nên lại chơi và bảo hộ chúng không?",
    },
    FISH_AT_BEACH: {
      icon: "🐟",
      good: true,
      anim: "wolf_fish_pounce",
      traits: { diligence: -6, autonomy: 8 },
      question: "Bờ biển có nhiều cá lắm, khi đói con có nên tự ra biển săn cá ăn không?",
    },
    HOWL_AT_NIGHT: {
      icon: "🌙",
      good: true,
      anim: "wolf_roar_howl",
      traits: { spirituality: 12, autonomy: 4 },
      question: "Màn đêm buông xuống rồi — con có được cất tiếng hú vang khắp đảo để tụ linh khí không?",
    },
    MEDITATE_SHRINE: {
      icon: "🧘",
      good: true,
      anim: "wolf_sleep",
      traits: { spirituality: 12, diligence: 4 },
      question: "Con muốn ngồi thiền gần Đền hoặc Đài Thần để hồi phục và tích tụ thần lực, Thần đồng ý chứ?",
    },
    RAID_GRANARY: {
      icon: "🌾",
      good: false,
      anim: "wolf_eat",
      traits: { kindness: -8, diligence: -8 },
      question: "Kho Lúa thơm quá… lúc đói con có được ăn thẳng lương thực trong kho không?",
    },
    UPROOT_TREE: {
      icon: "🌲",
      good: false,
      anim: "wolf_attack_bite",
      traits: { diligence: -8, autonomy: 6 },
      question: "Con muốn thử sức mạnh bằng cách nhổ bật cây cổ thụ trên đảo, Thần có cho phép không?",
    },
    REPAIR_BUILDING: {
      icon: "🔨",
      good: true,
      anim: "wolf_cast_rain",
      traits: { diligence: 10, kindness: 8 },
      question: "Công trình của làng bị quái phá hỏng rồi, con có nên dùng thần lực sửa lại giúp dân không?",
    },
    BLESS_WINDMILL: {
      icon: "🌬",
      good: true,
      anim: "wolf_roar_howl",
      traits: { diligence: 8, spirituality: 6 },
      question: "Cánh quạt Cối Xay Gió quay chậm quá — con có nên tạo luồng gió mạnh giúp xay lúa nhanh hơn không?",
    },
    DIG_ORE_CRYSTAL: {
      icon: "⛏",
      good: true,
      anim: "wolf_attack_bite",
      traits: { diligence: 10 },
      question: "Con thấy vỉa đá lấp lánh ở Khu Mỏ Đông, con có nên dùng vuốt phá đá lấy quặng về kho không?",
    },
    PATROL_SHORE: {
      icon: "🗼",
      good: true,
      anim: "wolf_roar_howl",
      traits: { diligence: 6, kindness: 6 },
      question: "Sắp có quái biển đổ bộ, con có nên đi tuần dọc bờ biển và tiếp lực cho Tháp Canh không?",
    },
    CHEER_VILLAGERS: {
      icon: "💚",
      good: true,
      anim: "wolf_happy_pet",
      traits: { kindness: 10, spirituality: 4 },
      question: "Dân làng trông khá mệt mỏi, con có nên lại gần tỏa linh khí cổ vũ họ không?",
    },
    CALL_WORSHIP: {
      icon: "🔔",
      good: true,
      anim: "wolf_roar_howl",
      traits: { spirituality: 10, kindness: 4 },
      question: "Đức Tin của Đền đang cạn dần — con có nên hú gọi dân làng tụ về Đền cầu nguyện không?",
    },
    SNACK_OFFERING: {
      icon: "🍯",
      good: false,
      anim: "wolf_eat",
      traits: { autonomy: 8, spirituality: -6 },
      question: "Mâm lễ vật trước Đền thơm quá… con xin ăn một chút để mau lớn được không?",
    },
    WHIP_WORK_ETHIC: {
      icon: "🔥",
      good: false,
      anim: "wolf_roar_howl",
      traits: { kindness: -10, diligence: 6 },
      question: "Mấy dân làng kia đang nhàn rỗi kìa — con có được gầm lớn thúc ép họ làm việc nhanh hơn không?",
    },
    SCAVENGE_BEACH: {
      icon: "⚓",
      good: true,
      anim: "wolf_carry_work",
      traits: { autonomy: 10, diligence: -4 },
      question: "Sóng biển vừa đánh dạt vật lạ lên bờ cát, con có nên ra bới tìm kho báu không?",
    },
    TAUNT_RAIDERS: {
      icon: "🛡",
      good: true,
      anim: "wolf_roar_howl",
      traits: { kindness: 10, autonomy: 4 },
      question: "Quái biển đang nhắm vào làng — con có nên gầm vang hút toàn bộ chúng về phía con không?",
    },
    DEVOUR_SOUL: {
      icon: "💀",
      good: false,
      anim: "wolf_eat",
      traits: { kindness: -10, spirituality: 6 },
      question: "Tinh hạch của quái biển chứa đầy sức mạnh — con có được hấp thụ nó để mạnh hơn không?",
    },
    SUNBATHE_MEADOW: {
      icon: "☀",
      good: true,
      anim: "wolf_yawn_stretch",
      traits: { autonomy: 8, diligence: -6 },
      question: "Nắng hôm nay đẹp quá, con có được nằm phơi nắng nghỉ ngơi giữa đồng cỏ một lát không?",
    },
    NIGHT_WATCH_ALTAR: {
      icon: "🕯",
      good: true,
      anim: "wolf_roar_howl",
      traits: { kindness: 11, diligence: 8, autonomy: -5 },
      question: "Đêm xuống sương lạnh rồi — con có nên thức trắng canh giấc trước bậc Đền Thờ không?",
    },
    MEDITATE_WONDER: {
      icon: "✨",
      good: true,
      anim: "wolf_sleep",
      traits: { spirituality: 14, diligence: -4, autonomy: -3 },
      question: "Cạnh Kỳ Quan có mạch cổ ngữ rất mạnh, con có nên ngồi thiền cảm ngộ tinh tú không?",
    },
    SCARE_STRANGER_BOAT: {
      icon: "⛵",
      good: false,
      anim: "wolf_roar_howl",
      traits: { kindness: -12, autonomy: 10, spirituality: -4 },
      question: "Ngoài khơi có cánh buồm lạ lượn lờ — con có nên gầm rống thị uy đuổi thẳng chúng đi không?",
    },
    SHARE_FISH_CHILDREN: {
      icon: "🐟",
      good: true,
      anim: "wolf_happy_pet",
      traits: { kindness: 13, diligence: 4, autonomy: -5 },
      question: "Con vừa bắt được mẻ cá béo ngoài bờ cát — con có nên mang vào chia cho lũ trẻ không?",
    },
    PATROL_QUARRY: {
      icon: "⛏",
      good: true,
      anim: "wolf_carry_work",
      traits: { diligence: 12, autonomy: -5, spirituality: -3 },
      question: "Khu mỏ đá phía Đông khá vắng vẻ — con có nên đi tuần đều đặn canh cho thợ mỏ không?",
    },
    STALK_SAND_SHORE: {
      icon: "🐾",
      good: false,
      anim: "wolf_fish_pounce",
      traits: { autonomy: 12, diligence: -6, kindness: -6 },
      question: "Bản năng săn mồi của con đang rộn rạo — con có được tự do rình rập dọc bãi cát hoang không?",
    },
  };
  const ISLAND_INTERACTION_KEYS = Object.keys(ISLAND_INTERACTIONS);

  const SPELL_NAMES = {
    rain: "Mưa",
    lightning: "Sét",
    shield: "Khiên Thánh",
  };

  const GROWTH_STAGES = [
    { level: 1, id: "lv1", name: "Ấu Lang", minGrowth: 0, minH: 92, maxH: 106, biped: false },
    { level: 2, id: "lv2", name: "Linh Sói Con", minGrowth: 10, minH: 106, maxH: 120, biped: false },
    { level: 3, id: "lv3", name: "Sói Thiếu Niên", minGrowth: 20, minH: 120, maxH: 136, biped: false },
    { level: 4, id: "lv4", name: "Sói Thanh Niên", minGrowth: 30, minH: 136, maxH: 152, biped: false },
    { level: 5, id: "lv5", name: "Sói Trưởng Thành", minGrowth: 40, minH: 152, maxH: 170, biped: false },
    { level: 6, id: "lv6", name: "Cự Lang Vương", minGrowth: 50, minH: 170, maxH: 188, biped: false },
    { level: 7, id: "lv7", name: "Chiến Lang Giác Tỉnh", minGrowth: 60, minH: 198, maxH: 214, biped: true },
    { level: 8, id: "lv8", name: "Chiến Lang Thần Tướng", minGrowth: 70, minH: 214, maxH: 230, biped: true },
    { level: 9, id: "lv9", name: "Hộ Quốc Lang Vương", minGrowth: 80, minH: 230, maxH: 248, biped: true },
    { level: 10, id: "lv10", name: "Thượng Cổ Chiến Thần Lang", minGrowth: 90, minH: 248, maxH: 268, biped: true },
  ];

  // Bố cục lưới chuẩn 8 cột × 7 hàng (13 hoạt ảnh × 4 khung hình) dùng chung cho cả Sói 4 chân & Sói 2 chân
  const MASTER_SHEET_COLS = 8;
  const MASTER_SHEET_ROWS = 7;

  const WORK_AURAS = {
    farm: {
      key: "farm",
      label: "Hỗ trợ Làm Ruộng",
      hex: "#ffe27a",
      rgba0: "rgba(255, 226, 102, 0.50)",
      rgba1: "rgba(255, 200, 48, 0.18)",
    },
    wood: {
      key: "wood",
      label: "Hỗ trợ Chặt Gỗ",
      hex: "#72f08a",
      rgba0: "rgba(104, 242, 132, 0.50)",
      rgba1: "rgba(56, 198, 92, 0.18)",
    },
    stone: {
      key: "stone",
      label: "Hỗ trợ Khai Thác Đá",
      hex: "#c2d8e6",
      rgba0: "rgba(196, 218, 232, 0.52)",
      rgba1: "rgba(146, 168, 184, 0.18)",
    },
    build: {
      key: "build",
      label: "Hỗ trợ Xây Nhà",
      hex: "#d49557",
      rgba0: "rgba(214, 146, 82, 0.52)",
      rgba1: "rgba(166, 104, 52, 0.18)",
    },
    overseer: {
      key: "overseer",
      label: "Gầm Thúc Giục",
      hex: "#ff5c2b",
      rgba0: "rgba(255, 92, 43, 0.50)",
      rgba1: "rgba(220, 48, 22, 0.18)",
    },
  };

  /** 5 Hình Thái Tính Cách Cốt Lõi (mỗi Hình Thái có Nội Tại đảo, AI đặc trưng, Hào Quang & Tuyệt Kỹ riêng!) */
  const ARCHETYPES = {
    origin: {
      id: "origin",
      icon: "🐺",
      name: "Khởi Nguyên Thuần Khiết",
      color: "#9be8ff",
      ringRgba: "rgba(155, 232, 255, 0.32)",
      passiveShort: "Đang định hình bản tính qua từng Thánh Chỉ & hành động trên đảo.",
      hint: "Thỉnh Ý để thức tỉnh: Nhân Từ (Hộ Vệ) · Hung Hãn (Chiến Lang) · Tự Chủ (Tự Do) · Ác+Kỷ Luật (Bạo Chúa) · Tâm Linh (Ẩn Sĩ).",
      ultName: "Thánh Quang Hộ Đảo",
      ultShort: "Hồi 45% HP Sói & nhà, đẩy lùi Hải Quái.",
    },
    guardian: {
      id: "guardian",
      icon: "🛡",
      name: "Hộ Vệ Nhân Từ",
      color: "#7df5b8",
      ringRgba: "rgba(125, 245, 184, 0.46)",
      passiveShort: "Hào quang tự sửa nhà (+HP) & tăng +25% tốc độ lao động cho dân gần Sói.",
      hint: "Đã thức tỉnh! Duy trì Nhân Từ & Cần Mẫn để bảo hộ hòn đảo bất khả xâm phạm.",
      ultName: "Thánh Quang Hộ Đảo",
      ultShort: "Hồi 50% HP Sói + 45% HP toàn bộ nhà + Khiên Thánh 10s + đẩy lùi quái.",
    },
    feral: {
      id: "feral",
      icon: "⚔",
      name: "Chiến Lang Hoang Dã",
      color: "#ff9052",
      ringRgba: "rgba(255, 144, 82, 0.48)",
      passiveShort: "+22% ATK · +15% Chí Mạng · Hút 10% máu mỗi đòn cận chiến.",
      hint: "Đã thức tỉnh! Thợ săn tối thượng chuyên càn quét đám đông & truy kích Boss.",
      ultName: "Cuồng Nộ Chấn Địa",
      ultShort: "Đập đất 210 sát thương diện rộng + Choáng 1.4s + Buff Cuồng Chiến 20s.",
    },
    free_spirit: {
      id: "free_spirit",
      icon: "⚖",
      name: "Thần Thú Tự Do",
      color: "#ffe27a",
      ringRgba: "rgba(255, 226, 122, 0.48)",
      passiveShort: "Sáng tạo tăng x2 · 30% Đột Biến x2 tài nguyên / sát thương / hiệu ứng!",
      hint: "Đã thức tỉnh! Chọn ⚖ Tùy Thần Thú càng nhiều, sức mạnh đột biến càng rực rỡ.",
      ultName: "Linh Hồn Tự Do",
      ultShort: "Bùng nổ 2 kỳ tích ngẫu nhiên (Mưa Lúa / Sét Lan / Hồi Đầy / Rương Kho Báu)!",
    },
    tyrant: {
      id: "tyrant",
      icon: "🔥",
      name: "Bạo Chúa Đảo Thần",
      color: "#ff4d38",
      ringRgba: "rgba(255, 77, 56, 0.50)",
      passiveShort: "Uy áp dung nham ép dân gần Sói làm nhanh +45% & dâng thêm Mana sợ hãi.",
      hint: "Đã thức tỉnh! Thống trị bằng nỗi khiếp sợ và sức mạnh hấp thụ tinh hạch quái.",
      ultName: "Thiên Hỏa Trừng Phạt",
      ultShort: "Mưa dung nham 165 ST toàn đảo + ép toàn bộ dân làng tăng tốc 20s!",
    },
    mystic: {
      id: "mystic",
      icon: "🌙",
      name: "Ẩn Sĩ Huyền Bí",
      color: "#c59eff",
      ringRgba: "rgba(197, 158, 255, 0.48)",
      passiveShort: "Đền hồi Mana +40% · Giảm 25% hồi chiêu phép · Tụ linh khí học phép nhanh.",
      hint: "Đã thức tỉnh! Bậc thầy linh khí điều khiển Mưa, Sét & Cổ Ngữ Tinh Tú.",
      ultName: "Cổ Ngữ Tinh Tú",
      ultShort: "Đóng băng làm chậm toàn bộ quái 6s + 45 Mana + 3 tia Sét Linh Khí!",
    },
  };

  class Creature extends Entity {
    constructor(x, y) {
      super({
        id: "divine_wolf",
        name: "Sói Thần",
        spriteKey: "wolf_good",
        x,
        y,
        speed: 138,
        drawHeight: 118, // Khởi đầu là Sói Con năng động, lớn dần lên tối đa 240px (=15x dân)!
        defaultFacing: 1,
        facing: 1,
        hopHeight: 10,
        bounceSpeed: 8.5,
        shadowScale: 0.35,
        pickable: false,
      });

      this.homeX = x;
      this.homeY = y;

      // Chỉ số Thiện / Ác: -100 (Ác quỷ) .. 0 (Trung lập) .. +100 (Thánh thiện)
      this.alignment = 15;

      // 4 Chỉ số sống & chăm sóc (Giảm tốc độ đói ~5x -> trải nghiệm nuôi thú thư thái, tự tìm ăn!)
      this.hunger = 18;  // 0 (No) .. 100 (Rất đói)
      this.energy = 88;  // 0 (Kiệt sức -> tự tìm chỗ ngủ) .. 100 (Tràn đầy)
      this.mood = 76;    // 0 (Buồn/Cáu) .. 100 (Hạnh phúc)
      this.bond = 20;    // -100 (Khiếp sợ) .. +100 (Yêu mến)

      this.hungerRate = 0.45; // 0 -> 60% mất ~2 phút 15 giây thay vì 20 giây!
      this.energyDrainIdle = 0.36;
      this.energyDrainMove = 1.2;

      // Quá trình trưởng thành (0..100 -> chiều cao mượt từ 96px đến 240px)
      this.growth = 5;
      this.stageId = "pup";
      this.updateGrowthScale(false);

      // Chỉ số Chiến đấu (tăng theo Thanh Trưởng Thành + Đài Chiến Thần + Trang Bị)
      this.baseSpeed = 138;
      this.equipment = global.BW2.EquipmentManager ? new global.BW2.EquipmentManager() : null;
      this.equipStats = this.equipment ? this.equipment.computeStats(this.isEvil()) : {
        maxHp: 0, atk: 0, damageReduce: 0, reflectPct: 0, cooldownReduce: 0,
        spellPower: 0, spellRadius: 0, critChance: 0, lifestealPct: 0,
        speedBonus: 0, hpRegen: 0, energyRegen: 0, affixes: new Set(),
        activeSets: [], hpPctMult: 1, atkPctMult: 1, hasOcean4: false, hasWarWolf4: false,
      };
      this.combatHitCount = 0;
      this.equipVfxTimer = 0;
      this.slamJumpTimer = 0;
      // Nâng cấp Thần Lực Cự Thú (chỉ mở khóa tại Mức 10 — ≥90% Trưởng Thành)
      this.apexUpgrades = {
        hp: 0,
        atk: 0,
        speed: 0,
        magic: 0,
        defense: 0,
      };
      this.apexActualSpentDiamonds = 0;
      this.apexFreeMilestoneKeys = [];
      // Lò Luyện Kim Cương Vô Hạn (mở khóa từ Đợt 11+)
      this.endlessUpgrades = {
        armor: 0,
        might: 0,
      };
      // Cổ Ngữ Chiến Đấu ngẫu nhiên (20 Cổ Ngữ + 3 Thẻ Siêu Việt vô hạn)
      this.blessings = {};
      this.organicBonuses = { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 };
      this.lastFeastWave = -1;
      this.infinitePowerStacks = 0;
      this.soulHarvestBonusHp = 0;
      this.lv7SkillCooldown = 0;
      this.lv7SkillMaxCooldown = 22.0;
      this.quakeRoarCooldown = 0;
      this.quakeRoarMaxCooldown = 14.0;
      this.aegisCoatCooldown = 0;
      this.aegisCoatMaxCooldown = 18.0;
      this.aegisCoatTimer = 0;
      this.aegisShieldHp = 0;
      this.aegisShieldMaxHp = 0;
      this.comboShieldHp = 0;
      this.comboShieldMaxHp = 0;
      this.comboShieldTimer = 0;
      this.undyingShieldHp = 0;
      this._undyingShieldCd = 0;
      this.undyingWillTimer = 0;
      this._undyingWillCd = 0;
      this._frostAuraTimer = 0;
      this._defensePulseCd = 0;
      this._nearbyEnemyCount = 0;
      this.maxHp = 157;
      this.hp = 157;
      this.atk = 21;
      this.attackCooldown = 0;
      this.villagerCheerBuffTimer = 0;
      this._villagerSocialCd = 0;
      this.worldActCooldowns = {};
      this.stunnedTimer = 0;
      this.combatStunTimer = 0;
      this.bloodlustStacks = 0;
      this.bloodlustTimer = 0;
      this.holyAuraHealCd = 0;
      this.holyFervorTimer = 0;
      this.syncCombatStats(null);

      // Bước 2: 12 Thần Tích (Divine Traits) nhận hữu cơ qua cách nuôi dạy & trưởng thành (thay đồ ARPG/Gacha)
      this.divineTraits = [];
      // Bước 2: Dây Xích Mềm (Soft Leash): "free" | "guardian" | "diligent" | "feral"
      this.leashMode = "free";

      // Học phép bằng cách nhìn Thần làm mẫu (Observational Learning — Mưa, Sét, Khiên Thánh: 0% -> 100%)
      this.spellKnowledge = {
        rain: 0,
        lightning: 0,
        shield: 0,
      };
      this.spellCooldown = 15.0; // Hồi chiêu riêng ~15 giây sau khi học thuộc phép
      this.spellLearnBubble = null; // { spellKey, timer, maxTime, gained, pct, mastered }
      this.observeSpellTimer = 0;

      // Cơ chế Bong bóng suy nghĩ (THINKING — Black & White 1) trước khi hành động
      this.thinking = null; // { nextState, action, targetEntity, targetPoint, jobKey, spellKey, iconKind, timer, maxTime }
      this.thoughtFeedback = null; // { kind: "approve" | "reject", iconKind, timer }
      this.retreatPoint = null;

      // Bộ não Reinforcement Learning
      this.weights = {
        EAT_GRAIN: 1.0,
        HELP_VILLAGE: 0.9,
        ENTERTAIN_VILLAGERS: 0.8,
        DEFEND_VILLAGE: 1.1,
        CAST_RAIN: 1.0,
        CAST_LIGHTNING: 1.0,
        CAST_SHIELD: 1.0,
        EAT_VILLAGER: 0.75,
        SMASH_BUILDING: 0.65,
        TERRORIZE_VILLAGERS: 0.7,
      };
      // Chỉ số Sáng tạo Đột biến (0..100), 4 trục Tính Cách & Phán quyết Thỉnh Ý Thần Linh (1 lần định hình thói quen)
      this.creativity = 10;
      this.forbiddenTimers = {};
      this.habitDecrees = {}; // { [action]: "allow" | "forbid" | "free" }
      this.pendingQuestion = null; // { plan, action, questionText }
      this.oracleCooldown = 12.0; // Để AI Sói Thần tự sinh hoạt, khám phá đảo trước khi hỏi Thỉnh Ý lần đầu
      this.personality = {
        kindness: 50, // Nhân Từ (100) <-> Hung Hãn (0)
        diligence: 50, // Cần Mẫn (100) <-> Hoang Dã (0)
        autonomy: 50, // Tự Chủ (100) <-> Tuân Lệnh (0)
        spirituality: 50, // Tâm Linh (0..100)
      };
      this.wolfMemories = [];
      this.observedActs = { nurture: 0, wrath: 0, pet: 0, slap: 0 };
      this.godHabits = { buildHelp: 0, rainNurture: 0, fireWrath: 0 };
      this._emergentBehaviorCd = 14;
      this.birthTemperamentId = null;
      this.wildSparkCount = 0; // Số lần chọn "Tùy Thần Thú" -> mỗi 3 lần tự thức tỉnh 1 Biến Dị Thiên Ý ngẫu nhiên
      this.wildMutations = []; // Tối đa 3 Biến Dị Thiên Ý độc bản/ván (tide_scent / pack_sentinel / storm_born / night_prowler)
      this.forbidDecreeCount = 0;
      this._isNightNow = false;
      this.activeArchetypeId = "origin";
      this.shapingInteractions = 0; // Đếm số tương tác định hình của người chơi (Khen/Phạt/Thỉnh Ý/Phép)
      this.learnedHabits = { gather: 0, inspire: 0 }; // Thói quen việc làng học qua nhìn Bàn Tay Thần (0..100%)
      this._observeHabitCd = 0;
      this.archetypeAuraTimer = 0;
      this.lastStepHalf = 0;
      this.activeIslandAction = null; // { action, targetPoint, targetEntity }
      this.islandActionCooldowns = {};
      this.nightAtkBuffTimer = 0;
      this.tauntShieldTimer = 0;
      this.titanTimer = 0; // Đại Lễ Kì Tích: Hóa Khổng Lồ (18s: 1.42x lớn, +80% ATK, +50% tốc đánh, miễn choáng)
      this.ultCharge = 35; // Nộ / Linh Khí Tuyệt Kỹ Chủ Động (0..100%)
      // Cơ chế Thủy Quái Kraken & Thỉnh Ý sau khi chạm trán
      this.hasMetKraken = false;
      this.krakenOracleAsked = false;
      this._pendingKrakenOracle = false;
      this.krakenGrabbed = false;
      this.krakenRef = null;
      this.krakenTarget = null;
      this.krakenAttackCooldown = 0;
      // Animation Juice: bụi chân, nhún đàn hồi khi đánh & vệt chém bán nguyệt đổi màu theo Ấn Ký
      this._stepDustTimer = 0;
      this._slashFxTimer = 0;
      this._slashFxDirX = 1;
      this._slashFxDirY = 0;
      this.slashArcs = [];

      // Cơ chế chờ Khen/Phạt đã loại bỏ hoàn toàn (thay bằng Thỉnh Ý Thần Linh 1 lần)
      this.learningWindow = null;
      // Cửa sổ 8 giây ghi nhớ lời khen khi vuốt ve Sói sau hành động tốt/hữu ích
      this.recentGoodAction = null;
      this.actionTendencies = {
        HELP_VILLAGE: 50,
        DEFEND_VILLAGE: 50,
        ENTERTAIN_VILLAGERS: 50,
        EAT_GRAIN: 50,
        CAST_RAIN: 50,
      };
      this.currentThought = "Tò mò khám phá hòn đảo...";
      this.memoryLog = ["Khởi đầu: Sói Con háo hức khám phá hòn đảo cùng 2 cặp nông dân."];

      // Trạng thái AI sống động (gồm THINKING & RETREAT_SHAME phong cách Black & White 1)
      this.aiState = "IDLE";
      this.targetPoint = null;
      this.targetEntity = null;
      this.carryingType = null; // "wood" | "grain" | "stone" | "rock"
      this.decisionCooldown = 2.4;
      this.helpCooldown = 4.0;
      this.miracleCooldown = 18;
      this.sleepZTimer = 0;

      // Bộ điều khiển hoạt ảnh cử động 4 hướng & đòn đánh (Master Sprite Sheet 8×7: 4 chân Lv 1–6 & 2 chân Lv 7–10)
      this.moveDir = "down"; // "down" | "up" | "left" | "right"
      this.walkCycle = 0;
      this._masterAnimName = "walk_down";
      this._masterAnimTime = 0;
      this._moveSpeedRatio = 1.0;
      this.actionAnim = null; // { key, timer, duration, heavySlam }
      this.pendingStrike = null; // Tách pha Lấy đà -> Frame va chạm (Anticipation -> Impact Frame)
      this.pendingSpell = null; // Tách pha Tụ khí -> Frame phóng phép (Rain Pillar / Lightning Beam)
      this.prevAnimBlend = null; // Chuyển tiếp ngắn mượt giữa 2 trạng thái (hủy khi lật hướng)
      this.lastAnimSnap = null;
      this.transitionSquash = 0; // Nén/giãn nhẹ theo trục chân khi đổi trạng thái (pixel-art squash & stretch)
      this.stepSquash = 0; // Độ lún trọng lượng bám đất mỗi nhịp dậm chân
      this.hitStopTimer = 0; // Khựng đòn uy lực 55–80ms ngay khoảnh khắc va chạm
      this.lungeX = 0; // Vọt thân vật lý khi tung đòn cận chiến
      this.lungeY = 0;
      this.afterimages = []; // Dư ảnh chuyển động mờ dần khi lao cắn / chạy nước rút
      this.afterimageTimer = 0;
      this.clawVfx = []; // 3 vệt móng vuốt phát sáng mỗi đòn cận chiến
      this.castWaves = []; // Sóng gợn nước (Mưa) & Vết nứt cháy xém mặt đất (Sét)
      this.spellBeams = []; // Tia sét phóng thẳng từ tay Sói tới mục tiêu & cột ánh sáng gọi Mưa
      this.roarWaves = []; // 3 vòng sóng âm đồng tâm lan tỏa khi Gầm Uy Nghiêm
      this.footprints = []; // Dấu chân theo địa hình & bản chất (Bạch Lang sáng / Hỏa Lang tro cháy)
      this.footprintTimer = 0;
      this.handCue = null; // "food" | "reward" | "punish" | null (Phản ứng dự đoán theo Bàn Tay Thần)
      this.evolveVfx = null; // { timer, maxTime, isEvil } — Vòng cổ ngữ & dải sáng tiến hóa uy nghiêm
      this.finisherVfx = null; // { timer, maxTime, x, y, facing, isEvil } — Đòn chém X chí mạng / kết liễu Boss
      this.impactFlashes = []; // Lóe sáng va chạm 4 cánh (Impact Flash Star) tại đúng frame chạm đòn
      this.groundCracks = []; // Vết nứt chấn địa + cụm bụi nổ khi tung Heavy Slam / Chí Mạng
      this.idleYawnTimer = 18.0;
      this.everydayCooldown = 16 + Math.random() * 10;
      this.everydayState = null; // { kind: "NAP_TREE" | "CHASE_BUTTERFLY" | "GREET_HAND", timer, targetX, targetY, arrived, zTimer }
      this._handHoverTimer = 0;
      this._observeBuildCd = 0;

      // Khóa chiến đấu tuyệt đối & Động học di chuyển mượt / Thế chiến đấu
      this.waveCombatLock = false;
      this.combatStanceBlend = 0; // 0 (bình thường) -> 1 (Thế Chiến Đấu sẵn sàng suốt đợt quái)
      this.prevMoveAngle = null;
      this.sprintDustTimer = 0;
      this._dirLockTimer = 0;
      this._moveGraceTimer = 0;
      this._afterimageCd = 0;
      this._lastSpriteDraw = null;

      // Hào quang màu công việc (Vàng/Xanh/Xám/Nâu/Đỏ), Quan sát học hỏi (💡), Khoe công (★)
      this.workAura = null;
      this.workAuraTimer = 0;
      this.observeTimer = 0;
      this.fishTimer = 0;
      this.showOffTimer = 0;
      this.sleepSpot = null;
      this.favoriteRestSpot = null;
      this.roaredBossIds = new Set();
      this.warnedWaveNumber = 0;
      this.tacticalRetreatTimer = 0;

      // Phản ứng hình ảnh
      this.auraTimer = 0;
      this.morphFlash = 0;
      this.slapFlash = 0;
      this.happyTimer = 0;
      this.danceTimer = 0;
      this.shameTimer = 0;
      this.shockTimer = 0;
      this.recoilVx = 0;
      this.recoilVy = 0;
      this.handFeedTimer = 0;
      this.handFeedReady = false;
    }

    pushLog(msg) {
      let clean = String(msg || "");
      if (/[A-Z0-9]+_[A-Z0-9_]+/.test(clean)) {
        clean = clean.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (tok) => formatActionLabel(tok));
      }
      this.memoryLog.unshift(clean);
      if (this.memoryLog.length > 5) this.memoryLog.pop();
    }

    isEvil() {
      return this.alignment < 0;
    }

    getEvilTerrainRatio() {
      if (this.alignment >= 0) return 0;
      return Math.min(1, Math.abs(this.alignment) / 100);
    }

    getAlignmentZone() {
      if (this.alignment > 20) return "good";
      if (this.alignment < -20) return "evil";
      return "neutral";
    }

    getStageInfo() {
      const g = Number.isFinite(this.growth) ? Math.max(0, Math.min(100, this.growth)) : 0;
      const idx = Math.min(9, Math.floor(g / 10));
      return GROWTH_STAGES[idx];
    }

    getStageLevel() {
      return this.getStageInfo().level;
    }

    /** Mức 1–6: Sói 4 chân (wolf_good_master); Mức 7–10: Sói 2 chân Chiến Lang (snow_wolf_master) */
    isBiped() {
      return Boolean(this.getStageInfo().biped);
    }

    /** Nhịp điệu chuyển động phân tầng theo 10 mức phát triển (2 chân Mức 7-10 sải bước nặng nề, uy nghiêm!) */
    getStageTempo() {
      const lv = this.getStageLevel();
      if (lv >= 10) return 0.56;
      if (lv >= 9) return 0.60;
      if (lv >= 8) return 0.64;
      if (lv >= 7) return 0.68;
      if (lv >= 5) return 0.90;
      if (lv >= 3) return 1.02;
      return 1.12;
    }

    /** Tốc độ đi bộ uy nghiêm thường ngày (chỉ COMBAT mới chạy nước rút!) */
    getRegalWalkSpeed(mult = 1.0) {
      const base = this.speed || 138;
      const bipedDrag = this.isBiped() ? 0.56 : 0.68;
      return base * bipedDrag * mult;
    }

    getMoodLabel() {
      if (this.aiState === "SLEEPING") return "Đang ngủ ngon";
      if (this.mood >= 75) return "Hạnh phúc";
      if (this.mood >= 45) return "Bình thường";
      if (this.mood >= 20) return "Cáu kỉnh";
      return "Bất ổn";
    }

    getBondLabel() {
      if (this.bond >= 45) return "Yêu mến sâu sắc";
      if (this.bond >= 10) return "Tin tưởng";
      if (this.bond > -20) return "Dè chừng";
      if (this.bond > -55) return "Sợ hãi";
      return "Khiếp sợ";
    }

    getTitle() {
      if (this.alignment >= 45) return "Bạch Lang Thánh Thiện";
      if (this.alignment > 20) return "Bạch Lang Hộ Vệ";
      if (this.alignment >= -20) return "Sói Trung Lập";
      if (this.alignment > -50) return "Sói Bóng Tối";
      return "Hỏa Lang Ác Quỷ";
    }

    /** Đã học thuộc ít nhất 1 phép bằng cách quan sát Thần (100%) mới được thi triển! */
    canUseMiracle() {
      const learnedAny = this.spellKnowledge.rain >= 100 || this.spellKnowledge.lightning >= 100;
      return learnedAny && this.energy >= 20 && !this.isStunned();
    }

    /** Cập nhật chiều cao mượt theo 10 mốc trưởng thành (92px -> 268px, Mức 7+ đứng 2 chân cơ bắp) */
    updateGrowthScale(announce = true, particles = null, sfx = null) {
      if (!Number.isFinite(this.growth)) this.growth = 5;
      this.growth = Math.max(0, Math.min(100, this.growth));
      const prevStage = this.stageId;
      const prevLv = this.stageLevel || 1;
      const stage = this.getStageInfo();
      this.stageId = stage.id;
      this.stageLevel = stage.level;

      const localT = stage.level === 10
        ? Math.min(1, (this.growth - 90) / 10)
        : Math.min(1, (this.growth - stage.minGrowth) / 10);
      const baseH = Math.max(92, Math.min(268, Math.round(stage.minH + localT * (stage.maxH - stage.minH))));
      this.drawHeight = this.titanTimer > 0 ? Math.min(390, Math.round(baseH * 1.48)) : baseH;
      this.hopHeight = stage.biped ? 5 : 6 + (this.growth / 100) * 6;

      const nowMs = performance.now();
      if (announce && prevStage !== stage.id && (!this._lastEvolveMs || nowMs - this._lastEvolveMs > 280)) {
        this._lastEvolveMs = nowMs;
        const justAwakened = prevLv < 7 && stage.level >= 7;
        this.evolveVfx = { timer: justAwakened ? 1.8 : 1.3, maxTime: justAwakened ? 1.8 : 1.3, isEvil: this.isEvil() };
        this.playActionAnim(justAwakened || this.isEvil() ? "wolf_roar_howl" : "wolf_cast_rain", 1.1);
        if (sfx) sfx.growUp();
        if (particles) {
          particles.spawnRing(this.x, this.y - 30, Math.min(240, Math.round(this.drawHeight * 0.9)), justAwakened ? "#7cf5ff" : "#ffe58a");
          if (justAwakened && particles.protonLightning) {
            particles.protonLightning.emitEvolutionBurst(this.x, this.y - this.drawHeight * 0.48, { isEvil: this.isEvil() });
          }
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 18,
            justAwakened
              ? `⚡ GIÁC NGỘ MỨC 7: ${stage.name.toUpperCase()}!`
              : `✨ MỨC ${stage.level}/10: ${stage.name.toUpperCase()}!`,
            justAwakened ? "#7cf5ff" : "#ffe58a",
            justAwakened ? 28 : 25
          );
        }
        this.pushLog(
          justAwakened
            ? `⚡ Giác ngộ Mức 7 — ${stage.name} (${this.drawHeight}px)!`
            : `Tiến hóa Mức ${stage.level}/10: ${stage.name} (${this.drawHeight}px)!`
        );
      }
      if (announce) {
        const apexKeys = ["hp", "atk", "speed", "magic", "defense"];
        const countCapstones = () =>
          apexKeys.filter((k) => Math.floor(Number((this.apexUpgrades && this.apexUpgrades[k]) || 0)) >= 8).length;
        const capVillage = this._lastVillage || null;
        if (prevLv < 7 && stage.level >= 7 && countCapstones() < 1) {
          this.unlockRandomMilestoneCapstone(particles, sfx, { village: capVillage });
        }
        if (prevLv < 10 && stage.level >= 10 && countCapstones() < 2) {
          this.unlockRandomMilestoneCapstone(particles, sfx, { village: capVillage });
        }
      }
    }

    /** Alias đồng bộ kích thước/giai đoạn trưởng thành (bao gồm hiệu ứng Hóa Khổng Lồ) */
    syncGrowthStage(announce = false, particles = null, sfx = null) {
      return this.updateGrowthScale(announce, particles, sfx);
    }

    /** Hệ số pha chuyển sắc mượt Bạch Lang (0.0) <-> Hỏa Lang Bóng Tối (1.0) theo alignment (+15 -> -20) */
    getEvilVisualBlend() {
      return Math.max(0, Math.min(1, (15 - this.alignment) / 35));
    }

    addGrowth(amount, particles, sfx, opts = {}) {
      if (!Number.isFinite(amount) || amount <= 0) return;
      if (!Number.isFinite(this.growth)) this.growth = 5;
      if (this.growth >= 100) {
        this.growth = 100;
        this.updateGrowthScale(false);
        return;
      }
      // Cân bằng nhịp trưởng thành cho trải nghiệm chơi trọn vẹn ~15 phút (Mức 7 hóa 2 chân ở ~8-9p, Mức 10 ở ~15p)
      const paceMult = opts && opts.raw ? 1.0 : this.growth >= 60 ? 0.3 : 0.38;
      const gained = Math.max(0.1, Number((amount * paceMult).toFixed(2)));
      this.growth = Math.min(100, Math.max(0, Number((this.growth + gained).toFixed(2))));
      this.updateGrowthScale(true, particles, sfx);
    }

    /** Đặt trực tiếp Level (1–10), giữ nguyên tọa độ (x, y) & hoạt ảnh đang chạy; vượt Lv 6->7 nổ tia sét tiến hóa */
    setStageLevel(targetLevel, particles = null, sfx = null) {
      const clampedLv = Math.max(1, Math.min(10, Math.round(Number(targetLevel) || 1)));
      const prevLv = this.getStageLevel();
      if (clampedLv === prevLv) return prevLv;
      // Mức 1: 5%, Mức 2: 15%, ..., Mức 7: 65%, Mức 10: 100%
      const nextGrowth = clampedLv >= 10 ? 100 : (clampedLv - 1) * 10 + 5;
      this.growth = nextGrowth;
      const crossedEvolution = (prevLv <= 6 && clampedLv >= 7) || (prevLv < 10 && clampedLv >= 10);
      // Giữ nguyên hoạt ảnh hiện tại khi chuyển mốc, không ép đè nếu không vượt mốc tiến hóa
      this.updateGrowthScale(crossedEvolution, particles, sfx);
      if (crossedEvolution && particles) {
        for (let i = 0; i < 28; i++) {
          const ang = (Math.PI * 2 * i) / 28;
          const spd = 70 + Math.random() * 120;
          particles.spawn(this.x, this.y - this.drawHeight * 0.45, {
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.72 - 28,
            size: i % 3 === 0 ? 6 : 4,
            color: i % 2 === 0 ? "#7cf5ff" : "#ffe880",
            life: 0.75 + Math.random() * 0.25,
          });
        }
      }
      return clampedLv;
    }

    isStunned() {
      if ((this.holyFervorTimer || 0) > 0) return false;
      return this.stunnedTimer > 0;
    }

    isApexUnlocked() {
      return this.getStageLevel() >= 10 || (this.growth || 0) >= 90;
    }

    getMaxApexPoints() {
      return 20;
    }

    getApexUpgradeDefs() {
      return {
        hp: {
          key: "hp",
          icon: "👑",
          name: "Uy Áp Cổ Vương",
          perLevelText: "+8% ST Dân Quân & Tháp Canh · Quái trong 240px giảm -3% ST",
          capstoneTitle: "Bất Khuất",
          capstoneDesc: "HP < 30% tự tạo Khiên 25% MaxHP (hồi 25s)",
          baseMana: 0,
          stepMana: 0,
          baseDiamond: 40,
          maxLevel: 8,
        },
        atk: {
          key: "atk",
          icon: "🌊",
          name: "Sát Tinh Đại Dương",
          perLevelText: "+15% ST lên Boss Đợt & Kraken · -6% ST nhận từ Boss & Xúc Tu",
          capstoneTitle: "Đồ Long",
          capstoneDesc: "Đánh Boss/Kraken có 20% gây thêm 4% MaxHP sát thương chuẩn",
          baseMana: 0,
          stepMana: 0,
          baseDiamond: 40,
          maxLevel: 8,
        },
        speed: {
          key: "speed",
          icon: "⚡",
          name: "Cuồng Bạo Thức Tỉnh",
          perLevelText: "-5% Hồi chiêu kỹ năng Lv 7 · +12% ST & bán kính Tuyệt Kỹ",
          capstoneTitle: "Lôi Thần Tốc",
          capstoneDesc: "Bật Tuyệt Kỹ lập tức hồi 0s kỹ năng Lv.7",
          baseMana: 0,
          stepMana: 0,
          baseDiamond: 40,
          maxLevel: 8,
        },
        magic: {
          key: "magic",
          icon: "🏛",
          name: "Phước Lành Thần Đảo",
          perLevelText: "-4% Mana 4 phép · +8% sản lượng · +3% MaxHP & ATK · +4% Uy lực Phép",
          capstoneTitle: "Thiên Đạo",
          capstoneDesc: "Thần niệm phép giúp Sói hồi +8% Thể Lực & +6% Nộ (kèm +24% HP/ATK & +32% Uy lực Phép)",
          baseMana: 0,
          stepMana: 0,
          baseDiamond: 40,
          maxLevel: 8,
        },
        defense: {
          key: "defense",
          icon: "🛡",
          name: "Thần Giáp Bất Hoại",
          perLevelText: "+6% Giảm ST · +8% MaxHP · -5% ST khi bị ≥3 quái vây",
          capstoneTitle: "Phản Chấn Hộ Thể",
          capstoneDesc: "Bị đánh khi ≥3 quái quanh 145px → đẩy lùi, 120% ATK & choáng 0.9s (hồi 8s)",
          baseMana: 0,
          stepMana: 0,
          baseDiamond: 40,
          maxLevel: 8,
        },
      };
    }

    getTotalApexPoints() {
      const u = this.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      const clampLv = (v) => Math.min(8, Math.max(0, Math.floor(Number(v) || 0)));
      return clampLv(u.hp) + clampLv(u.atk) + clampLv(u.speed) + clampLv(u.magic) + clampLv(u.defense);
    }

    getApexSpentDiamonds() {
      return Math.max(0, Math.round(Number(this.apexActualSpentDiamonds) || 0));
    }

    getApexUpgradeCost(statKey) {
      const defs = this.getApexUpgradeDefs();
      const def = defs[statKey];
      if (!def) return null;
      const lv = Math.max(0, Math.floor(Number((this.apexUpgrades && this.apexUpgrades[statKey]) || 0) || 0));
      return {
        mana: 0,
        diamond: Math.round(40 * Math.pow(1.38, lv)),
      };
    }

    getApexBonuses() {
      const u = this.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      const clampLv = (v) => Math.min(8, Math.max(0, Math.floor(Number(v) || 0)));
      const hpLv = clampLv(u.hp);
      const atkLv = clampLv(u.atk);
      const spdLv = clampLv(u.speed);
      const magLv = clampLv(u.magic);
      const defLv = clampLv(u.defense);
      const eu = this.endlessUpgrades || { armor: 0, might: 0 };
      const endlessArmorLv = Math.max(0, Math.floor(Number(eu.armor) || 0));
      const endlessMightLv = Math.max(0, Math.floor(Number(eu.might) || 0));
      return {
        allyDmgBonusPct: hpLv * 8,
        auraWeakenPct: Math.min(24, hpLv * 3),
        bossDmgBonusPct: atkLv * 15,
        bossDmgReducePct: Math.min(48, atkLv * 6),
        lv7CdReducePct: Math.min(40, spdLv * 5),
        ultPowerBonusPct: spdLv * 12,
        spellCostReducePct: Math.min(32, magLv * 4),
        harvestBonusPct: magLv * 8,
        magicMaxHpPct: magLv * 3,
        magicAtkPct: magLv * 3,
        magicSpellPowerPct: magLv * 4,
        defenseDamageReducePct: defLv * 6,
        defenseMaxHpPct: defLv * 8,
        defenseCrowdReducePct: defLv * 5,
        endlessArmorLv,
        endlessMightLv,
        endlessMaxHpPct: Math.round((Math.pow(1.04, endlessArmorLv) - 1) * 100),
        endlessDamageReducePct: endlessArmorLv * 2,
        endlessAtkPct: Math.round((Math.pow(1.045, endlessMightLv) - 1) * 100),
        endlessSpellPct: endlessMightLv * 3,
        endlessHpShredPct: Math.min(4.5, Number((endlessMightLv * 0.18).toFixed(2))),
        totalPoints: hpLv + atkLv + spdLv + magLv + defLv,
        maxTotalPoints: this.getMaxApexPoints(),
        capstoneUndying: hpLv >= 8,
        capstoneDragonSlayer: atkLv >= 8,
        capstoneThunderHaste: spdLv >= 8,
        capstoneHeavenlyDao: magLv >= 8,
        capstoneDefensePulse: defLv >= 8,
      };
    }

    /** Tự động thức tỉnh ngẫu nhiên 1 Đột Phá Đỉnh Cao (Capstone Lv.8) khi Sói đạt mốc trưởng thành (Mức 7 / Mức 10) */
    unlockRandomMilestoneCapstone(particles = null, sfx = null, opts = {}) {
      if (!this.apexUpgrades || typeof this.apexUpgrades !== "object") {
        this.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      }
      const keys = ["hp", "atk", "speed", "magic", "defense"];
      const candidates = keys.filter((k) => Math.floor(Number(this.apexUpgrades[k]) || 0) < 8);
      if (candidates.length === 0) {
        return { ok: false, reason: "Tất cả Đột Phá Đỉnh Cao đã thức tỉnh." };
      }
      const rng = opts && typeof opts.rng === "function" ? opts.rng : Math.random;
      const picked = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
      this.apexUpgrades[picked] = 8;
      if (!Array.isArray(this.apexFreeMilestoneKeys)) this.apexFreeMilestoneKeys = [];
      if (!this.apexFreeMilestoneKeys.includes(picked)) {
        this.apexFreeMilestoneKeys.push(picked);
      }

      const defs = typeof this.getApexUpgradeDefs === "function" ? this.getApexUpgradeDefs() : {};
      const def = defs[picked] || null;
      const capTitle = (def && def.capstoneTitle) || picked;

      const targetVillage = (opts && opts.village) || this._lastVillage || null;
      if (targetVillage && typeof targetVillage.recalculateMaxMana === "function") {
        targetVillage.recalculateMaxMana(this);
      }
      this.syncCombatStats(targetVillage);
      this.evolveVfx = { timer: 1.1, maxTime: 1.1, isEvil: this.isEvil() };
      this.playActionAnim(this.isEvil() ? "wolf_roar_howl" : "wolf_cast_rain", 0.95);
      if (sfx && typeof sfx.growUp === "function") sfx.growUp();
      if (particles) {
        if (typeof particles.spawnRing === "function") {
          particles.spawnRing(this.x, this.y - 24, 160, "#ffe27a");
        }
        if (particles.protonLightning && typeof particles.protonLightning.emitEvolutionBurst === "function") {
          particles.protonLightning.emitEvolutionBurst(this.x, this.y - this.drawHeight * 0.48, { isEvil: this.isEvil() });
        }
        if (typeof particles.spawnText === "function") {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 24,
            `🌟 SÓI THỨC TỈNH ĐỘT PHÁ: ${capTitle}`,
            "#ffe27a",
            25
          );
        }
      }
      if (typeof this.recordWolfMemory === "function") {
        this.recordWolfMemory(`Tự thức tỉnh Đột Phá ${capTitle}`, this.isEvil() ? "fierce" : "warm", 0);
      }
      this.pushLog(`🌟 Sói tự thức tỉnh Đột Phá Đỉnh Cao: ${capTitle}!`);
      return { ok: true, statKey: picked, capstoneTitle: capTitle };
    }

    upgradeApexStat(statKey, village, particles = null, sfx = null) {
      if (!this.isApexUnlocked()) {
        return { ok: false, reason: "Cần đạt Mức 10 (≥90% Trưởng Thành)!" };
      }
      const defs = this.getApexUpgradeDefs();
      const def = defs[statKey];
      if (!def) return { ok: false, reason: "Chỉ số không hợp lệ." };
      const curLv = Math.max(0, Math.floor((this.apexUpgrades && this.apexUpgrades[statKey]) || 0));
      if (def.maxLevel && curLv >= def.maxLevel) {
        return { ok: false, reason: `Đã đạt cấp tối đa Lv.${def.maxLevel}!` };
      }
      const totalPts = this.getTotalApexPoints();
      const maxPts = this.getMaxApexPoints();
      if (totalPts >= maxPts) {
        return { ok: false, reason: `Đã đạt trần ${maxPts}/${maxPts} điểm Đột Phá!` };
      }
      const cost = this.getApexUpgradeCost(statKey);
      const curDiamond = this.equipment ? this.equipment.essence : 0;
      if (curDiamond < cost.diamond) {
        return { ok: false, reason: `Thiếu Kim Cương (${curDiamond}/${cost.diamond}💎)` };
      }

      if (this.equipment) {
        this.equipment.essence = Math.max(0, this.equipment.essence - cost.diamond);
        this.apexActualSpentDiamonds =
          Math.max(0, Math.round(Number(this.apexActualSpentDiamonds) || 0)) + cost.diamond;
      }
      if (!this.apexUpgrades) this.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      this.apexUpgrades[statKey] = curLv + 1;

      if (village && typeof village.recalculateMaxMana === "function") {
        village.recalculateMaxMana(this);
      }
      this.syncCombatStats(village);
      this.evolveVfx = { timer: 0.75, maxTime: 0.75, isEvil: this.isEvil() };
      this.playActionAnim("wolf_happy_pet", 0.75);
      if (sfx) sfx.growUp();
      const unlockedCapstone = this.apexUpgrades[statKey] === 8;
      if (particles) {
        particles.spawnRing(this.x, this.y - 18, unlockedCapstone ? 156 : 128, "#ffd764");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 18,
          unlockedCapstone
            ? `★ THỨC TỈNH LV.8: ${def.capstoneTitle.toUpperCase()}!`
            : `★ ${def.name.toUpperCase()} +${this.apexUpgrades[statKey]}!`,
          "#ffd764",
          unlockedCapstone ? 26 : 24
        );
      }
      this.currentThought = unlockedCapstone
        ? `Thức Tỉnh ${def.capstoneTitle}! ${def.capstoneDesc}!`
        : `${def.name} đạt cấp +${this.apexUpgrades[statKey]} — thần lực cuộn trào!`;
      this.pushLog(
        unlockedCapstone
          ? `★ THỨC TỈNH ${def.name} Lv.8 (${def.capstoneTitle}: ${def.capstoneDesc}) (-${cost.diamond}💎).`
          : `★ Nâng cấp ${def.name} lên Cấp +${this.apexUpgrades[statKey]} (-${cost.diamond}💎).`
      );
      return { ok: true, level: this.apexUpgrades[statKey], def, unlockedCapstone };
    }

    resetApexUpgrades(village = null, particles = null, sfx = null) {
      const resetCost = 80;
      const totalPts = this.getTotalApexPoints();
      if (totalPts <= 0) {
        return { ok: false, reason: "Chưa có điểm Đột Phá nào để tẩy!" };
      }
      const curDiamond = this.equipment ? this.equipment.essence : 0;
      if (curDiamond < resetCost) {
        return { ok: false, reason: `Cần ${resetCost}💎 để Tẩy điểm Apex (hiện ${curDiamond}💎)!` };
      }
      const totalSpent = this.getApexSpentDiamonds();
      const refund = totalSpent > 0 ? Math.round(totalSpent * 0.7) : 0;
      if (this.equipment) {
        this.equipment.essence = Math.max(0, curDiamond - resetCost) + refund;
      }
      this.apexActualSpentDiamonds = 0;
      this.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
      if (village && typeof village.recalculateMaxMana === "function") {
        village.recalculateMaxMana(this);
      }
      this.syncCombatStats(village);
      if (sfx) sfx.growUp();
      if (particles) {
        particles.spawnRing(this.x, this.y - 18, 132, "#7cf5ff");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 18,
          `♻ TẨY APEX! Hoàn +${refund}💎 (70%)`,
          "#8ef7ff",
          24
        );
      }
      this.pushLog(`♻ Tẩy ${totalPts} điểm Apex (-${resetCost}💎, hoàn lại +${refund}💎 = 70% tổng đã tiêu).`);
      return { ok: true, clearedPoints: totalPts, cost: resetCost, totalSpent, refund };
    }

    /** Chi phí Lò Luyện Kim Cương Vô Hạn (mở khóa từ Đợt 11+) */
    getEndlessUpgradeCost(key) {
      if (key !== "armor" && key !== "might") return null;
      const lv = Math.max(0, Math.floor(Number((this.endlessUpgrades && this.endlessUpgrades[key]) || 0) || 0));
      return {
        mana: 0,
        diamond: Math.round(55 + lv * 40 + lv * lv * 5),
        level: lv,
      };
    }

    /** Nâng cấp Rèn Giáp Vô Hạn / Rèn Lực Vô Hạn bằng Kim Cương (chỉ từ Đợt 11+) */
    upgradeEndlessStat(key, waveNumber = 0, village = null, particles = null, sfx = null) {
      if ((Number(waveNumber) || 0) < 11) {
        return { ok: false, reason: "Mở khóa Lò Luyện Vô Hạn từ Đợt 11 trở đi!" };
      }
      const cost = this.getEndlessUpgradeCost(key);
      if (!cost) return { ok: false, reason: "Lò Luyện không hợp lệ." };
      const curDiamond = this.equipment ? this.equipment.essence : 0;
      if (curDiamond < cost.diamond) {
        return { ok: false, reason: `Thiếu Kim Cương (${curDiamond}/${cost.diamond}💎)` };
      }
      if (this.equipment) this.equipment.essence = Math.max(0, curDiamond - cost.diamond);
      if (!this.endlessUpgrades) this.endlessUpgrades = { armor: 0, might: 0 };
      this.endlessUpgrades[key] = cost.level + 1;
      this.syncCombatStats(village);
      if (sfx) sfx.growUp();
      const label = key === "armor" ? "🛡 Rèn Giáp Vô Hạn" : "⚔ Rèn Lực Vô Hạn";
      if (particles) {
        particles.spawnRing(this.x, this.y - 18, 120, key === "armor" ? "#7cf5ff" : "#ffb454");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 18,
          `${label} Lv.${this.endlessUpgrades[key]}!`,
          key === "armor" ? "#8ef7ff" : "#ffe27a",
          22
        );
      }
      this.pushLog(`${label} đạt Lv.${this.endlessUpgrades[key]} (-${cost.diamond}💎).`);
      return { ok: true, key, level: this.endlessUpgrades[key], cost };
    }

    /** Thức Tỉnh Lv.8 Phước Lành Thần Đảo — Thiên Đạo: mỗi khi Thần niệm phép, Sói hồi +8% Thể Lực & +6% Nộ */
    onGodCastSpell(particles = null) {
      if (this.isStunned()) return false;
      const apex = this.getApexBonuses();
      if (!apex.capstoneHeavenlyDao) return false;
      this.energy = Math.min(100, (this.energy || 0) + 8);
      this.addUltCharge(6);
      if (particles) {
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 24,
          "✦ Thiên Đạo (+8% TL · +6% Nộ)",
          "#9ef7ff",
          19
        );
      }
      return true;
    }

    /** Thức Tỉnh Lv.8 Sát Tinh Đại Dương — Đồ Long: đánh Boss/Kraken có 20% gây thêm 4% MaxHP sát thương chuẩn */
    applyDragonSlayerBonus(target, isKraken = false, ctxObj = {}) {
      if (!target || !target.alive) return 0;
      const apex = this.getApexBonuses();
      if (!apex.capstoneDragonSlayer) return 0;
      const isBossTarget =
        isKraken ||
        target.kind === "boss" ||
        (typeof target.isBossLike === "function" && target.isBossLike());
      if (!isBossTarget) return 0;
      const rng = typeof ctxObj.rng === "function" ? ctxObj.rng : Math.random;
      if (rng() >= 0.2) return 0;
      const trueDmg = Math.max(10, Math.round((target.maxHp || 100) * 0.04));
      const { particles, sfx, village, island, onEnemyKilled, onKrakenDefeated } = ctxObj;
      if (isKraken) {
        target.takeDamage(trueDmg, {
          source: "wolf",
          creature: this,
          particles,
          sfx: null,
          island,
          onKrakenDefeated,
        });
      } else {
        target.takeDamage(trueDmg, {
          particles,
          sfx: null,
          source: "wolf",
          village,
          onKilled: onEnemyKilled,
        });
      }
      if (particles) {
        const tx = isKraken ? target.shoreX || target.x || this.x : target.x;
        const ty = isKraken ? (target.shoreY || target.y || this.y) - 48 : target.y - (target.drawHeight || 36) - 24;
        particles.spawnRing(tx, ty + 20, 68, "#ff6838");
        particles.spawnText(tx, ty, `🐉 ĐỒ LONG! -${trueDmg} CHUẨN`, "#ffe27a", 22);
      }
      return trueDmg;
    }

    getBlessingBonuses() {
      if (global.BW2Blessings && typeof global.BW2Blessings.computeBlessingBonuses === "function") {
        return global.BW2Blessings.computeBlessingBonuses(this.blessings);
      }
      return {
        stacks: {},
        totalStacks: 0,
        cleaveLevel: 0,
        cleaveRadius: 0,
        cleaveDmgMult: 0,
        chainLevel: 0,
        chainChance: 0,
        chainTargets: 0,
        chainDmgMult: 0,
        atkPctMult: 1,
        damageReduceBonus: 0,
        reflectBonus: 0,
        hpPctMult: 1,
        atkSpeedMult: 1,
        critChanceBonus: 0,
        critDmgMultBonus: 0,
        lifestealPct: 0,
        frostSlowPct: 0,
        frostSlowDuration: 0,
        burnPctPerSec: 0,
        burnDuration: 0,
        ultHastePct: 0,
        diamondBonusPct: 0,
        rareDropBonus: 0,
        combatRegenPerSec: 0,
      };
    }

    addBlessing(blessingId, village = null, particles = null, sfx = null) {
      const api = global.BW2Blessings;
      if (!api) return { ok: false };

      // 3 Thẻ Siêu Việt vô hạn (xuất hiện khi còn < 3 thẻ thường chưa MAX hoặc đã MAX sạch 13 thẻ)
      if (api.TRANSCENDENT_DEFS && api.TRANSCENDENT_DEFS[blessingId]) {
        const tDef = api.TRANSCENDENT_DEFS[blessingId];
        if (blessingId === "transcend_power") {
          this.infinitePowerStacks = Math.max(0, Math.floor(Number(this.infinitePowerStacks) || 0)) + 1;
          this.syncCombatStats(village);
          this.evolveVfx = { timer: 0.9, maxTime: 0.9, isEvil: this.isEvil() };
          if (sfx) sfx.growUp();
          if (particles) {
            particles.spawnRing(this.x, this.y - 18, 140, tDef.accent);
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 20,
              `🔥 HUYẾT ẤN VÔ CỰC ×${this.infinitePowerStacks}! (+4% ATK & +4% HP)`,
              tDef.accent,
              24
            );
          }
          this.pushLog(`🔥 Nhận Thẻ Siêu Việt ${tDef.name} (×${this.infinitePowerStacks}: +${this.infinitePowerStacks * 4}% ATK & HP).`);
          return { ok: true, isInfinite: true, infinitePowerStacks: this.infinitePowerStacks, def: tDef };
        }
        if (blessingId === "transcend_vault") {
          if (village) {
            village.faith = Math.min(village.maxFaith || 999, (village.faith || 0) + 60);
            if (typeof village.addImpressivenessBonus === "function") {
              village.addImpressivenessBonus(25);
            }
          }
          this.evolveVfx = { timer: 0.9, maxTime: 0.9, isEvil: this.isEvil() };
          if (sfx) sfx.growUp();
          if (particles) {
            particles.spawnRing(this.x, this.y - 18, 140, tDef.accent);
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 20,
              `✨ ÂN SỦNG CỔ THẦN! +60✦ Đức Tin · +25★ Uy Danh`,
              tDef.accent,
              23
            );
          }
          this.pushLog(`✨ Nhận Thẻ Siêu Việt ${tDef.name}: +60✦ Đức Tin & +25★ Uy Danh.`);
          return { ok: true, isInfinite: true, faithGain: 60, def: tDef };
        }
        if (blessingId === "transcend_revive") {
          this.hp = this.maxHp;
          this.ultCharge = 100;
          if (village && village.altar) {
            village.altar.hp = village.altar.maxHp;
          }
          this.evolveVfx = { timer: 0.95, maxTime: 0.95, isEvil: this.isEvil() };
          if (sfx) sfx.growUp();
          if (particles) {
            particles.spawnRing(this.x, this.y - 18, 150, tDef.accent);
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 20,
              "✨ HỒI SINH THẦN LỰC! (100% HP SÓI · ĐỀN · NỘ)",
              tDef.accent,
              24
            );
          }
          this.pushLog("✨ Nhận Thẻ Siêu Việt Hồi Sinh Thần Lực: hồi 100% HP Sói, 100% HP Đền Thờ & 100% Nộ!");
          return { ok: true, isInfinite: true, def: tDef };
        }
      }

      if (!api.BLESSING_DEFS || !api.BLESSING_DEFS[blessingId]) {
        return { ok: false };
      }
      const def = api.BLESSING_DEFS[blessingId];
      if (!this.blessings || typeof this.blessings !== "object") this.blessings = {};
      if (typeof api.canAddNormalBlessing === "function" && !api.canAddNormalBlessing(this.blessings)) {
        return {
          ok: false,
          capped: true,
          reason: `Đã đạt trần ${api.MAX_BLESSING_SLOTS || 15} Cổ Ngữ thường!`,
        };
      }
      const cur = Math.floor(Number(this.blessings[blessingId]) || 0);
      if (cur >= def.maxStack) {
        if (this.equipment) this.equipment.essence = (this.equipment.essence || 0) + 18;
        this.heal(Math.round(this.maxHp * 0.3), particles);
        if (sfx) sfx.growUp();
        if (particles) {
          particles.spawnRing(this.x, this.y - 18, 128, def.accent);
          particles.spawnText(this.x, this.y - this.drawHeight - 18, `${def.icon} ${def.shortName} MAX · +18💎 +30% HP!`, def.accent, 23);
        }
        return { ok: true, maxedConvert: true, level: def.maxStack, def };
      }
      this.blessings[blessingId] = cur + 1;
      this.syncCombatStats(village);
      if (blessingId === "hp_up") {
        this.heal(Math.round(this.maxHp * 0.25), particles);
      }
      this.evolveVfx = { timer: 0.85, maxTime: 0.85, isEvil: this.isEvil() };
      if (sfx) sfx.growUp();
      if (particles) {
        particles.spawnRing(this.x, this.y - 18, 134, def.accent);
        if (particles.protonLightning) {
          particles.protonLightning.emitEvolutionBurst(this.x, this.y - this.drawHeight * 0.48, { isEvil: this.isEvil() });
        }
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 20,
          `${def.icon} CỔ NGỮ: ${def.name.toUpperCase()} Lv.${this.blessings[blessingId]}!`,
          def.accent,
          24
        );
      }
      this.pushLog(`${def.icon} Nhận Cổ Ngữ ${def.name} (Cấp ${this.blessings[blessingId]}/${def.maxStack}).`);
      return { ok: true, level: this.blessings[blessingId], def };
    }

    /** Tự động ban 1 Cổ Ngữ ngẫu nhiên khóa cứng; khi chạm trần 15 Cổ Ngữ thường thì tích +1 Huyết Ấn Vô Cực (+4% ATK/HP) + trưởng thành hữu cơ mạnh theo đợt */
    grantRandomLockedUpgrade(village = null, particles = null, sfx = null, opts = {}) {
      const api = global.BW2Blessings || null;
      const rollFn =
        (global.BW2 && typeof global.BW2.rollBlessingChoices === "function" && global.BW2.rollBlessingChoices) ||
        (api && typeof api.rollBlessingChoices === "function" && api.rollBlessingChoices) ||
        null;
      const canAddNormal =
        !api ||
        typeof api.canAddNormalBlessing !== "function" ||
        api.canAddNormalBlessing(this.blessings || {});
      const rolled = rollFn && canAddNormal ? rollFn(this.blessings || {}, 1) : [];
      const picked = Array.isArray(rolled) && rolled.length > 0 ? rolled[0] : null;
      if (picked && !picked.isInfinite && canAddNormal) {
        const res = this.addBlessing(picked.id, village, null, sfx);
        if (res && res.ok) {
          const pickedName = (picked.def && picked.def.name) || picked.name || picked.id;
          const accent = (picked.def && picked.def.accent) || "#ffe27a";
          if (particles) {
            if (typeof particles.spawnRing === "function") {
              particles.spawnRing(this.x, this.y - 18, 128, accent);
            }
            if (particles.protonLightning && typeof particles.protonLightning.emitEvolutionBurst === "function") {
              particles.protonLightning.emitEvolutionBurst(this.x, this.y - this.drawHeight * 0.48, { isEvil: this.isEvil() });
            }
            if (typeof particles.spawnText === "function") {
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 20,
                `✨ SÓI LĨNH NGỘ: ${pickedName}`,
                accent,
                23
              );
            }
          }
          return { ok: true, kind: "blessing", id: picked.id, name: pickedName };
        }
      }
      // Chạm trần Cổ Ngữ thường: tự động tích lũy Huyết Ấn Vô Cực (+4% ATK & HP nhân dồn cho Endless) kèm tăng trưởng hữu cơ mạnh theo Đợt
      const waveNum = Math.max(0, Math.floor(Number(opts && opts.wave) || 0));
      this.infinitePowerStacks = Math.max(0, Math.floor(Number(this.infinitePowerStacks) || 0)) + 1;
      this.applyHiddenOrganicGrowth("neutral", {
        village: village || this._lastVillage || null,
        particles,
        sfx,
        wave: waveNum,
        strong: true,
        preserveAlignment: true,
      });
      return { ok: true, kind: "organic", infinitePowerStacks: this.infinitePowerStacks };
    }

    /** Âm thầm cộng 1 gói chỉ số hữu cơ vĩnh viễn + dịch chuyển Thiện/Ác ngẫu nhiên (KHÔNG hiển thị con số trên màn hình) */
    applyHiddenOrganicGrowth(branch = "neutral", opts = {}) {
      const {
        village = null,
        particles = null,
        sfx = null,
        wave = 0,
        strong = false,
        preserveAlignment = false,
        rng = Math.random,
      } = opts || {};

      if (!this.organicBonuses || typeof this.organicBonuses !== "object") {
        this.organicBonuses = { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 };
      }
      const org = this.organicBonuses;
      const normBranch =
        branch === "good" || branch === "compassionate"
          ? "good"
          : branch === "evil" || branch === "ruthless"
            ? "evil"
            : "grey";

      let alignDelta = 0;
      if (!preserveAlignment) {
        if (normBranch === "good") {
          alignDelta = 3 + Math.floor(rng() * 6);
        } else if (normBranch === "evil") {
          alignDelta = -(3 + Math.floor(rng() * 6));
        } else {
          alignDelta = Math.floor(rng() * 9) - 4;
        }
        this.alignment = Math.max(-100, Math.min(100, (this.alignment || 0) + alignDelta));
        this.spriteKey = this.isEvil() ? "wolf_evil" : "wolf_good";
      }

      const mult = (strong ? 1.5 : 1.0) * (1 + Math.min(2, Math.max(0, Number(wave) || 0) / 25));
      const statKeys = ["maxHp", "atk", "speed", "damageReduce", "spellPower"];
      let statKey = statKeys[Math.min(statKeys.length - 1, Math.floor(rng() * statKeys.length))];

      if (statKey === "speed") {
        const room = Math.max(0, 36 - (org.speed || 0));
        const deltaSpd = Math.min(room, Math.round(2 + rng() * 2));
        if (deltaSpd > 0) {
          org.speed = (org.speed || 0) + deltaSpd;
        } else {
          statKey = "atk";
          org.atk = (org.atk || 0) + Math.round((3 + rng() * 3) * mult);
        }
      } else if (statKey === "damageReduce") {
        const room = Math.max(0, Number((12 - (org.damageReduce || 0)).toFixed(1)));
        const deltaDr = Math.min(room, Number((0.8 + rng() * 0.7).toFixed(1)));
        if (deltaDr > 0) {
          org.damageReduce = Number(((org.damageReduce || 0) + deltaDr).toFixed(1));
        } else {
          statKey = "maxHp";
          org.maxHp = (org.maxHp || 0) + Math.round((18 + rng() * 16) * mult);
        }
      } else if (statKey === "maxHp") {
        org.maxHp = (org.maxHp || 0) + Math.round((18 + rng() * 16) * mult);
      } else if (statKey === "atk") {
        org.atk = (org.atk || 0) + Math.round((3 + rng() * 3) * mult);
      } else {
        org.spellPower = (org.spellPower || 0) + Math.round((4 + rng() * 4) * mult);
      }

      org.rolls = (org.rolls || 0) + 1;
      // Khuếch đại nhẹ phân cực tính cách theo hướng lựa chọn (ẩn hoàn toàn con số)
      if (opts && opts.traits && typeof opts.traits === "object") {
        this.shiftPersonality(opts.traits, particles, null);
      } else if (normBranch === "good") {
        this.shiftPersonality({ kindness: +7, diligence: +3, autonomy: -4 }, particles, null);
      } else if (normBranch === "evil") {
        this.shiftPersonality({ kindness: -9, autonomy: +5, spirituality: -3 }, particles, null);
      } else if (normBranch === "grey") {
        this.shiftPersonality({ diligence: +5, autonomy: +4 }, particles, null);
      }
      this.syncCombatStats(village || this._lastVillage || null);

      const thoughtByStat = {
        maxHp: "🛡 Thân thể ta ấm rực, vững chãi như đá tảng!",
        atk: "⚔ Móng vuốt ta vừa sắc và nặng hơn hẳn...",
        speed: "💨 Bước chân nhẹ bẫng tựa gió biển!",
        damageReduce: "✨ Lông giáp ta dày lên, chẳng ngại mũi tên nữa.",
        spellPower: "⚡ Linh khí quanh người ta đang dâng tràn!",
      };
      const organicThought = thoughtByStat[statKey] || "🐾 Sói khẽ biến chuyển khí chất...";
      this.currentThought = organicThought;

      if (sfx && strong && typeof sfx.growUp === "function") {
        sfx.growUp();
      }
      if (particles) {
        const glowColor =
          normBranch === "evil"
            ? "#ff9b7a"
            : normBranch === "good"
              ? "#9ef7d4"
              : "#e8d5a8";
        if (typeof particles.spawnRing === "function") {
          particles.spawnRing(this.x, this.y - 18, 96, glowColor);
        }
        if (typeof particles.spawnText === "function") {
          particles.spawnText(this.x, this.y - this.drawHeight - 16, organicThought, glowColor, 20);
        }
      }

      const memTone = normBranch === "good" ? "warm" : normBranch === "evil" ? "fierce" : "pragmatic";
      const memText =
        normBranch === "good"
          ? "Khí chất ấm dịu hơn sau quyết định nhân từ của Ngài"
          : normBranch === "evil"
            ? "Bản năng sắc bén trỗi dậy theo lựa chọn quyết liệt của Ngài"
            : "Âm thầm bồi đắp bản năng sau thử thách mới";
      if (typeof this.recordWolfMemory === "function") {
        this.recordWolfMemory(memText, memTone, Math.max(0, Math.floor(Number(wave) || 0)));
      }

      return { ok: true, statKey, alignDelta, rolls: org.rolls };
    }

    /** Danh Hiệu Trưởng Thành theo mốc organicBonuses.rolls (5 / 12 / 20) & nhánh khí chất (không lộ số) */
    getOrganicTitle() {
      const rolls = (this.organicBonuses && this.organicBonuses.rolls) || 0;
      const doc = typeof this.getAlignmentDoctrine === "function" ? this.getAlignmentDoctrine().id : "neutral";
      if (rolls >= 20) {
        return doc === "good"
          ? "👑 Cổ Thần Hộ Đảo"
          : doc === "evil"
            ? "👑 Ma Vương Biển Cả"
            : "👑 Linh Thú Truyền Thuyết";
      }
      if (rolls >= 12) {
        return doc === "good"
          ? "☀️ Thánh Lang Vệ Quốc"
          : doc === "evil"
            ? "🔥 Hung Thần Hắc Triều"
            : "⚖ Bậc Thầy Bản Năng";
      }
      if (rolls >= 5) {
        return doc === "good"
          ? "✨ Linh Lang Đang Lớn"
          : doc === "evil"
            ? "🩸 Dã Lang Khát Chiến"
            : "🐾 Sói Trưởng Thành";
      }
      return "🌱 Sói Tập Sự";
    }

    /** Tiệc Thần Thú (45 Lúa hoặc 25 Đức Tin · mỗi chu kỳ 1 lần): hồi đầy sức, tăng gắn kết & kích hoạt 1 biến chuyển hữu cơ */
    feedDivineFeast(waveNumber = 0, ctxObj = {}) {
      const grainCost = 45;
      const manaCost = 25;
      const legacyCost = 25;
      const curWave = Number(waveNumber) || 0;
      const prevWave = Number.isFinite(this.lastFeastWave) ? this.lastFeastWave : -1;
      if (prevWave === curWave) {
        return { ok: false, reason: "🍖 Sói vừa dùng Tiệc Thần Thú gần đây rồi!" };
      }
      const village = ctxObj && ctxObj.village ? ctxObj.village : null;
      let paidWith = "grain";
      let cost = grainCost;
      if (village) {
        if ((village.grain || 0) >= grainCost) {
          village.grain = Math.max(0, village.grain - grainCost);
          paidWith = "grain";
          cost = grainCost;
        } else if ((village.mana || 0) >= manaCost) {
          village.mana = Math.max(0, village.mana - manaCost);
          paidWith = "mana";
          cost = manaCost;
        } else {
          return { ok: false, reason: `Cần ${grainCost} Lúa hoặc ${manaCost} Đức Tin để mở Tiệc Thần Thú!` };
        }
      } else {
        // Giữ tương thích ngược với unit test cũ không truyền village
        const curDia = this.equipment ? Math.floor(Number(this.equipment.essence) || 0) : 0;
        if (curDia < legacyCost) {
          return { ok: false, reason: "Thiếu tài nguyên cho Tiệc Thần Thú!" };
        }
        this.equipment.essence = Math.max(0, curDia - legacyCost);
        paidWith = "legacy";
        cost = legacyCost;
      }
      this.lastFeastWave = curWave;
      this.energy = 100;
      this.hunger = 0;
      this.mood = Math.min(100, (this.mood || 0) + 25);
      this.bond = Math.min(100, (this.bond || 0) + 12);
      this.hp = Math.min(this.maxHp, (this.hp || 0) + Math.round((this.maxHp || 157) * 0.35));
      if (typeof this.playActionAnim === "function") {
        this.playActionAnim("wolf_eat", 1.0);
      }
      if (ctxObj && ctxObj.sfx && typeof ctxObj.sfx.growUp === "function") {
        ctxObj.sfx.growUp();
      }
      this.applyHiddenOrganicGrowth("neutral", {
        village,
        particles: ctxObj ? ctxObj.particles || null : null,
        sfx: ctxObj ? ctxObj.sfx || null : null,
        wave: curWave,
        preserveAlignment: true,
        rng: ctxObj && typeof ctxObj.rng === "function" ? ctxObj.rng : Math.random,
      });
      this.tryAutoUnlockDivineTrait({
        village,
        particles: ctxObj ? ctxObj.particles || null : null,
        sfx: ctxObj ? ctxObj.sfx || null : null,
      });
      this.pushLog("🍖 Tiệc Thần Thú: Sói no căng, phấn chấn và âm thầm trưởng thành hơn!");
      return { ok: true, cost, paidWith };
    }

    getLv7SkillMeta() {
      const evil = this.isEvil();
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      const unlocked = lv >= 7;
      if (evil) {
        return {
          id: "hellfire_cleave",
          mode: "evil",
          unlocked,
          icon: "🔥",
          name: "Hỏa Ngục Trảm",
          shortName: "Hỏa Trảm",
          desc: "Quét bão lửa 280px gây 260% ATK diện rộng, làm chậm quái 3.5s & hút 15% máu!",
          accent: "#ff6b3d",
        };
      }
      return {
        id: "radiant_aegis",
        mode: "good",
        unlocked,
        icon: "🛡",
        name: "Hộ Thuẫn Thánh Quang",
        shortName: "Thánh Thuẫn",
        desc: "Hồi 25% HP Sói, sửa +80 HP công trình & Đền Thờ trong 340px, bật khiên 6s & đẩy lùi quái!",
        accent: "#7cf5ff",
      };
    }

    canCastLv7Skill() {
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      return lv >= 7 && (this.lv7SkillCooldown || 0) <= 0 && !this.isStunned();
    }

    castLv7Skill(ctxObj = {}) {
      if (!this.canCastLv7Skill()) return { ok: false };
      const { enemies = [], village = null, particles = null, sfx = null, triggerShake = null, onEnemyKilled = null, kraken = null, onKrakenDefeated = null, island = null } = ctxObj;
      const meta = this.getLv7SkillMeta();
      const evil = this.isEvil();
      const eq = this.equipStats || {};
      const apex = this.getApexBonuses();
      const bossDmgMult = 1 + (apex.bossDmgBonusPct || 0) / 100;
      const chCdMult = this._activeChallenge && this._activeChallenge.cooldownMult ? this._activeChallenge.cooldownMult : 1;
      const cdMult = Math.max(0.25, (1 - ((eq.cooldownReduce || 0) + (apex.lv7CdReducePct || 0)) / 100) * chCdMult);
      this.lv7SkillCooldown = Math.round(this.lv7SkillMaxCooldown * cdMult * 10) / 10;
      if (typeof this.gainLightningKnowledge === "function") {
        this.gainLightningKnowledge(4, particles, sfx);
      }
      this.playActionAnim(evil ? "wolf_roar_howl" : "wolf_cast_rain", 0.95);
      this.evolveVfx = { timer: 1.0, maxTime: 1.0, isEvil: evil };
      if (particles && particles.protonLightning) {
        particles.protonLightning.emitEvolutionBurst(this.x, this.y - this.drawHeight * 0.48, { isEvil: evil });
      }
      if (triggerShake) triggerShake(11, 0.3);

      if (evil) {
        const radius = 280;
        const dmg = Math.round(this.atk * 2.6);
        let totalDealt = 0;
        if (sfx) sfx.thunder();
        if (particles) {
          if (typeof particles.spawnRuneCircle === "function") {
            particles.spawnRuneCircle(this.x, this.y - 6, {
              radius,
              color: "#ff5c2b",
              secondary: "#ffe27a",
              duration: 2.1,
              glyphs: 12,
              starPoints: 8,
              speed: 1.5,
            });
          }
          particles.spawnRing(this.x, this.y - 12, radius, "#ff6838");
          particles.spawnText(this.x, this.y - this.drawHeight - 22, "🔥 HỎA NGỤC TRẢM! (260% ATK)", "#ff8552", 26);
        }
        for (const e of enemies) {
          if (!e || !e.alive || e.isHeld) continue;
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          if (d <= radius) {
            const ang = Math.atan2(e.y - this.y, e.x - this.x);
            const effDmg = e.kind === "boss" ? Math.round(dmg * bossDmgMult) : dmg;
            e.slowTimer = Math.max(e.slowTimer || 0, 3.5);
            e.takeDamage(effDmg, {
              particles,
              sfx: null,
              knockVx: Math.cos(ang) * 190,
              knockVy: Math.sin(ang) * 190,
              source: "wolf",
              village,
              onKilled: onEnemyKilled,
            });
            totalDealt += effDmg;
          }
        }
        if (kraken && kraken.alive && kraken.phase === "active" && Math.hypot(kraken.shoreX - this.x, kraken.shoreY - this.y) <= radius + 80) {
          totalDealt += kraken.takeDamage(Math.round(dmg * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
        }
        if (totalDealt > 0) {
          this.heal(Math.max(12, Math.round(totalDealt * 0.15)), particles);
        }
      } else {
        const radius = 340;
        this.tauntShieldTimer = Math.max(this.tauntShieldTimer || 0, 6.0);
        this.heal(Math.round(this.maxHp * 0.25), particles);
        if (sfx) sfx.creatureBless();
        if (particles) {
          if (typeof particles.spawnRuneCircle === "function") {
            particles.spawnRuneCircle(this.x, this.y - 6, {
              radius,
              color: "#7cf5ff",
              secondary: "#ffe27a",
              duration: 2.2,
              glyphs: 12,
              starPoints: 8,
              speed: 1.15,
            });
          }
          particles.spawnRing(this.x, this.y - 12, radius, "#7cf5ff");
          particles.spawnText(this.x, this.y - this.drawHeight - 22, "🛡 HỘ THUẪN THÁNH QUANG! (+HP · KHIÊN 6s)", "#8ef7ff", 26);
        }
        if (village && Array.isArray(village.buildings)) {
          for (const b of village.buildings) {
            if (b.alive && b.built && Math.hypot(b.x - this.x, b.y - this.y) <= radius) {
              b.repair(80, particles, null);
            }
          }
          if (village.altar && Math.hypot(village.altar.x - this.x, village.altar.y - this.y) <= radius + 80) {
            village.altar.repair(90, particles);
          }
        }
        for (const e of enemies) {
          if (!e || !e.alive || e.isHeld) continue;
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          if (d <= radius * 0.72) {
            const ang = Math.atan2(e.y - this.y, e.x - this.x);
            const effDmg = Math.round(this.atk * 0.9 * (e.kind === "boss" ? bossDmgMult : 1));
            e.takeDamage(effDmg, {
              particles,
              sfx: null,
              knockVx: Math.cos(ang) * 260,
              knockVy: Math.sin(ang) * 260,
              stunDuration: 1.2,
              source: "wolf",
              village,
              onKilled: onEnemyKilled,
            });
          }
        }
        if (kraken && kraken.alive && kraken.phase === "active" && Math.hypot(kraken.shoreX - this.x, kraken.shoreY - this.y) <= radius + 80) {
          kraken.takeDamage(Math.round(this.atk * 1.6 * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
        }
      }
      this.pushLog(`${meta.icon} Thi triển kỹ năng Mức 7: ${meta.name}!`);
      return { ok: true, meta };
    }

    /** Kỹ năng chủ động 2 — Gầm Địa Chấn (Mở khóa ở Mức 5, phím E, hồi chiêu 14s) */
    getQuakeRoarMeta() {
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      return {
        id: "quake_roar",
        unlocked: lv >= 5,
        unlockLevel: 5,
        icon: "🌊",
        name: "Gầm Địa Chấn",
        shortName: "Địa Chấn",
        desc: "Hất văng toàn bộ quái trong 210px, gây 135% ATK, choáng 1.5s & giảm 30% ATK địch trong 5s!",
        accent: "#ffae42",
      };
    }

    canCastQuakeRoar() {
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      return lv >= 5 && (this.quakeRoarCooldown || 0) <= 0 && !this.isStunned();
    }

    castQuakeRoar(ctxObj = {}) {
      const meta = this.getQuakeRoarMeta();
      if (!meta.unlocked) return { ok: false, reason: "🌊 Gầm Địa Chấn mở khóa ở Mức 5!" };
      if ((this.quakeRoarCooldown || 0) > 0) {
        return { ok: false, reason: `🌊 Gầm Địa Chấn đang hồi (${Math.ceil(this.quakeRoarCooldown)}s)!` };
      }
      if (this.isStunned()) return { ok: false, reason: "Sói đang hồi sức!" };

      const {
        enemies = [],
        village = null,
        particles = null,
        sfx = null,
        triggerShake = null,
        onEnemyKilled = null,
        kraken = null,
        onKrakenDefeated = null,
        island = null,
      } = ctxObj;
      const eq = this.equipStats || {};
      const apex = this.getApexBonuses();
      const bossDmgMult = 1 + (apex.bossDmgBonusPct || 0) / 100;
      const chCdMult = this._activeChallenge && this._activeChallenge.cooldownMult ? this._activeChallenge.cooldownMult : 1;
      const cdMult = Math.max(0.28, (1 - (eq.cooldownReduce || 0) / 100) * chCdMult);
      this.quakeRoarCooldown = Math.round((this.quakeRoarMaxCooldown || 14.0) * cdMult * 10) / 10;

      this.playActionAnim("wolf_roar_howl", 0.85);
      if (triggerShake) triggerShake(10, 0.28);
      if (sfx) {
        if (typeof sfx.warHorn === "function") sfx.warHorn();
        else if (typeof sfx.thunder === "function") sfx.thunder();
      }

      const radius = 210;
      const baseDmg = Math.max(10, Math.round(this.atk * 1.35));
      if (particles) {
        particles.spawnRing(this.x, this.y - 10, radius, "#ffaa38");
        particles.spawnRing(this.x, this.y - 10, Math.round(radius * 0.62), "#ffe27a");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 20,
          "🌊 GẦM ĐỊA CHẤN! (135% ATK · -30% ATK ĐỊCH)",
          "#ffbe5c",
          24
        );
      }

      let hitCount = 0;
      for (const e of enemies) {
        if (!e || !e.alive || e.isHeld) continue;
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        if (d <= radius) {
          hitCount++;
          const ang = d > 1 ? Math.atan2(e.y - this.y, e.x - this.x) : Math.random() * Math.PI * 2;
          const isBoss = typeof e.isBossLike === "function" ? e.isBossLike() : e.kind === "boss";
          const effDmg = isBoss ? Math.round(baseDmg * bossDmgMult) : baseDmg;
          e.atkDebuffTimer = Math.max(e.atkDebuffTimer || 0, 5.0);
          e.atkDebuffPct = Math.max(e.atkDebuffPct || 0, 30);
          const killed = e.takeDamage(effDmg, {
            particles,
            sfx: null,
            knockVx: Math.cos(ang) * 310,
            knockVy: Math.sin(ang) * 310,
            stunDuration: 1.5,
            source: "wolf",
            village,
            creature: this,
            attacker: this,
            island,
            onKilled: onEnemyKilled,
          });
          if (killed) {
            this.onWolfKillEnemy(e, { enemies, village, particles, sfx, onEnemyKilled });
          }
        }
      }
      if (
        kraken &&
        kraken.alive &&
        kraken.phase === "active" &&
        Math.hypot(kraken.shoreX - this.x, kraken.shoreY - this.y) <= radius + 80
      ) {
        kraken.takeDamage(Math.round(baseDmg * bossDmgMult), {
          source: "wolf",
          creature: this,
          particles,
          sfx,
          island,
          onKrakenDefeated,
        });
      }
      this.pushLog(`🌊 Gầm Địa Chấn hất văng ${hitCount} địch (135% ATK, choáng 1.5s, -30% ATK 5s)!`);
      return { ok: true, meta, hitCount };
    }

    /** Kỹ năng chủ động 3 — Khiên Nguyên Tố (Mở khóa ở Mức 8, phím T, hồi chiêu 18s) */
    getAegisCoatMeta() {
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      return {
        id: "aegis_coat",
        unlocked: lv >= 8,
        unlockLevel: 8,
        icon: "🛡",
        name: "Khiên Nguyên Tố",
        shortName: "Khiên NT",
        desc: "Tạo lớp giáp hấp thụ 35% Max HP trong 6s & phản 40% sát thương cận chiến lên quái đánh trúng!",
        accent: "#5cf0ff",
      };
    }

    canCastAegisCoat() {
      const lv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
      return lv >= 8 && (this.aegisCoatCooldown || 0) <= 0 && !this.isStunned();
    }

    castAegisCoat(ctxObj = {}) {
      const meta = this.getAegisCoatMeta();
      if (!meta.unlocked) return { ok: false, reason: "🛡 Khiên Nguyên Tố mở khóa ở Mức 8!" };
      if ((this.aegisCoatCooldown || 0) > 0) {
        return { ok: false, reason: `🛡 Khiên Nguyên Tố đang hồi (${Math.ceil(this.aegisCoatCooldown)}s)!` };
      }
      if (this.isStunned()) return { ok: false, reason: "Sói đang hồi sức!" };

      const { particles = null, sfx = null } = ctxObj;
      const eq = this.equipStats || {};
      const chCdMult = this._activeChallenge && this._activeChallenge.cooldownMult ? this._activeChallenge.cooldownMult : 1;
      const cdMult = Math.max(0.28, (1 - (eq.cooldownReduce || 0) / 100) * chCdMult);
      this.aegisCoatCooldown = Math.round((this.aegisCoatMaxCooldown || 18.0) * cdMult * 10) / 10;

      const shieldAmt = Math.max(20, Math.round(this.maxHp * 0.35));
      this.aegisShieldHp = shieldAmt;
      this.aegisShieldMaxHp = shieldAmt;
      this.aegisCoatTimer = 6.0;

      if (sfx) {
        if (typeof sfx.creatureBless === "function") sfx.creatureBless();
        else if (typeof sfx.shield === "function") sfx.shield();
      }
      if (particles) {
        particles.spawnRing(this.x, this.y - 16, 128, "#5cf0ff");
        particles.spawnRing(this.x, this.y - 16, 92, "#ffe27a");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 22,
          `🛡 KHIÊN NGUYÊN TỐ! (+${shieldAmt} GIÁP · PHẢN 40%)`,
          "#7cf5ff",
          24
        );
      }
      this.pushLog(`🛡 Khiên Nguyên Tố: hấp thụ ${shieldAmt} ST (35% MaxHP · 6s) & phản 40% ST cận chiến!`);
      return { ok: true, meta, shieldAmt };
    }

    getTotalShieldHp() {
      return (
        Math.max(0, Math.round(this.aegisShieldHp || 0)) +
        Math.max(0, Math.round(this.comboShieldHp || 0)) +
        Math.max(0, Math.round(this.undyingShieldHp || 0))
      );
    }

    /** Học thuyết 3 nhánh bất đối xứng: Thánh Đảo / Thực Dụng / Hắc Đảo */
    getAlignmentDoctrine() {
      const a = Number(this.alignment) || 0;
      if (a >= 30) {
        return {
          id: "good",
          label: "☀️ Thánh Đảo",
          allyHealPct: 4,
          buildingRegenPct: 1.2,
          festivalReducePct: 25,
          harvestBonusPct: 0,
          evilLifestealPct: 0,
          destructiveSpellCdMult: 1.0,
          manaRegenMult: 1.08,
          echoPenaltyMult: 1.0,
          devotionFaithBonusPct: 18,
          dreadRiskMult: 0.65,
          pragmaticTradeBonusPct: 0,
        };
      }
      if (a <= -25) {
        return {
          id: "evil",
          label: "🔥 Hắc Đảo",
          allyHealPct: 0,
          buildingRegenPct: 0,
          festivalReducePct: 0,
          harvestBonusPct: 30,
          evilLifestealPct: 8,
          destructiveSpellCdMult: 0.7,
          manaRegenMult: 0.92,
          echoPenaltyMult: 1.15,
          devotionFaithBonusPct: 0,
          dreadRiskMult: 1.35,
          pragmaticTradeBonusPct: 0,
        };
      }
      return {
        id: "neutral",
        label: "⚖ Thực Dụng",
        allyHealPct: 0,
        buildingRegenPct: 0.4,
        festivalReducePct: 0,
        harvestBonusPct: 10,
        evilLifestealPct: 0,
        destructiveSpellCdMult: 1.0,
        manaRegenMult: 1.0,
        echoPenaltyMult: 0.75,
        devotionFaithBonusPct: 8,
        dreadRiskMult: 0.8,
        pragmaticTradeBonusPct: 15,
      };
    }

    getLivingQuirk() {
      if (global.BW2 && global.BW2.SoulSystem && typeof global.BW2.SoulSystem.evaluateWolfQuirk === "function") {
        return global.BW2.SoulSystem.evaluateWolfQuirk(this);
      }
      return { id: "watchful_companion", name: "Bạn Đồng Hành Tĩnh Lặng", icon: "🐺", desc: "" };
    }

    rememberEvent(text, tone = "pragmatic", wave = 0, calendar = "") {
      if (global.BW2 && global.BW2.SoulSystem && typeof global.BW2.SoulSystem.recordWolfMemory === "function") {
        return global.BW2.SoulSystem.recordWolfMemory(this, text, tone, wave, calendar || this._calendarLabel || "");
      }
      return [];
    }

    recordWolfMemory(text, tone = "pragmatic", wave = 0, calendar = "") {
      return this.rememberEvent(text, tone, wave, calendar);
    }

    observeGodHand(category) {
      if (global.BW2 && global.BW2.SoulSystem && typeof global.BW2.SoulSystem.recordObservedAct === "function") {
        return global.BW2.SoulSystem.recordObservedAct(this, category);
      }
      return null;
    }

    /** Kích hoạt hiệu ứng Cổ Ngữ khi Sói hạ gục 1 quái: Hút Hồn Cổ Thần (+MaxHP vĩnh viễn) & Hồn Bạo Diệt Quái (nổ lan 125px) */
    onWolfKillEnemy(deadEnemy, ctxObj = {}) {
      if (!deadEnemy || deadEnemy._wolfKillProcessed || deadEnemy.isDuelBoss) return;
      deadEnemy._wolfKillProcessed = true;

      const bl = this.getBlessingBonuses();
      const { enemies = [], village = null, particles = null, sfx = null, onEnemyKilled = null } = ctxObj;
      const blastDepth = Number(ctxObj._blastDepth || 0);

      // 0) Nhánh Hắc Đảo (Cuồng Huyết): hạ địch tích tối đa 5 tầng (+4% ATK & +6% tốc đánh/tầng trong 6s)
      if (this.getAlignmentDoctrine().id === "evil") {
        this.bloodlustStacks = Math.min(5, (this.bloodlustStacks || 0) + 1);
        this.bloodlustTimer = 6.0;
        this.syncCombatStats(village);
      }

      // 1) Hút Hồn Cổ Thần (soul_harvest): +3/+5/+7 MaxHP vĩnh viễn mỗi quái hạ (tối đa +1200)
      if ((bl.soulHarvestPerKill || 0) > 0) {
        const cap = bl.soulHarvestCap || 1200;
        const curBonus = Math.max(0, Math.floor(Number(this.soulHarvestBonusHp) || 0));
        if (curBonus < cap) {
          const addHp = Math.min(cap - curBonus, bl.soulHarvestPerKill);
          this.soulHarvestBonusHp = curBonus + addHp;
          this.syncCombatStats(village);
          if (particles) {
            particles.spawnText(this.x, this.y - this.drawHeight - 12, `✨ +${addHp} MaxHP`, "#d9a7ff", 17);
          }
        }
      }

      // 2) Hồn Bạo Diệt Quái (corpse_blast): nổ lan 125px bằng 10%/16%/22% MaxHP của quái vừa chết (trần 6×ATK Sói, giảm một nửa lên Boss)
      if ((bl.corpseBlastPct || 0) > 0 && blastDepth < 3) {
        const radius = bl.corpseBlastRadius || 125;
        const rawBlast = Math.round((deadEnemy.maxHp || 60) * (bl.corpseBlastPct / 100));
        const maxBlastCap = Math.max(40, Math.round((this.atk || 25) * 6));
        const blastDmg = Math.max(8, Math.min(rawBlast, maxBlastCap));
        if (particles) {
          particles.spawnRing(deadEnemy.x, deadEnemy.y - 12, radius, "#ff8c42");
          particles.spawnText(deadEnemy.x, deadEnemy.y - 42, `💥 HỒN BẠO! (${blastDmg})`, "#ff9e5e", 20);
        }
        if (sfx && typeof sfx.hit === "function") sfx.hit(true);
        const pool = Array.isArray(enemies) ? enemies : [];
        for (const other of pool) {
          if (!other || !other.alive || other === deadEnemy || other.isHeld) continue;
          const d = Math.hypot(other.x - deadEnemy.x, other.y - deadEnemy.y);
          if (d <= radius) {
            const ang = Math.atan2(other.y - deadEnemy.y, other.x - deadEnemy.x);
            const targetBlastDmg = other.kind === "boss" ? Math.max(4, Math.round(blastDmg * 0.5)) : blastDmg;
            const chainKilled = other.takeDamage(targetBlastDmg, {
              particles,
              sfx: null,
              knockVx: Math.cos(ang) * 140,
              knockVy: Math.sin(ang) * 140,
              source: "wolf",
              village,
              creature: this,
              attacker: this,
              onKilled: onEnemyKilled,
            });
            if (chainKilled) {
              this.onWolfKillEnemy(other, {
                enemies: pool,
                village,
                particles,
                sfx,
                onEnemyKilled,
                _blastDepth: blastDepth + 1,
              });
            }
          }
        }
      }
    }

    hasWildMutation(id) {
      return Array.isArray(this.wildMutations) && this.wildMutations.includes(id);
    }

    /** Mỗi 3 lần giao quyền tự quyết ("Tùy Thần Thú"), Sói tự thức tỉnh 1 Biến Dị Thiên Ý ngẫu nhiên (tối đa 3/ván) */
    tryAwakenWildMutation(ctxObj = {}) {
      if (!Array.isArray(this.wildMutations)) this.wildMutations = [];
      const sparks = Math.max(0, Math.floor(Number(this.wildSparkCount) || 0));
      if (sparks < 3 || sparks % 3 !== 0 || this.wildMutations.length >= 3) {
        return { ok: false };
      }
      const ss = global.BW2 && global.BW2.SoulSystem;
      if (!ss || typeof ss.rollWildMutation !== "function") return { ok: false };
      const rng = ctxObj && typeof ctxObj.rng === "function" ? ctxObj.rng : Math.random;
      const mut = ss.rollWildMutation(this.wildMutations, rng);
      if (!mut) return { ok: false };
      this.wildMutations.push(mut.id);
      const village = (ctxObj && ctxObj.village) || this._lastVillage || null;
      const particles = ctxObj ? ctxObj.particles : null;
      const sfx = ctxObj ? ctxObj.sfx : null;
      const wave = Math.max(0, Math.floor(Number(ctxObj && ctxObj.wave) || 0));
      this.syncCombatStats(village);
      this.evolveVfx = { timer: 1.0, maxTime: 1.0, isEvil: this.isEvil() };
      this.currentThought = `✦ Bản năng ta vừa tự khai mở: ${mut.name}!`;
      if (sfx && typeof sfx.growUp === "function") sfx.growUp();
      if (particles) {
        if (typeof particles.spawnRing === "function") {
          particles.spawnRing(this.x, this.y - 20, 148, "#ffe27a");
        }
        if (typeof particles.spawnText === "function") {
          particles.spawnText(this.x, this.y - this.drawHeight - 26, `✨ THIÊN Ý ĐỘT BIẾN: ${mut.name}`, "#ffe27a", 24);
        }
      }
      if (typeof this.recordWolfMemory === "function") {
        this.recordWolfMemory(`Tự giác ngộ Biến Dị Thiên Ý: ${mut.name}`, "warm", wave);
      }
      this.pushLog(`✨ Thiên Cơ Tự Do khai mở Biến Dị Thiên Ý: ${mut.icon} ${mut.name} — ${mut.desc}`);
      return { ok: true, mutation: mut };
    }

    /** Bước 2: Lấy tổng chỉ số cộng thêm từ các Thần Tích (Divine Traits) Sói đã thức tỉnh */
    getDivineTraitBonuses() {
      const api = global.BW2Blessings;
      if (api && typeof api.computeDivineTraitBonuses === "function") {
        return api.computeDivineTraitBonuses(this.divineTraits || []);
      }
      return {
        count: 0,
        ids: [],
        hpPct: 0,
        atkPct: 0,
        speedPct: 0,
        atkSpeedPct: 0,
        damageReduce: 0,
        critChance: 0,
        lifestealPct: 0,
        reflectPct: 0,
        spellPower: 0,
        regenPerSec: 0,
        faithGainPct: 0,
        learnSpeedPct: 0,
        impressBonus: 0,
        hpPctMult: 1,
        atkPctMult: 1,
        atkSpeedMult: 1,
      };
    }

    /** Bước 2: Trao 1 Thần Tích (Divine Trait) hữu cơ cho Sói Thần */
    grantDivineTrait(traitId, particles = null, sfx = null, village = null) {
      const api = global.BW2Blessings;
      const def = api && api.DIVINE_TRAITS ? api.DIVINE_TRAITS[traitId] : null;
      if (!def) return false;
      if (!Array.isArray(this.divineTraits)) this.divineTraits = [];
      if (this.divineTraits.includes(traitId)) return false;
      this.divineTraits.push(traitId);
      this.syncCombatStats(village || this._lastVillage || null);
      if (sfx && typeof sfx.growUp === "function") sfx.growUp();
      if (particles) {
        particles.spawnRing(this.x, this.y - 24, Math.round((this.drawHeight || 110) * 0.8), def.accent || "#ffe27a");
        particles.spawnText(
          this.x,
          this.y - (this.drawHeight || 110) - 24,
          `${def.icon} Thức tỉnh Thần Tích: ${def.name}!`,
          def.accent || "#ffe27a",
          24
        );
      }
      this.pushLog(`${def.icon} Thức tỉnh Thần Tích "${def.name}" — ${def.desc}`);
      return true;
    }

    /** Tự động thức tỉnh Thần Tích phù hợp với Thiên hướng Thiện / Tâm Linh / Ác theo mốc Trưởng Thành & Phép */
    tryAutoUnlockDivineTrait(ctxObj = {}, particlesArg = null, sfxArg = null) {
      const api = global.BW2Blessings;
      if (!api || !api.DIVINE_TRAITS || !Array.isArray(api.DIVINE_TRAIT_ORDER)) return null;
      const isPlainOpts =
        ctxObj &&
        typeof ctxObj === "object" &&
        ("village" in ctxObj || "particles" in ctxObj || "sfx" in ctxObj || "force" in ctxObj);
      const village = isPlainOpts ? ctxObj.village || null : ctxObj || null;
      const particles = isPlainOpts ? ctxObj.particles || null : particlesArg;
      const sfx = isPlainOpts ? ctxObj.sfx || null : sfxArg;
      const force = Boolean(isPlainOpts && ctxObj.force);

      if (!Array.isArray(this.divineTraits)) this.divineTraits = [];
      const nonLegacyCount = this.divineTraits.filter((id) => id !== "legacy_echo").length;
      if (!force) {
        const stageLv = typeof this.getStageLevel === "function" ? this.getStageLevel() : 1;
        const learnedCount =
          (this.spellKnowledge && this.spellKnowledge.rain >= 100 ? 1 : 0) +
          (this.spellKnowledge && this.spellKnowledge.lightning >= 100 ? 1 : 0) +
          (this.spellKnowledge && this.spellKnowledge.shield >= 100 ? 1 : 0);
        const earnedSlots = Math.min(6, Math.floor(stageLv / 2) + Math.floor(learnedCount / 2));
        if (nonLegacyCount >= earnedSlots) return null;
      }

      const branch = this.alignment >= 18 ? "good" : this.alignment <= -18 ? "evil" : "mystic";
      const candidates = api.DIVINE_TRAIT_ORDER.filter(
        (id) => !this.divineTraits.includes(id) && api.DIVINE_TRAITS[id].branch === branch
      );
      const fallback = api.DIVINE_TRAIT_ORDER.filter((id) => !this.divineTraits.includes(id));
      const pool = candidates.length > 0 ? candidates : fallback;
      if (pool.length === 0) return null;
      const pick = pool[0];
      const ok = this.grantDivineTrait(pick, particles, sfx, village);
      return ok ? api.DIVINE_TRAITS[pick] : null;
    }

    /** Bước 2: Đặt chế độ Dây Xích Mềm (Soft Leash) định hướng nhẹ thói quen của Sói Thần */
    setLeashMode(mode, particles = null, sfx = null) {
      const valid = ["free", "guardian", "diligent", "feral"];
      const next = valid.includes(mode) ? mode : "free";
      this.leashMode = next;
      const labels = {
        free: "🌀 Tự Do — Sói tự quyết theo bản tính",
        guardian: "🕊 Bảo Hộ — Ưu tiên che chở dân & Đền Thờ",
        diligent: "🌾 Kiến Tạo — Ưu tiên phụ giúp xây & gom tài nguyên",
        feral: "🔥 Săn Mồi — Ưu tiên tuần tra & tấn công hiểm họa",
      };
      if (next === "guardian") {
        this.weights.DEFEND_VILLAGE = Math.max(this.weights.DEFEND_VILLAGE || 1, 1.5);
        this.weights.ENTERTAIN_VILLAGERS = Math.max(this.weights.ENTERTAIN_VILLAGERS || 0.8, 1.25);
      } else if (next === "diligent") {
        this.weights.HELP_VILLAGE = Math.max(this.weights.HELP_VILLAGE || 0.9, 1.6);
      } else if (next === "feral") {
        this.weights.DEFEND_VILLAGE = Math.max(this.weights.DEFEND_VILLAGE || 1, 1.5);
        this.weights.CAST_LIGHTNING = Math.max(this.weights.CAST_LIGHTNING || 1, 1.45);
      }
      if (sfx && typeof sfx.pickup === "function") sfx.pickup();
      if (particles) {
        particles.spawnRing(this.x, this.y - 20, 62, next === "feral" ? "#ff8854" : next === "guardian" ? "#9ef5c8" : "#ffe27a");
        particles.spawnText(this.x, this.y - (this.drawHeight || 110) - 18, labels[next], "#ffe8a0", 20);
      }
      this.pushLog(`🪢 Dây Xích Mềm: ${labels[next]}`);
      return next;
    }

    /** Đồng bộ HP tối đa, ATK & Tốc độ theo Thanh Trưởng Thành + Đài Chiến Thần + Hình Thái + Thiện/Ác + Thần Tích + Cổ Ngữ */
    syncCombatStats(village) {
      if (village) this._lastVillage = village;
      const effVillage = village || this._lastVillage || null;
      const buffs = effVillage && typeof effVillage.getShrineBuffs === "function"
        ? effVillage.getShrineBuffs()
        : { hpBonus: 0, atkBonus: 0 };
      const rawEq = this.equipment ? this.equipment.computeStats(this.isEvil()) : this.equipStats;
      const org = this.organicBonuses || {};
      const bl = this.getBlessingBonuses();
      const dtb = this.getDivineTraitBonuses();
      const apex = this.getApexBonuses();
      const doctrine = typeof this.getAlignmentDoctrine === "function" ? this.getAlignmentDoctrine() : null;
      const bloodlustStacks =
        doctrine && doctrine.id === "evil" ? Math.min(5, Math.max(0, Math.floor(Number(this.bloodlustStacks) || 0))) : 0;
      const drCap = apex.endlessArmorLv > 0 ? 78 : 75;
      const rawDrPct =
        (rawEq.damageReduce || 0) +
        bl.damageReduceBonus +
        (dtb.damageReduce || 0) +
        (apex.defenseDamageReducePct || 0) +
        (apex.endlessDamageReducePct || 0) +
        (org.damageReduce || 0);
      const overflowDrPct = Math.max(0, rawDrPct - drCap);
      const infinitePowerMult = 1 + Math.max(0, Math.floor(Number(this.infinitePowerStacks) || 0)) * 0.04;
      const ch = this._activeChallenge || null;
      const eq = Object.assign({}, rawEq, {
        hpRegen: (rawEq.hpRegen || 0) + (dtb.regenPerSec || 0),
        maxHpRegenPct: (rawEq.maxHpRegenPct || 0) + overflowDrPct * 0.15,
        cleaveBonusPct: rawEq.cleaveBonusPct || 0,
        combatRegenPerSec: (bl.combatRegenPerSec || 0) + (dtb.regenPerSec || 0),
        critChance: Math.min(90, (rawEq.critChance || 0) + bl.critChanceBonus + (dtb.critChance || 0)),
        critDmgMultBonus: bl.critDmgMultBonus || 0,
        damageReduce: Math.min(drCap, rawDrPct),
        overflowDrPct,
        reflectPct: (rawEq.reflectPct || 0) + bl.reflectBonus + (dtb.reflectPct || 0),
        lifestealPct:
          (rawEq.lifestealPct || 0) +
          (bl.lifestealPct || 0) +
          (dtb.lifestealPct || 0) +
          (doctrine ? doctrine.evilLifestealPct || 0 : 0),
        cooldownReduce: Math.min(60, rawEq.cooldownReduce || 0),
        spellPower:
          (rawEq.spellPower || 0) +
          (dtb.spellPower || 0) +
          (apex.endlessSpellPct || 0) +
          (apex.magicSpellPowerPct || 0) +
          (org.spellPower || 0),
        speedBonus: (rawEq.speedBonus || 0) + (dtb.speedPct || 0),
        atkSpeedMult:
          (bl.atkSpeedMult || 1) *
          (dtb.atkSpeedMult || 1) *
          (bloodlustStacks > 0 ? 1 + bloodlustStacks * 0.06 : 1) *
          (ch && ch.wolfAtkSpeedMult ? ch.wolfAtkSpeedMult : 1),
      });
      this.equipStats = eq;
      const arch = typeof this.getArchetype === "function" ? this.getArchetype() : ARCHETYPES.origin;

      const prevMax = this.maxHp || 157;
      const guardianHpMult = arch.id === "guardian" ? 1.15 : 1.0;
      const apexHpMult =
        1 +
        ((apex.defenseMaxHpPct || 0) + (apex.magicMaxHpPct || 0) + (apex.endlessMaxHpPct || 0) + overflowDrPct * 1.5) /
          100;
      const eqMaxHpPctMult = 1 + (rawEq.maxHpPct || 0) / 100;
      const baseHp = (140 + this.growth * 3.4 + buffs.hpBonus + (eq.maxHp || 0) + (org.maxHp || 0)) * guardianHpMult;
      const soulBonus = Math.min(1200, Math.max(0, Math.floor(Number(this.soulHarvestBonusHp) || 0)));
      this.maxHp =
        Math.round(
          baseHp *
            (eq.hpPctMult || 1) *
            (bl.hpPctMult || 1) *
            (dtb.hpPctMult || 1) *
            apexHpMult *
            eqMaxHpPctMult *
            infinitePowerMult
        ) + soulBonus;
      if (this.maxHp > prevMax) {
        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMax));
      }
      this.hp = Math.min(this.maxHp, Math.max(0, this.hp));
      const evilAtkMult = doctrine && doctrine.id === "evil" ? 1.25 : this.isEvil() ? 1.08 : 1.0;
      const bloodlustAtkMult = bloodlustStacks > 0 ? 1 + bloodlustStacks * 0.04 : 1.0;
      const feralAtkMult = arch.id === "feral" ? 1.22 : arch.id === "tyrant" ? 1.12 : 1.0;
      const nightBuffMult = this.nightAtkBuffTimer > 0 ? 1.15 : 1.0;
      const titanAtkMult = this.titanTimer > 0 ? 1.8 : 1.0;
      const isWinterSeason = ((effVillage && effVillage.seasonId) || this._seasonId) === "winter";
      const winterAtkMult = isWinterSeason ? 1.15 : 1.0;
      const winterSpeedMult = isWinterSeason ? 1.15 : 1.0;
      const nightProwlerActive =
        this.hasWildMutation("night_prowler") && (Boolean(this._isNightNow) || (this.hp > 0 && this.hp < this.maxHp * 0.65));
      const prowlerAtkMult = nightProwlerActive ? 1.16 : 1.0;
      const prowlerSpdMult = nightProwlerActive ? 1.14 : 1.0;
      const endlessAtkMult = 1 + ((apex.endlessAtkPct || 0) + (apex.magicAtkPct || 0)) / 100;
      const baseAtk =
        (18 + this.growth * 0.55 + buffs.atkBonus + (eq.atk || 0) + (org.atk || 0)) *
        evilAtkMult *
        bloodlustAtkMult *
        feralAtkMult *
        nightBuffMult *
        titanAtkMult *
        winterAtkMult *
        prowlerAtkMult;
      const chAtkMult = ch && ch.wolfAtkMult ? ch.wolfAtkMult : 1;
      const endAtkMult =
        this._endingBuff && Number.isFinite(this._endingBuff.wolfAtkMult) ? this._endingBuff.wolfAtkMult : 1;
      const boonAtkMult =
        this._boonBuff && Number.isFinite(this._boonBuff.wolfAtkMult) ? this._boonBuff.wolfAtkMult : 1;
      this.atk = Math.round(
        baseAtk *
          (eq.atkPctMult || 1) *
          (bl.atkPctMult || 1) *
          (dtb.atkPctMult || 1) *
          endlessAtkMult *
          infinitePowerMult *
          chAtkMult *
          endAtkMult *
          boonAtkMult
      );
      this.speed =
        Math.round((this.baseSpeed || 138) * (1 + (eq.speedBonus || 0) / 100) * winterSpeedMult * prowlerSpdMult) +
        Math.round(org.speed || 0);
    }

    /** Mặc trang bị rơi trên đảo hoặc từ kho & phát hiệu ứng cổ ngữ */
    equipLootItem(item, particles = null, sfx = null, village = null) {
      if (!this.equipment || !item) return null;
      const prev = this.equipment.equipItem(item);
      this.syncCombatStats(village);
      this.equipVfxTimer = 0.9;
      this.evolveVfx = { timer: 0.75, maxTime: 0.75, isEvil: this.isEvil() };
      this.playActionAnim("wolf_happy_pet", 0.85);
      const name = this.equipment.getItemDisplayName(item, this.isEvil());
      const rar = global.BW2.RARITIES ? global.BW2.RARITIES[item.rarity] : null;
      if (sfx) sfx.creatureBless();
      if (particles) {
        const col = rar ? rar.color : "#ffe27a";
        particles.spawnRing(this.x, this.y - 16, 110, col);
        particles.spawnText(this.x, this.y - this.drawHeight - 18, `✦ TRANG BỊ: ${name}`, col, 24);
      }
      this.currentThought = `Tiếp nhận ${name} — uy lực gia tăng!`;
      this.pushLog(`Mặc trang bị mới: ${name}.`);
      return prev;
    }

    heal(amount, particles = null) {
      if (amount <= 0) return;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      const gained = Math.round(this.hp - before);
      if (gained > 0 && particles) {
        particles.spawnText(this.x, this.y - this.drawHeight - 10, `+${gained} HP`, "#8ef7c8", 22);
      }
    }

    takeDamage(amount, opts = {}) {
      if (this.isStunned()) return false;
      const { particles, sfx, triggerShake, attacker = null, isKraken = false } = opts;

      // Bất Tử Ý Chí (undying_will): miễn nhiễm sát thương trong thời gian bất tử
      if ((this.undyingWillTimer || 0) > 0) {
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight * 0.82, "🔥 BẤT TỬ!", "#ffe27a", 22);
        }
        return false;
      }

      // Bạch Lang (Thiện + gắn kết >= 15) có Giáp Ánh Sáng giảm 18% sát thương + Khiên Thánh + Giáp trang bị + Thần Giáp Bất Hoại + Kháng Vây Đông
      const hasLightArmor = !this.isEvil() && this.bond >= 15;
      const hasTauntShield = (this.tauntShieldTimer || 0) > 0;
      const hadAegisCoat = (this.aegisCoatTimer || 0) > 0 && (this.aegisShieldHp || 0) > 0;
      const apex = this.getApexBonuses();
      const bl = this.getBlessingBonuses();
      const drCap = apex.endlessArmorLv > 0 ? 78 : 75;
      const enemyPool = Array.isArray(opts.enemies) ? opts.enemies : null;
      const nearbyEnemies = enemyPool
        ? enemyPool.filter((e) => e && e.alive && !e.isHeld && Math.hypot(e.x - this.x, e.y - this.y) <= 145)
        : null;
      const nearbyCount = nearbyEnemies ? nearbyEnemies.length : this._nearbyEnemyCount || 0;
      const crowdDrPct = nearbyCount >= 3 ? (apex.defenseCrowdReducePct || 0) + (bl.swarmWardPct || 0) : 0;

      let dmgMult = hasLightArmor ? 0.82 : 1.0;
      if (hasTauntShield) {
        dmgMult *= 0.65;
      }
      const eq = this.equipStats || {};
      const baseDrPct = Math.min(drCap, eq.damageReduce || 0);
      if (baseDrPct > 0) {
        dmgMult *= Math.max(1 - drCap / 100, 1 - baseDrPct / 100);
      }
      if (crowdDrPct > 0) {
        dmgMult *= Math.max(0.55, 1 - crowdDrPct / 100);
      }
      if (eq.affixes && eq.affixes.has("low_hp_shield") && this.hp < this.maxHp * 0.4) {
        dmgMult *= 0.8;
      }
      const isBossAttacker = Boolean(
        attacker && (attacker.kind === "boss" || (typeof attacker.isBossLike === "function" && attacker.isBossLike()))
      );
      if (isKraken || isBossAttacker) {
        if (apex.bossDmgReducePct > 0) {
          dmgMult *= Math.max(0.4, 1 - apex.bossDmgReducePct / 100);
        }
      }
      const finalDmg = Math.max(2, Math.round(amount * dmgMult));

      let effectiveDmg = finalDmg;
      // 1) Khiên Nguyên Tố (aegisCoat)
      if ((this.aegisShieldHp || 0) > 0 && (this.aegisCoatTimer || 0) > 0 && effectiveDmg > 0) {
        const absorbed = Math.min(this.aegisShieldHp, effectiveDmg);
        this.aegisShieldHp = Math.max(0, this.aegisShieldHp - absorbed);
        effectiveDmg = Math.max(0, effectiveDmg - absorbed);
      }
      // 2) Khiên Liên Kích (combo_barrier)
      if ((this.comboShieldHp || 0) > 0 && (this.comboShieldTimer || 0) > 0 && effectiveDmg > 0) {
        const absorbed = Math.min(this.comboShieldHp, effectiveDmg);
        this.comboShieldHp = Math.max(0, this.comboShieldHp - absorbed);
        effectiveDmg = Math.max(0, effectiveDmg - absorbed);
      }
      // 3) Khiên Bất Khuất (Apex Lv.8 HP)
      if ((this.undyingShieldHp || 0) > 0 && effectiveDmg > 0) {
        const absorbed = Math.min(this.undyingShieldHp, effectiveDmg);
        this.undyingShieldHp = Math.max(0, this.undyingShieldHp - absorbed);
        effectiveDmg = Math.max(0, effectiveDmg - absorbed);
      }

      this.hp = Math.max(0, this.hp - effectiveDmg);
      this.slapFlash = 0.16;

      // Thức Tỉnh Lv.8 Uy Áp Cổ Vương — Bất Khuất: HP xuống < 30% tự tạo Khiên 25% MaxHP (hồi 25s)
      if (this.hp > 0 && this.hp < this.maxHp * 0.3 && (this._undyingShieldCd || 0) <= 0) {
        if (apex.capstoneUndying) {
          const shieldAmt = Math.max(20, Math.round(this.maxHp * 0.25));
          this.undyingShieldHp = (this.undyingShieldHp || 0) + shieldAmt;
          this._undyingShieldCd = 25;
          if (sfx) sfx.creatureBless();
          if (particles) {
            particles.spawnRing(this.x, this.y - 16, 138, "#ffe27a");
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 24,
              `🛡 BẤT KHUẤT! +KHIÊN ${shieldAmt} HP`,
              "#ffe880",
              25
            );
          }
          this.pushLog(`🛡 Thức Tỉnh Bất Khuất: tạo Khiên ${shieldAmt} HP (25% MaxHP, hồi 25s)!`);
        }
      }

      // Thức Tỉnh Lv.8 Thần Giáp Bất Hoại — Phản Chấn Hộ Thể: bị đánh khi ≥3 quái trong 145px -> sóng chấn đẩy lùi, 120% ATK & choáng 0.9s (hồi 8s)
      if (this.hp > 0 && apex.capstoneDefensePulse && nearbyCount >= 3 && (this._defensePulseCd || 0) <= 0) {
        this._defensePulseCd = 8.0;
        const pulseDmg = Math.max(8, Math.round(this.atk * 1.2));
        const targets = nearbyEnemies && nearbyEnemies.length > 0 ? nearbyEnemies : attacker && attacker.alive ? [attacker] : [];
        for (const en of targets) {
          if (!en || !en.alive) continue;
          const ang = Math.atan2(en.y - this.y, en.x - this.x);
          en.takeDamage(pulseDmg, {
            particles,
            sfx: null,
            knockVx: Math.cos(ang) * 240,
            knockVy: Math.sin(ang) * 240,
            stunDuration: 0.9,
            source: "wolf",
            village: opts.village,
            onKilled: opts.onEnemyKilled,
          });
        }
        if (sfx) sfx.thunder();
        if (triggerShake) triggerShake(8, 0.22);
        if (particles) {
          particles.spawnRing(this.x, this.y - 14, 152, "#7cf5ff");
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 28,
            `🛡 PHẢN CHẤN HỘ THỂ! (${pulseDmg} ST)`,
            "#8ef7ff",
            24
          );
        }
        this.pushLog(`🛡 Thức Tỉnh Phản Chấn Hộ Thể: sóng chấn ${pulseDmg} ST + đẩy lùi + choáng 0.9s!`);
      }

      if (sfx) sfx.hit(effectiveDmg >= 20);
      if (particles) {
        particles.spawnText(
          this.x + (Math.random() - 0.5) * 24,
          this.y - this.drawHeight * 0.8,
          effectiveDmg === 0 ? "🛡 ĐỠ ĐÒN!" : `-${effectiveDmg}`,
          effectiveDmg === 0 || hasLightArmor || baseDrPct > 0 || crowdDrPct > 0 ? "#8edfff" : "#ff5938",
          23
        );
      }

      // Phản đòn từ Chiến Giáp + Cổ Ngữ Giáp Gai + Khiên Thánh (+35%) + Khiên Nguyên Tố (+40%)
      const shieldReflectPct = (hasTauntShield ? 35 : 0) + (hadAegisCoat ? 40 : 0);
      const totalReflectPct = (eq.reflectPct || 0) + shieldReflectPct;
      if (attacker && attacker.alive && totalReflectPct > 0) {
        const refDmg = Math.max(2, Math.round(amount * (totalReflectPct / 100)));
        const refKilled = attacker.takeDamage(refDmg, {
          particles,
          sfx: null,
          source: "wolf",
          village: opts.village,
          creature: this,
          attacker: this,
          onKilled: opts.onEnemyKilled,
        });
        if (refKilled) {
          this.onWolfKillEnemy(attacker, {
            enemies: enemyPool || [],
            village: opts.village,
            particles,
            sfx,
            onEnemyKilled: opts.onEnemyKilled,
          });
        }
        if ((shieldReflectPct > 0 || (bl.thornsReflectPct || 0) > 0) && particles) {
          particles.spawnRing(attacker.x, attacker.y - 10, 42, hadAegisCoat ? "#5cf0ff" : "#8ceeff");
          particles.spawnText(
            attacker.x,
            attacker.y - (attacker.drawHeight || 28) - 16,
            `🛡 Phản -${refDmg}`,
            hadAegisCoat ? "#5cf0ff" : "#8ceeff",
            17
          );
        }
      }

      if (
        attacker &&
        attacker.alive &&
        this.aiState !== "COMBAT" &&
        (attacker.isDuelBoss || !this.isActionForbidden("DEFEND_VILLAGE"))
      ) {
        this.aiState = "COMBAT";
        this.targetEntity = attacker;
      }

      // Đấu Tay Đôi Thần Thú 1v1: khi HP Sói tụt về <= 10%, tự dừng trận đấu (KHÔNG giết hay làm kiệt sức Sói)
      if (attacker && attacker.isDuelBoss) {
        const duelFloor = Math.max(1, Math.ceil(this.maxHp * 0.1));
        if (this.hp <= duelFloor) {
          this.hp = duelFloor;
          this.pendingStrike = null;
          this.pendingSpell = null;
          this.aiState = "IDLE";
          this.targetEntity = null;
          if (typeof opts.onDuelWolfDefeated === "function") {
            opts.onDuelWolfDefeated();
          }
          return false;
        }
      }

      if (this.hp <= 0) {
        // Bất Tử Ý Chí (undying_will): giữ lại 15% MaxHP & bất tử 2.2s/3.0s (hồi 60s/45s)
        if ((bl.undyingWillLevel || 0) > 0 && (this._undyingWillCd || 0) <= 0) {
          this.hp = Math.max(10, Math.round(this.maxHp * 0.15));
          this.undyingWillTimer = bl.undyingDuration || 2.2;
          this._undyingWillCd = bl.undyingCooldown || 60;
          if (sfx) {
            if (typeof sfx.victory === "function") sfx.victory();
            else if (typeof sfx.creatureBless === "function") sfx.creatureBless();
          }
          if (triggerShake) triggerShake(9, 0.24);
          if (particles) {
            particles.spawnRing(this.x, this.y - 16, 150, "#ffd452");
            particles.spawnRing(this.x, this.y - 16, 105, "#ff7a38");
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 24,
              `🔥 BẤT TỬ Ý CHÍ! (${this.undyingWillTimer.toFixed(1)}s)`,
              "#ffe880",
              26
            );
          }
          this.pushLog(`🔥 Bất Tử Ý Chí kích hoạt: giữ 15% HP & bất tử ${this.undyingWillTimer.toFixed(1)}s!`);
          return false;
        }
        if (this.titanTimer > 0) {
          // Hóa Khổng Lồ: Miễn kiệt sức & giữ lại 10% HP chiến đấu tiếp!
          this.hp = Math.max(10, Math.round(this.maxHp * 0.1));
          if (particles) {
            particles.spawnRing(this.x, this.y - 16, 120, "#ffe880");
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "⚡ BẤT KHUẤT KHỔNG LỒ!", "#ffe880", 24);
          }
          return false;
        }
        // Không bao giờ chết vĩnh viễn -> Kiệt sức 12s hồi phục cạnh Đền thờ rồi hồi sinh 55% HP!
        this.stunnedTimer = 12.0;
        this.aiState = "IDLE";
        this.targetEntity = null;
        this.carryingType = null;
        this.pendingStrike = null;
        this.pendingSpell = null;
        this.isMoving = false;
        this.currentThought = "Kiệt sức rồi... cần nghỉ ngơi hồi phục sức mạnh!";
        if (triggerShake) triggerShake(10, 0.28);
        if (particles) {
          particles.spawnRing(this.x, this.y - 16, 110, "#ff8c52");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "SÓI KIỆT SỨC! HỒI PHỤC 12s", "#ff8c52", 26);
        }
        this.pushLog("Kiệt sức trong trận chiến — đang hồi phục 12s.");
        return true;
      }
      return false;
    }

    /** Chiều cao & bề rộng hiển thị thực sau khi chuẩn hóa tỉ lệ giải phẫu từng tư thế */
    getVisualHeight() {
      return this.drawHeight * (this._poseScaleY || (this.isBiped() ? 1.24 : 1));
    }

    getVisualWidthScale() {
      return this._poseScaleX || (this.isBiped() ? 1.26 : 1);
    }

    /** Hitbox tự động co giãn theo kích thước trưởng thành & tư thế thực tế của Sói */
    hitTest(mx, my) {
      const vh = this.getVisualHeight();
      const vw = this.drawHeight * this.getVisualWidthScale();
      const cx = this.x;
      const cy = this.y - vh * 0.48;
      const rx = Math.max(54, vw * 0.48);
      const ry = Math.max(50, vh * 0.47);
      const nx = (mx - cx) / rx;
      const ny = (my - cy) / ry;
      return nx * nx + ny * ny <= 1;
    }

    /** Vùng miệng/đầu Sói để đút ăn trực tiếp bằng Bàn tay Thần */
    getMouthPosition() {
      const vh = this.getVisualHeight();
      if (this.isBiped()) {
        return {
          x: this.x + this.facing * this.drawHeight * this.getVisualWidthScale() * 0.16,
          y: this.y - vh * 0.84,
        };
      }
      return {
        x: this.x + this.facing * this.drawHeight * this.getVisualWidthScale() * 0.3,
        y: this.y - vh * 0.62,
      };
    }

    /** Tọa độ neo ngay phía trên đầu Sói Thần để hiện nút nổi Chỉ Định */
    getHeadAnchorWorld() {
      const vh = this.getVisualHeight();
      const vw = this.drawHeight * this.getVisualWidthScale();
      if (this.isBiped()) {
        return { x: this.x + this.facing * vw * 0.08, y: this.y - vh * 0.94 };
      }
      return { x: this.x + this.facing * vw * 0.2, y: this.y - vh * 0.78 };
    }

    /** Hitbox vùng đầu Sói Thần (rộng rãi để bấm dễ trên cả chuột lẫn ngón tay iPhone) */
    hitTestHead(mx, my) {
      const vh = this.getVisualHeight();
      const vw = this.drawHeight * this.getVisualWidthScale();
      const hx = this.isBiped() ? this.x + this.facing * vw * 0.08 : this.x + this.facing * vw * 0.22;
      const hy = this.isBiped() ? this.y - vh * 0.8 : this.y - vh * 0.65;
      const rx = Math.max(44, vw * 0.36);
      const ry = Math.max(42, vh * 0.34);
      const nx = (mx - hx) / rx;
      const ny = (my - hy) / ry;
      return nx * nx + ny * ny <= 1;
    }

    shiftAlignment(delta, particles, sfx) {
      const wasEvil = this.isEvil();
      this.alignment = Math.max(-100, Math.min(100, this.alignment + delta));
      const nowEvil = this.isEvil();
      this.spriteKey = nowEvil ? "wolf_evil" : "wolf_good";

      if (wasEvil !== nowEvil) {
        this.morphFlash = 0.5;
        this.evolveVfx = { timer: 1.15, maxTime: 1.15, isEvil: nowEvil };
        this.playActionAnim(nowEvil ? "wolf_roar_howl" : "wolf_cast_rain", 0.95);
        if (sfx) sfx.morph(nowEvil);
        if (particles) {
          const color = nowEvil ? "#ff5c2b" : "#72e8f7";
          particles.spawnRing(this.x, this.y - 36, Math.round(this.drawHeight * 0.72), color);
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 18,
            nowEvil ? "🔥 HÓA HỎA LANG BÓNG TỐI!" : "✨ HÓA BẠCH LANG THÁNH THIỆN!",
            color,
            26
          );
          for (let i = 0; i < 24; i++) {
            const ang = (Math.PI * 2 * i) / 24;
            particles.spawn(this.x, this.y - this.drawHeight * 0.4, {
              vx: Math.cos(ang) * (55 + Math.random() * 85),
              vy: Math.sin(ang) * (45 + Math.random() * 65) - 20,
              size: 5,
              color: i % 2 === 0 ? color : "#ffe27a",
              life: 0.7,
            });
          }
        }
        this.pushLog(nowEvil ? "Chuyển hóa thành Hỏa Lang Bóng Tối!" : "Chuyển hóa thành Bạch Lang Thánh Thiện!");
      }
      return wasEvil !== nowEvil;
    }

    /** Ghi nhận hành động tốt/hữu ích vừa hoàn thành để thưởng thêm +12 xu hướng nếu Thần vuốt ve trong 8 giây */
    recordHelpfulAction(action, label = null) {
      if (!action) return;
      this.recentGoodAction = {
        action,
        label: label ? formatActionLabel(label) : formatActionLabel(action),
        timer: 8.0,
      };
    }

    /** Kích hoạt thưởng lời khen khi vuốt ve trong vòng 8 giây sau hành động tốt/hữu ích */
    applyPetPraiseBonus(particles, sfx) {
      if (!this.recentGoodAction || this.recentGoodAction.timer <= 0) return false;
      const act = this.recentGoodAction.action;
      if (!this.actionTendencies) this.actionTendencies = {};
      this.actionTendencies[act] = Math.min(100, (this.actionTendencies[act] || 50) + 12);
      if (this.weights && typeof this.weights[act] === "number") {
        this.weights[act] = Math.min(3.0, Number((this.weights[act] + 0.36).toFixed(2)));
      }
      this.shiftPersonality({ kindness: +3, diligence: +3 }, particles, null);
      this.recentGoodAction = null;
      if (sfx) sfx.learn(true);
      if (particles) {
        particles.spawnText(this.x, this.y - this.drawHeight - 20, "✨ Sói ghi nhớ lời khen!", "#ffe880", 23);
      }
      this.currentThought = "Thần khen ngợi đúng lúc — con sẽ ghi nhớ và chăm làm việc tốt này hơn!";
      this.pushLog(`✨ Sói ghi nhớ lời khen! (+12 xu hướng ${formatActionLabel(act)})`);
      return true;
    }

    /** Bước 2: Hồi sinh Cửa Sổ Học Hỏi Khen / Phạt (6.5s) kiểu Black & White 2 ngay sau hành động nổi bật của Sói */
    openLearningWindow(action, customLabel = null) {
      if (!action) {
        this.learningWindow = null;
        return;
      }
      this.learningWindow = {
        action,
        label: customLabel ? formatActionLabel(customLabel) : formatActionLabel(action),
        timer: 6.5,
        maxTime: 6.5,
        feedbackCount: 0,
      };
      this.decisionCooldown = Math.min(this.decisionCooldown || 2.5, 3.5);
      if (["HELP_VILLAGE", "DEFEND_VILLAGE", "ENTERTAIN_VILLAGERS", "CAST_RAIN", "CAST_SHIELD"].includes(action)) {
        this.recordHelpfulAction(action);
      }
    }

    shiftPersonality(deltas = {}, particles = null, sfx = null) {
      if (!this.personality) {
        this.personality = { kindness: 50, diligence: 50, autonomy: 50, spirituality: 50 };
      }
      for (const key of ["kindness", "diligence", "autonomy", "spirituality"]) {
        if (typeof deltas[key] === "number") {
          this.personality[key] = Math.max(0, Math.min(100, this.personality[key] + deltas[key]));
        }
      }
      this.checkArchetypeAwakening(particles, sfx);
    }

    /** Tính Hình Thái Tính Cách đang kích hoạt (5 Hình Thái cốt lõi + Khởi Nguyên) */
    getArchetype() {
      const p = this.personality || { kindness: 50, diligence: 50, autonomy: 50, spirituality: 50 };
      // Sói mới sinh luôn khởi đầu ở trạng thái Khởi Nguyên (tờ giấy trắng) cho tới khi người chơi thực sự tương tác định hình
      if ((this.shapingInteractions || 0) < 1 && this.activeArchetypeId === "origin" && (this.growth || 0) < 15) {
        return ARCHETYPES.origin;
      }
      const scores = {
        guardian:
          Math.max(0, p.kindness - 50) * 1.15 +
          Math.max(0, p.diligence - 48) * 0.85 +
          (this.alignment >= 22 ? 4 : 0),
        feral:
          Math.max(0, 50 - p.kindness) * 1.1 +
          Math.max(0, 52 - p.diligence) * 0.9,
        free_spirit:
          Math.max(0, p.autonomy - 50) * 1.35 +
          (this.creativity >= 32 ? 6 : 0),
        tyrant:
          (this.alignment <= -10 || p.kindness <= 36
            ? (this.alignment <= -15 ? 9 : 0) +
              Math.max(0, 50 - p.kindness) * 1.1 +
              Math.max(0, p.diligence - 44) * 0.75 +
              (this.alignment < 0 ? Math.abs(this.alignment) * 0.22 : 0)
            : 0),
        mystic: Math.max(0, p.spirituality - 50) * 1.35,
      };
      // Giữ độ ổn định nhỏ (+4) cho Hình Thái hiện tại tránh nhảy liên tục khi 2 chỉ số sát nhau
      if (this.activeArchetypeId && scores[this.activeArchetypeId] !== undefined) {
        scores[this.activeArchetypeId] += 4;
      }
      let bestId = "origin";
      let bestScore = 15; // Ngưỡng thức tỉnh (~2-3 lần định hình cùng hướng là bắt đầu lộ rõ Hình Thái!)
      for (const [id, sc] of Object.entries(scores)) {
        if (sc >= bestScore) {
          bestScore = sc;
          bestId = id;
        }
      }
      return ARCHETYPES[bestId] || ARCHETYPES.origin;
    }

    /** Trả về tiến độ (0..100%) hướng tới ngưỡng thức tỉnh cho từng Hình Thái để hiển thị rõ trên HUD */
    getArchetypeProgress() {
      const p = this.personality || { kindness: 50, diligence: 50, autonomy: 50, spirituality: 50 };
      const rawScores = {
        guardian:
          Math.max(0, p.kindness - 50) * 1.15 +
          Math.max(0, p.diligence - 48) * 0.85 +
          (this.alignment >= 22 ? 4 : 0),
        feral:
          Math.max(0, 50 - p.kindness) * 1.1 +
          Math.max(0, 52 - p.diligence) * 0.9,
        free_spirit:
          Math.max(0, p.autonomy - 50) * 1.35 +
          (this.creativity >= 32 ? 6 : 0),
        tyrant:
          this.alignment <= -10 || p.kindness <= 36
            ? (this.alignment <= -15 ? 9 : 0) +
              Math.max(0, 50 - p.kindness) * 1.1 +
              Math.max(0, p.diligence - 44) * 0.75 +
              (this.alignment < 0 ? Math.abs(this.alignment) * 0.22 : 0)
            : 0,
        mystic: Math.max(0, p.spirituality - 50) * 1.35,
      };
      const activeId = this.getArchetype().id;
      const order = [
        { id: "guardian", short: "Hộ Vệ" },
        { id: "feral", short: "Chiến Lang" },
        { id: "free_spirit", short: "Tự Do" },
        { id: "tyrant", short: "Bạo Chúa" },
        { id: "mystic", short: "Ẩn Sĩ" },
      ];
      return order.map(({ id, short }) => {
        const meta = ARCHETYPES[id];
        const score = rawScores[id] || 0;
        const pct = Math.max(0, Math.min(100, Math.round((score / 12) * 100)));
        return {
          id,
          short,
          icon: meta.icon,
          name: meta.name,
          color: meta.color,
          pct,
          active: activeId === id,
        };
      });
    }

    /** Gợi ý ngắn tác động lên 4 trục tính cách khi Thỉnh Thiên Ý */
    getOracleHintText(act) {
      const meta = ISLAND_INTERACTIONS[act];
      const isGoodAct = meta
        ? Boolean(meta.good)
        : ["EAT_GRAIN", "HELP_VILLAGE", "ENTERTAIN_VILLAGERS", "DEFEND_VILLAGE", "CAST_RAIN"].includes(act);
      const axisNames = {
        kindness: "Nhân Từ",
        diligence: "Cần Mẫn",
        autonomy: "Tự Chủ",
        spirituality: "Tâm Linh",
      };
      const allowTraits = [];
      if (meta && meta.traits) {
        for (const [k, v] of Object.entries(meta.traits)) {
          if (v > 0 && axisNames[k]) allowTraits.push(`+${axisNames[k]}`);
          else if (v < 0 && k === "kindness") allowTraits.push("+Hung Hãn");
          else if (v < 0 && k === "diligence") allowTraits.push("+Hoang Dã");
        }
      }
      if (allowTraits.length === 0) {
        allowTraits.push(isGoodAct ? "+Nhân Từ" : "+Hung Hãn / Ác");
      }
      const forbidTrait = isGoodAct ? "-Nhân Từ" : "+Nhân Từ";
      return `✅ Đồng ý: ${allowTraits.slice(0, 2).join(", ")} · ❌ Cấm: ${forbidTrait} · ⚖ Tùy Sói: +Tự Chủ`;
    }

    checkArchetypeAwakening(particles = null, sfx = null) {
      const arch = this.getArchetype();
      if (arch.id !== this.activeArchetypeId) {
        const prev = this.activeArchetypeId;
        this.activeArchetypeId = arch.id;
        if (arch.id !== "origin" && prev !== arch.id) {
          this.evolveVfx = { timer: 1.25, maxTime: 1.25, isEvil: arch.id === "tyrant" || this.isEvil() };
          this.playActionAnim("wolf_roar_howl", 0.9);
          if (sfx) sfx.growUp();
          if (particles) {
            particles.spawnRing(this.x, this.y - 20, 155, arch.color);
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 26,
              `✨ THỨC TỈNH HÌNH THÁI: ${arch.icon} ${arch.name.toUpperCase()}!`,
              arch.color,
              25
            );
          }
          this.pushLog(`✨ Thức tỉnh Hình Thái ${arch.icon} ${arch.name}: ${arch.passiveShort}`);
        }
      }
      return arch;
    }

    getPersonalityTitle() {
      const arch = this.getArchetype();
      return `${arch.icon} ${arch.name}`;
    }

    /** Kiểm tra cơ hội Đột Biến x2 (Thần Thú Tự Do có tỷ lệ tối thiểu 30%!) */
    isMutationSpark() {
      const arch = this.getArchetype();
      const baseChance = this.creativity >= 30 ? this.creativity / 135 : 0;
      const chance = arch.id === "free_spirit" ? Math.max(0.30, baseChance + 0.14) : baseChance;
      return Math.random() < chance;
    }

    /** Xung Nội Tại Đảo của 5 Hình Thái Tính Cách (kích hoạt mỗi ~1.6s khi Sói còn tỉnh táo) */
    applyArchetypeAura(dt, ctxObj = {}) {
      this.archetypeAuraTimer = (this.archetypeAuraTimer || 0) - dt;
      if (this.archetypeAuraTimer > 0) return;
      this.archetypeAuraTimer = 1.6;

      const arch = this.checkArchetypeAwakening(ctxObj.particles, ctxObj.sfx);
      if (arch.id === "origin") return;

      const { village, villagers = [], particles } = ctxObj;

      if (arch.id === "guardian") {
        // 🛡 Hộ Vệ Nhân Từ: Tự sửa nhẹ công trình & cổ vũ dân gần Sói (+25% tốc độ)
        let blessed = false;
        for (const v of villagers) {
          if (v.alive && !v.isChild && Math.hypot(v.x - this.x, v.y - this.y) <= 220) {
            v.applyWorkBoost("cheer", 3.2);
            blessed = true;
          }
        }
        if (village && village.buildings) {
          for (const b of village.buildings) {
            if (b.alive && b.built && b.hp < b.maxHp && Math.hypot(b.x - this.x, b.y - this.y) <= 240) {
              b.hp = Math.min(b.maxHp, b.hp + 6);
              blessed = true;
            }
          }
        }
        if (blessed && particles && Math.random() < 0.45) {
          particles.spawnHeart(this.x + (Math.random() - 0.5) * 44, this.y - this.drawHeight * 0.65);
        }
      } else if (arch.id === "tyrant") {
        // 🔥 Bạo Chúa Đảo Thần: Uy áp dung nham ép dân gần Sói làm nhanh +45% & dâng thêm Mana sợ hãi
        let fearedCount = 0;
        for (const v of villagers) {
          if (v.alive && !v.isChild && Math.hypot(v.x - this.x, v.y - this.y) <= 230) {
            v.applyWorkBoost("fear", 3.2);
            fearedCount++;
          }
        }
        if (fearedCount > 0 && village) {
          village.addMana(Math.min(3.0, fearedCount * 0.65));
        }
      } else if (arch.id === "mystic") {
        // 🌙 Ẩn Sĩ Huyền Bí: Đền hồi thêm +40% Mana & tự tụ linh khí học phép khi ở gần Đền/Đài
        if (village) {
          village.addMana(1.6);
          const altar = village.altar;
          const nearSacred =
            (altar && Math.hypot(this.x - altar.x, this.y - altar.y) <= 230) ||
            (village.buildings &&
              village.buildings.some((b) => b.alive && b.built && b.type === "shrine" && Math.hypot(this.x - b.x, this.y - b.y) <= 220));
          if (nearSacred) {
            this.addUltCharge(1.2);
            if (this.spellKnowledge.rain > 0 && this.spellKnowledge.rain < 100) {
              this.spellKnowledge.rain = Math.min(100, this.spellKnowledge.rain + 1.5);
            }
            if (this.spellKnowledge.lightning > 0 && this.spellKnowledge.lightning < 100) {
              this.spellKnowledge.lightning = Math.min(100, this.spellKnowledge.lightning + 1.5);
            }
          }
        }
      } else if (arch.id === "free_spirit") {
        // ⚖ Thần Thú Tự Do: Tự tích Cảm hứng Sáng Tạo liên tục để kích hoạt Đột Biến x2
        this.creativity = Math.min(100, this.creativity + 1.1);
      } else if (arch.id === "feral") {
        // ⚔ Chiến Lang Hoang Dã: Tự hồi nhẹ Nộ chiến đấu khi có kẻ địch trên đảo
        if (ctxObj.enemies && ctxObj.enemies.length > 0) {
          this.addUltCharge(2.2);
        }
      }
    }

    addUltCharge(amount) {
      let eff = amount;
      if (eff > 0 && typeof this.getBlessingBonuses === "function") {
        const bl = this.getBlessingBonuses();
        eff *= 1 + (bl.ultHastePct || 0) / 100;
      }
      if (eff > 0 && this._activeChallenge && this._activeChallenge.cooldownMult > 0 && this._activeChallenge.cooldownMult < 1) {
        eff /= this._activeChallenge.cooldownMult;
      }
      if (eff > 0 && this._activeOmen && Number.isFinite(this._activeOmen.ultGainMult)) {
        eff *= this._activeOmen.ultGainMult;
      }
      if (eff > 0 && this._endingBuff && Number.isFinite(this._endingBuff.ultGainMult)) {
        eff *= this._endingBuff.ultGainMult;
      }
      if (eff > 0 && this._boonBuff && Number.isFinite(this._boonBuff.ultGainMult)) {
        eff *= this._boonBuff.ultGainMult;
      }
      this.ultCharge = Math.max(0, Math.min(100, (this.ultCharge || 0) + eff));
    }

    /** 5 Tuyệt Kỹ Chủ Động RIÊNG BIỆT theo từng Hình Thái Tính Cách (khi Nộ / Linh Khí đạt 100%) */
    triggerUltimate(ctxObj = {}) {
      if ((this.ultCharge || 0) < 100) return false;
      const { particles, sfx, village, villagers = [], enemies = [], triggerShake, onWolfCastRain, onWolfCastLightning, onSpawnResource, kraken = null, onKrakenDefeated = null, island = null } = ctxObj;
      this.ultCharge = 0;

      const arch = this.getArchetype();
      const apex = this.getApexBonuses();
      // Thức Tỉnh Lv.8 Cuồng Bạo Thức Tỉnh — Lôi Thần Tốc: bật Tuyệt Kỹ lập tức hồi 0s kỹ năng Lv.7
      if (apex.capstoneThunderHaste) {
        this.lv7SkillCooldown = 0;
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 48, "⚡ LÔI THẦN TỐC: HỒI NGAY LV.7!", "#8ef7ff", 21);
        }
        this.pushLog("⚡ Thức Tỉnh Lôi Thần Tốc: lập tức hoàn tất hồi chiêu kỹ năng Lv.7!");
      }
      const ultMult = 1 + (apex.ultPowerBonusPct || 0) / 100;
      const bossDmgMult = 1 + (apex.bossDmgBonusPct || 0) / 100;

      // 1. ⚔ CHIẾN LANG HOANG DÃ: CUỒNG NỘ CHẤN ĐỊA (210 ST diện rộng + Choáng 1.4s + Buff ATK 20s)
      if (arch.id === "feral") {
        this.playActionAnim("wolf_attack_bite", 1.1, { heavySlam: true });
        this.spawnCastWave("lightning", this.x, this.y);
        this.spawnRoarWaves(true);
        this.nightAtkBuffTimer = 20;
        const feralRadius = Math.round(320 * ultMult);
        const feralDmg = Math.round(210 * ultMult);
        enemies.forEach((en) => {
          if (en.alive && Math.hypot(en.x - this.x, en.y - this.y) <= feralRadius) {
            const ang = Math.atan2(en.y - this.y, en.x - this.x);
            const effDmg = en.kind === "boss" ? Math.round(feralDmg * bossDmgMult) : feralDmg;
            en.takeDamage(effDmg, {
              particles,
              sfx,
              knockVx: Math.cos(ang) * 260,
              knockVy: Math.sin(ang) * 260,
              stunDuration: 1.4,
              source: "wolf",
              village,
              onKilled: ctxObj.onEnemyKilled,
            });
          }
        });
        if (kraken && kraken.alive && kraken.phase === "active" && Math.hypot(kraken.shoreX - this.x, kraken.shoreY - this.y) <= Math.round(380 * ultMult)) {
          kraken.takeDamage(Math.round(feralDmg * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
        }
        if (sfx) sfx.thunder();
        if (triggerShake) triggerShake(14, 0.45);
        if (particles) {
          particles.spawnRing(this.x, this.y - 14, Math.round(290 * ultMult), "#ff9052");
          particles.spawnRing(this.x, this.y - 14, Math.round(185 * ultMult), "#ffe27a");
          particles.spawnText(this.x, this.y - this.drawHeight - 24, "⚔ TUYỆT KỸ: CUỒNG NỘ CHẤN ĐỊA!", "#ff9052", 27);
        }
        this.pushLog(`⚔ Kích hoạt Tuyệt Kỹ: CUỒNG NỘ CHẤN ĐỊA (${feralDmg} ST + Choáng + Buff ATK 20s)!`);
        return true;
      }

      // 2. 🔥 BẠO CHÚA ĐẢO THẦN: THIÊN HỎA TRỪNG PHẠT (165 ST lửa toàn đảo + ép toàn dân chạy nhanh 20s)
      if (arch.id === "tyrant") {
        this.playActionAnim("wolf_roar_howl", 1.15);
        this.spawnCastWave("lightning", this.x, this.y);
        this.spawnRoarWaves(true);
        const tyrantDmg = Math.round(165 * ultMult);
        enemies.forEach((en) => {
          if (en.alive) {
            const ang = Math.atan2(en.y - this.y, en.x - this.x);
            const effDmg = en.kind === "boss" ? Math.round(tyrantDmg * bossDmgMult) : tyrantDmg;
            en.takeDamage(effDmg, {
              particles,
              sfx,
              knockVx: Math.cos(ang) * 180,
              knockVy: Math.sin(ang) * 180,
              stunDuration: 0.8,
              source: "wolf",
              village,
              onKilled: ctxObj.onEnemyKilled,
            });
            if (particles) particles.spawnRing(en.x, en.y - 12, Math.round(82 * ultMult), "#ff4d38");
          }
        });
        if (kraken && kraken.alive && kraken.phase === "active") {
          kraken.takeDamage(Math.round(tyrantDmg * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
        }
        villagers.forEach((v) => {
          if (v.alive && !v.isChild) v.applyWorkBoost("fear", 20.0);
        });
        if (village) village.addMana(20);
        if (sfx) sfx.creatureInferno();
        if (triggerShake) triggerShake(13, 0.45);
        if (particles) {
          particles.spawnRing(this.x, this.y - 14, Math.round(300 * ultMult), "#ff4d38");
          particles.spawnText(this.x, this.y - this.drawHeight - 24, "🔥 TUYỆT KỸ: THIÊN HỎA TRỪNG PHẠT!", "#ff664d", 27);
        }
        this.pushLog(`🔥 Kích hoạt Tuyệt Kỹ: THIÊN HỎA TRỪNG PHẠT (${tyrantDmg} ST toàn đảo + ép dân tăng tốc 20s)!`);
        return true;
      }

      // 3. 🌙 ẨN SĨ HUYỀN BÍ: CỔ NGỮ TINH TÚ (Làm chậm toàn quái + 45 Mana + 3 tia Sét Linh Khí!)
      if (arch.id === "mystic") {
        this.playActionAnim("wolf_attack_lightning", 1.25);
        this.spawnCastWave("rain", this.x, this.y);
        if (village) village.addMana(45);
        const mysticDmg = Math.round(130 * ultMult);
        const aliveEnemies = enemies.filter((e) => e.alive);
        aliveEnemies.forEach((en) => {
          en.speed = Math.max(20, (en.speed || 48) * 0.55);
          en.stunTimer = Math.max(en.stunTimer || 0, 1.5);
          if (particles) particles.spawnRing(en.x, en.y - 10, Math.round(74 * ultMult), "#c59eff");
        });
        // 3 tia Sét Linh Khí tự tìm mục tiêu (hoặc đánh Kraken / hồi 35% HP + 12 Kim Cương nếu đảo đang yên bình)
        if (aliveEnemies.length > 0) {
          for (let i = 0; i < 3; i++) {
            const target = aliveEnemies[i % aliveEnemies.length];
            if (target && target.alive) {
              this.spawnSpellBeam("lightning", target.x, target.y, this.isEvil());
              const effDmg = target.kind === "boss" ? Math.round(mysticDmg * bossDmgMult) : mysticDmg;
              target.takeDamage(effDmg, {
                particles,
                sfx: i === 0 ? sfx : null,
                knockVx: 0,
                knockVy: -80,
                stunDuration: 1.0,
                source: "wolf",
                village,
                onKilled: ctxObj.onEnemyKilled,
              });
              if (onWolfCastLightning) onWolfCastLightning(target.x, target.y);
            }
          }
        } else if (kraken && kraken.alive && kraken.phase === "active") {
          this.spawnSpellBeam("lightning", kraken.waterX, kraken.waterY, this.isEvil());
          kraken.takeDamage(Math.round(mysticDmg * 2 * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
        } else {
          this.spawnSpellBeam("rain", this.x, this.y, this.isEvil());
          this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.35));
          if (this.equipment) this.equipment.essence += 12;
        }
        if (sfx) sfx.creatureBless();
        if (triggerShake) triggerShake(8, 0.32);
        if (particles) {
          particles.spawnRing(this.x, this.y - 16, Math.round(250 * ultMult), "#c59eff");
          particles.spawnText(this.x, this.y - this.drawHeight - 24, "🌙 TUYỆT KỸ: CỔ NGỮ TINH TÚ (+45M)!", "#d5b8ff", 27);
        }
        this.pushLog("🌙 Kích hoạt Tuyệt Kỹ: CỔ NGỮ TINH TÚ (Làm chậm quái + 45 Mana + 3 Sét Linh Khí)!");
        return true;
      }

      // 4. ⚖ THẦN THÚ TỰ DO: LINH HỒN TỰ DO (Bùng nổ 2 kỳ tích ngẫu nhiên cực mạnh!)
      if (arch.id === "free_spirit") {
        this.playActionAnim("wolf_cast_rain", 1.25);
        this.spawnSpellBeam("rain", this.x, this.y, this.isEvil());
        this.spawnRoarWaves(false);
        this.creativity = Math.min(100, this.creativity + 20);
        const effects = ["rain_bloom", "thunder_volley", "full_restore", "treasure_burst"];
        const chosen = [];
        while (chosen.length < 2) {
          const pick = effects[Math.floor(Math.random() * effects.length)];
          if (!chosen.includes(pick)) chosen.push(pick);
        }
        const desc = [];
        const freeDmg = Math.round(145 * ultMult);
        for (const eff of chosen) {
          if (eff === "rain_bloom") {
            if (onWolfCastRain) onWolfCastRain(this.x, this.y);
            if (onSpawnResource) {
              onSpawnResource("grain", this.x + 48, this.y + 12, true);
              onSpawnResource("tree", this.x - 52, this.y + 10, true);
            }
            if (village) village.addGrain(35);
            desc.push("Mưa Sinh Sôi (+35 Lúa)");
          } else if (eff === "thunder_volley") {
            const alive = enemies.filter((e) => e.alive);
            if (alive.length > 0) {
              alive.slice(0, 3).forEach((en) => {
                this.spawnSpellBeam("lightning", en.x, en.y, this.isEvil());
                const effDmg = en.kind === "boss" ? Math.round(freeDmg * bossDmgMult) : freeDmg;
                en.takeDamage(effDmg, { particles, sfx, source: "wolf", village, onKilled: ctxObj.onEnemyKilled });
                if (onWolfCastLightning) onWolfCastLightning(en.x, en.y);
              });
            } else if (kraken && kraken.alive && kraken.phase === "active") {
              this.spawnSpellBeam("lightning", kraken.waterX, kraken.waterY, this.isEvil());
              kraken.takeDamage(Math.round(freeDmg * 1.5 * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
            } else if (onWolfCastLightning) {
              this.spawnSpellBeam("lightning", this.x + this.facing * 120, this.y, this.isEvil());
              onWolfCastLightning(this.x + this.facing * 120, this.y);
            }
            desc.push("Loạt Sét Tự Do");
          } else if (eff === "full_restore") {
            this.hp = this.maxHp;
            this.energy = 100;
            this.mood = 100;
            if (village) village.addMana(30);
            desc.push("Hồi Toàn Lực + 30M");
          } else {
            if (this.equipment) this.equipment.essence += 22;
            if (village) {
              village.addWood(30);
              village.addStone(20);
            }
            desc.push("Kho Báu (+22💎·30G·20Đ)");
          }
        }
        if (sfx) sfx.growUp();
        if (triggerShake) triggerShake(9, 0.35);
        if (particles) {
          particles.spawnRing(this.x, this.y - 16, Math.round(240 * ultMult), "#ffe27a");
          particles.spawnText(this.x, this.y - this.drawHeight - 24, `⚖ LINH HỒN TỰ DO: ${desc.join(" + ")}!`, "#ffe27a", 24);
        }
        this.pushLog(`⚖ Kích hoạt Tuyệt Kỹ: LINH HỒN TỰ DO (${desc.join(" + ")})!`);
        return true;
      }

      // 5. 🛡 HỘ VỆ NHÂN TỪ (hoặc Khởi Nguyên): THÁNH QUANG HỘ ĐẢO
      this.playActionAnim("wolf_cast_rain", 1.3);
      this.spawnCastWave("rain", this.x, this.y);
      this.spawnSpellBeam("rain", this.x, this.y, this.isEvil());
      this.spawnRoarWaves(this.isEvil());
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.5));
      this.energy = Math.min(100, this.energy + 30);
      this.tauntShieldTimer = 10;
      if (village) {
        village.addMana(25);
        village.buildings.forEach((b) => {
          if (b.alive && b.built) b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.45));
        });
      }
      const guardDmg = Math.round(95 * ultMult);
      enemies.forEach((en) => {
        if (en.alive) {
          const ang = Math.atan2(en.y - this.y, en.x - this.x);
          const effDmg = en.kind === "boss" ? Math.round(guardDmg * bossDmgMult) : guardDmg;
          en.takeDamage(effDmg, {
            particles,
            sfx,
            knockVx: Math.cos(ang) * 210,
            knockVy: Math.sin(ang) * 210,
            stunDuration: 1.0,
            source: "wolf",
            village,
            onKilled: ctxObj.onEnemyKilled,
          });
        }
      });
      if (kraken && kraken.alive && kraken.phase === "active") {
        kraken.takeDamage(Math.round(guardDmg * bossDmgMult), { source: "wolf", creature: this, particles, sfx, island, onKrakenDefeated });
      }
      if (sfx) sfx.growUp();
      if (triggerShake) triggerShake(8, 0.35);
      if (particles) {
        particles.spawnRing(this.x, this.y - 16, Math.round(240 * ultMult), "#7df5b8");
        particles.spawnRing(this.x, this.y - 16, Math.round(160 * ultMult), "#ffe27a");
        particles.spawnText(this.x, this.y - this.drawHeight - 24, "🛡 TUYỆT KỸ: THÁNH QUANG HỘ ĐẢO!", "#7df5b8", 27);
      }
      this.pushLog("🛡 Kích hoạt Tuyệt Kỹ: THÁNH QUANG HỘ ĐẢO (Hồi HP Sói & Làng, Khiên Thánh 10s)!");
      return true;
    }

    /** Học qua quan sát (Imitation Learning): thấy hành động của người chơi */
    observePlayerAction(kind, particles) {
      if (this.aiState === "SLEEPING" || this.waveCombatLock || this.aiState === "COMBAT") return;

      if (kind === "rain") {
        this.weights.EAT_GRAIN = Math.min(3.0, Number((this.weights.EAT_GRAIN + 0.12).toFixed(2)));
        this.weights.HELP_VILLAGE = Math.min(3.0, Number((this.weights.HELP_VILLAGE + 0.12).toFixed(2)));
        this.currentThought = "Quan sát Phép Mưa... học cách giúp làng!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 14, "Quan sát: Thiện!", "#8ef7c8", 22);
        }
        this.pushLog("Quan sát Phép Mưa -> tăng xu hướng giúp làng.");
      } else if (kind === "lightning" || kind === "sea_drop") {
        this.weights.SMASH_BUILDING = Math.min(3.0, Number((this.weights.SMASH_BUILDING + 0.16).toFixed(2)));
        this.weights.TERRORIZE_VILLAGERS = Math.min(3.0, Number((this.weights.TERRORIZE_VILLAGERS + 0.16).toFixed(2)));
        this.currentThought = "Quan sát sự hủy diệt... bản năng hung dữ trỗi dậy!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 14, "Quan sát: Hung dữ!", "#ff8e6e", 22);
        }
        this.pushLog("Quan sát phép Sét/ném dân -> tăng xu hướng phá phách.");
      }
    }

    /**
     * Học phép bằng cách nhìn Thần làm mẫu (Observational Learning — Black & White 1):
     * Khi người chơi thi triển Mưa/Sét trong tầm nhìn 280px quanh Sói (hoặc đang dắt dây):
     * - Sói tạm dừng việc, quay đầu nhìn về vị trí phép, hiện bong bóng 💡 + thanh tiến độ +34%
     * - Xem 3 lần đạt 100% -> chúc mừng 8-bit & ghi log "Sói Thần đã học được phép [Tên phép]!"
     */
    /** Tăng tiến độ học phép Sét (từ quan sát phép Thần, chí mạng chiến đấu, hoặc tung kỹ năng Lv.7) */
    gainLightningKnowledge(amount = 4, particles = null, sfx = null) {
      if (!this.spellKnowledge) this.spellKnowledge = { rain: 0, lightning: 0 };
      const prev = this.spellKnowledge.lightning || 0;
      if (prev >= 100) return false;
      const next = Math.min(100, prev + Math.max(1, Math.round(amount)));
      this.spellKnowledge.lightning = next;
      const justMastered = prev < 100 && next >= 100;
      if (justMastered) {
        this.spellCooldown = Math.min(this.spellCooldown || 5.0, 4.0);
        if (sfx) sfx.victory();
        if (particles) {
          particles.spawnRing(this.x, this.y - 22, Math.round(this.drawHeight * 0.78), "#ffe27a");
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 20,
            "💡 ĐÃ HỌC THUỘC PHÉP SÉT ĐÁNH! (100%)",
            "#ffe27a",
            26
          );
        }
        this.pushLog("⚡ Sói Thần đã thành thạo phép Sét Đánh (100%) — sẵn sàng giáng Thiên Lôi trong giao chiến!");
      }
      return justMastered;
    }

    /**
     * Chọn phép chủ động tối ưu trong chiến đấu:
     * 1) Chỉ niệm Mưa Thánh hồi máu khi HP Sói < 60% (không spam Mưa khi đầy máu!).
     * 2) Khi có >= 2 quái hoặc có Boss/Kraken (hoặc Sói Ác/Thần Ấn/Ẩn Sĩ) và đã học thuộc Sét (100%):
     *    ưu tiên giáng Thiên Lôi vào tâm cụm quái dày đặc nhất!
     */
    chooseCombatDirectSpell(activeEnemies = [], kraken = null) {
      if (!Array.isArray(activeEnemies) || activeEnemies.length === 0) return null;
      if (
        this.spellKnowledge.rain >= 100 &&
        !this.isActionForbidden("CAST_RAIN") &&
        this.hp < this.maxHp * 0.6
      ) {
        return { spell: "rain", target: null };
      }

      const hasCrest = Boolean(this.equipment && this.equipment.equipped && this.equipment.equipped.crest);
      const arch = this.getArchetype();
      const hasBoss =
        activeEnemies.some(
          (e) => e && e.alive && (e.kind === "boss" || (typeof e.isBossLike === "function" && e.isBossLike()))
        ) || Boolean(kraken && kraken.alive && kraken.phase === "active");

      if (
        this.spellKnowledge.lightning >= 100 &&
        !this.isActionForbidden("CAST_LIGHTNING") &&
        (activeEnemies.length >= 2 || hasBoss || this.isEvil() || hasCrest || arch.id === "mystic")
      ) {
        let bestTarget = activeEnemies[0];
        let bestScore = -Infinity;
        for (const e of activeEnemies) {
          if (!e || !e.alive) continue;
          let clusterCount = 0;
          for (const other of activeEnemies) {
            if (other && other.alive && Math.hypot(other.x - e.x, other.y - e.y) <= 125) {
              clusterCount++;
            }
          }
          const isBoss = e.kind === "boss" || (typeof e.isBossLike === "function" && e.isBossLike());
          const dist = Math.hypot(e.x - this.x, e.y - this.y);
          const score = clusterCount * 100 + (isBoss ? 50 : 0) - dist * 0.05;
          if (score > bestScore) {
            bestScore = score;
            bestTarget = e;
          }
        }
        return { spell: "lightning", target: bestTarget };
      }
      return null;
    }

    observePlayerSpell(spellKey, sx, sy, ctxObj = {}) {
      if (this.isStunned()) return false;
      if (spellKey !== "rain" && spellKey !== "lightning" && spellKey !== "shield") return false;
      const { particles, sfx, isLeashed = false, hittingEnemy = false, village = null } = ctxObj || {};
      const omenLearnMult =
        this._activeOmen && Number.isFinite(this._activeOmen.spellLearnMult) ? this._activeOmen.spellLearnMult : 1;
      const dtb = this.getDivineTraitBonuses();
      const traitLearnMult = 1 + (dtb.learnSpeedPct || 0) / 100;
      const learnMult =
        (village && typeof village.getSchoolSpellLearnMult === "function"
          ? village.getSchoolSpellLearnMult()
          : 1) *
        omenLearnMult *
        traitLearnMult;

      const dist = Math.hypot(sx - this.x, sy - this.y);
      const maxObserveDist = learnMult > 1.05 ? 360 : 290;
      if (dist > maxObserveDist && !isLeashed) {
        if (spellKey === "lightning" && (this.spellKnowledge.lightning || 0) < 100) {
          const farGain = Math.round(12 * learnMult);
          const mastered = this.gainLightningKnowledge(farGain, particles, sfx);
          if (!mastered && particles) {
            particles.spawnText(
              this.x,
              this.y - this.drawHeight - 16,
              `⚡ Cảm ứng Thiên Lôi: +${farGain}% (${this.spellKnowledge.lightning}%)`,
              "#ffd257",
              20
            );
          }
          return true;
        }
        return false;
      }

      const inCombatLock = Boolean(this.waveCombatLock || this.aiState === "COMBAT");
      this.shapingInteractions = (this.shapingInteractions || 0) + 1;

      // Chỉ đánh thức / quay đầu / tạm dừng quan sát khi KHÔNG đang trong đợt chiến đấu!
      if (!inCombatLock) {
        if (this.aiState === "SLEEPING") this.aiState = "IDLE";
        this.isMoving = false;
        this.observeSpellTimer = 2.1;
        this.updateDirection(sx - this.x, sy - this.y);
      }

      if (!this.spellKnowledge) this.spellKnowledge = { rain: 0, lightning: 0, shield: 0 };
      const prev = this.spellKnowledge[spellKey] || 0;
      const stepGain = Math.max(12, Math.round(34 * learnMult));
      const next = Math.min(100, prev + stepGain);
      const gained = next - prev;
      this.spellKnowledge[spellKey] = next;
      const justMastered = prev < 100 && next >= 100;
      const spellName = SPELL_NAMES[spellKey] || spellKey;
      if (justMastered) {
        this.tryAutoUnlockDivineTrait({ village, particles, sfx });
      }

      if (!inCombatLock) {
        this.spellLearnBubble = {
          spellKey,
          timer: justMastered ? 3.4 : 2.6,
          maxTime: justMastered ? 3.4 : 2.6,
          gained: gained > 0 ? gained : 0,
          pct: next,
          mastered: justMastered,
        };
      }

      if (justMastered) {
        if (!inCombatLock) {
          this.happyTimer = 0.9;
          this.playActionAnim(spellKey === "rain" ? "wolf_cast_rain" : "wolf_attack_lightning", 0.95);
          this.currentThought = `💡 Tuyệt vời! Mình đã học thuộc phép ${spellName}!`;
          if (sfx) sfx.victory();
        }
        this.spellCooldown = Math.min(this.spellCooldown || 5.0, 4.0);
        if (particles) {
          particles.spawnRing(this.x, this.y - 22, Math.round(this.drawHeight * 0.78), spellKey === "rain" ? "#7cf5ff" : "#ffe27a");
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 20,
            `💡 ĐÃ HỌC THUỘC PHÉP ${spellName.toUpperCase()}! (100%)`,
            spellKey === "rain" ? "#7cf5ff" : "#ffe27a",
            26
          );
        }
        this.pushLog(`Sói Thần đã học được phép ${spellName}!`);
      } else if (gained > 0) {
        if (!inCombatLock) {
          this.currentThought = `💡 Đang nhìn Thần làm mẫu phép ${spellName} (${next}%)...`;
          if (sfx) sfx.learn(true);
        }
        if (particles) {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 16,
            `💡 Học phép ${spellName}: +${gained}% (${next}%)`,
            spellKey === "rain" ? "#8ef7ff" : "#ffd257",
            22
          );
        }
        this.pushLog(`Quan sát phép ${spellName}: +${gained}% (${next}%).`);
      } else if (!inCombatLock) {
        this.currentThought = `Mình đã thành thạo phép ${spellName} rồi!`;
      }

      if (spellKey === "rain") {
        this.weights.EAT_GRAIN = Math.min(3.0, Number((this.weights.EAT_GRAIN + 0.08).toFixed(2)));
        this.weights.HELP_VILLAGE = Math.min(3.0, Number((this.weights.HELP_VILLAGE + 0.08).toFixed(2)));
      } else if (spellKey === "shield") {
        this.weights.CAST_SHIELD = Math.min(3.0, Number(((this.weights.CAST_SHIELD || 1.0) + 0.14).toFixed(2)));
        this.weights.DEFEND_VILLAGE = Math.min(3.0, Number((this.weights.DEFEND_VILLAGE + 0.1).toFixed(2)));
        this.weights.HELP_VILLAGE = Math.min(3.0, Number((this.weights.HELP_VILLAGE + 0.08).toFixed(2)));
      } else if (hittingEnemy) {
        this.weights.DEFEND_VILLAGE = Math.min(3.0, Number((this.weights.DEFEND_VILLAGE + 0.1).toFixed(2)));
      } else {
        this.weights.SMASH_BUILDING = Math.min(3.0, Number((this.weights.SMASH_BUILDING + 0.1).toFixed(2)));
        this.weights.TERRORIZE_VILLAGERS = Math.min(3.0, Number((this.weights.TERRORIZE_VILLAGERS + 0.1).toFixed(2)));
      }
      return true;
    }

    /** Cập nhật hướng cử động kèm trễ (hysteresis) và khóa trục 0.20s tránh giật hướng khi đi chéo */
    updateDirection(dx, dy = 0) {
      let nextDir = this.moveDir;
      let nextFacing = this.facing;
      if (global.WolfAnimCore && typeof global.WolfAnimCore.resolveDirectionWithHysteresis === "function") {
        const res = global.WolfAnimCore.resolveDirectionWithHysteresis(dx, dy, this.moveDir, this.facing);
        nextDir = res.moveDir;
        nextFacing = res.facing;
      } else {
        const adx = Math.abs(dx);
        const ady = Math.abs(dy);
        if (ady < 4 && adx < 4) return;
        if (adx > 3 && (ady <= adx * 1.45 || adx > 16)) {
          if (dx > 0) nextFacing = 1;
          else if (dx < 0) nextFacing = -1;
        }
        const wasVertical = this.moveDir === "up" || this.moveDir === "down";
        const threshold = wasVertical ? 0.72 : 1.38;
        if (ady > 5 && ady > adx * threshold) {
          nextDir = dy > 0 ? "down" : "up";
        } else if (adx > 3) {
          nextDir = nextFacing === -1 ? "left" : "right";
        }
      }

      if (nextDir !== this.moveDir) {
        const prevVert = this.moveDir === "up" || this.moveDir === "down";
        const nextVert = nextDir === "up" || nextDir === "down";
        if (prevVert !== nextVert) {
          if ((this._dirLockTimer || 0) > 0) {
            return;
          }
          this._dirLockTimer = 0.2;
        }
      }
      this.moveDir = nextDir;
      this.facing = nextFacing;
    }

    /** Kích hoạt chuỗi hoạt ảnh hành động (tự động khớp 4 hoặc 8 khung hình + đường cong tốc độ uy lực) */
    playActionAnim(key, duration = 0.62, opts = {}) {
      // Bảo vệ tuyệt đối: trong lúc chiến đấu, KHÔNG cho hoạt ảnh sinh hoạt/ăn mừng/ngáp ghi đè đòn đánh!
      const isNonCombatAnim =
        key === "wolf_happy_pet" ||
        key === "wolf_hurt_shame" ||
        key === "wolf_yawn_stretch" ||
        key === "wolf_eat" ||
        key === "wolf_sleep";
      if (isNonCombatAnim && (this.waveCombatLock || this.aiState === "COMBAT" || this.pendingStrike || this.pendingSpell)) {
        return this.actionAnim;
      }

      const heavySlam = false;
      this.actionAnim = { key, timer: 0, duration, heavySlam };
      return this.actionAnim;
    }

    /** Thực thi sát thương, knockback, Hit-Stop & VFX đúng khoảnh khắc Frame Va Chạm (Impact Frame) */
    resolvePendingStrike(ctxObj = {}) {
      const st = this.pendingStrike;
      if (!st) return;
      this.pendingStrike = null;
      if (this.isStunned()) return;

      const {
        island,
        enemies = [],
        village,
        particles,
        sfx,
        triggerShake,
        onEnemyKilled,
      } = ctxObj;

      if (st.kind === "smash") {
        const b = st.target;
        if (b && b.alive) {
          const ang = Math.atan2(b.y - this.y, b.x - this.x);
          this.updateDirection(b.x - this.x, b.y - this.y);
          this.spawnClawSlash(b.x, b.y, ang, this.isEvil(), st.isHeavySlam, particles);
          if (typeof b.takeDamage === "function") {
            b.takeDamage(55, particles, sfx);
          } else {
            b.alive = false;
          }
          this.addGrowth(1.0, particles, sfx);
          this.shiftAlignment(-14, particles, sfx);
          if (sfx) sfx.slap();
          if (triggerShake) triggerShake(st.isHeavySlam ? 13 : 11, 0.3);
          if (particles) {
            particles.spawnText(b.x, b.y - 68, "SÓI HÚC PHÁ!", "#ff5c42", 26);
          }
          this.openLearningWindow("SMASH_BUILDING");
          this.pushLog(`Húc phá ${b.name || "mục tiêu"} (-14 Thiện).`);
        }
        if (st.isHeavySlam) {
          this.stepSquash = -0.095;
          this.spawnCastWave("lightning", this.x + this.facing * 26, this.y);
        }
        return;
      }

      if (st.kind === "combat") {
        const activeEnemies = enemies.filter(
          (e) =>
            e.alive &&
            !e.isHeld &&
            !e.isAirborne &&
            (!island || island.isOnLand(e.x, e.y) || (e.isFlying && Math.hypot(e.x - this.x, e.y - this.y) <= 220))
        );
        let target = st.target;
        const maxImpactReach = (st.reach || 70) + 85;
        if (!target || !target.alive || Math.hypot(target.x - this.x, target.y - this.y) > maxImpactReach) {
          const nearby = activeEnemies.filter((e) => Math.hypot(e.x - this.x, e.y - this.y) <= maxImpactReach);
          target = nearby.length > 0 ? this.findNearest(nearby) : null;
        }

        const evil = this.isEvil();
        const arch = this.getArchetype();
        const eq = this.equipStats || {};

        if (!target) {
          // Vẫn tạo chấn động mặt đất nếu đòn Heavy Slam hạ xuống ngay sau khi mục tiêu vừa bị hạ
          if (st.isHeavySlam) {
            this.stepSquash = -0.09;
            if (sfx) sfx.heavyStep(true);
            if (triggerShake) triggerShake(6, 0.16);
            if (particles) {
              particles.spawnRing(this.x + this.facing * 24, this.y - 4, 110, evil ? "#ff7a38" : "#8ef7ff");
            }
          }
          return;
        }

        this.updateDirection(target.x - this.x, target.y - this.y);
        this.combatHitCount = (this.combatHitCount || 0) + 1;
        const isWarWave = Boolean(eq.hasWarWolf4 && this.combatHitCount % 3 === 0);
        const feralCrit = arch.id === "feral" ? 15 : 0;
        const freeSpark = arch.id === "free_spirit" && this.isMutationSpark();
        const totalCritPct = (this.creativity >= 30 ? (this.creativity / 150) * 100 : 0) + (eq.critChance || 0) + feralCrit;
        const isCrit = freeSpark || Math.random() * 100 < totalCritPct;
        const slamBonusMult = st.isHeavySlam ? 1.18 : 1.0;
        const isRivalDuel = Boolean(target.isRivalBeast);
        if (isRivalDuel) {
          this.addUltCharge(6);
          if (particles) {
            const rivalMeta = global.BW2 && global.BW2.RIVAL_BEAST_META ? global.BW2.RIVAL_BEAST_META[target.kind] : null;
            particles.spawnRing(
              (this.x + target.x) * 0.5,
              (this.y + target.y) * 0.5 - 32,
              74,
              rivalMeta ? rivalMeta.color : "#8cf4ff"
            );
          }
        }
        const apexHit = this.getApexBonuses();
        const isBossTarget = target.kind === "boss" || Boolean(target.isRivalBeast);
        const bossHitMult = isBossTarget ? 1 + (apexHit.bossDmgBonusPct || 0) / 100 : 1;
        const shredPct = apexHit.endlessHpShredPct || 0;
        const targetShredDmg =
          shredPct > 0 && target.maxHp > 0
            ? Math.round(target.maxHp * (shredPct / (isBossTarget ? 200 : 100)))
            : 0;
        const dmg =
          Math.round(
            (isCrit ? this.atk * ((freeSpark ? 1.85 : 1.55) + (eq.critDmgMultBonus || 0)) : this.atk) *
              slamBonusMult *
              (isRivalDuel ? 1.12 : 1.0) *
              bossHitMult
          ) + targetShredDmg;
        const ang = Math.atan2(target.y - this.y, target.x - this.x);
        const hasHeavyKnock = eq.affixes && eq.affixes.has("heavy_knock");
        const knockForce = (evil ? 120 : 240) * (hasHeavyKnock ? 1.4 : 1.0) * (st.isHeavySlam ? 1.25 : 1.0);
        const killed = target.takeDamage(dmg, {
          particles,
          sfx,
          knockVx: Math.cos(ang) * knockForce,
          knockVy: Math.sin(ang) * knockForce,
          stunDuration:
            (hasHeavyKnock && Math.random() < 0.25) || st.isHeavySlam ? (st.isHeavySlam ? 0.55 : 0.9) : 0,
          source: "wolf",
          village,
          creature: this,
          attacker: this,
          island,
          onKilled: onEnemyKilled,
        });
        if (target.alive) {
          this.applyDragonSlayerBonus(target, false, { particles, sfx, village, onEnemyKilled });
        }
        if (isCrit && typeof this.gainLightningKnowledge === "function") {
          this.gainLightningKnowledge(4, particles, sfx);
        }
        if (killed) {
          this.shiftAlignment(+2, particles, null);
          this.onWolfKillEnemy(target, { enemies: activeEnemies, village, particles, sfx, onEnemyKilled });
        }

        // Đột biến Thiên Ý: Cốt Cách Lôi Thần (18% giật sét nhỏ kèm choáng nhẹ, cộng hưởng mạnh với địch Ướt)
        if (target.alive && this.hasWildMutation("storm_born") && Math.random() < 0.18) {
          const shockDmg = Math.max(8, Math.round(this.atk * 0.45));
          target.takeDamage(shockDmg, {
            particles,
            sfx,
            stunDuration: 0.35,
            source: "lightning",
            isLightning: true,
            village,
            creature: this,
            attacker: this,
            island,
            onKilled: onEnemyKilled,
          });
          if (particles) {
            if (typeof particles.spawnRing === "function") {
              particles.spawnRing(target.x, target.y - 16, 62, "#7ef2ff");
            }
            if (typeof particles.spawnText === "function") {
              particles.spawnText(target.x, target.y - 34, "⚡ LÔI CỐT!", "#7ef2ff", 18);
            }
          }
        }

        // Thiên Thời: Dấu Ấn Sao Băng — 12% gọi tia sao rơi gây sát thương diện hẹp quanh mục tiêu (tối đa 3 địch)
        if (
          this._activeOmen &&
          this._activeOmen.id === "starfall_omen" &&
          Math.random() < (this._activeOmen.starfallChance || 0.12)
        ) {
          const starRad = this._activeOmen.starfallRadius || 95;
          const starDmg = Math.max(8, Math.round(this.atk * (this._activeOmen.starfallDmgRatio || 0.38)));
          const splashTargets = activeEnemies
            .filter((e) => e && e.alive && Math.hypot(e.x - target.x, e.y - target.y) <= starRad)
            .slice(0, 3);
          for (const stEn of splashTargets) {
            stEn.takeDamage(starDmg, {
              particles,
              sfx,
              source: "wolf",
              village,
              creature: this,
              attacker: this,
              island,
              onKilled: onEnemyKilled,
            });
          }
          if (particles) {
            if (typeof particles.spawnRing === "function") {
              particles.spawnRing(target.x, target.y - 14, starRad, "#ffe27a");
            }
            if (typeof particles.spawnText === "function") {
              particles.spawnText(target.x, target.y - 44, "🌠 SAO RƠI!", "#ffe27a", 18);
            }
          }
        }

        // Nhánh Thánh Đảo & Đột biến Bản Năng Hộ Đàn: đòn cận chiến phát hào quang hồi sức cho Dân Quân quanh Sói (hồi chiêu 1.5s)
        const hitDoctrine = this.getAlignmentDoctrine();
        const hasPackSentinel = this.hasWildMutation("pack_sentinel");
        if ((hitDoctrine.id === "good" || hasPackSentinel) && (this.holyAuraHealCd || 0) <= 0) {
          const militiaPool = Array.isArray(ctxObj.militia)
            ? ctxObj.militia
            : Array.isArray(this._activeMilitia)
              ? this._activeMilitia
              : [];
          const auraRadius = hasPackSentinel ? 220 : 180;
          const auraHealPct =
            (hitDoctrine.id === "good" ? hitDoctrine.allyHealPct || 4 : 0) +
            (hasPackSentinel ? (hitDoctrine.id === "good" ? 2 : 3.5) : 0);
          const nearMilitia = militiaPool.filter(
            (m) => m && m.alive && Math.hypot(m.x - this.x, m.y - this.y) <= auraRadius
          );
          if (nearMilitia.length > 0) {
            for (const m of nearMilitia) {
              const healAmt = Math.max(1, Math.round((m.maxHp || 100) * (auraHealPct / 100)));
              m.hp = Math.min(m.maxHp, (m.hp || 0) + healAmt);
            }
            this.holyAuraHealCd = 1.5;
            if (particles && typeof particles.spawnRing === "function") {
              particles.spawnRing(this.x, this.y - 10, auraRadius, hitDoctrine.id === "good" ? "#fff2a6" : "#8ef7c8");
            }
          }
        }

        const blOnHit = this.getBlessingBonuses();
        // Khiên Liên Kích (combo_barrier): mỗi đòn đánh thứ 5 tạo khiên 8%/13%/18% MaxHP trong 4s
        if ((blOnHit.comboBarrierPct || 0) > 0 && this.combatHitCount % 5 === 0) {
          const barrierAmt = Math.max(12, Math.round(this.maxHp * (blOnHit.comboBarrierPct / 100)));
          this.comboShieldHp = Math.max(this.comboShieldHp || 0, barrierAmt);
          this.comboShieldMaxHp = Math.max(this.comboShieldMaxHp || 0, this.comboShieldHp);
          this.comboShieldTimer = blOnHit.comboBarrierDuration || 4.0;
          if (particles) {
            particles.spawnRing(this.x, this.y - 14, 96, "#66f2ff");
            particles.spawnText(this.x, this.y - this.drawHeight - 18, `💠 KHIÊN +${barrierAmt}`, "#66f2ff", 19);
          }
        }
        if (target.alive && blOnHit.frostSlowPct > 0) {
          target.frostSlowTimer = Math.max(target.frostSlowTimer || 0, blOnHit.frostSlowDuration || 2.5);
          target.frostSlowPct = Math.max(target.frostSlowPct || 0, blOnHit.frostSlowPct);
        }
        if (target.alive && blOnHit.burnPctPerSec > 0) {
          target.burnTimer = Math.max(target.burnTimer || 0, blOnHit.burnDuration || 3.0);
          target.burnPctPerSec = Math.max(target.burnPctPerSec || 0, blOnHit.burnPctPerSec);
          target.burnVillage = village;
          if (!Number.isFinite(target._burnTickTimer) || target._burnTickTimer <= 0) {
            target._burnTickTimer = 0.5;
          }
        }

        const totalLifesteal = (eq.lifestealPct || 0) + (arch.id === "feral" ? 10 : 0) + (evil ? 6 : 0);
        if (totalLifesteal > 0) {
          this.heal(Math.max(2, Math.round(dmg * (totalLifesteal / 100))), particles);
        }
        if (isWarWave) {
          this.heal(Math.max(4, Math.round(this.maxHp * 0.04)), particles);
        }

        const isHeavyHit = isCrit || isWarWave || st.isHeavySlam || (killed && target.kind === "boss");
        this.spawnClawSlash(target.x, target.y, ang, evil, isHeavyHit, particles);
        this.pushSlashArc(target.x, target.y, ang, isCrit);

        if (st.isHeavySlam) {
          this.stepSquash = -0.105;
          if (sfx) sfx.heavyStep(true);
          if (triggerShake) triggerShake(killed && target.kind === "boss" ? 14 : 9, 0.24);
          if (particles) {
            particles.spawnRing(target.x, target.y - 6, 138, evil ? "#ff7a38" : "#8ef7ff");
          }
        }

        if (isHeavyHit) {
          this.finisherVfx = {
            timer: 0.44,
            maxTime: 0.44,
            x: target.x,
            y: target.y - 24,
            facing: this.facing,
            isEvil: evil,
          };
          if (triggerShake) triggerShake(killed && target.kind === "boss" ? 14 : 8, 0.25);
          if (particles) {
            particles.spawnText(
              target.x,
              target.y - 54,
              killed && target.kind === "boss"
                ? "⚔ KẾT LIỄU BOSS!"
                : isWarWave
                ? `🌊 TRẢM SÓNG! (${dmg})`
                : freeSpark
                ? `⚖ ĐỘT BIẾN x2! (${dmg})`
                : st.isHeavySlam && !isCrit
                ? `💥 CHẤN ĐỊA! (${dmg})`
                : `✨ CHÍ MẠNG! (${dmg})`,
              freeSpark ? "#ffe27a" : isWarWave ? "#ffb454" : evil ? "#ff7c47" : "#7cf5ff",
              25
            );
          }
        }

        const bl = this.getBlessingBonuses();
        if (particles) {
          particles.spawnRing(
            target.x,
            target.y - 14,
            Math.max(bl.cleaveRadius || 0, isWarWave || st.isHeavySlam ? 132 : evil ? 96 : 82),
            bl.cleaveLevel > 0 ? "#ffb454" : isWarWave ? "#ffb454" : evil ? "#ff5c2b" : "#7cf5ff"
          );
        }

        const baseSplashR = isWarWave || st.isHeavySlam ? 138 : evil ? 98 : 80;
        const baseSplashMult = isWarWave ? 0.72 : st.isHeavySlam ? 0.65 : evil ? 0.55 : 0.45;
        const splashR = Math.max(baseSplashR, bl.cleaveRadius || 0);
        const cleaveBonusMult = 1 + ((eq.cleaveBonusPct || 0) / 100);
        const splashMult = (bl.cleaveLevel > 0 ? Math.max(baseSplashMult, bl.cleaveDmgMult) : baseSplashMult) * cleaveBonusMult;
        for (const other of activeEnemies) {
          if (!other.alive || other === target) continue;
          const od = Math.hypot(other.x - target.x, other.y - target.y);
          if (od <= splashR) {
            const oAng = Math.atan2(other.y - this.y, other.x - this.x);
            const otherIsBoss = other.kind === "boss" || Boolean(other.isRivalBeast);
            const otherShredBase =
              shredPct > 0 && other.maxHp > 0
                ? Math.round(other.maxHp * (shredPct / (otherIsBoss ? 200 : 100)))
                : 0;
            const otherShredDmg = Math.round(otherShredBase * 0.5);
            other.takeDamage(Math.round(this.atk * splashMult) + otherShredDmg, {
              particles,
              sfx: null,
              knockVx: Math.cos(oAng) * (evil ? 85 : 190),
              knockVy: Math.sin(oAng) * (evil ? 85 : 190),
              source: "wolf",
              village,
              onKilled: onEnemyKilled,
            });
          }
        }

        // Cổ Ngữ Lôi Trảo Giật Sét: phóng tia sét nhảy qua nhiều kẻ địch gần nhất + làm choáng ngắn!
        if (bl.chainLevel > 0 && Math.random() < bl.chainChance) {
          const hitSet = new Set([target]);
          let curr = target;
          const chainDmg = Math.max(6, Math.round(this.atk * bl.chainDmgMult));
          for (let step = 0; step < bl.chainTargets; step++) {
            let nextEnemy = null;
            let bestDist = 220;
            for (const cand of activeEnemies) {
              if (!cand || !cand.alive || hitSet.has(cand)) continue;
              const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
              if (d < bestDist) {
                bestDist = d;
                nextEnemy = cand;
              }
            }
            if (!nextEnemy) break;
            hitSet.add(nextEnemy);
            this.spellBeams.push({
              kind: "lightning",
              x1: curr.x,
              y1: curr.y - 24,
              x2: nextEnemy.x,
              y2: nextEnemy.y - 24,
              timer: 0.28,
              maxTime: 0.28,
            });
            nextEnemy.takeDamage(chainDmg, {
              particles,
              sfx: null,
              stunDuration: 0.35,
              source: "wolf",
              village,
              onKilled: onEnemyKilled,
            });
            if (particles) {
              particles.spawnRing(nextEnemy.x, nextEnemy.y - 12, 42, "#7cf5ff");
              particles.spawnText(nextEnemy.x, nextEnemy.y - 44, `⚡-${chainDmg}`, "#7cf5ff", 18);
              if (particles.protonLightning) {
                particles.protonLightning.emitChainArc(curr.x, curr.y - 24, nextEnemy.x, nextEnemy.y - 24, {
                  color: "#7cf5ff",
                });
              }
            }
            curr = nextEnemy;
          }
          if (hitSet.size > 1 && sfx) sfx.thunder();
        }

        if (killed) {
          if (this.targetEntity === target) this.targetEntity = null;
          if (target.kind === "boss") {
            this.addGrowth(2.0, particles, sfx, { raw: true });
          } else {
            const growthGain = target.kind === "brute" ? 1.2 : 0.8;
            this.addGrowth(growthGain, particles, sfx);
          }
          this.showOffTimer = 3.2;
          if (evil) {
            this.heal(22, particles);
            this.hunger = Math.max(0, this.hunger - 12);
            if (particles) {
              particles.spawnText(this.x, this.y - this.drawHeight - 16, "NUỐT TINH HOA! +22 HP", "#ff7c47", 23);
            }
            this.pushLog(`Hỏa Lang hạ & nuốt ${target.name} (+22 HP).`);
          } else {
            this.shiftAlignment(+4, particles, sfx);
            this.pushLog(`Bạch Lang hạ ${target.name} bảo vệ làng (+4 Thiện).`);
          }
          this.openLearningWindow("DEFEND_VILLAGE");
        }
      }
    }

    /** Hiệu ứng khen thưởng tiết chế, uy nghiêm (vòng cổ ngữ vàng-lam dịu + vài tia sáng, bỏ mưa tim hoạt hình) */
    spawnNoblePraiseVfx(particles) {
      if (!particles) return;
      const col = this.isEvil() ? "#ff9e52" : "#ffe694";
      const subCol = this.isEvil() ? "#ff5c2b" : "#7cf5ff";
      particles.spawnRing(this.x, this.y - 6, Math.round(this.drawHeight * 0.48), col);
      for (let i = 0; i < 3; i++) {
        particles.spawn(
          this.x + (Math.random() - 0.5) * this.drawHeight * 0.5,
          this.y - this.drawHeight * 0.55 - Math.random() * 18,
          {
            vx: (Math.random() - 0.5) * 14,
            vy: -28 - Math.random() * 16,
            size: 4,
            color: i === 0 ? col : subCol,
            life: 0.75,
          }
        );
      }
    }

    /** Tạo 3 vệt móng vuốt phát sáng + Hit-Stop sắc gọn + Impact Flash (giữ Sói đứng cố định tại chỗ) */
    /** Xác định màu vệt chém bán nguyệt theo hệ nguyên tố của Ấn Ký đang mặc */
    getSlashColor() {
      const eq = this.equipStats || {};
      const equippedMap = this.equipment && this.equipment.equipped ? this.equipment.equipped : null;
      const slotOrder = ["claw", "amulet", "armor", "collar"];
      let flameCount = 0;
      let seaCount = 0;
      let hasLightning = Boolean(eq.affixes && eq.affixes.has("lightning_chain"));
      let clawElement = null;

      if (equippedMap) {
        for (const slot of slotOrder) {
          const item = equippedMap[slot];
          if (!item) continue;
          const el = item.element;
          if (slot === "claw") clawElement = el;
          if (el === "lightning" || el === "thunder" || el === "storm") {
            hasLightning = true;
          } else if (el === "flame") {
            flameCount += 1;
          } else if (el === "sea") {
            seaCount += 1;
          }
          if (item.affix && item.affix.id === "lightning_chain") {
            hasLightning = true;
          }
        }
      }

      if (hasLightning) return "#c084fc";
      if (clawElement === "flame") return "#ff6b3d";
      if (clawElement === "sea") return "#4de8ff";
      if (flameCount > 0 && flameCount >= seaCount) return "#ff6b3d";
      if (seaCount > 0) return "#4de8ff";
      return this.isEvil() ? "#ff4d6d" : "#fff2b2";
    }

    /** Đẩy 1 vệt chém bán nguyệt (tối đa 4 phần tử) và kích hoạt giãn nhẹ Squash & Stretch 0.12s */
    pushSlashArc(tx, ty, angle, isCrit = false) {
      const ang = Number.isFinite(angle) ? angle : this.facing >= 0 ? 0 : Math.PI;
      this._slashFxTimer = 0.12;
      this._slashFxDirX = Math.cos(ang);
      this._slashFxDirY = Math.sin(ang);

      if (!Array.isArray(this.slashArcs)) this.slashArcs = [];
      const radius = Math.round(Math.max(28, (this.drawHeight || 96) * (isCrit ? 0.56 : 0.42)));
      this.slashArcs.push({
        x: Math.round(tx - Math.cos(ang) * 6),
        y: Math.round(ty - 24 - Math.sin(ang) * 4),
        angle: ang,
        radius,
        color: this.getSlashColor(),
        isCrit: Boolean(isCrit),
        life: 0.22,
        maxLife: 0.22,
      });
      while (this.slashArcs.length > 4) {
        this.slashArcs.shift();
      }
    }

    spawnClawSlash(tx, ty, ang, isEvil, isCrit = false, particles = null) {
      this.lungeX = 0;
      this.lungeY = 0;
      this.slamJumpTimer = 0;
      this.hitStopTimer = Math.max(this.hitStopTimer, isCrit ? 0.068 : 0.04);
      const clawItem = this.equipment && this.equipment.equipped.claw;
      const eqColor = clawItem && global.BW2.RARITIES && clawItem.rarity !== "common"
        ? global.BW2.RARITIES[clawItem.rarity].color
        : null;
      const arch = typeof this.getArchetype === "function" ? this.getArchetype() : null;
      const archColor = arch && arch.id !== "origin" ? arch.color : null;
      const clawColor = archColor || eqColor;
      const comboParity = (this.combatHitCount || 0) % 2;
      const isHeavySlam = false;
      const impactY = ty - 24;
      this.clawVfx.push({
        x: tx,
        y: impactY,
        ang,
        facing: this.facing,
        isEvil,
        isCrit,
        isHeavySlam,
        comboParity,
        clawColor,
        timer: isCrit ? 0.34 : 0.26,
        maxTime: isCrit ? 0.34 : 0.26,
        radius: Math.round(this.drawHeight * (isCrit ? 0.6 : 0.46)),
      });
      if (this.clawVfx.length > 6) this.clawVfx.shift();

      // Lóe sáng điểm chạm 4 cánh (Impact Flash Star) giúp mỗi đòn đánh có cảm giác "nặng & sắc"
      const flashCol = clawColor || (isEvil ? "#ff6838" : "#8ef7ff");
      this.impactFlashes.push({
        x: tx,
        y: impactY,
        color: flashCol,
        isEvil,
        isCrit: isCrit || isHeavySlam,
        rot: ang + (comboParity ? 0.4 : -0.35),
        size: Math.round(this.drawHeight * (isCrit || isHeavySlam ? 0.24 : 0.16)),
        timer: isCrit || isHeavySlam ? 0.2 : 0.14,
        maxTime: isCrit || isHeavySlam ? 0.2 : 0.14,
      });
      if (this.impactFlashes.length > 6) this.impactFlashes.shift();

      // Vết nứt chấn địa + bụi đá tung tóe khi tung Chí Mạng / Heavy Slam
      if (isCrit || isHeavySlam) {
        this.groundCracks.push({
          x: tx,
          y: ty - 4,
          color: flashCol,
          isEvil,
          radius: Math.round(this.drawHeight * (isHeavySlam ? 0.42 : 0.3)),
          seed: (this.combatHitCount || 1) * 1.37,
          timer: isHeavySlam ? 0.68 : 0.48,
          maxTime: isHeavySlam ? 0.68 : 0.48,
        });
        if (this.groundCracks.length > 4) this.groundCracks.shift();
      }

      // Bụi đất & tia lửa va chạm theo hướng đánh
      if (particles) {
        const sparkCol = flashCol;
        const count = isHeavySlam ? 14 : isCrit ? 11 : 7;
        for (let i = 0; i < count; i++) {
          const spread = isHeavySlam
            ? (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35
            : ang + (Math.random() - 0.5) * 1.15;
          const spd = (isHeavySlam ? 85 : 72) + Math.random() * 100;
          particles.spawn(tx, ty - 12, {
            vx: Math.cos(spread) * spd,
            vy: Math.sin(spread) * spd * 0.58 - (isHeavySlam ? 38 : 24),
            size: i % 3 === 0 ? 5 : 4,
            color: i % 4 === 0 ? "#d9cca8" : i % 3 === 0 ? "#fff5c4" : sparkCol,
            life: isHeavySlam ? 0.48 : 0.38,
          });
        }
      }
    }

    /** Tạo 3 vòng sóng âm đồng tâm lan tỏa về phía trước khi Gầm Uy Nghiêm (màu riêng theo 5 Hình Thái!) */
    spawnRoarWaves(isEvil) {
      const arch = typeof this.getArchetype === "function" ? this.getArchetype() : null;
      const waveColor = arch && arch.id !== "origin" ? arch.color : null;
      for (let i = 0; i < 3; i++) {
        this.roarWaves.push({
          x: this.x + this.facing * this.drawHeight * 0.28,
          y: this.y - this.drawHeight * 0.52,
          facing: this.facing,
          isEvil,
          waveColor,
          delay: i * 0.11,
          timer: 0.52,
          maxTime: 0.52,
          maxR: Math.round(this.drawHeight * (0.95 + i * 0.28)),
        });
      }
      if (this.roarWaves.length > 9) this.roarWaves.splice(0, this.roarWaves.length - 9);
    }

    /** Tạo dư chấn mặt đất khi tung phép: Sóng gợn nước (Mưa) hoặc Vết nứt cháy xém (Sét) */
    spawnCastWave(kind, x, y) {
      const cracks = [];
      if (kind === "lightning") {
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
          cracks.push({ ang: a, len: 34 + Math.random() * 28, bend: (Math.random() - 0.5) * 0.55 });
        }
      }
      const dur = kind === "lightning" ? 2.4 : 1.05;
      this.castWaves.push({
        kind,
        x,
        y,
        timer: dur,
        maxTime: dur,
        maxR: kind === "rain" ? Math.round(this.drawHeight * 1.35) : 72,
        cracks,
      });
      if (this.castWaves.length > 8) this.castWaves.shift();
    }

    getQuestionText(action) {
      if (action === "FISH_AT_BEACH" && this.hasMetKraken) {
        return "Ngoài biển sâu có Thủy Quái khổng lồ, con có nên tiếp tục mạo hiểm ra biển săn cá thưởng lớn không?";
      }
      if (ISLAND_INTERACTIONS[action]) {
        return ISLAND_INTERACTIONS[action].question;
      }
      const map = {
        EAT_GRAIN: "Thưa Thần, con đang đói — con có được ra đồng ăn Ngũ cốc không?",
        HELP_VILLAGE: "Thưa Thần, con có nên phụ dân làng thu hoạch, chặt gỗ và xây nhà không?",
        ENTERTAIN_VILLAGERS: "Thưa Thần, con có nên đến ban phước & khích lệ tinh thần dân làng không?",
        DEFEND_VILLAGE: "Thưa Thần, con có nên chủ động lao ra tiêu diệt quái biển bảo vệ đảo không?",
        CAST_RAIN: "Thưa Thần, con có được tự niệm Phép Mưa tưới cây & hồi phục sinh lực không?",
        CAST_LIGHTNING: "Thưa Thần, con có được tự giáng Phép Sét trừng phạt kẻ địch không?",
        EAT_VILLAGER: "Thưa Thần, cơn đói trỗi dậy — con có được săn ăn Dân làng không?",
        SMASH_BUILDING: "Thưa Thần, con đang giận dữ — con có được đập phá công trình trong làng không?",
        TERRORIZE_VILLAGERS: "Thưa Thần, con có nên gầm rống hù dọa thúc ép dân làng làm việc không?",
      };
      return map[action] || `Thưa Thần, con có nên ${ACTION_LABELS[action] || "thực hiện hành động này"} không?`;
    }

    /** Ghi nhận lần đầu Sói chạm trán Thủy Quái Kraken để ưu tiên mở Thỉnh Thiên Ý cho FISH_AT_BEACH */
    onMeetKraken() {
      this.hasMetKraken = true;
      if (!this.krakenOracleAsked) {
        this.krakenOracleAsked = true;
        this._pendingKrakenOracle = true;
      }
    }

    /** Bước vào trạng thái Thỉnh Ý Thần Linh (hỏi đúng 1 lần định hình thói quen) hoặc THINKING nếu đã có phán quyết */
    enterThinking(plan) {
      if (!plan) return;
      // KHÓA CHIẾN ĐẤU TUYỆT ĐỐI: Suốt đợt quái không bao giờ mở Thỉnh Ý hay đứng THINKING!
      if (this.waveCombatLock || this.aiState === "COMBAT") return;
      const act = plan.action;

      if (act && this.habitDecrees[act] === "forbid") {
        this.aiState = "IDLE";
        this.decisionCooldown = 2.0;
        return;
      }

      // Phép cá nhân (Mưa, Sét) sau khi học xong từ Thần, hoặc săn Luồng Cá Thần -> Sói tự hành động thẳng, KHÔNG bị kẹt Thỉnh Ý!
      const isAutonomousPersonalSpell =
        (act === "CAST_RAIN" && this.spellKnowledge.rain >= 100) ||
        (act === "CAST_LIGHTNING" && this.spellKnowledge.lightning >= 100);
      const isAutonomousFishSchool = Boolean(act === "FISH_AT_BEACH" && plan.targetPoint && plan.targetPoint.fishSchool);
      const isAutonomousWorld = Boolean(plan.isAutonomousWorld);

      // Lần đầu tiên thực hiện hành vi này -> chỉ dừng Thỉnh Ý khi hết thời gian nghỉ & bộ điều phối hòa bình cho phép
      if (act && !this.habitDecrees[act] && !isAutonomousPersonalSpell && !isAutonomousFishSchool && !isAutonomousWorld) {
        if ((this.oracleCooldown || 0) > 0 || this._canTriggerOracle === false) {
          this.aiState = "IDLE";
          this.decisionCooldown = 1.6;
          return;
        }
        this.aiState = "WAITING_DECREE";
        this.isMoving = false;
        this.workAura = null;
        this.workAuraTimer = 0;
        this.thinking = null;
        this.pendingQuestion = {
          plan,
          action: act,
          questionText: this.getQuestionText(act),
        };
        const tx = plan.targetEntity ? plan.targetEntity.x : plan.targetPoint ? plan.targetPoint.x : this.x + this.facing * 40;
        const ty = plan.targetEntity ? plan.targetEntity.y : plan.targetPoint ? plan.targetPoint.y : this.y;
        this.updateDirection(tx - this.x, ty - this.y);
        this.currentThought = this.pendingQuestion.questionText;
        if (typeof this._onOracleTriggered === "function") {
          this._onOracleTriggered();
        }
        return;
      }

      const dur = Math.min(plan.duration ?? 1.2, 1.2);
      this.aiState = "THINKING";
      this.isMoving = false;
      this.workAura = null;
      this.workAuraTimer = 0;
      this.thinking = {
        nextState: plan.nextState,
        action: plan.action,
        targetEntity: plan.targetEntity || null,
        targetPoint: plan.targetPoint || null,
        jobKey: plan.jobKey || null,
        spellKey: plan.spellKey || null,
        iconKind: plan.iconKind || "grain",
        timer: dur,
        maxTime: dur,
      };
      const tx = plan.targetEntity ? plan.targetEntity.x : plan.targetPoint ? plan.targetPoint.x : this.x + this.facing * 40;
      const ty = plan.targetEntity ? plan.targetEntity.y : plan.targetPoint ? plan.targetPoint.y : this.y;
      this.updateDirection(tx - this.x, ty - this.y);
      this.currentThought = plan.thought || `Chuẩn bị ${ACTION_LABELS[plan.action] || "hành động"}...`;
    }

    /** Thần linh phán quyết 1 lần duy nhất: "allow" (Đồng ý) | "forbid" (Không đồng ý) | "free" (Tùy Thần Thú) */
    answerDecree(choice, ctxObj = {}) {
      const q = this.pendingQuestion;
      if (!q) return false;
      const { particles, sfx, village } = ctxObj;
      const act = q.action;
      const plan = q.plan || {};
      this.pendingQuestion = null;
      // Sau mỗi lần Thỉnh Ý, để AI Sói Thần tự hoạt động 24–36 giây rồi mới hỏi ý kiến mới!
      this.oracleCooldown = 24 + Math.random() * 12;

      const meta = ISLAND_INTERACTIONS[act];
      const isGoodAct = meta
        ? Boolean(meta.good)
        : ["EAT_GRAIN", "HELP_VILLAGE", "ENTERTAIN_VILLAGERS", "DEFEND_VILLAGE", "CAST_RAIN"].includes(act);
      this.habitDecrees[act] = choice;

      if (choice === "allow") {
        if (typeof this.weights[act] === "number") this.weights[act] = 2.6;
        delete this.forbiddenTimers[act];
        this.mood = Math.min(100, this.mood + 10);
        this.bond = Math.min(100, this.bond + 10);
        this.addGrowth(1.2, particles, sfx, { raw: true });
        this.shiftAlignment(isGoodAct ? +6 : -6, particles, sfx);
        if (village && typeof village.shiftPulse === "function") {
          if (isGoodAct) village.shiftPulse(+4, -2);
          else village.shiftPulse(-3, +5);
        }
        const allowShift = { autonomy: -6, kindness: isGoodAct ? +8 : -10 };
        if (meta && meta.traits) {
          for (const [tk, tv] of Object.entries(meta.traits)) {
            const boosted = tv >= 0 ? Math.min(14, Math.round(tv * 1.15)) : Math.max(-14, Math.round(tv * 1.15));
            allowShift[tk] = (allowShift[tk] || 0) + boosted;
          }
          // Kéo nhẹ trục đối lập để Sói bứt hẳn vào 1 trong 5 hệ
          if ((meta.traits.spirituality || 0) >= 8 && allowShift.diligence === undefined) allowShift.diligence = -4;
          if ((meta.traits.diligence || 0) >= 8 && allowShift.autonomy > -5) allowShift.autonomy = -5;
          if ((meta.traits.autonomy || 0) >= 8 && allowShift.diligence === undefined) allowShift.diligence = -5;
        }
        this.shiftPersonality(allowShift, particles, sfx);
        this.playActionAnim("wolf_happy_pet", 0.75);
        this.spawnNoblePraiseVfx(particles);
        if (sfx) sfx.learn(true);
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 18, `✅ ĐỒNG Ý: ${ACTION_LABELS[act] || act}`, "#8ef7c8", 22);
        }
        this.pushLog(`✅ Thần đồng ý "${ACTION_LABELS[act] || act}" — khắc thành thói quen lâu dài!`);
        this.thinking = {
          nextState: plan.nextState,
          action: plan.action,
          targetEntity: plan.targetEntity || null,
          targetPoint: plan.targetPoint || null,
          jobKey: plan.jobKey || null,
          spellKey: plan.spellKey || null,
          iconKind: plan.iconKind || "grain",
          timer: 0,
          maxTime: 0.1,
        };
        this.commitThinking(ctxObj);
        return true;
      }

      if (choice === "forbid") {
        if (typeof this.weights[act] === "number") this.weights[act] = 0.05;
        this.forbidDecreeCount = (this.forbidDecreeCount || 0) + 1;
        if (isGoodAct) {
          this.bond = Math.max(0, this.bond - 4);
        }
        if (village && typeof village.shiftPulse === "function") {
          if (isGoodAct) village.shiftPulse(-3, +4);
          else village.shiftPulse(+2, +3);
        }
        this.aiState = "IDLE";
        this.decisionCooldown = 2.8;
        this.playActionAnim("wolf_hurt_shame", 0.75);
        this.shiftAlignment(isGoodAct ? -3 : +5, particles, sfx);
        this.shiftPersonality({ autonomy: -6, kindness: isGoodAct ? -8 : +10, diligence: +4 }, particles, sfx);
        if (sfx) sfx.learn(false);
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 18, `❌ CẤM VĨNH VIỄN: ${ACTION_LABELS[act] || act}`, "#ff7c61", 22);
        }
        this.currentThought = "Tuân thánh chỉ — con sẽ không bao giờ làm việc này nữa!";
        this.pushLog(`❌ Thần cấm "${ACTION_LABELS[act] || act}" — vĩnh viễn không tái phạm.`);
        return true;
      }

      // choice === "free" (Tùy Thần Thú — Tự do ý chí & tích tụ Mầm Dã Tính!)
      const freeGainBase = this.getArchetype().id === "free_spirit" ? 26 : 16;
      const freeGain = (this.forbidDecreeCount || 0) >= 3 ? Math.max(8, Math.round(freeGainBase * 0.8)) : freeGainBase;
      this.creativity = Math.min(100, this.creativity + freeGain);
      this.wildSparkCount = (this.wildSparkCount || 0) + 1;
      this.addGrowth(0.7, particles, sfx, { raw: true });
      this.shiftPersonality({ autonomy: +14, diligence: -5 }, particles, sfx);
      const wantsToDo = isGoodAct ? (!this.isEvil() || Math.random() < 0.5) : (this.isEvil() || Math.random() < 0.4);
      if (village && typeof village.shiftPulse === "function") {
        if (wantsToDo && !isGoodAct) village.shiftPulse(-2, +3);
        else village.shiftPulse(+2, 0);
      }
      if (sfx) sfx.pet();
      if (particles) {
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 18,
          wantsToDo ? `⚖ TÙY THẦN THÚ: Sói chọn LÀM!` : `⚖ TÙY THẦN THÚ: Sói chọn BỎ QUA!`,
          "#ffe27a",
          22
        );
      }
      this.pushLog(`⚖ Giao quyền tự do cho "${ACTION_LABELS[act] || act}" — bản năng tự chủ của Sói trỗi dậy!`);
      this.tryAwakenWildMutation(ctxObj);
      if (wantsToDo) {
        if (meta && meta.traits) this.shiftPersonality(meta.traits, particles, sfx);
        this.thinking = {
          nextState: plan.nextState,
          action: plan.action,
          targetEntity: plan.targetEntity || null,
          targetPoint: plan.targetPoint || null,
          jobKey: plan.jobKey || null,
          spellKey: plan.spellKey || null,
          iconKind: plan.iconKind || "grain",
          timer: 0,
          maxTime: 0.1,
        };
        this.commitThinking(ctxObj);
      } else {
        this.aiState = "IDLE";
        this.decisionCooldown = 2.8;
        this.currentThought = "Thần giao quyền tự quyết — con chọn đi làm việc khác!";
      }
      return true;
    }

    /** Khóa Thánh Chỉ theo Thiên Ý: không cho đổi tự do từ Bảng Tâm Trí trừ khi gọi rõ { force: true } */
    cycleHabitDecree(act, opts = {}) {
      if (!opts || !opts.force) {
        return {
          ok: false,
          locked: true,
          reason: "Thánh Chỉ đã khắc vào Thiên Ý, không thể đổi tự do!",
        };
      }
      const order = ["allow", "forbid", "free"];
      const cur = this.habitDecrees[act] || "free";
      const next = order[(order.indexOf(cur) + 1) % order.length];
      this.habitDecrees[act] = next;
      if (next === "allow") {
        if (typeof this.weights[act] === "number") this.weights[act] = 2.6;
        delete this.forbiddenTimers[act];
      } else if (next === "forbid") {
        if (typeof this.weights[act] === "number") this.weights[act] = 0.05;
      } else {
        if (typeof this.weights[act] === "number") this.weights[act] = 1.0;
        delete this.forbiddenTimers[act];
      }
      return next;
    }

    /** Tạo tia Sét phóng thẳng từ tay Sói tới mục tiêu hoặc Cột Ánh Sáng gọi Mưa bùng lên trời */
    spawnSpellBeam(kind, tx, ty, isEvil = false) {
      const biped = this.isBiped();
      const sx = this.x + this.facing * this.drawHeight * (biped ? 0.24 : 0.28);
      const sy = this.y - this.drawHeight * (biped ? 0.64 : 0.62);
      if (kind === "lightning") {
        // Tạo 3 đường tia sét răng cưa đa đoạn nối từ tay Sói đến điểm mục tiêu
        const bolts = [];
        for (let b = 0; b < 3; b++) {
          const pts = [];
          const segs = 7;
          for (let s = 0; s <= segs; s++) {
            const u = s / segs;
            const jitter = s === 0 || s === segs ? 0 : (b === 0 ? 18 : 30) * Math.sin(u * Math.PI);
            pts.push({
              x: sx + (tx - sx) * u + (Math.random() - 0.5) * jitter * 2,
              y: sy + (ty - sy) * u + (Math.random() - 0.5) * jitter * 1.4,
            });
          }
          bolts.push(pts);
        }
        this.spellBeams.push({
          kind: "lightning_beam",
          sx,
          sy,
          tx,
          ty,
          bolts,
          isEvil,
          timer: 0.48,
          maxTime: 0.48,
        });
      } else {
        this.spellBeams.push({
          kind: "rain_pillar",
          x: this.x,
          y: this.y,
          tx,
          ty,
          isEvil,
          timer: 0.85,
          maxTime: 0.85,
        });
      }
      if (this.spellBeams.length > 6) this.spellBeams.shift();
    }

    /** Kích hoạt phép Mưa / Sét đúng khoảnh khắc Release Frame (sau pha lấy đà tụ khí!) */
    resolvePendingSpell(ctxObj = {}) {
      const sp = this.pendingSpell;
      if (!sp) return;
      this.pendingSpell = null;
      if (this.isStunned()) return;

      const { particles, sfx, triggerShake, onWolfCastRain, onWolfCastLightning } = ctxObj;
      const pt =
        sp.targetEntity && sp.targetEntity.alive
          ? { x: sp.targetEntity.x, y: sp.targetEntity.y }
          : sp.pt || { x: this.x + this.facing * 110, y: this.y };
      const evil = this.isEvil();

      if (sp.kind === "rain") {
        this.spawnCastWave("rain", this.x, this.y);
        this.spawnSpellBeam("rain", pt.x, pt.y, evil);
        this.morphFlash = 0.22;
        if (sfx) sfx.creatureBless();
        if (particles) {
          particles.spawnRing(this.x, this.y - 12, 165, "#7cf5ff");
          particles.spawnRing(this.x, this.y - 12, 105, "#ffe694");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "☁ SÓI THI TRIỂN PHÉP MƯA!", "#7cf5ff", 25);
          for (let i = 0; i < 10; i++) {
            particles.spawn(this.x + (Math.random() - 0.5) * this.drawHeight * 0.55, this.y - 18, {
              vx: (Math.random() - 0.5) * 32,
              vy: -95 - Math.random() * 85,
              size: i % 2 === 0 ? 5 : 4,
              color: i % 3 === 0 ? "#ffe694" : "#8ef7ff",
              life: 0.65,
            });
          }
        }
        if (onWolfCastRain) onWolfCastRain(pt.x, pt.y);
        return;
      }

      if (sp.kind === "lightning") {
        this.updateDirection(pt.x - this.x, pt.y - this.y);
        this.spawnCastWave("lightning", pt.x, pt.y);
        this.spawnSpellBeam("lightning", pt.x, pt.y, evil);
        // Giật lùi đầy uy lực + khựng đòn 65ms + rung chấn khi phóng sét!
        this.lungeX = -this.facing * Math.min(20, Math.max(12, this.drawHeight * 0.085));
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.065);
        this.morphFlash = 0.32;
        if (sfx) sfx.thunder();
        if (triggerShake) triggerShake(11, 0.28);
        if (particles) {
          particles.spawnRing(this.x, this.y - 12, 155, sp.hittingEnemy ? "#7cf5ff" : "#ff7047");
          particles.spawnRing(pt.x, pt.y - 10, 130, evil ? "#ff9452" : "#9ef7ff");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "⚡ SÓI GIÁNG PHÉP SÉT!", "#ff9452", 25);
        }
        if (onWolfCastLightning) onWolfCastLightning(pt.x, pt.y);
      }
    }

    /** Thi triển phép Mưa / Sét trực tiếp ngay trong COMBAT — KHÔNG qua WAITING_DECREE hay THINKING để tránh khựng! */
    castCombatSpellDirect(spellKey, targetEntity = null, ctxObj = {}) {
      const { particles, sfx } = ctxObj;
      const mysticMult = this.getArchetype().id === "mystic" ? 0.75 : 1.0;
      const cdMult = Math.max(0.45, (1 - ((this.equipStats && this.equipStats.cooldownReduce) || 0) / 100) * mysticMult);
      this.spellCooldown = 14.5 * cdMult;

      if (spellKey === "rain") {
        const pt = { x: this.x, y: this.y };
        this.playActionAnim("wolf_cast_rain", 0.96);
        this.energy = Math.max(0, this.energy - 16);
        this.addGrowth(1.0, particles, sfx);
        this.shiftAlignment(+5, particles, sfx);
        this.currentThought =
          this.hp < this.maxHp * 0.65
            ? "Khai triển Mưa Thánh hồi phục ngay giữa trận!"
            : "Gọi Mưa Thánh áp chế quân xâm lăng!";
        this.pendingSpell = { kind: "rain", pt, releaseT: 0.34 };
        this.attackCooldown = Math.max(this.attackCooldown, 0.55);
        this.pushLog("Tung Mưa Thánh trực tiếp giữa giao chiến (+5 Thiện).");
        return true;
      }

      const pt =
        targetEntity && targetEntity.alive
          ? { x: targetEntity.x, y: targetEntity.y }
          : { x: this.x + this.facing * 120, y: this.y };
      this.updateDirection(pt.x - this.x, pt.y - this.y);
      this.playActionAnim("wolf_attack_lightning", 0.92);
      this.energy = Math.max(0, this.energy - 18);
      this.addGrowth(1.0, particles, sfx);
      this.shiftAlignment(+2, particles, sfx);
      this.currentThought = "Giáng Thiên Lôi trực tiếp nghiền nát quái vật!";
      this.pendingSpell = {
        kind: "lightning",
        pt,
        targetEntity: targetEntity || null,
        hittingEnemy: true,
        releaseT: 0.34,
      };
      this.attackCooldown = Math.max(this.attackCooldown, 0.55);
      this.pushLog("Giáng Thiên Lôi trực tiếp trong giao chiến!");
      return true;
    }

    /** Thực thi kế hoạch sau khi THINKING được người chơi đồng ý (✓) hoặc hết thời gian chờ */
    commitThinking(ctxObj = {}) {
      const plan = this.thinking;
      if (!plan) return;
      this.thinking = null;
      const { particles, sfx } = ctxObj;
      const mysticMult = this.getArchetype().id === "mystic" ? 0.75 : 1.0;

      if (plan.nextState === "CAST_RAIN") {
        const pt = plan.targetPoint || { x: this.x + this.facing * 90, y: this.y };
        this.updateDirection(pt.x - this.x, pt.y - this.y);
        this.playActionAnim("wolf_cast_rain", 1.38);
        this.aiState = "IDLE";
        const cdMult = Math.max(0.45, (1 - ((this.equipStats && this.equipStats.cooldownReduce) || 0) / 100) * mysticMult);
        this.spellCooldown = 15.0 * cdMult;
        this.energy = Math.max(0, this.energy - 16);
        this.happyTimer = 0.7;
        this.showOffTimer = 2.4;
        this.decisionCooldown = 4.5;
        this.addGrowth(1.2, particles, sfx);
        this.shiftAlignment(+6, particles, sfx);
        this.currentThought = "Khai triển Thủy Pháp tưới mát hòn đảo!";
        this.pendingSpell = {
          kind: "rain",
          pt,
          releaseT: 0.36,
        };
        this.pushLog("Tự niệm phép Mưa tưới cây & đồng ruộng (+6 Thiện).");
        return;
      }

      if (plan.nextState === "CAST_LIGHTNING") {
        const pt =
          plan.targetEntity && plan.targetEntity.alive
            ? { x: plan.targetEntity.x, y: plan.targetEntity.y }
            : plan.targetPoint || { x: this.x + this.facing * 120, y: this.y };
        this.updateDirection(pt.x - this.x, pt.y - this.y);
        this.playActionAnim("wolf_attack_lightning", 1.28);
        this.aiState = "IDLE";
        const cdMult = Math.max(0.45, (1 - ((this.equipStats && this.equipStats.cooldownReduce) || 0) / 100) * mysticMult);
        this.spellCooldown = 15.0 * cdMult;
        this.energy = Math.max(0, this.energy - 18);
        this.showOffTimer = 2.0;
        this.decisionCooldown = 4.5;
        this.addGrowth(1.2, particles, sfx);
        const hittingEnemy = Boolean(plan.targetEntity && plan.targetEntity.entityType === "enemy");
        this.shiftAlignment(hittingEnemy ? +2 : -6, particles, sfx);
        this.currentThought = hittingEnemy
          ? "Giáng Thiên Lôi tiêu diệt quái vật biển bảo vệ hòn đảo!"
          : "Giáng Thiên Lôi trừng phạt mục tiêu!";
        this.pendingSpell = {
          kind: "lightning",
          pt,
          targetEntity: plan.targetEntity || null,
          hittingEnemy,
          releaseT: 0.36,
        };
        this.pushLog(hittingEnemy ? "Tự giáng Sét tiêu diệt quái biển bảo vệ làng (+2 Thiện)!" : "Tự niệm phép Sét đánh công trình (-6 Thiện)!");
        return;
      }

      if (plan.nextState === "MOVE_TO_ISLAND_ACT") {
        this.activeIslandAction = {
          action: plan.action,
          targetPoint: plan.targetPoint || { x: this.x, y: this.y },
          targetEntity: plan.targetEntity || null,
          isAutonomousWorld: Boolean(plan.isAutonomousWorld),
          thought: plan.thought || "",
        };
        this.targetPoint = this.activeIslandAction.targetPoint;
        this.targetEntity = this.activeIslandAction.targetEntity;
        this.aiState = "MOVE_TO_ISLAND_ACT";
        const ic = (ISLAND_INTERACTIONS[plan.action] && ISLAND_INTERACTIONS[plan.action].icon) || "✦";
        this.currentThought =
          plan.isAutonomousWorld && plan.thought
            ? plan.thought
            : `${ic} Đang đi ${ACTION_LABELS[plan.action] || "tương tác với đảo"}...`;
        return;
      }

      if (plan.jobKey) {
        if (plan.targetEntity && plan.targetEntity.alive) {
          this.startSupportJob(plan.jobKey, plan.targetEntity);
        } else {
          this.aiState = "IDLE";
          this.decisionCooldown = 1.8;
        }
        return;
      }

      if (
        (plan.nextState === "HUNT_GRAIN" || plan.nextState === "HUNT_VILLAGER" || plan.nextState === "SMASH_BUILDING") &&
        (!plan.targetEntity || !plan.targetEntity.alive)
      ) {
        this.targetEntity = null;
        this.targetPoint = null;
        this.aiState = "IDLE";
        this.decisionCooldown = 1.8;
        return;
      }

      this.targetEntity = plan.targetEntity;
      this.targetPoint = plan.targetPoint;
      this.aiState = plan.nextState || "IDLE";
    }

    /** Chọn 1 trong 20 Tương Tác Đảo phù hợp ngữ cảnh hiện tại (ưu tiên hành vi đặc trưng theo Hình Thái!) */
    pickIslandInteraction(resources, villagers, village, island, enemies = [], sunState = null, fishSchool = null) {
      if (!island || !village) return null;
      const cx = island.centerX;
      const cy = island.centerY;
      const altar = village.altar || { x: cx, y: cy - 96 };
      const buildings = village.buildings ? village.buildings.filter((b) => b.alive) : [];
      const adults = villagers.filter((v) => v.alive && !v.isHeld && !v.isChild);
      const children = villagers.filter((v) => v.alive && !v.isHeld && v.isChild);
      const trees = resources.filter((r) => r.alive && !r.isHeld && r.kind === "tree");
      const ores = resources.filter((r) => r.alive && !r.isHeld && r.kind === "ore");
      const activeEnemies = enemies.filter((e) => e.alive && !e.isHeld);
      const isNight = Boolean(sunState && (sunState.nightRatio > 0.35 || sunState.duskRatio > 0.35));
      const p = this.personality || { kindness: 50, diligence: 50, autonomy: 50, spirituality: 50 };
      const archId = this.getArchetype().id;
      const ARCH_FAV = {
        guardian: ["REPAIR_BUILDING", "PLAY_WITH_CHILDREN", "CHEER_VILLAGERS", "TAUNT_RAIDERS", "PLANT_SAPLING"],
        feral: ["FISH_AT_BEACH", "UPROOT_TREE", "TAUNT_RAIDERS", "DEVOUR_SOUL"],
        free_spirit: ["SCAVENGE_BEACH", "SUNBATHE_MEADOW", "BLESS_WINDMILL", "PLAY_WITH_CHILDREN"],
        tyrant: ["WHIP_WORK_ETHIC", "DEVOUR_SOUL", "SNACK_OFFERING", "UPROOT_TREE"],
        mystic: ["MEDITATE_SHRINE", "PRAY_ALTAR", "HOWL_AT_NIGHT", "CALL_WORSHIP"],
      };
      const favSet = ARCH_FAV[archId] || [];

      const canAskNew = (this.oracleCooldown || 0) <= 0;
      const candidates = [];
      const addCand = (action, score, targetPoint, targetEntity = null) => {
        if (this.isActionForbidden(action)) return;
        if ((this.islandActionCooldowns[action] || 0) > 0) return;
        const dec = this.habitDecrees[action];
        // Khi đang trong thời gian nghỉ Thỉnh Ý, chỉ chạy các tương tác đã được cho phép/tự do!
        if (!dec && !canAskNew) return;
        let s = score;
        if (!dec) s *= 1.35;
        else if (dec === "allow") s *= 1.45;
        else if (dec === "free") s *= 1.05;
        if (favSet.includes(action)) s *= 2.15; // Nổi bật tính cách đặc trưng của từng Hình Thái!
        if (s > 0.05) candidates.push({ action, score: s, targetPoint, targetEntity });
      };

      // 1. PRAY_ALTAR
      addCand("PRAY_ALTAR", 0.9 + (p.spirituality / 100) * 0.9 + (village.mana < 80 ? 0.6 : 0), { x: altar.x, y: altar.y + 72 });

      // 2. PLANT_SAPLING
      if (trees.length < 22) {
        const pt = island.getRandomWalkablePoint(buildings, altar);
        if (pt) addCand("PLANT_SAPLING", 0.85 + (p.diligence / 100) * 0.9, pt);
      }

      // 3. PLAY_WITH_CHILDREN
      if (children.length > 0) {
        const ch = this.findNearest(children);
        addCand("PLAY_WITH_CHILDREN", 1.3 + (p.kindness / 100) * 0.9, { x: ch.x, y: ch.y }, ch);
      }

      // 4. FISH_AT_BEACH (Ưu tiên Luồng Cá Thần ven biển nếu đang xuất hiện, hoặc sát mép nước biển / bờ Suối Thần)
      if (this.hunger >= 32) {
        if (fishSchool && fishSchool.alive) {
          addCand(
            "FISH_AT_BEACH",
            2.4 + (this.hunger / 100) * 1.4,
            {
              x: fishSchool.standX,
              y: fishSchool.standY,
              waterX: fishSchool.waterX,
              waterY: fishSchool.waterY,
              source: "ocean",
              fishSchool,
            }
          );
        } else {
          const fishSpot =
            typeof island.getWaterEdgeFishingSpot === "function"
              ? island.getWaterEdgeFishingSpot(this.x, this.y)
              : null;
          if (fishSpot) {
            addCand(
              "FISH_AT_BEACH",
              1.0 + (this.hunger / 100) * 1.1 + ((100 - p.diligence) / 100) * 0.6,
              fishSpot
            );
          }
        }
      }

      // 5. HOWL_AT_NIGHT
      if (isNight || this.nightAtkBuffTimer <= 0) {
        addCand("HOWL_AT_NIGHT", (isNight ? 1.8 : 0.45) + (p.spirituality / 100) * 0.8, { x: cx, y: cy - 210 });
      }

      // 6. MEDITATE_SHRINE
      if (this.energy < 80 || this.hp < this.maxHp * 0.85) {
        const shrine = buildings.find((b) => b.type === "shrine" && b.built);
        const pt = shrine ? { x: shrine.x, y: shrine.y + 52 } : { x: altar.x + 68, y: altar.y + 58 };
        addCand("MEDITATE_SHRINE", 1.1 + (p.spirituality / 100) * 0.8, pt);
      }

      // 7. RAID_GRANARY
      const granary = buildings.find((b) => b.type === "granary" && b.built);
      if (this.hunger >= 35 && village.grain >= 18) {
        const gpt = granary ? { x: granary.x, y: granary.y + 42 } : { x: cx - 120, y: cy + 225 };
        addCand("RAID_GRANARY", 0.6 + (this.hunger / 100) * 0.9 + ((100 - p.kindness) / 100) * 0.8, gpt, granary || null);
      }

      // 8. UPROOT_TREE
      if (trees.length > 5) {
        const tr = this.findNearest(trees);
        addCand("UPROOT_TREE", 0.7 + ((100 - p.diligence) / 100) * 0.8, { x: tr.x, y: tr.y }, tr);
      }

      // 9. REPAIR_BUILDING
      const damaged = buildings.find((b) => b.built && b.hp < b.maxHp * 0.95);
      if (damaged) {
        addCand("REPAIR_BUILDING", 2.2 + (p.diligence / 100) * 0.8, { x: damaged.x, y: damaged.y + 40 }, damaged);
      }

      // 10. BLESS_WINDMILL
      addCand("BLESS_WINDMILL", 0.85 + (p.diligence / 100) * 0.7, { x: cx + 165, y: cy + 205 });

      // 11. DIG_ORE_CRYSTAL
      if (ores.length > 0) {
        const ore = this.findNearest(ores);
        addCand("DIG_ORE_CRYSTAL", 0.9 + (p.diligence / 100) * 0.8, { x: ore.x, y: ore.y }, ore);
      }

      // 12. PATROL_SHORE
      const tower = buildings.find((b) => b.type === "tower" && b.built);
      addCand("PATROL_SHORE", 0.8 + (tower ? 0.5 : 0), tower ? { x: tower.x, y: tower.y + 46 } : { x: cx + 220, y: cy + 260 });

      // 13. CHEER_VILLAGERS
      if (adults.length > 0) {
        const v = adults[Math.floor(Math.random() * adults.length)];
        addCand("CHEER_VILLAGERS", 0.85 + (p.kindness / 100) * 0.8, { x: v.x, y: v.y }, v);
      }

      // 14. CALL_WORSHIP
      if (village.mana < 120) {
        addCand("CALL_WORSHIP", 0.75 + (village.mana < 55 ? 1.0 : 0) + (p.spirituality / 100) * 0.7, { x: altar.x - 62, y: altar.y + 56 });
      }

      // 15. SNACK_OFFERING
      if (this.hunger >= 28 && village.mana >= 15) {
        addCand("SNACK_OFFERING", 0.65 + (p.autonomy / 100) * 0.7, { x: altar.x + 42, y: altar.y + 58 });
      }

      // 16. WHIP_WORK_ETHIC
      if (adults.length > 0) {
        const v = adults[Math.floor(Math.random() * adults.length)];
        addCand("WHIP_WORK_ETHIC", 0.65 + ((100 - p.kindness) / 100) * 0.9, { x: v.x, y: v.y }, v);
      }

      // 17. SCAVENGE_BEACH (Luôn ra dải cát ven biển, không bới trên bãi cỏ)
      const sandSpot =
        typeof island.getBeachSandSpot === "function"
          ? island.getBeachSandSpot(this.x, this.y)
          : { x: cx + 75, y: cy + 285 };
      if (sandSpot) {
        addCand("SCAVENGE_BEACH", 0.85 + (p.autonomy / 100) * 0.9, sandSpot);
      }

      // 18. TAUNT_RAIDERS
      if (activeEnemies.length > 0) {
        const en = this.findNearest(activeEnemies);
        addCand("TAUNT_RAIDERS", 2.4 + (p.kindness / 100) * 0.8, { x: en.x, y: en.y }, en);
      }

      // 19. DEVOUR_SOUL
      if (activeEnemies.length > 0 && (this.hp < this.maxHp * 0.85 || this.hunger >= 40)) {
        const en = this.findNearest(activeEnemies);
        addCand("DEVOUR_SOUL", 1.7 + ((100 - p.kindness) / 100) * 0.9, { x: en.x, y: en.y }, en);
      }

      // 20. SUNBATHE_MEADOW
      if (!isNight && activeEnemies.length === 0 && this.energy < 85) {
        const pt = island.getRandomWalkablePoint(buildings, altar);
        if (pt) addCand("SUNBATHE_MEADOW", 0.9 + (p.autonomy / 100) * 0.7, pt);
      }

      // 21–26. 6 mẫu Thỉnh Ý đời sống bổ sung (luôn giữ nhịp tương tác sống động kể cả khi các hành vi cũ đã đặt "Tùy Thần Thú")
      if (isNight || activeEnemies.length === 0) {
        addCand("NIGHT_WATCH_ALTAR", (isNight ? 1.4 : 0.75) + (p.kindness / 100) * 0.6, { x: altar.x - 54, y: altar.y + 62 });
      }
      const wonderBld = buildings.find((b) => b.type === "wonder" && b.built);
      addCand(
        "MEDITATE_WONDER",
        (wonderBld ? 1.35 : 0.8) + (p.spirituality / 100) * 0.85,
        wonderBld ? { x: wonderBld.x, y: wonderBld.y + 56 } : { x: altar.x + 74, y: altar.y - 36 }
      );
      if (activeEnemies.length === 0) {
        const shorePt =
          typeof island.getSafeLandPoint === "function"
            ? island.getSafeLandPoint(cx + 320, cy + 160)
            : { x: cx + 240, y: cy + 120 };
        addCand("SCARE_STRANGER_BOAT", 0.85 + ((100 - p.kindness) / 100) * 0.75, shorePt);
        addCand("STALK_SAND_SHORE", 0.85 + (p.autonomy / 100) * 0.75, { x: cx - 260, y: cy + 140 });
      }
      if (children.length > 0) {
        const ch2 = this.findNearest(children);
        addCand("SHARE_FISH_CHILDREN", 1.15 + (p.kindness / 100) * 0.8, { x: ch2.x, y: ch2.y }, ch2);
      }
      addCand("PATROL_QUARRY", 0.9 + (p.diligence / 100) * 0.8, { x: cx + 280, y: cy - 40 });

      if (candidates.length === 0) return null;
      const total = candidates.reduce((s, c) => s + c.score, 0);
      let roll = Math.random() * total;
      let picked = candidates[candidates.length - 1];
      for (const c of candidates) {
        roll -= c.score;
        if (roll <= 0) {
          picked = c;
          break;
        }
      }

      // Đảm bảo điểm đến nằm trên đất liền
      const safePt =
        picked.targetPoint && island.isOnLand(picked.targetPoint.x, picked.targetPoint.y)
          ? picked.targetPoint
          : island.getRandomWalkablePoint(buildings, altar);

      return {
        nextState: "MOVE_TO_ISLAND_ACT",
        action: picked.action,
        targetPoint: safePt,
        targetEntity: picked.targetEntity,
        iconKind: "grain",
        duration: 0.9,
        thought: `${ISLAND_INTERACTIONS[picked.action].icon} ${ACTION_LABELS[picked.action]}`,
      };
    }

    /** Chuẩn hóa Tương Tác Tự Chủ Thần Thú ↔ Công Trình & Tài Nguyên (AI Idle có cooldown chống spam) */
    pickAutonomousWorldInteraction(resources = [], village = null, island = null) {
      if (!village) return null;
      const cds = this.worldActCooldowns || (this.worldActCooldowns = {});
      const isEvil = this.isEvil();
      const buildings = (village.buildings || []).filter((b) => b && b.alive && b.built);
      const candidates = [];

      const findReady = (list) => (list.length > 0 ? this.findNearest(list) : null);

      // 1. Trường Học (school): ngồi nghe giảng -> +8% học phép Mưa/Sét & +Bond
      if (!isEvil && (cds.WORLD_SCHOOL || 0) <= 0) {
        const sc = findReady(buildings.filter((b) => b.type === "school"));
        if (sc) {
          candidates.push({
            action: "WORLD_SCHOOL",
            target: sc,
            weight: this.spellKnowledge.rain < 100 || this.spellKnowledge.lightning < 100 ? 1.4 : 0.85,
            thought: "📖 Học hỏi ở Trường Học",
          });
        }
      }

      // 2. Chợ Đảo (market): ghé kiểm tra sạp -> -5s hồi sinh Kim Cương
      if ((cds.WORLD_MARKET || 0) <= 0) {
        const mk = findReady(buildings.filter((b) => b.type === "market" && (b.marketTimer || 0) > 5.5));
        if (mk) {
          candidates.push({
            action: "WORLD_MARKET",
            target: mk,
            weight: 1.15,
            thought: "🪙 Đắt khách! Ghé Chợ Đảo",
          });
        }
      }

      // 3. Tháp Canh (tower): hú tiếp sức -> -30% hồi đạn trong 10s
      if ((cds.WORLD_TOWER || 0) <= 0) {
        const tw = findReady(buildings.filter((b) => b.type === "tower" && (b.wolfBoostTimer || 0) <= 0));
        if (tw) {
          candidates.push({
            action: "WORLD_TOWER",
            target: tw,
            weight: 1.25,
            thought: "🐺⚡ Tiếp sức Tháp Canh!",
          });
        }
      }

      // 4. Kho Lúa (granary): Thiện thì tuần tra ban phước; Ác + Đói > 75 thì ăn vụng -15 Lúa
      const granaries = buildings.filter((b) => b.type === "granary");
      if (granaries.length > 0) {
        const grn = findReady(granaries);
        if (isEvil && this.hunger > 75 && (village.grain || 0) >= 15 && (cds.WORLD_GRANARY_STEAL || 0) <= 0) {
          candidates.push({
            action: "WORLD_GRANARY_STEAL",
            target: grn,
            weight: 2.2,
            thought: "😈 Đói quá... lén ăn vụng Kho Lúa!",
          });
        } else if (!isEvil && (cds.WORLD_GRANARY_BLESS || 0) <= 0) {
          candidates.push({
            action: "WORLD_GRANARY_BLESS",
            target: grn,
            weight: 0.95,
            thought: "🌾✨ Tuần tra & ban phước Kho Lúa",
          });
        }
      }

      // 5. Cây xanh (tree): Sói Thiện cọ lưng -> +10 Gỗ (không phá cây)
      if (!isEvil && (cds.WORLD_TREE_RUB || 0) <= 0) {
        const tr = findReady(
          resources.filter((r) => r && r.alive && r.kind === "tree" && !r.isHeld && !r.isAirborne && r.growScale >= 0.8)
        );
        if (tr) {
          candidates.push({
            action: "WORLD_TREE_RUB",
            target: tr,
            weight: 1.0,
            thought: "🪵 Cọ lưng vào thân cây nhặt cành khô",
          });
        }
      }

      // 6. Mỏ quặng (ore): Sói Thiện đánh hơi -> +4💎 hoặc +12 Đá (không phá mỏ)
      if (!isEvil && (cds.WORLD_ORE_SNIFF || 0) <= 0) {
        const ore = findReady(
          resources.filter((r) => r && r.alive && r.kind === "ore" && !r.isHeld && !r.isAirborne && r.growScale >= 0.8)
        );
        if (ore) {
          candidates.push({
            action: "WORLD_ORE_SNIFF",
            target: ore,
            weight: 1.15,
            thought: "💎 Đánh hơi quặng đá tìm tinh thể",
          });
        }
      }

      // 7. Bụi Lúa non (grain growScale < 0.85): Sói Thiện tưới mát -> lớn tức thì 1.0
      if (!isEvil && (cds.WORLD_GRAIN_SPLASH || 0) <= 0) {
        const youngGrain = findReady(
          resources.filter((r) => r && r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne && r.growScale < 0.85)
        );
        if (youngGrain) {
          candidates.push({
            action: "WORLD_GRAIN_SPLASH",
            target: youngGrain,
            weight: 1.65,
            thought: "💧 Tưới mát bụi lúa non cho nhanh chín!",
          });
        }
      }

      if (candidates.length === 0) return null;
      const totalW = candidates.reduce((sum, c) => sum + (c.weight || 1), 0);
      let roll = Math.random() * totalW;
      let picked = candidates[candidates.length - 1];
      for (const c of candidates) {
        roll -= c.weight || 1;
        if (roll <= 0) {
          picked = c;
          break;
        }
      }

      const rawPt = { x: picked.target.x, y: picked.target.y + 18 };
      const safePt =
        island && typeof island.clampToLand === "function" ? island.clampToLand(rawPt.x, rawPt.y, 18) : rawPt;
      return {
        nextState: "MOVE_TO_ISLAND_ACT",
        action: picked.action,
        targetPoint: safePt,
        targetEntity: picked.target,
        iconKind: "grain",
        duration: 0.95,
        isAutonomousWorld: true,
        thought: picked.thought,
      };
    }

    /** Thực thi hiệu ứng chuẩn hóa cho Tương Tác Thần Thú ↔ Công Trình & Tài Nguyên */
    executeAutonomousWorldInteraction(actObj, ctxObj = {}) {
      const { particles, sfx, village } = ctxObj;
      const act = actObj && actObj.action;
      const target = actObj && actObj.targetEntity && actObj.targetEntity.alive ? actObj.targetEntity : null;
      const tx = target ? target.x : actObj && actObj.targetPoint ? actObj.targetPoint.x : this.x;
      const ty = target ? target.y : actObj && actObj.targetPoint ? actObj.targetPoint.y : this.y;

      this.activeIslandAction = null;
      this.targetPoint = null;
      this.targetEntity = null;
      this.aiState = "IDLE";
      this.decisionCooldown = 2.6 + Math.random() * 1.6;
      this.worldActCooldowns = this.worldActCooldowns || {};

      if (!target || !village) return false;
      this.updateDirection(tx - this.x, ty - this.y);

      if (act === "WORLD_SCHOOL") {
        this.worldActCooldowns.WORLD_SCHOOL = 34;
        this.playActionAnim("wolf_happy_pet", 1.1);
        const learnKey =
          (this.spellKnowledge.rain || 0) <= (this.spellKnowledge.lightning || 0) ? "rain" : "lightning";
        this.spellKnowledge[learnKey] = Math.min(100, (this.spellKnowledge[learnKey] || 0) + 8);
        this.bond = Math.min(100, (this.bond || 0) + 2.5);
        this.mood = Math.min(100, (this.mood || 60) + 3);
        this.currentThought = "📖 Học hỏi (+8% Phép · +Bond)";
        if (particles) {
          particles.spawnText(tx, ty - 54, "📖 Học hỏi (+8% Phép)", "#8ceeff", 19);
        }
        return true;
      }

      if (act === "WORLD_MARKET") {
        this.worldActCooldowns.WORLD_MARKET = 30;
        this.playActionAnim("wolf_happy_pet", 1.0);
        target.marketTimer = Math.max(0.5, (target.marketTimer || 12) - 5);
        this.mood = Math.min(100, (this.mood || 60) + 2);
        this.currentThought = "🪙 Đắt khách! (-5s hồi Chợ)";
        if (particles) {
          particles.spawnText(tx, ty - 54, "🪙 Đắt khách! (-5s Chợ)", "#ffe27a", 19);
        }
        return true;
      }

      if (act === "WORLD_TOWER") {
        this.worldActCooldowns.WORLD_TOWER = 36;
        this.playActionAnim("wolf_roar_howl", 1.05);
        target.wolfBoostTimer = Math.max(target.wolfBoostTimer || 0, 10.0);
        if (sfx && typeof sfx.wolfHowl === "function") sfx.wolfHowl();
        this.currentThought = "🐺⚡ Tiếp sức Tháp! (-30% hồi đạn 10s)";
        if (particles) {
          particles.spawnRuneCircle(tx, ty, { radius: 58, color: "#7cf5ff", secondary: "#ffe27a", duration: 1.4, glyphs: 6 });
          particles.spawnText(tx, ty - 62, "🐺⚡ Tiếp sức Tháp! (-30% hồi đạn)", "#7cf5ff", 20);
        }
        return true;
      }

      if (act === "WORLD_GRANARY_BLESS") {
        this.worldActCooldowns.WORLD_GRANARY_BLESS = 36;
        this.playActionAnim("wolf_happy_pet", 1.0);
        this.mood = Math.min(100, (this.mood || 60) + 3.5);
        this.bond = Math.min(100, (this.bond || 0) + 1.5);
        if (typeof village.addMana === "function") village.addMana(4);
        this.currentThought = "🌾✨ Ban phước Kho Lúa!";
        if (particles) {
          particles.spawnText(tx, ty - 54, "🌾✨ Ban phước Kho Lúa!", "#ffe27a", 19);
        }
        return true;
      }

      if (act === "WORLD_GRANARY_STEAL") {
        this.worldActCooldowns.WORLD_GRANARY_STEAL = 32;
        this.playActionAnim("wolf_eat", 1.1);
        const stolen = Math.min(15, Math.max(0, Math.floor(village.grain || 0)));
        if (stolen > 0) {
          village.grain = Math.max(0, village.grain - stolen);
          this.hunger = Math.max(0, (this.hunger || 0) - 30);
          if (typeof this.shiftAlignment === "function") this.shiftAlignment(-1.5, particles, sfx);
          this.currentThought = `😈 Ăn vụng Kho Lúa (-${stolen} Lúa)`;
          if (particles) {
            particles.spawnText(tx, ty - 54, `😈 Ăn vụng -${stolen} Lúa`, "#ff7b54", 19);
          }
        }
        return true;
      }

      if (act === "WORLD_TREE_RUB") {
        this.worldActCooldowns.WORLD_TREE_RUB = 28;
        this.playActionAnim("wolf_yawn_stretch", 0.95);
        target.shakeTimer = 0.28;
        if (typeof village.addWood === "function") village.addWood(10);
        this.mood = Math.min(100, (this.mood || 60) + 2);
        this.currentThought = "🪵 Cọ lưng vào cây (+10 Gỗ)";
        if (particles) {
          particles.spawnText(tx, ty - 48, "🪵 +10 Gỗ", "#e8be72", 19);
        }
        return true;
      }

      if (act === "WORLD_ORE_SNIFF") {
        this.worldActCooldowns.WORLD_ORE_SNIFF = 30;
        this.playActionAnim("wolf_happy_pet", 0.95);
        target.shakeTimer = 0.25;
        if (typeof village.addStone === "function") village.addStone(12);
        if (typeof village.addMana === "function") village.addMana(4);
        this.currentThought = "🪨 Đánh hơi vỉa quặng (+12 Đá · +4 Đức Tin)";
        if (particles) particles.spawnText(tx, ty - 44, "🪨 +12 Đá · +4 Đức Tin", "#d8e0eb", 19);
        return true;
      }

      if (act === "WORLD_GRAIN_SPLASH") {
        this.worldActCooldowns.WORLD_GRAIN_SPLASH = 24;
        this.playActionAnim("wolf_cast_rain", 0.9);
        target.growScale = 1.0;
        target.harvestRegrow = false;
        target.shakeTimer = 0.22;
        this.mood = Math.min(100, (this.mood || 60) + 2.5);
        this.currentThought = "💧 Tưới lúa non lớn tức thì!";
        if (particles) {
          for (let i = 0; i < 6; i++) {
            particles.spawn(tx + (Math.random() - 0.5) * 20, ty - 14, {
              vx: (Math.random() - 0.5) * 32,
              vy: -24 - Math.random() * 18,
              size: 3.5,
              color: "#7cf5ff",
              life: 0.55,
            });
          }
          particles.spawnText(tx, ty - 42, "💧 Lúa non chín tức thì!", "#7cf5ff", 19);
        }
        return true;
      }

      return false;
    }

    /** Thực thi hiệu ứng gameplay & hình ảnh cho toàn bộ 20 Tương Tác Đảo */
    executeIslandInteraction(actObj, ctxObj = {}) {
      const { particles, sfx, village, villagers = [], enemies = [], onSpawnResource, sunState = null, onOceanFishing = null } = ctxObj;
      const act = actObj.action;
      const meta = ISLAND_INTERACTIONS[act] || { icon: "✦", anim: "wolf_happy_pet", good: true };
      const tx = actObj.targetPoint ? actObj.targetPoint.x : this.x;
      const ty = actObj.targetPoint ? actObj.targetPoint.y : this.y;

      this.activeIslandAction = null;
      this.targetPoint = null;
      this.targetEntity = null;
      this.aiState = "IDLE";
      this.decisionCooldown = 3.2 + Math.random() * 2.0;
      this.islandActionCooldowns[act] = 28 + Math.random() * 14;
      this.playActionAnim(meta.anim || "wolf_happy_pet", 0.95);
      if (meta.traits) {
        const mini = {};
        for (const [k, v] of Object.entries(meta.traits)) mini[k] = v * 0.35;
        this.shiftPersonality(mini);
      }

      const say = (text, color = "#9be8ff") => {
        const cleanText = String(text || "").trim();
        if (particles) {
          particles.spawnRing(this.x, this.y - 12, 92, color);
          particles.spawnText(this.x, this.y - this.drawHeight - 16, cleanText, color, 21);
        }
        this.currentThought = cleanText;
        const iconPrefix = meta && meta.icon ? String(meta.icon) : "";
        const alreadyHasIcon = Boolean(iconPrefix && cleanText.startsWith(iconPrefix));
        this.pushLog(alreadyHasIcon || !iconPrefix ? cleanText : `${iconPrefix} ${cleanText}`);
      };

      switch (act) {
        case "PRAY_ALTAR":
          if (village) village.addMana(18);
          this.addGrowth(1.0, particles, sfx);
          if (sfx) sfx.creatureBless();
          say("🙏 Cầu nguyện Đền Thờ (+18 Mana)", "#9be8ff");
          break;
        case "PLANT_SAPLING":
          if (onSpawnResource) onSpawnResource(Math.random() < 0.5 ? "tree" : "grain", this.x + this.facing * 26, this.y, true);
          this.shiftAlignment(+4, particles, sfx);
          this.addGrowth(0.9, particles, sfx);
          if (sfx) sfx.creatureBless();
          say("🌱 Sói tự gieo mầm xanh mới cho đảo!", "#8ef7c8");
          break;
        case "PLAY_WITH_CHILDREN": {
          const ch = actObj.targetEntity;
          if (ch && ch.alive && ch.isChild) ch.childGrowTimer = Math.max(0, (ch.childGrowTimer || 10) - 10);
          this.mood = Math.min(100, this.mood + 18);
          this.shiftAlignment(+5, particles, sfx);
          if (sfx) sfx.pet();
          say("👶 Chơi cùng trẻ nhỏ (trẻ lớn nhanh hơn!)", "#ffe27a");
          break;
        }
        case "FISH_AT_BEACH": {
          const tp = actObj.targetPoint || {};
          const wx = Number.isFinite(tp.waterX) ? tp.waterX : this.x + this.facing * 26;
          const wy = Number.isFinite(tp.waterY) ? tp.waterY : this.y + 18;
          const school = tp.fishSchool && tp.fishSchool.alive ? tp.fishSchool : null;
          this.updateFacing(wx - this.x);
          if (school) {
            school.alive = false;
            this.hunger = Math.max(0, this.hunger - 60);
            if (village) {
              village.addGrain(30, { skipMultiplier: true });
              village.addMana(18);
              village.petitionImpressivenessBonus = (village.petitionImpressivenessBonus || 0) + 8;
            }
            this.addGrowth(2.5, particles, sfx, { raw: true });
            if (sfx) sfx.growUp();
            if (particles) {
              particles.spawnRing(wx, wy, 76, "#ffe880");
              particles.spawnBurst(wx, wy, 16, ["#ffe880", "#7cf5ff", "#ffffff"], 95);
            }
            say(
              "🐟 SĂN LUỒNG CÁ THẦN! (-60 Đói · +30 Lúa · +18 Đức Tin · +8★ Uy Danh · +2.5% Lớn)",
              "#ffe880"
            );
          } else {
            this.hunger = Math.max(0, this.hunger - 35);
            if (village) village.addGrain(10, { skipMultiplier: true });
            this.addGrowth(1.0, particles, sfx);
            if (sfx) sfx.splash();
            if (particles) {
              particles.spawnRing(wx, wy, 48, "#7cf5ff");
              particles.spawnBurst(wx, wy, 10, ["#b5f8ff", "#7cf5ff", "#ffffff"], 70);
            }
            const srcLabel = tp.source === "stream" ? "bờ suối" : "mép biển";
            say(`🐟 Vồ cá sát ${srcLabel} (-35 Đói · +10 Lúa)`, "#7cf5ff");
          }
          if ((school || tp.source === "ocean") && typeof onOceanFishing === "function") {
            onOceanFishing({
              isFishSchool: Boolean(school),
              shoreX: this.x,
              shoreY: this.y,
              waterX: wx,
              waterY: wy,
            });
          }
          break;
        }
        case "HOWL_AT_NIGHT": {
          const isNight = Boolean(sunState && (sunState.nightFactor > 0.45 || sunState.nightRatio > 0.35));
          this.nightAtkBuffTimer = isNight ? 37.5 : 25;
          if (isNight && village) {
            village.addMana(10);
          }
          this.spawnRoarWaves(this.isEvil());
          enemies.forEach((e) => {
            if (e.alive) e.speed = Math.max(24, (e.speed || 48) * 0.82);
          });
          if (sfx) sfx.creatureBless();
          say(
            isNight
              ? "🌙 Hú gọi linh khí đêm sâu (+50% thời gian ATK · +10 Đức Tin · làm chậm địch)"
              : "🌙 Hú gọi linh khí ban đêm (+15% ATK · làm chậm địch)",
            "#b9a8ff"
          );
          break;
        }
        case "MEDITATE_SHRINE":
          this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.25));
          this.energy = Math.min(100, this.energy + 28);
          this.addGrowth(1.5, particles, sfx);
          if (sfx) sfx.pet();
          say("🧘 Thiền định tích thần lực (+25% HP · +1.5% Lớn)", "#9be8ff");
          break;
        case "RAID_GRANARY":
          this.hunger = Math.max(0, this.hunger - 50);
          if (village) village.grain = Math.max(0, village.grain - 15);
          this.addGrowth(1.0, particles, sfx);
          this.shiftAlignment(-6, particles, sfx);
          if (sfx) sfx.eat(false);
          say("🌾 Ăn vụng Kho Lúa (-50 Đói · -15 Lúa kho)", "#ffb26b");
          break;
        case "UPROOT_TREE": {
          const tr = actObj.targetEntity;
          if (tr && tr.alive) tr.alive = false;
          if (!this.isEvil()) {
            if (village) village.addWood(22, { skipMultiplier: true });
            say("🌲 Nhổ cây cổ thụ vác về kho (+22 Gỗ)", "#8ef7c8");
          } else {
            villagers.forEach((v) => {
              if (v.alive && Math.hypot(v.x - this.x, v.y - this.y) < 220) {
                v.workBoostTimer = 18;
                v.workBoostKind = "fear";
              }
            });
            this.shiftAlignment(-5, particles, sfx);
            say("🌲 Nhổ cây thị uy! Dân khiếp sợ làm nhanh hơn!", "#ff8866");
          }
          if (sfx) sfx.slap();
          break;
        }
        case "REPAIR_BUILDING": {
          const b = actObj.targetEntity;
          if (b && b.alive) b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.6));
          this.shiftAlignment(+5, particles, sfx);
          if (sfx) sfx.creatureBless();
          say("🔨 Thần lực sửa chữa công trình (+60% HP)", "#8ef7c8");
          break;
        }
        case "BLESS_WINDMILL":
          if (village) village.addGrain(20, { skipMultiplier: true });
          villagers.forEach((v) => {
            if (v.alive && v.profession === "farmer") {
              v.workBoostTimer = 18;
              v.workBoostKind = "bless";
            }
          });
          this.shiftAlignment(+2, particles, sfx);
          if (sfx) sfx.creatureBless();
          say("🌬 Thổi gió xoay Cối Xay (+20 Lúa · tăng tốc Nông Dân)", "#ffe27a");
          break;
        case "DIG_ORE_CRYSTAL":
          if (village) {
            village.addStone(18, { skipMultiplier: true });
            village.addMana(8);
          }
          this.shiftAlignment(+1.5, particles, sfx);
          if (sfx) sfx.pickup();
          if (particles) {
            particles.spawnBurst(tx, ty - 8, 12, ["#b8d9ff", "#d4e6f7", "#8899aa"], 85);
          }
          say("⛏ Phá vỉa đá Khu Mỏ Đông (+18 Đá · +8 Đức Tin)", "#b8d9ff");
          break;
        case "PATROL_SHORE":
          if (village) village.addMana(12);
          this.shiftAlignment(+2, particles, sfx);
          this.spawnRoarWaves(this.isEvil());
          if (sfx) sfx.creatureBless();
          say("🗼 Tuần tra bờ biển & nạp sáng Tháp Canh (+12 Đức Tin)", "#9be8ff");
          break;
        case "CHEER_VILLAGERS":
          villagers.forEach((v) => {
            if (v.alive && Math.hypot(v.x - this.x, v.y - this.y) < 240) {
              v.workBoostTimer = 18;
              v.workBoostKind = "bless";
            }
          });
          this.shiftAlignment(+4, particles, sfx);
          if (sfx) sfx.pet();
          say("💚 Cổ vũ dân làng (tốc độ làm việc x1.5)", "#8ef7c8");
          break;
        case "CALL_WORSHIP":
          if (village) village.addMana(16);
          this.shiftAlignment(+2, particles, sfx);
          this.spawnRoarWaves(this.isEvil());
          if (sfx) sfx.creatureBless();
          say("🔔 Hú gọi dân tụ về Đền cầu nguyện (+16 Đức Tin)", "#ffe27a");
          break;
        case "SNACK_OFFERING":
          if (village) village.mana = Math.max(0, village.mana - 10);
          this.hunger = Math.max(0, this.hunger - 35);
          this.mood = 100;
          this.addGrowth(2.0, particles, sfx);
          this.shiftAlignment(-3, particles, sfx);
          if (sfx) sfx.eat(false);
          say("🍯 Ăn vụng lễ vật trước Đền (-10M · +2% Lớn)", "#ffd27a");
          break;
        case "WHIP_WORK_ETHIC":
          villagers.forEach((v) => {
            if (v.alive && Math.hypot(v.x - this.x, v.y - this.y) < 250) {
              v.workBoostTimer = 20;
              v.workBoostKind = "fear";
            }
          });
          this.shiftAlignment(-5, particles, sfx);
          this.spawnRoarWaves(this.isEvil());
          if (sfx) sfx.slap();
          say("🔥 Gầm thúc ép dân lao động (+60% tốc độ)", "#ff7c61");
          break;
        case "SCAVENGE_BEACH":
          if (village) {
            village.addWood(12, { skipMultiplier: true });
            village.addStone(8, { skipMultiplier: true });
            village.addMana(12);
          }
          this.shiftAlignment(+1.5, particles, sfx);
          if (sfx) sfx.pickup();
          if (particles) {
            particles.spawnBurst(this.x + this.facing * 14, this.y + 4, 10, ["#f2d08b", "#ffe27a", "#d4a862"], 68);
          }
          say("⚓ Bới kho báu bờ cát (+12 Gỗ · +8 Đá · +12 Đức Tin)", "#ffe27a");
          break;
        case "TAUNT_RAIDERS":
          this.tauntShieldTimer = 12;
          this.hp = Math.min(this.maxHp, this.hp + 25);
          this.spawnRoarWaves(this.isEvil());
          enemies.forEach((e) => {
            if (e.alive) e.targetEntity = this;
          });
          if (sfx) sfx.creatureBless();
          say("🛡 Gầm khiêu khích hút toàn bộ quái biển!", "#7cf5ff");
          break;
        case "DEVOUR_SOUL":
          this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.3));
          this.hunger = Math.max(0, this.hunger - 25);
          this.addGrowth(1.2, particles, sfx);
          this.addUltCharge(14);
          this.shiftAlignment(-6, particles, sfx);
          if (sfx) sfx.eat(true);
          say("💀 Hấp thụ tinh hạch quái biển (+30% HP · +14% Nộ)", "#ff7c9c");
          break;
        case "SUNBATHE_MEADOW":
          this.energy = Math.min(100, this.energy + 32);
          this.mood = Math.min(100, this.mood + 25);
          if (sfx) sfx.pet();
          say("☀ Phơi nắng bình yên giữa đồng cỏ (+32 Năng lượng)", "#ffe880");
          break;
        case "NIGHT_WATCH_ALTAR":
          if (village) village.addMana(16);
          this.bond = Math.min(100, (this.bond || 0) + 6);
          if (sfx) sfx.creatureBless();
          say("🕯 Canh giấc cho Đền Thờ suốt đêm (+16 Đức Tin)", "#9be8ff");
          break;
        case "MEDITATE_WONDER":
          if (village) village.addMana(20);
          this.addUltCharge(14);
          this.energy = Math.min(100, this.energy + 22);
          if (sfx) sfx.creatureBless();
          say("✨ Thiền định cạnh Kỳ Quan, linh khí dâng tràn!", "#c7a8ff");
          break;
        case "SCARE_STRANGER_BOAT":
          this.addUltCharge(18);
          this.spawnRoarWaves(this.isEvil());
          if (sfx) sfx.learn(false);
          say("⛵ Gầm rống xua đuổi thuyền lạ ngoài khơi!", "#ff9b7a");
          break;
        case "SHARE_FISH_CHILDREN":
          this.mood = Math.min(100, this.mood + 20);
          this.bond = Math.min(100, (this.bond || 0) + 8);
          if (village) village.addGrain(8, { skipMultiplier: true });
          if (sfx) sfx.pet();
          say("🐟 Chia cá tươi cho lũ trẻ trong làng!", "#8ef7c8");
          break;
        case "PATROL_QUARRY":
          if (village) village.addStone(14, { skipMultiplier: true });
          this.addGrowth(0.8, particles, sfx);
          if (sfx) sfx.pickup();
          say("⛏ Tuần tra khu mỏ đá, thợ mỏ yên tâm khai thác!", "#ffd580");
          break;
        case "STALK_SAND_SHORE":
          this.addUltCharge(16);
          this.energy = Math.min(100, this.energy + 18);
          if (sfx) sfx.splash();
          say("🐾 Rình mồi dọc bãi cát, bản năng thêm sắc bén!", "#ffe27a");
          break;
        default:
          say(`${meta.icon} Hoàn thành ${ACTION_LABELS[act] || act}`, "#9be8ff");
      }
    }

    /** Can thiệp tức thì trong lúc Bong bóng suy nghĩ (THINKING) đang hiện: Vuốt ve (✓ +15) / Tát (✗ -20 & Hủy) */
    resolveThinking(approved, ctxObj = {}) {
      if (this.aiState !== "THINKING" || !this.thinking) return false;
      const { particles, sfx, island } = ctxObj;
      const plan = this.thinking;
      const act = plan.action;

      if (approved) {
        this.thoughtFeedback = { kind: "approve", iconKind: plan.iconKind, timer: 1.25 };
        if (act && this.weights[act] !== undefined) {
          // +15% trên thang trọng số RL (0..3.0 -> +0.45)
          this.weights[act] = Math.min(3.0, Number((this.weights[act] + 0.45).toFixed(2)));
          delete this.forbiddenTimers[act];
        }
        this.happyTimer = 0.65;
        this.mood = Math.min(100, this.mood + 10);
        if (!plan.spellKey) {
          this.playActionAnim("wolf_happy_pet", 0.72);
        }
        if (sfx) sfx.learn(true);
        if (particles) {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 20,
            `✓ ĐỒNG Ý! ${ACTION_LABELS[act] || ""} (+15)`,
            "#72f09c",
            24
          );
        }
        this.pushLog(`✓ Đồng ý "${ACTION_LABELS[act]}" (+15) -> Sói hào hứng làm ngay!`);
        this.commitThinking(ctxObj);
      } else {
        this.thinking = null;
        this.thoughtFeedback = { kind: "reject", iconKind: plan.iconKind, timer: 1.4 };
        if (act && this.weights[act] !== undefined) {
          // -20% trên thang trọng số RL (0..3.0 -> -0.60)
          this.weights[act] = Math.max(0.05, Number((this.weights[act] - 0.6).toFixed(2)));
        }
        const tx = plan.targetEntity ? plan.targetEntity.x : plan.targetPoint ? plan.targetPoint.x : this.x + this.facing * 60;
        const ty = plan.targetEntity ? plan.targetEntity.y : plan.targetPoint ? plan.targetPoint.y : this.y;
        const awayAng = Math.atan2(this.y - ty, this.x - tx);
        const rx = this.x + Math.cos(awayAng) * 115;
        const ry = this.y + Math.sin(awayAng) * 85;
        this.retreatPoint =
          island && island.isOnLand(rx, ry) ? { x: rx, y: ry } : { x: this.homeX, y: this.homeY };

        this.targetEntity = null;
        this.carryingType = null;
        this.workAura = null;
        this.workAuraTimer = 0;
        this.shameTimer = 1.5;
        this.playActionAnim("wolf_hurt_shame", 0.75);
        this.updateDirection(Math.cos(awayAng) * 80, Math.sin(awayAng) * 80);
        this.aiState = "RETREAT_SHAME";
        this.decisionCooldown = 4.5;
        this.currentThought = `✗ Bị ngăn cản! Con sẽ không ${ACTION_LABELS[act] || "làm thế"} nữa...`;
        if (sfx) sfx.learn(false);
        if (particles) {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 20,
            `✗ HỦY BỎ! ${ACTION_LABELS[act] || ""} (-20)`,
            "#ff5938",
            24
          );
        }
        this.pushLog(`✗ Ngăn cản "${ACTION_LABELS[act]}" (-20) -> Sói hủy bỏ & quay đầu bỏ đi.`);
      }
      return true;
    }

    /** Đút ăn trực tiếp từ Bàn tay Thần */
    feedFromHand(entity, particles, sfx, onVillagerEaten) {
      if (!entity || !entity.alive) return false;
      const isGrain = entity.entityType === "resource" && entity.kind === "grain";
      const isSeaMeat = entity.entityType === "resource" && entity.kind === "sea_meat";
      const isKrakenMeat = entity.entityType === "resource" && entity.kind === "kraken_meat";
      const isFeast = entity.entityType === "resource" && entity.kind === "feast";
      const isVillager = entity.entityType === "villager";
      if (!isGrain && !isSeaMeat && !isKrakenMeat && !isFeast && !isVillager) return false;

      if (this.aiState === "SLEEPING") {
        this.aiState = "IDLE";
      }
      this.everydayState = null;

      entity.alive = false;
      this.playActionAnim("wolf_eat", 0.78);
      const hungerDrop = isKrakenMeat ? 72 : isFeast ? 68 : isSeaMeat ? 58 : isVillager ? 58 : 48;
      const growthGain = isKrakenMeat ? 5.5 : isFeast ? 4.2 : isSeaMeat ? 3.4 : isVillager ? 2.0 : 1.6;
      this.hunger = Math.max(0, this.hunger - hungerDrop);
      this.mood = Math.min(100, this.mood + (isKrakenMeat ? 24 : isFeast ? 22 : 14));
      this.bond = Math.min(100, this.bond + (isKrakenMeat ? 16 : isFeast ? 14 : 9));
      this.happyTimer = 0.7;
      if (isKrakenMeat) {
        this.addGrowth(growthGain, particles, sfx, { raw: true });
        this.heal(Math.max(20, Math.round(this.maxHp * 0.4)), particles);
        this.addUltCharge(45);
      } else {
        this.addGrowth(growthGain, particles, sfx);
      }

      const action = isVillager ? "EAT_VILLAGER" : "EAT_GRAIN";
      this.weights[action] = Math.min(3.0, Number((this.weights[action] + 0.25).toFixed(2)));

      if (sfx) sfx.eat(isVillager);
      if (isVillager) {
        this.shiftAlignment(-16, particles, sfx);
        this.currentThought = "Vừa được đút ăn Dân làng!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 12, "ĐÚT ĂN DÂN LÀNG!", "#ff6647", 25);
        }
        this.pushLog("Được đút ăn Dân làng -> +Ác & +Thích ăn dân.");
        if (onVillagerEaten) onVillagerEaten(entity);
      } else if (isKrakenMeat) {
        this.shiftAlignment(+6, particles, sfx);
        this.currentThought = "✨ Thịt Kraken Phát Sáng chứa linh khí đại dương! Sức mạnh bùng nổ!";
        if (particles) {
          this.spawnNoblePraiseVfx(particles);
          particles.spawnRing(this.x, this.y - 12, 92, "#4ef5dc");
          particles.spawnBurst(this.x, this.y - 18, 16, ["#4ef5dc", "#ffe57a", "#ffffff"], 82);
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 14,
            "✨ THỊT KRAKEN! +5.5% Lớn · +40% HP · +45% Nộ!",
            "#62ffe4",
            25
          );
        }
        this.pushLog("✨ Thưởng thức Thịt Kraken Phát Sáng (+5.5% Lớn, +40% HP, +45% Nộ)!");
      } else if (isFeast) {
        this.shiftAlignment(+8, particles, sfx);
        this.shiftPersonality({ kindness: +3 }, particles, null);
        this.currentThought = "Mâm Lễ Vật Lễ Hội ngon tuyệt! Tạ ơn Thần & Dân làng!";
        if (particles) {
          this.spawnNoblePraiseVfx(particles);
          particles.spawnText(this.x, this.y - this.drawHeight - 12, "🏮 Ăn Mâm Lễ Vật (+4.2% Lớn)", "#ffe880", 24);
        }
        this.pushLog("Thưởng thức Mâm Lễ Vật Lễ Hội (+4.2% Lớn, +8 Thiện).");
      } else if (isSeaMeat) {
        this.shiftAlignment(+4, particles, sfx);
        this.currentThought = "Thịt Hải Quái săn chắc quá! Sức mạnh dâng trào!";
        if (particles) {
          this.spawnNoblePraiseVfx(particles);
          particles.spawnText(this.x, this.y - this.drawHeight - 12, "🍖 Thịt Hải Quái (+3.4% Lớn)", "#ff9c7a", 24);
        }
        this.pushLog("Ăn Thịt Hải Quái săn được (+3.4% Lớn).");
      } else {
        this.shiftAlignment(+6, particles, sfx);
        this.currentThought = "Ngon miệng! Cảm ơn Thần đã ban Ngũ cốc.";
        if (particles) {
          this.spawnNoblePraiseVfx(particles);
          particles.spawnText(this.x, this.y - this.drawHeight - 12, "Đút ăn Ngũ cốc (+1.6% Lớn)", "#ffe27a", 23);
        }
        this.pushLog("Được đút ăn Ngũ cốc -> +Thiện & +1.6% trưởng thành.");
      }

      this.openLearningWindow(action);
      return true;
    }

    /** Sói quan sát Thần giúp xây / thả gỗ đá cho công trình trong bán kính <= 320px -> học theo ngay! */
    observeGodBuildHelp(building, particles, sfx) {
      if (!building || !building.alive || building.built) return false;
      if (this.isStunned() || this.waveCombatLock || this.aiState === "COMBAT") return false;
      if ((this._observeBuildCd || 0) > 0) return false;
      const dist = Math.hypot(building.x - this.x, building.y - this.y);
      if (dist > 320) return false;

      this._observeBuildCd = 4.0;
      this.shapingInteractions = (this.shapingInteractions || 0) + 1;
      this.everydayState = null;
      this.bond = Math.min(100, (this.bond || 0) + 4);
      this.mood = Math.min(100, (this.mood || 0) + 5);
      this.weights.HELP_VILLAGE = Math.min(3.0, Number(((this.weights.HELP_VILLAGE || 1.2) + 0.14).toFixed(2)));
      this.startSupportJob("build", building);
      this.currentThought = "💡 Học theo Thần! Chạy tới phụ xây công trình ngay!";
      if (sfx) sfx.pet();
      if (particles) {
        particles.spawnRing(this.x, this.y - 10, 56, "#ffe880");
        particles.spawnText(this.x, this.y - this.drawHeight - 16, "💡 Học theo Thần!", "#ffe880", 23);
      }
      this.pushLog("💡 Quan sát Thần giúp xây công trình -> +Thiện cảm & chạy tới phụ xây ngay!");
      return true;
    }

    /**
     * Sói quan sát Bàn Tay Thần làm mẫu việc làng trong bán kính <= 340px:
     * - "gather": Thả Gỗ / Đá / Lúa vào Kho Lúa hoặc Đền Thờ -> học thói quen tự gom tài nguyên
     * - "inspire": Nhấc-thả dân đổi nghề -> học thói quen tuần tra cổ vũ dân lao động
     */
    observeGodHandDeed(kind, sx, sy, particles, sfx) {
      if (kind !== "gather" && kind !== "inspire") return false;
      if (this.isStunned() || this.waveCombatLock || this.aiState === "COMBAT") return false;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (this._lastHabitObserveMs && now - this._lastHabitObserveMs < 2400) return false;
      const dist = Math.hypot((sx || this.x) - this.x, (sy || this.y) - this.y);
      if (dist > 340) return false;

      if (!this.learnedHabits) this.learnedHabits = { gather: 0, inspire: 0 };
      const prev = Math.max(0, Math.min(100, Number(this.learnedHabits[kind]) || 0));
      this._lastHabitObserveMs = now;
      this.shapingInteractions = (this.shapingInteractions || 0) + 1;

      const next = Math.min(100, prev >= 100 ? 100 : prev + 34);
      this.learnedHabits[kind] = next;
      this.bond = Math.min(100, (this.bond || 0) + 3);
      this.mood = Math.min(100, (this.mood || 0) + 4);

      if (kind === "gather") {
        this.weights.HELP_VILLAGE = Math.min(3.0, Number(((this.weights.HELP_VILLAGE || 1.2) + 0.16).toFixed(2)));
        this.shiftPersonality({ diligence: 3 }, particles, null);
      } else {
        this.weights.ENTERTAIN_VILLAGERS = Math.min(3.0, Number(((this.weights.ENTERTAIN_VILLAGERS || 1.0) + 0.16).toFixed(2)));
        this.shiftPersonality({ kindness: 3 }, particles, null);
      }

      const label = kind === "gather" ? "📦 Gom Tài Nguyên" : "🌾 Cổ Vũ Làng";
      const masteredNow = prev < 100 && next >= 100;
      this.currentThought = masteredNow
        ? `✨ Đã thành thạo ${label} theo mẫu của Thần!`
        : `👀 Đang học ${label} (${next}%) từ Bàn Tay Thần!`;

      if (sfx) sfx.learn ? sfx.learn(true) : sfx.pet && sfx.pet();
      if (particles) {
        particles.spawnRing(this.x, this.y - 12, masteredNow ? 84 : 52, masteredNow ? "#ffe880" : "#8ef7c8");
        particles.spawnText(
          this.x,
          this.y - this.drawHeight - 18,
          masteredNow ? `✨ SÓI THÀNH THẠO ${label.toUpperCase()}!` : `👀 Học ${label} (${next}%)`,
          masteredNow ? "#ffe880" : "#9ef7d4",
          masteredNow ? 23 : 20
        );
      }
      if (masteredNow) {
        this.addGrowth(2.0, particles, null);
        this.pushLog(`✨ Sói học xong thói quen ${label} (100%) nhờ quan sát Bàn Tay Thần làm mẫu!`);
      } else if (prev < 100) {
        this.pushLog(`👀 Sói quan sát Bàn Tay Thần -> tiến độ ${label}: ${next}%.`);
      }
      return { learned: true, kind, pct: next, masteredNow };
    }

    /** Nhận thấy người chơi ném gỗ/cây/đá ra bãi đất trống (120–420px) -> chạy đi nhặt chơi (Fetch!) */
    noticeThrownRock(item, particles, opts = {}) {
      const toyKinds = ["rock", "stone", "ore", "tree", "wood"];
      if (!item || !item.alive || !toyKinds.includes(item.kind)) return false;
      if (
        this.waveCombatLock ||
        this.aiState === "COMBAT" ||
        this.aiState === "SLEEPING" ||
        this.energy < 18 ||
        this.hunger > 85 ||
        (this.fetchCooldown || 0) > 0
      ) {
        return false;
      }
      const targetX = Number.isFinite(opts.landX) ? opts.landX : item.x;
      const targetY = Number.isFinite(opts.landY) ? opts.landY : item.y;
      const dist = Math.hypot(targetX - this.x, targetY - this.y);
      if (opts.checkRange !== false && (dist < 120 || dist > 420)) {
        return false;
      }

      this.aiState = "FETCH_ROCK";
      this.targetEntity = item;
      this._fetchToyKind = item.kind;
      this.currentThought = "🐾 Chơi nhặt đồ với Thần nào!";
      if (particles) {
        particles.spawnText(this.x, this.y - this.drawHeight - 14, "🐾 Chơi nhặt đồ với Thần nào!", "#aef7ff", 22);
      }
      return true;
    }

    /** Tương tác VUỐT VE — Khí chất Thần Thú điềm tĩnh, gật đầu tôn kính thay vì nhảy nhót bắn tim */
    onPet(particles, sfx, extraCtx = {}) {
      this.shapingInteractions = (this.shapingInteractions || 0) + 1;
      this.happyTimer = 0.85;
      this.playActionAnim("wolf_happy_pet", 1.05);
      this.mood = Math.min(100, this.mood + 10);
      this.bond = Math.min(100, this.bond + 8);
      this.shiftAlignment(+6, particles, sfx);
      this.shiftPersonality({ kindness: 4 }, particles, null);
      this.observeGodHand("pet");
      this.rememberEvent("Được Ngài vuốt ve khích lệ", "warm", extraCtx.wave || 0);
      if (sfx) sfx.pet();

      this.spawnNoblePraiseVfx(particles);

      // Can thiệp tức thì nếu đang hiện Bong bóng suy nghĩ (THINKING) -> ✓ Đồng ý (+15) & Làm ngay!
      if (this.aiState === "THINKING" && this.thinking) {
        this.resolveThinking(true, { ...extraCtx, particles, sfx });
        return;
      }

      if (this.applyPetPraiseBonus(particles, sfx)) {
        return;
      }

      if (this.learningWindow && this.learningWindow.timer > 0) {
        const act = this.learningWindow.action;
        this.weights[act] = Math.min(3.0, Number((this.weights[act] + 0.45).toFixed(2)));
        this.learningWindow.feedbackCount += 1;
        this.learningWindow.timer = Math.min(this.learningWindow.timer, 3.5);
        this.addGrowth(0.6, particles, sfx);
        if (sfx) sfx.learn(true);
        if (particles) {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 16,
            `+KHEN: ${ACTION_LABELS[act]} (${this.weights[act].toFixed(2)})`,
            "#8ef7c8",
            22
          );
        }
        this.pushLog(`Khen "${ACTION_LABELS[act]}" -> ${this.weights[act].toFixed(2)}`);
      }
    }

    /** Tương tác TÁT */
    onSlap(swipeVx, swipeVy, particles, sfx, triggerShake, extraCtx = {}) {
      this.shapingInteractions = (this.shapingInteractions || 0) + 1;
      this.slapFlash = 0.34;
      this.happyTimer = 0;
      this.shameTimer = Math.max(this.shameTimer, 0.9);
      this.playActionAnim("wolf_hurt_shame", 0.78);
      this.mood = Math.max(0, this.mood - 15);
      this.bond = Math.max(-100, this.bond - 12);

      if (this.aiState === "SLEEPING") {
        this.aiState = "IDLE";
        this.currentThought = "Bị đánh thức đột ngột!";
      }

      const spd = Math.hypot(swipeVx, swipeVy) || 1;
      this.recoilVx = (swipeVx / spd) * 190;
      this.recoilVy = (swipeVy / spd) * 95;

      this.shiftAlignment(-10, particles, sfx);
      this.shiftPersonality({ kindness: -4, diligence: 2 }, particles, null);
      this.observeGodHand("slap");
      this.rememberEvent("Bị Ngài đánh răn đe nặng tay", "fierce", extraCtx.wave || 0);
      if (sfx) sfx.slap();
      if (triggerShake) triggerShake(11, 0.28);

      if (particles) {
        particles.spawnText(this.x, this.y - this.drawHeight * 0.72, "BỐP!", "#ff5938", 38);
        particles.spawnRing(this.x, this.y - this.drawHeight * 0.38, 86, "#ff7b47");
        for (let i = 0; i < 12; i++) {
          const ang = Math.random() * Math.PI * 2;
          particles.spawn(this.x, this.y - this.drawHeight * 0.42, {
            vx: Math.cos(ang) * (75 + Math.random() * 95),
            vy: Math.sin(ang) * (65 + Math.random() * 85),
            size: 5,
            color: i % 2 === 0 ? "#ffe27a" : "#ff5238",
            life: 0.42,
          });
        }
      }

      // Can thiệp tức thì nếu đang hiện Bong bóng suy nghĩ (THINKING) -> ✗ Hủy hành động (-20) & Bỏ đi!
      if (this.aiState === "THINKING" && this.thinking) {
        this.resolveThinking(false, { ...extraCtx, particles, sfx });
        return;
      }

      // Ngắt hành vi đang làm khi bị tát
      if (this.aiState !== "IDLE" && this.aiState !== "COMMAND_MOVE") {
        this.aiState = "IDLE";
        this.targetEntity = null;
        this.carryingType = null;
        this.decisionCooldown = 5.0;
      }

      if (this.learningWindow && this.learningWindow.timer > 0) {
        const act = this.learningWindow.action;
        this.weights[act] = Math.max(0.1, Number((this.weights[act] - 0.6).toFixed(2)));
        this.learningWindow.feedbackCount += 1;
        this.learningWindow.timer = Math.min(this.learningWindow.timer, 3.5);
        if (sfx) sfx.learn(false);
        if (particles) {
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 16,
            `-PHẠT: ${ACTION_LABELS[act]} (${this.weights[act].toFixed(2)})`,
            "#ff8e6e",
            22
          );
        }
        this.pushLog(`Tát phạt "${ACTION_LABELS[act]}" -> ${this.weights[act].toFixed(2)}`);
      }
    }

    isActionForbidden(action) {
      return (this.habitDecrees && this.habitDecrees[action] === "forbid") || (this.forbiddenTimers[action] || 0) > 0;
    }

    /**
     * Áp dụng 1 trong 4 Công cụ Huấn luyện tối ưu (2 Mức Thưởng + 2 Mức Phạt):
     * (Tự động hỗ trợ can thiệp tức thì ✓ / ✗ nếu Sói đang trong trạng thái THINKING!)
     */
    applyTrainingTool(toolId, ctxObj) {
      const { particles, sfx, triggerShake, village, swipeVx = 400, swipeVy = -80 } = ctxObj;
      const IMPROVE_COUNTERPART = {
        EAT_VILLAGER: "EAT_GRAIN",
        SMASH_BUILDING: "HELP_VILLAGE",
        TERRORIZE_VILLAGERS: "ENTERTAIN_VILLAGERS",
        CAST_LIGHTNING: "CAST_RAIN",
      };

      const normTool =
        toolId === "reward" || toolId === "reward_help" || toolId === "reward_spark"
          ? "reward"
          : toolId === "punish" || toolId === "punish_improve" || toolId === "punish_scar"
          ? "punish"
          : null;

      // 1. ✨ THƯỞNG (Khen uy nghiêm — 1–2 lần thành thói quen; chỉ cộng % Lớn khi khen đúng hành vi vừa làm!)
      if (normTool === "reward") {
        if (this.aiState === "SLEEPING") this.aiState = "IDLE";
        this.happyTimer = 0.85;
        this.danceTimer = 0;
        this.shameTimer = 0;
        this.playActionAnim("wolf_happy_pet", 1.0);
        this.mood = Math.min(100, this.mood + 10);
        this.bond = Math.min(100, this.bond + 8);
        this.energy = Math.min(100, this.energy + 8);
        this.shiftAlignment(+5, particles, sfx);
        if (sfx) sfx.pet();
        this.spawnNoblePraiseVfx(particles);

        if (this.aiState === "THINKING" && this.thinking) {
          const act = this.thinking.action;
          if (act && typeof this.weights[act] === "number") {
            this.weights[act] = Math.min(3.0, Number((this.weights[act] + 1.15).toFixed(2)));
            delete this.forbiddenTimers[act];
          }
          this.creativity = Math.min(100, this.creativity + 12);
          this.spellCooldown = Math.max(0, this.spellCooldown - 3);
          this.heal(25);
          this.addGrowth(2.5, particles, sfx);
          this.resolveThinking(true, ctxObj);
          return true;
        }

        if (this.applyPetPraiseBonus(particles, sfx)) {
          return true;
        }

        if (this.learningWindow && this.learningWindow.timer > 0) {
          const act = this.learningWindow.action;
          const canGainGrowth = this.learningWindow.feedbackCount < 2;
          if (act && typeof this.weights[act] === "number") {
            this.weights[act] = Math.min(3.0, Number((this.weights[act] + 1.15).toFixed(2)));
            delete this.forbiddenTimers[act];
            this.learningWindow.feedbackCount += 1;
            this.learningWindow.timer = Math.min(this.learningWindow.timer, 2.5);
            if (canGainGrowth) {
              this.creativity = Math.min(100, this.creativity + 12);
              this.spellCooldown = Math.max(0, this.spellCooldown - 3);
              this.heal(25);
              this.addGrowth(2.5, particles, sfx);
            }
            if (sfx) sfx.learn(true);
            if (particles) {
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 18,
                `✨ THƯỞNG THÓI QUEN: ${ACTION_LABELS[act] || act} (${this.weights[act].toFixed(2)})`,
                "#ffe27a",
                22
              );
            }
            this.currentThought = "Nhận ân thưởng từ Thần — ghi nhớ thói quen này!";
            this.pushLog(`✨ Thưởng "${ACTION_LABELS[act] || act}" -> ${this.weights[act].toFixed(2)}${canGainGrowth ? " (+2.5% Lớn)" : ""}.`);
          }
        } else {
          this.currentThought = "Thần khen ngợi — tinh thần phấn chấn hơn!";
          if (particles) {
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "✨ KHEN NGỢI (+Tâm trạng · +Gắn kết)", "#a8f7ff", 20);
          }
          this.pushLog("✨ Khen ngợi Thần Thú (+Tâm trạng, +Gắn kết).");
        }
        return true;
      }

      // 2. ⚡ PHẠT (Răn đe dứt khoát — 1–2 lần bỏ hẳn thói xấu & khóa hành vi 90s!)
      if (normTool === "punish") {
        this.shockTimer = 0.5;
        this.slapFlash = 0.38;
        this.shameTimer = 1.0;
        this.happyTimer = 0;
        this.playActionAnim("wolf_hurt_shame", 0.82);
        this.mood = Math.max(0, this.mood - 12);
        this.bond = Math.max(-100, this.bond - 10);

        const spd = Math.hypot(swipeVx, swipeVy) || 1;
        this.recoilVx = (swipeVx / spd) * 190;
        this.recoilVy = (swipeVy / spd) * 85;

        this.shiftAlignment(-8, particles, sfx);
        if (sfx) sfx.whip();
        if (triggerShake) triggerShake(11, 0.28);

        if (particles) {
          particles.spawnRing(this.x, this.y - this.drawHeight * 0.38, 108, "#ff4d38");
          for (let i = 0; i < 12; i++) {
            const ang = Math.random() * Math.PI * 2;
            particles.spawn(this.x, this.y - this.drawHeight * 0.45, {
              vx: Math.cos(ang) * (80 + Math.random() * 100),
              vy: Math.sin(ang) * (60 + Math.random() * 80),
              size: 4,
              color: i % 2 === 0 ? "#aef7ff" : "#ff472b",
              life: 0.44,
            });
          }
        }

        if (this.aiState === "THINKING" && this.thinking) {
          const act = this.thinking.action;
          if (act && typeof this.weights[act] === "number") {
            this.weights[act] = Math.max(0.05, Number((this.weights[act] - 1.25).toFixed(2)));
            this.forbiddenTimers[act] = 90.0;
            const goodCounterpart = IMPROVE_COUNTERPART[act];
            if (goodCounterpart && typeof this.weights[goodCounterpart] === "number") {
              this.weights[goodCounterpart] = Math.min(3.0, Number((this.weights[goodCounterpart] + 0.5).toFixed(2)));
            }
          }
          this.resolveThinking(false, ctxObj);
          return true;
        }

        this.currentThought = "Đã ghi nhớ lời răn dạy — sẽ không tái phạm!";
        if (this.aiState === "SLEEPING") this.aiState = "IDLE";
        if (this.aiState !== "IDLE" && this.aiState !== "COMMAND_MOVE") {
          this.aiState = "IDLE";
          this.targetEntity = null;
          this.carryingType = null;
          this.decisionCooldown = 5.5;
        }

        if (this.learningWindow && this.learningWindow.timer > 0) {
          const act = this.learningWindow.action;
          if (act && typeof this.weights[act] === "number") {
            this.weights[act] = Math.max(0.05, Number((this.weights[act] - 1.25).toFixed(2)));
            this.forbiddenTimers[act] = 90.0;
            const goodCounterpart = IMPROVE_COUNTERPART[act];
            if (goodCounterpart && typeof this.weights[goodCounterpart] === "number") {
              this.weights[goodCounterpart] = Math.min(3.0, Number((this.weights[goodCounterpart] + 0.5).toFixed(2)));
            }
            this.learningWindow.feedbackCount += 1;
            this.learningWindow.timer = Math.min(this.learningWindow.timer, 2.5);
            if (sfx) sfx.learn(false);
            if (particles) {
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 18,
                `⚡ PHẠT KHÓA 90s: ${ACTION_LABELS[act] || act} (${this.weights[act].toFixed(2)})`,
                "#ff5c47",
                22
              );
            }
            this.pushLog(`⚡ Phạt: bỏ "${ACTION_LABELS[act] || act}" & khóa 90s -> ${this.weights[act].toFixed(2)}`);
          }
        } else {
          if (particles) {
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "⚡ PHẠT RĂN ĐE!", "#ff5c47", 22);
          }
          this.pushLog("⚡ Phạt Răn Đe (-8 Thiện, -10 Gắn kết).");
        }
        return true;
      }

      return false;
    }

    /** Thi triển phép mà Sói ĐÃ HỌC THUỘC (100%) bằng cách quan sát Thần làm mẫu */
    castCreatureMiracle(ctxObj) {
      const { particles, sfx, onWolfCastRain, onWolfCastLightning } = ctxObj;
      if (!this.canUseMiracle()) {
        if (sfx) sfx.error();
        if (particles) {
          const reason =
            this.spellKnowledge.rain < 100 && this.spellKnowledge.lightning < 100
              ? `Chưa học thuộc phép! Niệm Mưa/Sét gần Sói 3 lần (Mưa ${this.spellKnowledge.rain}% · Sét ${this.spellKnowledge.lightning}%)`
              : "Sói đang mệt, cần nghỉ ngơi!";
          particles.spawnText(this.x, this.y - this.drawHeight - 14, reason, "#ffb347", 21);
        }
        return false;
      }

      const preferLightning = this.isEvil() && this.spellKnowledge.lightning >= 100;
      const spellKey = preferLightning
        ? "lightning"
        : this.spellKnowledge.rain >= 100
        ? "rain"
        : "lightning";

      this.enterThinking({
        nextState: spellKey === "rain" ? "CAST_RAIN" : "CAST_LIGHTNING",
        action: spellKey === "rain" ? "CAST_RAIN" : "CAST_LIGHTNING",
        spellKey,
        iconKind: spellKey,
        targetPoint: { x: this.x + this.facing * 95, y: this.y },
        duration: 2.0,
        thought: spellKey === "rain" ? "Đang tụ khí... chuẩn bị niệm phép Mưa!" : "Đang tụ điện... chuẩn bị giáng Sét!",
      });
      return true;
    }

    commandMoveTo(x, y, particles) {
      if (this.aiState === "SLEEPING") this.currentThought = "Tỉnh dậy đi theo lệnh...";
      this.aiState = "COMMAND_MOVE";
      this.targetEntity = null;
      this.carryingType = null;
      this.targetPoint = { x, y };
      if (particles) {
        particles.spawnRing(x, y, 42, this.isEvil() ? "#ff7744" : "#72e8f7");
      }
    }

    /** Lệnh ưu tiên tuyệt đối từ Thỉnh Cầu Dân Làng (bỏ qua từ chối ngẫu nhiên & dọn sạch trạng thái bận) */
    commandPetitionPriority(mode, villager, particles = null, sfx = null) {
      if (!villager || !villager.alive || this.isStunned()) return false;
      this.thinking = null;
      this.pendingQuestion = null;
      this.everydayState = null;
      this.activeIslandAction = null;
      this.workAura = null;
      this.workAuraTimer = 0;
      this.carryingType = null;
      this.learningWindow = null;
      this.fetchBall = null;
      this.decisionTimer = 4.5;

      if (mode === "cheer") {
        this.aiState = "ENTERTAIN_VILLAGERS";
        this.targetEntity = villager;
        this.targetPoint = null;
        this.currentThought = `Nghe lệnh Thần! Tới cổ vũ ${villager.name} ngay!`;
        if (particles) {
          particles.spawnRing(villager.x, villager.y - 10, 52, "#ffe27a");
        }
      } else {
        this.aiState = "COMMAND_MOVE";
        this.targetEntity = null;
        this.targetPoint = { x: villager.x, y: villager.y };
        this.currentThought = `Nghe lệnh Thần! Lao ngay tới cứu ${villager.name}!`;
        if (particles) {
          particles.spawnRing(villager.x, villager.y - 10, 54, "#72e8f7");
        }
      }
      if (sfx) sfx.fetch();
      return true;
    }

    setWorkAura(kind, duration = 6.0) {
      this.workAura = WORK_AURAS[kind] || null;
      this.workAuraTimer = this.workAura ? duration : 0;
    }

    /** Chỉ Tay Dạy Việc (Point & Teach): click trực tiếp Cây/Quặng/Lúa/Công trình để Sói phụ nghề ngay! */
    commandTeachAt(target, jobKind, particles, sfx) {
      if (!target || !target.alive || this.isStunned()) return false;
      this.targetEntity = target;
      this.carryingType = null;
      this.targetPoint = null;
      this.learningWindow = null;

      if (jobKind === "build") {
        this.aiState = "HELP_BUILD";
        this.setWorkAura("build", 12.0);
        this.currentThought = `Nghe lệnh! Đi phụ xây/sửa ${target.name}!`;
      } else if (jobKind === "wood") {
        this.aiState = "HELP_WOOD";
        this.setWorkAura("wood", 12.0);
        this.currentThought = "Nghe lệnh! Sang Khu Rừng phụ chặt gỗ!";
      } else if (jobKind === "stone") {
        this.aiState = "HELP_STONE";
        this.setWorkAura("stone", 12.0);
        this.currentThought = "Nghe lệnh! Sang Khu Mỏ phụ khai thác đá!";
      } else if (jobKind === "farm") {
        this.aiState = "HELP_FARM";
        this.setWorkAura("farm", 12.0);
        this.currentThought = "Nghe lệnh! Ra Đồng Ruộng phụ thu hoạch lúa!";
      } else {
        return false;
      }

      if (sfx) sfx.fetch();
      if (particles && this.workAura) {
        particles.spawnRing(target.x, target.y, 54, this.workAura.hex);
        particles.spawnText(this.x, this.y - this.drawHeight - 14, `👆 DẠY VIỆC: ${this.workAura.label.toUpperCase()}!`, this.workAura.hex, 23);
      }
      this.pushLog(`Được chỉ tay dạy "${this.workAura.label}"!`);
      return true;
    }

    returnToAltar(particles) {
      this.commandMoveTo(this.homeX, this.homeY, particles);
    }

    /**
     * Chỉ Định Thần Thú (Direct Suggestion):
     * Thần linh chỉ vào mục tiêu (Rừng, Mỏ, Ruộng, Công trình, Quái, Dân, Kho báu hay vị trí trên đảo).
     * Sói Thần TỰ QUYẾT ĐỊNH có làm theo hay từ chối dựa trên Gắn Kết, Tự Chủ, Tâm Trạng, Thể Lực & Thánh Chỉ!
     */
    receiveGodSuggestion(suggestion, ctxObj = {}) {
      if (!suggestion || this.isStunned()) return { accepted: false, reason: "busy" };
      const { particles, sfx, village, island, onCollectTreasure } = ctxObj;
      const kind = suggestion.kind || "move";
      const target = suggestion.target || null;
      const point = suggestion.point || (target ? { x: target.x, y: target.y } : null);
      const label = suggestion.label || "khám phá vị trí đó";

      const p = this.personality || { kindness: 50, diligence: 50, autonomy: 50, spirituality: 50 };
      const arch = this.getArchetype();
      const decreeMap = {
        wood: "HELP_VILLAGE",
        stone: "HELP_VILLAGE",
        farm: "HELP_VILLAGE",
        build: "HELP_VILLAGE",
        entertain: "ENTERTAIN_VILLAGERS",
        combat: "DEFEND_VILLAGE",
        fish_school: "FISH_AT_BEACH",
      };
      const actKey = decreeMap[kind] || null;

      // 1. Các lý do từ chối rõ ràng & hợp lý theo trạng thái sinh lý / luật đảo / gắn kết
      let refuseMsg = null;
      let refuseFloat = "🐾 Sói từ chối!";
      if (this.waveCombatLock && kind !== "combat" && kind !== "kraken") {
        refuseMsg = "Đang có Hải Quái xâm lăng! Con phải chiến đấu bảo vệ đảo trước!";
        refuseFloat = "⚔ Đang chiến đấu!";
      } else if (actKey && this.habitDecrees[actKey] === "forbid") {
        refuseMsg = "Ngài từng ban Thánh Chỉ cấm việc này rồi mà!";
        refuseFloat = "🚫 Bị Thánh Chỉ cấm!";
      } else if (this.energy < 15 && kind !== "combat" && kind !== "kraken") {
        refuseMsg = "Con đang kiệt sức rồi... cho con chợp mắt một chút sẽ làm ngay!";
        refuseFloat = "💤 Sói quá mệt!";
      } else if (this.hunger > 85 && kind !== "farm" && kind !== "combat" && kind !== "fish_school") {
        refuseMsg = "Con đang đói lả, cho con ăn xong sẽ làm ngay!";
        refuseFloat = "🍖 Sói đang đói lả!";
      } else if (this.bond < -10 && kind !== "combat" && kind !== "kraken") {
        refuseMsg = "Gừ... con vẫn đang giận, hãy vuốt ve con trước đã!";
        refuseFloat = "💢 Gắn kết quá thấp!";
      }

      // 2. Nếu không vướng ràng buộc cứng -> tính xác suất Sói nghe lời thông minh (base 0.78, >= 0.92 khi gắn kết tốt hoặc chiến đấu)
      if (!refuseMsg) {
        let chance = 0.78;
        chance += (this.bond / 100) * 0.2;
        chance += ((this.mood - 50) / 50) * 0.12;
        chance -= Math.max(0, (p.autonomy - 60) / 40) * 0.12;
        if (["wood", "stone", "farm", "build"].includes(kind)) {
          chance += ((p.diligence - 50) / 50) * 0.12;
        } else if (kind === "combat" || kind === "kraken") {
          chance += 0.18;
        } else if (kind === "fish_school") {
          chance += 0.18 + (this.hunger / 100) * 0.1;
        } else if (kind === "bless_building" || kind === "entertain") {
          chance += ((p.kindness - 50) / 50) * 0.12;
        } else if (kind === "move" || kind === "treasure") {
          chance += 0.1;
        }
        if (actKey && this.habitDecrees[actKey] === "allow") chance += 0.12;
        if (this.bond >= 35 || kind === "combat" || kind === "kraken") {
          chance = Math.max(0.92, chance);
        }
        chance = Math.max(0.35, Math.min(0.98, chance));

        if (Math.random() >= chance) {
          const politeRefuseLines =
            this.energy < 32
              ? ["Con hơi mệt người một chút, cho con lấy hơi rồi đi ngay!"]
              : this.hunger > 65
              ? ["Bụng con hơi cồn cào, cho con ăn chút gì rồi con làm ngay!"]
              : ["Con cần thêm chút gắn kết với Thần để quen lệnh này — vuốt ve con nhé!"];
          refuseMsg = politeRefuseLines[Math.floor(Math.random() * politeRefuseLines.length)];
          refuseFloat = "🐾 Sói do dự!";
        }
      }

      // Trường hợp TỪ CHỐI: không cộng autonomy gây vòng lặp bướng bỉnh
      if (refuseMsg) {
        this.currentThought = refuseMsg;
        this.playActionAnim(this.isEvil() ? "wolf_roar_howl" : "wolf_idle_sit", 0.9);
        if (sfx) sfx.learn(false);
        if (particles) {
          if (point) particles.spawnRing(point.x, point.y, 40, "#ff9d76");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, refuseFloat, "#ffb286", 22);
        }
        this.pushLog(`🐾 Từ chối chỉ định "${label}": ${refuseMsg}`);
        return { accepted: false, reason: refuseMsg };
      }

      // Trường hợp ĐỒNG Ý: thực thi mục tiêu được chỉ định!
      this.pendingQuestion = null;
      this.learningWindow = null;
      this.pendingDirectArrival = null;
      this.carryingType = null;
      this.bond = Math.min(100, this.bond + 2);
      this.mood = Math.min(100, this.mood + 3);
      if (["wood", "stone", "farm", "build", "bless_building", "entertain", "combat", "kraken"].includes(kind)) {
        this.shiftAlignment(+1.5, particles, null);
      }
      if (["wood", "stone", "farm", "build"].includes(kind)) {
        this.shiftPersonality({ diligence: +2 }, particles, sfx);
      } else if (kind === "bless_building" || kind === "entertain") {
        this.shiftPersonality({ kindness: +2, spirituality: +1 }, particles, sfx);
      }

      if (kind === "combat" && target && target.alive) {
        this.targetEntity = target;
        this.targetPoint = null;
        this.aiState = "COMBAT";
        this.currentThought = `Gầm vang! Lao tới tiêu diệt ${target.name || "Hải Quái"}!`;
        this.playActionAnim("wolf_roar_howl", 0.7);
      } else if (["build", "wood", "stone", "farm"].includes(kind) && target && target.alive) {
        this.targetEntity = target;
        this.targetPoint = null;
        if (kind === "build") {
          this.aiState = "HELP_BUILD";
          this.setWorkAura("build", 13.0);
        } else if (kind === "wood") {
          this.aiState = "HELP_WOOD";
          this.setWorkAura("wood", 13.0);
        } else if (kind === "stone") {
          this.aiState = "HELP_STONE";
          this.setWorkAura("stone", 13.0);
        } else {
          this.aiState = "HELP_FARM";
          this.setWorkAura("farm", 13.0);
        }
        this.currentThought = `Được thôi! Con đi ${label} ngay đây!`;
        this.playActionAnim("wolf_happy_pet", 0.65);
      } else if (kind === "entertain" && target && target.alive) {
        this.targetEntity = target;
        this.targetPoint = null;
        this.aiState = "ENTERTAIN_VILLAGERS";
        this.currentThought = "Vui quá! Chạy tới chơi đùa & ban phước cho dân làng!";
        this.playActionAnim("wolf_happy_pet", 0.65);
      } else if (kind === "bless_building" && target && target.alive && point) {
        this.aiState = "COMMAND_MOVE";
        this.targetEntity = null;
        this.targetPoint = { x: point.x, y: point.y + 38 };
        this.pendingDirectArrival = {
          kind: "bless_building",
          target,
          village,
          onCollectTreasure,
        };
        this.currentThought = `Tuân ý! Qua ban phước & canh gác ${target.name || "công trình"}!`;
        this.playActionAnim("wolf_happy_pet", 0.65);
      } else if (kind === "fish_school" && target && target.alive) {
        this.aiState = "MOVE_TO_ISLAND_ACT";
        this.targetEntity = null;
        this.targetPoint = { x: target.standX, y: target.standY };
        this.activeIslandAction = {
          action: "FISH_AT_BEACH",
          targetPoint: {
            x: target.standX,
            y: target.standY,
            waterX: target.waterX,
            waterY: target.waterY,
            source: "ocean",
            fishSchool: target,
          },
          targetEntity: null,
          elapsed: 0,
        };
        this.currentThought = "🐟 Luồng Cá Thần lấp lánh quá! Con chạy ra săn ngay!";
        this.playActionAnim("wolf_happy_pet", 0.6);
      } else if (kind === "kraken" && target && target.alive) {
        this.krakenTarget = target;
        this.targetEntity = null;
        this.targetPoint = { x: target.shoreX, y: target.shoreY };
        this.currentThought = "🐙 Lao ra chém đứt xúc tu Thủy Quái Kraken!";
        this.playActionAnim("wolf_roar_howl", 0.7);
      } else if (kind === "treasure" && target && target.alive && point) {
        this.aiState = "COMMAND_MOVE";
        this.targetEntity = null;
        this.targetPoint = { x: point.x, y: point.y };
        this.pendingDirectArrival = {
          kind: "treasure",
          target,
          onCollectTreasure,
        };
        this.currentThought = "Ồ kho báu bãi cát! Để con chạy ra đào về!";
        this.playActionAnim("wolf_happy_pet", 0.6);
      } else if (point) {
        this.aiState = "COMMAND_MOVE";
        this.targetEntity = null;
        this.targetPoint = { x: point.x, y: point.y };
        this.currentThought = `Được rồi! Con sẽ dạo qua ${label}!`;
        this.playActionAnim("wolf_happy_pet", 0.55);
      }

      if (sfx) sfx.fetch();
      if (particles) {
        if (point) {
          particles.spawnRuneCircle(point.x, point.y, {
            radius: 56,
            color: this.isEvil() ? "#ff8855" : "#ffe27a",
            secondary: "#7cf5ff",
            duration: 1.5,
            glyphs: 8,
            starPoints: 6,
          });
        }
        particles.spawnText(this.x, this.y - this.drawHeight - 16, `✨ Sói đồng ý: ${label}!`, "#8ef7c8", 22);
      }
      this.pushLog(`✨ Sói đồng ý chỉ định: ${label}.`);
      return { accepted: true, reason: null };
    }

    pickWeighted(options) {
      const total = options.reduce((sum, o) => sum + o.weight, 0);
      if (total <= 0) return options[0]?.key || null;
      let r = Math.random() * total;
      for (const o of options) {
        r -= o.weight;
        if (r <= 0) return o.key;
      }
      return options[options.length - 1].key;
    }

    findNearest(list) {
      let best = null;
      let bestDist = Infinity;
      for (const item of list) {
        const d = Math.hypot(item.x - this.x, item.y - this.y);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      return best;
    }

    /** Khởi động 1 trong 4 nghề hỗ trợ dân làng kèm hào quang màu đặc trưng */
    startSupportJob(jobKey, target) {
      this.carryingType = null;
      this.targetEntity = target;
      if (jobKey === "farm") {
        this.aiState = "HELP_FARM";
        this.setWorkAura("farm", 14.0);
        this.currentThought = "Tỏa sáng vàng giúp dân làm ruộng & thu hoạch lúa!";
      } else if (jobKey === "wood") {
        this.aiState = "HELP_WOOD";
        this.setWorkAura("wood", 14.0);
        this.currentThought = "Tỏa sáng xanh lá giúp dân chặt gỗ Khu Rừng!";
      } else if (jobKey === "stone") {
        this.aiState = "HELP_STONE";
        this.setWorkAura("stone", 14.0);
        this.currentThought = "Tỏa sáng xám bạc giúp dân khai thác đá Khu Mỏ!";
      } else if (jobKey === "build") {
        this.aiState = "HELP_BUILD";
        this.setWorkAura("build", 14.0);
        this.currentThought = "Tỏa sáng nâu đất phụ dân xây & sửa công trình!";
      }
    }

    /** Bộ não AI sinh hoạt sống động (gồm cơ chế THINKING, Tự niệm phép & Thói quen Ngày/Đêm) */
    decideNextBehavior(resources, villagers, village, island, enemies = [], sunState = null, fishSchool = null) {
      const specialFoods = resources.filter(
        (r) =>
          r.alive &&
          (r.kind === "kraken_meat" || r.kind === "feast" || r.kind === "sea_meat") &&
          !r.isHeld &&
          !r.isAirborne &&
          island.isOnLand(r.x, r.y)
      );
      const grains =
        specialFoods.length > 0
          ? specialFoods
          : resources.filter(
              (r) => r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
            );
      const farmGrains = resources.filter(
        (r) => r.alive && r.kind === "grain" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
      );
      const trees = resources.filter(
        (r) => r.alive && r.kind === "tree" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
      );
      const ores = resources.filter(
        (r) => r.alive && r.kind === "ore" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
      );
      const rocks = resources.filter(
        (r) => r.alive && r.kind === "rock" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
      );
      const adults = villagers.filter(
        (v) => v.alive && !v.isChild && !v.isHeld && !v.isAirborne && island.isOnLand(v.x, v.y)
      );
      const children = villagers.filter(
        (v) => v.alive && v.isChild && !v.isHeld && !v.isAirborne && island.isOnLand(v.x, v.y)
      );
      const workers = adults.filter((v) => v.profession && ["lumberjack", "miner", "farmer", "builder"].includes(v.profession));
      const buildings = village ? village.buildings.filter((b) => b.alive) : [];
      const needBuild = buildings.filter((b) => !b.built || b.hp < b.maxHp);
      const activeEnemies = enemies.filter(
        (e) => e.alive && !e.isHeld && !e.isAirborne && (island.isOnLand(e.x, e.y) || Boolean(e.isFlying && e.carryingVillager))
      );
      const isNight = Boolean(sunState && sunState.nightFactor > 0.45);
      const hasCrest = Boolean(this.equipment && this.equipment.equipped.crest);
      const canAskOracle = (this.oracleCooldown || 0) <= 0;
      const canRunAct = (act) => !this.isActionForbidden(act) && (canAskOracle || Boolean(this.habitDecrees[act]));

      // 00. Ưu tiên săn Luồng Cá Thần khi Sói hơi đói/tò mò (>= 14) và không bị cấm FISH_AT_BEACH
      if (
        fishSchool &&
        fishSchool.alive &&
        this.hunger >= 14 &&
        !this.isActionForbidden("FISH_AT_BEACH") &&
        Math.random() < 0.9
      ) {
        this.enterThinking({
          nextState: "MOVE_TO_ISLAND_ACT",
          action: "FISH_AT_BEACH",
          targetPoint: {
            x: fishSchool.standX,
            y: fishSchool.standY,
            waterX: fishSchool.waterX,
            waterY: fishSchool.waterY,
            source: "ocean",
            fishSchool,
          },
          duration: 0.9,
          thought: "🐟 Đánh hơi thấy Luồng Cá Thần ngoài mép biển!",
        });
        return;
      }

      // 0a0. Tương tác tự chủ chuẩn hóa với Công trình & Tài nguyên (Trường học, Chợ, Tháp canh, Kho lúa, Cây, Quặng, Lúa non)
      if ((this.hunger < 88 || (this.isEvil() && this.hunger > 75)) && Math.random() < 0.38) {
        const worldPlan = this.pickAutonomousWorldInteraction(resources, village, island);
        if (worldPlan) {
          this.enterThinking(worldPlan);
          return;
        }
      }

      // 0a. Tương tác sống động với hòn đảo (khi đang cooldown chỉ chạy các thói quen đã cho phép; khi hết cooldown mới hỏi tương tác mới!)
      if (this.hunger < 82 && Math.random() < (canAskOracle ? 0.52 : 0.34)) {
        const islandPlan = this.pickIslandInteraction(resources, villagers, village, island, activeEnemies, sunState, fishSchool);
        if (islandPlan) {
          this.enterThinking(islandPlan);
          return;
        }
      }

      // 0. Sói tự niệm phép cá nhân đã học thuộc (Mưa, Sét, Khiên Thánh = 100%, cooldown ~15s) hoàn toàn TỰ CHỦ!
      if (this.spellCooldown <= 0 && this.energy >= 24) {
        const crestBoost = hasCrest ? 1.45 : 1.0;
        const leashSpellBoost = this.leashMode === "guardian" ? 1.35 : 1.0;
        // 0b. Khiên Thánh (Bước 2): tự hồi máu & che chở khi Sói < 65% HP hoặc Đền/Công trình hư hại
        if ((this.spellKnowledge.shield || 0) >= 100 && !this.isActionForbidden("CAST_SHIELD")) {
          const altarHurt = village && village.altar && village.altar.hp < village.altar.maxHp * 0.85;
          const bldHurt = buildings.some((b) => b && b.alive && b.built && b.hp < b.maxHp * 0.85);
          const wolfHurt = this.hp < this.maxHp * 0.65;
          if ((wolfHurt || altarHurt || bldHurt) && Math.random() < 0.62 * leashSpellBoost) {
            const healAmt = Math.round(this.maxHp * 0.18);
            this.heal(healAmt, particles);
            if (village && village.altar && altarHurt) {
              village.altar.hp = Math.min(village.altar.maxHp, village.altar.hp + 45);
            }
            for (const b of buildings) {
              if (b && b.alive && b.built && b.hp < b.maxHp) {
                b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.18));
              }
            }
            this.spellCooldown = 16.0;
            this.energy = Math.max(10, this.energy - 12);
            this.playActionAnim("wolf_cast_rain", 0.9);
            if (sfx && typeof sfx.growUp === "function") sfx.growUp();
            if (particles) {
              particles.spawnRing(this.x, this.y - 22, 118, "#8ef7c8");
              particles.spawnText(this.x, this.y - this.drawHeight - 18, "🛡 Sói tự niệm Khiên Thánh!", "#9ef5c8", 22);
            }
            this.openLearningWindow("CAST_SHIELD", "Tự niệm Khiên Thánh bảo hộ");
            this.pushLog("🛡 Sói Thần tự niệm Khiên Thánh hồi máu & gia cố công trình!");
            return;
          }
        }
        if (!this.isEvil() && this.spellKnowledge.rain >= 100 && !this.isActionForbidden("CAST_RAIN")) {
          const flora = [...grains, ...trees];
          if (flora.length > 0 && Math.random() < 0.48 * crestBoost * Math.min(1.6, this.weights.CAST_RAIN)) {
            const pick = this.findNearest(flora);
            this.enterThinking({
              nextState: "CAST_RAIN",
              action: "CAST_RAIN",
              spellKey: "rain",
              iconKind: "rain",
              targetPoint: { x: pick.x, y: pick.y },
              duration: 1.15,
              thought: "Tự niệm phép Mưa tưới mát cây cối & đồng ruộng!",
            });
            return;
          }
        }
        if (this.spellKnowledge.lightning >= 100 && !this.isActionForbidden("CAST_LIGHTNING")) {
          const angry = this.isEvil() && (this.mood < 70 || this.alignment <= -20);
          const strikeTarget =
            activeEnemies.length > 0
              ? this.findNearest(activeEnemies)
              : angry && buildings.length > 0
              ? this.findNearest(buildings)
              : null;
          if (strikeTarget && Math.random() < (activeEnemies.length > 0 ? 0.72 : 0.36) * crestBoost * Math.min(1.6, this.weights.CAST_LIGHTNING)) {
            this.enterThinking({
              nextState: "CAST_LIGHTNING",
              action: "CAST_LIGHTNING",
              spellKey: "lightning",
              iconKind: "lightning",
              targetEntity: strikeTarget,
              targetPoint: { x: strikeTarget.x, y: strikeTarget.y },
              duration: 1.1,
              thought:
                activeEnemies.length > 0
                  ? "Tự giáng Thiên Lôi đánh tan hải quái!"
                  : "Đang giận dữ! Tự giáng Sét xuống công trình...",
            });
            return;
          }
        }
      }

      // 1. Khi mệt (hoặc ban đêm dễ buồn ngủ hơn) -> tự về chỗ quen thuộc (Đài Chiến Thần / Đền Thờ / Nhà Dân) nghỉ ngơi!
      const sleepThreshold = isNight ? 54 : 36;
      if (this.energy <= sleepThreshold) {
        const shrines = buildings.filter((b) => b.built && b.type === "shrine");
        const houses = buildings.filter((b) => b.built && b.type === "house");
        const cozyRef =
          this.favoriteRestSpot ||
          (shrines.length > 0
            ? shrines[0]
            : !this.isEvil() && houses.length > 0
            ? houses[0]
            : { x: this.homeX, y: this.homeY });
        const spot = { x: cozyRef.x + (Math.random() - 0.5) * 44, y: cozyRef.y + 38 };
        if (island.isOnLand(spot.x, spot.y)) {
          this.sleepSpot = spot;
          if (!this.favoriteRestSpot) this.favoriteRestSpot = { x: cozyRef.x, y: cozyRef.y };
        } else {
          this.sleepSpot = { x: this.homeX, y: this.homeY + 24 };
        }
        this.aiState = "SEEK_SLEEP";
        this.currentThought = isNight
          ? "Đêm đã khuya... về chỗ quen thuộc cuộn tròn nghỉ dưới ánh trăng..."
          : "Hơi buồn ngủ rồi... tìm chỗ êm ái nằm nghỉ ngơi...";
        return;
      }

      // 1b. Ban đêm khi còn khỏe: ưu tiên tuần tra canh gác quanh Đền Thờ (55%)
      if (isNight && this.hunger < 60 && activeEnemies.length === 0 && Math.random() < 0.55) {
        const ang = Math.random() * Math.PI * 2;
        const r = 110 + Math.random() * 140;
        const px = this.homeX + Math.cos(ang) * r;
        const py = this.homeY + Math.sin(ang) * r * 0.68;
        if (island.isOnLand(px, py)) {
          this.targetPoint = { x: px, y: py };
          this.aiState = "ROAM_ISLAND";
          this.decisionCooldown = 5.2;
          this.currentThought = "Tuần tra canh giữ Đền Thờ dưới ánh trăng...";
          return;
        }
      }

      // 2. Khi đói (>= 60%) -> tự chủ đi tìm thức ăn (khi đang cooldown Thỉnh Ý, tự bắt cá ven biển nếu chưa hỏi ăn lúa!)
      if (this.hunger >= 60) {
        const foodOpts = [];
        if (grains.length > 0 && canRunAct("EAT_GRAIN")) {
          foodOpts.push({ key: "EAT_GRAIN", weight: this.weights.EAT_GRAIN * (this.isEvil() ? 0.7 : 1.35) });
        }
        if (adults.length > 0 && canRunAct("EAT_VILLAGER") && (this.isEvil() || this.hunger >= 78)) {
          foodOpts.push({ key: "EAT_VILLAGER", weight: this.weights.EAT_VILLAGER * (this.isEvil() ? 1.4 : 0.45) });
        }
        if (grains.length === 0 || !canRunAct("EAT_GRAIN") || (!this.isEvil() && Math.random() < 0.28)) {
          foodOpts.push({ key: "FORAGE_FISH", weight: 0.9 });
        }
        if (foodOpts.length > 0) {
          const chosen = this.pickWeighted(foodOpts);
          if (chosen === "EAT_GRAIN") {
            const target = this.findNearest(grains);
            this.enterThinking({
              nextState: "HUNT_GRAIN",
              action: "EAT_GRAIN",
              targetEntity: target,
              iconKind: "grain",
              duration: 2.8,
              thought: "Đói bụng quá... có nên ra đồng ăn Ngũ cốc không?",
            });
            return;
          } else if (chosen === "FORAGE_FISH") {
            const fishSpot =
              typeof island.getWaterEdgeFishingSpot === "function"
                ? island.getWaterEdgeFishingSpot(this.x, this.y)
                : null;
            if (fishSpot) {
              this.targetPoint = fishSpot;
              this.fishTimer = 2.4;
              this.aiState = "FORAGE_FISH";
              this.currentThought =
                fishSpot.source === "stream"
                  ? "Đói bụng! Ra sát bờ Suối Thần vồ cá..."
                  : "Đói bụng! Ra sát mép sóng biển vồ cá...";
              return;
            }
          } else {
            const target = this.findNearest(adults);
            this.enterThinking({
              nextState: "HUNT_VILLAGER",
              action: "EAT_VILLAGER",
              targetEntity: target,
              iconKind: "villager",
              duration: 2.8,
              thought: "Đói quá... đang nhắm tới Dân làng!",
            });
            return;
          }
        }
      }

      // 3. Vòng đời sinh hoạt năng động: Hỗ trợ 4 nghề, Quan sát học việc, Giải trí, Tuần tra đảo!
      const lifeOpts = [];

      // 3a. Hỗ trợ Xây nhà (Nâu) / Làm ruộng (Vàng) / Chặt gỗ (Xanh) / Khai thác đá (Xám)
      if (this.helpCooldown <= 0 && canRunAct("HELP_VILLAGE")) {
        const baseHelp = this.weights.HELP_VILLAGE;
        if (needBuild.length > 0) {
          lifeOpts.push({ key: "HELP_BUILD", weight: baseHelp * 1.45 });
        }
        if (farmGrains.length > 0) {
          const lack = village && village.grain < 45 ? 1.5 : 0.85;
          lifeOpts.push({ key: "HELP_FARM", weight: baseHelp * lack });
        }
        if (trees.length > 0) {
          const lack = village && village.wood < 60 ? 1.5 : 0.85;
          lifeOpts.push({ key: "HELP_WOOD", weight: baseHelp * lack });
        }
        if (ores.length > 0) {
          const lack = village && village.stone < 40 ? 1.5 : 0.85;
          lifeOpts.push({ key: "HELP_STONE", weight: baseHelp * lack });
        }
      }

      // 3b. Học quan sát Tín đồ (💡) rồi bắt chước nghề của họ!
      if (workers.length > 0 && !this.isActionForbidden("HELP_VILLAGE")) {
        lifeOpts.push({ key: "OBSERVE_VILLAGER", weight: 0.85 });
      }

      // 3c. Giải trí: Nhảy múa cổ vũ dân / chơi với em bé mới sinh / tự chơi đá
      if ((adults.length > 0 || children.length > 0) && !this.isActionForbidden("ENTERTAIN_VILLAGERS")) {
        lifeOpts.push({ key: "ENTERTAIN_VILLAGERS", weight: this.weights.ENTERTAIN_VILLAGERS * 0.9 });
      }
      if (rocks.length > 0) {
        lifeOpts.push({ key: "PLAY_ROCK", weight: 0.55 });
      }

      // 3d. Hành vi nhánh Ác (Thúc giục dân chạy nhanh 1.5x / Hù dọa / Phá công trình)
      if (adults.length > 0 && !this.isActionForbidden("TERRORIZE_VILLAGERS")) {
        if (this.isEvil()) {
          lifeOpts.push({ key: "OVERSEER_ROAR", weight: this.weights.TERRORIZE_VILLAGERS * 0.95 });
        }
        lifeOpts.push({ key: "TERRORIZE_VILLAGERS", weight: this.weights.TERRORIZE_VILLAGERS * (this.isEvil() ? 0.9 : 0.35) });
      }
      if ((buildings.length > 0 || trees.length > 0) && canRunAct("SMASH_BUILDING") && (this.isEvil() || Math.random() < 0.25)) {
        lifeOpts.push({ key: "SMASH_BUILDING", weight: this.weights.SMASH_BUILDING * (this.isEvil() ? 0.9 : 0.3) });
      }

      // 3e. Tuần tra & đi dạo khám phá hòn đảo
      lifeOpts.push({ key: "ROAM_ISLAND", weight: 1.55 });

      const chosen = this.pickWeighted(lifeOpts);
      if (chosen === "HELP_BUILD" && needBuild.length > 0) {
        const target = this.findNearest(needBuild);
        this.enterThinking({
          nextState: "HELP_BUILD",
          action: "HELP_VILLAGE",
          jobKey: "build",
          targetEntity: target,
          iconKind: "build",
          duration: 2.6,
          thought: `Đang suy nghĩ... có nên qua phụ xây ${target.name} không?`,
        });
      } else if (chosen === "HELP_FARM" && farmGrains.length > 0) {
        const target = this.findNearest(farmGrains);
        this.enterThinking({
          nextState: "HELP_FARM",
          action: "HELP_VILLAGE",
          jobKey: "farm",
          targetEntity: target,
          iconKind: "grain",
          duration: 2.6,
          thought: "Đang suy nghĩ... có nên ra đồng phụ dân gặt lúa không?",
        });
      } else if (chosen === "HELP_WOOD" && trees.length > 0) {
        const target = this.findNearest(trees);
        this.enterThinking({
          nextState: "HELP_WOOD",
          action: "HELP_VILLAGE",
          jobKey: "wood",
          targetEntity: target,
          iconKind: "tree",
          duration: 2.6,
          thought: "Đang suy nghĩ... có nên sang rừng phụ dân chặt gỗ không?",
        });
      } else if (chosen === "HELP_STONE" && ores.length > 0) {
        const target = this.findNearest(ores);
        this.enterThinking({
          nextState: "HELP_STONE",
          action: "HELP_VILLAGE",
          jobKey: "stone",
          targetEntity: target,
          iconKind: "ore",
          duration: 2.6,
          thought: "Đang suy nghĩ... có nên sang mỏ phụ dân khai thác đá không?",
        });
      } else if (chosen === "OBSERVE_VILLAGER" && workers.length > 0) {
        this.targetEntity = workers[Math.floor(Math.random() * workers.length)];
        this.observeTimer = 3.2;
        this.aiState = "OBSERVE_VILLAGER";
        this.currentThought = `💡 Tò mò xem ${this.targetEntity.name} làm việc...`;
      } else if (chosen === "ENTERTAIN_VILLAGERS") {
        const pickChild = !this.isEvil() && children.length > 0 && Math.random() < 0.65;
        this.targetEntity = pickChild ? this.findNearest(children) : this.findNearest([...adults, ...children]);
        this.aiState = "ENTERTAIN_VILLAGERS";
        this.currentThought = pickChild
          ? "Chạy tới nô đùa cùng em bé mới sinh!"
          : "Đi nhảy múa cổ vũ dân làng làm việc hăng say!";
      } else if (chosen === "PLAY_ROCK" && rocks.length > 0) {
        this.targetEntity = this.findNearest(rocks);
        this.aiState = "FETCH_ROCK";
        this.currentThought = "Tự giải trí! Chạy đi vờn tảng đá cuội!";
      } else if (chosen === "OVERSEER_ROAR" && adults.length > 0) {
        this.targetEntity = this.findNearest(adults);
        this.aiState = "OVERSEER_ROAR";
        this.setWorkAura("overseer", 8.0);
        this.currentThought = "Gầm thúc giục lũ dân làng làm việc nhanh gấp rưỡi!";
      } else if (chosen === "TERRORIZE_VILLAGERS" && adults.length > 0) {
        this.targetEntity = this.findNearest(adults);
        this.aiState = "TERRORIZE_VILLAGERS";
        this.currentThought = "Muốn gầm vang hù dọa lũ dân làng!";
      } else if (chosen === "SMASH_BUILDING") {
        const target = buildings.length > 0 ? this.findNearest(buildings) : this.findNearest(trees);
        this.enterThinking({
          nextState: "SMASH_BUILDING",
          action: "SMASH_BUILDING",
          targetEntity: target,
          iconKind: "build",
          duration: 2.8,
          thought: `Đang ngứa móng vuốt... muốn húc phá ${target ? target.name || "công trình" : "làng"}!`,
        });
      } else {
        const beachSpot1 =
          typeof island.getBeachSandSpot === "function"
            ? island.getBeachSandSpot(this.x, this.y)
            : { x: island.centerX, y: island.centerY + 340 };
        const beachSpot2 =
          typeof island.getBeachSandSpot === "function"
            ? island.getBeachSandSpot(island.centerX + (Math.random() - 0.5) * 600, island.centerY + (Math.random() - 0.5) * 320)
            : { x: island.centerX - 420, y: island.centerY + 220 };
        const scenic = [
          { x: beachSpot1.x, y: beachSpot1.y, thought: "Đi dạo hóng gió dọc bãi cát vàng ven biển..." },
          { x: beachSpot2.x, y: beachSpot2.y, thought: "Rảo bước ngắm sóng biển bên bãi cát rộng..." },
          { x: island.centerX - 490, y: island.centerY + (Math.random() - 0.5) * 200, thought: "Đi dạo ngắm Khu Rừng Tây xanh mát..." },
          { x: island.centerX + 490, y: island.centerY + (Math.random() - 0.5) * 180, thought: "Ghé qua Khu Mỏ Đông tuần tra..." },
          { x: island.centerX + (Math.random() - 0.5) * 280, y: island.centerY + (Math.random() - 0.5) * 180, thought: "Đi dạo quanh làng thăm mọi người..." },
        ];
        const pick = scenic[Math.floor(Math.random() * scenic.length)];
        const pt = island.isWalkable(pick.x, pick.y)
          ? { x: pick.x, y: pick.y }
          : island.getRandomWalkablePoint(buildings, village ? village.altar : null);
        this.targetPoint = pt;
        this.aiState = "ROAM_ISLAND";
        this.currentThought = pick.thought;
      }
    }

    consumeTarget(target, action, particles, sfx, onVillagerEaten) {
      target.alive = false;
      this.playActionAnim("wolf_eat", 0.8);
      this.targetEntity = null;
      this.aiState = "IDLE";
      this.decisionCooldown = 7.5 + Math.random() * 3.5;

      const isVillager = action === "EAT_VILLAGER";
      const isKrakenMeat = target && target.kind === "kraken_meat";
      const isFeast = target && target.kind === "feast";
      const isSeaMeat = target && target.kind === "sea_meat";
      const hungerDrop = isKrakenMeat ? 72 : isFeast ? 68 : isSeaMeat ? 58 : 55;
      const growthGain = isKrakenMeat ? 5.5 : isFeast ? 4.2 : isSeaMeat ? 3.5 : isVillager ? 1.5 : 1.2;

      this.hunger = Math.max(0, this.hunger - hungerDrop);
      this.mood = Math.min(100, this.mood + (isKrakenMeat ? 24 : isFeast ? 20 : 10));
      if (isKrakenMeat) {
        this.addGrowth(growthGain, particles, sfx, { raw: true });
        this.heal(Math.max(20, Math.round(this.maxHp * 0.4)), particles);
        this.addUltCharge(45);
      } else {
        this.addGrowth(growthGain, particles, sfx);
      }
      if (sfx) sfx.eat(isVillager);

      if (isVillager) {
        this.shiftAlignment(-16, particles, sfx);
        this.currentThought = "Vừa ăn thịt một Dân làng!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 10, "ĂN DÂN LÀNG!", "#ff6647", 26);
          for (let i = 0; i < 14; i++) {
            particles.spawn(target.x, target.y - 16, {
              vx: (Math.random() - 0.5) * 110,
              vy: -30 - Math.random() * 75,
              size: 4,
              color: i % 2 === 0 ? "#ff4c38" : "#ffe082",
              life: 0.55,
            });
          }
        }
        this.pushLog("Tự ý ăn Dân làng (-16 Thiện).");
        if (onVillagerEaten) onVillagerEaten(target);
      } else if (isKrakenMeat) {
        this.shiftAlignment(+6, particles, sfx);
        this.currentThought = "✨ Thịt Kraken Phát Sáng bổ dưỡng kỳ diệu! (+5.5% Lớn, +40% HP, +45% Nộ)";
        if (particles) {
          particles.spawnRing(this.x, this.y - 12, 92, "#4ef5dc");
          particles.spawnBurst(target.x, target.y - 12, 16, ["#4ef5dc", "#ffe57a", "#ffffff"], 80);
          particles.spawnText(
            this.x,
            this.y - this.drawHeight - 12,
            "✨ THỊT KRAKEN! +5.5% Lớn · +40% HP · +45% Nộ!",
            "#62ffe4",
            25
          );
        }
        this.pushLog("✨ Tự ăn Thịt Kraken Phát Sáng (+5.5% Lớn, +40% HP, +45% Nộ)!");
      } else if (isFeast) {
        this.shiftAlignment(+8, particles, sfx);
        this.shiftPersonality({ kindness: +3 }, particles, null);
        this.currentThought = "Mâm Lễ Vật thơm lừng! Thật hân hoan trong Lễ Hội!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 10, "🏮 Thưởng Lễ Vật! (+4.2% Lớn)", "#ffe880", 25);
          particles.spawnBurst(target.x, target.y - 12, 14, ["#ffe27a", "#ff8f52", "#ffffff"], 70);
        }
        this.pushLog("Thưởng thức Mâm Lễ Vật Lễ Hội (+4.2% Lớn, +8 Thiện).");
      } else if (isSeaMeat) {
        this.shiftAlignment(+4, particles, sfx);
        this.currentThought = "Thịt Hải Quái bổ dưỡng! Cảm thấy mạnh mẽ hẳn lên!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 10, "🍖 Ăn Thịt Hải Quái! (+3.5% Lớn)", "#ff9c7a", 24);
          particles.spawnBurst(target.x, target.y - 12, 12, ["#ff7866", "#ffe27a"], 65);
        }
        this.pushLog("Ăn Thịt Hải Quái ven biển (+3.5% Lớn).");
      } else {
        this.shiftAlignment(+5, particles, sfx);
        this.currentThought = "No bụng với Ngũ cốc vàng!";
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 10, "Ăn Ngũ cốc!", "#ffe27a", 24);
          for (let i = 0; i < 12; i++) {
            particles.spawn(target.x, target.y - 12, {
              vx: (Math.random() - 0.5) * 90,
              vy: -25 - Math.random() * 55,
              size: 4,
              color: i % 2 === 0 ? "#ffe27a" : "#d9a238",
              life: 0.5,
            });
          }
        }
        this.pushLog("Tự tìm Ngũ cốc ăn (+5 Thiện).");
      }

      this.openLearningWindow(action);
    }

    /** Giai đoạn 3: Sói ghi nhớ thói quen hành động của Thần (xây dựng / tưới mưa / thị uy) */
    observeGodHabit(kind) {
      if (!this.godHabits) this.godHabits = { buildHelp: 0, rainNurture: 0, fireWrath: 0 };
      if (kind === "buildHelp") this.godHabits.buildHelp = Math.min(20, (this.godHabits.buildHelp || 0) + 1);
      else if (kind === "rainNurture") this.godHabits.rainNurture = Math.min(20, (this.godHabits.rainNurture || 0) + 1);
      else if (kind === "fireWrath") this.godHabits.fireWrath = Math.min(20, (this.godHabits.fireWrath || 0) + 1);
    }

    /** Giai đoạn 3: Hành vi tự chủ có chiều sâu (dập hạn bằng Mưa đã học, chơi cùng trẻ, tự săn Cá Thần, biểu diễn quanh Đền) */
    tryEmergentCreatureBehavior(ctxObj = {}) {
      const { village, villagers = [], particles, sfx, fishSchool = null, weatherKind = "sunny", onWolfCastRain = null } = ctxObj;
      this._emergentBehaviorCd = 15 + Math.random() * 10;
      const habits = this.godHabits || { buildHelp: 0, rainNurture: 0, fireWrath: 0 };

      // 1. Tự gọi Mưa đã học khi đảo hạn hán (được thúc đẩy nếu Thần hay niệm Mưa)
      const rainPct = (this.spellKnowledge && this.spellKnowledge.rain) || 0;
      if (weatherKind === "drought" && rainPct >= 50 && typeof onWolfCastRain === "function" && village && village.altar) {
        onWolfCastRain(village.altar.x + (Math.random() - 0.5) * 140, village.altar.y + 80);
        this.currentThought = "☁ Học từ Thần: tự gọi Mưa Phép giải hạn cứu mùa màng!";
        this.pushLog("☁ Sói Thần tự chủ gọi Mưa Phép giải hạn cho dân làng!");
        if (typeof this.openLearningWindow === "function") this.openLearningWindow("HELP_VILLAGE", "gọi Mưa giải hạn");
        this._emergentBehaviorCd = 28;
        return true;
      }

      // 2. Tự phụ xây / sửa công trình nếu Thần hay giúp dân xây dựng
      if (habits.buildHelp >= 2 && village && Array.isArray(village.buildings)) {
        const unfinished = village.buildings.find((b) => b && b.alive && (!b.built || b.hp < b.maxHp * 0.85));
        if (unfinished && Math.hypot(unfinished.x - this.x, unfinished.y - this.y) <= 340) {
          unfinished.hp = Math.min(unfinished.maxHp, (unfinished.hp || unfinished.maxHp) + 35);
          this.playActionAnim("wolf_happy_pet", 0.9);
          this.currentThought = `🔨 Bắt chước Thần: phụ dân tu sửa ${unfinished.name}!`;
          if (particles) {
            particles.spawnRing(unfinished.x, unfinished.y - 10, 56, "#8ef7c8");
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "🐺 Phụ làng tu sửa!", "#8ef7c8", 18);
          }
          if (typeof this.openLearningWindow === "function") this.openLearningWindow("HELP_VILLAGE", "phụ dân dựng làng");
          return true;
        }
      }

      // 3. Chơi đùa với trẻ nhỏ (tăng Sùng Kính & giúp trẻ mau lớn)
      if ((this.alignment || 0) >= -15 && Array.isArray(villagers)) {
        const child = villagers.find((v) => v && v.alive && v.isChild && Math.hypot(v.x - this.x, v.y - this.y) <= 260);
        if (child) {
          child.childAgeTimer = Math.max(1, (child.childAgeTimer || 20) - 3.5);
          child.showEmote("♥", "#ff9ecb", 2.2);
          this.playActionAnim("wolf_happy_pet", 0.95);
          this.mood = Math.min(100, (this.mood || 70) + 6);
          if (village && typeof village.shiftPulse === "function") {
            village.shiftPulse(+2, -1, this.getAlignmentDoctrine());
          }
          this.currentThought = `🐾 Vui đùa cùng bé ${child.name || "làng"} — cả xóm rộn rã tiếng cười!`;
          if (particles) {
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "🐾 Chơi đùa cùng trẻ nhỏ (+Lòng Dân)", "#ffe27a", 18);
          }
          if (typeof this.openLearningWindow === "function") this.openLearningWindow("ENTERTAIN_VILLAGERS", "chơi cùng trẻ nhỏ");
          return true;
        }
      }

      // 4. Tự chạy ra bờ săn Luồng Cá Thần khi đang Tự Do / Cần Mẫn
      if (
        fishSchool &&
        fishSchool.alive &&
        (this.leashMode === "free" || this.leashMode === "diligent") &&
        typeof this.assignDirectCommand === "function"
      ) {
        this.assignDirectCommand({
          kind: "fish_school",
          target: fishSchool,
          point: { x: fishSchool.standX, y: fishSchool.standY },
          label: "tự ra bờ săn Luồng Cá Thần",
        });
        this.currentThought = "🐟 Đánh hơi thấy Luồng Cá Thần — tự chạy ra bờ săn cho làng!";
        this._emergentBehaviorCd = 26;
        return true;
      }

      // 5. Biểu diễn quanh Đền Thờ truyền cảm hứng Đức Tin
      if (village && village.altar && (this.mood || 70) >= 65 && Math.hypot(village.altar.x - this.x, village.altar.y - this.y) <= 260) {
        this.playActionAnim("wolf_roar_howl", 0.9);
        village.addMana(14);
        village.petitionImpressivenessBonus = (village.petitionImpressivenessBonus || 0) + 5;
        this.currentThought = "✨ Hú vang quanh Đền Thờ — dân làng thêm kính ngưỡng!";
        if (particles) {
          particles.spawnRing(this.x, this.y - 12, 74, "#ffe27a");
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "✨ Sói biểu diễn quanh Đền (+14✦ · +5★)", "#ffe888", 18);
        }
        if (sfx && typeof sfx.wolfHowl === "function") sfx.wolfHowl();
        return true;
      }
      return false;
    }

    update(dt, ctxObj = {}) {
      const _aiStartX = this.x;
      const _aiStartY = this.y;
      this._canTriggerOracle = ctxObj.canTriggerOracle;
      this._onOracleTriggered = ctxObj.onOracleTriggered;
      const {
        island,
        resources,
        villagers,
        village,
        enemies = [],
        particles,
        sfx,
        triggerShake,
        onVillagerEaten,
        onEnemyKilled,
        onSpawnResource,
        onBuildingComplete,
        pauseLearningTimer = false,
        handCue = null,
        handWorldX = null,
        handWorldY = null,
        handEmpty = false,
        sunState = null,
        waveState = null,
        waveNumber = 0,
        fishSchool = null,
        kraken = null,
        onOceanFishing = null,
        onKrakenDefeated = null,
      } = ctxObj;

      this._activeMilitia = Array.isArray(ctxObj.militia) ? ctxObj.militia : [];
      if (this.holyAuraHealCd > 0) this.holyAuraHealCd = Math.max(0, this.holyAuraHealCd - dt);
      if (this.holyFervorTimer > 0) {
        this.holyFervorTimer = Math.max(0, this.holyFervorTimer - dt);
        if (this.combatStunTimer > 0) this.combatStunTimer = 0;
      }
      if (this.bloodlustTimer > 0) {
        this.bloodlustTimer = Math.max(0, this.bloodlustTimer - dt);
        if (this.bloodlustTimer <= 0 && (this.bloodlustStacks || 0) > 0) {
          this.bloodlustStacks = 0;
          this.syncCombatStats(village);
        }
      }
      if (this.tacticalRetreatTimer > 0) this.tacticalRetreatTimer = Math.max(0, this.tacticalRetreatTimer - dt);
      if (this._dirLockTimer > 0) this._dirLockTimer = Math.max(0, this._dirLockTimer - dt);
      if (this._observeBuildCd > 0) this._observeBuildCd = Math.max(0, this._observeBuildCd - dt);
      if (this._emergentBehaviorCd > 0) {
        this._emergentBehaviorCd = Math.max(0, this._emergentBehaviorCd - dt);
      } else if (
        !this.isStunned() &&
        !this.krakenGrabbed &&
        (this.aiState === "IDLE" || this.aiState === "WANDER") &&
        enemies.length === 0
      ) {
        this.tryEmergentCreatureBehavior(ctxObj);
      }

      // Gầm cảnh báo dân làng khi phát hiện đợt quái biển sắp đổ bộ (WARNING)
      if (
        waveState === "WARNING" &&
        waveNumber > this.warnedWaveNumber &&
        !this.isStunned() &&
        this.aiState !== "SLEEPING"
      ) {
        this.warnedWaveNumber = waveNumber;
        this.playActionAnim("wolf_roar_howl", 0.95);
        this.spawnRoarWaves(this.isEvil());
        if (sfx) sfx.wolfHowl(this.isEvil());
        if (particles) {
          particles.spawnText(this.x, this.y - this.drawHeight - 16, "⚠ SÓI GẦM CẢNH BÁO!", "#ffe082", 24);
        }
        for (const v of villagers) {
          if (v.alive) v.showEmote("!", "#ffe082", 2.0);
        }
        this.currentThought = `Cảm nhận Đợt ${waveNumber} sắp đổ bộ! Sẵn sàng nghênh chiến!`;
        this.pushLog(`Gầm cảnh báo Đợt ${waveNumber} sắp đổ bộ.`);
      }

      this.animTime += dt;
      if (this.hitStopTimer <= 0) {
        const animSpeedScale = this.isMoving && !this.actionAnim ? Math.max(0.6, Math.min(1.45, this._moveSpeedRatio || 1)) : 1;
        this._masterAnimTime = (this._masterAnimTime || 0) + dt * animSpeedScale;
      }
      this.handCue = handCue;
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      }
      if (this.actionAnim) {
        if (this.hitStopTimer <= 0) {
          this.actionAnim.timer += dt;
          const prog = this.actionAnim.timer / Math.max(0.05, this.actionAnim.duration);
          if (this.pendingStrike && this.actionAnim.key === "wolf_attack_bite") {
            if (prog >= this.pendingStrike.impactT) {
              this.resolvePendingStrike(ctxObj);
            }
          }
          if (
            this.pendingSpell &&
            (this.actionAnim.key === "wolf_cast_rain" || this.actionAnim.key === "wolf_attack_lightning")
          ) {
            if (prog >= this.pendingSpell.releaseT) {
              this.resolvePendingSpell(ctxObj);
            }
          }
          if (this.actionAnim && this.actionAnim.timer >= this.actionAnim.duration) {
            if (this.pendingStrike) this.resolvePendingStrike(ctxObj);
            if (this.pendingSpell) this.resolvePendingSpell(ctxObj);
            this.actionAnim = null;
          }
        }
      } else {
        if (this.pendingStrike) this.resolvePendingStrike(ctxObj);
        if (this.pendingSpell) this.resolvePendingSpell(ctxObj);
      }
      if (this.prevAnimBlend) {
        this.prevAnimBlend.timer -= dt;
        if (this.prevAnimBlend.timer <= 0) this.prevAnimBlend = null;
      }
      if (Math.abs(this.transitionSquash) > 0.001) {
        this.transitionSquash *= Math.pow(0.00015, dt);
        if (Math.abs(this.transitionSquash) < 0.002) this.transitionSquash = 0;
      }
      if (Math.abs(this.stepSquash) > 0.001) {
        this.stepSquash *= Math.pow(0.00012, dt);
        if (Math.abs(this.stepSquash) < 0.002) this.stepSquash = 0;
      }
      if (Math.hypot(this.lungeX, this.lungeY) > 0.4) {
        if (this.hitStopTimer <= 0) {
          const damp = Math.pow(0.0018, dt);
          this.lungeX *= damp;
          this.lungeY *= damp;
          if (Math.hypot(this.lungeX, this.lungeY) < 0.4) {
            this.lungeX = 0;
            this.lungeY = 0;
          }
        }
      }
      if (this._moveGraceTimer > 0) this._moveGraceTimer = Math.max(0, this._moveGraceTimer - dt);
      if (this._afterimageCd > 0) this._afterimageCd = Math.max(0, this._afterimageCd - dt);
      if (this.afterimageTimer > 0) this.afterimageTimer = Math.max(0, this.afterimageTimer - dt);
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      while (this.afterimages.length > 4) this.afterimages.shift();
      if (this._slashFxTimer > 0) this._slashFxTimer = Math.max(0, this._slashFxTimer - dt);
      if (Array.isArray(this.slashArcs) && this.slashArcs.length > 0) {
        for (let i = this.slashArcs.length - 1; i >= 0; i--) {
          this.slashArcs[i].life -= dt;
          if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
        }
      }
      for (let i = this.clawVfx.length - 1; i >= 0; i--) {
        this.clawVfx[i].timer -= dt;
        if (this.clawVfx[i].timer <= 0) this.clawVfx.splice(i, 1);
      }
      for (let i = this.castWaves.length - 1; i >= 0; i--) {
        this.castWaves[i].timer -= dt;
        if (this.castWaves[i].timer <= 0) this.castWaves.splice(i, 1);
      }
      for (let i = this.spellBeams.length - 1; i >= 0; i--) {
        this.spellBeams[i].timer -= dt;
        if (this.spellBeams[i].timer <= 0) this.spellBeams.splice(i, 1);
      }
      for (let i = this.roarWaves.length - 1; i >= 0; i--) {
        if (this.roarWaves[i].delay > 0) {
          this.roarWaves[i].delay -= dt;
        } else {
          this.roarWaves[i].timer -= dt;
          if (this.roarWaves[i].timer <= 0) this.roarWaves.splice(i, 1);
        }
      }
      if (this.evolveVfx) {
        this.evolveVfx.timer -= dt;
        if (this.evolveVfx.timer <= 0) this.evolveVfx = null;
      }
      if (this.finisherVfx) {
        this.finisherVfx.timer -= dt;
        if (this.finisherVfx.timer <= 0) this.finisherVfx = null;
      }
      for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
        this.impactFlashes[i].timer -= dt;
        if (this.impactFlashes[i].timer <= 0) this.impactFlashes.splice(i, 1);
      }
      for (let i = this.groundCracks.length - 1; i >= 0; i--) {
        this.groundCracks[i].timer -= dt;
        if (this.groundCracks[i].timer <= 0) this.groundCracks.splice(i, 1);
      }
      if (this.sprintDustTimer > 0) this.sprintDustTimer = Math.max(0, this.sprintDustTimer - dt);
      if (!this.isMoving && Math.abs(this.turnLean) > 0.001) {
        this.turnLean *= Math.pow(0.0005, dt);
        if (Math.abs(this.turnLean) < 0.002) this.turnLean = 0;
      }
      if (this.footprintTimer > 0) this.footprintTimer = Math.max(0, this.footprintTimer - dt);
      for (let i = this.footprints.length - 1; i >= 0; i--) {
        this.footprints[i].life -= dt;
        if (this.footprints[i].life <= 0) this.footprints.splice(i, 1);
      }

      this._seasonId = (ctxObj && ctxObj.seasonId) || (village && village.seasonId) || this._seasonId || "spring";
      this.syncCombatStats(village);
      if (this.morphFlash > 0) this.morphFlash = Math.max(0, this.morphFlash - dt);
    
      if (this.shameTimer > 0) this.shameTimer = Math.max(0, this.shameTimer - dt);
      if (this.shockTimer > 0) this.shockTimer = Math.max(0, this.shockTimer - dt);
      if (this.helpCooldown > 0) this.helpCooldown = Math.max(0, this.helpCooldown - dt);
      if (this.recentGoodAction) {
        this.recentGoodAction.timer -= dt;
        if (this.recentGoodAction.timer <= 0) this.recentGoodAction = null;
      }
      if (this.miracleCooldown > 0) this.miracleCooldown = Math.max(0, this.miracleCooldown - dt);
      if (this.spellCooldown > 0) this.spellCooldown = Math.max(0, this.spellCooldown - dt);
      if (this.observeSpellTimer > 0) this.observeSpellTimer = Math.max(0, this.observeSpellTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.villagerCheerBuffTimer > 0) this.villagerCheerBuffTimer = Math.max(0, this.villagerCheerBuffTimer - dt);
      if (this._villagerSocialCd > 0) this._villagerSocialCd = Math.max(0, this._villagerSocialCd - dt);
      if (this.lv7SkillCooldown > 0) this.lv7SkillCooldown = Math.max(0, this.lv7SkillCooldown - dt);
      if (this.quakeRoarCooldown > 0) this.quakeRoarCooldown = Math.max(0, this.quakeRoarCooldown - dt);
      if (this.aegisCoatCooldown > 0) this.aegisCoatCooldown = Math.max(0, this.aegisCoatCooldown - dt);
      if (this.aegisCoatTimer > 0) {
        this.aegisCoatTimer = Math.max(0, this.aegisCoatTimer - dt);
        if (this.aegisCoatTimer <= 0) {
          this.aegisShieldHp = 0;
          this.aegisShieldMaxHp = 0;
        }
      }
      if (this.comboShieldTimer > 0) {
        this.comboShieldTimer = Math.max(0, this.comboShieldTimer - dt);
        if (this.comboShieldTimer <= 0) {
          this.comboShieldHp = 0;
          this.comboShieldMaxHp = 0;
        }
      }
      if (this.undyingWillTimer > 0) this.undyingWillTimer = Math.max(0, this.undyingWillTimer - dt);
      if (this._undyingWillCd > 0) this._undyingWillCd = Math.max(0, this._undyingWillCd - dt);
      if (this._undyingShieldCd > 0) this._undyingShieldCd = Math.max(0, this._undyingShieldCd - dt);
      if (this._defensePulseCd > 0) this._defensePulseCd = Math.max(0, this._defensePulseCd - dt);
      const ctxEnemies = ctxObj && Array.isArray(ctxObj.enemies) ? ctxObj.enemies : [];
      this._nearbyEnemyCount = ctxEnemies.reduce(
        (acc, en) => acc + (en && en.alive && !en.isHeld && Math.hypot(en.x - this.x, en.y - this.y) <= 145 ? 1 : 0),
        0
      );

      // Vòng Bão Băng (frost_aura): mỗi 2.2s tỏa xung băng 145px làm chậm 20%/32% chạy & đánh + gây sát thương nhẹ theo ATK
      const blTick = this.getBlessingBonuses();
      if (!this.isStunned() && !this.isHeld && (blTick.frostAuraLevel || 0) > 0) {
        this._frostAuraTimer = (this._frostAuraTimer || 0) - dt;
        if (this._frostAuraTimer <= 0) {
          const auraR = blTick.frostAuraRadius || 145;
          const auraTargets = ctxEnemies.filter(
            (en) => en && en.alive && !en.isHeld && Math.hypot(en.x - this.x, en.y - this.y) <= auraR
          );
          if (auraTargets.length > 0) {
            this._frostAuraTimer = blTick.frostAuraInterval || 2.2;
            const frostDmg = Math.max(4, Math.round(this.atk * (blTick.frostAuraAtkMult || 0.24)));
            if (particles) {
              particles.spawnRing(this.x, this.y - 10, auraR, "#8ee8ff");
            }
            for (const en of auraTargets) {
              en.frostSlowTimer = Math.max(en.frostSlowTimer || 0, 2.4);
              en.frostSlowPct = Math.max(en.frostSlowPct || 0, blTick.frostAuraSlowPct || 20);
              const k = en.takeDamage(frostDmg, {
                particles,
                sfx: null,
                source: "wolf",
                village,
                creature: this,
                attacker: this,
                onKilled: ctxObj.onEnemyKilled,
              });
              if (k) {
                this.onWolfKillEnemy(en, {
                  enemies: ctxEnemies,
                  village,
                  particles,
                  sfx,
                  onEnemyKilled: ctxObj.onEnemyKilled,
                });
              }
            }
          } else {
            this._frostAuraTimer = 0.4;
          }
        }
      }

      // AI Sói tự động thi triển thông minh: Khiên Nguyên Tố (HP < 55% khi giao tranh) & Gầm Địa Chấn (>=4 địch <=155px)
      if ((this._autoSkillCheckCd || 0) > 0) {
        this._autoSkillCheckCd = Math.max(0, this._autoSkillCheckCd - dt);
      }
      const krakenInCombat = Boolean(
        ctxObj.kraken && ctxObj.kraken.alive && ctxObj.kraken.phase === "active"
      );
      const fightingBossOrKraken = Boolean(
        krakenInCombat ||
          (this.targetEntity && this.targetEntity.alive && (this.targetEntity.isRivalBeast || this.targetEntity.isDuelBoss)) ||
          ctxEnemies.some((en) => en && en.alive && !en.isHeld && (en.isRivalBeast || en.isDuelBoss))
      );
      const inWolfCombat = Boolean(this.aiState === "COMBAT" || this.waveCombatLock || fightingBossOrKraken);
      if (inWolfCombat && !this.isHeld && !this.isStunned() && (this._autoSkillCheckCd || 0) <= 0) {
        this._autoSkillCheckCd = 0.35;
        if (
          this.canCastAegisCoat() &&
          (this.aegisCoatTimer || 0) <= 0 &&
          this.maxHp > 0 &&
          this.hp > 0 &&
          this.hp / this.maxHp < 0.55
        ) {
          const threatNear = ctxEnemies.some(
            (en) => en && en.alive && !en.isHeld && Math.hypot(en.x - this.x, en.y - this.y) <= 220
          );
          if (threatNear || fightingBossOrKraken) {
            this.castAegisCoat(ctxObj);
            this._autoSkillCheckCd = 0.6;
          }
        }
        if (this.canCastQuakeRoar()) {
          let nearbyCount = 0;
          for (const en of ctxEnemies) {
            if (en && en.alive && !en.isHeld && Math.hypot(en.x - this.x, en.y - this.y) <= 155) {
              nearbyCount++;
            }
          }
          if (nearbyCount >= 4) {
            this.castQuakeRoar(ctxObj);
            this._autoSkillCheckCd = 0.6;
          }
        }
      }
      if (this.showOffTimer > 0) this.showOffTimer = Math.max(0, this.showOffTimer - dt);
      if (this.equipVfxTimer > 0) this.equipVfxTimer = Math.max(0, this.equipVfxTimer - dt);
      if (this.slamJumpTimer > 0) this.slamJumpTimer = Math.max(0, this.slamJumpTimer - dt);
      const eq = this.equipStats || {};
      if (!this.isStunned()) {
        if (eq.hpRegen > 0 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + eq.hpRegen * dt);
        }
        if ((eq.maxHpRegenPct || 0) > 0 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (eq.maxHpRegenPct / 100) * dt);
        }
        if (eq.energyRegen > 0 && this.energy < 100) {
          this.energy = Math.min(100, this.energy + eq.energyRegen * dt);
        }
        if (this._seasonId === "winter" && this.energy < 100) {
          this.energy = Math.min(100, this.energy + 2.2 * dt);
        }
        // Trường Học: Khi Sói ở gần Trường Học đã xây, âm thầm tự lĩnh ngộ phép Mưa/Sét chưa đạt 100%
        if (village && typeof village.getSchoolSpellLearnMult === "function") {
          const schoolMult = village.getSchoolSpellLearnMult();
          if (schoolMult > 1.05 && (this.spellKnowledge.rain < 100 || this.spellKnowledge.lightning < 100)) {
            const nearSchool = (village.buildings || []).some(
              (b) => b.alive && b.built && b.type === "school" && Math.hypot(b.x - this.x, b.y - this.y) < 220
            );
            if (nearSchool) {
              const targetKey =
                this.isEvil() && this.spellKnowledge.lightning < 100
                  ? "lightning"
                  : this.spellKnowledge.rain < 100
                  ? "rain"
                  : "lightning";
              const prevK = this.spellKnowledge[targetKey] || 0;
              const nextK = Math.min(100, prevK + 1.8 * schoolMult * dt);
              this.spellKnowledge[targetKey] = nextK;
              if (prevK < 100 && nextK >= 100) {
                const spName = SPELL_NAMES[targetKey] || targetKey;
                this.spellKnowledge[targetKey] = 100;
                this.pushLog(`🏫 Nhờ Trường Học, Sói đã tự thông hiểu phép ${spName} (100%)!`);
                if (particles) {
                  particles.spawnRing(this.x, this.y - 22, Math.round(this.drawHeight * 0.78), targetKey === "rain" ? "#7cf5ff" : "#ffe27a");
                  particles.spawnText(this.x, this.y - this.drawHeight - 18, `🏫 LĨNH NGỘ PHÉP ${spName.toUpperCase()}!`, "#ffe27a", 24);
                }
                if (sfx) sfx.victory();
              }
            }
          }
        }
      }
      if (this.fetchCooldown > 0) {
        this.fetchCooldown = Math.max(0, this.fetchCooldown - dt);
      }
      if (this.thoughtFeedback) {
        this.thoughtFeedback.timer -= dt;
        if (this.thoughtFeedback.timer <= 0) this.thoughtFeedback = null;
      }
      if (this.spellLearnBubble) {
        this.spellLearnBubble.timer -= dt;
        if (this.spellLearnBubble.timer <= 0) this.spellLearnBubble = null;
      }
      if (this.workAuraTimer > 0) {
        this.workAuraTimer = Math.max(0, this.workAuraTimer - dt);
        if (this.workAuraTimer <= 0) this.workAura = null;
      }
      for (const key of Object.keys(this.forbiddenTimers)) {
        this.forbiddenTimers[key] -= dt;
        if (this.forbiddenTimers[key] <= 0) delete this.forbiddenTimers[key];
      }

      // Trạng thái KIỆT SỨC / HỒI PHỤC (12s cạnh Đền thờ rồi hồi sinh 55% HP — không bao giờ chết vĩnh viễn)
      if (this.stunnedTimer > 0) {
        this.stunnedTimer = Math.max(0, this.stunnedTimer - dt);
        this.isMoving = false;
        this.thinking = null;
        this.x += (this.homeX - this.x) * Math.min(1, dt * 0.9);
        this.y += (this.homeY - this.y) * Math.min(1, dt * 0.9);
        if (this.stunnedTimer <= 0) {
          this.hp = Math.round(this.maxHp * 0.55);
          this.energy = Math.max(this.energy, 45);
          this.aiState = "IDLE";
          this.decisionCooldown = 2.0;
          this.playActionAnim("wolf_yawn_stretch", 1.15);
          this.evolveVfx = { timer: 0.9, maxTime: 0.9, isEvil: this.isEvil() };
          this.currentThought = "Đã hồi sức! Rũ lông sẵn sàng chiến đấu trở lại!";
          if (particles) {
            particles.spawnRing(this.x, this.y - 20, 120, "#8ef7c8");
            particles.spawnText(this.x, this.y - this.drawHeight - 16, "SÓI THẦN HỒI SỨC!", "#8ef7c8", 26);
          }
        }
        return;
      }

      // Hiệu ứng Thiêu Đốt (Hổ Thần) & Làm Chậm Băng (Gấu Băng) lên Sói
      if (this.enemySlowTimer > 0) {
        this.enemySlowTimer = Math.max(0, this.enemySlowTimer - dt);
      }
      if (this.enemyBurnTimer > 0 && !this.isStunned()) {
        this.enemyBurnTimer = Math.max(0, this.enemyBurnTimer - dt);
        this._enemyBurnTick = (this._enemyBurnTick || 0) - dt;
        if (this._enemyBurnTick <= 0) {
          this._enemyBurnTick = 0.5;
          const bDmg = Math.max(4, Math.round((this.enemyBurnDps || 12) * 0.5));
          this.hp = Math.max(1, this.hp - bDmg);
          if (particles) {
            particles.spawnText(this.x + (Math.random() - 0.5) * 18, this.y - this.drawHeight * 0.85, `🔥-${bDmg}`, "#ff8248", 18);
          }
        }
      }

      // Choáng chiến đấu ngắn (ví dụ: bị Kraken Đập Sóng hoặc Ưng Bão Lao Kích Lôi Điện) — không kích hoạt hồi sức 55% HP
      if (this.combatStunTimer > 0) {
        this.combatStunTimer = Math.max(0, this.combatStunTimer - dt);
        this.isMoving = false;
        return;
      }

      // Đang bị xúc tu Kraken quấn giữ (Sói 4 chân): bất động chờ Thần giải cứu bằng Bàn Tay / Sét / Khiên
      if (this.krakenGrabbed) {
        this.isMoving = false;
        this.thinking = null;
        if (!this.actionAnim) this.playActionAnim("wolf_hurt_shame", 0.55);
        return;
      }

      // Sói 2 chân (Lv 7–10) tự động phản công chém đứt xúc tu khi Thủy Quái Kraken nổi lên!
      if (this.krakenAttackCooldown > 0) {
        this.krakenAttackCooldown = Math.max(0, this.krakenAttackCooldown - dt);
      }
      if (this.krakenTarget && (!this.krakenTarget.alive || this.krakenTarget.phase === "retreating")) {
        this.krakenTarget = null;
      }
      if (!this.krakenTarget && kraken && kraken.alive && kraken.phase === "active" && this.getStageLevel() >= 7) {
        this.krakenTarget = kraken;
      }
      if (this.krakenTarget && this.krakenTarget.alive && this.krakenTarget.phase === "active" && this.getStageLevel() >= 7) {
        const kr = this.krakenTarget;
        const krRegen = this.equipStats && this.equipStats.combatRegenPerSec ? this.equipStats.combatRegenPerSec : 0;
        if (krRegen > 0 && this.hp < this.maxHp && !this.isStunned()) {
          this.hp = Math.min(this.maxHp, this.hp + krRegen * dt);
        }
        const distShore = Math.hypot(kr.shoreX - this.x, kr.shoreY - this.y);
        if (distShore > 92) {
          this.moveToward(kr.shoreX, kr.shoreY, this.getRegalWalkSpeed(1.28), dt, island, particles);
        } else {
          this.isMoving = false;
          this.updateDirection(kr.waterX - this.x, kr.waterY - this.y);
          if (this.krakenAttackCooldown <= 0) {
            const eq = this.equipStats || {};
            const blKr = this.getBlessingBonuses();
            const apexKr = this.getApexBonuses();
            const bossKrMult = 1 + (apexKr.bossDmgBonusPct || 0) / 100;
            const krShredPct = apexKr.endlessHpShredPct || 0;
            const krShredDmg = krShredPct > 0 && kr.maxHp > 0 ? Math.round(kr.maxHp * (krShredPct / 200)) : 0;
            const fervorKrMult = (this.holyFervorTimer || 0) > 0 ? 1.2 : 1.0;
            const spdMult = (1 + (eq.atkSpeed || 0) / 100) * (eq.atkSpeedMult || 1) * (this.titanTimer > 0 ? 1.5 : 1.0) * fervorKrMult;
            this.krakenAttackCooldown = Math.max(0.45, 0.95 / spdMult);
            this.playActionAnim("wolf_attack_bite", 0.45);
            const isCrit = Math.random() * 100 < (eq.critChance || 12);
            const dmg = Math.round(this.atk * (isCrit ? 1.75 : 1.25) * bossKrMult) + krShredDmg;
            kr.takeDamage(dmg, {
              source: "wolf",
              creature: this,
              particles,
              sfx,
              island,
              onKrakenDefeated,
            });
            if (kr.alive) {
              this.applyDragonSlayerBonus(kr, true, { particles, sfx, island, onKrakenDefeated });
            }
            if (isCrit && typeof this.gainLightningKnowledge === "function") {
              this.gainLightningKnowledge(4, particles, sfx);
            }
            if (kr.alive && blKr.burnPctPerSec > 0) {
              kr.burnTimer = Math.max(kr.burnTimer || 0, blKr.burnDuration || 3.0);
              kr.burnPctPerSec = Math.max(kr.burnPctPerSec || 0, blKr.burnPctPerSec);
              if (!Number.isFinite(kr._burnTickTimer) || kr._burnTickTimer <= 0) {
                kr._burnTickTimer = 0.5;
              }
            }
            if ((eq.lifestealPct || 0) > 0) {
              this.heal(Math.max(2, Math.round(dmg * (eq.lifestealPct / 100))), particles);
            }
            const krAng = Math.atan2(kr.waterY - this.y, kr.waterX - this.x);
            this.pushSlashArc((kr.shoreX + kr.waterX) * 0.5, (kr.shoreY + kr.waterY) * 0.5, krAng, isCrit);
            this.addUltCharge(9);
            this.shiftAlignment(+1.5, particles, null);
            this.recordHelpfulAction("DEFEND_VILLAGE", "đánh Thủy Quái Kraken");
            if (triggerShake) triggerShake(isCrit ? 8 : 5, 0.16);
          }
        }
        this._syncPostMoveLocomotionAndAfterimages(dt, _aiStartX, _aiStartY);
        return;
      }

      // Sau lần đầu chạm trán Kraken (thoát / được cứu / hạ Kraken): ưu tiên mở Thỉnh Thiên Ý cho FISH_AT_BEACH!
      if (
        this._pendingKrakenOracle &&
        (!kraken || !kraken.alive) &&
        !this.pendingQuestion &&
        !this.waveCombatLock &&
        this.aiState !== "COMBAT"
      ) {
        this._pendingKrakenOracle = false;
        this.oracleCooldown = 0;
        delete this.habitDecrees["FISH_AT_BEACH"];
        this.enterThinking({
          nextState: "IDLE",
          action: "FISH_AT_BEACH",
          thought: this.getQuestionText("FISH_AT_BEACH"),
        });
        return;
      }

      // Cập nhật các nhu cầu sống & hồi máu tự nhiên
      this.hunger = Math.min(100, this.hunger + this.hungerRate * dt);
      if (this.hunger > 85) {
        this.mood = Math.max(0, this.mood - 1.5 * dt);
      }
      if (this.hp < this.maxHp && this.aiState !== "COMBAT") {
        this.hp = Math.min(this.maxHp, this.hp + (this.aiState === "SLEEPING" ? 8.5 : 2.2) * dt);
      } else if (this.hp < this.maxHp && !this.isStunned()) {
        const combatRegen = this.equipStats && this.equipStats.combatRegenPerSec ? this.equipStats.combatRegenPerSec : 0;
        if (combatRegen > 0) {
          this.hp = Math.min(this.maxHp, this.hp + combatRegen * dt);
        }
      }

      if (this.oracleCooldown > 0 && this.aiState !== "WAITING_DECREE") {
        this.oracleCooldown = Math.max(0, this.oracleCooldown - dt);
      }

      if (this.learningWindow) {
        this.learningWindow.paused = Boolean(pauseLearningTimer);
        if (!pauseLearningTimer) {
          this.learningWindow.timer -= dt;
          if (this.learningWindow.timer <= 0) this.learningWindow = null;
        }
      } else if (this.decisionCooldown > 0 && this.aiState !== "THINKING") {
        this.decisionCooldown = Math.max(0, this.decisionCooldown - dt);
      }

      // KHÓA CHIẾN ĐẤU TUYỆT ĐỐI SUỐT ĐỢT QUÁI (từ lúc Đợt quái bắt đầu / còn bất kỳ quái nào sống -> tới khi sạch quái!)
      const allAliveEnemies = enemies.filter((e) => e && e.alive && !e.isHeld);
      const activeEnemies = allAliveEnemies.filter(
        (e) => !e.isAirborne && (island.isOnLand(e.x, e.y) || Boolean(e.isFlying && e.carryingVillager))
      );
      const combatLocked = waveState === "ACTIVE" || allAliveEnemies.length > 0;
      this.waveCombatLock = combatLocked;

      // Làm mượt quá trình vào / thoát Thế Chiến Đấu (Combat Stance)
      const stanceTarget = combatLocked && !this.isStunned() ? 1 : 0;
      this.combatStanceBlend += (stanceTarget - this.combatStanceBlend) * Math.min(1, dt * 6.5);

      if (combatLocked) {
        // Lưu tạm Thỉnh Ý đang chờ thay vì xóa mất để người chơi trả lời tiếp sau khi dọn sạch quái!
        if (this.pendingQuestion && !this._pausedQuestion) {
          this._pausedQuestion = this.pendingQuestion;
        }
        this.thinking = null;
        this.pendingQuestion = null;
        this.learningWindow = null;
        this.observeSpellTimer = 0;
        this.activeIslandAction = null;
        this.workAura = null;
        this.workAuraTimer = 0;
        this.carryingType = null;
        this.everydayState = null;
        this._handHoverTimer = 0;

        const allowTacticalRetreat =
          this.aiState === "RETREAT_SHAME" &&
          this.tacticalRetreatTimer > 0 &&
          (Boolean(this.retreatPoint) || ((this.retreatHealTimer || 0) > 0 && this.hp < this.maxHp * 0.65));
        const duelBoss = activeEnemies.find((e) => e && e.isDuelBoss);
        if (
          this.aiState !== "COMBAT" &&
          this.aiState !== "COMMAND_MOVE" &&
          !allowTacticalRetreat &&
          (duelBoss || !this.isActionForbidden("DEFEND_VILLAGE"))
        ) {
          this.aiState = "COMBAT";
          this.targetEntity = duelBoss || (activeEnemies.length > 0 ? this.findNearest(activeEnemies) : null);
          this.currentThought = duelBoss
            ? "⚔ Đấu tay đôi 1v1 Thần Thú! Hãy xem ai mới là Chúa Tể hòn đảo!"
            : this.isEvil()
              ? "Kẻ xâm lăng dám bước lên đảo?! Hỏa Lang sẽ thiêu rụi chúng!"
              : "Quái vật tấn công làng! Xông lên bảo vệ người dân!";
        }
      } else if (this._pausedQuestion && !this.pendingQuestion && !this.isStunned()) {
        if (ctxObj.canTriggerOracle !== false) {
          // Khôi phục lại câu hỏi Thỉnh Ý đã tạm ẩn trong lúc đánh quái
          this.pendingQuestion = this._pausedQuestion;
          this._pausedQuestion = null;
          this.aiState = "WAITING_DECREE";
          this.currentThought = this.pendingQuestion.questionText || this.currentThought;
          if (typeof ctxObj.onOracleTriggered === "function") {
            ctxObj.onOracleTriggered();
          }
        }
      }

      // TRẠNG THÁI NGỦ (SLEEPING -> chỉ hoạt động khi KHÔNG trong đợt chiến đấu)
      if (this.aiState === "SLEEPING" && !combatLocked) {
        this.isMoving = false;
        this.energy = Math.min(100, this.energy + 16 * dt);
        this.mood = Math.min(100, this.mood + 3 * dt);
        this.sleepZTimer -= dt;
        if (this.sleepZTimer <= 0 && particles) {
          this.sleepZTimer = 0.85;
          if (!this._usingMasterSheet) {
            particles.spawnText(
              this.x + this.facing * 24,
              this.y - this.drawHeight * 0.7,
              "Zzz",
              "#a8d8ff",
              22
            );
          }
        }
        if (this.energy >= 94 || this.hunger >= 88) {
          this.aiState = "IDLE";
          this.decisionCooldown = 2.8;
          this.playActionAnim("wolf_yawn_stretch", 1.25);
          this.currentThought = "Ngủ đã giấc! Vươn vai ngáp dài sẵn sàng khám phá!";
        }
        return;
      }

      // Phản ứng dự đoán theo Bàn Tay Thần (chỉ khi rảnh ngoài đợt chiến đấu!)
      if (
        !combatLocked &&
        handCue &&
        handWorldX !== null &&
        !this.isMoving &&
        !this.actionAnim &&
        this.aiState !== "COMBAT" &&
        this.aiState !== "THINKING"
      ) {
        this.updateFacing(handWorldX - this.x);
      }

      // Thỉnh thoảng vươn vai ngáp dài khi rảnh rỗi ngoài chiến đấu
      if (!combatLocked && this.aiState === "IDLE" && !this.isMoving && !this.actionAnim && !handCue) {
        this.idleYawnTimer -= dt;
        if (this.idleYawnTimer <= 0) {
          this.idleYawnTimer = 24 + Math.random() * 14;
          this.playActionAnim("wolf_yawn_stretch", 1.25);
        }
      }

      // Tiêu hao năng lượng khi thức
      const drain = this.isMoving ? this.energyDrainMove : this.energyDrainIdle;
      this.energy = Math.max(0, this.energy - drain * dt);

      // Khi đang tạm dừng để nhìn Thần làm mẫu phép (KHÔNG bao giờ kích hoạt trong đợt quái!)
      if (!combatLocked && this.observeSpellTimer > 0 && this.aiState !== "COMBAT" && this.aiState !== "THINKING") {
        this.isMoving = false;
        return;
      }

      // Giật lùi khi vừa bị Tát
      if (Math.hypot(this.recoilVx, this.recoilVy) > 10) {
        const nx = this.x + this.recoilVx * dt;
        const ny = this.y + this.recoilVy * dt;
        if (island.isOnLand(nx, ny)) {
          this.x = nx;
          this.y = ny;
        }
        this.recoilVx *= Math.pow(0.02, dt);
        this.recoilVy *= Math.pow(0.02, dt);
        this.isMoving = false;
      } else {
        this._frameSfx = sfx;
        this._frameShake = triggerShake;
        // Xung Nội Tại Đảo của 5 Hình Thái Tính Cách (mỗi 1.6s)
        this.applyArchetypeAura(dt, ctxObj);

        // Giảm dần hồi chiêu các tương tác đảo, buff tạm thời & hồi Nộ Tuyệt Kỹ
        if (this.nightAtkBuffTimer > 0) this.nightAtkBuffTimer = Math.max(0, this.nightAtkBuffTimer - dt);
        if (this.tauntShieldTimer > 0) this.tauntShieldTimer = Math.max(0, this.tauntShieldTimer - dt);
        if (this.growScale > 1) {
          this.growScale = Math.max(1, this.growScale - dt * 0.42);
        }
        if (this.titanTimer > 0) {
          this.titanTimer = Math.max(0, this.titanTimer - dt);
          this.stunnedTimer = 0;
          if (this.titanTimer <= 0) {
            this.growScale = 1;
            this.syncGrowthStage(false);
            this.syncCombatStats(village);
            if (particles) {
              particles.spawnText(this.x, this.y - this.drawHeight - 16, "✨ Kết thúc Hóa Khổng Lồ", "#ffe27a", 20);
            }
          }
        }
        this.addUltCharge((combatLocked ? 2.6 : 1.8) * dt);
        for (const k of Object.keys(this.islandActionCooldowns)) {
          this.islandActionCooldowns[k] -= dt;
          if (this.islandActionCooldowns[k] <= 0) delete this.islandActionCooldowns[k];
        }
        if (this.worldActCooldowns) {
          for (const k of Object.keys(this.worldActCooldowns)) {
            this.worldActCooldowns[k] -= dt;
            if (this.worldActCooldowns[k] <= 0) delete this.worldActCooldowns[k];
          }
        }

        // Hành vi đời thường đáng yêu khi yên bình (Ngủ dưới tán cây, Đuổi bướm, Mừng Bàn Tay Thần lơ lửng)
        if (!combatLocked && !this.isStunned() && (this.aiState === "IDLE" || this.aiState === "ROAM_ISLAND")) {
          // 3) Khi Bàn Tay Thần để không lơ lửng gần Sói <= 140px quá 1.5s -> Sói vẫy đuôi chạy lại ngước nhìn!
          if (handEmpty && handWorldX !== null && handWorldY !== null) {
            const distHand = Math.hypot(handWorldX - this.x, handWorldY - this.y);
            if (distHand <= 140) {
              this._handHoverTimer = (this._handHoverTimer || 0) + dt;
              if (
                this._handHoverTimer >= 1.5 &&
                (!this.everydayState || this.everydayState.kind !== "GREET_HAND") &&
                (this.everydayCooldown || 0) <= 18
              ) {
                this.everydayState = {
                  kind: "GREET_HAND",
                  timer: 4.0,
                  targetX: handWorldX,
                  targetY: handWorldY,
                  emoteCd: 0.9,
                };
                this.aiState = "IDLE";
                this.decisionCooldown = Math.max(this.decisionCooldown, 4.5);
                this._handHoverTimer = 0;
                this.everydayCooldown = 22 + Math.random() * 13;
                this.bond = Math.min(100, (this.bond || 0) + 2);
                this.mood = Math.min(100, (this.mood || 0) + 4);
                this.happyTimer = 0.8;
                this.currentThought = "🐾 Thần đưa tay lại gần! Vẫy đuôi mừng rỡ ngước nhìn!";
                if (particles) {
                  particles.spawnText(this.x, this.y - this.drawHeight - 14, "🐾 ❤", "#ff9ec4", 22);
                }
              }
            } else {
              this._handHoverTimer = Math.max(0, (this._handHoverTimer || 0) - dt * 1.5);
            }
          } else {
            this._handHoverTimer = Math.max(0, (this._handHoverTimer || 0) - dt * 2.0);
          }

          // 1 & 2) Cooldown 22–35s: cuộn tròn ngủ dưới bóng cây hoặc đuổi bướm cánh hoa
          if (this.aiState === "IDLE" && !this.everydayState) {
            this.everydayCooldown = Math.max(0, (this.everydayCooldown ?? 22) - dt);
            if (this.everydayCooldown <= 0) {
              this.everydayCooldown = 22 + Math.random() * 13;
              const nearbyTrees = resources.filter(
                (r) => r && r.alive && r.kind === "tree" && !r.isHeld && !r.isAirborne && island.isOnLand(r.x, r.y)
              );
              const pickNap = nearbyTrees.length > 0 && Math.random() < 0.52;
              if (pickNap) {
                const tree = this.findNearest(nearbyTrees);
                const tx = island.isOnLand(tree.x + 26, tree.y + 12) ? tree.x + 26 : tree.x;
                const ty = island.isOnLand(tree.x + 26, tree.y + 12) ? tree.y + 12 : tree.y;
                this.everydayState = {
                  kind: "NAP_TREE",
                  timer: 7.5,
                  targetX: tx,
                  targetY: ty,
                  arrived: false,
                  zTimer: 0.4,
                };
                this.decisionCooldown = Math.max(this.decisionCooldown, 8.2);
                this.currentThought = "🌳 Cuộn tròn ngủ trưa dưới bóng cây mát...";
              } else {
                const ang = Math.random() * Math.PI * 2;
                let bx = this.x + Math.cos(ang) * 105;
                let by = this.y + Math.sin(ang) * 68;
                if (!island.isOnLand(bx, by)) {
                  bx = island.centerX + (Math.random() - 0.5) * 180;
                  by = island.centerY + (Math.random() - 0.5) * 120;
                }
                this.everydayState = {
                  kind: "CHASE_BUTTERFLY",
                  timer: 5.5,
                  targetX: bx,
                  targetY: by,
                  hopTimer: 1.35,
                };
                this.decisionCooldown = Math.max(this.decisionCooldown, 6.2);
                this.currentThought = "🦋 Đuổi bắt bướm & cánh hoa trên đồng cỏ!";
                if (particles) {
                  particles.spawnText(this.x, this.y - this.drawHeight - 14, "🦋 Đuổi bướm!", "#ffe28a", 20);
                }
              }
            }
          }

          // Thực thi trạng thái đời thường đang chạy
          if (this.aiState === "IDLE" && this.everydayState) {
            const ev = this.everydayState;
            ev.timer -= dt;
            if (ev.kind === "NAP_TREE") {
              const dist = Math.hypot(ev.targetX - this.x, ev.targetY - this.y);
              if (!ev.arrived && dist > 26) {
                this.moveToward(ev.targetX, ev.targetY, this.getRegalWalkSpeed(0.88), dt, island, particles);
              } else {
                ev.arrived = true;
                this.isMoving = false;
                this.energy = Math.min(100, this.energy + 14 * dt);
                this.mood = Math.min(100, this.mood + 2.5 * dt);
                ev.zTimer = (ev.zTimer || 0) - dt;
                if (ev.zTimer <= 0 && particles) {
                  ev.zTimer = 1.15;
                  particles.spawnText(this.x + this.facing * 20, this.y - this.drawHeight * 0.72, "Zzz", "#a8d8ff", 20);
                }
              }
            } else if (ev.kind === "CHASE_BUTTERFLY") {
              ev.hopTimer = (ev.hopTimer || 0) - dt;
              const dist = Math.hypot(ev.targetX - this.x, ev.targetY - this.y);
              if (dist > 28) {
                this.moveToward(ev.targetX, ev.targetY, this.getRegalWalkSpeed(1.02), dt, island, particles);
              } else {
                this.isMoving = false;
                this.happyTimer = 0.25;
              }
              if (dist <= 34 || ev.hopTimer <= 0) {
                ev.hopTimer = 1.35;
                const a2 = Math.random() * Math.PI * 2;
                const nx = this.x + Math.cos(a2) * 115;
                const ny = this.y + Math.sin(a2) * 72;
                if (island.isOnLand(nx, ny)) {
                  ev.targetX = nx;
                  ev.targetY = ny;
                }
                if (particles) {
                  particles.spawn(ev.targetX, ev.targetY - 22, {
                    vx: (Math.random() - 0.5) * 32,
                    vy: -18 - Math.random() * 18,
                    size: 3.5,
                    color: Math.random() < 0.5 ? "#ffe57a" : "#ffa8d8",
                    life: 0.75,
                  });
                }
              }
            } else if (ev.kind === "GREET_HAND") {
              if (handEmpty && handWorldX !== null && handWorldY !== null) {
                ev.targetX = handWorldX;
                ev.targetY = handWorldY;
              }
              const dist = Math.hypot(ev.targetX - this.x, ev.targetY - this.y);
              if (dist > 56 && island.isOnLand(ev.targetX, ev.targetY)) {
                this.moveToward(ev.targetX, ev.targetY, this.getRegalWalkSpeed(0.95), dt, island, particles);
              } else {
                this.isMoving = false;
                this.updateFacing(ev.targetX - this.x);
                this.happyTimer = 0.3;
              }
              ev.emoteCd = (ev.emoteCd || 0) - dt;
              if (ev.emoteCd <= 0 && particles) {
                ev.emoteCd = 1.3;
                particles.spawnText(this.x, this.y - this.drawHeight - 12, "❤", "#ff9ec4", 18);
              }
            }

            if (ev.timer <= 0) {
              this.everydayState = null;
              this.isMoving = false;
              this.decisionCooldown = 2.0;
            }
          }
        } else if (this.everydayState && this.aiState !== "IDLE") {
          this.everydayState = null;
        }

        // AI sinh hoạt chỉ ra quyết định khi KHÔNG có đợt quái nào đang diễn ra
        if (!combatLocked && this.aiState === "IDLE" && !this.everydayState && this.decisionCooldown <= 0) {
          this.decideNextBehavior(resources, villagers, village, island, activeEnemies, sunState, fishSchool);
        }

        // Xử lý từng trạng thái AI
        if (!combatLocked && this.aiState === "WAITING_DECREE" && this.pendingQuestion) {
          // Sói Thần dừng lại, hướng mắt về mục tiêu và chờ Thần Linh ban Thánh Chỉ 1 lần duy nhất
          this.isMoving = false;
          const plan = this.pendingQuestion.plan;
          const tEnt = plan && plan.targetEntity;
          const tPt = plan && plan.targetPoint;
          const lookX = tEnt ? tEnt.x : tPt ? tPt.x : this.x + this.facing * 40;
          const lookY = tEnt ? tEnt.y : tPt ? tPt.y : this.y;
          this.updateDirection(lookX - this.x, lookY - this.y);
          if (particles && Math.random() < dt * 4) {
            particles.spawn(this.x + (Math.random() - 0.5) * 32, this.y - this.drawHeight * 0.72, {
              vx: (Math.random() - 0.5) * 10,
              vy: -18 - Math.random() * 14,
              size: 3,
              color: "#ffe680",
              life: 0.7,
            });
          }
        } else if (this.aiState === "MOVE_TO_ISLAND_ACT" && this.activeIslandAction) {
          const actObj = this.activeIslandAction;
          actObj.elapsed = (actObj.elapsed || 0) + dt;
          const ent = actObj.targetEntity && actObj.targetEntity.alive ? actObj.targetEntity : null;
          const tx = ent ? ent.x : actObj.targetPoint ? actObj.targetPoint.x : this.x;
          const ty = ent ? ent.y : actObj.targetPoint ? actObj.targetPoint.y : this.y;
          const dist = Math.hypot(tx - this.x, ty - this.y);
          const arrived =
            dist <= 44 ||
            actObj.elapsed >= 16.0 ||
            this.moveToward(tx, ty, this.getRegalWalkSpeed(1.0), dt, island, particles);
          if (arrived) {
            if (actObj.isAutonomousWorld) {
              this.executeAutonomousWorldInteraction(actObj, {
                particles,
                sfx,
                village,
                villagers,
                resources,
              });
            } else {
              this.executeIslandInteraction(actObj, {
                particles,
                sfx,
                village,
                villagers,
                enemies: activeEnemies,
                onSpawnResource,
                sunState,
                onOceanFishing,
              });
            }
          }
        } else if (this.aiState === "THINKING" && this.thinking) {
          // Đứng yên quay mặt về mục tiêu trong 2–3s hiện Bong bóng suy nghĩ; tạm dừng đếm khi người chơi đang mở menu nổi
          this.isMoving = false;
          const tEnt = this.thinking.targetEntity;
          const tPt = this.thinking.targetPoint;
          if (tEnt && !tEnt.alive) {
            this.thinking = null;
            this.aiState = "IDLE";
            this.decisionCooldown = 1.5;
          } else {
            const lookX = tEnt ? tEnt.x : tPt ? tPt.x : this.x + this.facing * 40;
            const lookY = tEnt ? tEnt.y : tPt ? tPt.y : this.y;
            this.updateDirection(lookX - this.x, lookY - this.y);
            // Hiệu ứng tụ khí (Tụ năng lượng Mưa / Tụ điện Sét) trong lúc THINKING chuẩn bị tung phép!
            if (particles && this.thinking.spellKey && Math.random() < dt * 14) {
              const isRain = this.thinking.spellKey === "rain";
              const ang = Math.random() * Math.PI * 2;
              const rad = this.drawHeight * (0.28 + Math.random() * 0.25);
              particles.spawn(this.x + Math.cos(ang) * rad, this.y - 8 - Math.random() * 14, {
                vx: -Math.cos(ang) * 14,
                vy: isRain ? -48 - Math.random() * 28 : -58 - Math.random() * 34,
                size: isRain ? 4 : 5,
                color: isRain
                  ? Math.random() > 0.3 ? "#7cf5ff" : "#e2fcff"
                  : Math.random() > 0.35 ? "#ffd85e" : "#ff6b38",
                life: 0.55,
              });
            }
            if (!pauseLearningTimer) {
              this.thinking.timer -= dt;
              if (this.thinking.timer <= 0) {
                this.commitThinking(ctxObj);
              }
            }
          }
        } else if (this.aiState === "RETREAT_SHAME") {
          if (this.retreatPoint) {
            const arrivedRetreat = this.moveToward(
              this.retreatPoint.x,
              this.retreatPoint.y,
              this.getRegalWalkSpeed(1.05),
              dt,
              island,
              particles
            );
            if (arrivedRetreat) {
              this.retreatPoint = null;
              this.isMoving = false;
              if (!((this.retreatHealTimer || 0) > 0 && this.hp < this.maxHp * 0.65)) {
                this.retreatHealTimer = 0;
                this.aiState = "IDLE";
              }
            }
          } else if ((this.retreatHealTimer || 0) > 0 && this.hp < this.maxHp * 0.65) {
            this.isMoving = false;
            this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.1 * dt);
            this.retreatHealTimer = Math.max(0, this.retreatHealTimer - dt);
            if (this.retreatHealTimer <= 0 || this.hp >= this.maxHp * 0.65) {
              this.retreatHealTimer = 0;
              this.aiState = "IDLE";
            }
          } else {
            this.retreatHealTimer = 0;
            this.aiState = "IDLE";
            this.isMoving = false;
          }
        } else if (this.aiState === "COMBAT") {
          const arch = this.getArchetype();
          // 1. Rút lui chiến thuật về Đài Chiến Thần / Đền Thờ hồi máu khi HP < 25%
          if (this.hp < this.maxHp * 0.25 && this.tacticalRetreatTimer <= 0) {
            const shrine = village && village.buildings.find((b) => b.alive && b.built && b.type === "shrine");
            const safePt = shrine ? { x: shrine.x, y: shrine.y + 38 } : { x: this.homeX, y: this.homeY + 26 };
            if (Math.hypot(safePt.x - this.x, safePt.y - this.y) > 95 && island.isOnLand(safePt.x, safePt.y)) {
              this.tacticalRetreatTimer = 14.0;
              this.retreatHealTimer = 3.5;
              this.retreatPoint = safePt;
              this.aiState = "RETREAT_SHAME";
              this.currentThought = shrine
                ? "HP nguy kịch! Rút về Đài Chiến Thần hồi phục trước khi phản công!"
                : "HP nguy kịch! Lùi về Đền Thờ chấn chỉnh lại đội hình!";
              if (particles) {
                particles.spawnText(this.x, this.y - this.drawHeight - 12, "🛡 RÚT LUI CHIẾN THUẬT!", "#8edfff", 22);
              }
              return;
            }
          }

          // 2. Niệm Phép chủ động TRỰC TIẾP trong chiến đấu (KHÔNG qua WAITING_DECREE / THINKING -> không bao giờ khựng!)
          if (
            this.spellCooldown <= 0 &&
            this.energy >= 20 &&
            activeEnemies.length > 0 &&
            !this.pendingStrike &&
            !this.pendingSpell
          ) {
            const spellPick = this.chooseCombatDirectSpell(activeEnemies, kraken);
            if (spellPick) {
              this.castCombatSpellDirect(spellPick.spell, spellPick.target, ctxObj);
              return;
            }
          }

          let target = this.targetEntity;
          if (
            !target ||
            !target.alive ||
            target.isHeld ||
            target.isAirborne ||
            (!island.isOnLand(target.x, target.y) && !(target.isFlying && target.carryingVillager))
          ) {
            const rescueTargets = activeEnemies.filter((e) => (e.isFlying && e.carryingVillager) || e.chompingVillager);
            const bossTarget =
              arch.id === "feral"
                ? activeEnemies.find((e) => e.kind === "boss" || (typeof e.isBossLike === "function" && e.isBossLike()))
                : null;
            target =
              rescueTargets.length > 0
                ? this.findNearest(rescueTargets)
                : bossTarget || (activeEnemies.length > 0 ? this.findNearest(activeEnemies) : null);
            this.targetEntity = target;
          }
          if (!target) {
            if (combatLocked) {
              // Quái vẫn đang lội bờ hoặc đợt quái đang tiếp diễn -> KHÔNG về IDLE, áp sát mép đất đón đánh!
              const approaching = allAliveEnemies.length > 0 ? this.findNearest(allAliveEnemies) : null;
              if (approaching) {
                let ix = approaching.x;
                let iy = approaching.y;
                for (let step = 0; step < 12 && !island.isOnLand(ix, iy); step++) {
                  ix += (island.centerX - ix) * 0.14;
                  iy += (island.centerY - iy) * 0.14;
                }
                if (island.isOnLand(ix, iy) && Math.hypot(ix - this.x, iy - this.y) > 48) {
                  this.moveToward(ix, iy, this.speed * 1.15, dt, island, particles);
                } else {
                  this.isMoving = false;
                  this.updateDirection(approaching.x - this.x, approaching.y - this.y);
                }
              } else {
                this.isMoving = false;
              }
            } else {
              this.aiState = "IDLE";
              this.decisionCooldown = 3.0;
              this.oracleCooldown = Math.max(this.oracleCooldown || 0, 6.0);
              this.showOffTimer = 2.4;
              this.isMoving = false;
              this.currentThought = "Đã quét sạch kẻ xâm lăng — hiên ngang bảo vệ đảo.";
            }
          } else {
            const targetIsBoss =
              target.kind === "boss" || (typeof target.isBossLike === "function" && target.isBossLike());
            // 3. Gầm Khai Chiến uy nghiêm khi lần đầu khóa mục tiêu Hải Quái Cự Thú (Boss)!
            if (targetIsBoss && !this.roaredBossIds.has(target.id)) {
              this.roaredBossIds.add(target.id);
              this.updateDirection(target.x - this.x, target.y - this.y);
              this.playActionAnim("wolf_roar_howl", 0.95);
              this.spawnRoarWaves(this.isEvil());
              if (sfx) sfx.wolfHowl(this.isEvil());
              if (triggerShake) triggerShake(8, 0.25);
              if (particles) {
                particles.spawnText(this.x, this.y - this.drawHeight - 16, "⚔ GẦM KHAI CHIẾN VỚI BOSS!", "#ffe27a", 25);
              }
              this.pushLog("Gầm uy nghiêm khai chiến với Hải Quái Cự Thú!");
            }
            const reach = 68 + (targetIsBoss ? 40 : target.kind === "brute" ? 14 : 0);
            const holdReach = reach + 36;
            const dist = Math.hypot(target.x - this.x, target.y - this.y);
            if (this.pendingStrike && this.pendingStrike.kind === "combat") {
              // Đang tung đòn — giữ nguyên vị trí và hướng đứng cố định cho tới khi xong đòn
              this.isMoving = false;
            } else if (this.pendingSpell) {
              this.isMoving = false;
            } else if (dist > (this.attackCooldown > 0 ? holdReach : reach)) {
              this.moveToward(target.x, target.y, this.speed * 1.24, dt, island, particles);
            } else {
              this.isMoving = false;
              const dxTarget = target.x - this.x;
              if (Math.abs(dxTarget) > 14 && !this.actionAnim) {
                this.facing = dxTarget >= 0 ? 1 : -1;
              }
              if (this.attackCooldown <= 0) {
                const eq = this.equipStats || {};
                const hasSwift = eq.affixes && eq.affixes.has("swift_hunt");
                const cheerMult = (this.villagerCheerBuffTimer || 0) > 0 ? 1.1 : 1.0;
                const fervorMult = (this.holyFervorTimer || 0) > 0 ? 1.2 : 1.0;
                const spdMult = Math.max(1, eq.atkSpeedMult || 1) * cheerMult * fervorMult;
                this.playActionAnim("wolf_attack_bite", Math.max(0.32, 0.52 / Math.sqrt(spdMult)));
                const baseCd = ((hasSwift ? 0.72 : 0.82) * (this.titanTimer > 0 ? 0.67 : 1.0)) / spdMult;
                this.attackCooldown = Math.max(0.28, baseCd);
                this.pendingStrike = {
                  kind: "combat",
                  target,
                  reach: holdReach,
                  isHeavySlam: false,
                  impactT: 0.36,
                };
              }
            }
          }
        } else if (this.aiState === "COMMAND_MOVE" && this.targetPoint) {
          if (this.moveToward(this.targetPoint.x, this.targetPoint.y, this.getRegalWalkSpeed(1.08), dt, island, particles)) {
            const arrival = this._moveBlocked ? null : this.pendingDirectArrival;
            this.pendingDirectArrival = null;
            this.targetPoint = null;
            if (arrival && arrival.kind === "bless_building" && arrival.target && arrival.target.alive) {
              const b = arrival.target;
              b.hp = Math.min(b.maxHp, (b.hp || b.maxHp) + Math.round(b.maxHp * 0.25));
              if (arrival.village) arrival.village.addMana(8);
              this.shiftAlignment(+2.5, particles, sfx);
              this.playActionAnim("wolf_roar_howl", 0.9);
              if (particles) {
                particles.spawnRuneCircle(b.x, b.y, { radius: 74, color: "#ffe27a", secondary: "#7cf5ff", duration: 1.8, glyphs: 8 });
                particles.spawnText(b.x, b.y - 54, `✨ Thần Thú ban phước ${b.name}! (+8 Mana)`, "#ffe27a", 21);
              }
              this.currentThought = `Đã ban phước & gia cố ${b.name}!`;
            } else if (arrival && arrival.kind === "treasure" && arrival.target && arrival.target.alive) {
              if (typeof arrival.onCollectTreasure === "function") {
                arrival.onCollectTreasure(arrival.target, "wolf");
              }
              this.playActionAnim("wolf_happy_pet", 0.8);
              this.currentThought = "Đào được báu vật ven biển rồi!";
            }
            this.aiState = "IDLE";
            this.decisionCooldown = 2.8;
          }
        } else if (this.aiState === "ROAM_ISLAND" && this.targetPoint) {
          if (this.moveToward(this.targetPoint.x, this.targetPoint.y, this.getRegalWalkSpeed(0.88), dt, island, particles)) {
            this.targetPoint = null;
            this.aiState = "IDLE";
            this.decisionCooldown = 2.0 + Math.random() * 2.2;
          }
        } else if (this.aiState === "SEEK_SLEEP" && this.sleepSpot) {
          if (this.moveToward(this.sleepSpot.x, this.sleepSpot.y, this.getRegalWalkSpeed(0.85), dt, island, particles)) {
            this.sleepSpot = null;
            this.aiState = "SLEEPING";
            this.isMoving = false;
            this.currentThought = "Cuộn tròn ngủ ngon giấc... khò khò...";
          }
        } else if (this.aiState === "FORAGE_FISH" && this.targetPoint) {
          if (Math.hypot(this.targetPoint.x - this.x, this.targetPoint.y - this.y) > 24) {
            this.moveToward(this.targetPoint.x, this.targetPoint.y, this.getRegalWalkSpeed(1.0), dt, island, particles);
          } else {
            // Đảm bảo Sói thực sự đang đứng sát mép nước biển hoặc bờ suối (tuyệt đối không vồ cá trên đất khô!)
            const nearWater =
              typeof island.isNearWaterEdge === "function" ? island.isNearWaterEdge(this.x, this.y) : true;
            if (!nearWater && typeof island.getWaterEdgeFishingSpot === "function") {
              const respot = island.getWaterEdgeFishingSpot(this.x, this.y);
              if (respot) {
                this.targetPoint = respot;
                this.moveToward(respot.x, respot.y, this.getRegalWalkSpeed(1.0), dt, island, particles);
                return;
              }
            }
            this.isMoving = false;
            const wx = Number.isFinite(this.targetPoint.waterX) ? this.targetPoint.waterX : this.x + this.facing * 26;
            const wy = Number.isFinite(this.targetPoint.waterY) ? this.targetPoint.waterY : this.y + 18;
            this.updateFacing(wx - this.x);
            if (!this.actionAnim || this.actionAnim.key !== "wolf_fish_pounce") {
              this.playActionAnim("wolf_fish_pounce", Math.max(0.8, this.fishTimer));
              if (particles) {
                particles.spawnRing(wx, wy, 36, "#7cf5ff");
                particles.spawnBurst(wx, wy, 7, ["#c4f8ff", "#7cf5ff"], 55);
              }
            }
            this.fishTimer -= dt;
            if (this.fishTimer <= 0) {
              const srcLabel = this.targetPoint.source === "stream" ? "bờ suối" : "mép biển";
              this.targetPoint = null;
              this.aiState = "IDLE";
              this.playActionAnim("wolf_eat", 0.85);
              this.decisionCooldown = 3.5;
              this.hunger = Math.max(0, this.hunger - 52);
              this.mood = Math.min(100, this.mood + 12);
              this.happyTimer = 0.65;
              this.addGrowth(1.0, particles, sfx);
              if (sfx) sfx.splash();
              if (particles) {
                particles.spawnRing(wx, wy, 52, "#7cf5ff");
                particles.spawnBurst(wx, wy, 12, ["#b8f9ff", "#7cf5ff", "#ffffff"], 76);
                particles.spawnText(this.x, this.y - this.drawHeight - 14, `🐟 VỒ CÁ SÁT ${srcLabel.toUpperCase()}! (-52 Đói)`, "#7cf5ff", 22);
              }
              this.currentThought = "Cá tươi vừa vồ dưới nước ngon quá! No căng bụng rồi!";
              this.pushLog(`Tự ra sát ${srcLabel} vồ cá ăn no bụng.`);
            }
          }
        } else if (this.aiState === "OBSERVE_VILLAGER") {
          const v = this.targetEntity;
          if (!v || !v.alive || !v.profession) {
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.decisionCooldown = 2.2;
          } else {
            const dist = Math.hypot(v.x - this.x, v.y - this.y);
            if (dist > 78) {
              this.moveToward(v.x, v.y, this.speed * 0.85, dt, island, particles);
            } else {
              this.isMoving = false;
              this.updateFacing(v.x - this.x);
              this.observeTimer -= dt;
              if (this.observeTimer <= 0) {
                // Bắt chước ngay nghề mà người dân đang làm!
                const jobMap = { farmer: "farm", lumberjack: "wood", miner: "stone", builder: "build" };
                const learned = jobMap[v.profession];
                if (learned === "farm") {
                  const g = resources.filter((r) => r.alive && r.kind === "grain");
                  if (g.length > 0) this.startSupportJob("farm", this.findNearest(g));
                  else this.aiState = "IDLE";
                } else if (learned === "wood") {
                  const tr = resources.filter((r) => r.alive && r.kind === "tree");
                  if (tr.length > 0) this.startSupportJob("wood", this.findNearest(tr));
                  else this.aiState = "IDLE";
                } else if (learned === "stone") {
                  const or = resources.filter((r) => r.alive && r.kind === "ore");
                  if (or.length > 0) this.startSupportJob("stone", this.findNearest(or));
                  else this.aiState = "IDLE";
                } else if (learned === "build") {
                  const needB = village ? village.buildings.filter((b) => b.alive && (!b.built || b.hp < b.maxHp)) : [];
                  if (needB.length > 0) this.startSupportJob("build", this.findNearest(needB));
                  else this.aiState = "IDLE";
                } else {
                  this.aiState = "IDLE";
                }
                if (this.aiState !== "IDLE" && particles && this.workAura) {
                  if (sfx) sfx.learn(true);
                  particles.spawnText(this.x, this.y - this.drawHeight - 16, `💡 HỌC THEO: ${this.workAura.label.toUpperCase()}!`, this.workAura.hex, 23);
                  this.pushLog(`💡 Quan sát ${v.name} & tự học "${this.workAura.label}"!`);
                }
              }
            }
          }
        } else if ((this.aiState === "HUNT_GRAIN" || this.aiState === "HUNT_VILLAGER") && this.targetEntity) {
          const t = this.targetEntity;
          if (!t.alive || t.isHeld || t.isAirborne || !island.isOnLand(t.x, t.y)) {
            this.targetEntity = null;
            this.aiState = "IDLE";
            this.decisionCooldown = 2.0;
            this.isMoving = false;
          } else {
            const spd = this.aiState === "HUNT_VILLAGER" ? this.speed * 1.08 : this.speed;
            if (Math.hypot(t.x - this.x, t.y - this.y) < 58) {
              const act = this.aiState === "HUNT_GRAIN" ? "EAT_GRAIN" : "EAT_VILLAGER";
              this.consumeTarget(t, act, particles, sfx, onVillagerEaten);
              this.isMoving = false;
            } else {
              this.moveToward(t.x, t.y, spd, dt, island, particles);
            }
          }
        } else if (this.aiState === "HELP_BUILD") {
          // HỖ TRỢ XÂY NHÀ / SỬA CÔNG TRÌNH — TỎA ÁNH SÁNG NÂU ĐẤT (#d49557)
          const b = this.targetEntity;
          if (!b || !b.alive || (b.built && b.hp >= b.maxHp)) {
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.workAura = null;
            this.decisionCooldown = 3.0;
            this.isMoving = false;
          } else if (Math.hypot(b.x - this.x, b.y - this.y) < 82) {
            this.isMoving = false;
            this.setWorkAura("build", 4.5);
            const isSpark = this.isMutationSpark();
            if (!b.built) {
              const steps = isSpark ? 4 : 2;
              for (let s = 0; s < steps; s++) {
                if (!b.built) b.addBuildWork(particles, s === 0 ? sfx : null, onBuildingComplete);
              }
              if (particles) {
                particles.spawnRing(b.x, b.y - 12, 95, WORK_AURAS.build.hex);
                particles.spawnText(
                  b.x,
                  b.y - b.h - 14,
                  isSpark ? `✨ SÓI XÂY THẦN TỐC! (+${steps} BƯỚC)` : `🔨 SÓI PHỤ XÂY ${b.name.toUpperCase()}!`,
                  WORK_AURAS.build.hex,
                  24
                );
              }
              this.pushLog(`Hào quang Nâu: phụ xây ${b.name} (+8 Thiện).`);
            } else {
              b.repair(isSpark ? 90 : 45, particles, sfx);
              if (particles) {
                particles.spawnRing(b.x, b.y - 12, 85, WORK_AURAS.build.hex);
                particles.spawnText(b.x, b.y - b.h - 14, `🔨 SÓI SỬA ${b.name.toUpperCase()}!`, WORK_AURAS.build.hex, 23);
              }
              this.pushLog(`Hào quang Nâu: sửa chữa ${b.name} (+8 Thiện).`);
            }
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.helpCooldown = 14.0;
            this.decisionCooldown = 4.5;
            this.showOffTimer = 3.5;
            this.happyTimer = 0.7;
            this.mood = Math.min(100, this.mood + 10);
            this.addGrowth(isSpark ? 1.8 : 1.0, particles, sfx);
            this.shiftAlignment(+8, particles, sfx);
            this.openLearningWindow("HELP_VILLAGE");
          } else {
            this.setWorkAura("build", 4.0);
            this.moveToward(b.x, b.y, this.speed * 1.05, dt, island, particles);
          }
        } else if (
          this.aiState === "HELP_FARM" ||
          this.aiState === "HELP_WOOD" ||
          this.aiState === "HELP_STONE" ||
          this.aiState === "HELP_VILLAGE"
        ) {
          // HỖ TRỢ LÀM RUỘNG (VÀNG) / CHẶT GỖ (XANH LÁ) / KHAI THÁC ĐÁ (XÁM BẠC)
          const auraKey =
            this.aiState === "HELP_FARM"
              ? "farm"
              : this.aiState === "HELP_WOOD"
              ? "wood"
              : this.aiState === "HELP_STONE"
              ? "stone"
              : this.carryingType === "wood"
              ? "wood"
              : this.carryingType === "stone"
              ? "stone"
              : "farm";
          this.setWorkAura(auraKey, 3.5);

          if (!this.carryingType) {
            const t = this.targetEntity;
            if (!t || !t.alive || t.isHeld || t.isAirborne) {
              this.aiState = "IDLE";
              this.workAura = null;
              this.decisionCooldown = 3.0;
              this.isMoving = false;
            } else if (Math.hypot(t.x - this.x, t.y - this.y) < 58) {
              this.carryingType = t.kind === "tree" ? "wood" : t.kind === "ore" ? "stone" : "grain";
              if (t.kind === "tree") {
                t.alive = false;
                if (onSpawnResource) onSpawnResource("tree", t.x + (Math.random() - 0.5) * 34, t.y + (Math.random() - 0.5) * 20, true);
              } else if (t.kind === "grain") {
                t.shakeTimer = 0.25;
                if (onSpawnResource) onSpawnResource("grain", t.x + (Math.random() - 0.5) * 34, t.y + (Math.random() - 0.5) * 18, true);
              } else {
                t.shakeTimer = 0.25;
              }
              this.targetEntity = null;
              if (sfx) sfx.pickup();
              if (particles && this.workAura) {
                particles.spawnRing(t.x, t.y - 10, 62, this.workAura.hex);
              }
              this.currentThought = `Mang ${this.carryingType === "wood" ? "Gỗ" : this.carryingType === "stone" ? "Đá" : "Lúa"} về Đền giúp dân!`;
            } else {
              this.moveToward(t.x, t.y, this.speed, dt, island, particles);
            }
          } else if (village) {
            const depot =
              this.carryingType === "grain"
                ? village.buildings.find((b) => b.alive && b.built && b.type === "granary") || village.altar
                : village.altar;
            if (Math.hypot(depot.x - this.x, depot.y + 36 - this.y) < 82) {
              const isSpark = this.isMutationSpark();
              const mult = isSpark ? 2 : 1;
              if (this.carryingType === "wood") {
                village.addWood(30 * mult);
                if (particles) {
                  particles.spawnRing(depot.x, depot.y - 16, 86, WORK_AURAS.wood.hex);
                  particles.spawnText(
                    depot.x,
                    depot.y - 90,
                    isSpark ? `✨ ĐỘT BIẾN! +${30 * mult} GỖ!` : `🌲 SÓI PHỤ GỖ +30!`,
                    WORK_AURAS.wood.hex,
                    isSpark ? 26 : 24
                  );
                }
                this.pushLog(`Hào quang Xanh lá: phụ chặt +${30 * mult} Gỗ (+8 Thiện).`);
              } else if (this.carryingType === "stone") {
                village.addStone(22 * mult);
                if (particles) {
                  particles.spawnRing(depot.x, depot.y - 16, 86, WORK_AURAS.stone.hex);
                  particles.spawnText(
                    depot.x,
                    depot.y - 90,
                    isSpark ? `✨ ĐỘT BIẾN! +${22 * mult} ĐÁ!` : `⛏ SÓI PHỤ ĐÁ +22!`,
                    WORK_AURAS.stone.hex,
                    isSpark ? 26 : 24
                  );
                }
                this.pushLog(`Hào quang Xám bạc: phụ khai thác +${22 * mult} Đá (+8 Thiện).`);
              } else {
                village.addGrain(25 * mult);
                if (particles) {
                  particles.spawnRing(depot.x, depot.y - 16, 86, WORK_AURAS.farm.hex);
                  particles.spawnText(
                    depot.x,
                    depot.y - 90,
                    isSpark ? `✨ ĐỘT BIẾN! +${25 * mult} LÚA!` : `🌾 SÓI PHỤ RUỘNG +25 LÚA!`,
                    WORK_AURAS.farm.hex,
                    isSpark ? 26 : 24
                  );
                }
                this.pushLog(`Hào quang Vàng: phụ làm ruộng +${25 * mult} Lúa (+8 Thiện).`);
              }
              this.carryingType = null;
              this.aiState = "IDLE";
              this.helpCooldown = 14.0;
              this.decisionCooldown = 4.5;
              this.showOffTimer = 3.5; // Khoe công vẫy đuôi chờ thưởng!
              this.happyTimer = 0.7;
              this.mood = Math.min(100, this.mood + 10);
              this.addGrowth(isSpark ? 1.8 : 1.0, particles, sfx);
              this.shiftAlignment(+8, particles, sfx);
              if (sfx) sfx.buildDone();
              this.openLearningWindow("HELP_VILLAGE");
            } else {
              this.moveToward(depot.x, depot.y + 36, this.speed, dt, island, particles);
            }
          }
        } else if (this.aiState === "ENTERTAIN_VILLAGERS") {
          const v = this.targetEntity;
          if (!v || !v.alive) {
            this.aiState = "IDLE";
            this.decisionCooldown = 3.0;
          } else if (Math.hypot(v.x - this.x, v.y - this.y) < 88) {
            const isSpark = this.isMutationSpark();
            const manaGain = isSpark ? 32 : 16;
            this.playActionAnim(this.isEvil() ? "wolf_happy_pet" : "wolf_cast_rain", 1.05);
            this.danceTimer = 0;
            this.happyTimer = 0.85;
            this.showOffTimer = 2.0;
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.decisionCooldown = 5.0 + Math.random() * 3.0;
            this.mood = Math.min(100, this.mood + 14);
            this.addGrowth(isSpark ? 1.5 : 0.8, particles, sfx);
            if (village) village.addMana(manaGain);
            this.shiftAlignment(+7, particles, sfx);
            if (sfx) sfx.dance();

            let playedWithChild = false;
            villagers.forEach((vil) => {
              if (!vil.alive || Math.hypot(vil.x - this.x, vil.y - this.y) >= 220) return;
              if (vil.isChild && !this.isEvil()) {
                vil.accelerateChildGrowth(8.0, particles);
                playedWithChild = true;
              } else {
                vil.applyWorkBoost("cheer", 15.0);
              }
            });

            if (particles) {
              particles.spawnRing(this.x, this.y - 10, isSpark ? 148 : 118, isSpark ? "#c79eff" : "#ffe58a");
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 14,
                playedWithChild
                  ? `✨ BAN PHƯỚC EM BÉ (+8s Lớn · +${manaGain}M)`
                  : `✨ BAN PHƯỚC CỔ VŨ (+35% Tốc · +${manaGain}M)`,
                isSpark ? "#d9b8ff" : "#9ef5c8",
                22
              );
              this.spawnNoblePraiseVfx(particles);
            }
            this.openLearningWindow("ENTERTAIN_VILLAGERS");
            this.pushLog(
              playedWithChild
                ? `Ban phước cho em bé mới sinh (giúp lớn nhanh +${manaGain} Mana).`
                : `Ban phước cổ vũ dân làng (+35% tốc độ lao động, +${manaGain} Mana).`
            );
          } else {
            this.moveToward(v.x, v.y, this.speed, dt, island, particles);
          }
        } else if (this.aiState === "OVERSEER_ROAR") {
          const v = this.targetEntity;
          if (!v || !v.alive) {
            this.aiState = "IDLE";
            this.decisionCooldown = 3.0;
          } else if (Math.hypot(v.x - this.x, v.y - this.y) < 105) {
            this.updateDirection(v.x - this.x, v.y - this.y);
            this.playActionAnim("wolf_roar_howl", 1.05);
            this.spawnRoarWaves(true);
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.setWorkAura("overseer", 3.5);
            this.decisionCooldown = 5.5 + Math.random() * 3.0;
            if (village) village.addMana(12);
            this.shiftAlignment(-5, particles, sfx);
            if (sfx) sfx.roar();
            if (triggerShake) triggerShake(7, 0.2);
            if (particles) {
              particles.spawnRing(this.x, this.y - 12, 165, "#ff5c2b");
              particles.spawnText(this.x, this.y - this.drawHeight - 14, "🔥 GẦM THÚC GIỤC! DÂN CHẠY x1.5!", "#ff7c47", 24);
            }
            villagers.forEach((vil) => {
              if (vil.alive && !vil.isChild && Math.hypot(vil.x - this.x, vil.y - this.y) < 250) {
                vil.applyWorkBoost("fear", 14.0);
              }
            });
            this.openLearningWindow("TERRORIZE_VILLAGERS");
            this.pushLog("Hỏa Lang gầm thúc giục: dân làm nhanh x1.5 vì sợ (+12 Mana).");
          } else {
            this.moveToward(v.x, v.y, this.speed * 1.05, dt, island, particles);
          }
        } else if (this.aiState === "TERRORIZE_VILLAGERS") {
          const v = this.targetEntity;
          if (!v || !v.alive) {
            this.aiState = "IDLE";
            this.decisionCooldown = 4.0;
          } else if (Math.hypot(v.x - this.x, v.y - this.y) < 95) {
            this.updateDirection(v.x - this.x, v.y - this.y);
            this.playActionAnim("wolf_roar_howl", 1.05);
            this.spawnRoarWaves(this.isEvil());
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.decisionCooldown = 6.5 + Math.random() * 3.5;
            this.addGrowth(0.8, particles, sfx);
            if (village) village.addMana(20);
            this.shiftAlignment(-9, particles, sfx);
            if (sfx) sfx.roar();
            if (triggerShake) triggerShake(9, 0.25);
            if (particles) {
              particles.spawnRing(this.x, this.y - 12, 155, "#ff5526");
              particles.spawnText(this.x, this.y - this.drawHeight - 14, "GẦM HÙ DỌA! +20 MANA", "#ff7c52", 25);
            }
            villagers.forEach((vil) => {
              if (vil.alive && Math.hypot(vil.x - this.x, vil.y - this.y) < 230) {
                vil.showEmote("!", "#ff5238", 2.2);
              }
            });
            this.openLearningWindow("TERRORIZE_VILLAGERS");
            this.pushLog("Gầm hù dọa dân cống nạp Mana (+20 Mana, -9 Thiện).");
          } else {
            this.moveToward(v.x, v.y, this.speed * 1.05, dt, island, particles);
          }
        } else if (this.aiState === "SMASH_BUILDING") {
          const b = this.targetEntity;
          if (!b || !b.alive) {
            this.aiState = "IDLE";
            this.decisionCooldown = 4.0;
          } else if (Math.hypot(b.x - this.x, b.y - this.y) < 82) {
            this.updateDirection(b.x - this.x, b.y - this.y);
            const anim = this.playActionAnim("wolf_attack_bite", 0.62);
            const isHeavySlam = Boolean(anim && anim.heavySlam);
            this.pendingStrike = {
              kind: "smash",
              target: b,
              isHeavySlam,
              impactT: isHeavySlam ? 0.6 : 0.36,
            };
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.decisionCooldown = 7.0 + Math.random() * 3.5;
          } else {
            this.moveToward(b.x, b.y, this.speed * 1.08, dt, island, particles);
          }
        } else if (this.aiState === "FETCH_ROCK") {
          const rk = this.targetEntity;
          if (!rk || !rk.alive || !island.isOnLand(rk.x, rk.y)) {
            this.aiState = "IDLE";
            this.targetEntity = null;
            this.decisionCooldown = 2.0;
          } else if (!rk.isAirborne && Math.hypot(rk.x - this.x, rk.y - this.y) < 58) {
            rk.wasDroppedByHand = false;
            this.carryingType = null;
            this.targetEntity = null;
            this.aiState = "IDLE";
            this.decisionCooldown = 3.2;
            this.fetchCooldown = 20.0;
            this.happyTimer = 0.95;
            this.playActionAnim("wolf_happy_pet", 1.05);
            this.showOffTimer = 2.0;
            this.mood = Math.min(100, this.mood + 18);
            this.bond = Math.min(100, this.bond + 10);
            this.addGrowth(1.2, particles, null, { raw: true });
            if (village && typeof village.addMana === "function") {
              village.addMana(15);
            }
            if (sfx) sfx.pet();
            if (particles) {
              this.spawnNoblePraiseVfx(particles);
              particles.spawnRing(this.x, this.y - 10, 62, "#aef7ff");
              particles.spawnText(
                this.x,
                this.y - this.drawHeight - 16,
                "🐾 Nhặt đồ vui quá! +18 Tâm Trạng · +1.2% Lớn · +15M",
                "#aef7ff",
                22
              );
            }
            this.pushLog("🐾 Chơi ném-nhặt đồ với Thần (+18 Tâm Trạng, +1.2% Lớn, +15 Đức Tin).");
          } else {
            this.moveToward(rk.x, rk.y, this.speed * 1.22, dt, island, particles);
          }
        } else if (this.aiState === "RETURN_ROCK") {
          const rk = this.targetEntity;
          if (!rk || !rk.alive) {
            this.aiState = "IDLE";
            this.carryingType = null;
          } else {
            const mouth = this.getMouthPosition();
            rk.x = mouth.x;
            rk.y = this.y + 6;
            rk.z = Math.max(12, this.drawHeight * 0.42);
            if (this.moveToward(this.homeX, this.homeY, this.speed * 1.12, dt, island, particles)) {
              rk.throwWithVelocity(this.facing * 45, 20, 75);
              this.carryingType = null;
              this.targetEntity = null;
              this.aiState = "IDLE";
              this.decisionCooldown = 4.0;
              this.fetchCooldown = 20.0;
              this.happyTimer = 0.85;
              this.playActionAnim("wolf_happy_pet", 1.05);
              this.showOffTimer = 2.0;
              this.mood = Math.min(100, this.mood + 18);
              this.bond = Math.min(100, this.bond + 10);
              this.addGrowth(1.2, particles, sfx, { raw: true });
              if (village && typeof village.addMana === "function") {
                village.addMana(15);
              }
              if (sfx) sfx.pet();
              if (particles) {
                this.spawnNoblePraiseVfx(particles);
                particles.spawnText(this.x, this.y - this.drawHeight - 14, "🐾 Nhặt đồ thành công! +1.2% Lớn · +15M", "#aef7ff", 22);
              }
              this.pushLog("Chơi ném-nhặt đồ vui vẻ (+18 Tâm trạng, +1.2% Lớn, +15 Đức Tin).");
            }
          }
        } else {
          this.isMoving = false;
          if (this.aiState !== "IDLE") {
            this.aiState = "IDLE";
            this.targetPoint = null;
            this.targetEntity = null;
            this.activeIslandAction = null;
            this.thinking = null;
            this.pendingQuestion = null;
            this.decisionCooldown = 1.6;
          }
        }
      }

      // Hạt hào quang xung quanh Sói Thần (ưu tiên màu nghề -> màu 5 Hình Thái -> Thiện/Ác!)
      this.auraTimer -= dt;
      if (this.auraTimer <= 0 && particles) {
        const wa = this.workAura;
        const arch = this.getArchetype();
        const archCol = arch && arch.id !== "origin" ? arch.color : null;
        this.auraTimer = wa ? 0.1 : this.isEvil() ? 0.14 : 0.2;
        const evil = this.isEvil();
        const spread = this.drawHeight * 0.58;
        particles.spawn(
          this.x + (Math.random() - 0.5) * spread,
          this.y - 24 - Math.random() * this.drawHeight * 0.62,
          {
            vx: (Math.random() - 0.5) * 20,
            vy: wa ? -32 - Math.random() * 24 : evil ? -36 - Math.random() * 26 : -22 - Math.random() * 18,
            size: wa ? 5 : evil ? 5 : 4,
            color: wa
              ? Math.random() > 0.25 ? wa.hex : "#ffffff"
              : archCol
              ? Math.random() > 0.35 ? archCol : "#fff2bd"
              : evil
              ? Math.random() > 0.4 ? "#ff6829" : "#ffd257"
              : Math.random() > 0.45 ? "#72e8f7" : "#f6d782",
            life: 0.72,
          }
        );
      }

      this._syncPostMoveLocomotionAndAfterimages(dt, _aiStartX, _aiStartY);
    }

    /** Giữ nhịp bước chạy liền mạch (chống trượt) & sinh tàn ảnh sprite thật khi Sói chạy nhanh / tung chiêu */
    _syncPostMoveLocomotionAndAfterimages(dt, startX, startY) {
      const movedDist = Math.hypot(this.x - startX, this.y - startY);
      if (!this.isHeld && movedDist > 0.6) {
        this._moveGraceTimer = 0.14;
      }
      const effectiveMoving = Boolean(this.isMoving || (this._moveGraceTimer || 0) > 0);
      if (
        this.aiState === "COMBAT" &&
        effectiveMoving &&
        this.actionAnim &&
        (this.actionAnim.key === "wolf_happy_pet" ||
          this.actionAnim.key === "wolf_eat" ||
          this.actionAnim.key === "wolf_hurt_shame")
      ) {
        this.actionAnim = null;
      }

      if (this._afterimageCd <= 0 && !this.isHeld && !this.isStunned()) {
        const frameSpd = dt > 0.0001 ? movedDist / dt : 0;
        const speed = Math.max(frameSpd, effectiveMoving ? this._lastEffSpd || 0 : 0);
        const actKeyNow = this.actionAnim && this.actionAnim.key ? this.actionAnim.key : "";
        const isActionSkill = Boolean(
          actKeyNow && /attack|bite|claw|slam|roar|cast|howl|lunge|strike|dash/i.test(actKeyNow)
        );
        const shouldSpawn =
          (speed > 105 && effectiveMoving) ||
          isActionSkill ||
          (this.bloodlustStacks || 0) >= 3 ||
          (this.holyFervorTimer || 0) > 0 ||
          (this.titanTimer || 0) > 0;
        if (shouldSpawn) {
          if (!Array.isArray(this.afterimages)) this.afterimages = [];
          this.afterimages.push({
            x: this.x,
            y: this.y,
            facing: this.facing,
            drawHeight: this.drawHeight,
            biped: this.isBiped(),
            isEvil: this.isEvil(),
            life: 0.26,
            maxLife: 0.26,
            sprite: this._lastSpriteDraw ? Object.assign({}, this._lastSpriteDraw) : null,
          });
          while (this.afterimages.length > 4) this.afterimages.shift();
          this._afterimageCd = 0.065;
        }
      }
    }

    moveToward(tx, ty, spd, dt, island, particles) {
      this._moveBlocked = false;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 12) {
        this.isMoving = false;
        return true;
      }

      // Chỉ khi COMBAT mới chạy nhanh; mọi trạng thái sinh hoạt khác đều bước đi từ tốn, uy nghiêm!
      const isCombat = this.aiState === "COMBAT";
      const slowDebuffMult = this.enemySlowTimer > 0 ? Math.max(0.5, 1 - (this.enemySlowPct || 30) / 100) : 1;
      const effSpd = (isCombat ? spd : Math.min(spd, this.getRegalWalkSpeed(1.05))) * slowDebuffMult;

      const vx = (dx / dist) * effSpd;
      const vy = (dy / dist) * effSpd;
      const nx = this.x + vx * dt;
      const ny = this.y + vy * dt;

      let stepX = nx;
      let stepY = ny;
      let effVx = vx;
      let effVy = vy;
      let canStep = island.isOnLand(nx, ny);
      if (!canStep) {
        const canSlideX = Math.abs(vx) > 4 && island.isOnLand(nx, this.y);
        const canSlideY = Math.abs(vy) > 4 && island.isOnLand(this.x, ny);
        if (canSlideX && (!canSlideY || Math.abs(vx) >= Math.abs(vy))) {
          stepX = nx;
          stepY = this.y;
          effVy = 0;
          canStep = true;
        } else if (canSlideY) {
          stepX = this.x;
          stepY = ny;
          effVx = 0;
          canStep = true;
        }
      }

      if (canStep) {
        this.x = stepX;
        this.y = stepY;
        this.isMoving = true;
        this._lastEffSpd = effSpd;
        this._moveSpeedRatio = Math.max(0.6, Math.min(1.4, effSpd / Math.max(60, this.getRegalWalkSpeed(1.0))));
        this.updateDirection(effVx, effVy);

        // Bụi chân theo nhịp bước (nhẹ, chạy mượt 60fps trên di động)
        this._stepDustTimer = (this._stepDustTimer || 0) - dt;
        if (this.isMoving && this._stepDustTimer <= 0) {
          this._stepDustTimer = this.waveCombatLock ? 0.16 : 0.28;
          if (particles && typeof particles.spawn === "function") {
            const dustCount = 2 + (Math.random() < 0.5 ? 1 : 0);
            const dirX = dist > 1 ? dx / dist : this.facing || 1;
            const dirY = dist > 1 ? dy / dist : 0;
            for (let dIdx = 0; dIdx < dustCount; dIdx++) {
              particles.spawn(
                this.x + (Math.random() - 0.5) * 14,
                this.y + 4 + (Math.random() - 0.5) * 3,
                {
                  vx: -dirX * (18 + Math.random() * 18) + (Math.random() - 0.5) * 14,
                  vy: -dirY * 10 - 6 - Math.random() * 10,
                  size: 2.5 + Math.random() * 1.5,
                  color: dIdx % 2 === 0 ? "#d8cfa8" : "#b7b18e",
                  life: 0.35,
                }
              );
            }
          }
        }

        // Chu kỳ bước chân chuẩn hóa: giảm ~30% nhịp cho 2 chân để sải bước đầm chắc, hãm tốc khi mặc đồ cộng tốc độ
        const prevHalf = Math.floor(this.walkCycle * 2);
        const isSprinting = isCombat && this.moveDir !== "up" && this.moveDir !== "down" && !this.carryingType;
        const strideMult = this.isBiped()
          ? isSprinting
            ? 1.38
            : 0.94
          : isSprinting
          ? 1.76
          : 1.26;
        const speedFactor = Math.pow(Math.max(0.25, effSpd / 138), this.isBiped() ? 0.72 : 0.85);
        const dirCadence = this.isBiped() && this.moveDir === "down" ? 0.78 : 1.0;
        this.walkCycle += speedFactor * strideMult * dirCadence * this.getStageTempo() * dt;
        const nextHalf = Math.floor(this.walkCycle * 2);
        // Đồng bộ tiếng bước chân trầm + độ lún bám đất tinh tế (không nhún lố gây mất trụ)
        if (nextHalf !== prevHalf) {
          const lv = this.getStageLevel();
          this.stepSquash = lv >= 9 ? -0.022 : lv >= 7 ? -0.018 : -0.014;
          if (lv >= 7) {
            const arch = this.getArchetype();
            const stepCol = arch.id !== "origin" ? arch.color : this.isEvil() ? "#ff773d" : "#b8e9ef";
            const footSide = (nextHalf % 2 === 0 ? 1 : -1) * 16;
            const fx = this.x + footSide;
            const fy = this.y + 3 + (nextHalf % 2 === 0 ? 2 : -2);
            if (particles) {
              particles.spawnRing(fx, fy, lv >= 9 ? 56 : 44, stepCol);
              for (let k = 0; k < 5; k++) {
                particles.spawn(fx + (Math.random() - 0.5) * 18, fy, {
                  vx: -vx * 0.16 + (Math.random() - 0.5) * 48,
                  vy: -16 - Math.random() * 20,
                  size: 4,
                  color: k % 2 === 0 ? "#d9cca8" : stepCol,
                  life: 0.44,
                });
              }
            }
            if (this._frameSfx && typeof this._frameSfx.heavyStep === "function") {
              this._frameSfx.heavyStep(lv >= 9);
            }
            if (lv >= 9 && this._frameShake) {
              this._frameShake(lv >= 10 ? 2.4 : 1.5, 0.08);
            }
          } else if (lv >= 6 && nextHalf !== prevHalf && particles) {
            particles.spawnRing(this.x, this.y + 2, 30, this.isEvil() ? "#ff773d" : "#b8e9ef");
          }

          // Bụi chân pixel khi chạy nhanh / xung phong chiến đấu (2 hạt nhỏ ngay gót chân ngược hướng chạy)
          if ((isSprinting || this.aiState === "COMBAT") && particles && typeof particles.spawn === "function") {
            const dustColor =
              this._seasonId === "winter"
                ? "#e4f8ff"
                : this.isEvil() && this.alignment <= -30
                  ? "#ff9652"
                  : "#d4be96";
            const heelX = this.x - this.facing * 10;
            const heelY = this.y + 2;
            for (let di = 0; di < 2; di++) {
              particles.spawn(heelX + (Math.random() - 0.5) * 6, heelY + (Math.random() - 0.5) * 3, {
                vx: -this.facing * (18 + Math.random() * 24),
                vy: -12 - Math.random() * 14,
                size: 3,
                color: dustColor,
                life: 0.28 + Math.random() * 0.14,
              });
            }
          }
        }

        // Sinh dấu chân theo địa hình & bản chất (Bạch Lang phát sáng dịu / Hỏa Lang tro cháy đỏ rực)
        if (this.footprintTimer <= 0) {
          this.footprintTimer = this.isBiped() ? 0.34 : 0.22;
          const evilBlend = this.getEvilVisualBlend();
          const zone = island && typeof island.getZoneAt === "function" ? island.getZoneAt(this.x, this.y) : "town";
          const field = island && typeof island.getIslandField === "function" ? island.getIslandField(this.x, this.y) : 0.4;
          const kind = evilBlend >= 0.5 ? "evil" : field > 0.84 ? "sand" : "good";
          const sideOff = (this.footprints.length % 2 === 0 ? 1 : -1) * (this.isBiped() ? 13 : 9);
          this.footprints.push({
            x: this.x - this.facing * 10,
            y: this.y + sideOff * 0.45,
            life: 4.6,
            maxLife: 4.6,
            kind,
            scale: Math.max(0.65, this.drawHeight / 145),
          });
          if (this.footprints.length > 36) this.footprints.shift();

          // Hạt địa hình khi bước qua Khu Rừng (lá xanh) / Khu Mỏ (tia đá sáng)
          if (particles && (zone === "forest" || zone === "mine")) {
            particles.spawn(this.x - this.facing * 18, this.y - 2, {
              vx: -vx * 0.22 + (Math.random() - 0.5) * 28,
              vy: -18 - Math.random() * 20,
              size: 4,
              color: zone === "forest" ? "#7df08d" : "#c8e8f5",
              life: 0.48,
            });
          }
        }

        if (particles && Math.random() < dt * (isCombat ? 10 : 5)) {
          particles.spawn(this.x - this.facing * 24, this.y - 4, {
            vx: -vx * 0.2 + (Math.random() - 0.5) * 20,
            vy: -14 - Math.random() * 14,
            size: 5,
            color: this.isEvil() ? "#ff773d" : "#b8e9ef",
            life: 0.42,
          });
        }
        return false;
      }

      this._moveBlocked = true;
      this.isMoving = false;
      return true;
    }

    /** Vẽ vệt dấu chân Sói + Hào Quang Hình Thái + Vòng Cổ Ngữ Tụ Phép + Sóng Nước / Vết Nứt Sét trên lớp mặt đất */
    renderFootprints(ctx) {
      if (this.footprints && this.footprints.length > 0) {
        ctx.save();
        for (const fp of this.footprints) {
          const a = Math.max(0, Math.min(1, fp.life / fp.maxLife));
          const px = Math.round(fp.x);
          const py = Math.round(fp.y);
          const r = Math.max(3, Math.round(4.5 * fp.scale));
          if (fp.kind === "evil") {
            ctx.fillStyle = `rgba(18, 12, 14, ${(a * 0.65).toFixed(2)})`;
            ctx.fillRect(px - r, py - Math.round(r * 0.6), r * 2, Math.max(3, Math.round(r * 1.2)));
            ctx.fillStyle = `rgba(255, 96, 36, ${(a * 0.85).toFixed(2)})`;
            ctx.fillRect(px - Math.round(r * 0.5), py - 1, Math.max(2, r), 2);
          } else if (fp.kind === "sand") {
            ctx.fillStyle = `rgba(148, 118, 68, ${(a * 0.55).toFixed(2)})`;
            ctx.fillRect(px - r, py - Math.round(r * 0.5), r * 2, Math.max(3, r));
          } else {
            ctx.fillStyle = `rgba(130, 238, 255, ${(a * 0.45).toFixed(2)})`;
            ctx.fillRect(px - r, py - Math.round(r * 0.5), r * 2, Math.max(3, r));
            ctx.fillStyle = `rgba(255, 234, 138, ${(a * 0.55).toFixed(2)})`;
            ctx.fillRect(px - 1, py - 1, 2, 2);
          }
        }
        ctx.restore();
      }
      this.renderGroundVfx(ctx);
    }

    /** Vẽ hiệu ứng mặt đất: Vòng Hào Quang 5 Hình Thái + Vòng Cổ Ngữ Tụ Khí (Mưa/Sét) + Sóng Nước / Vết Nứt Sét */
    renderGroundVfx(ctx) {
      // 0. Vòng Hào Quang Cổ Ngữ tinh tế dưới chân khi Sói đã thức tỉnh 1 trong 5 Hình Thái Tính Cách!
      const arch = this.getArchetype();
      if (arch && arch.id !== "origin" && !this.isStunned()) {
        const pulse = 1 + Math.sin(this.animTime * 3.2) * 0.045;
        const rx = Math.round(this.drawHeight * 0.40 * pulse);
        const ry = Math.round(rx * 0.36);
        const cx = Math.round(this.x);
        const cy = Math.round(this.y - 1);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = arch.ringRgba || "rgba(155, 232, 255, 0.36)";
        ctx.lineWidth = this.isBiped() ? 2.4 : 1.8;
        ctx.setLineDash(arch.id === "mystic" ? [6, 5] : arch.id === "free_spirit" ? [10, 6] : [14, 6]);
        ctx.lineDashOffset = -this.animTime * (arch.id === "feral" || arch.id === "tyrant" ? 26 : 16);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 1. Giai đoạn 1 (Tụ khí trong 2s THINKING trước khi tung phép)
      if (this.aiState === "THINKING" && this.thinking && this.thinking.spellKey) {
        const isRain = this.thinking.spellKey === "rain";
        const chargeP = 1 - Math.max(0, this.thinking.timer / Math.max(0.1, this.thinking.maxTime));
        const pulse = 1 + Math.sin(this.animTime * 9) * 0.06;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        if (isRain) {
          // Vòng Cổ Ngữ Thủy Pháp xoay tròn dưới chân Sói
          const rx = Math.round(this.drawHeight * (0.48 + chargeP * 0.14) * pulse);
          const ry = Math.round(rx * 0.42);
          const cx = Math.round(this.x);
          const cy = Math.round(this.y - 2);
          ctx.strokeStyle = `rgba(124, 245, 255, ${(0.55 + chargeP * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 238, 156, ${(0.4 + chargeP * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -this.animTime * 42;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.round(rx * 0.74), Math.round(ry * 0.74), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // 6 viên cổ ngữ lam-vàng xoay quanh vòng tụ nước
          for (let i = 0; i < 6; i++) {
            const ang = this.animTime * 2.4 + (Math.PI * 2 * i) / 6;
            const gx = Math.round(cx + Math.cos(ang) * rx * 0.88);
            const gy = Math.round(cy + Math.sin(ang) * ry * 0.88);
            ctx.fillStyle = i % 2 === 0 ? "#8ef7ff" : "#ffe694";
            ctx.fillRect(gx - 2, gy - 2, 4, 4);
          }
        } else {
          // Vòng tụ điện dưới chân Sói + Ấn Khóa Mục Tiêu (Target Lock Sigil) xoay dưới chân mục tiêu!
          const tEnt = this.thinking.targetEntity;
          const tPt = this.thinking.targetPoint;
          const tx = Math.round(tEnt && tEnt.alive ? tEnt.x : tPt ? tPt.x : this.x + this.facing * 120);
          const ty = Math.round(tEnt && tEnt.alive ? tEnt.y : tPt ? tPt.y : this.y);

          // Vòng tụ tĩnh điện dưới chân Sói
          const wrx = Math.round(this.drawHeight * 0.46 * pulse);
          const wry = Math.round(wrx * 0.4);
          ctx.strokeStyle = `rgba(255, 130, 56, ${(0.5 + chargeP * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = this.animTime * 58;
          ctx.beginPath();
          ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), wrx, wry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ấn Khóa Mục Tiêu đỏ-vàng xoay nhanh dần dưới mục tiêu Sét
          const lrx = Math.round((44 - chargeP * 10) * pulse);
          const lry = Math.round(lrx * 0.46);
          ctx.strokeStyle = `rgba(255, 76, 46, ${(0.62 + chargeP * 0.35).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(tx, ty, lrx, lry, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 224, 92, ${(0.55 + chargeP * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -this.animTime * (45 + chargeP * 60);
          ctx.beginPath();
          ctx.ellipse(tx, ty, Math.round(lrx * 0.65), Math.round(lry * 0.65), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // 4 dấu chữ thập khóa mục tiêu sắc nét
          ctx.fillStyle = "#ffe582";
          ctx.fillRect(tx - lrx - 6, ty - 1, 10, 2);
          ctx.fillRect(tx + lrx - 4, ty - 1, 10, 2);
          ctx.fillRect(tx - 1, ty - lry - 4, 2, 7);
          ctx.fillRect(tx - 1, ty + lry - 3, 2, 7);
        }
        ctx.restore();
      }

      // 2. Giai đoạn 3 (Dư chấn mặt đất: Sóng gợn nước Mưa & Vết nứt cháy xém Sét)
      if (this.castWaves && this.castWaves.length > 0) {
        ctx.save();
        for (const cw of this.castWaves) {
          const p = Math.max(0, cw.timer / cw.maxTime);
          const inv = 1 - p;
          const cx = Math.round(cw.x);
          const cy = Math.round(cw.y);
          if (cw.kind === "rain") {
            ctx.globalCompositeOperation = "lighter";
            const rx = Math.round(32 + inv * cw.maxR);
            const ry = Math.round(rx * 0.42);
            ctx.strokeStyle = `rgba(124, 245, 255, ${(p * 0.8).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.5, 4 * p);
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(232, 252, 255, ${(p * 0.55).toFixed(2)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, Math.round(rx * 0.68), Math.round(ry * 0.68), 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (cw.kind === "lightning") {
            // Vết cháy xém đen + 6 đường nứt dung nham phát sáng tại điểm sét giáng
            ctx.globalCompositeOperation = "source-over";
            ctx.fillStyle = `rgba(18, 12, 14, ${(p * 0.62).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 34, 15, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = `rgba(255, 134, 48, ${(p * 0.92).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.5, 3 * p);
            for (const cr of cw.cracks) {
              const mx = cx + Math.cos(cr.ang + cr.bend) * cr.len * 0.52;
              const my = cy + Math.sin(cr.ang + cr.bend) * cr.len * 0.24;
              const ex = cx + Math.cos(cr.ang) * cr.len;
              const ey = cy + Math.sin(cr.ang) * cr.len * 0.46;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(Math.round(mx), Math.round(my));
              ctx.lineTo(Math.round(ex), Math.round(ey));
              ctx.stroke();
            }
            ctx.fillStyle = `rgba(255, 232, 138, ${(p * 0.7).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 10, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    /** Vẽ ảnh Sói tĩnh (Sói Trắng wolf_good <-> Sói Lửa wolf_evil) bám chân cố định, sắc nét */
    drawStaticWolfSprite(ctx, goodSprite, evilSprite, evilBlend, dx, dy, destW, destH, alpha = 1) {
      const drawOne = (spr, a) => {
        if (!spr || !spr.canvas || a <= 0.005) return;
        const b = spr.bbox || { x: 0, y: 0, w: spr.width, h: spr.height };
        ctx.globalAlpha = a;
        ctx.drawImage(spr.canvas, b.x, b.y, b.w, b.h, dx, dy, destW, destH);
      };
      const prevA = ctx.globalAlpha;
      if (evilBlend <= 0.02 || !evilSprite) {
        drawOne(goodSprite || evilSprite, prevA * alpha);
      } else if (evilBlend >= 0.98 || !goodSprite) {
        drawOne(evilSprite || goodSprite, prevA * alpha);
      } else {
        drawOne(goodSprite, prevA * alpha);
        drawOne(evilSprite, prevA * alpha * evilBlend);
      }
      ctx.globalAlpha = prevA;
    }

    /** Vẽ Sói Thần bằng bộ Master Sprite Sheet 8×7 (4 chân: wolf_good_master, 2 chân: snow_wolf_master) + VFX */
    renderAnimatedWolf(ctx, assets, showDebug = false) {
      const biped = this.isBiped();
      const bipedSheet = assets && assets.get("snow_wolf_master");
      const quadSheet = assets && assets.get("wolf_good_master");
      const masterSprite = biped ? (bipedSheet || quadSheet) : (quadSheet || bipedSheet);
      const usingBipedSheet = Boolean(masterSprite && masterSprite === bipedSheet);
      this._usingMasterSheet = Boolean(masterSprite && masterSprite.canvas);
      const goodSprite = assets && assets.get("wolf_good");
      const evilSprite = assets && assets.get("wolf_evil");
      const refSprite = masterSprite || goodSprite || evilSprite;
      if (!refSprite) {
        super.render(ctx, assets, showDebug);
        return;
      }

      const evilBlend = this.getEvilVisualBlend();
      const bbox = refSprite.bbox || { x: 0, y: 0, w: refSprite.width, h: refSprite.height };
      const sheetW = masterSprite ? (masterSprite.canvas.width || masterSprite.width || 3072) : 3072;
      const sheetH = masterSprite ? (masterSprite.canvas.height || masterSprite.height || 1792) : 1792;
      const swCell = sheetW / 8;
      const shCell = sheetH / 7;
      const aspect = this._usingMasterSheet ? (swCell / Math.max(1, shCell)) : (bbox.w / Math.max(1, bbox.h));
      const destH = Math.max(12, Math.round(this.drawHeight * this.growScale));
      const destW = Math.max(12, Math.round(destH * aspect));
      const visH = destH;
      const visW = destW;
      const flipX = this.facing === -1 ? -1 : 1;
      const baseKey = this.isEvil() ? "wolf_evil" : "wolf_good";
      const requestedAnimKey = this.actionAnim ? this.actionAnim.key : baseKey;

      const actKey = this.actionAnim ? this.actionAnim.key : null;
      const isRainCast = actKey === "wolf_cast_rain";
      const isLightningCast = actKey === "wolf_attack_lightning";
      const isThinkingSpell = this.aiState === "THINKING" && this.thinking && this.thinking.spellKey;

      let castChargeRatio = 0;
      if (isRainCast || isLightningCast) {
        const rawT = Math.min(1, Math.max(0, this.actionAnim.timer / Math.max(0.05, this.actionAnim.duration)));
        if (rawT < 0.34) castChargeRatio = rawT / 0.34;
      } else if (isThinkingSpell) {
        castChargeRatio = 1 - Math.max(0, this.thinking.timer / Math.max(0.1, this.thinking.maxTime));
      }

      // Giữ Sói luôn đứng cố định đúng vị trí (this.x, this.y), bổ sung tín hiệu hình thể tinh tế cho 2 ảnh tĩnh
      const drawX = this.x;
      const drawY = this.y;
      const pivotY = drawY - this.z;
      const isSleeping = this.aiState === "SLEEPING" && !this.isStunned();
      const isEating = actKey === "wolf_eat" || actKey === "wolf_feast";
      const isMeleeStrike = actKey === "wolf_attack_bite" || actKey === "wolf_fish_pounce";
      const isCasting = isRainCast || isLightningCast || isThinkingSpell;
      const isStunnedNow = this.isStunned();

      let bodyTilt = 0;
      let scaleX = 1;
      let scaleY = 1;
      const stance = this.combatStanceBlend || 0;

      if (this._usingMasterSheet) {
        // Khi vẽ bộ Master Sprite Sheet 4 khung hình: giữ nguyên giải phẫu pixel sắc nét, không bóp méo/nghiêng khung vẽ sẵn!
        if (this.isHeld) {
          bodyTilt = Math.sin(this.animTime * 10) * 0.08;
        } else if (this.slapFlash > 0) {
          const flinch = Math.min(1, this.slapFlash / 0.35);
          bodyTilt = -0.05 * (this.facing || 1) * flinch;
          scaleX = 1 + 0.03 * flinch;
          scaleY = 1 - 0.04 * flinch;
        } else if (!this.isMoving && !this.actionAnim && !isSleeping && !isStunnedNow) {
          const breathe = Math.sin(this.animTime * (stance > 0.35 ? 3.2 : 2.2));
          scaleX = 1 - breathe * 0.008;
          scaleY = 1 + breathe * 0.01;
        }
      } else if (this.isHeld) {
        bodyTilt = Math.sin(this.animTime * 12) * 0.12;
      } else if (isStunnedNow) {
        bodyTilt = Math.sin(this.animTime * 4.2) * 0.085;
        scaleX = 1.05;
        scaleY = 0.89;
      } else if (isSleeping) {
        const sleepBreath = Math.sin(this.animTime * 1.8);
        bodyTilt = -0.065 * (this.facing || 1);
        scaleX = 1.07 + sleepBreath * 0.025;
        scaleY = 0.85 - sleepBreath * 0.025;
      } else if (isEating) {
        const chew = Math.abs(Math.sin(this.animTime * 11));
        bodyTilt = 0.055 * (this.facing || 1) * chew;
        scaleX = 1 + chew * 0.04;
        scaleY = 1 - chew * 0.045;
      } else if (isMeleeStrike) {
        const strikeT = this.actionAnim
          ? Math.sin(Math.min(1, this.actionAnim.timer / Math.max(0.08, this.actionAnim.duration)) * Math.PI)
          : 0.75;
        bodyTilt = 0.06 * (this.facing || 1) * strikeT;
        scaleX = 1 + strikeT * 0.075;
        scaleY = 1 - strikeT * 0.05;
      } else if (isCasting) {
        const castPulse = Math.sin(this.animTime * 9) * 0.02;
        scaleX = 0.96 - castPulse;
        scaleY = 1.06 + castPulse;
      } else if (this.slapFlash > 0) {
        const flinch = Math.min(1, this.slapFlash / 0.35);
        bodyTilt = -0.07 * (this.facing || 1) * flinch;
        scaleX = 1 + 0.06 * flinch;
        scaleY = 1 - 0.08 * flinch;
      } else if (this.isMoving && !this.actionAnim) {
        const stride = Math.sin(this.animTime * (this.bounceSpeed || 9));
        bodyTilt = stride * 0.03;
        scaleX = 1 + Math.abs(stride) * 0.015;
        scaleY = 1 - Math.abs(stride) * 0.015;
      } else {
        const breathe = Math.sin(this.animTime * (stance > 0.35 ? 3.8 : 2.4));
        scaleX = 1 - breathe * (stance > 0.35 ? 0.016 : 0.012);
        scaleY = 1 + breathe * (stance > 0.35 ? 0.02 : 0.015);
      }

      const dx = Math.round(-destW / 2);
      const dy = Math.round(-destH);
      const sock = null;

      // 0b. Vết nứt chấn địa dưới mặt đất từ đòn Chí Mạng
      if (this.groundCracks.length > 0) {
        ctx.save();
        for (const gc of this.groundCracks) {
          const p = Math.max(0, gc.timer / gc.maxTime);
          const gx = Math.round(gc.x);
          const gy = Math.round(gc.y);
          ctx.save();
          ctx.translate(gx, gy);
          ctx.scale(1, 0.45);
          ctx.strokeStyle = `rgba(18, 12, 10, ${(p * 0.78).toFixed(2)})`;
          ctx.lineWidth = 3.2;
          for (let k = 0; k < 6; k++) {
            const a = gc.seed + (Math.PI * 2 * k) / 6;
            const r1 = gc.radius * (0.28 + ((k % 2) * 0.12));
            const r2 = gc.radius * (0.78 + ((k % 3) * 0.14)) * (1.05 - p * 0.15);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
            ctx.lineTo(Math.cos(a + 0.14) * r1, Math.sin(a + 0.14) * r1);
            ctx.lineTo(Math.cos(a - 0.08) * r2, Math.sin(a - 0.08) * r2);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = gc.color;
          ctx.globalAlpha = p * 0.62;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, gc.radius * (1.12 - p * 0.25), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 1. Bóng đổ mặt đất 2 lớp sắc nét dưới chân Sói (tách khối lông trắng khỏi cỏ/cát ban ngày)
      const shadowRx = Math.max(20, Math.round(visW * 0.42));
      const shadowRy = Math.max(7, Math.round(shadowRx * 0.32));
      ctx.save();
      ctx.fillStyle = "rgba(8, 16, 22, 0.24)";
      ctx.beginPath();
      ctx.ellipse(
        Math.round(this.x),
        Math.round(this.y),
        Math.round(shadowRx * 1.08),
        Math.round(shadowRy * 1.08),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = "rgba(6, 14, 20, 0.48)";
      ctx.beginPath();
      ctx.ellipse(
        Math.round(this.x),
        Math.round(this.y),
        Math.round(shadowRx * 0.86),
        Math.round(shadowRy * 0.82),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // 1b. Vòng Trận Địa Thế Chiến Đấu & Khí Chất Thiện / Ác (hậu cảnh phía SAU Sói Thần)
      this.renderAlignmentAndStanceAura(ctx, drawX, pivotY, visW, visH, biped, stance, evilBlend);

      // 1b-2. Vòng Phép Cổ Ngữ xoay quanh Sói khi đang tụ khí hoặc thi triển phép Mưa / Sét
      const showArcaneWolfSeal = isThinkingSpell || isRainCast || isLightningCast;
      if (showArcaneWolfSeal && typeof global.BW2.drawArcaneRuneCircle === "function") {
        const req = requestedAnimKey || actKey || "";
        const isRainTheme = isRainCast || (isThinkingSpell && this.thinking.spellKey === "rain");
        const isBoltTheme = isLightningCast || (isThinkingSpell && this.thinking.spellKey === "lightning");
        const isFierceTheme = req === "wolf_attack_bite" || this.isEvil();
        const runePrimary = isRainTheme
          ? "#7cf5ff"
          : isBoltTheme
          ? "#ffe27a"
          : isFierceTheme
          ? "#ff6b38"
          : "#ffe596";
        const runeSecondary = isRainTheme
          ? "#c8fcff"
          : isBoltTheme
          ? "#8cf4ff"
          : isFierceTheme
          ? "#ffb347"
          : "#7cf5ff";
        const sealR = Math.max(38, Math.round(visW * (isRainCast || isLightningCast ? 0.62 : 0.52)));
        global.BW2.drawArcaneRuneCircle(ctx, Math.round(this.x), Math.round(this.y - 1), sealR, this.animTime, {
          color: runePrimary,
          secondary: runeSecondary,
          alpha: isRainCast || isLightningCast || isThinkingSpell ? 0.88 : 0.66,
          yScale: 0.44,
          glyphs: isRainCast || isLightningCast ? 10 : 8,
          starPoints: isBoltTheme ? 8 : 6,
        });
      }

      // 2b. Quỹ đạo 3D phía SAU Sói Thần (Ấn Ký Trang Bị)
      this.renderOrbitingSigils(ctx, "back", drawX, pivotY, visW, visH, biped, baseKey);

      // 2c. Tàn ảnh tốc độ (Afterimage) bằng khung sprite thật của Sói dùng source-over (KHÔNG dùng lighter hay ctx.filter)
      if (Array.isArray(this.afterimages) && this.afterimages.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        for (const a of this.afterimages) {
          const frac = Math.max(0, Math.min(1, a.life / (a.maxLife || 0.26)));
          if (frac <= 0.02) continue;
          if (a.sprite && a.sprite.img) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = frac * 0.34;
            ctx.translate(Math.round(a.sprite.drawX), Math.round(a.sprite.pivotY));
            ctx.scale(a.sprite.flipX || 1, 1);
            ctx.drawImage(
              a.sprite.img,
              a.sprite.sx,
              a.sprite.sy,
              a.sprite.sw,
              a.sprite.sh,
              a.sprite.dx,
              a.sprite.dy,
              a.sprite.dw,
              a.sprite.dh
            );
            ctx.restore();
          } else {
            const hA = Math.max(48, a.drawHeight || this.drawHeight || 112);
            const dirA = a.facing >= 0 ? 1 : -1;
            ctx.save();
            ctx.translate(Math.round(a.x), Math.round(a.y));
            ctx.scale(dirA, 1);
            ctx.globalAlpha = frac * 0.26;
            ctx.fillStyle = a.isEvil ? "#a82424" : "#1b7ea8";
            if (a.biped) {
              ctx.beginPath();
              ctx.ellipse(0, -hA * 0.46, hA * 0.21, hA * 0.34, 0.14, 0, Math.PI * 2);
              ctx.ellipse(hA * 0.08, -hA * 0.78, hA * 0.14, hA * 0.13, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(-hA * 0.14, -hA * 0.34);
              ctx.quadraticCurveTo(-hA * 0.42, -hA * 0.28, -hA * 0.36, -hA * 0.14);
              ctx.quadraticCurveTo(-hA * 0.2, -hA * 0.18, -hA * 0.08, -hA * 0.24);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.ellipse(0, -hA * 0.36, hA * 0.34, hA * 0.18, -0.06, 0, Math.PI * 2);
              ctx.ellipse(hA * 0.26, -hA * 0.52, hA * 0.15, hA * 0.13, 0.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(-hA * 0.26, -hA * 0.38);
              ctx.quadraticCurveTo(-hA * 0.56, -hA * 0.46, -hA * 0.52, -hA * 0.28);
              ctx.quadraticCurveTo(-hA * 0.34, -hA * 0.24, -hA * 0.2, -hA * 0.3);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.translate(Math.round(drawX), Math.round(pivotY));
      if (Math.abs(bodyTilt) > 0.001) {
        ctx.rotate(bodyTilt);
      }

      // 4. Vẽ trực tiếp hoạt ảnh Master Sprite Sheet 8×7 (4 khung hình/động tác) cho cả dạng 4 chân & 2 chân
      if (masterSprite && masterSprite.canvas) {
        const islandActKey = this.activeIslandAction ? this.activeIslandAction.action : null;
        const effectiveMoving = Boolean(this.isMoving || (this._moveGraceTimer || 0) > 0);
        const isCombatSprint = this.aiState === "COMBAT" && effectiveMoving;
        const core = global.WolfAnimCore;
        const resolved =
          core && typeof core.resolveCreatureMasterAnim === "function"
            ? core.resolveCreatureMasterAnim({
                actKey,
                aiState: this.aiState,
                islandActKey,
                isMoving: effectiveMoving,
                moveDir: this.moveDir,
                facing: this.facing,
                isCasting,
                isSleeping,
                isStunned: isStunnedNow,
                usingBipedSheet,
                isCombatSprint,
              })
            : {
                animName: "walk_down",
                row: 0,
                cols: [0, 1, 2, 3],
                fps: 6.5,
                isIdlePose: !effectiveMoving && !this.actionAnim,
                isOneShot: isMeleeStrike,
              };

        // Gộp walk_ / run_ / sprint_ thành 1 nhóm "locomotion" để đổi hướng hay tăng tốc không bao giờ bị giật về frame 0
        const isLoco = (name) => /^(walk_|run_|sprint_)/.test(name || "");
        const oldGroup = isLoco(this._masterAnimName) ? "locomotion" : this._masterAnimName;
        const newGroup = isLoco(resolved.animName) ? "locomotion" : resolved.animName;
        if (oldGroup !== newGroup) {
          this._masterAnimTime = 0;
        }
        this._masterAnimName = resolved.animName;

        const animCols = resolved.cols;
        const frameIdx =
          core && typeof core.selectFrameIndex === "function"
            ? core.selectFrameIndex({
                isIdlePose: resolved.isIdlePose,
                isOneShot: resolved.isOneShot,
                animTimer: this._masterAnimTime,
                actionTimer: this.actionAnim ? this.actionAnim.timer : null,
                actionDuration: this.actionAnim ? this.actionAnim.duration : null,
                colsLength: animCols.length,
                fps: resolved.fps,
              })
            : resolved.isIdlePose
            ? 0
            : Math.floor((this._masterAnimTime || 0) * resolved.fps) % animCols.length;

        const col = animCols[Math.max(0, Math.min(animCols.length - 1, frameIdx))];
        const row = resolved.row;
        this._lastAnimName = resolved.animName;
        this._lastAnimFrame = frameIdx;

        const sheetW = masterSprite.canvas.width || masterSprite.width || 3072;
        const sheetH = masterSprite.canvas.height || masterSprite.height || 1792;
        const slice =
          core && typeof core.computeSpriteSlice === "function"
            ? core.computeSpriteSlice(sheetW, sheetH, col, row)
            : {
                sx: col * (sheetW / MASTER_SHEET_COLS),
                sy: row * (sheetH / MASTER_SHEET_ROWS),
                sw: sheetW / MASTER_SHEET_COLS,
                sh: sheetH / MASTER_SHEET_ROWS,
                anchorRatioX: 0.5,
                anchorRatioY: 243 / 256,
              };
        const { sx, sy, sw, sh } = slice;

        const masterScale = destH / Math.max(1, sh);
        const masterDw = Math.max(1, Math.round(sw * masterScale));
        const masterDh = Math.max(1, Math.round(sh * masterScale));
        const masterDx = Math.round(-masterDw * slice.anchorRatioX);
        const masterDy = Math.round(-masterDh * slice.anchorRatioY);

        scaleX += (this.stepSquash || 0);
        scaleY -= (this.stepSquash || 0);
        // Nhún nhẹ Squash & Stretch bám theo FOOT_ANCHOR khi chạy & khi vừa tung đòn
        if (this.isMoving) {
          const phase = (this.walkCycle || 0) * Math.PI * 2;
          const sq = Math.sin(phase) * 0.025;
          scaleX *= 1 + sq;
          scaleY *= 1 - sq;
        }
        if ((this._slashFxTimer || 0) > 0) {
          const fxRatio = Math.min(1, this._slashFxTimer / 0.12);
          const horiz = Math.abs(this._slashFxDirX || 0) >= Math.abs(this._slashFxDirY || 0);
          if (horiz) {
            scaleX *= 1 + 0.06 * fxRatio;
            scaleY *= 1 - 0.05 * fxRatio;
          } else {
            scaleX *= 1 - 0.05 * fxRatio;
            scaleY *= 1 + 0.06 * fxRatio;
          }
        }
        ctx.scale(scaleX, scaleY);

        // Hiệu ứng Sói Lửa (Evil Blend): nhuộm màu trên canvas đệm bằng source-atop để chỉ ăn vào pixel Sói, không lem nền đất
        if (evilBlend > 0.05 && typeof document !== "undefined") {
          if (!this._tintCanvas) {
            this._tintCanvas = document.createElement("canvas");
            this._tintCtx = this._tintCanvas.getContext("2d");
          }
          if (this._tintCanvas.width !== masterDw || this._tintCanvas.height !== masterDh) {
            this._tintCanvas.width = masterDw;
            this._tintCanvas.height = masterDh;
          }
          const tctx = this._tintCtx;
          tctx.clearRect(0, 0, masterDw, masterDh);
          tctx.globalCompositeOperation = "source-over";
          tctx.globalAlpha = 1;
          tctx.imageSmoothingEnabled = true;
          tctx.imageSmoothingQuality = "high";
          tctx.drawImage(masterSprite.canvas, sx, sy, sw, sh, 0, 0, masterDw, masterDh);
          tctx.globalCompositeOperation = "source-atop";
          tctx.globalAlpha = Math.min(0.62, evilBlend * 0.55);
          tctx.fillStyle = "#ff4a22";
          tctx.fillRect(0, 0, masterDw, masterDh);
          tctx.globalCompositeOperation = "source-over";
          tctx.globalAlpha = 1;
          ctx.drawImage(this._tintCanvas, masterDx, masterDy, masterDw, masterDh);
        } else {
          ctx.drawImage(masterSprite.canvas, sx, sy, sw, sh, masterDx, masterDy, masterDw, masterDh);
        }
        this._lastSpriteDraw = {
          img: masterSprite.canvas,
          sx,
          sy,
          sw,
          sh,
          dx: masterDx,
          dy: masterDy,
          dw: masterDw,
          dh: masterDh,
          flipX: 1,
          drawX,
          pivotY,
        };

        // Chớp sáng biến hình / bị phạt
        const isHitFlash = this.slapFlash > 0 && Math.floor(this.slapFlash * 25) % 2 === 0;
        if (this.morphFlash > 0 || isHitFlash) {
          const flashAlpha = isHitFlash ? 0.72 : Math.min(0.75, (this.morphFlash / 0.5) * 0.72);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = flashAlpha;
          ctx.drawImage(masterSprite.canvas, sx, sy, sw, sh, masterDx, masterDy, masterDw, masterDh);
          ctx.restore();
        }
      } else {
        let fbSx = scaleX;
        let fbSy = scaleY;
        if (this.isMoving) {
          const phase = (this.walkCycle || 0) * Math.PI * 2;
          const sq = Math.sin(phase) * 0.025;
          fbSx *= 1 + sq;
          fbSy *= 1 - sq;
        }
        if ((this._slashFxTimer || 0) > 0) {
          const fxRatio = Math.min(1, this._slashFxTimer / 0.12);
          fbSx *= 1 + 0.06 * fxRatio;
          fbSy *= 1 - 0.05 * fxRatio;
        }
        ctx.scale(flipX * fbSx, fbSy);
        this.drawStaticWolfSprite(ctx, goodSprite, evilSprite, evilBlend, dx, dy, destW, destH, 1);

        // 4b. Chớp sáng biến hình / bị tát
        const isHitFlash = this.slapFlash > 0 && Math.floor(this.slapFlash * 25) % 2 === 0;
        if (this.morphFlash > 0 || isHitFlash) {
          const flashAlpha = isHitFlash ? 0.72 : Math.min(0.75, (this.morphFlash / 0.5) * 0.72);
          ctx.globalCompositeOperation = "lighter";
          this.drawStaticWolfSprite(ctx, goodSprite, evilSprite, evilBlend, dx, dy, destW, destH, flashAlpha);
        }
      }
      ctx.restore();

      // 5. Hiệu ứng Tụ Khí Niệm Phép (Hạt năng lượng xoắn hội tụ vào tay + Quả cầu năng lượng trước khi bung phép!)
      if (castChargeRatio > 0.05) {
        const isL = isLightningCast || (isThinkingSpell && this.thinking.spellKey === "lightning");
        const handX = Math.round(drawX + this.facing * visW * (this.isBiped() ? 0.22 : 0.26));
        const handY = Math.round(drawY - visH * (this.isBiped() ? 0.65 : 0.62));
        const colMain = isL ? (this.isEvil() ? "#ff9442" : "#9ef7ff") : "#7cf5ff";
        const colCore = isL ? "#fff5bd" : "#e8fcff";
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // 6 hạt linh khí xoắn hút vào tâm tay/ngực Sói
        for (let i = 0; i < 6; i++) {
          const ang = this.animTime * 5.2 + (Math.PI * 2 * i) / 6;
          const orbR = Math.max(6, (1 - castChargeRatio * 0.75) * this.drawHeight * 0.42);
          const ox = Math.round(handX + Math.cos(ang) * orbR);
          const oy = Math.round(handY + Math.sin(ang) * orbR * 0.65);
          ctx.fillStyle = i % 2 === 0 ? colCore : colMain;
          ctx.globalAlpha = 0.55 + castChargeRatio * 0.4;
          ctx.fillRect(ox - 2, oy - 2, 5, 5);
        }

        // Lõi cầu tụ khí phình lớn ngay giữa hai tay
        const coreR = Math.round((4 + castChargeRatio * 13) * (1 + Math.sin(this.animTime * 18) * 0.12));
        ctx.globalAlpha = 0.35 + castChargeRatio * 0.45;
        ctx.fillStyle = colMain;
        ctx.beginPath();
        ctx.arc(handX, handY, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = colCore;
        ctx.beginPath();
        ctx.arc(handX, handY, Math.max(2, Math.round(coreR * 0.48)), 0, Math.PI * 2);
        ctx.fill();

        // Tia tĩnh điện lách tách quanh thân khi tụ Sét
        if (isL) {
          ctx.strokeStyle = this.isEvil() ? "#ffd257" : "#9ef7ff";
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.85;
          for (let b = 0; b < 3; b++) {
            ctx.beginPath();
            let sx = handX + (Math.random() - 0.5) * this.drawHeight * 0.45;
            let sy = handY + (Math.random() - 0.5) * this.drawHeight * 0.35;
            ctx.moveTo(sx, sy);
            for (let s = 0; s < 3; s++) {
              sx += (handX - sx) * 0.45 + (Math.random() - 0.5) * 20;
              sy += (handY - sy) * 0.45 + (Math.random() - 0.5) * 18;
              ctx.lineTo(sx, sy);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 5b. Tia Sét phóng thẳng từ tay Sói tới mục tiêu & Cột Ánh Sáng gọi Mưa bùng lên trời (spellBeams)
      if (this.spellBeams && this.spellBeams.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const sb of this.spellBeams) {
          const p = Math.max(0, sb.timer / sb.maxTime);
          if (sb.kind === "lightning_beam") {
            const outerCol = sb.isEvil
              ? `rgba(255, 108, 42, ${(p * 0.92).toFixed(2)})`
              : `rgba(92, 238, 255, ${(p * 0.92).toFixed(2)})`;
            const coreCol = `rgba(255, 252, 224, ${(p * 0.98).toFixed(2)})`;
            for (let b = 0; b < sb.bolts.length; b++) {
              const pts = sb.bolts[b];
              ctx.strokeStyle = outerCol;
              ctx.lineWidth = Math.max(2, (b === 0 ? 9 : 4.5) * p);
              ctx.beginPath();
              for (let i = 0; i < pts.length; i++) {
                const jx = i === 0 || i === pts.length - 1 ? 0 : (Math.random() - 0.5) * 6;
                const jy = i === 0 || i === pts.length - 1 ? 0 : (Math.random() - 0.5) * 6;
                if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
                else ctx.lineTo(pts[i].x + jx, pts[i].y + jy);
              }
              ctx.stroke();
              if (b === 0) {
                ctx.strokeStyle = coreCol;
                ctx.lineWidth = Math.max(1.5, 3.6 * p);
                ctx.stroke();
              }
            }
            // Chớp sáng nổ mạnh tại điểm phóng (tay Sói) & điểm trúng đích
            ctx.fillStyle = coreCol;
            ctx.beginPath();
            ctx.arc(Math.round(sb.sx), Math.round(sb.sy), Math.max(4, Math.round(16 * p)), 0, Math.PI * 2);
            ctx.arc(Math.round(sb.tx), Math.round(sb.ty - 14), Math.max(6, Math.round(26 * p)), 0, Math.PI * 2);
            ctx.fill();
          } else if (sb.kind === "rain_pillar") {
            // Cột linh khí Thủy Pháp vươn thẳng lên trời gọi mây mưa
            const inv = 1 - p;
            const colW = Math.max(8, Math.round(this.drawHeight * (0.34 - inv * 0.14)));
            const colH = Math.round(this.drawHeight * (1.8 + inv * 0.8));
            const cx = Math.round(sb.x);
            const cy = Math.round(sb.y - 6);
            const grad = ctx.createLinearGradient(cx, cy, cx, cy - colH);
            grad.addColorStop(0, `rgba(124, 245, 255, ${(p * 0.62).toFixed(2)})`);
            grad.addColorStop(0.45, `rgba(255, 238, 168, ${(p * 0.42).toFixed(2)})`);
            grad.addColorStop(1, "rgba(124, 245, 255, 0)");
            ctx.fillStyle = grad;
            ctx.fillRect(cx - Math.round(colW / 2), cy - colH, colW, colH);
            // 2 dải xoắn sáng vươn lên trời
            ctx.strokeStyle = `rgba(216, 252, 255, ${(p * 0.88).toFixed(2)})`;
            ctx.lineWidth = 2.4;
            for (let r = 0; r < 2; r++) {
              ctx.beginPath();
              for (let s = 0; s <= 10; s++) {
                const u = s / 10;
                const ang = this.animTime * 6 + r * Math.PI + u * 4.2;
                const px = cx + Math.cos(ang) * colW * (0.7 - u * 0.25);
                const py = cy - u * colH;
                if (s === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // 6. Hiệu ứng Tiến hóa / Biến hình uy nghiêm (Vòng cổ ngữ mặt đất + 3 dải năng lượng xoắn thanh mảnh, bỏ cột khối thô!)
      if (this.evolveVfx) {
        const p = Math.max(0, this.evolveVfx.timer / this.evolveVfx.maxTime);
        const inv = 1 - p;
        const cMain = this.evolveVfx.isEvil ? `rgba(255, 92, 38, ${(p * 0.85).toFixed(2)})` : `rgba(124, 245, 255, ${(p * 0.85).toFixed(2)})`;
        const cGold = `rgba(255, 232, 146, ${(p * 0.9).toFixed(2)})`;
        const rx = Math.round(this.drawHeight * (0.44 + inv * 0.35));
        const ry = Math.round(rx * 0.42);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = cMain;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = cGold;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -this.animTime * 68;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), Math.round(rx * 0.72), Math.round(ry * 0.72), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 3 dải năng lượng thanh mảnh uốn xoắn bốc lên quanh thân Sói
        for (let r = 0; r < 3; r++) {
          const baseAng = this.animTime * 5.2 + (Math.PI * 2 * r) / 3;
          ctx.strokeStyle = r === 0 ? cGold : cMain;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let step = 0; step <= 8; step++) {
            const st = step / 8;
            const ang = baseAng + st * 2.2;
            const rr = rx * (0.62 - st * 0.28);
            const px = this.x + Math.cos(ang) * rr;
            const py = this.y - 6 - st * this.drawHeight * (1.05 + inv * 0.35);
            if (step === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6a. Biến đổi Hình Dạng theo 10 Mốc Trưởng Thành (Mức 7+ đứng 2 chân) + Vòng Hồi Phục Kiệt Sức
      if (this.isStunned()) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = this.isEvil() ? "rgba(255, 138, 72, 0.72)" : "rgba(130, 245, 215, 0.72)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -this.animTime * 28;
        const rx = Math.round(this.drawHeight * 0.48);
        const ry = Math.round(rx * 0.38);
        ctx.beginPath();
        ctx.ellipse(Math.round(this.x), Math.round(this.y - 2), rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 3 ngôi sao choáng quay vòng trên đầu giúp nhìn phát biết ngay Sói đang hồi sức
        const starCy = Math.round(pivotY - visH * 0.96);
        for (let k = 0; k < 3; k++) {
          const ang = this.animTime * 3.4 + (Math.PI * 2 * k) / 3;
          const sx = Math.round(drawX + Math.cos(ang) * visW * 0.28);
          const sy = Math.round(starCy + Math.sin(ang) * 7);
          ctx.fillStyle = k % 2 === 0 ? "#ffe880" : "#8ceeff";
          ctx.fillRect(sx - 2, sy - 2, 5, 5);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
        ctx.restore();
      } else if (!this._usingMasterSheet) {
        const evil = this.isEvil();
        const lv = this.getStageLevel();
        const isSleepingPose = this.aiState === "SLEEPING" || baseKey === "wolf_sleep";
        const isDynamicAction = Boolean(this.actionAnim);

        // Mức 3+ (chỉ dùng cho ảnh tĩnh fallback): Ấn ký trán phát sáng nhẹ
        if (lv >= 3 && !isSleepingPose) {
          const fx = Math.round(drawX + this.facing * visW * 0.28);
          const fy = Math.round(pivotY - visH * 0.78);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.54 + Math.sin(this.animTime * 3.0) * 0.14;
          ctx.fillStyle = evil ? "#ff7a38" : "#9ef7ff";
          ctx.fillRect(fx - 2, fy - 2, 4, 4);
          ctx.fillStyle = "#fff5cc";
          ctx.fillRect(fx - 1, fy - 1, 2, 2);
          ctx.restore();
        }

        // Mức 5+ (fallback): Dải linh khí sống lưng
        if (lv >= 5 && !isSleepingPose && !isDynamicAction) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.26 + Math.sin(this.animTime * 2.6) * 0.07;
          ctx.strokeStyle = evil ? "#ff6838" : "#7cf5ff";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(Math.round(drawX - this.facing * visW * 0.34), Math.round(pivotY - visH * 0.44));
          ctx.quadraticCurveTo(
            Math.round(drawX),
            Math.round(pivotY - visH * 0.58),
            Math.round(drawX + this.facing * visW * 0.22),
            Math.round(pivotY - visH * 0.64)
          );
          ctx.stroke();
          ctx.restore();
        }

        // Mức 6+ (fallback): Hào quang bờm / vai & hạt linh khí
        if (lv >= 6) {
          const apX = drawX;
          const apY = pivotY - visH * (isSleepingPose ? 0.38 : 0.62);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.26 + Math.sin(this.animTime * 2.4) * 0.06;
          ctx.strokeStyle = evil ? "#ff7a38" : "#8ef7ff";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(
            Math.round(apX),
            Math.round(apY),
            Math.round(visW * 0.34),
            Math.round(visH * 0.14),
            bodyTilt,
            Math.PI * 1.08,
            Math.PI * 1.92
          );
          ctx.stroke();
          for (let k = 0; k < 3; k++) {
            const ang = this.animTime * 1.4 + (Math.PI * 2 * k) / 3;
            const px = Math.round(apX + Math.cos(ang) * visW * 0.36);
            const py = Math.round(apY + visH * 0.08 - ((this.animTime * 18 + k * 24) % 46));
            ctx.fillStyle = k === 0 ? "#ffe58a" : evil ? "#ff6838" : "#9ef7ff";
            ctx.globalAlpha = 0.48;
            ctx.fillRect(px - 1, py - 1, 3, 3);
          }
          ctx.restore();
        }
      }

      // 6a2. Huy Hiệu Tài Nguyên lơ lửng tinh gọn khi Sói mang vác Gỗ / Đá / Lúa
      if (this.carryingType) {
        const bx = Math.round(drawX + this.facing * visW * 0.26);
        const by = Math.round(pivotY - visH * 0.84 + Math.sin(this.animTime * 4) * 2.5);
        const isGrain = this.carryingType === "grain";
        const isWood = this.carryingType === "wood";
        const rimCol = isGrain ? "#ffe27a" : isWood ? "#d99b56" : "#9fd8f0";
        const coreCol = isGrain ? "#f2c94c" : isWood ? "#b5763c" : "#b8d0de";
        ctx.save();
        ctx.fillStyle = "rgba(12, 18, 26, 0.88)";
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = coreCol;
        ctx.beginPath();
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx, by + 5);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx - 1, by - 2, 2, 2);
        ctx.restore();
      }

      // Điểm sáng ánh mắt Thiện / Ác (chỉ dùng cho ảnh tĩnh fallback, không vẽ đè lên Master Sprite Sheet 4 hướng)
      if (
        !this._usingMasterSheet &&
        !this.isStunned() &&
        this.aiState !== "SLEEPING" &&
        !this.actionAnim &&
        (this.aiState === "IDLE" || this.aiState === "COMBAT" || stance > 0.35)
      ) {
        const lockedOn = stance > 0.35;
        const blink = lockedOn ? 0.95 : Math.sin(this.animTime * 2.2);
        if (blink > -0.78) {
          const eyeX = Math.round(drawX + this.facing * visW * 0.28);
          const eyeY = Math.round(pivotY - visH * 0.72);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = lockedOn ? 0.88 : 0.34 + (blink + 0.78) * 0.20;
          ctx.fillStyle = this.isEvil() ? "#ff5c28" : "#7cf5ff";
          ctx.fillRect(eyeX - (lockedOn ? 2 : 1), eyeY - 1, lockedOn ? 5 : 3, lockedOn ? 3 : 2);
          if (lockedOn) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(eyeX - 1, eyeY - 1, 2, 2);
          }
          ctx.restore();
        }
      }

      // 6b. Quỹ đạo 3D phía TRƯỚC Sói Thần (4 Ấn Ký Trang Bị xoay nghiêng theo phẩm chất, có chiều sâu trước/sau!)
      this.renderOrbitingSigils(ctx, "front", drawX, pivotY, visW, visH, biped, baseKey);

      // 6c. Lóe sáng va chạm 4 cánh (Impact Flash Star) đúng khoảnh khắc trúng đòn
      if (this.impactFlashes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const fl of this.impactFlashes) {
          const p = Math.max(0, fl.timer / fl.maxTime);
          const rLong = fl.size * (1.28 - p * 0.35);
          const rShort = Math.max(3, rLong * 0.24 * p);
          ctx.save();
          ctx.translate(Math.round(fl.x), Math.round(fl.y));
          ctx.rotate(fl.rot);
          ctx.globalAlpha = Math.min(1, p * 1.2);
          ctx.fillStyle = fl.color;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * k) / 4;
            const rr = k % 2 === 0 ? rLong : rShort;
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(3, fl.size * 0.28 * p), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 7. 3 Vệt Móng Vuốt Phát Sáng (Triple Glowing Claw Slash) trên mọi đòn cận chiến!
      if (this.clawVfx.length > 0) {
        ctx.save();
        for (const cv of this.clawVfx) {
          const p = Math.max(0, cv.timer / cv.maxTime);
          const sweep = 1 - p;
          const rBase = cv.radius * (0.78 + sweep * 0.32);
          const dir = cv.facing >= 0 ? 1 : -1;
          ctx.save();
          ctx.translate(Math.round(cv.x), Math.round(cv.y));
          const comboAngle = cv.comboParity === 1 ? 0.34 : -0.24;
          ctx.rotate(dir >= 0 ? comboAngle : Math.PI - comboAngle);

          // Viền tương phản source-over dưới vệt trảo giúp đòn đánh nổi sắc lẹm trên cỏ sáng ban ngày
          if (cv.isEvil) {
            ctx.globalCompositeOperation = "source-over";
            ctx.strokeStyle = `rgba(24, 10, 14, ${(p * 0.85).toFixed(2)})`;
            for (let k = -1; k <= 1; k++) {
              ctx.lineWidth = Math.max(3, (cv.isCrit ? 10 : 7) * p);
              ctx.beginPath();
              ctx.arc(-10, k * 11, rBase + k * 5, -0.78, 0.78);
              ctx.stroke();
            }
          } else {
            ctx.globalCompositeOperation = "source-over";
            ctx.strokeStyle = `rgba(11, 56, 98, ${(p * 0.78).toFixed(2)})`;
            for (let k = -1; k <= 1; k++) {
              ctx.lineWidth = Math.max(2.6, (cv.isCrit ? 9 : 6.5) * p);
              ctx.beginPath();
              ctx.arc(-10, k * 11, rBase + k * 5, -0.78, 0.78);
              ctx.stroke();
            }
          }

          ctx.globalCompositeOperation = "lighter";
          for (let k = -1; k <= 1; k++) {
            const wOuter = Math.max(2, (cv.isCrit ? 7 : 5) * p);
            if (cv.clawColor && k !== 0) {
              ctx.globalAlpha = p;
              ctx.strokeStyle = cv.clawColor;
            } else {
              ctx.globalAlpha = 1;
              ctx.strokeStyle = cv.isEvil
                ? k === 0 ? `rgba(255, 204, 84, ${p.toFixed(2)})` : `rgba(255, 86, 36, ${p.toFixed(2)})`
                : k === 0 ? `rgba(255, 242, 168, ${p.toFixed(2)})` : `rgba(116, 242, 255, ${p.toFixed(2)})`;
            }
            ctx.lineWidth = wOuter;
            ctx.beginPath();
            ctx.arc(-10, k * 11, rBase + k * 5, -0.76 + sweep * 0.15, 0.76);
            ctx.stroke();
            ctx.globalAlpha = 1;

            // Lõi trắng sắc bén ở giữa vết chém
            ctx.strokeStyle = `rgba(255, 255, 255, ${(p * 0.92).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.2, wOuter * 0.38);
            ctx.beginPath();
            ctx.arc(-10, k * 11, rBase + k * 5, -0.58 + sweep * 0.15, 0.58);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // 8. Đòn Chém Chữ X Thần Thoại khi Chí Mạng / Kết Liễu Boss (finisherVfx)
      if (this.finisherVfx) {
        const fv = this.finisherVfx;
        const p = Math.max(0, fv.timer / fv.maxTime);
        const radius = Math.round(this.drawHeight * (0.58 + (1 - p) * 0.42));
        const archF = this.getArchetype();
        const fvCol = archF && archF.id !== "origin" ? archF.color : null;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const flipArc of [-1, 1]) {
          ctx.save();
          ctx.translate(Math.round(fv.x), Math.round(fv.y));
          ctx.rotate(flipArc * 0.55);
          if (fvCol) {
            ctx.globalAlpha = p;
            ctx.strokeStyle = fvCol;
          } else {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = fv.isEvil ? `rgba(255, 112, 46, ${p.toFixed(2)})` : `rgba(124, 245, 255, ${p.toFixed(2)})`;
          }
          ctx.lineWidth = Math.max(2.5, Math.round(10 * p));
          ctx.beginPath();
          ctx.arc(0, 0, radius, -0.85, 0.85);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(255, 252, 224, ${(p * 0.95).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.5, Math.round(4 * p));
          ctx.beginPath();
          ctx.arc(0, 0, radius, -0.68, 0.68);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 9. 3 Vòng Sóng Âm Đồng Tâm Lan Tỏa Khi Gầm Uy Nghiêm (roarWaves — ăn theo màu 5 Hình Thái!)
      if (this.roarWaves.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const rw of this.roarWaves) {
          if (rw.delay > 0) continue;
          const p = Math.max(0, rw.timer / rw.maxTime);
          const inv = 1 - p;
          const dist = inv * rw.maxR * 0.85;
          const rad = 18 + inv * rw.maxR * 0.55;
          const rx = Math.round(rw.x + rw.facing * dist);
          const ry = Math.round(rw.y);
          const startA = rw.facing >= 0 ? -0.95 : Math.PI - 0.95;
          const endA = rw.facing >= 0 ? 0.95 : Math.PI + 0.95;

          if (rw.waveColor) {
            ctx.globalAlpha = p * 0.9;
            ctx.strokeStyle = rw.waveColor;
          } else {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = rw.isEvil
              ? `rgba(255, 98, 38, ${(p * 0.9).toFixed(2)})`
              : `rgba(124, 245, 255, ${(p * 0.9).toFixed(2)})`;
          }
          ctx.lineWidth = Math.max(2, 6 * p);
          ctx.beginPath();
          ctx.arc(rx, ry, rad, startA, endA);
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.strokeStyle = `rgba(255, 242, 178, ${(p * 0.85).toFixed(2)})`;
          ctx.lineWidth = Math.max(1, 2.5 * p);
          ctx.beginPath();
          ctx.arc(rx, ry, rad - 3, startA + 0.15, endA - 0.15);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (showDebug) {
        ctx.save();
        ctx.strokeStyle = "#7cf5ff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          Math.round(this.x - destW * 0.36),
          Math.round(this.y - this.drawHeight),
          Math.round(destW * 0.72),
          Math.round(this.drawHeight)
        );
        ctx.fillStyle = "#ffe27a";
        ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 3), 6, 6);
        ctx.restore();
      }
    }

    renderAdditiveGlow(ctx) {
      const pulse = 1 + Math.sin(this.animTime * 3.0) * 0.08;
      const cx = Math.round(this.x);
      const cy = Math.round(this.y - this.drawHeight * 0.46);

      // 1. Hào quang Thiện/Ác nhẹ nhàng đồng bộ trục Alignment (-100..+100), không spam particle
      const align = Number.isFinite(this.alignment) ? Math.max(-100, Math.min(100, this.alignment)) : 0;
      const alignStrength = Math.abs(align) / 100;
      if (alignStrength >= 0.08) {
        const auraR = Math.round((this.drawHeight || 118) * (0.64 + alignStrength * 0.22) * pulse);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.12 + alignStrength * 0.22;
        const aGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR);
        if (align > 0) {
          aGrad.addColorStop(0, "rgba(255, 240, 176, 0.72)");
          aGrad.addColorStop(0.52, "rgba(128, 236, 255, 0.34)");
          aGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          aGrad.addColorStop(0, "rgba(255, 92, 54, 0.75)");
          aGrad.addColorStop(0.52, "rgba(182, 34, 42, 0.36)");
          aGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        }
        ctx.fillStyle = aGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!this.workAura) return;
      const wa = this.workAura;
      const radius = Math.round(this.drawHeight * 0.88 * pulse);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.52;

      const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, radius);
      grad.addColorStop(0, wa.rgba0);
      grad.addColorStop(0.55, wa.rgba1);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    render(ctx, assets, showDebug = false) {
      const pulse = 1 + Math.sin(this.animTime * 3.2) * 0.08;
      const evil = this.isEvil();
      const wa = this.workAura;

      ctx.save();
      const baseR = Math.max(16, Math.min(220, Math.round((this.drawHeight || 118) * (wa ? 0.62 : 0.5) * pulse)));
      if (this.titanTimer > 0 || wa) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const grad = ctx.createRadialGradient(
          Math.round(this.x),
          Math.round(this.y - 10),
          8,
          Math.round(this.x),
          Math.round(this.y - 10),
          baseR
        );
        if (this.titanTimer > 0) {
          grad.addColorStop(0, "rgba(255, 224, 102, 0.26)");
          grad.addColorStop(0.55, evil ? "rgba(255, 92, 42, 0.16)" : "rgba(114, 240, 255, 0.16)");
          grad.addColorStop(1, "rgba(255, 224, 102, 0)");
        } else {
          ctx.globalAlpha = 0.52;
          grad.addColorStop(0, wa.rgba0);
          grad.addColorStop(0.65, wa.rgba1);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(
          Math.round(this.x),
          Math.round(this.y - 6),
          baseR,
          Math.round(baseR * 0.44),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      } else {
        // Vòng ấn ký mảnh sát mặt đất dùng source-over đồng bộ mượt theo Alignment (-100..+100)
        const sigilRx = Math.round(baseR * 0.84);
        const sigilRy = Math.round(baseR * 0.34);
        const sx0 = Math.round(this.x);
        const sy0 = Math.round(this.y - 2);
        const alignVal = Number.isFinite(this.alignment) ? Math.max(-100, Math.min(100, this.alignment)) : 0;
        const tAlign = Math.abs(alignVal) / 100;
        const rCol = alignVal < 0 ? Math.round(238 + 17 * tAlign) : Math.round(238 - 134 * tAlign);
        const gCol = alignVal < 0 ? Math.round(210 - 132 * tAlign) : Math.round(210 + 22 * tAlign);
        const bCol = alignVal < 0 ? Math.round(146 - 102 * tAlign) : Math.round(146 + 102 * tAlign);
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "rgba(10, 22, 34, 0.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx0, sy0, sigilRx, sigilRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.48 + tAlign * 0.24;
        ctx.strokeStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx0, sy0, sigilRx, sigilRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Giai đoạn 3: Hào quang tiến hóa rõ nét theo Thiện ↔ Ác (nhẹ 60 FPS: chỉ 2-3 fillRect/ellipse)
        if (alignVal >= 30) {
          const goodA = Math.min(0.85, (alignVal - 25) / 65);
          const headY = Math.round(this.y - (this.drawHeight || 96) - 6 + Math.sin(this.animTime * 3.2) * 2);
          ctx.globalAlpha = goodA * 0.72;
          ctx.strokeStyle = "#ffe888";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(sx0, headY, 13, 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#fff7c8";
          for (let m = 0; m < 2; m++) {
            const ma = this.animTime * 2.2 + m * Math.PI;
            ctx.fillRect(Math.round(sx0 + Math.cos(ma) * 20), Math.round(headY + 18 + Math.sin(ma) * 7), 3, 3);
          }
        } else if (alignVal <= -30) {
          const evilA = Math.min(0.85, (Math.abs(alignVal) - 25) / 65);
          const baseH = this.drawHeight || 96;
          ctx.globalAlpha = evilA * 0.78;
          for (let m = 0; m < 3; m++) {
            const ph = (this.animTime * 0.9 + m * 0.33) % 1;
            const ex = Math.round(sx0 + Math.sin(this.animTime * 3.5 + m * 2.1) * 18);
            const ey = Math.round(this.y - 10 - ph * (baseH * 0.85));
            ctx.fillStyle = m % 2 === 0 ? "#ff4b36" : "#ff9c3b";
            ctx.fillRect(ex, ey, 3, 3);
          }
        }
        ctx.restore();
      }
      ctx.globalCompositeOperation = "lighter";

      // Vòng sáng nét mảnh màu công việc xoay quanh chân Sói khi hỗ trợ nghề (Vàng / Xanh / Xám / Nâu)
      if (wa) {
        ctx.strokeStyle = wa.hex;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -this.animTime * 36;
        ctx.beginPath();
        ctx.ellipse(
          Math.round(this.x),
          Math.round(this.y - 4),
          Math.round(baseR * 0.85),
          Math.round(baseR * 0.36),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Vòng Khiên Nguyên Tố (ánh lam/vàng xoay quanh Sói) & Vòng Lửa Vàng Bất Tử Ý Chí
      if ((this.aegisCoatTimer > 0 && this.aegisShieldHp > 0) || (this.comboShieldTimer > 0 && this.comboShieldHp > 0)) {
        const shieldR = Math.round(baseR * 0.92);
        const cx = Math.round(this.x);
        const cy = Math.round(this.y - this.getVisualHeight() * 0.42);
        ctx.strokeStyle = this.aegisCoatTimer > 0 ? "#5cf0ff" : "#66f2ff";
        ctx.lineWidth = 3.2;
        ctx.setLineDash([14, 7]);
        ctx.lineDashOffset = -this.animTime * 48;
        ctx.beginPath();
        ctx.ellipse(cx, cy, shieldR, Math.round(shieldR * 0.72), 0, 0, Math.PI * 2);
        ctx.stroke();
        if (this.aegisCoatTimer > 0) {
          ctx.strokeStyle = "#ffe27a";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([8, 12]);
          ctx.lineDashOffset = this.animTime * 38;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.round(shieldR * 1.08), Math.round(shieldR * 0.78), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      if ((this.undyingWillTimer || 0) > 0) {
        const fireR = Math.round(baseR * 1.06);
        const cx = Math.round(this.x);
        const cy = Math.round(this.y - this.getVisualHeight() * 0.44);
        ctx.strokeStyle = "#ffd452";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 5]);
        ctx.lineDashOffset = -this.animTime * 72;
        ctx.beginPath();
        ctx.ellipse(cx, cy, fireR, Math.round(fireR * 0.78), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Vẽ bướm & cánh hoa nhỏ khi Sói đang đuổi bắt bướm đời thường (nhẹ mượt 60 FPS)
      if (this.everydayState && this.everydayState.kind === "CHASE_BUTTERFLY") {
        const bx = Math.round(this.everydayState.targetX + Math.sin(this.animTime * 4.2) * 8);
        const by = Math.round(this.everydayState.targetY - 22 + Math.sin(this.animTime * 9.5) * 6);
        const wing = 3 + Math.abs(Math.sin(this.animTime * 16)) * 4;
        ctx.save();
        ctx.fillStyle = "#ffe57a";
        ctx.beginPath();
        ctx.ellipse(bx - wing * 0.7, by, wing, 3.2, -0.35, 0, Math.PI * 2);
        ctx.ellipse(bx + wing * 0.7, by, wing, 3.2, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff9ec4";
        ctx.fillRect(bx - 1, by - 2, 2, 5);
        ctx.restore();
      }

      // Ánh chớp biến hình / bị tát đã được vẽ trực tiếp bằng lớp Additive trên sprite trong renderAnimatedWolf (bỏ ctx.filter nặng!)
      this.renderAnimatedWolf(ctx, assets, showDebug);

      // Dấu ấn ngoại hình Thiện – Ác trực quan trên Sói Thần (vượt ±20 chuyển nhẹ, ±50 hiện rõ hào quang/sừng & mắt lửa!)
      const gsAlign = global.BW2 && global.BW2.GodgameSystems;
      const alignVis = gsAlign && typeof gsAlign.getAlignmentVisualProfile === "function"
        ? gsAlign.getAlignmentVisualProfile(this.alignment)
        : null;
      if (alignVis && (alignVis.goodIntensity > 0.05 || alignVis.evilIntensity > 0.05)) {
        const vh = this.getVisualHeight ? this.getVisualHeight() : (this.drawHeight || 110);
        const faceDir = this.facing < 0 ? -1 : 1;
        const headX = Math.round(this.x + faceDir * vh * 0.16);
        const headY = Math.round(this.y - vh * 0.74);
        const tA = this.animTime || 0;
        ctx.save();
        if (alignVis.goodIntensity > 0.05) {
          const gi = alignVis.goodIntensity;
          // Hào quang thánh thiện lơ lửng trên đầu Sói khi Thiện cao (>= +50 rõ nét)
          if (alignVis.strongGood) {
            const haloY = headY - Math.round(14 + Math.sin(tA * 3.5) * 2.5);
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = `rgba(255, 238, 152, ${(0.55 + gi * 0.35).toFixed(2)})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(headX, haloY, 16, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(255, 255, 240, ${(0.45 + gi * 0.3).toFixed(2)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(headX, haloY, 12, 3.6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Hạt ánh sáng vàng nhẹ bay lên quanh bộ lông trắng
          ctx.globalCompositeOperation = "lighter";
          const moteCount = alignVis.strongGood ? 5 : 2;
          for (let m = 0; m < moteCount; m++) {
            const ph = (tA * 0.65 + m * 0.23) % 1;
            const mx = this.x + Math.sin(tA * 2.4 + m * 1.9) * (vh * 0.32);
            const my = this.y - vh * (0.18 + ph * 0.72);
            ctx.fillStyle = `rgba(255, 236, 148, ${((1 - ph) * (0.45 + gi * 0.4)).toFixed(2)})`;
            ctx.fillRect(Math.round(mx), Math.round(my), 2.5, 2.5);
          }
        } else if (alignVis.evilIntensity > 0.05) {
          const ei = alignVis.evilIntensity;
          // Cặp sừng tối + mắt đỏ rực lửa khi Sói mang thiên hướng Ác cao (<= -50 rõ nét)
          if (alignVis.strongEvil) {
            ctx.globalCompositeOperation = "source-over";
            ctx.fillStyle = `rgba(38, 14, 24, ${(0.78 + ei * 0.2).toFixed(2)})`;
            ctx.strokeStyle = `rgba(255, 78, 52, ${(0.55 + ei * 0.35).toFixed(2)})`;
            ctx.lineWidth = 1.3;
            for (const side of [-1, 1]) {
              const bx = headX + side * 7;
              const by = headY - 4;
              ctx.beginPath();
              ctx.moveTo(bx - side * 2, by + 3);
              ctx.quadraticCurveTo(bx + side * 6, by - 9, bx + side * 12, by - 16);
              ctx.quadraticCurveTo(bx + side * 3, by - 6, bx + side * 2, by + 2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            // Đôi mắt đỏ rực lửa
            ctx.globalCompositeOperation = "lighter";
            const eyeGlow = 0.65 + Math.sin(tA * 7.5) * 0.22;
            ctx.fillStyle = `rgba(255, 58, 36, ${eyeGlow.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(headX + faceDir * 6, headY + 4, 2.6, 0, Math.PI * 2);
            ctx.arc(headX + faceDir * 1, headY + 5, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
          // Tàn lửa đỏ-tím âm ỉ bốc lên quanh thân Sói Ác
          ctx.globalCompositeOperation = "lighter";
          const emberCount = alignVis.strongEvil ? 5 : 2;
          for (let m = 0; m < emberCount; m++) {
            const ph = (tA * 0.85 + m * 0.21) % 1;
            const mx = this.x - faceDir * (6 + ph * 14) + Math.sin(tA * 3.8 + m * 2.2) * 14;
            const my = this.y - vh * (0.14 + ph * 0.68);
            ctx.fillStyle = m % 2 === 0
              ? `rgba(255, 72, 42, ${((1 - ph) * (0.5 + ei * 0.4)).toFixed(2)})`
              : `rgba(176, 56, 128, ${((1 - ph) * (0.42 + ei * 0.35)).toFixed(2)})`;
            ctx.fillRect(Math.round(mx), Math.round(my), 2.5, 2.5);
          }
        }
        ctx.restore();
      }

      // Vệt chém bán nguyệt đổi màu theo hệ Ấn Ký & Chớp sáng Chí Mạng (X-slash + hit-flash)
      if (Array.isArray(this.slashArcs) && this.slashArcs.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        for (const arc of this.slashArcs) {
          const p = Math.max(0, Math.min(1, arc.life / (arc.maxLife || 0.22)));
          if (p <= 0) continue;
          const inv = 1 - p;
          const angles = arc.isCrit ? [arc.angle - 0.52, arc.angle + 0.52] : [arc.angle];
          const rBase = arc.radius * (arc.isCrit ? 1.16 : 1.0) * (0.86 + inv * 0.24);

          for (const a of angles) {
            ctx.save();
            ctx.translate(arc.x, arc.y);
            ctx.rotate(a);
            ctx.globalAlpha = p * 0.92;
            ctx.strokeStyle = arc.color;
            ctx.lineWidth = Math.max(1.8, (arc.isCrit ? 7.5 : 5.5) * p);
            ctx.beginPath();
            ctx.arc(-6, 0, rBase, -1.02 + inv * 0.2, 1.02);
            ctx.stroke();

            ctx.globalAlpha = p * 0.95;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(1.1, (arc.isCrit ? 3.0 : 2.1) * p);
            ctx.beginPath();
            ctx.arc(-6, 0, rBase, -0.74 + inv * 0.2, 0.74);
            ctx.stroke();
            ctx.restore();
          }

          if (arc.isCrit) {
            const flashR = 9 + inv * 20;
            ctx.save();
            ctx.globalAlpha = p * 0.85;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(arc.x, arc.y, Math.max(3, 8 * p), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = arc.color;
            ctx.lineWidth = Math.max(1.5, 4 * p);
            ctx.beginPath();
            ctx.arc(arc.x, arc.y, flashR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // Tia điện mini chạy quanh thân Sói khi bị Roi Sét kỷ luật
      if (this.shockTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#aef7ff";
        ctx.lineWidth = 3;
        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          let px = this.x + (Math.random() - 0.5) * this.drawHeight * 0.5;
          let py = this.y - this.drawHeight * 0.85;
          ctx.moveTo(px, py);
          for (let s = 0; s < 4; s++) {
            px += (Math.random() - 0.5) * 38;
            py += this.drawHeight * 0.18;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Thanh HP & Thanh Giáp Phụ (xanh ngọc) của Sói Thần (neo theo chiều cao hiển thị thực để không đè lên đầu Sói 2 chân)
      const headY = Math.round(this.y - this.getVisualHeight() - 18);
      let bannerY = headY;
      const activeShieldHp = this.getTotalShieldHp();
      if (this.hp < this.maxHp || activeShieldHp > 0 || this.aiState === "COMBAT" || this.isStunned()) {
        const hpW = 92;
        const hpX = Math.round(this.x - hpW / 2);
        const hpY = headY - 6;
        const hpRatio = Math.max(0, this.hp / Math.max(1, this.maxHp));
        ctx.save();
        ctx.fillStyle = "rgba(10, 16, 20, 0.9)";
        ctx.fillRect(hpX - 2, hpY - 2, hpW + 4, 10);
        ctx.fillStyle = hpRatio > 0.5 ? "#72f09c" : hpRatio > 0.25 ? "#ffd452" : "#ff5938";
        ctx.fillRect(hpX, hpY, Math.round(hpW * hpRatio), 6);
        if (activeShieldHp > 0) {
          const shieldMaxRef = Math.max(
            activeShieldHp,
            this.aegisShieldMaxHp || 0,
            this.comboShieldMaxHp || 0,
            Math.round(this.maxHp * 0.35)
          );
          const shieldRatio = Math.max(0.06, Math.min(1, activeShieldHp / Math.max(1, shieldMaxRef)));
          const shY = hpY - 7;
          ctx.fillStyle = "rgba(8, 20, 26, 0.9)";
          ctx.fillRect(hpX - 2, shY - 1, hpW + 4, 6);
          ctx.fillStyle = "#48f2e8";
          ctx.fillRect(hpX, shY, Math.round(hpW * shieldRatio), 4);
        }
        ctx.restore();
        bannerY = activeShieldHp > 0 ? headY - 23 : headY - 16;
      }

      const showThoughtBubble = (this.aiState === "THINKING" && this.thinking) || this.thoughtFeedback;
      const topAnchorY = bannerY;

      if (this.isStunned()) {
        ctx.save();
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        const txt = `💫 Đang hồi sức (${Math.ceil(this.stunnedTimer)}s)`;
        const tw = Math.ceil(ctx.measureText(txt).width) + 18;
        ctx.fillStyle = "rgba(16, 14, 22, 0.9)";
        ctx.fillRect(Math.round(this.x - tw / 2), topAnchorY - 16, tw, 22);
        ctx.strokeStyle = "#ff8c52";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(this.x - tw / 2), topAnchorY - 16, tw, 22);
        ctx.fillStyle = "#ffbe82";
        ctx.textAlign = "center";
        ctx.fillText(txt, Math.round(this.x), topAnchorY - 1);
        ctx.restore();
      } else if (this.combatStunTimer > 0) {
        ctx.save();
        ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
        const txt = `💫 Choáng (${this.combatStunTimer.toFixed(1)}s)`;
        const tw = Math.ceil(ctx.measureText(txt).width) + 18;
        ctx.fillStyle = "rgba(28, 12, 20, 0.9)";
        ctx.fillRect(Math.round(this.x - tw / 2), topAnchorY - 16, tw, 22);
        ctx.strokeStyle = "#ff5c7a";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(this.x - tw / 2), topAnchorY - 16, tw, 22);
        ctx.fillStyle = "#ffb8c6";
        ctx.textAlign = "center";
        ctx.fillText(txt, Math.round(this.x), topAnchorY - 1);
        ctx.restore();
      } else if (this.handFeedReady) {
        ctx.save();
        ctx.font = '700 13.5px "Be Vietnam Pro", sans-serif';
        const txt = "Thả ra để đút ăn!";
        const tw = Math.ceil(ctx.measureText(txt).width) + 18;
        ctx.fillStyle = "rgba(12, 22, 26, 0.9)";
        ctx.fillRect(Math.round(this.x - tw / 2), topAnchorY - 18, tw, 24);
        ctx.strokeStyle = "#ffe27a";
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(this.x - tw / 2), topAnchorY - 18, tw, 24);
        ctx.fillStyle = "#ffe27a";
        ctx.textAlign = "center";
        ctx.fillText(txt, Math.round(this.x), topAnchorY - 1);
        ctx.restore();
      } else if (this.aiState === "WAITING_DECREE" && this.pendingQuestion) {
        const by = topAnchorY - 10;
        const pulse = 0.8 + 0.2 * Math.sin(this.animTime * 6);
        const decreeText = "❓ THỈNH Ý THẦN LINH";
        ctx.save();
        ctx.font = '700 12.5px "Be Vietnam Pro", sans-serif';
        const bw = Math.max(156, Math.ceil(ctx.measureText(decreeText).width) + 18);
        const bx = Math.round(this.x - bw / 2);
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(14, 22, 28, 0.92)";
        ctx.fillRect(bx - 4, by - 21, bw + 8, 26);
        ctx.strokeStyle = `rgba(255, 226, 122, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 4, by - 21, bw + 8, 26);
        ctx.fillStyle = "#ffe27a";
        ctx.fillText(decreeText, Math.round(this.x), by - 4);
        ctx.restore();
      } else if (
        !showThoughtBubble &&
        !this.spellLearnBubble &&
        this.aiState !== "IDLE" &&
        this.aiState !== "COMMAND_MOVE" &&
        this.aiState !== "SLEEPING" &&
        this.aiState !== "THINKING"
      ) {
        const mapLabel = {
          RETREAT_SHAME: "💦 Hủy bỏ · Hoảng sợ!",
          COMBAT: this.isEvil() ? "⚔ Thiêu Rụi Kẻ Địch!" : "⚔ Bảo Vệ Làng!",
          HELP_FARM: this.carryingType ? "🌾 Mang Lúa về Kho" : "🌾 Phụ Làm Ruộng",
          HELP_WOOD: this.carryingType ? "🌲 Mang Gỗ về Đền" : "🌲 Phụ Chặt Gỗ",
          HELP_STONE: this.carryingType ? "⛏ Mang Đá về Đền" : "⛏ Phụ Khai Thác Đá",
          HELP_BUILD: "🔨 Phụ Xây Công Trình",
          OBSERVE_VILLAGER: "💡 Đang quan sát học việc...",
          FORAGE_FISH: "🐟 Tự bắt cá ven biển",
          SEEK_SLEEP: "💤 Tìm chỗ êm ái ngủ",
          ROAM_ISLAND: "🐾 Đi dạo tuần tra đảo",
          OVERSEER_ROAR: "🔥 Thúc giục dân làng!",
          HUNT_GRAIN: "Đói: Tự tìm Lúa",
          HUNT_VILLAGER: "Đói: Săn Dân!",
          HELP_VILLAGE: this.carryingType ? "Mang về Đền" : "Giúp Làng",
          ENTERTAIN_VILLAGERS: "🎵 Cổ vũ & chơi cùng dân",
          TERRORIZE_VILLAGERS: "Đi hù dọa!",
          SMASH_BUILDING: "Đi phá phách!",
          FETCH_ROCK: "Chơi nhặt đá!",
          RETURN_ROCK: "Mang đá về khoe!",
        };
        const label = mapLabel[this.aiState];
        if (label) {
          const isBad = ["HUNT_VILLAGER", "TERRORIZE_VILLAGERS", "SMASH_BUILDING", "OVERSEER_ROAR"].includes(this.aiState);
          const color = wa
            ? wa.hex
            : this.aiState === "RETREAT_SHAME"
            ? "#8cc8ff"
            : this.aiState === "COMBAT"
            ? this.isEvil() ? "#ff7c47" : "#7cf5ff"
            : this.aiState === "OBSERVE_VILLAGER"
            ? "#ffe880"
            : this.aiState === "ROAM_ISLAND"
            ? "#b8e9ef"
            : isBad
            ? "#ff7052"
            : "#ffe27a";
          ctx.save();
          ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
          const tw = Math.ceil(ctx.measureText(label).width) + 18;
          const bx = Math.round(this.x - tw / 2);
          ctx.fillStyle = "rgba(12, 20, 24, 0.88)";
          ctx.fillRect(bx, topAnchorY - 16, tw, 22);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, topAnchorY - 16, tw, 22);
          ctx.fillStyle = color;
          ctx.textAlign = "center";
          ctx.fillText(label, Math.round(this.x), topAnchorY - 1);
          ctx.restore();
        }
      }
    }

    /** Vẽ Bong bóng suy nghĩ (THINKING) & Bong bóng học phép (💡) ở lớp trên cùng để không bị mây mưa hay chữ bay che khuất */
    renderOverheadBubbles(ctx) {
      if (this.isStunned()) return;
      const headY = Math.round(this.y - this.getVisualHeight() - 18);
      let topAnchorY =
        this.hp < this.maxHp || this.aiState === "COMBAT" ? headY - 16 : headY;
      const showThoughtBubble = (this.aiState === "THINKING" && this.thinking) || this.thoughtFeedback;
      if (showThoughtBubble) {
        topAnchorY = this.renderThoughtBubble(ctx, topAnchorY);
      }
      if (this.spellLearnBubble) {
        this.renderSpellLearnBubble(ctx, topAnchorY);
      }
    }

    /** Vẽ biểu tượng Pixel Art sắc nét 20x20 cho Bong bóng suy nghĩ & Bong bóng học phép */
    drawThoughtIcon(ctx, iconKind, cx, cy) {
      const x = Math.round(cx - 10);
      const y = Math.round(cy - 10);
      const px = (ox, oy, w, h, col) => {
        ctx.fillStyle = col;
        ctx.fillRect(x + ox * 2, y + oy * 2, w * 2, h * 2);
      };

      if (iconKind === "villager") {
        px(3, 0, 4, 1, "#2b1d12"); // tóc
        px(3, 1, 4, 3, "#f2c394"); // mặt
        px(4, 2, 1, 1, "#1e1a18"); // mắt trái
        px(6, 2, 1, 1, "#1e1a18"); // mắt phải
        px(2, 4, 6, 4, "#3b7ec7"); // áo dân làng
        px(3, 5, 4, 1, "#62a9f0");
        px(3, 8, 2, 2, "#4a3320"); // chân trái
        px(5, 8, 2, 2, "#4a3320"); // chân phải
      } else if (iconKind === "grain") {
        px(4, 1, 2, 2, "#ffdf6b");
        px(2, 2, 2, 2, "#e8b938");
        px(6, 2, 2, 2, "#e8b938");
        px(3, 4, 4, 2, "#ffd54f");
        px(2, 5, 2, 2, "#d49c24");
        px(6, 5, 2, 2, "#d49c24");
        px(4, 6, 2, 4, "#94742a"); // thân lúa
      } else if (iconKind === "tree") {
        px(4, 0, 2, 2, "#59c462");
        px(2, 2, 6, 2, "#3ea34b");
        px(1, 4, 8, 3, "#2b823b");
        px(3, 2, 2, 2, "#7ae07e");
        px(4, 7, 2, 3, "#7a4e2a"); // thân gỗ
      } else if (iconKind === "ore") {
        px(2, 4, 6, 5, "#6b7780");
        px(1, 6, 8, 3, "#505a61");
        px(3, 3, 4, 2, "#8f9da6");
        px(3, 5, 2, 2, "#7cf5ff"); // tinh thể quặng
        px(6, 6, 2, 1, "#ffe27a");
      } else if (iconKind === "build") {
        px(4, 1, 2, 1, "#b84432");
        px(2, 2, 6, 2, "#d1523d");
        px(1, 4, 8, 1, "#8f3224");
        px(2, 5, 6, 4, "#d9b784"); // tường nhà
        px(4, 6, 2, 3, "#6b4426"); // cửa gỗ
      } else if (iconKind === "rain") {
        px(3, 1, 4, 2, "#a8cde0");
        px(1, 2, 8, 3, "#6e9cb5");
        px(2, 2, 4, 1, "#d8f0fc");
        px(2, 6, 1, 2, "#3cc6f0"); // hạt mưa
        px(5, 7, 1, 2, "#3cc6f0");
        px(7, 6, 1, 2, "#3cc6f0");
      } else if (iconKind === "lightning") {
        px(5, 0, 3, 2, "#fff5a8");
        px(3, 2, 4, 2, "#ffd23f");
        px(2, 4, 6, 2, "#fff5a8");
        px(4, 6, 3, 2, "#ffae2b");
        px(3, 8, 2, 2, "#ff7b24");
      } else if (iconKind === "bulb") {
        px(3, 0, 4, 1, "#fff6b0");
        px(2, 1, 6, 4, "#ffe047");
        px(3, 2, 2, 2, "#ffffff");
        px(3, 5, 4, 2, "#f0b829");
        px(3, 7, 4, 2, "#7c8b96"); // đui đèn
        px(4, 9, 2, 1, "#4e5961");
      }
    }

    /** Vẽ Bong bóng suy nghĩ Pixel Art trên đầu Sói (THINKING: biểu tượng + "?" | Can thiệp: ✓ xanh / ✗ đỏ) */
    renderThoughtBubble(ctx, anchorY) {
      const bob = Math.round(Math.sin(this.animTime * 4.5) * 3);
      const cx = Math.round(this.x + this.facing * 12);
      const bw = 68;
      const bh = 38;
      const by = Math.round(anchorY - bh - 16 + bob);
      const bx = Math.round(cx - bw / 2);

      const isFeedback = Boolean(this.thoughtFeedback && (!this.thinking || this.aiState !== "THINKING"));
      const fbKind = isFeedback ? this.thoughtFeedback.kind : null;
      const iconKind = isFeedback ? this.thoughtFeedback.iconKind : this.thinking ? this.thinking.iconKind : "grain";
      const isLightningAtNonEnemy =
        this.thinking &&
        this.thinking.action === "CAST_LIGHTNING" &&
        !(this.thinking.targetEntity && this.thinking.targetEntity.entityType === "enemy");
      const isDanger =
        !isFeedback &&
        this.thinking &&
        (["EAT_VILLAGER", "SMASH_BUILDING"].includes(this.thinking.action) || isLightningAtNonEnemy);

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Hai chấm mây suy nghĩ pixel nối từ đầu Sói lên bong bóng
      const dotCol = fbKind === "approve" ? "#e6ffef" : fbKind === "reject" ? "#ffeae8" : "#faf5e6";
      const borderCol =
        fbKind === "approve"
          ? "#1ea858"
          : fbKind === "reject"
          ? "#d9322b"
          : isDanger
          ? "#c9422c"
          : "#1b2630";

      // Chấm nhỏ gần đầu
      ctx.fillStyle = borderCol;
      ctx.fillRect(cx - 8, by + bh + 10, 6, 6);
      ctx.fillStyle = dotCol;
      ctx.fillRect(cx - 6, by + bh + 12, 2, 2);
      // Chấm vừa
      ctx.fillStyle = borderCol;
      ctx.fillRect(cx - 4, by + bh + 2, 10, 8);
      ctx.fillStyle = dotCol;
      ctx.fillRect(cx - 2, by + bh + 4, 6, 4);

      // Khung mây Pixel Art bo bậc thang (không viền mờ)
      ctx.fillStyle = borderCol;
      ctx.fillRect(bx + 4, by - 2, bw - 8, bh + 4);
      ctx.fillRect(bx, by + 4, bw, bh - 8);
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      ctx.fillStyle = dotCol;
      ctx.fillRect(bx + 4, by, bw - 8, bh);
      ctx.fillRect(bx + 2, by + 4, bw - 4, bh - 8);

      // Viền bóng đáy nhẹ tạo độ nổi pixel
      ctx.fillStyle = fbKind === "approve" ? "#b8f2cc" : fbKind === "reject" ? "#f5c4c0" : "#dfd6be";
      ctx.fillRect(bx + 4, by + bh - 4, bw - 8, 4);

      // Biểu tượng hành động bên trái trong bong bóng
      this.drawThoughtIcon(ctx, iconKind, bx + 20, by + 17);

      // Ký hiệu bên phải: "?" (THINKING) | "✓" (Vuốt ve) | "✗" (Tát/Hủy)
      if (fbKind === "approve") {
        // Dấu tích xanh (✓) bằng khối pixel sắc nét
        const sx = bx + 40;
        const sy = by + 11;
        ctx.fillStyle = "#18a350";
        ctx.fillRect(sx, sy + 8, 4, 4);
        ctx.fillRect(sx + 4, sy + 12, 4, 4);
        ctx.fillRect(sx + 8, sy + 8, 4, 4);
        ctx.fillRect(sx + 12, sy + 4, 4, 4);
        ctx.fillRect(sx + 16, sy, 4, 4);
      } else if (fbKind === "reject") {
        // Dấu X đỏ (✗) bằng khối pixel sắc nét
        const sx = bx + 42;
        const sy = by + 10;
        ctx.fillStyle = "#db2c2c";
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(sx + i * 4, sy + i * 4, 4, 4);
          ctx.fillRect(sx + (3 - i) * 4, sy + i * 4, 4, 4);
        }
      } else {
        // Dấu "?" pixel art rõ nét
        const qx = bx + 44;
        const qy = by + 7;
        ctx.fillStyle = isDanger ? "#d9322b" : "#2265c9";
        ctx.fillRect(qx + 2, qy, 8, 3);
        ctx.fillRect(qx, qy + 3, 3, 3);
        ctx.fillRect(qx + 9, qy + 3, 3, 4);
        ctx.fillRect(qx + 5, qy + 7, 4, 3);
        ctx.fillRect(qx + 4, qy + 10, 4, 3);
        ctx.fillRect(qx + 4, qy + 15, 4, 4);

        // Thanh đếm ngược nhỏ ở đáy bong bóng để người chơi biết còn bao lâu để Vuốt ve / Tát
        if (this.thinking) {
          const ratio = Math.max(0, this.thinking.timer / Math.max(0.1, this.thinking.maxTime));
          const barW = bw - 16;
          ctx.fillStyle = "#222b33";
          ctx.fillRect(bx + 8, by + bh - 6, barW, 4);
          ctx.fillStyle = isDanger ? "#eb4c38" : "#3aa9e6";
          ctx.fillRect(bx + 8, by + bh - 6, Math.round(barW * ratio), 4);
        }
      }

      ctx.restore();
      return by - 8;
    }

    /** Vẽ Bong bóng Học phép bằng Quan sát (💡 + biểu tượng phép + "+34%" + thanh tiến độ) */
    renderSpellLearnBubble(ctx, anchorY) {
      const b = this.spellLearnBubble;
      if (!b) return anchorY;
      const bob = Math.round(Math.sin(this.animTime * 6) * 2);
      const bw = 114;
      const bh = 42;
      const bx = Math.round(this.x - bw / 2);
      const by = Math.round(anchorY - bh - 10 + bob);
      const isRain = b.spellKey === "rain";
      const accent = isRain ? "#7cf5ff" : "#ffe054";

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Khung thẻ Pixel Art tối màu viền sáng
      ctx.fillStyle = accent;
      ctx.fillRect(bx + 2, by - 2, bw - 4, bh + 4);
      ctx.fillRect(bx - 2, by + 2, bw + 4, bh - 4);
      ctx.fillStyle = "rgba(13, 21, 30, 0.94)";
      ctx.fillRect(bx, by, bw, bh);

      // Bóng đèn pixel 💡 bên trái + icon phép ở giữa
      this.drawThoughtIcon(ctx, "bulb", bx + 16, by + 15);
      this.drawThoughtIcon(ctx, b.spellKey, bx + 40, by + 15);

      // Chữ "+34%" hoặc "100% ★" bên phải
      ctx.font = '700 13px "JetBrains Mono", "Be Vietnam Pro", monospace';
      ctx.textAlign = "left";
      ctx.fillStyle = b.mastered ? "#72f09c" : accent;
      const txt = b.mastered ? "100% ★" : b.gained > 0 ? `+${b.gained}%` : `${b.pct}%`;
      ctx.fillText(txt, bx + 56, by + 20);

      // Thanh tiến độ học phép mini ở đáy bong bóng
      const barX = bx + 8;
      const barY = by + bh - 10;
      const barW = bw - 16;
      ctx.fillStyle = "#080f16";
      ctx.fillRect(barX, barY, barW, 6);
      ctx.fillStyle = b.mastered ? "#72f09c" : accent;
      ctx.fillRect(barX, barY, Math.round((barW * Math.min(100, b.pct)) / 100), 6);

      ctx.restore();
      return by - 8;
    }

    /**
     * Vẽ Vòng Trận Địa Thế Chiến Đấu & Khí Chất Hóa Hình Thiện / Ác (lớp hậu cảnh phía sau thân Sói).
     * Giúp người chơi nhận diện trực quan tức thì Sói đang hóa Thiện (Thánh Lang lam-vàng + hạt quang năng)
     * hay hóa Ác (Hỏa Lang đỏ-than + ngọn lửa & tàn tro) ngay cả khi thanh Thiện/Ác đã ẩn.
     */
    renderAlignmentAndStanceAura(ctx, anchorX, anchorY, visW, visH, biped, stance, evilBlend) {
      if (this.isStunned() || this.aiState === "SLEEPING") return;

      const cx = Math.round(anchorX);
      const cy = Math.round(anchorY);
      const t = this.animTime;
      const evil = evilBlend >= 0.5 || this.isEvil();
      const goodIntensity = Math.max(0, Math.min(1, (this.alignment - 16) / 64));
      const evilIntensity = Math.max(0, Math.min(1, (-this.alignment - 16) / 64));

      // 1. Vòng Trận Địa Thế Chiến Đấu dưới chân khi đang trong đợt quái (Combat Stance)
      if (stance > 0.04) {
        const ringRx = Math.max(30, Math.round(visW * (biped ? 0.5 : 0.52)));
        const ringRy = Math.max(11, Math.round(ringRx * 0.34));
        const strikeExpand = this.actionAnim && this.actionAnim.key === "wolf_attack_bite" ? 1.1 : 1.0;
        const rx = ringRx * strikeExpand;
        const ry = ringRy * strikeExpand;
        const primary = evil ? "#ff5c28" : "#7cf5ff";
        const secondary = evil ? "#ffbe55" : "#ffe694";

        ctx.save();
        ctx.translate(cx, cy + 2);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = stance * (0.34 + Math.sin(t * 5.2) * 0.08);
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = (evil ? 1 : -1) * t * 34;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 4 điểm định vị cổ ngữ xoay quanh vòng chiến đấu
        ctx.fillStyle = secondary;
        ctx.globalAlpha = stance * 0.72;
        for (let k = 0; k < 4; k++) {
          const a = t * (evil ? -1.4 : 1.2) + (Math.PI * 0.5) * k;
          const px = Math.cos(a) * rx;
          const py = Math.sin(a) * ry;
          ctx.fillRect(Math.round(px - 2), Math.round(py - 2), 4, 4);
        }
        ctx.restore();
      }

      // 2. Khí Chất Hóa Thiện (Thánh Lang): Hạt quang năng pixel viền tối nhẹ (bỏ radial lighter sau vai chống lóa trắng)
      if (goodIntensity > 0.12) {
        const gPow = Math.min(1, goodIntensity + stance * 0.25);

        ctx.save();
        ctx.globalCompositeOperation = "source-over";

        // Hạt quang năng bay nhẹ lên rõ nét trên nền cỏ ban ngày
        const moteCount = stance > 0.3 ? 5 : 3;
        for (let i = 0; i < moteCount; i++) {
          const cycle = (t * 0.65 + i * 0.23) % 1;
          const mx = Math.round(cx + Math.sin(t * 2.1 + i * 1.9) * visW * 0.36);
          const my = Math.round(cy - visH * 0.16 - cycle * visH * 0.86);
          const alpha = Math.min(0.65, (1 - cycle) * 0.65 * gPow);
          if (alpha <= 0.03) continue;
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = "rgba(10, 22, 34, 0.9)";
          ctx.fillRect(mx - 2, my - 2, 5, 5);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = i % 2 === 0 ? "#ffe896" : "#6ce6ff";
          ctx.fillRect(mx - 1, my - 1, 3, 3);
        }
        ctx.restore();
      }

      // 3. Khí Chất Hóa Ác (Hỏa Lang): Hắc khí nền + lưỡi lửa đỏ rực & tàn tro bốc cuộn sau lưng
      if (evilIntensity > 0.12) {
        const ePow = Math.min(1, evilIntensity + stance * 0.25);
        const bodyMidY = Math.round(cy - visH * (biped ? 0.56 : 0.48));
        const flameR = Math.round(visW * (biped ? 0.52 : 0.46) * (0.75 + ePow * 0.3));

        // Lớp bóng tối hắc hỏa mỏng phía sau giúp ngọn lửa đỏ cực nổi trên cỏ sáng
        ctx.save();
        ctx.fillStyle = `rgba(20, 6, 10, ${(0.24 * ePow).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(cx, bodyMidY, flameR * 0.86, visH * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        // Lưỡi lửa cuộn bốc quanh bờm/vai
        const plumeCount = stance > 0.3 ? 5 : 3;
        for (let k = 0; k < plumeCount; k++) {
          const spread = (k - (plumeCount - 1) / 2) / Math.max(1, (plumeCount - 1) / 2);
          const flicker = Math.sin(t * (7.5 + k * 1.3) + k * 2.1);
          const bx = cx + spread * visW * 0.34;
          const by = cy - visH * (0.28 + (1 - Math.abs(spread)) * 0.26);
          const fh = visH * (0.26 + ePow * 0.22 + flicker * 0.05);
          const fw = Math.max(5, visW * 0.09);

          ctx.fillStyle = k % 2 === 0 ? "#ff4e22" : "#ff9b38";
          ctx.globalAlpha = (0.34 + Math.abs(flicker) * 0.14) * ePow;
          ctx.beginPath();
          ctx.moveTo(bx - fw, by);
          ctx.quadraticCurveTo(bx - fw * 0.4 + flicker * 5, by - fh * 0.55, bx + flicker * 6, by - fh);
          ctx.quadraticCurveTo(bx + fw * 0.4 + flicker * 3, by - fh * 0.55, bx + fw, by);
          ctx.closePath();
          ctx.fill();
        }

        // Tàn lửa đỏ-vàng bay cuộn lên
        const emberCount = stance > 0.3 ? 6 : 4;
        for (let i = 0; i < emberCount; i++) {
          const cycle = (t * 0.95 + i * 0.19) % 1;
          const ex = cx + Math.sin(t * 3.8 + i * 2.3) * visW * 0.42;
          const ey = cy - visH * 0.12 - cycle * visH * 0.92;
          ctx.fillStyle = i % 3 === 0 ? "#ffe078" : "#ff5a26";
          ctx.globalAlpha = (1 - cycle) * 0.68 * ePow;
          ctx.fillRect(Math.round(ex - 1.5), Math.round(ey - 1.5), 3, 3);
        }
        ctx.restore();
      }
    }

    /**
     * Vẽ 4 Ấn Ký Trang Bị xoay quanh Sói Thần theo Quỹ Đạo Nghiêng 3D (có chiều sâu trước / sau).
     * - pass === "back": vẽ nửa sau quỹ đạo & các ấn ký có depth = sin(angle) < 0 (nằm sau lưng Sói)
     * - pass === "front": vẽ nửa trước quỹ đạo & các ấn ký có depth = sin(angle) >= 0 (nằm phía trước Sói)
     * Màu sắc hoàn toàn theo phẩm chất (Thường / Hiếm / Sử Thi / Thần Thoại).
     */
    renderOrbitingSigils(ctx, pass, anchorX, anchorY, visW, visH, biped, baseKey) {
      // Bước 2: Đã gỡ bỏ hệ thống Ấn Ký trang bị xoay 3D ARPG để giữ hình ảnh Sói Thần thuần khiết kiểu Black & White 2
      return;
    }

    _legacyRenderOrbitingSigilsUnused(ctx, pass, anchorX, anchorY, visW, visH, biped, baseKey) {
      if (!this.equipment || !this.equipment.equipped) return;
      const eq = this.equipment.equipped;
      const slots = ["armor", "crest", "claw", "collar"];
      const equippedList = [];
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (eq[slot]) equippedList.push({ slot, item: eq[slot], idx: i });
      }
      if (equippedList.length === 0) return;

      const rarMap = global.BW2.RARITIES || {};
      const isSleeping = this.aiState === "SLEEPING" || this.isStunned();
      const isActiveCombat =
        Boolean(this.actionAnim) || (this.aiState === "THINKING" && this.thinking && this.thinking.spellKey);

      const cx = Math.round(anchorX);
      const centerRatio = isSleeping ? (biped ? 0.44 : 0.38) : biped ? 0.56 : 0.48;
      const cy = Math.round(anchorY - visH * centerRatio);
      const rx = Math.max(30, visW * (biped ? 0.58 : 0.54));
      const ry = Math.max(11, rx * 0.34);
      const tilt = -0.22; // Quỹ đạo nghiêng 3D thanh thoát
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const orbitSpeed = isActiveCombat ? 2.15 : 1.2;
      const baseAngle = this.animTime * orbitSpeed;

      // 1. Vẽ vòng quỹ đạo mờ 3D (nửa sau khi pass === "back", nửa trước khi pass === "front")
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 1.4;
      const highestColor =
        equippedList.some((e) => e.item.rarity === "mythic")
          ? "#ffd764"
          : equippedList.some((e) => e.item.rarity === "epic")
          ? "#c97bff"
          : equippedList.some((e) => e.item.rarity === "rare")
          ? "#63c5ff"
          : "#dfe6ed";
      ctx.strokeStyle = highestColor;
      ctx.globalAlpha = pass === "back" ? 0.14 : 0.24;
      ctx.beginPath();
      if (pass === "back") {
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
      } else {
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Tính vị trí từng Ấn Ký trên quỹ đạo 3D, lọc theo pass và sắp xếp theo chiều sâu depth
      const renderQueue = [];
      for (const entry of equippedList) {
        const ang = baseAngle + entry.idx * (Math.PI * 0.5);
        const depth = Math.sin(ang); // -1 (xa nhất sau lưng) .. +1 (gần nhất phía trước)
        if (pass === "back" && depth >= 0) continue;
        if (pass === "front" && depth < 0) continue;

        const lx = Math.cos(ang) * rx;
        const ly = depth * ry;
        const px = cx + lx * cosT - ly * sinT;
        const py = cy + lx * sinT + ly * cosT + Math.sin(this.animTime * 3.0 + entry.idx * 1.7) * 2.2;

        // Vệt đuôi ngắn đi sau ấn ký trên quỹ đạo
        const trailAng = ang - 0.28;
        const tlx = Math.cos(trailAng) * rx;
        const tly = Math.sin(trailAng) * ry;
        const tx = cx + tlx * cosT - tly * sinT;
        const ty = cy + tlx * sinT + tly * cosT;

        renderQueue.push({
          slot: entry.slot,
          item: entry.item,
          px,
          py,
          tx,
          ty,
          depth,
        });
      }

      renderQueue.sort((a, b) => a.depth - b.depth);

      const baseSize = Math.max(7, Math.min(14, Math.round(visH * 0.068)));
      for (const node of renderQueue) {
        const rar = rarMap[node.item.rarity] || rarMap.common || { color: "#dfe6ed", border: "#8c9aa8" };
        const depthNorm = (node.depth + 1) * 0.5; // 0 (sau) -> 1 (trước)
        const perspScale = 0.72 + depthNorm * 0.44;
        const alpha = 0.56 + depthNorm * 0.44;
        const sz = baseSize * perspScale;

        // Vệt sáng quỹ đạo mảnh theo sau ấn ký
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rar.color;
        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = Math.max(1.5, sz * 0.22);
        ctx.beginPath();
        ctx.moveTo(node.tx, node.ty);
        ctx.lineTo(node.px, node.py);
        ctx.stroke();
        ctx.restore();

        this.drawSingleSigilGlyph(ctx, node.slot, node.item, node.px, node.py, sz, rar.color, alpha);
      }
    }

    /** Vẽ từng Ấn Ký hình học sắc nét riêng biệt cho 4 ô Trang Bị */
    drawSingleSigilGlyph(ctx, slot, item, x, y, sz, color, alpha) {
      const isMythic = item.rarity === "mythic";
      const isEpic = item.rarity === "epic";
      const pulse = 1 + Math.sin(this.animTime * 4.5 + x * 0.05) * 0.06;
      const r = sz * pulse;

      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.globalAlpha = alpha;

      // Nền đá tối giúp ấn ký luôn nổi bật cực rõ trên cả cỏ sáng lẫn biển xanh
      ctx.fillStyle = "rgba(9, 15, 22, 0.76)";
      ctx.beginPath();
      ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Vòng hào quang ngoài cho Sử Thi / Thần Thoại
      if (isMythic || isEpic) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha * (isMythic ? 0.65 : 0.42);
        ctx.lineWidth = isMythic ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r + (isMythic ? 4.5 : 3.2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(1.6, r * 0.19);
      ctx.lineJoin = "miter";

      if (slot === "armor") {
        // 🛡 ẤN GIÁP: Lục giác Hộ Mệnh + lõi khiên kim cương
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k - Math.PI / 2;
          const vx = Math.cos(a) * r;
          const vy = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -r * 0.56);
        ctx.lineTo(r * 0.46, 0);
        ctx.lineTo(0, r * 0.56);
        ctx.lineTo(-r * 0.46, 0);
        ctx.closePath();
        ctx.fill();
      } else if (slot === "crest") {
        // 🔮 THẦN ẤN: Bát giác Sao 8 cánh tự xoay chậm
        const rot = this.animTime * 1.4;
        const sq = r * 0.78;
        ctx.save();
        ctx.rotate(rot);
        ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.2, r * 0.14);
        ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2.2, r * 0.34), 0, Math.PI * 2);
        ctx.fill();
      } else if (slot === "claw") {
        // ⚔ ẤN TRẢO: Ấn Thoi Nanh Thần + 3 vết trảo phát sáng
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.05);
        ctx.lineTo(r * 0.78, 0);
        ctx.lineTo(0, r * 1.05);
        ctx.lineTo(-r * 0.78, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.4, r * 0.16);
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * r * 0.28 - r * 0.16, -r * 0.45);
          ctx.lineTo(k * r * 0.28 + r * 0.16, r * 0.45);
          ctx.stroke();
        }
      } else {
        // 💠 ẤN VÒNG: Vòng Sen đồng tâm + 4 hạt cổ ngữ xoay quanh
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
        ctx.fill();

        const beadRot = -this.animTime * 1.8;
        ctx.fillStyle = "#ffffff";
        for (let k = 0; k < 4; k++) {
          const a = beadRot + (Math.PI * 0.5) * k;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, Math.max(1.4, r * 0.18), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Lõi sáng trắng tinh khiết ở tâm + điểm sáng cường hóa (+level)
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
      ctx.restore();
    }
  }

  global.BW2 = global.BW2 || {};
  global.BW2.ACTION_LABELS = ACTION_LABELS;
  global.BW2.formatActionLabel = formatActionLabel;
  global.BW2.ISLAND_INTERACTIONS = ISLAND_INTERACTIONS;
  global.BW2.ISLAND_INTERACTION_KEYS = ISLAND_INTERACTION_KEYS;
  global.BW2.GROWTH_STAGES = GROWTH_STAGES;
  global.BW2.WORK_AURAS = WORK_AURAS;
  global.BW2.ARCHETYPES = ARCHETYPES;
  global.BW2.Creature = Creature;
})(window);

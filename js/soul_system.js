/**
 * js/soul_system.js
 * Hệ thống Cái Hồn Hòn Đảo:
 * - 8 Tình Huống Lưỡng Nan Vùng Xám (ẩn hoàn toàn nhãn Thiện/Ác, 3 lựa chọn trung tính)
 * - Hàng Đợi Hậu Quả Trễ (Delayed Echoes) trổ ra sau 1–2 đợt quái
 * - Nhịp Tim Làng (Village Pulse: Kính Yêu vs Khiếp Sợ) & lời thì thầm dân làng
 * - Ký Ức, Thói Quen Học Lỏm & Bản Sắc Sói Thần (Wolf Living Soul)
 * - Bộ phân nhịp 4 chặng giữa các đợt (Aftermath -> Living Calm -> Tension -> Combat)
 */
(function (global) {
  "use strict";

  global.BW2 = global.BW2 || {};

  const TRIBE_TRAITS = {
    agrarian: {
      id: "agrarian",
      name: "🌾 Bộ Tộc Nông Canh",
      desc: "Trọng mùa màng & lễ hội, hay thỉnh cầu cứu trợ và bảo vệ đất đai",
      preferredTags: ["nature", "economy"],
      bias: { kindness: 6, diligence: 6 },
    },
    maritime: {
      id: "maritime",
      name: "⚓ Bộ Tộc Hàng Hải",
      desc: "Ưa mạo hiểm giao thương, hay mang về cổ vật & câu chuyện tàu lạ",
      preferredTags: ["economy", "trust"],
      bias: { autonomy: 8, spirituality: 4 },
    },
    martial: {
      id: "martial",
      name: "⚔ Bộ Tộc Chiến Binh",
      desc: "Trọng danh dự & sức mạnh, hay đặt Sói trước thử thách chiến trận",
      preferredTags: ["war", "trust"],
      bias: { diligence: 8, kindness: -6 },
    },
    mystic: {
      id: "mystic",
      name: "🔮 Bộ Tộc Thần Bí",
      desc: "Tin vào điềm báo & linh khí, hay hỏi ý về cổ tự, đền thờ và tinh tú",
      preferredTags: ["mystic", "nature"],
      bias: { spirituality: 12, autonomy: 4 },
    },
    ironclad: {
      id: "ironclad",
      name: "🔥 Bộ Tộc Kỷ Luật Sắt",
      desc: "Thực dụng và nghiêm khắc, thường đưa ra lựa chọn đánh đổi sắc lạnh",
      preferredTags: ["war", "economy"],
      bias: { diligence: 10, kindness: -8 },
    },
  };

  const WOLF_TEMPERAMENTS = {
    guardian_cub: {
      id: "guardian_cub",
      name: "Ấu Lang Hiền Hòa",
      initShift: { kindness: +16, autonomy: -8 },
    },
    wild_cub: {
      id: "wild_cub",
      name: "Ấu Lang Hoang Dã",
      initShift: { autonomy: +16, diligence: -10 },
    },
    mystic_cub: {
      id: "mystic_cub",
      name: "Ấu Lang Linh Nhãn",
      initShift: { spirituality: +18, kindness: +4, autonomy: -6 },
    },
    fierce_cub: {
      id: "fierce_cub",
      name: "Ấu Lang Kiêu Hãnh",
      initShift: { diligence: +14, kindness: -12, spirituality: -4 },
    },
  };

  function rollNewIslandIdentity(rng = Math.random) {
    const rand = typeof rng === "function" ? rng : Math.random;
    const tribeKeys = Object.keys(TRIBE_TRAITS);
    const tempKeys = Object.keys(WOLF_TEMPERAMENTS);
    const tIdx = Math.min(tribeKeys.length - 1, Math.max(0, Math.floor(rand() * tribeKeys.length)));
    const wIdx = Math.min(tempKeys.length - 1, Math.max(0, Math.floor(rand() * tempKeys.length)));
    const tribeTrait = TRIBE_TRAITS[tribeKeys[tIdx]];
    const birthTemperament = WOLF_TEMPERAMENTS[tempKeys[wIdx]];
    const personalityShift = { kindness: 0, diligence: 0, autonomy: 0, spirituality: 0 };
    for (const src of [birthTemperament.initShift, tribeTrait.bias]) {
      if (!src) continue;
      for (const k of ["kindness", "diligence", "autonomy", "spirituality"]) {
        if (Number.isFinite(src[k])) personalityShift[k] += src[k];
      }
    }
    return {
      tribeTrait,
      birthTemperament,
      tribeTraitId: tribeTrait.id,
      birthTemperamentId: birthTemperament.id,
      personalityShift,
    };
  }

  const GREY_DILEMMAS = [
    {
      id: "shipwreck",
      tag: "trust",
      title: "⛵ THUYỀN NẠN NHÂN GIỮA BÃO",
      desc: "Một con thuyền vỡ bánh lái dạt lên bãi cát. Thủy thủ cầu xin lương thực, nhưng trên mạn gỗ có dấu sơn hải tặc đã bị cạo mờ.",
      choices: {
        compassionate: {
          title: "Mở kho cứu cả đoàn",
          tradeoff: "-15 Lúa · +2 Dân mới",
          hiddenAlignment: +11,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { kindness: +12, diligence: +4, autonomy: -4 },
          wolfMemory: "Thấy Ngài mở kho cứu kẻ lạ dạt bờ",
          wolfTone: "warm",
          storyOutcome: "Thủy thủ đoàn rơi lệ cúi đầu trước Đền Thờ và xin ở lại dựng nhà.",
          echo: {
            id: "echo_shipwreck_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🔨 DƯ ÂM THUYỀN NẠN NHÂN",
            desc: "Một thủy thủ năm xưa hóa ra là thợ rèn lão luyện, nay rèn tặng đảo 1 Thần Tích / +18★ Uy Danh & +16✦ Đức Tin!",
            effect: { diamonds: 16, lootRarity: "rare", devotion: +6 },
          },
        },
        pragmatic: {
          title: "Cứu người, giữ lại gỗ tàu",
          tradeoff: "-6 Lúa · +1 Dân · +22 Gỗ",
          hiddenAlignment: +2,
          devotionDelta: +3,
          dreadDelta: 0,
          traits: { diligence: +11, autonomy: -5 },
          wolfMemory: "Thấy Ngài xử lý vụ đắm tàu rất thực tế",
          wolfTone: "pragmatic",
          storyOutcome: "Đoàn người đồng ý đổi gỗ tàu lấy chỗ tá túc tạm qua cơn bão.",
          echo: {
            id: "echo_shipwreck_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🧭 BẢN ĐỒ LUỒNG CÁ CŨ",
            desc: "Người thủy thủ ở lại chỉ điểm bãi bồi trù phú: +20 Lúa & +12✦ Đức Tin!",
            effect: { grain: 20, diamonds: 12, devotion: +3 },
          },
        },
        ruthless: {
          title: "Trưng thu toàn bộ khoang hàng",
          tradeoff: "+45 Gỗ · +22 Đá · Ép lao dịch 22s",
          hiddenAlignment: -12,
          devotionDelta: -6,
          dreadDelta: +11,
          traits: { kindness: -12, autonomy: +8, spirituality: -4 },
          wolfMemory: "Thấy Ngài tịch thu sạch hàng của kẻ yếu thế",
          wolfTone: "fierce",
          storyOutcome: "Dân làng lặng lẽ khuân chiến lợi phẩm về kho dưới ánh nhìn e dè.",
          echo: {
            id: "echo_shipwreck_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "⚔ ĐỒNG BỌN TÌM ĐẾN TRẢ THÙ",
            desc: "2 tên cướp biển truy dấu khoang hàng cũ dạt vào bờ, nhưng mang theo +18✦ Đức Tin tiền chuộc!",
            effect: { spawnRaiders: 2, diamonds: 18, dread: +5 },
          },
        },
      },
    },
    {
      id: "ancient_shrine",
      tag: "mystic",
      title: "⛩ MẠCH CỔ NGỮ THỨC GIẤC",
      desc: "Khói lam bốc lên từ vết nứt đá cổ giữa đảo. Trưởng làng lo mạch đất bất ổn, còn Sói Thần đứng chăm chú lắng nghe tiếng rì rầm.",
      choices: {
        compassionate: {
          title: "Khấn lễ thanh tẩy mạch đất",
          tradeoff: "+50 Đức Tin · Hồi đầy HP đảo",
          hiddenAlignment: +11,
          devotionDelta: +10,
          dreadDelta: -5,
          traits: { spirituality: +12, kindness: +8, diligence: -4 },
          wolfMemory: "Cảm nhận ánh sáng ấm áp từ tế đàn cổ",
          wolfTone: "warm",
          storyOutcome: "Hương khói dịu mát lan khắp làng, mọi vết nứt trên nhà cửa dần lành lại.",
          echo: {
            id: "echo_shrine_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🏮 MẠCH ĐẤT KHỞI SẮC",
            desc: "Nơi thanh tẩy nở hoa sáng đêm: +25% tích lũy Lễ Hội & +25 Đức Tin!",
            effect: { mana: 25, festival: 25, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Dẫn một phần linh khí vào đền",
          tradeoff: "+28 Đức Tin · +2.5% Lớn",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { spirituality: +10, diligence: +4, autonomy: -4 },
          wolfMemory: "Cùng Ngài điều tiết dòng cổ ngữ thận trọng",
          wolfTone: "pragmatic",
          storyOutcome: "Dòng linh khí được chia đều giữa đền thờ và Sói Thần mà không gây chấn động.",
          echo: {
            id: "echo_shrine_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "✨ MẠCH LINH KHÍ ỔN ĐỊNH",
            desc: "Cổ ngữ tự điều hòa mang lại +24 Đức Tin & hồi 30% HP cho Sói Thần.",
            effect: { mana: 24, healWolfPct: 30 },
          },
        },
        ruthless: {
          title: "Rút cạn tà lực cổ đại",
          tradeoff: "+5% Lớn · +1 Rương Hiếm",
          hiddenAlignment: -13,
          devotionDelta: -5,
          dreadDelta: +12,
          traits: { spirituality: +11, kindness: -12, diligence: -4 },
          wolfMemory: "Uống dòng tà lực rực cháy từ vết nứt đá cổ",
          wolfTone: "fierce",
          storyOutcome: "Vết nứt tắt lịm thành tro xám khi luồng sức mạnh dữ dội tràn vào thân Sói.",
          echo: {
            id: "echo_shrine_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🌑 DƯ CHẤN CỔ NGỮ",
            desc: "Đất đá rung nhẹ làm hao -15 Đức Tin, nhưng bản năng Sói bùng lên +35% Linh Khí!",
            effect: { mana: -15, ultCharge: 35, dread: +4 },
          },
        },
      },
    },
    {
      id: "refugee_traders",
      tag: "economy",
      title: "🏺 THƯƠNG THUYỀN HÀNG LẬU",
      desc: "Một đoàn buôn đêm xin cập bến đổi cổ vật lấy lương thực. Người gác bờ nghi họ mang hàng cấm từ vùng biển hắc ám.",
      choices: {
        compassionate: {
          title: "Mở chợ công khai, bảo hộ họ",
          tradeoff: "+28 Đức Tin · +16★ Uy Danh · Dân hăng say 22s",
          hiddenAlignment: +10,
          devotionDelta: +8,
          dreadDelta: -3,
          traits: { kindness: +10, autonomy: +6, diligence: -4 },
          wolfMemory: "Thích không khí nhộn nhịp khi thương thuyền cập bến",
          wolfTone: "warm",
          storyOutcome: "Chợ đêm sáng đèn bên bờ cát, dân làng phấn khởi trao đổi sản vật.",
          echo: {
            id: "echo_traders_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🎁 THƯƠNG NHÂN QUAY LẠI",
            desc: "Đoàn buôn giữ chữ tín quay về biếu đảo +22✦ Đức Tin & +22 Lúa ngon!",
            effect: { diamonds: 22, grain: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Kiểm tra hàng, thu thuế vừa phải",
          tradeoff: "+18 Đức Tin · +30 Gỗ · +20 Đá",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
          traits: { diligence: +12, autonomy: -5 },
          wolfMemory: "Ngồi canh bên bến khi Ngài kiểm duyệt thương đoàn",
          wolfTone: "pragmatic",
          storyOutcome: "Thương đoàn nộp đủ phần thuế gỗ đá rồi rời bến trong trật tự.",
          echo: {
            id: "echo_traders_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "📦 TUYẾN BUÔN ỔN ĐỊNH",
            desc: "Kho cảng nhận thêm chuyến hàng định kỳ: +26 Gỗ & +22 Đá.",
            effect: { wood: 26, stone: 22 },
          },
        },
        ruthless: {
          title: "Tịch thu toàn bộ khoang hàng",
          tradeoff: "+55 Gỗ · +40 Đá · Ép lao dịch 22s",
          hiddenAlignment: -12,
          devotionDelta: -7,
          dreadDelta: +12,
          traits: { kindness: -12, diligence: +8, spirituality: -4 },
          wolfMemory: "Gầm vang khi Ngài tịch thu sạch thuyền buôn",
          wolfTone: "fierce",
          storyOutcome: "Đoàn buôn hoảng hốt nhổ neo tay trắng; dân làng thì thầm lo sợ.",
          echo: {
            id: "echo_traders_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "😒 LỜI ĐỒN LAN KHẮP LÀNG",
            desc: "Dân sợ cảnh bị trưng thu nên làm việc dè dặt (-8 Kính Yêu), nhưng thợ rèn giữ được +20% Nộ chiến khí.",
            effect: { devotion: -8, dread: +7, ultCharge: 20 },
          },
        },
      },
    },
    {
      id: "ocean_pearl",
      tag: "mystic",
      title: "🔮 VIÊN NGỌC HẢI THẦN RẠN NỨT",
      desc: "Thủy triều cuốn lên viên ngọc biển nứt nhẹ, tỏa ánh sáng kỳ dị khiến bầy chim biển bay tán loạn.",
      choices: {
        compassionate: {
          title: "Đặt ngọc lên bệ đền hộ đảo",
          tradeoff: "+42 Đức Tin · Khiên Sói 14s",
          hiddenAlignment: +11,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { spirituality: +12, kindness: +6, autonomy: -4 },
          wolfMemory: "Được ánh sáng ngọc biển bao bọc quanh thân",
          wolfTone: "warm",
          storyOutcome: "Ánh ngọc dịu xuống thành vầng hào quang che chở cả ngôi đền.",
          echo: {
            id: "echo_pearl_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🌊 THỦY TRIỀU BAN LỘC",
            desc: "Biển lặng dạt lên bãi cát 1 Thần Tích / +18★ Uy Danh lấp lánh sương muối!",
            effect: { lootRarity: "rare", devotion: +5 },
          },
        },
        pragmatic: {
          title: "Mài mảnh ngọc chia cho dân quân",
          tradeoff: "+28 Đức Tin · +12★ Uy Danh",
          hiddenAlignment: +2,
          devotionDelta: +4,
          dreadDelta: 0,
          traits: { diligence: +11, spirituality: +4, autonomy: -4 },
          wolfMemory: "Nhìn dân quân đeo mảnh ngọc sáng tập luyện",
          wolfTone: "pragmatic",
          storyOutcome: "Mỗi binh sĩ giữ một mảnh ngọc sáng để vững tay giáo trước đêm tối.",
          echo: {
            id: "echo_pearl_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🛡 DÂN QUÂN VỮNG TÂM",
            desc: "Khí thế bảo vệ đảo dâng cao: +22 Đức Tin & dân làm việc hứng khởi 18s.",
            effect: { mana: 22, cheerSeconds: 18 },
          },
        },
        ruthless: {
          title: "Ép Sói nuốt trọn lõi ngọc",
          tradeoff: "+40% Nộ · +4% Lớn",
          hiddenAlignment: -13,
          devotionDelta: -5,
          dreadDelta: +10,
          traits: { kindness: -12, autonomy: +8, spirituality: +4 },
          wolfMemory: "Cảm thấy sức nóng biển sâu cuộn trào trong lồng ngực",
          wolfTone: "fierce",
          storyOutcome: "Sói Thần tru dài rung chuyển mặt nước; sóng ngoài khơi lập tức cuộn đen.",
          echo: {
            id: "echo_pearl_ruthless",
            delayWaves: 1,
            kind: "twist",
            title: "🌊 SÓNG DỮ TRỖI DẬY",
            desc: "Luồng khí ngọc kéo 2 Hải Tặc trinh sát tới bờ, để lại +18✦ Đức Tin khi bị đánh bại!",
            effect: { spawnRaiders: 2, diamonds: 18, dread: +4 },
          },
        },
      },
    },
    {
      id: "harbor_fever",
      tag: "economy",
      title: "🌫 CƠN SỐT CẢNG CŨ",
      desc: "Vài ngư dân phát sốt sau đêm sương muối dày đặc. Kho lúa đang cần giữ lại cho mùa phòng thủ sắp tới.",
      choices: {
        compassionate: {
          title: "Chia lúa nấu cháo chữa tận tình",
          tradeoff: "-18 Lúa · Hồi đầy HP toàn dân",
          hiddenAlignment: +12,
          devotionDelta: +11,
          dreadDelta: -5,
          traits: { kindness: +13, diligence: +5, autonomy: -4 },
          wolfMemory: "Nằm canh bên mái nhà người bệnh suốt đêm",
          wolfTone: "warm",
          storyOutcome: "Khói bếp nghi ngút quanh đền; tiếng ho dần lắng xuống trước rạng đông.",
          echo: {
            id: "echo_fever_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "💚 NGƯ DÂN KHỎI BỆNH CẢM TẠ",
            desc: "Những người được cứu dâng lên +28 Đức Tin & +16✦ Đức Tin từ mẻ lưới đầu tiên!",
            effect: { mana: 28, diamonds: 16, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Cách ly bờ cát, phát phần vừa đủ",
          tradeoff: "-8 Lúa · Hồi nửa HP dân",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: +2,
          traits: { diligence: +11, autonomy: -5 },
          wolfMemory: "Giữ khoảng cách an toàn quanh khu lều cách ly",
          wolfTone: "pragmatic",
          storyOutcome: "Cơn sốt bị khoanh vùng gọn gàng, chỉ vài người thở dài vì khẩu phần ít ỏi.",
          echo: {
            id: "echo_fever_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🌾 DỊCH TAN SỚM",
            desc: "Cả làng trở lại nhịp cũ nhanh chóng, thu hoạch bù +20 Lúa.",
            effect: { grain: 20, devotion: +2 },
          },
        },
        ruthless: {
          title: "Buộc vẫn ra đồng gặt bù kho",
          tradeoff: "+36 Lúa · +24 Gỗ",
          hiddenAlignment: -13,
          devotionDelta: -10,
          dreadDelta: +14,
          traits: { kindness: -13, diligence: +10, autonomy: -4 },
          wolfMemory: "Thấy dân làng run rẩy gặt lúa dù đang mệt mỏi",
          wolfTone: "fierce",
          storyOutcome: "Kho lúa đầy ắp trong chốc lát, nhưng tiếng cười nói trong làng tắt lịm.",
          echo: {
            id: "echo_fever_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "🥀 DÂN LÀNG KIỆT SỨC",
            desc: "Sự oán thán dâng lên sau đợt cưỡng ép (-8 Kính Yêu · +8 Khiếp Sợ).",
            effect: { devotion: -8, dread: +8, mana: -12 },
          },
        },
      },
    },
    {
      id: "pirate_defector",
      tag: "war",
      title: "🗡 KẺ ĐÀO NGŨ XIN HÀNG",
      desc: "Một tên hải tặc bị thương bò lên bãi cát, hứa chỉ lộ đường đổ bộ của hạm đội nếu được tha mạng.",
      choices: {
        compassionate: {
          title: "Tha thứ & cho gia nhập làng",
          tradeoff: "-10 Lúa · +1 Dân mới",
          hiddenAlignment: +10,
          devotionDelta: +7,
          dreadDelta: -3,
          traits: { kindness: +12, autonomy: +4, diligence: -4 },
          wolfMemory: "Ngửi mùi thuốc súng trên người dân mới được tha thứ",
          wolfTone: "curious",
          storyOutcome: "Kẻ đào ngũ bẻ gãy đoản đao ném xuống cát, thề sẽ cày cuốc chuộc lỗi.",
          echo: {
            id: "echo_defector_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🗺 MẬT BÁO TỪ NGƯỜI CŨ",
            desc: "Hắn chỉ điểm kho giấu hàng của cướp biển: +28 Đức Tin & +20% Nộ Sói!",
            effect: { mana: 28, ultCharge: 20, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Lấy tin tình báo rồi trục xuất",
          tradeoff: "+28 Đức Tin · +18 Đá",
          hiddenAlignment: -1,
          devotionDelta: +2,
          dreadDelta: +3,
          traits: { diligence: +10, autonomy: +4, kindness: -4 },
          wolfMemory: "Áp giải kẻ lạ rời khỏi bãi cát trong im lặng",
          wolfTone: "pragmatic",
          storyOutcome: "Bạn giữ được bí mật của hạm đội mà không để kẻ đáng ngờ ở lại trong làng.",
          echo: {
            id: "echo_defector_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "⛏ MỎ ĐÁ BÍ MẬT",
            desc: "Theo bản đồ thu được, thợ mỏ khai thác thêm +28 Đá & +12✦ Đức Tin.",
            effect: { stone: 28, diamonds: 12 },
          },
        },
        ruthless: {
          title: "Xử thị uy ngay trước bờ biển",
          tradeoff: "+35% Linh Khí · +30 Gỗ · Ép lao dịch 22s",
          hiddenAlignment: -14,
          devotionDelta: -8,
          dreadDelta: +14,
          traits: { kindness: -13, autonomy: +8, spirituality: -4 },
          wolfMemory: "Chứng kiến cơn thịnh nộ lạnh lùng trên bãi cát",
          wolfTone: "fierce",
          storyOutcome: "Không một ai dám ngước nhìn bờ biển khi tiếng sấm rền vang dằn mặt kẻ thù.",
          echo: {
            id: "echo_defector_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🔥 UY QUYỀN RÙNG RỢN",
            desc: "Dân làng thêm e sợ (+6 Khiếp Sợ), nhưng Sói Thần sục sôi chiến ý (+25% Nộ)!",
            effect: { dread: +6, ultCharge: 25 },
          },
        },
      },
    },
    {
      id: "sea_egg",
      tag: "nature",
      title: "🥚 TRỨNG HẢI QUÁI TRÊN BỜ CÁT",
      desc: "Lũ trẻ nhặt được quả trứng phát sáng đỏ ấm bên ghềnh đá. Sói Thần khịt mũi tỏ vẻ vừa cảnh giác vừa thích thú.",
      choices: {
        compassionate: {
          title: "Trả trứng về biển sâu",
          tradeoff: "+36 Đức Tin · +12% Lễ Hội",
          hiddenAlignment: +10,
          devotionDelta: +8,
          dreadDelta: -4,
          traits: { spirituality: +10, kindness: +8, diligence: -4 },
          wolfMemory: "Tiếc nuối nhìn quả trứng sáng trôi xa theo sóng",
          wolfTone: "curious",
          storyOutcome: "Con sóng lớn nhẹ nhàng đón quả trứng chìm xuống lòng đại dương yên ả.",
          echo: {
            id: "echo_egg_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🐚 MÓN QUÀ TỪ ĐÁY BIỂN",
            desc: "Sáng sớm bãi cát lấp lánh +22✦ Đức Tin san hô ngọc do thủy triều đưa vào!",
            effect: { diamonds: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Giao thợ nghiên cứu vỏ trứng",
          tradeoff: "+28 Đá · +18 Đức Tin",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
          traits: { diligence: +11, autonomy: -4 },
          wolfMemory: "Ngồi xem thợ làng gõ thử lớp vỏ cứng lạ thường",
          wolfTone: "pragmatic",
          storyOutcome: "Lớp vỏ khoáng chất kỳ lạ trở thành vật liệu gia cố quý giá cho xưởng rèn.",
          echo: {
            id: "echo_egg_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🏛 GIA CỐ ĐỀN THỜ",
            desc: "Bột vỏ biển giúp tường đền bền chắc hơn: +70 HP Đền & +16 Đức Tin.",
            effect: { altarHeal: 70, mana: 16 },
          },
        },
        ruthless: {
          title: "Cho Sói nuốt sống tăng bản năng",
          tradeoff: "+4.5% Lớn · +25% Nộ",
          hiddenAlignment: -12,
          devotionDelta: -5,
          dreadDelta: +11,
          traits: { kindness: -12, autonomy: +10, diligence: -5 },
          wolfMemory: "Nhớ hương vị nồng cháy của quả trứng biển lạ",
          wolfTone: "fierce",
          storyOutcome: "Đôi mắt Sói Thần lóe sáng rực rỡ sau bữa ăn kỳ dị bên bờ đá.",
          echo: {
            id: "echo_egg_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "⚡ HUYẾT MẠCH DẬY SÓNG",
            desc: "Bản năng dã thú bộc phát giúp Sói hồi +35% HP, nhưng lũ trẻ sợ hãi (+5 Khiếp Sợ).",
            effect: { healWolfPct: 35, dread: +5 },
          },
        },
      },
    },
    {
      id: "cursed_ledger",
      tag: "trust",
      title: "📜 HẦM VÀNG DƯỚI MỘ CỔ",
      desc: "Thợ mỏ đào trúng kho vàng cũ cạnh bia đá tiền nhân. Dân làng chia rẽ giữa việc lấp lại giữ sự tôn nghiêm hay khai quật phục vụ phòng thủ.",
      choices: {
        compassionate: {
          title: "Lập bia tưởng niệm, lấp hầm lại",
          tradeoff: "+45 Đức Tin · +20% Lễ Hội",
          hiddenAlignment: +11,
          devotionDelta: +10,
          dreadDelta: -5,
          traits: { spirituality: +10, kindness: +10, autonomy: -4 },
          wolfMemory: "Cúi đầu lặng im cùng dân làng trước bia đá cổ",
          wolfTone: "warm",
          storyOutcome: "Trưởng làng xúc động thắp hương; cả đảo ngập trong cảm giác an yên sâu lắng.",
          echo: {
            id: "echo_ledger_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🕯 LÒNG DÂN VỮNG NHƯ BÀN THẠCH",
            desc: "Dân tự nguyện quyên góp +18✦ Đức Tin & +10 Kính Yêu để xây dựng đảo!",
            effect: { diamonds: 18, devotion: +10 },
          },
        },
        pragmatic: {
          title: "Chỉ lấy dụng cụ rèn, giữ nguyên mộ",
          tradeoff: "+35 Đá · +30 Gỗ",
          hiddenAlignment: +1,
          devotionDelta: +3,
          dreadDelta: +1,
          traits: { diligence: +11, autonomy: -4 },
          wolfMemory: "Thấy Ngài tôn trọng ranh giới giữa sống và chết",
          wolfTone: "pragmatic",
          storyOutcome: "Cả phe bảo thủ lẫn thợ rèn đều gật đầu chấp thuận cách giải quyết dung hòa.",
          echo: {
            id: "echo_ledger_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "⚒ DỤNG CỤ CỔ HỮU DỤNG",
            desc: "Thợ làng chế tác mượt tay hơn: +14✦ Đức Tin & tăng tốc lao động 18s.",
            effect: { diamonds: 14, cheerSeconds: 18 },
          },
        },
        ruthless: {
          title: "Khai quật sạch kho báu ngay đêm nay",
          tradeoff: "+45 Gỗ · +35 Đá · Ép lao dịch 24s",
          hiddenAlignment: -13,
          devotionDelta: -9,
          dreadDelta: +13,
          traits: { kindness: -12, diligence: +8, spirituality: -5 },
          wolfMemory: "Nghe tiếng cuốc xẻng vang lạnh giữa đêm khuya",
          wolfTone: "fierce",
          storyOutcome: "Kim cương chất đầy hòm, nhưng sương lạnh kéo về khiến dân không dám ra đường đêm.",
          echo: {
            id: "echo_ledger_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "👻 ÁM ẢNH ĐÊM KHUYA",
            desc: "Dân làng bất an nhắc lại chuyện mộ cổ (-14 Đức Tin · +7 Khiếp Sợ).",
            effect: { mana: -14, dread: +7 },
          },
        },
      },
    },
    {
      id: "eclipse_omen",
      tag: "mystic",
      title: "🌑 NHẬT THỰC PHỦ BÓNG ĐỀN THỜ",
      desc: "Bầu trời bỗng tối sầm giữa trưa, vòng sáng đen bao quanh mặt trời ngay trên đỉnh Đền Thờ. Dân làng quỳ sụp chờ chỉ dẫn.",
      choices: {
        compassionate: {
          title: "Cùng dân cầu nguyện dưới ánh nhật thực",
          tradeoff: "+48 Đức Tin · +18% Lễ Hội",
          hiddenAlignment: +11,
          devotionDelta: +10,
          dreadDelta: -5,
          traits: { spirituality: +13, kindness: +8, diligence: -4 },
          wolfMemory: "Ngồi lặng bên đền lắng nghe lời cầu nguyện giữa nhật thực",
          wolfTone: "warm",
          storyOutcome: "Ánh vàng rực trở lại cùng tiếng chuông đền vang vọng khắp bờ biển.",
          echo: {
            id: "echo_eclipse_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "☀️ QUANG MINH ĐÁP LỄ",
            desc: "Bình minh sau nhật thực ban +30 Đức Tin & hồi 30% HP cho Sói Thần!",
            effect: { mana: 30, healWolfPct: 30, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Giữ dân bình tĩnh quan sát thiên tượng",
          tradeoff: "+26 Đức Tin · +24 Đá",
          hiddenAlignment: +1,
          devotionDelta: +3,
          dreadDelta: 0,
          traits: { autonomy: +10, spirituality: +5, diligence: -4 },
          wolfMemory: "Ngẩng đầu nhìn thẳng vào vòng nhật thực không chớp mắt",
          wolfTone: "pragmatic",
          storyOutcome: "Cả làng học cách giữ bình tĩnh trước điềm lạ thay vì hoảng loạn.",
          echo: {
            id: "echo_eclipse_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🔭 CHIÊM TINH SÁNG RÕ",
            desc: "Dân làng vững tâm làm việc: +18✦ Đức Tin & hăng say 20s.",
            effect: { diamonds: 18, cheerSeconds: 20 },
          },
        },
        ruthless: {
          title: "Cử hành tế lễ hắc ám hấp thụ nhật thực",
          tradeoff: "+42% Nộ · +4% Lớn",
          hiddenAlignment: -13,
          devotionDelta: -8,
          dreadDelta: +13,
          traits: { spirituality: +10, kindness: -12, diligence: -4 },
          wolfMemory: "Uống luồng bóng tối đặc quánh từ đỉnh đền giữa nhật thực",
          wolfTone: "fierce",
          storyOutcome: "Khí đen xoáy quanh thân Sói; ngọn đuốc trong làng đồng loạt chập chờn.",
          echo: {
            id: "echo_eclipse_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🌑 DƯ ÂM NHẬT THỰC",
            desc: "Bóng tối để lại nỗi bất an (-12 Đức Tin) nhưng tiếp thêm +35% Linh Khí cho Sói!",
            effect: { mana: -12, ultCharge: 35, dread: +5 },
          },
        },
      },
    },
    {
      id: "captured_scout",
      tag: "war",
      title: "⚔ BẮT SỐNG TRINH SÁT HẢI TẶC",
      desc: "Dân quân bắt được một tên trinh sát lén đo độ cao tường gỗ. Hắn run rẩy xin đổi sơ đồ hạm đội lấy mạng sống.",
      choices: {
        compassionate: {
          title: "Tha mạng đổi tin rồi thả đi",
          tradeoff: "+34 Đức Tin · +14★ Uy Danh",
          hiddenAlignment: +10,
          devotionDelta: +7,
          dreadDelta: -4,
          traits: { kindness: +12, autonomy: +4, diligence: -4 },
          wolfMemory: "Nhìn tên trinh sát rơi lệ khi được thả ra bờ cát",
          wolfTone: "warm",
          storyOutcome: "Hắn để lại bản đồ bãi đá ngầm rồi chèo thuyền nhỏ biến mất ngoài sương.",
          echo: {
            id: "echo_scout_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🧭 CẢNH BÁO TỪ XA",
            desc: "Tên trinh sát cũ âm thầm đốt lửa báo hiệu giúp đảo thu thêm +20✦ Đức Tin & +20 Đức Tin!",
            effect: { diamonds: 20, mana: 20, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Giam giữ bắt lao động sửa đền",
          tradeoff: "+34 Gỗ · +28 Đá",
          hiddenAlignment: -1,
          devotionDelta: +2,
          dreadDelta: +3,
          traits: { diligence: +12, autonomy: -5 },
          wolfMemory: "Canh chừng kẻ bị giam khuân đá dưới nắng gắt",
          wolfTone: "pragmatic",
          storyOutcome: "Tường kho và bệ đền được gia cố chắc chắn hơn hẳn trước sóng gió.",
          echo: {
            id: "echo_scout_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🧱 TƯỜNG THÀNH KIÊN CỐ",
            desc: "Công trình tu bổ phát huy tác dụng: hồi +80 HP Đền Thờ & +18 Đá.",
            effect: { altarHeal: 80, stone: 18 },
          },
        },
        ruthless: {
          title: "Xử tử thị uy ngay mũi đá biển",
          tradeoff: "+35% Linh Khí · +24 Đá · Ép lao dịch 22s",
          hiddenAlignment: -14,
          devotionDelta: -8,
          dreadDelta: +14,
          traits: { kindness: -13, diligence: +8, spirituality: -4 },
          wolfMemory: "Gầm rống trước cơn trừng phạt lạnh lùng ngoài mũi đá",
          wolfTone: "fierce",
          storyOutcome: "Cả bờ biển lặng ngắt; dân quân siết chặt giáo còn dân làng cúi mặt tránh nhìn.",
          echo: {
            id: "echo_scout_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "⚔ ĐỘI BÁO THÙ ĐỔ BỘ",
            desc: "2 tên hải tặc tìm xác đồng bọn dạt bờ, nhưng mang theo rương +22✦ Đức Tin!",
            effect: { spawnRaiders: 2, diamonds: 22, dread: +5 },
          },
        },
      },
    },
    {
      id: "starving_hermit",
      tag: "mystic",
      title: "🧙 ẨN SĨ LẠ MẶT GẦN KỲ QUAN",
      desc: "Một lão ẩn sĩ rách rưới mang túi cổ tự xin trú nhờ cạnh khu Kỳ Quan để chép lại tinh đồ cổ.",
      choices: {
        compassionate: {
          title: "Đón vào làng dạy chữ & cổ ngữ",
          tradeoff: "-12 Lúa · +38 Đức Tin · +1 Dân",
          hiddenAlignment: +11,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { spirituality: +12, kindness: +8, autonomy: -4 },
          wolfMemory: "Ngồi nghe lão ẩn sĩ đọc cổ ngữ dưới bóng cây",
          wolfTone: "warm",
          storyOutcome: "Lũ trẻ quây quần quanh lão ẩn sĩ nghe kể chuyện những vị thần thuở sơ khai.",
          echo: {
            id: "echo_hermit_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "📜 CỔ TỰ THẤT TRUYỀN",
            desc: "Ẩn sĩ trao tặng 1 Thần Tích / +18★ Uy Danh & +26 Đức Tin trước khi tiếp tục du hành!",
            effect: { lootRarity: "rare", mana: 26, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Cho dựng lều ở rìa rừng yên tĩnh",
          tradeoff: "+22 Đức Tin · +18 Gỗ",
          hiddenAlignment: +2,
          devotionDelta: +3,
          dreadDelta: 0,
          traits: { autonomy: +11, spirituality: +6, diligence: -4 },
          wolfMemory: "Thỉnh thoảng ghé rìa rừng ngắm ẩn sĩ vẽ vòng sao",
          wolfTone: "curious",
          storyOutcome: "Lão ẩn sĩ không làm phiền ai, chỉ lặng lẽ để lại vài bó thảo mộc đầu làng.",
          echo: {
            id: "echo_hermit_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🌿 THẢO MỘC RÌA RỪNG",
            desc: "Bó thuốc của ẩn sĩ giúp Sói hồi +35% HP & +14✦ Đức Tin tinh thể rừng.",
            effect: { healWolfPct: 35, diamonds: 14 },
          },
        },
        ruthless: {
          title: "Đuổi thẳng để giữ bí mật hòn đảo",
          tradeoff: "+34 Đá · +24 Gỗ · Ép lao dịch 22s",
          hiddenAlignment: -11,
          devotionDelta: -6,
          dreadDelta: +10,
          traits: { diligence: +10, kindness: -10, spirituality: -6 },
          wolfMemory: "Gầm đuổi bóng lưng cô độc của lão ẩn sĩ ra mép nước",
          wolfTone: "fierce",
          storyOutcome: "Lão lặng lẽ bỏ lại túi đá quý rồi chống gậy rời đảo trong màn sương.",
          echo: {
            id: "echo_hermit_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "🌫 LỜI NHẮC ĐỂ LẠI",
            desc: "Vài dân làng áy náy vì đuổi người hiền (-6 Kính Yêu · +5 Khiếp Sợ).",
            effect: { devotion: -6, dread: +5, ultCharge: 20 },
          },
        },
      },
    },
    {
      id: "whale_stranding",
      tag: "nature",
      title: "🐋 CÁ VOI CỔ ĐẠI MẮC CẠN",
      desc: "Một con cá voi khổng lồ mang hoa văn cổ trên lưng mắc cạn trên bãi cát trắng khi triều rút đột ngột.",
      choices: {
        compassionate: {
          title: "Hợp sức cả làng đẩy cá voi ra khơi",
          tradeoff: "-10 Lúa · +44 Đức Tin · +18% Lễ Hội",
          hiddenAlignment: +12,
          devotionDelta: +11,
          dreadDelta: -5,
          traits: { kindness: +13, spirituality: +6, diligence: -3 },
          wolfMemory: "Lội nước cùng dân làng đẩy sinh vật khổng lồ trở về đại dương",
          wolfTone: "warm",
          storyOutcome: "Cá voi phun cột nước cầu vồng tạ ơn trước khi lặn sâu xuống biển xanh.",
          echo: {
            id: "echo_whale_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🌊 BẦY CÁ THEO ĐÀN",
            desc: "Đại dương đáp lễ bằng mẻ lưới đầy ắp: +35 Lúa & +22✦ Đức Tin ngọc biển!",
            effect: { grain: 35, diamonds: 22, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Đào rãnh giữ ẩm, chờ triều tự cứu",
          tradeoff: "+28 Lúa · +18 Đức Tin",
          hiddenAlignment: +2,
          devotionDelta: +3,
          dreadDelta: 0,
          traits: { autonomy: +11, diligence: +4, kindness: -2 },
          wolfMemory: "Ngồi canh bên con cá voi chờ con nước lớn dần lên",
          wolfTone: "pragmatic",
          storyOutcome: "Đến tối thủy triều dâng cao, cá voi tự vẫy đuôi rời đi để lại vài mảnh hổ phách.",
          echo: {
            id: "echo_whale_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🐚 HỔ PHÁCH BỜ CÁT",
            desc: "Long diên hương dạt vào bờ giúp đảo thu thêm +18✦ Đức Tin & +18 Đức Tin.",
            effect: { diamonds: 18, mana: 18 },
          },
        },
        ruthless: {
          title: "Mổ lấy thịt & xương cổ làm giáp",
          tradeoff: "+55 Lúa · +3% Lớn · Ép lao dịch 22s",
          hiddenAlignment: -14,
          devotionDelta: -9,
          dreadDelta: +13,
          traits: { kindness: -13, autonomy: +8, spirituality: -6 },
          wolfMemory: "Ngửi mùi máu mặn chát tràn dọc bãi cát trắng",
          wolfTone: "fierce",
          storyOutcome: "Kho thực phẩm đầy ắp cả mùa, nhưng mặt biển ngoài khơi trở nên xám ngắt.",
          echo: {
            id: "echo_whale_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🌊 CƠN GIẬN BIỂN SÂU",
            desc: "Sóng lớn kéo 2 Hải Tặc theo mùi máu vào bờ (+18✦ Đức Tin chiến lợi phẩm).",
            effect: { spawnRaiders: 2, diamonds: 18, dread: +6 },
          },
        },
      },
    },
    {
      id: "sunken_idol",
      tag: "mystic",
      title: "🗿 TƯỢNG THẦN VỠ DƯỚI ĐÁY BIỂN",
      desc: "Ngư dân kéo lưới vướng phải nửa pho tượng cổ phủ san hô tỏa ra hơi ấm kỳ lạ.",
      choices: {
        compassionate: {
          title: "Đặt trang trọng lên bệ thờ tại Đền",
          tradeoff: "+46 Đức Tin · Hồi +90 HP Đền",
          hiddenAlignment: +10,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { spirituality: +13, kindness: +6, autonomy: -4 },
          wolfMemory: "Cúi đầu trước pho tượng biển cổ phát sáng ấm áp",
          wolfTone: "warm",
          storyOutcome: "Pho tượng hòa nhịp cùng Đền Thờ, tỏa mùi trầm biển dịu nhẹ khắp làng.",
          echo: {
            id: "echo_idol_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "✨ TƯỢNG CỔ PHÁT QUANG",
            desc: "Linh khí từ pho tượng ban +30 Đức Tin & +20% Lễ Hội!",
            effect: { mana: 30, festival: 20, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Cất vào kho để thợ nghiên cứu cấu trúc",
          tradeoff: "+36 Đá · +18 Đức Tin",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { diligence: +11, spirituality: +4, autonomy: -4 },
          wolfMemory: "Quan sát thợ đá chép lại hoa văn trên tượng vỡ",
          wolfTone: "pragmatic",
          storyOutcome: "Thợ làng học được kỹ thuật ghép đá chống sóng từ pho tượng ngàn năm.",
          echo: {
            id: "echo_idol_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🏛 KỸ THUẬT GHÉP ĐÁ CỔ",
            desc: "Tường đền chắc chắn hơn: +26 Đá & hồi +70 HP Đền.",
            effect: { stone: 26, altarHeal: 70 },
          },
        },
        ruthless: {
          title: "Nấu chảy lõi tượng lấy linh thạch",
          tradeoff: "+42 Đá · +28% Linh Khí · Ép lao dịch 22s",
          hiddenAlignment: -12,
          devotionDelta: -7,
          dreadDelta: +11,
          traits: { kindness: -10, diligence: +8, spirituality: -8 },
          wolfMemory: "Thấy pho tượng cổ tan chảy trong lò lửa rực đỏ",
          wolfTone: "fierce",
          storyOutcome: "Lò rèn thu được khối linh thạch rực sáng giữa tiếng xì xào lo âu của bô lão.",
          echo: {
            id: "echo_idol_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "⚡ LỜI NGUYỀN TƯỢNG VỠ",
            desc: "Gió biển rít quanh đền (-14 Đức Tin), nhưng vũ khí rèn từ tượng tăng +28% Linh Khí Sói!",
            effect: { mana: -14, ultCharge: 28, dread: +5 },
          },
        },
      },
    },
    {
      id: "grain_hoarder",
      tag: "economy",
      title: "🌾 TRƯỞNG KHO GIẤU LÚA DỰ PHÒNG",
      desc: "Dân phát hiện trưởng kho âm thầm giấu riêng hai chục bao lúa tốt, ông ta biện minh là phòng khi mất mùa đông tới.",
      choices: {
        compassionate: {
          title: "Khuyên ông tự nguyện chia sẻ cho làng",
          tradeoff: "+24 Lúa · Dân hăng say 20s",
          hiddenAlignment: +10,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { kindness: +12, diligence: +4, autonomy: -4 },
          wolfMemory: "Thấy trưởng kho rưng rưng mở cửa kho chia lúa cho mọi nhà",
          wolfTone: "warm",
          storyOutcome: "Trưởng kho cúi đầu nhận lỗi và tự nguyện lập sổ chia lương minh bạch.",
          echo: {
            id: "echo_hoarder_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🌾 MÙA MÀNG ĐOÀN KẾT",
            desc: "Nhờ sổ kho minh bạch, cả làng thu thêm +30 Lúa & +14✦ Đức Tin!",
            effect: { grain: 30, diamonds: 14, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Tịch thu phần dư, chia đều cho kho chung",
          tradeoff: "+34 Lúa · +18 Gỗ",
          hiddenAlignment: 0,
          devotionDelta: +3,
          dreadDelta: +2,
          traits: { diligence: +12, autonomy: -5 },
          wolfMemory: "Đứng giữ trật tự khi dân chia lại từng bao lúa công bằng",
          wolfTone: "pragmatic",
          storyOutcome: "Mọi người nhận đủ khẩu phần mà không gây xáo trộn trong làng.",
          echo: {
            id: "echo_hoarder_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "📦 KHO BÃI QUY CỦ",
            desc: "Lương thực bảo quản tốt hơn: +24 Lúa & +16 Gỗ.",
            effect: { grain: 24, wood: 16 },
          },
        },
        ruthless: {
          title: "Phạt nặng sung công toàn bộ tài sản làm gương",
          tradeoff: "+52 Lúa · Ép lao dịch 22s",
          hiddenAlignment: -12,
          devotionDelta: -8,
          dreadDelta: +12,
          traits: { kindness: -12, diligence: +10, autonomy: -4 },
          wolfMemory: "Nhìn dân làng im phăng phắc trước hình phạt sắt đá",
          wolfTone: "fierce",
          storyOutcome: "Không ai dám gian lận nữa, nhưng ánh mắt dân nhìn về Đền đầy dè chừng.",
          echo: {
            id: "echo_hoarder_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "🥀 NỖI SỢ KỶ LUẬT SẮT",
            desc: "Dân sợ mắc lỗi nên rụt rè (-7 Kính Yêu · +6 Khiếp Sợ), nhưng nộp đủ +18 Lúa.",
            effect: { devotion: -7, dread: +6, grain: 18 },
          },
        },
      },
    },
    {
      id: "wild_wolf_pack",
      tag: "nature",
      title: "🐺 TIẾNG HÚ ĐÀN SÓI HOANG",
      desc: "Một đàn sói hoang từ đảo lân cận bơi qua ghềnh đá cất tiếng hú gọi Sói Thần về với tự do núi rừng.",
      choices: {
        compassionate: {
          title: "Cho Sói đáp lời thân thiện, chia ít cá",
          tradeoff: "-10 Lúa · +20% Nộ · +3% Lớn",
          hiddenAlignment: +9,
          devotionDelta: +6,
          dreadDelta: -3,
          traits: { kindness: +10, autonomy: +8, diligence: -5 },
          wolfMemory: "Hú hòa vang cùng đồng loại hoang dã dưới ánh trăng",
          wolfTone: "warm",
          storyOutcome: "Đàn sói hoang vẫy đuôi kính trọng Sói Thần rồi rút về bên kia ghềnh đá.",
          echo: {
            id: "echo_pack_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🐾 MÓN QUÀ CỦA BẦY HOANG",
            desc: "Sáng hôm sau đàn sói để lại bên rừng +24 Gỗ & +18✦ Đức Tin tinh thể hoang dã!",
            effect: { wood: 24, diamonds: 18, healWolfPct: 25 },
          },
        },
        pragmatic: {
          title: "Giữ khoảng cách, để Sói tự quyết thái độ",
          tradeoff: "+22 Đức Tin · +2.5% Lớn",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { autonomy: +13, diligence: -5 },
          wolfMemory: "Tự mình đứng trên mỏm đá đối diện tiếng gọi tự do",
          wolfTone: "curious",
          storyOutcome: "Sói Thần nhìn đàn hoang hồi lâu rồi tự nguyện quay về bên ngôi làng.",
          echo: {
            id: "echo_pack_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "💨 BẢN NĂNG SẮC BÉN",
            desc: "Sự tự chủ giúp Sói hồi +30% HP & tăng +22% Nộ sẵn sàng chiến đấu.",
            effect: { healWolfPct: 30, ultCharge: 22 },
          },
        },
        ruthless: {
          title: "Gầm rống đánh đuổi khẳng định lãnh thổ",
          tradeoff: "+40% Nộ · +4% Lớn",
          hiddenAlignment: -12,
          devotionDelta: -4,
          dreadDelta: +10,
          traits: { kindness: -12, autonomy: +10, spirituality: -4 },
          wolfMemory: "Đánh bật cả đàn sói hoang để khẳng định ngôi đầu đàn độc tôn",
          wolfTone: "fierce",
          storyOutcome: "Tiếng gầm vang dội khiến cả đàn sói hoang cụp đuôi tháo chạy khỏi ghềnh đá.",
          echo: {
            id: "echo_pack_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🔥 BẢN LĨNH ĐẦU ĐÀN",
            desc: "Khí thế độc tôn tiếp cho Sói +35% Linh Khí, nhưng dân làng rùng mình (+5 Khiếp Sợ).",
            effect: { ultCharge: 35, dread: +5 },
          },
        },
      },
    },
    {
      id: "mercenary_ship",
      tag: "war",
      title: "🏴 TÀU ĐÁNH THUÊ BÁN VŨ KHÍ",
      desc: "Một chiến thuyền lính đánh thuê cập bến đề nghị bán hòm vũ khí thép đổi lấy nửa kho lương thực của đảo.",
      choices: {
        compassionate: {
          title: "Từ chối mua bán binh khí, giữ hòa khí đảo",
          tradeoff: "+40 Đức Tin · +16% Lễ Hội",
          hiddenAlignment: +10,
          devotionDelta: +9,
          dreadDelta: -5,
          traits: { kindness: +11, spirituality: +6, diligence: -4 },
          wolfMemory: "Thấy Ngài khước từ chiến tranh để giữ bình yên cho dân",
          wolfTone: "warm",
          storyOutcome: "Thuyền đánh thuê nhún vai nhổ neo; dân làng thở phào giữ trọn kho lúa.",
          echo: {
            id: "echo_merc_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🕊 LÀNG YÊN BÌNH HƯNG THỊNH",
            desc: "Không bị gánh nặng binh đao, dân thu thêm +26 Lúa & +24 Đức Tin!",
            effect: { grain: 26, mana: 24, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Đổi một ít lúa lấy khí giới phòng thân",
          tradeoff: "-14 Lúa · +32 Đá · +20 Gỗ",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
          traits: { diligence: +12, autonomy: -4 },
          wolfMemory: "Ngửi mùi thép mới rèn bên bến tàu đánh thuê",
          wolfTone: "pragmatic",
          storyOutcome: "Dân quân nhận thêm giáo thép mới tinh trong cuộc giao dịch sòng phẳng.",
          echo: {
            id: "echo_merc_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🛡 KHÍ GIỚI PHÁT HUY",
            desc: "Thợ rèn tận dụng thép tốt chế tác thêm +16✦ Đức Tin & cổ vũ dân quân 18s.",
            effect: { diamonds: 16, cheerSeconds: 18 },
          },
        },
        ruthless: {
          title: "Tập kích cưỡng đoạt toàn bộ khoang vũ khí",
          tradeoff: "+35 Đá · +35% Linh Khí · Ép lao dịch 24s",
          hiddenAlignment: -14,
          devotionDelta: -8,
          dreadDelta: +14,
          traits: { kindness: -13, diligence: +6, autonomy: +6 },
          wolfMemory: "Lao lên boong tàu đánh thuê cướp sạch hòm thép giữa tiếng hò hét",
          wolfTone: "fierce",
          storyOutcome: "Kho vũ khí rơi trọn vào tay đảo, nhưng bến cảng nồng mùi khói lửa.",
          echo: {
            id: "echo_merc_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "⚔ LÍNH ĐÁNH THUÊ TRẢ ĐŨA",
            desc: "2 tay đánh thuê quay lại đòi nợ nhưng rơi ra +24✦ Đức Tin khi bị hạ!",
            effect: { spawnRaiders: 2, diamonds: 24, dread: +6 },
          },
        },
      },
    },
    {
      id: "stolen_relic",
      tag: "trust",
      title: "🪔 ĐỨA TRẺ LÀM VỠ ĐÈN THỜ CỔ",
      desc: "Trong lúc chạy chơi gần Đền, một em nhỏ lỡ tay làm rơi vỡ chiếc đèn đồng cổ. Cả gia đình em sợ hãi quỳ xin tha tội.",
      choices: {
        compassionate: {
          title: "Tha thứ và ân cần dạy dỗ em nhỏ",
          tradeoff: "+38 Đức Tin · Dân hăng say 22s",
          hiddenAlignment: +12,
          devotionDelta: +11,
          dreadDelta: -5,
          traits: { kindness: +14, autonomy: -4, diligence: -3 },
          wolfMemory: "Khẽ dụi đầu an ủi đứa trẻ đang khóc trước bậc đền",
          wolfTone: "warm",
          storyOutcome: "Em nhỏ lau nước mắt hứa sẽ chăm quét sân đền mỗi sáng; cả làng rưng rưng cảm phục.",
          echo: {
            id: "echo_relic_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🪔 CHIẾC ĐÈN MỚI TỪ LÒNG BIẾT ƠN",
            desc: "Cha mẹ em nhỏ rèn tặng chiếc đèn mới đẹp hơn xưa: +20✦ Đức Tin & +24 Đức Tin!",
            effect: { diamonds: 20, mana: 24, devotion: +7 },
          },
        },
        pragmatic: {
          title: "Yêu cầu gia đình đền công sửa đền",
          tradeoff: "+26 Gỗ · +22 Đá",
          hiddenAlignment: +1,
          devotionDelta: +3,
          dreadDelta: +1,
          traits: { diligence: +12, autonomy: -5 },
          wolfMemory: "Thấy Ngài giữ phép tắc công bằng mà không tàn nhẫn",
          wolfTone: "pragmatic",
          storyOutcome: "Gia đình vui vẻ nhận việc tu bổ hàng rào đền suốt tuần để chuộc lỗi.",
          echo: {
            id: "echo_relic_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🔨 SÂN ĐỀN KHANG TRANG",
            desc: "Công trình quanh đền được sửa đẹp: hồi +65 HP Đền & +16 Đức Tin.",
            effect: { altarHeal: 65, mana: 16 },
          },
        },
        ruthless: {
          title: "Phạt nặng cả nhà để giữ nghiêm phép đền",
          tradeoff: "+30 Lúa · +26 Đá · Ép lao dịch 22s",
          hiddenAlignment: -13,
          devotionDelta: -10,
          dreadDelta: +13,
          traits: { kindness: -13, diligence: +10, spirituality: -4 },
          wolfMemory: "Nghe tiếng khóc nghẹn của lũ trẻ bị cấm lại gần bậc đền",
          wolfTone: "fierce",
          storyOutcome: "Lũ trẻ từ đó không dám bén mảng tới sân đền nữa; phép tắc trở nên lạnh lẽo.",
          echo: {
            id: "echo_relic_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "😔 SÂN ĐỀN VẮNG TIẾNG CƯỜI",
            desc: "Dân làng thêm e sợ mỗi khi bước qua đền (-8 Kính Yêu · +7 Khiếp Sợ).",
            effect: { devotion: -8, dread: +7 },
          },
        },
      },
    },
    {
      id: "comet_shard",
      tag: "mystic",
      title: "☄ MẢNH SAO BĂNG RƠI XUỐNG MỎ ĐÁ",
      desc: "Một mảnh thiên thạch xanh biếc rơi xuống Khu Mỏ Đông, phát ra xung linh khí khiến đá xung quanh rung nhẹ.",
      choices: {
        compassionate: {
          title: "Phong ấn mảnh sao bảo vệ thợ mỏ",
          tradeoff: "+46 Đức Tin · Khiên Sói 14s",
          hiddenAlignment: +10,
          devotionDelta: +9,
          dreadDelta: -4,
          traits: { spirituality: +11, kindness: +9, autonomy: -4 },
          wolfMemory: "Cảm nhận vòng phong ấn dịu mát khóa chặt luồng nhiệt sao băng",
          wolfTone: "warm",
          storyOutcome: "Ánh sáng chói lòa dịu thành ngọn đèn xanh ấm soi sáng cả khu mỏ đêm.",
          echo: {
            id: "echo_comet_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "✨ TINH THỂ SAO BĂNG ÔN HÒA",
            desc: "Sau khi ổn định, khu mỏ kết tinh 1 Thần Tích / +18★ Uy Danh & +24 Đá!",
            effect: { lootRarity: "rare", stone: 24, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Để Sói tự tiếp cận hấp thụ thử linh khí",
          tradeoff: "+3.5% Lớn · +28% Linh Khí",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
          traits: { spirituality: +12, autonomy: +8, diligence: -5 },
          wolfMemory: "Chạm mũi vào mảnh sao băng mát lạnh tỏa tia sáng xanh",
          wolfTone: "curious",
          storyOutcome: "Lông Sói lóe ánh sao nhè nhẹ khi hấp thụ luồng năng lượng ngoài trời.",
          echo: {
            id: "echo_comet_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🌠 TINH LỰC DƯ BA",
            desc: "Mạch sao trong người Sói phát tác: hồi +35% HP & +24 Đức Tin!",
            effect: { healWolfPct: 35, mana: 24 },
          },
        },
        ruthless: {
          title: "Ép thợ mỏ khai thác tối đa ngay lập tức",
          tradeoff: "+55 Đá · +25% Nộ · Ép lao dịch 22s",
          hiddenAlignment: -13,
          devotionDelta: -9,
          dreadDelta: +13,
          traits: { diligence: +11, kindness: -12, spirituality: -4 },
          wolfMemory: "Thấy thợ mỏ cắn răng đục mảnh sao nóng rực giữa khói bụi",
          wolfTone: "fierce",
          storyOutcome: "Đá quý chất đầy xe đẩy, nhưng vài thợ mỏ bỏng tay rên rỉ suốt đêm.",
          echo: {
            id: "echo_comet_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "🔥 DƯ CHẤN KHU MỎ",
            desc: "Thợ mỏ bất bình vì bị ép quá sức (-7 Kính Yêu · +7 Khiếp Sợ), nhưng giữ lại +18✦ Đức Tin.",
            effect: { devotion: -7, dread: +7, diamonds: 18 },
          },
        },
      },
    },
    {
      id: "wildfire_dry_season",
      tag: "nature",
      title: "🔥 CHÁY RỪNG MÙA HANH",
      desc: "Nắng gắt làm rìa rừng Tây bốc khói nghi ngút! Ngài sẽ cứu lấy cánh rừng hay lợi dụng tro bụi để mở rộng đất canh tác?",
      choices: {
        compassionate: {
          title: "☁ Ban Mưa dập lửa & giữ trọn rừng xanh",
          tradeoff: "-15 Đức Tin · +30 Gỗ · +18★ Uy Danh · +6 Kính Yêu",
          hiddenAlignment: +9,
          devotionDelta: +6,
          dreadDelta: -3,
          traits: { kindness: +8, spirituality: +6 },
          storyOutcome: "Cơn mưa thần kịp thời dập tắt đám cháy — dân làng cảm phục lòng nhân từ của Ngài!",
          wolfMemory: "Ngài đã gọi mưa cứu cánh rừng phía Tây khỏi ngọn lửa mùa hanh.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "🌿 RỪNG NON HỒI SINH",
            desc: "Cánh rừng được cứu nảy mầm rực rỡ, mang về +35 Gỗ & +24✦ Đức Tin!",
            effect: { wood: 35, mana: 24, devotion: +4 },
          },
        },
        pragmatic: {
          title: "🪓 Đốn ranh cản lửa — thu gom gỗ cháy xém",
          tradeoff: "+42 Gỗ · Không tốn Đức Tin · +2 Cần Mẫn",
          hiddenAlignment: 0,
          devotionDelta: +1,
          dreadDelta: 0,
          traits: { diligence: +7, autonomy: +3 },
          storyOutcome: "Thợ rừng nhanh trí dựng đường băng cản lửa và thu về một mẻ gỗ lớn.",
          wolfMemory: "Dân làng tự tay chặn đám cháy rừng bằng kỷ luật vững vàng.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 1,
            kind: "boon",
            title: "🪵 GỖ KHÔ DỰ TRỮ",
            desc: "Gỗ thu hồi phơi khô rất bền, giúp thợ mộc làm việc hăng say 20s & +22 Gỗ!",
            effect: { wood: 22, cheerSeconds: 20 },
          },
        },
        ruthless: {
          title: "🔥 Để lửa đốt quang & ép dân khai hoang gấp",
          tradeoff: "+55 Lúa · +35 Gỗ · -6 Kính Yêu · +7 Khiếp Sợ",
          hiddenAlignment: -10,
          devotionDelta: -6,
          dreadDelta: +7,
          traits: { kindness: -8, diligence: +5 },
          storyOutcome: "Tro bụi hóa thành đất mới màu mỡ tức thì, nhưng dân làng rùng mình trước sự lạnh lùng của Ngài.",
          wolfMemory: "Ngài để ngọn lửa quét qua cánh rừng để ép dân mở rộng ruộng đồng.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🌋 MÙA MÀNG TRO BỤI",
            desc: "Đất tro cho thu hoạch +40 Lúa nhưng lòng dân vẫn âm ỉ nỗi sợ.",
            effect: { grain: 40, dread: +4, devotion: -3 },
          },
        },
      },
    },
    {
      id: "merchant_caravel_port",
      tag: "economy",
      title: "⛵ THƯƠNG THUYỀN CẬP CẢNG",
      desc: "Một đoàn thương thuyền phương xa cập bờ mang theo lụa là, đá quý và tri thức biển cả. Bộ tộc chờ Thánh Chỉ của Ngài!",
      choices: {
        compassionate: {
          title: "🏮 Mở tiệc hiếu khách & giao thương công bằng",
          tradeoff: "+38✦ Đức Tin · +22★ Uy Danh · +5 Kính Yêu",
          hiddenAlignment: +7,
          devotionDelta: +5,
          dreadDelta: -2,
          traits: { kindness: +6, spirituality: +5 },
          storyOutcome: "Tiếng lành về hòn đảo mến khách lan xa khắp đại dương!",
          wolfMemory: "Đoàn thương thuyền rời đi trong lời ca tụng lòng hiếu khách của Đảo Thần Thoại.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "⛵ THƯƠNG HỘI KẾT GIAO",
            desc: "Thương thuyền quay lại biếu đảo +35 Đá & +28✦ Đức Tin!",
            effect: { stone: 35, mana: 28, devotion: +4 },
          },
        },
        pragmatic: {
          title: "⚖ Thu thuế cảng vừa phải & trao đổi vật liệu",
          tradeoff: "+35 Đá · +30 Gỗ · +15✦ Đức Tin",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: 0,
          traits: { diligence: +6, autonomy: +4 },
          storyOutcome: "Hai bên trao đổi sòng phẳng — kho vật liệu của đảo đầy ắp!",
          wolfMemory: "Phiên chợ cảng diễn ra công bằng và trật tự.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 1,
            kind: "boon",
            title: "📦 HÀNG HÓA DỒI DÀO",
            desc: "Đoàn buôn gửi thêm +30 Gỗ & +25 Lúa làm quà giữ mối!",
            effect: { wood: 30, grain: 25 },
          },
        },
        ruthless: {
          title: "⛓ Tịch thu toàn bộ kho hàng trên tàu!",
          tradeoff: "+60 Gỗ · +50 Đá · -7 Kính Yêu · +8 Khiếp Sợ",
          hiddenAlignment: -11,
          devotionDelta: -7,
          dreadDelta: +8,
          traits: { kindness: -10, autonomy: +4 },
          storyOutcome: "Đoàn thương nhân hoảng loạn nhổ neo tháo chạy, bỏ lại đầy ắp vật tư trên bãi cát!",
          wolfMemory: "Ngài ra lệnh cướp sạch hàng hóa của đoàn thương thuyền cập cảng.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "⛈ LỜI NGUYỀN THƯƠNG NHÂN",
            desc: "Tin đồn về hòn đảo tàn bạo lan ra khiến lòng dân bất an (-4 Kính Yêu) nhưng kho vẫn dư +25 Đá.",
            effect: { stone: 25, dread: +5, devotion: -4 },
          },
        },
      },
    },
    {
      id: "mild_village_fever",
      tag: "trust",
      title: "🤒 CƠN SỐT RỪNG TRONG LÀNG",
      desc: "Sương lạnh giao mùa khiến nhiều dân làng lên cơn sốt nhẹ, công việc đình trệ. Ngài sẽ che chở hay thúc ép họ vượt qua?",
      choices: {
        compassionate: {
          title: "🛡 Ban Đức Tin chữa lành & cho làng nghỉ ngơi",
          tradeoff: "-20 Đức Tin · +8 Kính Yêu · +25★ Uy Danh",
          hiddenAlignment: +10,
          devotionDelta: +8,
          dreadDelta: -4,
          traits: { kindness: +9, spirituality: +7 },
          storyOutcome: "Ánh sáng ấm áp xua tan cơn sốt — cả bộ tộc quỳ lạy dâng lời tạ ơn!",
          wolfMemory: "Ngài đã dùng Thần Lực chữa lành cơn sốt cho toàn bộ dân làng.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "✨ SỨC SỐNG TRÀN TRỀ",
            desc: "Dân làng khỏe mạnh hân hoan dâng +35✦ Đức Tin & làm việc hăng say 22s!",
            effect: { mana: 35, cheerSeconds: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "🌿 Chia thảo dược & luân phiên ca làm việc",
          tradeoff: "-15 Lúa · +20✦ Đức Tin · +3 Kính Yêu",
          hiddenAlignment: +2,
          devotionDelta: +3,
          dreadDelta: 0,
          traits: { diligence: +6, kindness: +3 },
          storyOutcome: "Nhờ sắp xếp hợp lý, cơn sốt qua nhanh mà nhịp sống đảo không bị đứt đoạn.",
          wolfMemory: "Bộ tộc bình tĩnh vượt qua cơn sốt nhờ thảo dược và sự đoàn kết.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 1,
            kind: "boon",
            title: "🍵 THẢO DƯỢC CỔ TRUYỀN",
            desc: "Dân làng tích lũy kinh nghiệm giữ sức khỏe: +20✦ Đức Tin & +15 Lễ Hội!",
            effect: { mana: 20, festival: 15 },
          },
        },
        ruthless: {
          title: "🔥 Cô lập kẻ yếu — ép người khỏe tăng ca gấp đôi!",
          tradeoff: "+40 Gỗ · +30 Đá · -7 Kính Yêu · +8 Khiếp Sợ",
          hiddenAlignment: -10,
          devotionDelta: -7,
          dreadDelta: +8,
          traits: { kindness: -9, diligence: +6 },
          storyOutcome: "Sản lượng tăng vọt trong sự im lặng nặng nề của ngôi làng.",
          wolfMemory: "Ngài lạnh lùng cô lập người ốm và ép dân khỏe tăng ca không nghỉ.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🌑 BÓNG ĐÈ LÒNG DÂN",
            desc: "Dân làng vẫn e sợ uy quyền khắc nghiệt (+5 Khiếp Sợ) nhưng tích thêm +25 Lúa.",
            effect: { grain: 25, dread: +5, devotion: -3 },
          },
        },
      },
    },
  ];

  function createDefaultVillagePulse() {
    return { devotion: 55, dread: 15 };
  }

  function normalizeVillagePulse(raw) {
    const base = createDefaultVillagePulse();
    if (!raw || typeof raw !== "object") return base;
    const devotion = Number.isFinite(raw.devotion) ? Math.max(0, Math.min(100, Math.round(raw.devotion))) : base.devotion;
    const dread = Number.isFinite(raw.dread) ? Math.max(0, Math.min(100, Math.round(raw.dread))) : base.dread;
    return { devotion, dread };
  }

  function shiftVillagePulse(pulse, devDelta, dreadDelta, doctrine = null) {
    const p = normalizeVillagePulse(pulse);
    const dreadRiskMult =
      doctrine && Number.isFinite(doctrine.dreadRiskMult) ? doctrine.dreadRiskMult : 1.0;
    const effDreadDelta = dreadDelta > 0 ? Math.round(dreadDelta * dreadRiskMult) : Math.round(dreadDelta);
    p.devotion = Math.max(0, Math.min(100, Math.round(p.devotion + (Number(devDelta) || 0))));
    p.dread = Math.max(0, Math.min(100, Math.round(p.dread + effDreadDelta)));
    return p;
  }

  function computeVillagePulseState(pulse, opts = {}) {
    const p = normalizeVillagePulse(pulse);
    const festivalActive = Boolean(opts && opts.festivalActive);
    let moodId = "harmonious";
    let label = "Bình Ổn";
    let color = "#c8dce6";
    let workRateMult = 1.0;
    let faithRateMult = 1.0;
    let hint = "Dân làng sinh hoạt yên ổn, tin tưởng vào trật tự hiện tại.";

    if (p.dread >= 65) {
      moodId = "dreadful";
      label = festivalActive ? "Khiếp Sợ (Dịu Lễ Hội)" : "Khiếp Sợ";
      color = "#ff8566";
      workRateMult = festivalActive ? 1.0 : 0.86;
      faithRateMult = festivalActive ? 0.96 : 0.82;
      hint = festivalActive
        ? "Lễ hội tạm thời xoa dịu nỗi sợ hãi đang dâng cao trong làng."
        : "Nỗi sợ quá cao khiến dân dễ hoảng loạn (-14% hiệu suất). Mở Lễ Hội hoặc vỗ về để ổn định!";
    } else if (p.devotion >= 68 && p.dread < 45) {
      moodId = "devoted";
      label = "Kính Yêu";
      color = "#8ef7c8";
      workRateMult = 1.08;
      faithRateMult = 1.14;
      hint = "Dân làng hết lòng tin yêu (+8% năng suất · +14% Đức Tin tự nhiên).";
    } else if (p.dread >= 42 || p.devotion < 35) {
      moodId = "uneasy";
      label = "Căng Thẳng";
      color = "#ffd07a";
      workRateMult = 0.95;
      faithRateMult = 0.94;
      hint = "Dân bắt đầu thì thầm lo âu trước các quyết định cứng rắn gần đây.";
    }

    return {
      devotion: p.devotion,
      dread: p.dread,
      moodId,
      label,
      color,
      workRateMult,
      faithRateMult,
      hint,
    };
  }

  function evaluateWolfQuirk(creature) {
    const p = (creature && creature.personality) || {
      kindness: 50,
      diligence: 50,
      autonomy: 50,
      spirituality: 50,
    };
    const obs = (creature && creature.observedActs) || { nurture: 0, wrath: 0, pet: 0, slap: 0 };
    const align = Number(creature && creature.alignment) || 0;

    const gentleScore = (p.kindness - 50) * 1.1 + (obs.nurture + obs.pet) * 3.5 + (align > 15 ? 10 : 0);
    const fierceScore = (50 - p.kindness) * 1.1 + (obs.wrath + obs.slap) * 3.5 + (align < -15 ? 12 : 0);
    const tricksterScore = (p.autonomy - 50) * 1.35 + (50 - p.diligence) * 0.45;
    const mysticScore = (p.spirituality - 50) * 1.3 + (obs.nurture * 1.5);

    const best = [
      {
        id: "gentle_guardian",
        name: "Hộ Vệ Dịu Dàng",
        icon: "🕊",
        desc: "Thích quấn quýt và lặng lẽ canh giấc cho dân làng.",
        score: gentleScore,
      },
      {
        id: "iron_hunter",
        name: "Kẻ Săn Uy Quyền",
        icon: "🔥",
        desc: "Học theo sự cứng rắn, thường gầm gừ tuần tra sát bờ biển.",
        score: fierceScore,
      },
      {
        id: "curious_trickster",
        name: "Lãng Khách Tinh Nghịch",
        icon: "🐾",
        desc: "Tự do và tò mò, hay tự lục tìm báu vật nhỏ ven cát.",
        score: tricksterScore,
      },
      {
        id: "mystic_seeker",
        name: "Tín Đồ Cổ Ngữ",
        icon: "✦",
        desc: "Say mê phép thuật và thường lắng nghe hơi thở của đền thờ.",
        score: mysticScore,
      },
    ].sort((a, b) => b.score - a.score)[0];

    if (!best || best.score < 8) {
      return {
        id: "watchful_companion",
        name: "Bạn Đồng Hành Tĩnh Lặng",
        icon: "🐺",
        desc: "Đang âm thầm quan sát từng cử chỉ của Bàn Tay Thần để định hình bản sắc.",
      };
    }
    return best;
  }

  function recordWolfMemory(creature, text, tone = "pragmatic", wave = 0, calendar = "") {
    if (!creature || !text) return [];
    if (!Array.isArray(creature.wolfMemories)) creature.wolfMemories = [];
    const clean = String(text).trim();
    if (!clean) return creature.wolfMemories;
    const calStr =
      typeof calendar === "string" && calendar.trim()
        ? calendar.trim()
        : typeof creature._calendarLabel === "string"
        ? creature._calendarLabel.trim()
        : "";
    if (creature.wolfMemories[0] && creature.wolfMemories[0].text === clean) {
      creature.wolfMemories[0].wave = Math.max(0, Math.floor(Number(wave) || 0));
      if (calStr) creature.wolfMemories[0].calendar = calStr;
      return creature.wolfMemories;
    }
    creature.wolfMemories.unshift({
      text: clean,
      tone: tone || "pragmatic",
      wave: Math.max(0, Math.floor(Number(wave) || 0)),
      calendar: calStr,
    });
    if (creature.wolfMemories.length > 5) creature.wolfMemories.length = 5;
    return creature.wolfMemories;
  }

  function recordObservedAct(creature, category) {
    if (!creature) return null;
    if (!creature.observedActs || typeof creature.observedActs !== "object") {
      creature.observedActs = { nurture: 0, wrath: 0, pet: 0, slap: 0 };
    }
    if (category === "nurture" || category === "wrath" || category === "pet" || category === "slap") {
      creature.observedActs[category] = Math.min(999, Math.max(0, Math.floor(Number(creature.observedActs[category]) || 0)) + 1);
    }
    return creature.observedActs;
  }

  function buildWolfSoulThought(creature, pulseState) {
    const quirk = evaluateWolfQuirk(creature);
    const mem = creature && Array.isArray(creature.wolfMemories) && creature.wolfMemories[0] ? creature.wolfMemories[0] : null;
    const moodId = pulseState ? pulseState.moodId : "harmonious";

    if (mem && Math.random() < 0.55) {
      return `“${mem.text}...” (${quirk.name})`;
    }
    if (moodId === "dreadful") {
      return quirk.id === "iron_hunter"
        ? "Dân làng cúi đầu khi ta đi qua — uy quyền đang bao trùm đảo."
        : "Sao dân làng cứ tránh ánh mắt ta vậy... họ đang sợ điều gì sao?";
    }
    if (moodId === "devoted") {
      return quirk.id === "gentle_guardian"
        ? "Tiếng hát quanh đền thật ấm áp, ta sẽ bảo vệ từng mái nhà!"
        : "Cả hòn đảo tin tưởng Ngài — ta cũng thấy tràn đầy sinh lực.";
    }
    if (quirk.id === "curious_trickster") {
      return "Ngoài bãi cát hình như vừa có thứ gì lấp lánh trôi dạt vào...";
    }
    if (quirk.id === "mystic_seeker") {
      return "Gió biển mang theo nhịp cổ ngữ — ta muốn học thêm phép thuật mới.";
    }
    if (quirk.id === "iron_hunter") {
      return "Ta ngửi thấy mùi thuyền cướp ngoài chân trời... cứ để chúng tới!";
    }
    return "Ta đang quan sát cách Ngài dẫn dắt hòn đảo này...";
  }

  function pickGreyDilemma(lastId = null, forceId = null, opts = {}) {
    if (forceId) {
      const exact = GREY_DILEMMAS.find((d) => d.id === forceId);
      if (exact) return exact;
      const followExact = buildFateFollowupDilemma(forceId, opts && opts.fateChoices ? opts.fateChoices : {});
      if (followExact) return followExact;
    }
    const rand = opts && typeof opts.rng === "function" ? opts.rng : Math.random;
    const seenArr = opts && Array.isArray(opts.seenIds) ? opts.seenIds : [];
    const seenSet = new Set(seenArr);

    if (opts && opts.fateChoices && typeof opts.fateChoices === "object") {
      const waveNow = Math.max(0, Math.floor(Number(opts.wave) || 0));
      const mutCount = Math.max(0, Math.floor(Number(opts.wildMutationsCount) || 0));
      const eligibleFollowups = FATE_FOLLOWUP_DILEMMAS.filter((fd) => {
        if (!fd || seenSet.has(fd.id) || opts.fateChoices[fd.id] || fd.id === lastId) return false;
        if (waveNow < (fd.minWave || 3)) return false;
        if (fd.requiresDilemma) return Boolean(opts.fateChoices[fd.requiresDilemma]);
        if (fd.requiresWildOrDilemma) return mutCount >= 1 || Boolean(opts.fateChoices[fd.requiresWildOrDilemma]);
        return false;
      });
      if (eligibleFollowups.length > 0 && (opts.preferFollowup || rand() < 0.42)) {
        const pickedFd = eligibleFollowups[Math.min(eligibleFollowups.length - 1, Math.floor(rand() * eligibleFollowups.length))];
        return buildFateFollowupDilemma(pickedFd.id, opts.fateChoices);
      }
    }

    let pool = GREY_DILEMMAS.filter((d) => !seenSet.has(d.id));
    if (pool.length === 0) {
      // Đã đi hết toàn bộ 18 tình huống trong ván -> mở lại vòng mới (tránh lặp ngay tình huống vừa xong)
      pool = GREY_DILEMMAS.filter((d) => d.id !== lastId);
    } else if (pool.length > 1 && lastId) {
      const noRepeatLast = pool.filter((d) => d.id !== lastId);
      if (noRepeatLast.length > 0) pool = noRepeatLast;
    }
    const list = pool.length > 0 ? pool : GREY_DILEMMAS;

    const traitObj =
      opts && typeof opts.tribeTraitId === "string" && TRIBE_TRAITS[opts.tribeTraitId]
        ? TRIBE_TRAITS[opts.tribeTraitId]
        : null;
    const prefTags = traitObj && Array.isArray(traitObj.preferredTags) ? traitObj.preferredTags : [];

    if (prefTags.length === 0) {
      return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    }

    const weights = list.map((d) => (d.tag && prefTags.includes(d.tag) ? 2.2 : 1.0));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let roll = rand() * totalWeight;
    for (let i = 0; i < list.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function buildDefaultOmenHint(kind, branch, source) {
    if (source === "god_mercy") return "Hơi ấm từ Bàn Tay Ngài vẫn còn đọng lại trên những mái nhà...";
    if (source === "god_wrath") return "Bầu trời quanh đảo vẫn còn nặng mùi sấm sét và ánh mắt lo âu...";
    if (source === "dilemma_silence" || source === "petition_ignored") {
      return "Sự im lặng vừa qua đang để lại những lời thì thầm bất an trong làng...";
    }
    if (source === "decree_allow" || source === "decree_forbid" || source === "decree_free") {
      return "Thánh Chỉ vừa khắc đang âm thầm định hình thói quen mới của Sói Thần...";
    }
    if (kind === "blessing" || branch === "compassionate") {
      return "Một hạt mầm thiện duyên đang lặng lẽ nảy nở giữa bộ tộc...";
    }
    if (kind === "unrest" || kind === "twist" || branch === "ruthless") {
      return "Một gợn sóng ngầm từ phán quyết trước dường như sắp tìm về đảo...";
    }
    return "Dư âm từ quyết định trước đang âm ỉ chờ ngày trổ quả...";
  }

  function queueDelayedEcho(queue, dilemmaId, branchKey, currentWave, meta = {}) {
    const list = Array.isArray(queue) ? queue : [];
    const dilemma =
      GREY_DILEMMAS.find((d) => d.id === dilemmaId) ||
      FATE_FOLLOWUP_DILEMMAS.find((d) => d.id === dilemmaId);
    if (!dilemma || !dilemma.choices) return null;
    const normBranch =
      branchKey === "good"
        ? "compassionate"
        : branchKey === "evil"
          ? "ruthless"
          : branchKey === "grey" || branchKey === "pragmatic"
            ? "pragmatic"
            : branchKey;
    const choice = dilemma.choices[normBranch];
    if (!choice || !choice.echo) return null;
    const baseWave = Math.max(0, Math.floor(Number(currentWave) || 0));
    const cleanTitle = String(dilemma.title || dilemma.id).replace(/^[^\p{L}\p{N}]+\s*/u, "");
    const cleanChoice = String(choice.title || "").replace(/^[^\p{L}\p{N}]+\s*/u, "");
    const isFollowup = Boolean(FATE_FOLLOWUP_DILEMMAS.some((d) => d.id === dilemma.id));
    const causeOrigin =
      (meta && meta.causeOrigin) ||
      `Đợt ${baseWave} · ${cleanTitle}: "${cleanChoice}"`;
    const omenHint =
      (meta && meta.omenHint) ||
      choice.echo.omenHint ||
      buildDefaultOmenHint(choice.echo.kind, normBranch, dilemma.id);
    const entry = {
      id: choice.echo.id || `echo_${dilemma.id}_${normBranch}_${baseWave}`,
      sourceDilemmaId: dilemma.id,
      branch: normBranch,
      triggerWave: baseWave + Math.max(1, Math.floor(choice.echo.delayWaves || 1)),
      priority: isFollowup ? 3 : 2,
      causeOrigin,
      omenHint,
      resolved: false,
    };
    // Tránh xếp trùng đúng 1 echo chưa kích hoạt
    if (!list.some((e) => e && !e.resolved && e.id === entry.id)) {
      list.push(entry);
    }
    return entry;
  }

  const WOLF_WILD_MUTATIONS = {
    tide_scent: {
      id: "tide_scent",
      icon: "🌊",
      name: "Linh Khứu Biển Cả",
      desc: "Khi rảnh sau đợt, Sói thi thoảng tự đánh hơi báu vật dạt bờ mang về cho đảo.",
    },
    pack_sentinel: {
      id: "pack_sentinel",
      icon: "🛡",
      name: "Bản Năng Hộ Đàn",
      desc: "Đòn đánh của Sói tự phát hào quang che chở, hồi sức cho Dân Quân xung quanh.",
    },
    storm_born: {
      id: "storm_born",
      icon: "⚡",
      name: "Cốt Cách Lôi Thần",
      desc: "Đòn cắn của Sói đôi khi tự dẫn tia sét nhỏ giật trúng kẻ địch (mạnh hơn khi địch Ướt).",
    },
    night_prowler: {
      id: "night_prowler",
      icon: "🌙",
      name: "Dã Tính Săn Đêm",
      desc: "Vào ban đêm hoặc khi trọng thương, Sói bùng nổ bản năng săn mồi mạnh và nhanh hơn.",
    },
  };

  function rollWildMutation(ownedIds = [], rng = Math.random) {
    const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
    if (owned.size >= 3) return null;
    const rand = typeof rng === "function" ? rng : Math.random;
    const candidates = Object.keys(WOLF_WILD_MUTATIONS).filter((k) => !owned.has(k));
    if (candidates.length === 0) return null;
    const pickedKey = candidates[Math.min(candidates.length - 1, Math.max(0, Math.floor(rand() * candidates.length)))];
    return WOLF_WILD_MUTATIONS[pickedKey] || null;
  }

  function queueDynamicEcho(queue, echoSpec, currentWave) {
    const list = Array.isArray(queue) ? queue : [];
    if (!echoSpec || !echoSpec.id || !echoSpec.title) return null;
    const baseWave = Math.max(0, Math.floor(Number(currentWave) || 0));
    const delay = Math.max(1, Math.min(3, Math.floor(Number(echoSpec.delayWaves) || 1)));
    const sourceKey = String(echoSpec.source || "dynamic_fate");
    const branchKey = String(echoSpec.branch || "fate");
    const causeOrigin = echoSpec.causeOrigin ? String(echoSpec.causeOrigin) : `Đợt ${baseWave} · Duyên nghiệp Thiên Ý`;
    const omenHint = echoSpec.omenHint
      ? String(echoSpec.omenHint)
      : buildDefaultOmenHint(echoSpec.kind || "boon", branchKey, sourceKey);
    const priority = Math.max(1, Math.min(4, Math.floor(Number(echoSpec.priority) || 1)));
    const entry = {
      id: String(echoSpec.id),
      sourceDilemmaId: sourceKey,
      branch: branchKey,
      triggerWave: baseWave + delay,
      priority,
      causeOrigin,
      omenHint,
      resolved: false,
      isDynamic: true,
      customEcho: {
        id: String(echoSpec.id),
        kind: echoSpec.kind || "boon",
        title: String(echoSpec.title),
        desc: String(echoSpec.desc || ""),
        causeOrigin,
        omenHint,
        effect: Object.assign({}, echoSpec.effect || {}),
      },
    };
    if (!list.some((e) => e && !e.resolved && e.id === entry.id)) {
      list.push(entry);
      if (list.length > 12) list.shift();
    }
    return entry;
  }

  function buildPetitionEcho(outcome, ctx = {}) {
    const rand = ctx && typeof ctx.rng === "function" ? ctx.rng : Math.random;
    const vName = (ctx && ctx.villagerName) || "người dân năm ấy";
    const kind = (ctx && ctx.petKind) || "stranded";
    const stamp = Math.max(0, Math.floor(Number(ctx && ctx.wave) || 0));
    const ignoredCount = Math.max(1, Math.floor(Number(ctx && ctx.ignoredCount) || 1));

    if (outcome === "good") {
      const origin = `Đợt ${stamp} · Ngài đã đáp ứng lời thỉnh cầu của ${vName}`;
      const variants = [
        {
          id: `echo_pet_good_gift_${stamp}_${kind}`,
          source: "petition_good",
          branch: "compassionate",
          delayWaves: rand() < 0.5 ? 1 : 2,
          priority: 1,
          kind: "blessing",
          causeOrigin: origin,
          omenHint: `Dân ${vName} đang lặng lẽ tìm món lễ vật dọc bãi biển để tạ ơn Ngài...`,
          title: "🎁 DƯ ÂM LÒNG BIẾT ƠN",
          desc: `${vName} từng được Ngài cứu giúp nay tìm thấy cổ vật ven bờ dâng lên Đền Thờ!`,
          effect: { lootRarity: "rare", diamonds: 14, devotion: +5 },
        },
        {
          id: `echo_pet_good_feast_${stamp}_${kind}`,
          source: "petition_good",
          branch: "compassionate",
          delayWaves: 1,
          priority: 1,
          kind: "blessing",
          causeOrigin: origin,
          omenHint: `Câu chuyện về lòng từ bi dành cho ${vName} đang lan ấm khắp xóm làng...`,
          title: "🏮 LỜI CA TỤNG TRONG LÀNG",
          desc: `${vName} kể khắp làng về lòng từ bi của Ngài: dân hăng say lao động & dâng thêm Đức Tin!`,
          effect: { mana: 24, festival: 18, cheerSeconds: 20, devotion: +6 },
        },
        {
          id: `echo_pet_good_harvest_${stamp}_${kind}`,
          source: "petition_good",
          branch: "compassionate",
          delayWaves: 2,
          priority: 1,
          kind: "boon",
          causeOrigin: origin,
          omenHint: `Gia đình ${vName} đang gom những bó lúa ngon nhất hướng về Đền Thờ...`,
          title: "🌾 ÂN TÌNH ĐỀN ĐÁP",
          desc: `Gia đình ${vName} gom góp mùa màng ngon nhất gửi về kho và sửa sang sân đền!`,
          effect: { grain: 26, altarHeal: 55, devotion: +5 },
        },
      ];
      return variants[Math.min(variants.length - 1, Math.floor(rand() * variants.length))];
    }

    if (outcome === "evil") {
      return {
        id: `echo_pet_evil_${stamp}_${kind}`,
        source: "petition_evil",
        branch: "ruthless",
        delayWaves: rand() < 0.5 ? 1 : 2,
        priority: 2,
        kind: "unrest",
        causeOrigin: `Đợt ${stamp} · Ngài cưỡng thu trước lời cầu xin của ${vName}`,
        omenHint: `Nỗi uất ức của ${vName} đang âm thầm lan qua những ánh nhìn e dè trong làng...`,
        title: "🥀 DƯ ÂM OÁN THÁN",
        desc: `${vName} mang nỗi uất ức sau lần bị cưỡng thu — lời thì thầm bất an lan khắp làng, nhưng chiến khí Sói dâng cao.`,
        effect: { devotion: -6, dread: +7, ultCharge: 22, diamonds: 10 },
      };
    }

    // outcome === "ignored" (làm ngơ để hết giờ)
    if (ignoredCount >= 2) {
      return {
        id: `echo_pet_ignored_curse_${stamp}_${ignoredCount}`,
        source: "petition_ignored",
        branch: "neglect",
        delayWaves: 1,
        priority: 3,
        kind: "twist",
        causeOrigin: `Đợt ${stamp} · Ngài nhiều lần phớt lờ lời cầu cứu của dân (${vName})`,
        omenHint: `Có ánh lửa lạ nhóm lên ngoài bãi cát — dân tuyệt vọng đang cầu khẩn biển cả...`,
        title: "🌑 DÂN TỰ CẦU KHẨN BIỂN CẢ",
        desc: `Bị bỏ mặc hết lần này tới lần khác, ${vName} lén đốt lửa cầu biển — làm giảm Đức Tin và thu hút 1 Hải Tặc trinh sát dạt bờ!`,
        effect: { devotion: -8, dread: +9, mana: -12, spawnRaiders: 1 },
      };
    }
    return {
      id: `echo_pet_ignored_sigh_${stamp}_${kind}`,
      source: "petition_ignored",
      branch: "neglect",
      delayWaves: 1,
      priority: 2,
      kind: "unrest",
      causeOrigin: `Đợt ${stamp} · Ngài để lời thỉnh cầu của ${vName} trôi qua trong im lặng`,
      omenHint: `Tiếng thở dài của ${vName} đang làm lòng tin quanh xóm chùng xuống...`,
      title: "😔 TIẾNG THỞ DÀI TRONG LÀNG",
      desc: `${vName} lặng lẽ tự xoay xở khi Thần quay đi — dân làng bắt đầu hoài nghi sự che chở của Đền Thờ.`,
      effect: { devotion: -5, dread: +4, mana: -10 },
    };
  }

  function buildDecreeEcho(choice, ctx = {}) {
    const rand = ctx && typeof ctx.rng === "function" ? ctx.rng : Math.random;
    const act = (ctx && ctx.action) || "habit";
    const actLabel = (ctx && ctx.actionLabel) || "thói quen mới";
    const isGoodAct = Boolean(ctx && ctx.isGoodAct);
    const stamp = Math.max(0, Math.floor(Number(ctx && ctx.wave) || 0));

    if (choice === "allow") {
      if (isGoodAct) {
        return {
          id: `echo_decree_allow_good_${stamp}_${act}`,
          source: "decree_allow",
          branch: "compassionate",
          delayWaves: rand() < 0.5 ? 1 : 2,
          priority: 1,
          kind: "blessing",
          causeOrigin: `Đợt ${stamp} · Thánh Chỉ đồng ý cho Sói "${actLabel}"`,
          omenHint: `Thói quen lành của Sói đang khiến dân làng ngày càng quấn quýt hơn...`,
          title: "🐾 THÓI QUEN LÀNH BÉN RỄ",
          desc: `Dân làng mến Sói hơn sau Thánh Chỉ "${actLabel}" — không khí quanh Đền Thờ ấm áp rộn ràng!`,
          effect: { mana: 18, festival: 15, devotion: +4, cheerSeconds: 16 },
        };
      }
      return {
        id: `echo_decree_allow_fierce_${stamp}_${act}`,
        source: "decree_allow",
        branch: "ruthless",
        delayWaves: rand() < 0.5 ? 1 : 2,
        priority: 2,
        kind: "twist",
        causeOrigin: `Đợt ${stamp} · Thánh Chỉ cho phép Sói "${actLabel}"`,
        omenHint: `Bản năng hung hãn vừa được Ngài cho phép đang khuấy động chiến khí trên đảo...`,
        title: "🔥 BẢN NĂNG DỮ TRỖI DẬY",
        desc: `Thánh Chỉ cho phép "${actLabel}" khiến dân e dè dạt ra, đổi lại Sói hung hãn hơn và tha về chiến lợi phẩm!`,
        effect: { devotion: -4, dread: +6, ultCharge: 28, diamonds: 12 },
      };
    }

    if (choice === "forbid") {
      if (!isGoodAct) {
        return {
          id: `echo_decree_forbid_fierce_${stamp}_${act}`,
          source: "decree_forbid",
          branch: "compassionate",
          delayWaves: 1,
          priority: 1,
          kind: "boon",
          causeOrigin: `Đợt ${stamp} · Thánh Chỉ nghiêm cấm Sói "${actLabel}"`,
          omenHint: `Dân làng đang thở phào khi thấy Sói tuân giữ lệnh cấm của Ngài...`,
          title: "🕊 LÀNG AN TÂM TRƯỚC LỆNH CẤM",
          desc: `Biết Ngài đã nghiêm cấm "${actLabel}", dân làng yên lòng trở lại và dâng thêm Đức Tin.`,
          effect: { mana: 16, devotion: +4, dread: -3 },
        };
      }
      return {
        id: `echo_decree_forbid_good_${stamp}_${act}`,
        source: "decree_forbid",
        branch: "ruthless",
        delayWaves: 1,
        priority: 1,
        kind: "unrest",
        causeOrigin: `Đợt ${stamp} · Thánh Chỉ cấm Sói làm việc lành "${actLabel}"`,
        omenHint: `Sói Thần đang lặng lẽ kìm nén nỗi bứt rứt sau lệnh cấm vừa qua...`,
        title: "🌫 SÓI KHÉP LÒNG VÌ LỆNH CẤM",
        desc: `Bị cấm "${actLabel}", Sói trở nên trầm lặng và giữ cơn bứt rứt thành chiến khí cho trận sau.`,
        effect: { devotion: -3, dread: +3, ultCharge: 22 },
      };
    }

    // choice === "free" (Tùy Thần Thú -> Thiên Cơ Ngẫu Nhiên)
    const freeOrigin = `Đợt ${stamp} · Ngài trao quyền tự quyết cho Sói ở "${actLabel}"`;
    const freePool = [
      {
        id: `echo_decree_free_find_${stamp}_${act}`,
        source: "decree_free",
        branch: "pragmatic",
        delayWaves: 1,
        priority: 1,
        kind: "blessing",
        causeOrigin: freeOrigin,
        omenHint: `Được tự do dạo bước, Sói dường như đang đánh hơi thấy điều gì thú vị ngoài bãi cát...`,
        title: "✨ DƯ ÂM THIÊN CƠ: SÓI TỰ TẦM BẢO",
        desc: `Nhờ được Ngài trao quyền tự quyết ở "${actLabel}", Sói tự lần theo dấu gió biển và tha về kho báu nhỏ!`,
        effect: { diamonds: 16, mana: 16 },
      },
      {
        id: `echo_decree_free_patrol_${stamp}_${act}`,
        source: "decree_free",
        branch: "pragmatic",
        delayWaves: 2,
        priority: 1,
        kind: "boon",
        causeOrigin: freeOrigin,
        omenHint: `Bản năng tự chủ đang dẫn Sói khám phá những lối mòn mới quanh đảo...`,
        title: "🐺 DƯ ÂM THIÊN CƠ: BẢN NĂNG TUẦN ĐẢO",
        desc: `Sự tự do từ "${actLabel}" giúp Sói tự khám phá lối đi quanh đảo, gom gỗ đá & dâng trào chiến khí!`,
        effect: { wood: 24, stone: 18, ultCharge: 25 },
      },
      {
        id: `echo_decree_free_play_${stamp}_${act}`,
        source: "decree_free",
        branch: "compassionate",
        delayWaves: 1,
        priority: 1,
        kind: "blessing",
        causeOrigin: freeOrigin,
        omenHint: `Sói Thần đang vui vẻ nô đùa quanh sân Đền theo cách riêng của nó...`,
        title: "🌟 DƯ ÂM THIÊN CƠ: KHOẢNH KHẮC NGẪU HỨNG",
        desc: `Sói tự nghĩ ra trò vui quanh Đền sau phán quyết "${actLabel}", làm cả làng bật cười phấn khởi!`,
        effect: { festival: 18, cheerSeconds: 18, devotion: +4 },
      },
    ];
    return freePool[Math.min(freePool.length - 1, Math.floor(rand() * freePool.length))];
  }

  function popDueDelayedEcho(queue, clearedWave) {
    if (!Array.isArray(queue) || queue.length === 0) return null;
    const w = Math.max(0, Math.floor(Number(clearedWave) || 0));
    let bestIdx = -1;
    let bestPrio = -1;
    let bestWave = Infinity;
    for (let i = 0; i < queue.length; i++) {
      const e = queue[i];
      if (!e || e.resolved || Number(e.triggerWave) > w) continue;
      const prio = Number.isFinite(Number(e.priority)) ? Number(e.priority) : e.isDynamic ? 1 : 2;
      const tw = Number(e.triggerWave) || 0;
      if (bestIdx === -1 || prio > bestPrio || (prio === bestPrio && tw < bestWave)) {
        bestIdx = i;
        bestPrio = prio;
        bestWave = tw;
      }
    }
    if (bestIdx === -1) return null;
    const item = queue[bestIdx];
    item.resolved = true;
    queue.splice(bestIdx, 1);
    if (item.isDynamic && item.customEcho) {
      return {
        ...item.customEcho,
        sourceDilemmaId: item.sourceDilemmaId,
        branch: item.branch,
        triggerWave: item.triggerWave,
        priority: bestPrio,
        causeOrigin: item.causeOrigin || item.customEcho.causeOrigin || null,
        omenHint: item.omenHint || item.customEcho.omenHint || null,
        isDynamic: true,
      };
    }
    const dilemma =
      GREY_DILEMMAS.find((d) => d.id === item.sourceDilemmaId) ||
      FATE_FOLLOWUP_DILEMMAS.find((d) => d.id === item.sourceDilemmaId);
    const choice = dilemma && dilemma.choices ? dilemma.choices[item.branch] : null;
    if (!choice || !choice.echo) return null;
    const fallbackOrigin = dilemma
      ? `${String(dilemma.title || dilemma.id).replace(/^[^\p{L}\p{N}]+\s*/u, "")}: "${String(choice.title || "").replace(/^[^\p{L}\p{N}]+\s*/u, "")}"`
      : null;
    return {
      ...choice.echo,
      sourceDilemmaId: item.sourceDilemmaId,
      branch: item.branch,
      triggerWave: item.triggerWave,
      priority: bestPrio,
      causeOrigin: item.causeOrigin || fallbackOrigin,
      omenHint: item.omenHint || buildDefaultOmenHint(choice.echo.kind, item.branch, item.sourceDilemmaId),
    };
  }

  function pickPendingOmenHint(queue) {
    if (!Array.isArray(queue) || queue.length === 0) return null;
    let best = null;
    let bestPrio = -1;
    let bestWave = Infinity;
    for (let i = 0; i < queue.length; i++) {
      const e = queue[i];
      if (!e || e.resolved) continue;
      const prio = Number.isFinite(Number(e.priority)) ? Number(e.priority) : e.isDynamic ? 1 : 2;
      const tw = Number(e.triggerWave) || 0;
      if (!best || prio > bestPrio || (prio === bestPrio && tw < bestWave)) {
        best = e;
        bestPrio = prio;
        bestWave = tw;
      }
    }
    if (!best) return null;
    if (best.omenHint) return best.omenHint;
    if (best.customEcho && best.customEcho.omenHint) return best.customEcho.omenHint;
    return buildDefaultOmenHint(
      best.customEcho ? best.customEcho.kind : null,
      best.branch,
      best.sourceDilemmaId
    );
  }

  function getPacingPhase(state = {}) {
    if (state.waveActive || state.hasEnemies) return "combat";
    if ((Number(state.waveCountdown) || 999) <= 8) return "tension_warning";
    if ((Number(state.postWaveSafeTimer) || 0) > 10) return "aftermath";
    return "living_calm";
  }

  function pickVillagerChatter(ctx = {}) {
    const moodId = (ctx.pulseState && ctx.pulseState.moodId) || "harmonious";
    const phase = ctx.pacingPhase || "living_calm";
    const quirkId = (ctx.wolfQuirk && ctx.wolfQuirk.id) || "watchful_companion";

    if (phase === "tension_warning") {
      const warn = [
        "Ngoài khơi có cánh buồm lạ!",
        "Mau gọi Sói Thần về bờ!",
        "Tù và sắp nổi rồi, chuẩn bị đi!",
      ];
      return warn[Math.floor(Math.random() * warn.length)];
    }
    if (phase === "aftermath") {
      if (moodId === "dreadful") {
        return "May quá... qua đợt này rồi, đừng làm Ngài giận thêm...";
      }
      const after = [
        "Hú vía! Đảo lại đứng vững rồi!",
        "Sói Thần đánh trận vừa rồi oai thật!",
        "Sửa mái nhà rồi ăn mừng thôi!",
      ];
      return after[Math.floor(Math.random() * after.length)];
    }
    if (moodId === "dreadful") {
      const fear = [
        "Nói nhỏ thôi... kẻo sét đánh xuống giờ!",
        "Sao dạo này bầu trời nặng nề quá...",
        "Làm nhanh lên, đừng để bị trừng phạt!",
      ];
      return fear[Math.floor(Math.random() * fear.length)];
    }
    if (moodId === "devoted") {
      const love = [
        quirkId === "gentle_guardian" ? "Sói Thần vừa dụi đầu chào bọn trẻ đấy!" : "Hòn đảo bình yên như cổ tích vậy!",
        "Tạ ơn Thần Linh ban mùa màng ấm no!",
        "Sống ở đảo này thật đáng quý!",
      ];
      return love[Math.floor(Math.random() * love.length)];
    }
    if (moodId === "uneasy") {
      const uneasy = [
        "Chuyện phán quyết hôm nọ... liệu có sao không?",
        "Mọi người đang bàn tán khá nhiều...",
        "Mong đợt sóng tới không mang theo rắc rối.",
      ];
      return uneasy[Math.floor(Math.random() * uneasy.length)];
    }
    const calm = [
      quirkId === "curious_trickster" ? "Sói lại đang đào cát tìm gì ngoài bãi kìa!" : "Hôm nay nắng đẹp, ra đồng thôi!",
      "Mùi lúa mới chín thơm quá!",
      "Đền thờ sáng ấm làm lòng cũng dịu lại.",
    ];
    return calm[Math.floor(Math.random() * calm.length)];
  }

  /* ==========================================================================
   * ĐỢT 2 — THIÊN THỜI THEO MÙA, DƯ ÂM IM LẶNG & GIAO ƯỚC NHỊP LÀNG
   * ========================================================================== */
  const SEASONAL_OMENS = {
    blood_tide: {
      id: "blood_tide",
      icon: "🩸",
      name: "Thủy Triều Đỏ",
      shortDesc: "Quái hung hãn hơn (+12% ATK) nhưng hồi Đức Tin & Uy Danh đậm hơn, Sói tích Nộ nhanh hơn.",
      enemyAtkMult: 1.12,
      rareLuckBonus: 0.35,
      diamondMult: 1.25,
      ultGainMult: 1.2,
    },
    golden_monsoon: {
      id: "golden_monsoon",
      icon: "🌾",
      name: "Gió Mùa Vàng",
      shortDesc: "Dân lao động hăng say (+20% tốc độ) và dân Sùng Kính giúp Đền hồi thêm Đức Tin.",
      workSpeedMult: 1.2,
      devotedFaithBonus: 0.35,
    },
    spirit_mist: {
      id: "spirit_mist",
      icon: "🌫",
      name: "Sương Linh Huyền Bí",
      shortDesc: "Hồi Đức Tin +28%, Phép Mưa/Sét tốn ít Mana hơn (-18%), Sói học phép nhanh hơn (+35%).",
      faithRegenMult: 1.28,
      spellCostReducePct: 18,
      spellLearnMult: 1.35,
    },
    starfall_omen: {
      id: "starfall_omen",
      icon: "🌠",
      name: "Dấu Ấn Sao Băng",
      shortDesc: "Đòn đánh Sói có 12% gọi tia sao rơi lan diện hẹp & mảnh sao dạt bờ lúc rảnh.",
      starfallChance: 0.12,
      starfallDmgRatio: 0.38,
      starfallRadius: 95,
    },
    restless_sea: {
      id: "restless_sea",
      icon: "🌊",
      name: "Biển Động Thiên Ý",
      shortDesc: "Sự Kiện Đảo & Lựa Chọn Xám xuất hiện dày hơn (-25% chờ), kho báu dạt bờ nhiều hơn.",
      eventCadenceMult: 0.75,
      treasureCadenceMult: 0.75,
    },
    ancestral_whisper: {
      id: "ancestral_whisper",
      icon: "🕯",
      name: "Lời Thì Thầm Cổ Tổ",
      shortDesc: "Mọi phán quyết khuếch đại Nhịp Làng (+35%) và Dư Âm Thiên Ý trổ sớm hơn 1 đợt.",
      pulseImpactMult: 1.35,
      echoDelayReduce: 1,
    },
  };

  function rollSeasonalOmen(prevOmenId = null, rng = Math.random) {
    const rand = typeof rng === "function" ? rng : Math.random;
    const allKeys = Object.keys(SEASONAL_OMENS);
    const pool = prevOmenId && SEASONAL_OMENS[prevOmenId] ? allKeys.filter((k) => k !== prevOmenId) : allKeys;
    const picked = pool[Math.min(pool.length - 1, Math.max(0, Math.floor(rand() * pool.length)))];
    return SEASONAL_OMENS[picked] || SEASONAL_OMENS.golden_monsoon;
  }

  function buildSilenceEcho(ctx = {}) {
    const rand = ctx && typeof ctx.rng === "function" ? ctx.rng : Math.random;
    const title = (ctx && ctx.dilemmaTitle) || "biến cố hôm ấy";
    const stamp = Math.max(0, Math.floor(Number(ctx && ctx.wave) || 0));
    const ignoredCount = Math.max(1, Math.floor(Number(ctx && ctx.ignoredCount) || 1));
    const cleanTitle = String(title).replace(/^[^\p{L}\p{N}]+\s*/u, "");

    if (ignoredCount >= 2) {
      return {
        id: `echo_silence_smuggler_${stamp}_${ignoredCount}`,
        source: "dilemma_silence",
        branch: "neglect",
        delayWaves: 1,
        priority: 3,
        kind: "twist",
        causeOrigin: `Đợt ${stamp} · Ngài nhiều lần giữ im lặng trước "${cleanTitle}"`,
        omenHint: "Một vài bóng người lén nhóm lửa tín hiệu ngoài bãi đá giữa đêm...",
        title: "⚓ DƯ ÂM IM LẶNG: GIAO KÈO BÓNG TỐI",
        desc: `Sau nhiều lần Thần im lặng trước "${title}", vài kẻ trong làng lén trao đổi với Hải Tặc — kéo 1 tên trinh sát dạt bờ!`,
        effect: { devotion: -7, dread: +8, mana: -12, spawnRaiders: 1 },
      };
    }

    if (rand() < 0.5) {
      return {
        id: `echo_silence_selfreliant_${stamp}`,
        source: "dilemma_silence",
        branch: "neglect",
        delayWaves: 1,
        priority: 2,
        kind: "twist",
        causeOrigin: `Đợt ${stamp} · Ngài giữ im lặng trước "${cleanTitle}"`,
        omenHint: "Dân làng đang tự nhóm họp chia việc mà chẳng ngước nhìn lên Đền Thờ...",
        title: "🪵 DƯ ÂM IM LẶNG: DÂN TỰ LẬP XA ĐỀN",
        desc: `Vì Thần không lên tiếng ở "${title}", dân tự gom gỗ lúa tự xoay xở nhưng lòng tin vào Đền Thờ phai nhạt đi.`,
        effect: { wood: 22, grain: 18, devotion: -6, dread: +4 },
      };
    }
    return {
      id: `echo_silence_rift_${stamp}`,
      source: "dilemma_silence",
      branch: "neglect",
      delayWaves: 1,
      priority: 2,
      kind: "unrest",
      causeOrigin: `Đợt ${stamp} · Ngài giữ im lặng trước "${cleanTitle}"`,
      omenHint: "Tiếng tranh cãi nhỏ vẫn còn âm ỉ quanh sân làng từ biến cố vừa qua...",
      title: "🌫 DƯ ÂM IM LẶNG: BẤT ĐỒNG TRONG LÀNG",
      desc: `Sự im lặng trước "${title}" khiến dân tranh cãi kéo dài, giảm Đức Tin dâng về Đền Thờ.`,
      effect: { devotion: -7, dread: +6, mana: -12 },
    };
  }

  function buildGodHandKarmaEcho(kind, ctx = {}) {
    const stamp = Math.max(0, Math.floor(Number(ctx && ctx.wave) || 0));
    const tier = Math.max(1, Math.min(3, Math.floor(Number(ctx && ctx.tier) || 1)));
    const reason = (ctx && ctx.reason) || (kind === "wrath" ? "những cú giáng phạt liên tiếp" : "những lần chăm sóc dịu dàng");

    if (kind === "wrath") {
      const titles = [
        "⚡ DƯ ÂM BÀN TAY: NỖI ÁM ẢNH TRỜI CAO",
        "🔥 DƯ ÂM BÀN TAY: DẤU VẾT LÔI PHẠT",
        "🌑 DƯ ÂM BÀN TAY: CƠN THỊNH NỘ VÔ HÌNH",
      ];
      return {
        id: `echo_god_wrath_t${tier}_${stamp}`,
        source: "god_wrath",
        branch: "ruthless",
        delayWaves: 1,
        priority: 3,
        kind: "unrest",
        causeOrigin: `Đợt ${stamp} · Bàn Tay Thần gieo uy áp (${reason})`,
        omenHint: "Dân làng lặng lẽ cúi đầu gom lễ vật mỗi khi bóng mây sẫm kéo qua đảo...",
        title: titles[tier - 1] || titles[0],
        desc: "Nỗi sợ hãi trước uy lực trực tiếp của Ngài khiến dân vội nộp cống phẩm (+18✦ Đức Tin, Sói +28% Linh Khí), nhưng oán khí âm ỉ trong lòng dân!",
        effect: { diamonds: 18, ultCharge: 28, devotion: -7, dread: +8, grantResentfulMark: true },
      };
    }

    const mercyTitles = [
      "🌧 DƯ ÂM BÀN TAY: DẤU TAY TỪ BI",
      "☀️ DƯ ÂM BÀN TAY: HƠI ẤM NGƯỜI SÁNG TẠO",
      "✨ DƯ ÂM BÀN TAY: PHÚC TRẠCH HỘ ĐẢO",
    ];
    return {
      id: `echo_god_mercy_t${tier}_${stamp}`,
      source: "god_mercy",
      branch: "compassionate",
      delayWaves: 1,
      priority: 3,
      kind: "blessing",
      causeOrigin: `Đợt ${stamp} · Bàn Tay Thần chăm sóc trực tiếp (${reason})`,
      omenHint: "Hơi ấm từ những lần Ngài tự tay chăm sóc đang hóa thành lòng thành kính quanh Đền...",
      title: mercyTitles[tier - 1] || mercyTitles[0],
      desc: "Dân làng ghi tạc sự chăm chút trực tiếp của Ngài: tự sửa sang Đền Thờ (+70 HP), dâng +26 Mana & +1 dân mang Dấu Sùng Kính!",
      effect: { mana: 26, altarHeal: 70, devotion: +6, dread: -3, grantDevotedMark: true },
    };
  }

  function evaluatePulseThresholdEvent(pulseState, lastToken, currentSeasonCount) {
    if (!pulseState) return null;
    const token = Math.max(0, Math.floor(Number(currentSeasonCount) || 0));
    if (lastToken === token) return null;
    const dev = Number(pulseState.devotion) || 0;
    const drd = Number(pulseState.dread) || 0;

    if (dev >= 82 && drd <= 22) {
      return {
        kind: "devoted_lantern",
        title: "🏮 GIAO ƯỚC SÙNG KÍNH: ĐÊM HOA ĐĂNG",
        desc: "Lòng tin rực sáng khắp đảo! Dân tự thắp đèn cầu phúc (+10✦ Đức Tin, +24 Mana, +15 Lễ Hội & 1 dân nhận Dấu Sùng Kính).",
        effect: { diamonds: 10, mana: 24, festival: 15, grantDevotedMark: true },
      };
    }
    if (drd >= 75) {
      return {
        kind: "dread_tribute",
        title: "⚡ GIAO ƯỚC ÁP BỨC: CỐNG VẬT TRONG SỢ HÃI",
        desc: "Dân run sợ nộp cống phẩm (+18✦ Đức Tin, Sói +35% Linh Khí) nhưng lòng oán hận dâng cao & làm động biển ngoài khơi!",
        effect: { diamonds: 18, ultCharge: 35, grantResentfulMark: true, spawnRaiders: 1 },
      };
    }
    if (dev <= 28) {
      return {
        kind: "cold_faith",
        title: "🌫 GIAO ƯỚC NGUỘI LẠNH: ĐỀN THỜ VẮNG KHÓI HƯƠNG",
        desc: "Đức tin xuống thấp khiến dân thưa dần việc dâng lễ (-15 Mana). Hãy lắng nghe Thỉnh Cầu hoặc mở Lễ Hội để sưởi ấm lòng dân!",
        effect: { mana: -15 },
      };
    }
    return null;
  }

  /* ==========================================================================
   * ĐỢT 3 — CHUỖI DUYÊN NGHIỆP LIÊN HOÀN, BIÊN NIÊN SỬ & 6 KẾT CỤC ĐẢO ĐỘC BẢN
   * ========================================================================== */
  const FATE_FOLLOWUP_DILEMMAS = [
    {
      id: "shipwreck_return",
      tag: "economy",
      requiresDilemma: "shipwreck",
      minWave: 3,
      title: "⛵ DUYÊN NGHIỆP: ĐOÀN THUYỀN NĂM XƯA TRỞ LẠI",
      desc: "Những cánh buồm từng dạt vào bãi cát năm xưa nay quay lại phía chân trời, mang theo ký ức về quyết định ngày ấy của Ngài.",
      descByPast: {
        compassionate:
          "Đoàn thuyền Ngài từng cứu sống nay trở lại với cờ lễ trắng, mang theo bản đồ cổ vật và thợ đóng tàu lành nghề để đền ơn!",
        pragmatic:
          "Hạm đội buôn từ thương cảng cũ cập bến theo giao kèo năm xưa, đề nghị mở một phiên trao đổi lớn trước mùa giông.",
        ruthless:
          "Tàn quân của con thuyền từng bị Ngài tịch thu nay quay lại cùng thương thuyền vũ trang — vừa e dè, vừa muốn đòi lại danh dự.",
      },
      choices: {
        compassionate: {
          title: "🏮 Mở tiệc đón tiếp & kết minh lâu dài",
          tradeoff: "Tốn 15 Lúa · +45 Đức Tin · +18 Lễ Hội & Sùng Kính tăng mạnh",
          hiddenAlignment: +9,
          devotionDelta: +8,
          dreadDelta: -4,
          traits: { kindness: +10, spirituality: +6 },
          storyOutcome: "Đoàn thuyền kết minh cùng đảo, ca ngợi uy đức của Đền Thờ khắp vùng biển!",
          wolfMemory: "Đoàn thuyền xưa quay lại mang theo cờ lễ — ta nhớ mùi nắng ấm ngày ấy.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "🗺 BẢN ĐỒ HẢI TRÌNH CỔ VẬT",
            desc: "Đồng minh biển cả gửi về rương báu Sử Thi & gỗ tốt sửa sang bến cảng!",
            effect: { lootRarity: "epic", wood: 32, devotion: +5 },
          },
        },
        pragmatic: {
          title: "⚖ Giao thương công bằng & chia lợi ích",
          tradeoff: "+34 Gỗ · +26 Đá · +14★ Uy Danh",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { diligence: +8, autonomy: +4 },
          storyOutcome: "Chuyến buôn trót lọt — kho đảo đầy ắp vật tư cho những đợt sóng lớn phía trước.",
          wolfMemory: "Ngài giao kèo sòng phẳng với người từ ngoài khơi trở về.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 2,
            kind: "boon",
            title: "⚓ THƯƠNG CẢNG SẦM UẤT",
            desc: "Tiếng lành về phiên chợ công bằng mang thêm 18✦ Đức Tin & 24 Lúa về đảo.",
            effect: { diamonds: 18, grain: 24, devotion: +3 },
          },
        },
        ruthless: {
          title: "⚔ Khẳng định chủ quyền & thu thuế hải trình",
          tradeoff: "+45 Gỗ · +35% Linh Khí Sói · Ép lao dịch 24s",
          hiddenAlignment: -10,
          devotionDelta: -5,
          dreadDelta: +8,
          traits: { kindness: -10, autonomy: +6 },
          storyOutcome: "Đoàn thuyền phải cúi đầu nộp cống vật để được rời khỏi vùng biển của Sói Thần.",
          wolfMemory: "Thuyền ngoài khơi phải nộp lễ trước nanh vuốt của ta.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🏴‍☠️ TIẾNG ĐỒN VỀ HÒN ĐẢO SẮT THÉP",
            desc: "Hải tặc kiêng dè nhưng 1 tên liều mạng lẻn tới thám thính (+16✦ Đức Tin cống vật từ kho).",
            effect: { diamonds: 16, dread: +5, spawnRaiders: 1 },
          },
        },
      },
    },
    {
      id: "shrine_awakening",
      tag: "mystic",
      requiresDilemma: "ancient_shrine",
      minWave: 4,
      title: "🗿 DUYÊN NGHIỆP: CỔ TỰ THỨC TỈNH",
      desc: "Tấm bia cổ tự năm xưa đột ngột phát sáng giữa đêm, cộng hưởng trực tiếp với cách Ngài từng đối xử với nó.",
      descByPast: {
        compassionate:
          "Cổ tự Ngài từng tôn kính tu sửa nay tự khai mở linh mạch, tỏa hào quang che chở cả Đền Thờ!",
        pragmatic:
          "Những phiến cổ ngữ Ngài từng ghi chép nay khớp lại thành một trận pháp cổ đại chờ kích hoạt.",
        ruthless:
          "Nền đá cổ tự bị phá năm xưa rạn nứt phát ra linh khí cuồng bạo — vừa nguy hiểm vừa chứa nguồn sức mạnh lớn.",
      },
      choices: {
        compassionate: {
          title: "✨ Dẫn linh mạch hòa vào Đền Thờ",
          tradeoff: "+55 Đức Tin · Hồi +120 HP Đền Thờ · Sói hồi đầy năng lượng",
          hiddenAlignment: +8,
          devotionDelta: +7,
          dreadDelta: -4,
          traits: { spirituality: +12, kindness: +6 },
          storyOutcome: "Ánh sáng cổ tự hòa vào Đền Thờ, lòng dân lắng dịu và vững tin kỳ lạ.",
          wolfMemory: "Cổ tự phát sáng dịu dàng — linh khí thấm ấm cả bộ lông ta.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "🌟 HỒI ÂM LINH MẠCH CỔ TỰ",
            desc: "Linh mạch cổ tự tiếp tục nuôi dưỡng đảo: +30 Mana, +20 Lễ Hội & dân phấn chấn!",
            effect: { mana: 30, festival: 20, cheerSeconds: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "🔮 Khắc cổ ngữ vào giáp trụ & tháp canh",
          tradeoff: "+34 Đá · +26 Đức Tin · Thức tỉnh Thần Tích",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { spirituality: +8, diligence: +6 },
          storyOutcome: "Thợ rèn đảo khắc lại cổ ngữ cổ tự thành ấn ký phòng thủ sắc bén.",
          wolfMemory: "Cổ ngữ năm xưa hóa thành sức mạnh hữu hình bảo vệ đảo.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 2,
            kind: "boon",
            title: "🛡 ẤN KÝ CỔ TỰ PHÁT UY",
            desc: "Đá khắc cổ ngữ bền bỉ vượt mong đợi: +18✦ Đức Tin & sửa +80 HP Đền Thờ.",
            effect: { diamonds: 18, altarHeal: 80 },
          },
        },
        ruthless: {
          title: "🔥 Hấp thụ toàn bộ cuồng khí vào Sói Thần",
          tradeoff: "Sói +4.5% Trưởng Thành · +45% Nộ · Ép lao dịch 24s",
          hiddenAlignment: -9,
          devotionDelta: -5,
          dreadDelta: +7,
          traits: { spirituality: +8, kindness: -8 },
          storyOutcome: "Sói Thần hút trọn cuồng khí cổ tự — ánh mắt rực sáng khiến mặt biển rung chuyển!",
          wolfMemory: "Ta nuốt trọn cuồng khí từ cổ tự vỡ — sức mạnh cuộn trào trong huyết quản!",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "⚡ DƯ CHẤN CUỒNG KHÍ CỔ TỰ",
            desc: "Sóng xung kích cổ tự làm Đền Thờ hao 12 Mana nhưng bồi thêm +30% Linh Khí cho Sói!",
            effect: { mana: -12, ultCharge: 30, dread: +4 },
          },
        },
      },
    },
    {
      id: "wolf_bloodline_call",
      tag: "nature",
      requiresWildOrDilemma: "wild_wolf_pack",
      minWave: 4,
      title: "🐺 DUYÊN NGHIỆP: TIẾNG HÚ HUYẾT MẠCH THIÊN Ý",
      desc: "Từ rặng đá ngoài khơi vọng về tiếng hú cổ xưa — đáp lại bản năng dã tính và Đột Biến Thiên Ý đang thức tỉnh trong Sói Thần.",
      choices: {
        compassionate: {
          title: "🌿 Mời linh hồn bầy sói che chở bộ tộc",
          tradeoff: "+42 Đức Tin · Dân hăng say 25s · Sói +3% Trưởng Thành",
          hiddenAlignment: +7,
          devotionDelta: +7,
          dreadDelta: -3,
          traits: { kindness: +8, autonomy: +6 },
          storyOutcome: "Tiếng hú hòa quyện cùng tiếng trống làng — Sói trở thành thủ lĩnh bảo hộ cả bộ tộc.",
          wolfMemory: "Tiếng hú ngoài khơi thừa nhận ta là Hộ Chủ của hòn đảo này.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "🐾 LỜI THỀ BẦY SÓI BIỂN",
            desc: "Sói Thần hồi 35% HP & dân làng dâng +25 Mana chúc tụng!",
            effect: { healWolfPct: 35, mana: 25, devotion: +5 },
          },
        },
        pragmatic: {
          title: "⚖ Để Sói tự đáp lời theo bản năng Thiên Ý",
          tradeoff: "Sói +3.5% Trưởng Thành · +30% Linh Khí · Tích thêm Mầm Dã Tính",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: 0,
          traits: { autonomy: +12, spirituality: +4 },
          storyOutcome: "Ngài lùi lại một bước — Sói tự cất tiếng hú vang trời, bản năng Thiên Ý càng thêm thuần khiết!",
          wolfMemory: "Ngài để ta tự đối thoại với tiếng hú cổ xưa — ta biết con đường của riêng mình.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "✨ DƯ ÂM HUYẾT MẠCH TỰ DO",
            desc: "Bản năng thức tỉnh mang về 1 Thần Tích & +16✦ Đức Tin từ mỏm đá ngoài khơi!",
            effect: { lootRarity: "epic", diamonds: 16 },
          },
        },
        ruthless: {
          title: "🔥 Khuất phục bầy sói ngoài khơi bằng uy áp",
          tradeoff: "Sói +4% Trưởng Thành · +50% Nộ · Ép lao dịch 24s",
          hiddenAlignment: -8,
          devotionDelta: -4,
          dreadDelta: +7,
          traits: { kindness: -8, autonomy: +8 },
          storyOutcome: "Một tiếng gầm duy nhất khiến mọi sinh linh ngoài khơi cúi đầu trước Vương Lang!",
          wolfMemory: "Cả biển khơi phải im bặt trước tiếng gầm độc tôn của ta.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🩸 UY ÁP VƯƠNG LANG",
            desc: "Chiến khí Sói luôn rực cháy (+30% Linh Khí & +18✦ Đức Tin) dù dân làng có phần e ngại.",
            effect: { ultCharge: 30, diamonds: 18, dread: +4 },
          },
        },
      },
    },
    {
      id: "traders_guild_return",
      tag: "economy",
      requiresDilemma: "refugee_traders",
      minWave: 3,
      title: "🏛 DUYÊN NGHIỆP: THƯƠNG HỘI CẬP BẾN",
      desc: "Đoàn thương nhân tị nạn năm xưa nay đã lập Thương Hội và quay lại vùng biển của Ngài.",
      descByPast: {
        compassionate:
          "Những người tị nạn Ngài từng che chở nay trở thành Thương Hội giàu có, mang tàu hàng cập bến để báo đáp ân tình!",
        pragmatic:
          "Đoàn thương nhân từng giao dịch sòng phẳng với đảo nay quay lại đề nghị ký khế ước thông thương dài hạn.",
        ruthless:
          "Thương Hội từng bị Ngài ép thuế nặng nay quay lại với tàu hộ tống đông đảo, mang theo đề nghị đàm phán đầy dè chừng.",
      },
      choices: {
        compassionate: {
          title: "🏮 Miễn thuế bến cảng & lập chợ hữu nghị",
          tradeoff: "+40 Đức Tin · +30 Lúa · +18 Lễ Hội · Mở Di Tích Bến Cảng",
          hiddenAlignment: +8,
          devotionDelta: +7,
          dreadDelta: -4,
          traits: { kindness: +8, diligence: +6 },
          storyOutcome: "Chợ hữu nghị rộn rã tiếng cười — Thương Hội cam kết tiếp tế cho đảo lâu dài!",
          wolfMemory: "Mùi hương liệu và tiếng cười ngoài bến cảng khiến cả làng ấm lòng.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "📦 CHUYẾN TÀU TIẾP TẾ ĐỒNG MINH",
            desc: "Thương Hội gửi tặng +22✦ Đức Tin, +30 Gỗ & +18★ Uy Danh cho đảo!",
            effect: { diamonds: 22, wood: 30, lootRarity: "rare", devotion: +4 },
          },
        },
        pragmatic: {
          title: "⚖ Ký khế ước chia sẻ tuyến hàng hải",
          tradeoff: "+32 Gỗ · +32 Đá · +22 Đức Tin · Mở Khế Ước Bền Vững",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: 0,
          traits: { diligence: +10, autonomy: +4 },
          storyOutcome: "Khế ước đôi bên cùng có lợi giúp kho tài nguyên đảo vững chắc qua nhiều mùa.",
          wolfMemory: "Ngài lập khế ước bền vững với những thương thuyền ngoài khơi.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 2,
            kind: "boon",
            title: "💰 CỔ TỨC THƯƠNG HỘI",
            desc: "Tuyến hàng hải ổn định mang về +20✦ Đức Tin & +20 Mana cho Đền Thờ.",
            effect: { diamonds: 20, mana: 20 },
          },
        },
        ruthless: {
          title: "⚔ Tịch thu phần hàng quý làm thuế bảo hộ",
          tradeoff: "+45 Gỗ · +35 Đá · +30% Linh Khí Sói · Ép lao dịch 24s",
          hiddenAlignment: -9,
          devotionDelta: -5,
          dreadDelta: +7,
          traits: { kindness: -9, autonomy: +5 },
          storyOutcome: "Thương Hội cắn răng nộp hàng quý — uy danh sắt thép của hòn đảo vang xa.",
          wolfMemory: "Thương nhân ngoài khơi phải nộp lễ trước khi rời bến của ta.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "⚓ LỆNH CẤM VẬN TRÊN BIỂN",
            desc: "Thương Hội cảnh báo hải tặc về đảo — kéo 1 trinh sát tới nhưng Sói thu thêm +18✦ Đức Tin chiến lợi phẩm.",
            effect: { diamonds: 18, dread: +4, spawnRaiders: 1 },
          },
        },
      },
    },
    {
      id: "pearl_tide_reckoning",
      tag: "mystic",
      requiresDilemma: "ocean_pearl",
      minWave: 4,
      title: "🦪 DUYÊN NGHIỆP: TRIỀU CƯỜNG NGỌC BIỂN",
      desc: "Đêm trăng tròn, mặt biển quanh đảo ánh lên sắc ngọc kỳ dị — hồi đáp cho cách Ngài từng đối xử với Viên Ngọc Đại Dương.",
      descByPast: {
        compassionate:
          "Viên Ngọc Ngài từng trả về đại dương nay tỏa ánh sáng dịu lành dọc bờ cát, gọi đàn linh ngư và phúc lành biển sâu!",
        pragmatic:
          "Viên Ngọc Ngài từng chia sẻ cùng bộ tộc nay cộng hưởng với thủy triều, mở ra nguồn linh khí ổn định.",
        ruthless:
          "Ánh sáng từ Viên Ngọc từng bị Ngài chiếm đoạt khuấy động sóng lớn — biển cả đòi câu trả lời!",
      },
      choices: {
        compassionate: {
          title: "🌊 Thả đèn nguyện cầu hòa hợp với đại dương",
          tradeoff: "+50 Đức Tin · +100 HP Đền Thờ · Tăng mạnh Hải Ân",
          hiddenAlignment: +8,
          devotionDelta: +7,
          dreadDelta: -4,
          traits: { spirituality: +10, kindness: +8 },
          storyOutcome: "Sóng biển lắng êm như gương — ánh ngọc ôm lấy đảo như lời chúc phúc cổ xưa.",
          wolfMemory: "Mặt biển sáng như bầu trời sao khi Ngài thả đèn tạ ơn đại dương.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "🐚 QUÀ TẶNG TỪ ĐÁY ĐẠI DƯƠNG",
            desc: "Thủy triều dâng 1 Thần Tích / +25★ Uy Danh & +24 Mana lên bãi cát!",
            effect: { lootRarity: "epic", mana: 24, devotion: +5 },
          },
        },
        pragmatic: {
          title: "🔮 Dẫn triều cường vào vòng cổ ngữ phòng thủ",
          tradeoff: "+30 Đức Tin · +30 Đá",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { spirituality: +8, diligence: +6 },
          storyOutcome: "Linh khí triều cường được thu gọn vào Đền Thờ một cách chừng mực và hiệu quả.",
          wolfMemory: "Ngài khéo léo mượn sức thủy triều mà không làm biển cả nổi giận.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 2,
            kind: "boon",
            title: "✨ TINH THỂ TRIỀU CƯỜNG",
            desc: "Bãi đá kết tinh thêm +20✦ Đức Tin & dân làm việc hứng khởi 20s.",
            effect: { diamonds: 20, cheerSeconds: 20 },
          },
        },
        ruthless: {
          title: "⚡ Rút cạn linh lực triều cường cho Sói Thần",
          tradeoff: "+45% Nộ · Sói +4% Trưởng Thành · Ép lao dịch 24s",
          hiddenAlignment: -9,
          devotionDelta: -5,
          dreadDelta: +7,
          traits: { spirituality: +6, kindness: -8 },
          storyOutcome: "Sói Thần hút trọn tinh hoa sóng dữ — uy lực bùng nổ dù đại dương gầm vang phẫn nộ!",
          wolfMemory: "Ta uống cạn linh lực của biển sâu — sóng dữ cũng phải run sợ!",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🌊 SÓNG DỮ PHẢN PHỆ",
            desc: "Biển gầm làm hao 10 Mana Đền Thờ nhưng đẩy chiến khí Sói lên +30% Linh Khí & +16✦ Đức Tin!",
            effect: { mana: -10, ultCharge: 30, diamonds: 16, dread: +5 },
          },
        },
      },
    },
    {
      id: "mercenary_oath_return",
      tag: "war",
      requiresDilemma: "mercenary_ship",
      minWave: 4,
      title: "⚔ DUYÊN NGHIỆP: CHIẾN THUYỀN ĐÁNH THUÊ TRỞ LẠI",
      desc: "Chiến thuyền đánh thuê từng ghé đảo năm xưa nay giương buồm trở lại giữa lúc biển động.",
      descByPast: {
        compassionate:
          "Đội lính đánh thuê từng cảm phục lòng bao dung của Ngài nay quay lại xin góp sức bảo vệ đảo!",
        pragmatic:
          "Thuyền trưởng đánh thuê quay lại theo hợp đồng cũ, sẵn sàng cung ứng vũ khí tốt với giá phải chăng.",
        ruthless:
          "Chiến thuyền từng bị Ngài khuất phục nay quay lại thách thức hoặc xin đầu quân dưới trướng Vương Lang.",
      },
      choices: {
        compassionate: {
          title: "🛡 Tiếp nhận họ thành hộ vệ bảo vệ bộ tộc",
          tradeoff: "+38 Đức Tin · Dân hăng say 25s · +85 HP Đền Thờ",
          hiddenAlignment: +7,
          devotionDelta: +6,
          dreadDelta: -3,
          traits: { kindness: +8, diligence: +6 },
          storyOutcome: "Những tay kiếm từng lang bạt nay tìm thấy mái nhà để bảo vệ!",
          wolfMemory: "Những chiến binh ngoài khơi cúi chào ta và đứng cạnh Dân Quân.",
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "⚔ LỜI THỀ HỘ VỆ BIỂN KHƠI",
            desc: "Đội hộ vệ rèn tặng Sói 1 Thần Tích / +18★ Uy Danh & +20 Lễ Hội cho làng!",
            effect: { lootRarity: "rare", festival: 20, devotion: +4 },
          },
        },
        pragmatic: {
          title: "⚖ Đổi lương thực lấy thép tốt & rèn ấn ký",
          tradeoff: "Tốn 15 Lúa · +36 Đá · +25% Nộ Sói",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +1,
          traits: { diligence: +8, autonomy: +5 },
          storyOutcome: "Thép tốt từ chiến thuyền giúp đảo củng cố phòng tuyến trước sóng lớn.",
          wolfMemory: "Vũ khí sắc bén đổi bằng lúa gạo — một giao dịch tỉnh táo.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 2,
            kind: "boon",
            title: "⚒ LÒ RÈN CỦNG CỐ",
            desc: "Thép rèn dôi dư mang về +20✦ Đức Tin & sửa +70 HP Đền Thờ.",
            effect: { diamonds: 20, altarHeal: 70 },
          },
        },
        ruthless: {
          title: "🔥 Ép họ phục tùng làm tiên phong cảm tử",
          tradeoff: "+50% Nộ Sói · Sói +3.5% Trưởng Thành · Ép lao dịch 24s",
          hiddenAlignment: -9,
          devotionDelta: -5,
          dreadDelta: +8,
          traits: { kindness: -9, autonomy: +6 },
          storyOutcome: "Đám đánh thuê run rẩy quỳ gối nộp kho báu để đổi lấy mạng sống!",
          wolfMemory: "Kẻ mạnh mới có quyền định đoạt luật lệ trên vùng biển này.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🏴‍☠️ TIẾNG VANG CHIẾN THUYỀN",
            desc: "Tàn dư đánh thuê bỏ trốn dẫn theo 1 Hải Tặc trinh sát nhưng để lại +20✦ Đức Tin!",
            effect: { diamonds: 20, spawnRaiders: 1, dread: +4 },
          },
        },
      },
    },
  ];

  function buildFateFollowupDilemma(id, fateChoices = {}) {
    const base = FATE_FOLLOWUP_DILEMMAS.find((d) => d.id === id);
    if (!base) return null;
    const pastBranch = base.requiresDilemma && fateChoices ? fateChoices[base.requiresDilemma] : null;
    const customDesc = pastBranch && base.descByPast && base.descByPast[pastBranch] ? base.descByPast[pastBranch] : base.desc;
    return {
      ...base,
      desc: customDesc,
      pastBranch: pastBranch || null,
      isFateFollowup: true,
    };
  }

  /* ==========================================================================
   * GÓI B — DI TÍCH LỰA CHỌN ĐẢO, TRỤC HẢI ÂN/HẢI NỘ & SÓI PHÁ GIỚI
   * ========================================================================== */
  const ISLAND_BOONS = {
    allied_harbor: {
      id: "allied_harbor",
      icon: "⚓",
      name: "Bến Cảng Đồng Minh",
      desc: "Di tích thiện duyên: +12% hồi Đức Tin & dân làng +10% tốc độ lao động.",
      buffs: { faithRegenMult: 1.12, workSpeedMult: 1.1 },
    },
    forged_pact: {
      id: "forged_pact",
      icon: "⚖",
      name: "Khế Ước Bền Vững",
      desc: "Di tích thực dụng: +15% Đức Tin cầu nguyện & giảm 10% Mana phép Mưa/Sét.",
      buffs: { diamondMult: 1.15, spellCostReducePct: 10 },
    },
    iron_scar: {
      id: "iron_scar",
      icon: "🔥",
      name: "Vết Sẹo Sắt Thép",
      desc: "Di tích thiết huyết: Sói +10% ATK & +12% tốc tích Nộ (Đền hồi HP chậm nhẹ).",
      buffs: { wolfAtkMult: 1.1, ultGainMult: 1.12, altarRegenMult: 0.85 },
    },
  };

  function computeIslandBoonBonuses(boonIds = []) {
    const res = {
      faithRegenMult: 1,
      workSpeedMult: 1,
      diamondMult: 1,
      spellCostReducePct: 0,
      wolfAtkMult: 1,
      ultGainMult: 1,
      altarRegenMult: 1,
    };
    if (!Array.isArray(boonIds)) return res;
    const seen = new Set();
    for (const id of boonIds) {
      if (seen.has(id) || !ISLAND_BOONS[id]) continue;
      seen.add(id);
      const b = ISLAND_BOONS[id].buffs || {};
      if (Number.isFinite(b.faithRegenMult)) res.faithRegenMult *= b.faithRegenMult;
      if (Number.isFinite(b.workSpeedMult)) res.workSpeedMult *= b.workSpeedMult;
      if (Number.isFinite(b.diamondMult)) res.diamondMult *= b.diamondMult;
      if (Number.isFinite(b.spellCostReducePct)) res.spellCostReducePct += b.spellCostReducePct;
      if (Number.isFinite(b.wolfAtkMult)) res.wolfAtkMult *= b.wolfAtkMult;
      if (Number.isFinite(b.ultGainMult)) res.ultGainMult *= b.ultGainMult;
      if (Number.isFinite(b.altarRegenMult)) res.altarRegenMult *= b.altarRegenMult;
    }
    return res;
  }

  function shiftSeaKarma(current, delta) {
    const cur = Number.isFinite(Number(current)) ? Number(current) : 0;
    const d = Number.isFinite(Number(delta)) ? Number(delta) : 0;
    return Math.max(-100, Math.min(100, Math.round(cur + d)));
  }

  function computeSeaKarmaState(seaKarma) {
    const val = Math.max(-100, Math.min(100, Math.round(Number(seaKarma) || 0)));
    if (val >= 30) {
      return {
        id: "sea_grace",
        value: val,
        icon: "🌊",
        label: "Hải Ân",
        desc: "Biển cả ôn hòa: lộc biển dạt bờ dày hơn, Kraken ít quấy phá hơn & tăng +15% Đức Tin.",
        treasureCadenceMult: 0.78,
        krakenStalkMult: 1.25,
        diamondMult: 1.0,
        rareLuckBonus: 0.1,
      };
    }
    if (val <= -30) {
      return {
        id: "sea_wrath",
        value: val,
        icon: "⛈",
        label: "Hải Nộ",
        desc: "Biển cả ghi thù: Kraken rình rập sớm hơn nhưng đánh lui hải thú thưởng đậm +25% Đức Tin & Uy Danh.",
        treasureCadenceMult: 1.0,
        krakenStalkMult: 0.72,
        diamondMult: 1.2,
        rareLuckBonus: 0.25,
      };
    }
    return {
      id: "sea_calm",
      value: val,
      icon: "⚓",
      label: "Biển Lặng",
      desc: "Mặt biển cân bằng giữa ân tình và sóng gió.",
      treasureCadenceMult: 1.0,
      krakenStalkMult: 1.0,
      diamondMult: 1.0,
      rareLuckBonus: 0,
    };
  }

  function buildWolfDefianceDilemma(actKey, actLabel) {
    const cleanLabel = actLabel || actKey || "lệnh cấm cũ";
    return {
      id: "wolf_defiance",
      tag: "trust",
      isWolfDefiance: true,
      defianceActKey: actKey || null,
      defianceActLabel: cleanLabel,
      title: "🐺 SÓI THỬ LÒNG: PHÁ GIỚI THÁNH CHỈ",
      desc: `Bị ràng buộc bởi quá nhiều lệnh cấm, Sói Thần bồn chồn bước qua ranh giới của Thánh Chỉ "${cleanLabel}" và ngước nhìn Ngài chờ phán quyết cuối cùng!`,
      choices: {
        compassionate: {
          title: `🕊 Bao dung & gỡ khóa Thánh Chỉ "${cleanLabel}"`,
          tradeoff: `Mở khóa lại "${cleanLabel}" thành Tự Quyết · +15 Gắn Kết · +5 Sùng Kính`,
          hiddenAlignment: +7,
          devotionDelta: +5,
          dreadDelta: -3,
          traits: { kindness: +8, autonomy: +10 },
          storyOutcome: `Ngài mỉm cười tháo bỏ ràng buộc "${cleanLabel}" — Sói vẫy đuôi đầy biết ơn!`,
          wolfMemory: `Ngài đã bao dung tháo gỡ lệnh cấm "${cleanLabel}" cho ta — ta tin Ngài tuyệt đối.`,
          wolfTone: "compassionate",
          echo: {
            delayWaves: 1,
            kind: "blessing",
            title: "💛 LÒNG TRUNG THÀNH BẤT DIỆT",
            desc: `Sau khi được Ngài bao dung gỡ khóa "${cleanLabel}", Sói hồi 40% Sức Khỏe & dân làng dâng +24 Đức Tin!`,
            effect: { healWolfPct: 40, mana: 24, devotion: +5 },
          },
        },
        pragmatic: {
          title: "⚖ Giữ lệnh cấm nhưng vuốt ve trấn an Sói",
          tradeoff: "Giữ nguyên Thánh Chỉ · +10 Gắn Kết · +22 Đức Tin · Tích 1 Mầm Dã Tính",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: 0,
          traits: { diligence: +6, autonomy: +4 },
          storyOutcome: "Sói hiểu ranh giới Ngài đặt ra nhưng cảm nhận được sự tôn trọng từ Bàn Tay Thần.",
          wolfMemory: "Ngài giữ vững quy tắc nhưng không nặng tay với ta.",
          wolfTone: "pragmatic",
          echo: {
            delayWaves: 1,
            kind: "boon",
            title: "🐾 KỶ LUẬT TRONG TIN TƯỞNG",
            desc: "Sói tuân lệnh êm thấm, mang về +25 Đức Tin & +25% Linh Khí sẵn sàng hộ đảo!",
            effect: { mana: 25, ultCharge: 25 },
          },
        },
        ruthless: {
          title: "🔥 Trấn áp uy quyền — không dung thứ phá giới!",
          tradeoff: "Giữ lệnh cấm sắt thép · +35% Linh Khí · Sói +3% Trưởng Thành · Ép lao dịch 22s",
          hiddenAlignment: -9,
          devotionDelta: -5,
          dreadDelta: +8,
          traits: { kindness: -10, diligence: +6, autonomy: -8 },
          storyOutcome: "Sói cúi gầm trước uy áp tuyệt đối — cơn bứt rứt hóa thành khí thế sắc lạnh!",
          wolfMemory: "Ta từng thử vượt ranh giới và phải cúi đầu trước uy quyền tuyệt đối của Ngài.",
          wolfTone: "ruthless",
          echo: {
            delayWaves: 1,
            kind: "twist",
            title: "🔥 BÓNG TỐI TRONG ÁNH MẮT SÓI",
            desc: "Sói trở nên uy áp lạ thường (+30% Linh Khí & +20★ Uy Danh) nhưng dân làng thêm phần e sợ.",
            effect: { ultCharge: 30, impressiveness: 20, dread: +5, devotion: -3 },
          },
        },
      },
    };
  }

  const ISLAND_ENDINGS = {
    sanctuary_of_dawn: {
      id: "sanctuary_of_dawn",
      icon: "☀️",
      title: "Thánh Địa Bình Minh",
      color: "#ffe27a",
      epilogue:
        "Qua mọi cơn sóng dữ, lòng từ bi của Ngài và Sói Thần đã biến hòn đảo thành miền đất hứa ngập tràn ánh sáng và đức tin tuyệt đối.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: +15% hồi Đức Tin & +35% tốc độ tu sửa Đền Thờ.",
      buffs: { faithRegenMult: 1.15, altarRegenMult: 1.35 },
    },
    obsidian_dominion: {
      id: "obsidian_dominion",
      icon: "🔥",
      title: "Đế Chế Hắc Triều",
      color: "#ff7259",
      epilogue:
        "Không một thế lực biển cả nào dám chống lại hòn đảo sắt thép này — bộ tộc phủ phục dưới uy quyền của Ngài và Sói Thần Bạo Chúa.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: Sói tăng mạnh uy lực & +15% tốc tích Linh Khí.",
      buffs: { wolfAtkMult: 1.12, ultGainMult: 1.15 },
    },
    wild_providence: {
      id: "wild_providence",
      icon: "✨",
      title: "Đảo Thiên Ý Tự Do",
      color: "#7ef2ff",
      epilogue:
        "Ngài trao quyền tự quyết cho Thiên Ý và Sói Thần — để bản năng hoang dã tự viết nên một huyền thoại độc nhất vô nhị giữa đại dương.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: +20% Lộc Biển trôi dạt & +12% Đức Tin khi dân cầu nguyện.",
      buffs: { rareLuckBonus: 0.2, faithRegenMult: 1.12 },
    },
    iron_republic: {
      id: "iron_republic",
      icon: "⚖",
      title: "Liên Minh Tự Lực",
      color: "#a8e6cf",
      epilogue:
        "Giữa công bằng và thử thách, bộ tộc đã trưởng thành bản lĩnh — sánh vai cùng Sói Thần vun đắp đảo mà chẳng cần khuất phục ai.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: Dân làng +15% tốc độ lao động & +10% sản lượng thu hoạch.",
      buffs: { workSpeedMult: 1.15, faithRegenMult: 1.08 },
    },
    silent_veil: {
      id: "silent_veil",
      icon: "🌑",
      title: "Đảo Sương Mù Im Lặng",
      color: "#c5a8ff",
      epilogue:
        "Nhiều lần Ngài chọn lặng im trên tầng mây — dân làng tự vượt qua hoài nghi để tồn tại, dệt nên truyền thuyết về Vị Thần Thầm Lặng.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: Giảm 15% hồi chiêu Phép Mưa/Sét & +12% hồi Đức Tin.",
      buffs: { spellCdMult: 0.85, faithRegenMult: 1.12 },
    },
    mythic_harmony: {
      id: "mythic_harmony",
      icon: "🌿",
      title: "Hòn Đảo Huyền Thoại",
      color: "#9bf5c2",
      epilogue:
        "Nhân từ, thực dụng và dã tính hòa quyện cân bằng — hòn đảo bước vào kỷ nguyên thịnh vượng như một khúc sử thi sống động giữa biển trời.",
      endlessBuffText: "Phúc Lành Vĩnh Viễn: +12% hồi Đức Tin & dân làng +10% tốc độ lao động.",
      buffs: { faithRegenMult: 1.12, workSpeedMult: 1.1 },
    },
  };

  function resolveIslandEnding(state = {}) {
    const doctrineId = state.doctrineId || "neutral";
    const dev = Number(state.devotion != null ? state.devotion : 55);
    const drd = Number(state.dread != null ? state.dread : 15);
    const wildMutationsCount = Math.max(0, Math.floor(Number(state.wildMutationsCount) || 0));
    const wildSparkCount = Math.max(0, Math.floor(Number(state.wildSparkCount) || 0));
    const totalIgnored = Math.max(0, Math.floor(Number(state.totalIgnored) || 0));

    if (totalIgnored >= 4) {
      return ISLAND_ENDINGS.silent_veil;
    }
    if (wildMutationsCount >= 2 || wildSparkCount >= 6) {
      return ISLAND_ENDINGS.wild_providence;
    }
    if (doctrineId === "good" && dev >= 72 && drd <= 32) {
      return ISLAND_ENDINGS.sanctuary_of_dawn;
    }
    if (doctrineId === "evil" && drd >= 55) {
      return ISLAND_ENDINGS.obsidian_dominion;
    }
    if (doctrineId === "neutral" && dev >= 45 && drd <= 50) {
      return ISLAND_ENDINGS.iron_republic;
    }
    return ISLAND_ENDINGS.mythic_harmony;
  }

  function appendChronicleEntry(list, entry = {}) {
    const arr = Array.isArray(list) ? list : [];
    const text = typeof entry.text === "string" ? entry.text.trim() : "";
    if (!text) return arr;
    const wave = Math.max(0, Math.floor(Number(entry.wave) || 0));
    const calendar = typeof entry.calendar === "string" ? entry.calendar.trim() : "";
    const icon = typeof entry.icon === "string" && entry.icon ? entry.icon : "📜";
    const tag = typeof entry.tag === "string" && entry.tag ? entry.tag : "destiny";
    const last = arr[arr.length - 1];
    if (last && last.wave === wave && last.calendar === calendar && last.text === text) return arr;
    arr.push({ wave, calendar, icon, tag, text });
    if (arr.length > 16) arr.splice(0, arr.length - 16);
    return arr;
  }

  global.BW2.TRIBE_TRAITS = TRIBE_TRAITS;
  global.BW2.WOLF_TEMPERAMENTS = WOLF_TEMPERAMENTS;
  global.BW2.WOLF_WILD_MUTATIONS = WOLF_WILD_MUTATIONS;
  global.BW2.SEASONAL_OMENS = SEASONAL_OMENS;
  global.BW2.FATE_FOLLOWUP_DILEMMAS = FATE_FOLLOWUP_DILEMMAS;
  global.BW2.ISLAND_BOONS = ISLAND_BOONS;
  global.BW2.ISLAND_ENDINGS = ISLAND_ENDINGS;
  global.BW2.GREY_DILEMMAS = GREY_DILEMMAS;
  global.BW2.SoulSystem = {
    TRIBE_TRAITS,
    WOLF_TEMPERAMENTS,
    WOLF_WILD_MUTATIONS,
    SEASONAL_OMENS,
    FATE_FOLLOWUP_DILEMMAS,
    ISLAND_BOONS,
    ISLAND_ENDINGS,
    rollNewIslandIdentity,
    rollWildMutation,
    rollSeasonalOmen,
    buildFateFollowupDilemma,
    computeIslandBoonBonuses,
    shiftSeaKarma,
    computeSeaKarmaState,
    buildWolfDefianceDilemma,
    resolveIslandEnding,
    appendChronicleEntry,
    GREY_DILEMMAS,
    createDefaultVillagePulse,
    normalizeVillagePulse,
    shiftVillagePulse,
    computeVillagePulseState,
    evaluateWolfQuirk,
    recordWolfMemory,
    recordObservedAct,
    buildWolfSoulThought,
    pickGreyDilemma,
    queueDelayedEcho,
    queueDynamicEcho,
    buildPetitionEcho,
    buildDecreeEcho,
    buildSilenceEcho,
    buildGodHandKarmaEcho,
    evaluatePulseThresholdEvent,
    popDueDelayedEcho,
    pickPendingOmenHint,
    getPacingPhase,
    pickVillagerChatter,
  };
})(window);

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

  const GREY_DILEMMAS = [
    {
      id: "shipwreck",
      title: "⛵ THUYỀN NẠN NHÂN GIỮA BÃO",
      desc: "Một con thuyền vỡ bánh lái dạt lên bãi cát. Thủy thủ cầu xin lương thực, nhưng trên mạn gỗ có dấu sơn hải tặc đã bị cạo mờ.",
      choices: {
        compassionate: {
          title: "Mở kho cứu cả đoàn",
          tradeoff: "-15 Lúa · +2 Dân mới",
          hiddenAlignment: +11,
          devotionDelta: +9,
          dreadDelta: -4,
          wolfMemory: "Thấy Ngài mở kho cứu kẻ lạ dạt bờ",
          wolfTone: "warm",
          storyOutcome: "Thủy thủ đoàn rơi lệ cúi đầu trước Đền Thờ và xin ở lại dựng nhà.",
          echo: {
            id: "echo_shipwreck_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🔨 DƯ ÂM THUYỀN NẠN NHÂN",
            desc: "Một thủy thủ năm xưa hóa ra là thợ rèn lão luyện, nay rèn tặng đảo 1 Ấn Ký Hiếm & +16💎!",
            effect: { diamonds: 16, lootRarity: "rare", devotion: +6 },
          },
        },
        pragmatic: {
          title: "Cứu người, giữ lại gỗ tàu",
          tradeoff: "-6 Lúa · +1 Dân · +22 Gỗ",
          hiddenAlignment: +2,
          devotionDelta: +3,
          dreadDelta: 0,
          wolfMemory: "Thấy Ngài xử lý vụ đắm tàu rất thực tế",
          wolfTone: "pragmatic",
          storyOutcome: "Đoàn người đồng ý đổi gỗ tàu lấy chỗ tá túc tạm qua cơn bão.",
          echo: {
            id: "echo_shipwreck_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🧭 BẢN ĐỒ LUỒNG CÁ CŨ",
            desc: "Người thủy thủ ở lại chỉ điểm bãi bồi trù phú: +20 Lúa & +12💎!",
            effect: { grain: 20, diamonds: 12, devotion: +3 },
          },
        },
        ruthless: {
          title: "Trưng thu toàn bộ khoang hàng",
          tradeoff: "+26💎 · +45 Gỗ",
          hiddenAlignment: -12,
          devotionDelta: -6,
          dreadDelta: +11,
          wolfMemory: "Thấy Ngài tịch thu sạch hàng của kẻ yếu thế",
          wolfTone: "fierce",
          storyOutcome: "Dân làng lặng lẽ khuân chiến lợi phẩm về kho dưới ánh nhìn e dè.",
          echo: {
            id: "echo_shipwreck_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "⚔ ĐỒNG BỌN TÌM ĐẾN TRẢ THÙ",
            desc: "2 tên cướp biển truy dấu khoang hàng cũ dạt vào bờ, nhưng mang theo +18💎 tiền chuộc!",
            effect: { spawnRaiders: 2, diamonds: 18, dread: +5 },
          },
        },
      },
    },
    {
      id: "ancient_shrine",
      title: "⛩ MẠCH CỔ NGỮ THỨC GIẤC",
      desc: "Khói lam bốc lên từ vết nứt đá cổ giữa đảo. Trưởng làng lo mạch đất bất ổn, còn Sói Thần đứng chăm chú lắng nghe tiếng rì rầm.",
      choices: {
        compassionate: {
          title: "Khấn lễ thanh tẩy mạch đất",
          tradeoff: "+50 Niềm Tin · Hồi đầy HP đảo",
          hiddenAlignment: +11,
          devotionDelta: +10,
          dreadDelta: -5,
          wolfMemory: "Cảm nhận ánh sáng ấm áp từ tế đàn cổ",
          wolfTone: "warm",
          storyOutcome: "Hương khói dịu mát lan khắp làng, mọi vết nứt trên nhà cửa dần lành lại.",
          echo: {
            id: "echo_shrine_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🏮 MẠCH ĐẤT KHỞI SẮC",
            desc: "Nơi thanh tẩy nở hoa sáng đêm: +25% tích lũy Lễ Hội & +25 Niềm Tin!",
            effect: { mana: 25, festival: 25, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Dẫn một phần linh khí vào đền",
          tradeoff: "+28 Niềm Tin · +2.5% Lớn",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: +1,
          wolfMemory: "Cùng Ngài điều tiết dòng cổ ngữ thận trọng",
          wolfTone: "pragmatic",
          storyOutcome: "Dòng linh khí được chia đều giữa đền thờ và Sói Thần mà không gây chấn động.",
          echo: {
            id: "echo_shrine_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "✨ MẠCH LINH KHÍ ỔN ĐỊNH",
            desc: "Cổ ngữ tự điều hòa mang lại +24 Niềm Tin & hồi 30% HP cho Sói Thần.",
            effect: { mana: 24, healWolfPct: 30 },
          },
        },
        ruthless: {
          title: "Rút cạn tà lực cổ đại",
          tradeoff: "+5% Lớn · +1 Rương Hiếm",
          hiddenAlignment: -13,
          devotionDelta: -5,
          dreadDelta: +12,
          wolfMemory: "Uống dòng tà lực rực cháy từ vết nứt đá cổ",
          wolfTone: "fierce",
          storyOutcome: "Vết nứt tắt lịm thành tro xám khi luồng sức mạnh dữ dội tràn vào thân Sói.",
          echo: {
            id: "echo_shrine_ruthless",
            delayWaves: 2,
            kind: "twist",
            title: "🌑 DƯ CHẤN CỔ NGỮ",
            desc: "Đất đá rung nhẹ làm hao -15 Niềm Tin, nhưng bản năng Sói bùng lên +35% Nộ!",
            effect: { mana: -15, ultCharge: 35, dread: +4 },
          },
        },
      },
    },
    {
      id: "refugee_traders",
      title: "🏺 THƯƠNG THUYỀN HÀNG LẬU",
      desc: "Một đoàn buôn đêm xin cập bến đổi cổ vật lấy lương thực. Người gác bờ nghi họ mang hàng cấm từ vùng biển hắc ám.",
      choices: {
        compassionate: {
          title: "Mở chợ công khai, bảo hộ họ",
          tradeoff: "+22💎 · Dân hăng say 22s",
          hiddenAlignment: +10,
          devotionDelta: +8,
          dreadDelta: -3,
          wolfMemory: "Thích không khí nhộn nhịp khi thương thuyền cập bến",
          wolfTone: "warm",
          storyOutcome: "Chợ đêm sáng đèn bên bờ cát, dân làng phấn khởi trao đổi sản vật.",
          echo: {
            id: "echo_traders_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🎁 THƯƠNG NHÂN QUAY LẠI",
            desc: "Đoàn buôn giữ chữ tín quay về biếu đảo +22💎 & +22 Lúa ngon!",
            effect: { diamonds: 22, grain: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Kiểm tra hàng, thu thuế vừa phải",
          tradeoff: "+14💎 · +30 Gỗ · +20 Đá",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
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
          tradeoff: "+55 Gỗ · +40 Đá · +18💎",
          hiddenAlignment: -12,
          devotionDelta: -7,
          dreadDelta: +12,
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
      title: "🔮 VIÊN NGỌC HẢI THẦN RẠN NỨT",
      desc: "Thủy triều cuốn lên viên ngọc biển nứt nhẹ, tỏa ánh sáng kỳ dị khiến bầy chim biển bay tán loạn.",
      choices: {
        compassionate: {
          title: "Đặt ngọc lên bệ đền hộ đảo",
          tradeoff: "+42 Niềm Tin · Khiên Sói 14s",
          hiddenAlignment: +11,
          devotionDelta: +9,
          dreadDelta: -4,
          wolfMemory: "Được ánh sáng ngọc biển bao bọc quanh thân",
          wolfTone: "warm",
          storyOutcome: "Ánh ngọc dịu xuống thành vầng hào quang che chở cả ngôi đền.",
          echo: {
            id: "echo_pearl_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🌊 THỦY TRIỀU BAN LỘC",
            desc: "Biển lặng dạt lên bãi cát 1 Ấn Ký Hiếm lấp lánh sương muối!",
            effect: { lootRarity: "rare", devotion: +5 },
          },
        },
        pragmatic: {
          title: "Mài mảnh ngọc chia cho dân quân",
          tradeoff: "+24 Niềm Tin · +16💎",
          hiddenAlignment: +2,
          devotionDelta: +4,
          dreadDelta: 0,
          wolfMemory: "Nhìn dân quân đeo mảnh ngọc sáng tập luyện",
          wolfTone: "pragmatic",
          storyOutcome: "Mỗi binh sĩ giữ một mảnh ngọc sáng để vững tay giáo trước đêm tối.",
          echo: {
            id: "echo_pearl_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🛡 DÂN QUÂN VỮNG TÂM",
            desc: "Khí thế bảo vệ đảo dâng cao: +22 Niềm Tin & dân làm việc hứng khởi 18s.",
            effect: { mana: 22, cheerSeconds: 18 },
          },
        },
        ruthless: {
          title: "Ép Sói nuốt trọn lõi ngọc",
          tradeoff: "+40% Nộ · +4% Lớn",
          hiddenAlignment: -13,
          devotionDelta: -5,
          dreadDelta: +10,
          wolfMemory: "Cảm thấy sức nóng biển sâu cuộn trào trong lồng ngực",
          wolfTone: "fierce",
          storyOutcome: "Sói Thần tru dài rung chuyển mặt nước; sóng ngoài khơi lập tức cuộn đen.",
          echo: {
            id: "echo_pearl_ruthless",
            delayWaves: 1,
            kind: "twist",
            title: "🌊 SÓNG DỮ TRỖI DẬY",
            desc: "Luồng khí ngọc kéo 2 Hải Tặc trinh sát tới bờ, để lại +18💎 khi bị đánh bại!",
            effect: { spawnRaiders: 2, diamonds: 18, dread: +4 },
          },
        },
      },
    },
    {
      id: "harbor_fever",
      title: "🌫 CƠN SỐT CẢNG CŨ",
      desc: "Vài ngư dân phát sốt sau đêm sương muối dày đặc. Kho lúa đang cần giữ lại cho mùa phòng thủ sắp tới.",
      choices: {
        compassionate: {
          title: "Chia lúa nấu cháo chữa tận tình",
          tradeoff: "-18 Lúa · Hồi đầy HP toàn dân",
          hiddenAlignment: +12,
          devotionDelta: +11,
          dreadDelta: -5,
          wolfMemory: "Nằm canh bên mái nhà người bệnh suốt đêm",
          wolfTone: "warm",
          storyOutcome: "Khói bếp nghi ngút quanh đền; tiếng ho dần lắng xuống trước rạng đông.",
          echo: {
            id: "echo_fever_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "💚 NGƯ DÂN KHỎI BỆNH CẢM TẠ",
            desc: "Những người được cứu dâng lên +28 Niềm Tin & +16💎 từ mẻ lưới đầu tiên!",
            effect: { mana: 28, diamonds: 16, devotion: +6 },
          },
        },
        pragmatic: {
          title: "Cách ly bờ cát, phát phần vừa đủ",
          tradeoff: "-8 Lúa · Hồi nửa HP dân",
          hiddenAlignment: +1,
          devotionDelta: +2,
          dreadDelta: +2,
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
      title: "🗡 KẺ ĐÀO NGŨ XIN HÀNG",
      desc: "Một tên hải tặc bị thương bò lên bãi cát, hứa chỉ lộ đường đổ bộ của hạm đội nếu được tha mạng.",
      choices: {
        compassionate: {
          title: "Tha thứ & cho gia nhập làng",
          tradeoff: "-10 Lúa · +1 Dân mới",
          hiddenAlignment: +10,
          devotionDelta: +7,
          dreadDelta: -3,
          wolfMemory: "Ngửi mùi thuốc súng trên người dân mới được tha thứ",
          wolfTone: "curious",
          storyOutcome: "Kẻ đào ngũ bẻ gãy đoản đao ném xuống cát, thề sẽ cày cuốc chuộc lỗi.",
          echo: {
            id: "echo_defector_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🗺 MẬT BÁO TỪ NGƯỜI CŨ",
            desc: "Hắn chỉ điểm kho giấu hàng của cướp biển: +28 Niềm Tin & +20% Nộ Sói!",
            effect: { mana: 28, ultCharge: 20, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Lấy tin tình báo rồi trục xuất",
          tradeoff: "+16💎 · +20 Niềm Tin",
          hiddenAlignment: -1,
          devotionDelta: +2,
          dreadDelta: +3,
          wolfMemory: "Áp giải kẻ lạ rời khỏi bãi cát trong im lặng",
          wolfTone: "pragmatic",
          storyOutcome: "Bạn giữ được bí mật của hạm đội mà không để kẻ đáng ngờ ở lại trong làng.",
          echo: {
            id: "echo_defector_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "⛏ MỎ ĐÁ BÍ MẬT",
            desc: "Theo bản đồ thu được, thợ mỏ khai thác thêm +28 Đá & +12💎.",
            effect: { stone: 28, diamonds: 12 },
          },
        },
        ruthless: {
          title: "Xử thị uy ngay trước bờ biển",
          tradeoff: "+30% Nộ · +22💎",
          hiddenAlignment: -14,
          devotionDelta: -8,
          dreadDelta: +14,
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
      title: "🥚 TRỨNG HẢI QUÁI TRÊN BỜ CÁT",
      desc: "Lũ trẻ nhặt được quả trứng phát sáng đỏ ấm bên ghềnh đá. Sói Thần khịt mũi tỏ vẻ vừa cảnh giác vừa thích thú.",
      choices: {
        compassionate: {
          title: "Trả trứng về biển sâu",
          tradeoff: "+36 Niềm Tin · +12% Lễ Hội",
          hiddenAlignment: +10,
          devotionDelta: +8,
          dreadDelta: -4,
          wolfMemory: "Tiếc nuối nhìn quả trứng sáng trôi xa theo sóng",
          wolfTone: "curious",
          storyOutcome: "Con sóng lớn nhẹ nhàng đón quả trứng chìm xuống lòng đại dương yên ả.",
          echo: {
            id: "echo_egg_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🐚 MÓN QUÀ TỪ ĐÁY BIỂN",
            desc: "Sáng sớm bãi cát lấp lánh +22💎 san hô ngọc do thủy triều đưa vào!",
            effect: { diamonds: 22, devotion: +5 },
          },
        },
        pragmatic: {
          title: "Giao thợ nghiên cứu vỏ trứng",
          tradeoff: "+28 Đá · +14💎",
          hiddenAlignment: 0,
          devotionDelta: +2,
          dreadDelta: +2,
          wolfMemory: "Ngồi xem thợ làng gõ thử lớp vỏ cứng lạ thường",
          wolfTone: "pragmatic",
          storyOutcome: "Lớp vỏ khoáng chất kỳ lạ trở thành vật liệu gia cố quý giá cho xưởng rèn.",
          echo: {
            id: "echo_egg_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "🏛 GIA CỐ ĐỀN THỜ",
            desc: "Bột vỏ biển giúp tường đền bền chắc hơn: +70 HP Đền & +16 Niềm Tin.",
            effect: { altarHeal: 70, mana: 16 },
          },
        },
        ruthless: {
          title: "Cho Sói nuốt sống tăng bản năng",
          tradeoff: "+4.5% Lớn · +25% Nộ",
          hiddenAlignment: -12,
          devotionDelta: -5,
          dreadDelta: +11,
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
      title: "📜 HẦM VÀNG DƯỚI MỘ CỔ",
      desc: "Thợ mỏ đào trúng kho vàng cũ cạnh bia đá tiền nhân. Dân làng chia rẽ giữa việc lấp lại giữ sự tôn nghiêm hay khai quật phục vụ phòng thủ.",
      choices: {
        compassionate: {
          title: "Lập bia tưởng niệm, lấp hầm lại",
          tradeoff: "+45 Niềm Tin · +20% Lễ Hội",
          hiddenAlignment: +11,
          devotionDelta: +10,
          dreadDelta: -5,
          wolfMemory: "Cúi đầu lặng im cùng dân làng trước bia đá cổ",
          wolfTone: "warm",
          storyOutcome: "Trưởng làng xúc động thắp hương; cả đảo ngập trong cảm giác an yên sâu lắng.",
          echo: {
            id: "echo_ledger_compassionate",
            delayWaves: 2,
            kind: "blessing",
            title: "🕯 LÒNG DÂN VỮNG NHƯ BÀN THẠCH",
            desc: "Dân tự nguyện quyên góp +18💎 & +10 Kính Yêu để xây dựng đảo!",
            effect: { diamonds: 18, devotion: +10 },
          },
        },
        pragmatic: {
          title: "Chỉ lấy dụng cụ rèn, giữ nguyên mộ",
          tradeoff: "+35 Đá · +30 Gỗ",
          hiddenAlignment: +1,
          devotionDelta: +3,
          dreadDelta: +1,
          wolfMemory: "Thấy Ngài tôn trọng ranh giới giữa sống và chết",
          wolfTone: "pragmatic",
          storyOutcome: "Cả phe bảo thủ lẫn thợ rèn đều gật đầu chấp thuận cách giải quyết dung hòa.",
          echo: {
            id: "echo_ledger_pragmatic",
            delayWaves: 1,
            kind: "boon",
            title: "⚒ DỤNG CỤ CỔ HỮU DỤNG",
            desc: "Thợ làng chế tác mượt tay hơn: +14💎 & tăng tốc lao động 18s.",
            effect: { diamonds: 14, cheerSeconds: 18 },
          },
        },
        ruthless: {
          title: "Khai quật sạch kho báu ngay đêm nay",
          tradeoff: "+36💎 · +30 Gỗ",
          hiddenAlignment: -13,
          devotionDelta: -9,
          dreadDelta: +13,
          wolfMemory: "Nghe tiếng cuốc xẻng vang lạnh giữa đêm khuya",
          wolfTone: "fierce",
          storyOutcome: "Kim cương chất đầy hòm, nhưng sương lạnh kéo về khiến dân không dám ra đường đêm.",
          echo: {
            id: "echo_ledger_ruthless",
            delayWaves: 2,
            kind: "unrest",
            title: "👻 ÁM ẢNH ĐÊM KHUYA",
            desc: "Dân làng bất an nhắc lại chuyện mộ cổ (-14 Niềm Tin · +7 Khiếp Sợ).",
            effect: { mana: -14, dread: +7 },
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
      hint = "Dân làng hết lòng tin yêu (+8% năng suất · +14% Niềm Tin tự nhiên).";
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

  function recordWolfMemory(creature, text, tone = "pragmatic", wave = 0) {
    if (!creature || !text) return [];
    if (!Array.isArray(creature.wolfMemories)) creature.wolfMemories = [];
    const clean = String(text).trim();
    if (!clean) return creature.wolfMemories;
    if (creature.wolfMemories[0] && creature.wolfMemories[0].text === clean) {
      creature.wolfMemories[0].wave = Math.max(0, Math.floor(Number(wave) || 0));
      return creature.wolfMemories;
    }
    creature.wolfMemories.unshift({
      text: clean,
      tone: tone || "pragmatic",
      wave: Math.max(0, Math.floor(Number(wave) || 0)),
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

  function pickGreyDilemma(lastId = null, forceId = null) {
    if (forceId) {
      const exact = GREY_DILEMMAS.find((d) => d.id === forceId);
      if (exact) return exact;
    }
    const pool = GREY_DILEMMAS.filter((d) => d.id !== lastId);
    const list = pool.length > 0 ? pool : GREY_DILEMMAS;
    return list[Math.floor(Math.random() * list.length)];
  }

  function queueDelayedEcho(queue, dilemmaId, branchKey, currentWave) {
    const list = Array.isArray(queue) ? queue : [];
    const dilemma = GREY_DILEMMAS.find((d) => d.id === dilemmaId);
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
    const entry = {
      id: choice.echo.id,
      sourceDilemmaId: dilemma.id,
      branch: normBranch,
      triggerWave: baseWave + Math.max(1, Math.floor(choice.echo.delayWaves || 1)),
      resolved: false,
    };
    // Tránh xếp trùng đúng 1 echo chưa kích hoạt
    if (!list.some((e) => e && !e.resolved && e.id === entry.id)) {
      list.push(entry);
    }
    return entry;
  }

  function popDueDelayedEcho(queue, clearedWave) {
    if (!Array.isArray(queue) || queue.length === 0) return null;
    const w = Math.max(0, Math.floor(Number(clearedWave) || 0));
    const idx = queue.findIndex((e) => e && !e.resolved && Number(e.triggerWave) <= w);
    if (idx === -1) return null;
    const item = queue[idx];
    item.resolved = true;
    queue.splice(idx, 1);
    const dilemma = GREY_DILEMMAS.find((d) => d.id === item.sourceDilemmaId);
    const choice = dilemma && dilemma.choices ? dilemma.choices[item.branch] : null;
    if (!choice || !choice.echo) return null;
    return {
      ...choice.echo,
      sourceDilemmaId: item.sourceDilemmaId,
      branch: item.branch,
      triggerWave: item.triggerWave,
    };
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

  global.BW2.GREY_DILEMMAS = GREY_DILEMMAS;
  global.BW2.SoulSystem = {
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
    popDueDelayedEcho,
    getPacingPhase,
    pickVillagerChatter,
  };
})(window);

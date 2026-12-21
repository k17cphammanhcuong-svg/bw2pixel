import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import "../js/orientation_lock.js";

const { shouldLockPortrait } = globalThis.BW2OrientationLock;

function loadBrowserScripts(scriptFiles) {
  const sandbox = {
    window: null,
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Boolean,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    performance: { now: () => 1000 },
    document: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          imageSmoothingEnabled: false,
          fillStyle: "",
          strokeStyle: "",
          lineWidth: 1,
          fillRect() {},
          strokeRect() {},
          clearRect() {},
          beginPath() {},
          arc() {},
          ellipse() {},
          moveTo() {},
          lineTo() {},
          quadraticCurveTo() {},
          closePath() {},
          fill() {},
          stroke() {},
          save() {},
          restore() {},
          translate() {},
          scale() {},
          rotate() {},
          drawImage() {},
          setLineDash() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
          measureText: () => ({ width: 50 }),
          fillText() {},
          strokeText() {},
        }),
      }),
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.BW2 = {
    createOffscreen: (w, h) => {
      const c = sandbox.document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    },
  };
  const ctx = vm.createContext(sandbox);
  for (const rel of scriptFiles) {
    const abs = path.resolve(process.cwd(), rel);
    const code = fs.readFileSync(abs, "utf8");
    vm.runInContext(code, ctx, { filename: rel });
  }
  return sandbox;
}

test("iPhone and mobile portrait locking rules", () => {
  const iphoneUA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
  const androidUA =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36";
  const desktopUA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36";

  // iPhone Portrait -> MUST LOCK
  assert.equal(
    shouldLockPortrait({ width: 390, height: 844, isTouch: true, isCoarsePointer: true, userAgent: iphoneUA }),
    true
  );
  // iPhone 15 Pro Max Portrait -> MUST LOCK
  assert.equal(
    shouldLockPortrait({ width: 430, height: 932, isTouch: true, isCoarsePointer: true, userAgent: iphoneUA }),
    true
  );
  // iPhone Landscape -> MUST UNLOCK
  assert.equal(
    shouldLockPortrait({ width: 844, height: 390, isTouch: true, isCoarsePointer: true, userAgent: iphoneUA }),
    false
  );
  assert.equal(
    shouldLockPortrait({ width: 932, height: 430, isTouch: true, isCoarsePointer: true, userAgent: iphoneUA }),
    false
  );
  // Android phone Portrait -> MUST LOCK, Landscape -> UNLOCK
  assert.equal(
    shouldLockPortrait({ width: 412, height: 915, isTouch: true, isCoarsePointer: true, userAgent: androidUA }),
    true
  );
  assert.equal(
    shouldLockPortrait({ width: 915, height: 412, isTouch: true, isCoarsePointer: true, userAgent: androidUA }),
    false
  );
  // Phone portrait emulation without touch -> MUST LOCK
  assert.equal(
    shouldLockPortrait({ width: 390, height: 844, isTouch: false, isCoarsePointer: false, userAgent: desktopUA }),
    true
  );
  // Desktop viewports -> NEVER LOCK
  assert.equal(
    shouldLockPortrait({ width: 1440, height: 900, isTouch: false, isCoarsePointer: false, userAgent: desktopUA }),
    false
  );
  assert.equal(
    shouldLockPortrait({ width: 800, height: 900, isTouch: false, isCoarsePointer: false, userAgent: desktopUA }),
    false
  );
});

test("EquipmentManager.syncNextUidFromState prevents UID collisions after loading saves", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js"]);
  const { EquipmentManager } = sb.BW2;
  const eq = new EquipmentManager();

  eq.equipped.armor = { uid: "eq_42_abc", slot: "armor", rarity: "epic", level: 2 };
  eq.inventory.push({ uid: "eq_77_xyz", slot: "claw", rarity: "mythic", level: 5 });
  eq.syncNextUidFromState();

  const fresh = eq.createItem({ slot: "crest", rarity: "rare" });
  const match = /^eq_(\d+)_/.exec(fresh.uid);
  assert.ok(match, "Fresh item UID should match eq_<num>_<rand>");
  assert.ok(parseInt(match[1], 10) >= 78, `Expected UID index >= 78, got ${match[1]}`);
  assert.equal(eq.selectedItemId, "eq_77_xyz");
});

test("Enemy hitting Altar at 0 Mana steals exactly 5 wood and 5 grain (no double grain loss)", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/combat.js"]);
  const { Enemy } = sb.BW2;

  const enemy = new Enemy({
    kind: "raider",
    x: 500,
    y: 500,
    sprites: {},
    landingTarget: { x: 500, y: 500 },
  });
  enemy.hasLanded = true;
  enemy.attackCooldown = 0;

  const village = {
    mana: 0,
    wood: 50,
    grain: 50,
    festivalBlessing: 20,
    buildings: [],
    altar: { x: 505, y: 500 },
  };
  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.2,
  };

  enemy.update(0.05, {
    island,
    creature: null,
    villagers: [],
    village,
    resources: [],
    militia: [],
  });

  assert.equal(village.wood, 45, "Should deduct exactly 5 wood");
  assert.equal(village.grain, 45, "Should deduct exactly 5 grain, not 10");
  assert.equal(village.festivalBlessing, 14, "Should deduct 6 festival blessing");
});

test("WaveManager keeps boss-summoned minions on land even near the shoreline", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/combat.js"]);
  const { Enemy, WaveManager } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: (x, y) => x <= 510 && y <= 510 && x >= 100 && y >= 100,
    getIslandField: () => 0.5,
  };

  const wm = new WaveManager(island);
  wm.state = "ACTIVE";
  wm.waveNumber = 3;

  const boss = new Enemy({
    kind: "boss",
    x: 500,
    y: 500,
    sprites: wm.sprites,
    landingTarget: { x: 500, y: 500 },
  });
  boss.hasLanded = true;
  boss.pendingSummons = 2;
  wm.enemies.push(boss);

  wm.update(0.016, {
    island,
    creature: null,
    villagers: [],
    village: { buildings: [], altar: { x: 400, y: 400 }, mana: 50, wood: 50, grain: 50, festivalBlessing: 10 },
    resources: [],
    militia: [],
  });

  const minions = wm.enemies.filter((e) => e.kind === "raider");
  assert.equal(minions.length, 2);
  for (const m of minions) {
    assert.equal(island.isOnLand(m.x, m.y), true, `Summoned minion at (${m.x}, ${m.y}) must be on land`);
  }
});

test("BW2Blessings provides all 20 combat effects, prioritizes unmaxed cards, and backfills with 3 Transcendent cards", () => {
  const sb = loadBrowserScripts(["js/blessings.js"]);
  const { BLESSING_DEFS, BLESSING_ORDER, TRANSCENDENT_DEFS, TRANSCENDENT_ORDER, rollBlessingChoices, computeBlessingBonuses } = sb.BW2Blessings;

  const ids = Object.keys(BLESSING_DEFS).sort();
  assert.deepEqual(ids, [
    "atk_speed",
    "atk_up",
    "burn_dot",
    "chain_lightning",
    "cleave",
    "combat_regen",
    "combo_barrier",
    "corpse_blast",
    "crit_up",
    "def_up",
    "frost_aura",
    "frost_bite",
    "hp_up",
    "lifesteal",
    "loot_luck",
    "soul_harvest",
    "swarm_ward",
    "thorns_armor",
    "ult_haste",
    "undying_will",
  ]);
  assert.equal(BLESSING_ORDER.length, 20);
  assert.deepEqual(Array.from(TRANSCENDENT_ORDER), ["transcend_power", "transcend_vault", "transcend_revive"]);
  assert.equal(Object.keys(TRANSCENDENT_DEFS).length, 3);

  const choices = rollBlessingChoices({}, 3, () => 0.37);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((c) => c.id)).size, 3, "Rolled choices must be unique");
  assert.ok(choices.every((c) => !c.isInfinite), "Fresh draft draws from 20 regular blessings");

  // Under MAX_BLESSING_SLOTS (15): maxing 1 blessing still draws unmaxed normal blessings without duplicating the maxed one
  const ownedOneMax = { cleave: BLESSING_DEFS.cleave.maxStack };
  const partialRoll = rollBlessingChoices(ownedOneMax, 3, () => 0.5);
  assert.equal(partialRoll.length, 3);
  assert.ok(partialRoll.every((c) => !c.isInfinite && c.id !== "cleave"), "Never rolls an already-maxed blessing");

  // Reaching MAX_BLESSING_SLOTS (15 total normal stacks) -> backfills all 3 slots with infinite Transcendent cards
  const cappedFifteen = { atk_up: 4, hp_up: 4, crit_up: 4, atk_speed: 3 };
  const cappedRoll = rollBlessingChoices(cappedFifteen, 3, () => 0.5);
  assert.equal(cappedRoll.length, 3);
  assert.ok(cappedRoll.every((c) => c.isInfinite === true), "At 15/15 normal stacks, all 3 rolled cards are Transcendent");

  // Max out all 20 blessings -> returns all 3 infinite Transcendent cards
  const allMax = {};
  for (const id of BLESSING_ORDER) allMax[id] = BLESSING_DEFS[id].maxStack;
  const fullRoll = rollBlessingChoices(allMax, 3, () => 0.2);
  assert.equal(fullRoll.length, 3);
  assert.ok(fullRoll.every((c) => c.isInfinite === true));
  assert.deepEqual(Array.from(fullRoll.map((c) => c.id)).sort(), ["transcend_power", "transcend_revive", "transcend_vault"]);

  // Verify bonuses calculation across all 13 blessings
  const b = computeBlessingBonuses({
    cleave: 2,
    chain_lightning: 2,
    atk_up: 3,
    def_up: 2,
    hp_up: 2,
    atk_speed: 3,
    crit_up: 2,
    lifesteal: 3,
    frost_bite: 2,
    burn_dot: 3,
    ult_haste: 2,
    loot_luck: 4,
    combat_regen: 2,
  });
  assert.equal(b.cleaveRadius, 127);
  assert.ok(Math.abs(b.cleaveDmgMult - 0.59) < 0.001);
  assert.ok(Math.abs(b.chainChance - 0.5) < 0.001);
  assert.equal(b.chainTargets, 4);
  assert.ok(Math.abs(b.atkPctMult - 1.54) < 0.001);
  assert.equal(b.damageReduceBonus, 18);
  assert.equal(b.reflectBonus, 12 + 16, "def_up (2*6) + combat_regen (2*8) reflect");
  assert.ok(Math.abs(b.hpPctMult - 1.4) < 0.001);
  assert.ok(Math.abs(b.atkSpeedMult - 1.54) < 0.001);
  assert.equal(b.critChanceBonus, 24);
  assert.ok(Math.abs(b.critDmgMultBonus - 0.3) < 0.001);
  assert.equal(b.lifestealPct, 15);
  assert.equal(b.frostSlowPct, 24);
  assert.equal(b.frostSlowDuration, 2.5);
  assert.ok(Math.abs(b.burnPctPerSec - 6.6) < 0.01);
  assert.equal(b.burnDuration, 3.0);
  assert.equal(b.ultHastePct, 32);
  assert.equal(b.diamondBonusPct, 48);
  assert.ok(Math.abs(b.rareDropBonus - 0.16) < 0.001);
  assert.equal(b.combatRegenPerSec, 5);
});

test("Village building adjacency synergies and blueprint preview work for all 4 combos", () => {
  const sb = loadBrowserScripts(["js/blessings.js"]);
  const { computeBuildingSynergies, previewBlueprintSynergies } = sb.BW2Blessings;

  const altar = { x: 500, y: 500 };
  const buildings = [
    { id: "h1", type: "house", x: 600, y: 500, alive: true, built: true },
    { id: "h2", type: "house", x: 620, y: 540, alive: true, built: true },
    { id: "m1", type: "market", x: 640, y: 510, alive: true, built: true },
    { id: "sh1", type: "shrine", x: 350, y: 500, alive: true, built: true },
    { id: "tw1", type: "tower", x: 420, y: 520, alive: true, built: true },
    { id: "gr1", type: "granary", x: 500, y: 760, alive: true, built: true },
    { id: "dk1", type: "dock", x: 520, y: 880, alive: true, built: true },
    { id: "sc1", type: "school", x: 560, y: 580, alive: true, built: true },
  ];

  const syn = computeBuildingSynergies(buildings, altar);
  assert.equal(syn.byId.m1.marketHouseBonus, 4, "Market near 2 houses gets +4 diamonds");
  assert.equal(syn.byId.tw1.towerArcane, true, "Tower near Shrine gets Arcane bounce");
  assert.equal(syn.byId.dk1.portBonus, true, "Dock near Granary gets harvest bonus");
  assert.equal(syn.byId.gr1.portBonus, true, "Granary near Dock gets harvest bonus");
  assert.equal(syn.byId.sc1.sacredAcademy, true, "School near Altar gets Academy mana & spell bonus");
  assert.ok(syn.academyManaRegen >= 1.2);
  assert.ok(syn.academyLearnBonus >= 0.15);

  const preview = previewBlueprintSynergies("tower", 400, 510, buildings, altar);
  assert.ok(preview.some((l) => l.label.includes("Pháo Đài Thần Lực")));
});

test("TownAltar HP scales with Shrines/Wonders, takes damage, triggers defeat at 0 HP, and repairs", () => {
  const sb = loadBrowserScripts(["js/blessings.js", "js/entities.js", "js/village.js", "js/combat.js"]);
  const { TownAltar, Enemy } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  assert.equal(altar.maxHp, 600);
  assert.equal(altar.hp, 600);

  altar.syncMaxHp([
    { type: "shrine", alive: true, built: true, level: 2 },
    { type: "wonder", alive: true, built: true, level: 1 },
  ]);
  assert.equal(altar.maxHp, 600 + 120 + 120);

  let destroyedCalled = false;
  const enemy = new Enemy({
    kind: "raider",
    x: 505,
    y: 500,
    sprites: {},
    landingTarget: { x: 505, y: 500 },
  });
  enemy.hasLanded = true;
  enemy.attackCooldown = 0;
  enemy.atk = 900;

  enemy.update(0.05, {
    island: { centerX: 500, centerY: 500, isOnLand: () => true, getIslandField: () => 0.2 },
    creature: null,
    villagers: [],
    village: { mana: 50, wood: 50, grain: 50, festivalBlessing: 20, buildings: [], altar },
    resources: [],
    militia: [],
    onAltarDestroyed: () => {
      destroyedCalled = true;
    },
  });

  assert.equal(altar.hp, 0);
  assert.equal(destroyedCalled, true, "onAltarDestroyed must fire when Altar HP reaches 0");

  const healed = altar.repair(360);
  assert.equal(healed, 360);
  assert.equal(altar.hp, 360);
});

test("Creature Lv 7 active skill unlocks at Lv 7 and switches between Good and Evil modes", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(520, 520);

  assert.equal(wolf.getLv7SkillMeta().unlocked, false, "Locked at Lv 1");
  assert.equal(wolf.castLv7Skill({ village, enemies: [] }).ok, false);

  wolf.growth = 62; // Lv 7
  wolf.alignment = 40;
  assert.equal(wolf.getLv7SkillMeta().unlocked, true);
  assert.equal(wolf.getLv7SkillMeta().mode, "good");

  altar.hp = 300;
  const castRes = wolf.castLv7Skill({ village, enemies: [] });
  assert.equal(castRes.ok, true);
  assert.ok(wolf.lv7SkillCooldown > 10, "Cooldown starts after casting");
  assert.ok(altar.hp > 300, "Good Lv7 skill repairs nearby Altar");

  // Evil mode switch
  wolf.alignment = -50;
  wolf.lv7SkillCooldown = 0;
  assert.equal(wolf.getLv7SkillMeta().mode, "evil");
});

test("ProtonLightningFX initializes with real libs/proton.min.js and emits/updates/renders strike, chain, and evolution particles", () => {
  const sb = loadBrowserScripts(["libs/proton.min.js", "js/proton_lightning.js"]);
  const { ProtonLightningFX } = sb.BW2ProtonLightning;

  const fx = new ProtonLightningFX();
  assert.equal(fx.enabled, true, "ProtonLightningFX must initialize cleanly with libs/proton.min.js");
  assert.equal(fx.getActiveParticleCount(), 0);

  fx.emitStrike(1200, 820, { points: [{ x: 1200, y: 400 }, { x: 1210, y: 600 }, { x: 1200, y: 820 }] });
  fx.update(0.016);
  const strikeCount = fx.getActiveParticleCount();
  assert.ok(strikeCount >= 30, `Expected >= 30 Proton strike particles, got ${strikeCount}`);
  assert.ok(fx.arcs.length >= 2, "Strike should create ground discharge arcs");

  fx.emitChainArc(1200, 800, 1340, 840, { color: "#7cf5ff" });
  fx.emitEvolutionBurst(1400, 900, { isEvil: false });
  fx.update(0.016);
  assert.ok(fx.getActiveParticleCount() > strikeCount, "Chain & evolution bursts must add live Proton particles");

  // Render onto mock Canvas2D context without throwing
  const mockCtx = sb.document.createElement("canvas").getContext("2d");
  assert.doesNotThrow(() => fx.render(mockCtx));

  // Clear removes all particles and arcs
  fx.clear();
  assert.equal(fx.getActiveParticleCount(), 0);
  assert.equal(fx.arcs.length, 0);
});

test("Creature Apex unlocks at stage 10 (>=90% growth) with 4 Divine Privileges capped at maxLevel 8 & 16 total points", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  village.mana = 0; // Apex costs ZERO Mana!
  const wolf = new Creature(520, 520);
  wolf.equipment.essence = 50000;

  wolf.growth = 89;
  assert.equal(wolf.isApexUnlocked(), false, "Locked below 90% growth (stage < 10)");

  wolf.growth = 90;
  assert.equal(wolf.isApexUnlocked(), true, "Unlocks at 90% growth (stage 10)");

  const defs = wolf.getApexUpgradeDefs();
  for (const key of ["hp", "atk", "speed", "magic"]) {
    assert.equal(defs[key].maxLevel, 8, `${key} Divine Privilege must cap at maxLevel 8`);
  }
  assert.equal(defs.hp.name, "Uy Áp Cổ Vương");
  assert.equal(defs.atk.name, "Sát Tinh Đại Dương");
  assert.equal(defs.speed.name, "Cuồng Bạo Thức Tỉnh");
  assert.equal(defs.magic.name, "Phước Lành Thần Đảo");

  wolf.apexUpgrades.speed = 7;
  const ok8 = wolf.upgradeApexStat("speed", village);
  assert.equal(ok8.ok, true);
  assert.equal(wolf.apexUpgrades.speed, 8);
  assert.equal(ok8.unlockedCapstone, true, "Reaching Lv.8 unlocks Capstone");

  const blocked9 = wolf.upgradeApexStat("speed", village);
  assert.equal(blocked9.ok, false);
  assert.ok(blocked9.reason.includes("tối đa"), "Blocked beyond Lv.8");

  // Legacy save safety: speed=13 or undefined keys clamp cleanly to Lv.8 with zero NaN
  wolf.apexUpgrades = { hp: 5, atk: 4, speed: 13, magic: 5 };
  const bonuses = wolf.getApexBonuses();
  assert.equal(bonuses.allyDmgBonusPct, 40);
  assert.equal(bonuses.auraWeakenPct, 15);
  assert.equal(bonuses.bossDmgBonusPct, 60);
  assert.equal(bonuses.bossDmgReducePct, 24);
  assert.equal(bonuses.lv7CdReducePct, 40);
  assert.equal(bonuses.ultPowerBonusPct, 96);
  assert.equal(bonuses.spellCostReducePct, 20);
  assert.equal(bonuses.harvestBonusPct, 40);
  assert.equal(bonuses.capstoneThunderHaste, true);
});

test("Creature.updateDirection locks axis switches for 0.20s (allowing 180-deg flips) and moveToward slides along shoreline", () => {
  const sb = loadBrowserScripts([
    "js/snow_wolf_animator.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature } = sb.BW2;
  const wolf = new Creature(500, 500);
  wolf.moveDir = "right";
  wolf.facing = 1;
  wolf._dirLockTimer = 0;

  // Switch horizontal -> vertical succeeds and sets 0.20s lock
  wolf.updateDirection(10, -25);
  assert.equal(wolf.moveDir, "up");
  assert.ok(wolf._dirLockTimer >= 0.19);

  // Immediate switch back to horizontal is blocked while lock active
  wolf.updateDirection(30, -2);
  assert.equal(wolf.moveDir, "up", "Should hold vertical direction during 0.20s lock");

  // 180-deg flip (up -> down) is allowed immediately despite lock
  wolf.updateDirection(2, 30);
  assert.equal(wolf.moveDir, "down", "180-degree flip must bypass axis lock");

  // After 0.21s lock expires, horizontal switch succeeds
  wolf._dirLockTimer = 0;
  wolf.updateDirection(-30, 2);
  assert.equal(wolf.moveDir, "left");

  // Shoreline sliding: diagonal (nx, ny) is water, but horizontal slide (nx, y) is land
  const shoreIsland = {
    isOnLand: (x, y) => y >= 498 && x >= 400 && x <= 700,
    getZoneAt: () => "town",
    getIslandField: () => 0.86,
  };
  wolf.x = 500;
  wolf.y = 500;
  const stopped = wolf.moveToward(600, 420, 120, 0.1, shoreIsland, null);
  assert.equal(stopped, false, "Wolf should slide along shoreline instead of stopping");
  assert.ok(wolf.x > 500, "Wolf should advance along X axis");
  assert.equal(wolf.y, 500, "Wolf should stay on land Y coordinate");
});

test("Shield reflects 35% melee damage and HOWL_AT_NIGHT grants +50% buff duration & +10 Mana at night", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Enemy, TownAltar, VillageManager } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(500, 500);
  wolf.tauntShieldTimer = 10;

  const attacker = new Enemy({
    kind: "raider",
    x: 520,
    y: 500,
    sprites: {},
    landingTarget: { x: 520, y: 500 },
  });
  const hpBefore = attacker.hp;
  wolf.takeDamage(100, { attacker, village });
  assert.equal(attacker.hp, hpBefore - 35, "Active Shield must reflect 35% of melee damage to attacker");

  // Daytime HOWL_AT_NIGHT -> 25s buff, +0 mana
  const manaBeforeDay = village.mana;
  wolf.executeIslandInteraction({ action: "HOWL_AT_NIGHT", targetPoint: { x: 500, y: 500 } }, {
    village,
    enemies: [],
    sunState: { nightFactor: 0.1 },
  });
  assert.equal(wolf.nightAtkBuffTimer, 25);
  assert.equal(village.mana, manaBeforeDay);

  // Nighttime HOWL_AT_NIGHT -> 37.5s (+50%) buff, +10 mana
  const manaBeforeNight = village.mana;
  wolf.executeIslandInteraction({ action: "HOWL_AT_NIGHT", targetPoint: { x: 500, y: 500 } }, {
    village,
    enemies: [],
    sunState: { nightFactor: 0.85 },
  });
  assert.equal(wolf.nightAtkBuffTimer, 37.5);
  assert.equal(village.mana, manaBeforeNight + 10);
});

test("Night speeds up sea predator spawn timer by 25%, wetTimer decays, and Altar Bloom accelerates villager growth", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/combat.js"]);
  const { Enemy, Villager, WaveManager } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.3,
    getRandomWalkablePoint: () => ({ x: 510, y: 510 }),
  };
  const v1 = new Villager({ id: "v1", gender: "male", x: 500, y: 500 });
  const v2 = new Villager({ id: "v2", gender: "female", x: 520, y: 500, isChild: true });
  v1.breedCooldown = 10;
  v2.childAgeTimer = 20;

  // With bloomBoostMult = 2.0, breedCooldown and childAgeTimer decrease twice as fast
  v1.update(1.0, { island, villagers: [v1, v2], village: { buildings: [] }, enemies: [], resources: [], bloomBoostMult: 2.0 });
  v2.update(1.0, { island, villagers: [v1, v2], village: { buildings: [] }, enemies: [], resources: [], bloomBoostMult: 2.0 });
  assert.equal(v1.breedCooldown, 8);
  assert.equal(v2.childAgeTimer, 18);

  // Enemy wetTimer decays cleanly in update
  const en = new Enemy({ kind: "raider", x: 500, y: 500, sprites: {}, landingTarget: { x: 500, y: 500 } });
  en.hasLanded = true;
  en.wetTimer = 8.0;
  en.update(1.5, { island, creature: null, villagers: [], village: { buildings: [], altar: { x: 800, y: 800 } }, resources: [], militia: [] });
  assert.equal(en.wetTimer, 6.5);

  // WaveManager predatorTimer decays 25% faster at night
  const wm = new WaveManager(island);
  wm.state = "COUNTDOWN";
  wm.countdown = 60;
  wm.predatorTimer = 40;
  const ctxBase = {
    island,
    creature: null,
    villagers: [v1, v2],
    village: { buildings: [], altar: { x: 500, y: 500 } },
    resources: [],
    militia: [],
  };
  wm.update(4.0, { ...ctxBase, isNight: false });
  assert.equal(wm.predatorTimer, 36, "Daytime predatorTimer decreases at 1.0x");

  wm.predatorTimer = 40;
  wm.update(4.0, { ...ctxBase, isNight: true });
  assert.equal(wm.predatorTimer, 35, "Nighttime predatorTimer decreases at 1.25x (4 * 1.25 = 5)");
});

test("FishSchool grants enhanced hunting rewards and KrakenBoss handles 4-leg grab/rescue, 2-leg duel, and post-Kraken Oracle", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, FishSchool, KrakenBoss } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(700, 500);
  wolf.hunger = 80;
  wolf.growth = 10; // Lv 2 (4-legged)
  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.85,
  };

  // 1. FishSchool lifecycle, hitTest, render, and enhanced FISH_AT_BEACH reward
  const school = new FishSchool({ standX: 700, standY: 500, waterX: 760, waterY: 500, ttl: 35 });
  assert.equal(school.hitTest(755, 505), true);
  const mockCtx = sb.document.createElement("canvas").getContext("2d");
  assert.doesNotThrow(() => school.render(mockCtx));

  let oceanFishingCalled = null;
  const grainBefore = village.grain;
  const growthBefore = wolf.growth;
  wolf.executeIslandInteraction(
    {
      action: "FISH_AT_BEACH",
      targetPoint: { x: 700, y: 500, waterX: 760, waterY: 500, source: "ocean", fishSchool: school },
    },
    {
      village,
      enemies: [],
      onOceanFishing: (info) => {
        oceanFishingCalled = info;
      },
    }
  );
  assert.equal(school.alive, false, "FishSchool should be consumed after successful hunt");
  assert.equal(wolf.hunger, 20, "FishSchool should reduce hunger by 60");
  assert.equal(village.grain, grainBefore + 30, "FishSchool should award +30 grain");
  assert.ok(Math.abs(wolf.growth - (growthBefore + 2.5)) < 0.01, "FishSchool should add +2.5% raw growth");
  assert.equal(oceanFishingCalled && oceanFishingCalled.isFishSchool, true);

  // 2. Kraken telegraph (+1.5s with upgraded Dock Lv >= 2) and 4-legged Wolf grab + Lightning 2x rescue
  const kDock = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500, hasUpgradedDock: true });
  assert.ok(Math.abs(kDock.telegraphDuration - 4.3) < 0.01, "Upgraded Dock adds +1.5s to 2.8s telegraph");

  const kraken = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500, hasUpgradedDock: false });
  assert.ok(Math.abs(kraken.telegraphDuration - 2.8) < 0.01);
  assert.doesNotThrow(() => kraken.render(mockCtx, wolf));

  // Finish telegraph -> Kraken emerges, sets hasMetKraken, and grabs 4-legged Wolf inside whirlpool
  kraken.update(2.9, { creature: wolf, island });
  assert.equal(kraken.phase, "active");
  assert.equal(wolf.hasMetKraken, true);
  assert.equal(kraken.grabActive, true);
  assert.equal(wolf.krakenGrabbed, true);
  assert.doesNotThrow(() => kraken.render(mockCtx, wolf));
  assert.doesNotThrow(() => kraken.renderGrabOverlay(mockCtx, wolf));

  // Drain 10% maxHp/sec without instant-killing
  const hpBeforeGrab = wolf.hp;
  kraken.update(1.0, { creature: wolf, island });
  assert.ok(wolf.hp < hpBeforeGrab && wolf.hp >= 1, "Tentacles drain 10% maxHp/s without instant kill");

  // Lightning deals 2x damage, stuns, releases 4-legged Wolf, and drives Kraken back
  const kHpBefore = kraken.hp;
  const dealt = kraken.takeDamage(95, { source: "lightning", creature: wolf, island });
  assert.equal(dealt, 190, "Lightning must deal 2x damage to Kraken in water");
  assert.equal(kraken.hp, kHpBefore - 190);
  assert.equal(wolf.krakenGrabbed, false, "Lightning must immediately release grabbed Wolf");
  assert.equal(kraken.phase, "retreating", "Lightning drives Kraken back when rescuing 4-legged Wolf");

  // 3. Post-Kraken Oracle triggers FISH_AT_BEACH with exact Kraken warning text
  assert.equal(
    wolf.getQuestionText("FISH_AT_BEACH"),
    "Ngoài biển sâu có Thủy Quái khổng lồ, con có nên tiếp tục mạo hiểm ra biển săn cá thưởng lớn không?"
  );
  kraken.alive = false;
  wolf.update(0.1, { island, resources: [], villagers: [], village, enemies: [], kraken: null });
  assert.equal(wolf.aiState, "WAITING_DECREE");
  assert.equal(wolf.pendingQuestion && wolf.pendingQuestion.action, "FISH_AT_BEACH");
  assert.ok(wolf.pendingQuestion.questionText.includes("Thủy Quái khổng lồ"));

  // 4. 2-legged Wolf (Lv 7+) auto-fights Kraken and defeats it
  const bipedWolf = new Creature(700, 500);
  bipedWolf.growth = 68; // Lv 7
  bipedWolf.syncCombatStats(village);
  const k2 = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500 });
  k2.hp = 60;
  k2.update(2.9, { creature: bipedWolf, island });
  assert.equal(k2.grabActive, false, "Kraken must NOT grab 2-legged Wolf");
  assert.equal(bipedWolf.krakenTarget, k2, "2-legged Wolf auto-targets Kraken");

  let defeatedFired = false;
  bipedWolf.krakenAttackCooldown = 0;
  bipedWolf.update(0.1, {
    island,
    resources: [],
    villagers: [],
    village,
    enemies: [],
    kraken: k2,
    onKrakenDefeated: () => {
      defeatedFired = true;
    },
  });
  assert.equal(defeatedFired, true, "2-legged Wolf defeating Kraken must fire onKrakenDefeated");
  assert.equal(k2.defeated, true);
});

test("Village enforces MAX_TOTAL_POP (45), BUILDING_LIMITS (Spec 3 uncapped basic + wonder:1), progressive +18% cost, and demolishBuilding refund + reservePop trim", () => {
  const sb = loadBrowserScripts(["js/village.js"]);
  const { VillageManager, Building, TownAltar, BUILDING_LIMITS, MAX_TOTAL_POP } = sb.BW2;

  assert.equal(MAX_TOTAL_POP, 45);
  assert.deepEqual(
    { ...BUILDING_LIMITS },
    { house: 99, granary: 99, dock: 99, tower: 99, shrine: 99, market: 99, school: 99, wonder: 1 }
  );

  const sprites = { altar: { canvas: {} }, house: { canvas: {} }, scaffold: { canvas: {} }, wonder: { canvas: {} } };
  const altar = new TownAltar(500, 500, sprites);
  const village = new VillageManager(altar, sprites);
  village.wood = 500;
  village.stone = 500;
  village.mana = 250;

  // Base cost of house is 40 wood; with 6 houses built, progressive +18% scaling increases cost
  const baseHouseCost = village.getBuildingCost("house");
  assert.equal(baseHouseCost.wood, 40);

  // 6 Lv3 houses would yield 6 + 6*(4+4) = 54, clamped to MAX_TOTAL_POP = 45
  for (let i = 0; i < 6; i++) {
    village.buildings.push(new Building({ type: "house", x: 300 + i * 50, y: 400, sprites, built: true, level: 3 }));
  }
  assert.equal(village.getBuildingCount("house"), 6);
  assert.equal(village.getBuildingLimit("house"), 99);
  assert.equal(village.canBuildMore("house"), true);
  assert.equal(village.getMaxPop(), 45);
  const scaledHouseCost = village.getBuildingCost("house");
  assert.ok(scaledHouseCost.wood > baseHouseCost.wood * 2.0, "Progressive +18% cost scales up with building count");

  // placeBlueprint rejects when at limit (including unbuilt blueprints)
  const texts = [];
  let errCount = 0;
  let hitCount = 0;
  const particles = {
    spawn() {},
    spawnRing() {},
    spawnText(_x, _y, text) { texts.push(text); },
  };
  const sfx = {
    error() { errCount++; },
    blueprint() {},
    hit() { hitCount++; },
  };

  const wonderBp = village.placeBlueprint("wonder", 600, 600, particles, sfx);
  assert.ok(wonderBp && wonderBp.type === "wonder" && wonderBp.built === false);
  assert.equal(village.getBuildingCount("wonder"), 1, "unbuilt blueprint counts toward limit");
  assert.equal(village.canBuildMore("wonder"), false);

  const blockedWonder = village.placeBlueprint("wonder", 650, 600, particles, sfx);
  assert.equal(blockedWonder, false);
  assert.equal(errCount, 1);
  assert.ok(texts.some((t) => t.includes("Đã đạt giới hạn tối đa (1)!")));

  // Demolish Lv1 granary -> refunds 50% (28 wood, 8 stone)
  const granary = new Building({ type: "granary", x: 420, y: 420, sprites, built: true, level: 1 });
  village.buildings.push(granary);
  const woodBefore1 = village.wood;
  const stoneBefore1 = village.stone;
  const refund1 = village.demolishBuilding(granary, particles, sfx);
  assert.deepEqual({ ...refund1 }, { wood: 28, stone: 8, mana: 0 });
  assert.equal(village.wood, woodBefore1 + 28);
  assert.equal(village.stone, stoneBefore1 + 8);
  assert.equal(granary.alive, false);
  assert.equal(village.getBuildingCount("granary"), 0);
  assert.equal(hitCount, 1);
  assert.ok(texts.some((t) => t.includes("🔨 Đã phá dỡ (+28 Gỗ · +8 Đá)")));

  // Demolish Lv2 wonder -> refunds 75% (68 wood, 38 stone, 45 mana)
  wonderBp.built = true;
  wonderBp.level = 2;
  village.mana = 100;
  const woodBefore2 = village.wood;
  const stoneBefore2 = village.stone;
  const manaBefore2 = village.mana;
  const refund2 = village.demolishBuilding(wonderBp, particles, sfx);
  assert.deepEqual({ ...refund2 }, { wood: 68, stone: 38, mana: 45 });
  assert.equal(village.wood, woodBefore2 + 68);
  assert.equal(village.stone, stoneBefore2 + 38);
  assert.equal(village.mana, manaBefore2 + 45);
  assert.equal(village.canBuildMore("wonder"), true);

  // Demolishing a house trims excess reservePop without killing visible villagers
  village.buildings = [
    new Building({ type: "house", x: 300, y: 400, sprites, built: true, level: 1 }),
    new Building({ type: "house", x: 360, y: 400, sprites, built: true, level: 1 }),
  ]; // maxPop = 6 + 4 + 4 = 14
  const fakeVillagers = Array.from({ length: 8 }, () => ({ alive: true }));
  village.reservePop = 6; // total = 14
  village.demolishBuilding(village.buildings[1], particles, sfx, fakeVillagers); // new maxPop = 10
  assert.equal(village.getMaxPop(), 10);
  assert.equal(fakeVillagers.filter((v) => v.alive).length, 8, "visible villagers must not be killed");
  assert.equal(village.reservePop, 2, "reservePop trimmed to newMaxPop - visibleAlive");
});

test("Villager Builder Smart Fallback, School speed & emote, Kraken flee, and Wolf 8s pet praise window", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Villager, Resource, Building, TownAltar, VillageManager, KrakenBoss, Creature } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getZoneAt: () => "town",
    getIslandField: () => 0.4,
    getRandomWalkablePoint: () => ({ x: 520, y: 520 }),
  };
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});

  // 1. School work-speed boost (+20% Lv1, +30% Lv2) & 📖 emote
  const farmer = new Villager({ id: "v_school", gender: "female", x: 520, y: 500, profession: "farmer" });
  farmer.update(0.1, { island, villagers: [farmer], village, enemies: [], resources: [] });
  assert.equal(farmer.getWorkSpeedMult(), 1.0, "Base work speed is 1.0 without school");

  const school = new Building({ type: "school", x: 540, y: 500, sprites: {}, built: true, level: 1 });
  village.buildings.push(school);
  farmer._schoolEmoteTimer = 0.05;
  farmer.update(0.1, { island, villagers: [farmer], village, enemies: [], resources: [] });
  assert.ok(Math.abs(farmer.getWorkSpeedMult() - 1.2) < 0.001, "1 Lv1 school grants +20% work speed");
  assert.equal(farmer.emote && farmer.emote.symbol, "📖", "Villager shows 📖 emote when school exists");

  school.level = 2;
  farmer.update(0.1, { island, villagers: [farmer], village, enemies: [], resources: [] });
  assert.ok(Math.abs(farmer.getWorkSpeedMult() - 1.3) < 0.001, "Lv2 school grants +30% work speed");

  // 2. Builder Smart Fallback: when all buildings are built & healthy, builder harvests nearby grain
  const builder = new Villager({ id: "v_builder", gender: "male", x: 600, y: 500, profession: "builder" });
  const grainNode = new Resource({ id: "r_grain", kind: "grain", x: 612, y: 500, sprites: {} });
  const villageGrainBefore = village.grain;
  for (let i = 0; i < 4; i++) {
    builder.update(0.5, { island, villagers: [builder], village, enemies: [], resources: [grainNode] });
  }
  assert.ok(
    builder.carrying === "grain" || village.grain > villageGrainBefore,
    "Idle builder with no unbuilt/damaged buildings must harvest nearby grain"
  );

  // 3. Coastal Kraken flee (< 180px) moves villager inland toward centerX/centerY with '!' emote
  const coastalVillager = new Villager({ id: "v_coast", gender: "male", x: 760, y: 500, profession: "lumberjack" });
  const kraken = new KrakenBoss({ shoreX: 820, shoreY: 500, waterX: 880, waterY: 500 });
  const xBefore = coastalVillager.x;
  coastalVillager.update(0.25, { island, villagers: [coastalVillager], village, enemies: [], resources: [], kraken });
  assert.ok(coastalVillager.x < xBefore, "Villager within 180px of Kraken must run inland toward island center");
  assert.equal(coastalVillager.emote && coastalVillager.emote.symbol, "!", "Fleeing villager displays panic '!' emote");

  // 4. Wolf 8-second pet praise window adds +12 tendency, floats praise text, and expires after 8s
  const wolf = new Creature(500, 500);
  const floatTexts = [];
  const particles = {
    spawn() {},
    spawnRing() {},
    spawnText(_x, _y, text) { floatTexts.push(text); },
  };
  const sfx = { praise() {}, pet() {}, good() {}, chime() {}, reward() {}, learn() {} };

  wolf.recordHelpfulAction("HELP_VILLAGE", "giúp dân");
  assert.ok(wolf.recentGoodAction && wolf.recentGoodAction.timer === 8.0);
  const tendBefore = wolf.actionTendencies.HELP_VILLAGE || 50;
  wolf.onPet(particles, sfx);
  assert.equal(wolf.actionTendencies.HELP_VILLAGE, tendBefore + 12, "Petting within 8s grants +12 tendency");
  assert.equal(wolf.recentGoodAction, null, "Praise window clears after being claimed");
  assert.ok(floatTexts.some((t) => t.includes("✨ Sói ghi nhớ lời khen!")), "Floats praise memory text");

  // Expiry after 8s
  wolf.recordHelpfulAction("DEFEND_VILLAGE", "bảo vệ làng");
  const tendDefBefore = wolf.actionTendencies.DEFEND_VILLAGE || 50;
  wolf.update(8.5, { island, resources: [], villagers: [], village, enemies: [], kraken: null });
  assert.equal(wolf.recentGoodAction, null, "Praise window expires after 8 seconds");
  wolf.onPet(particles, sfx);
  assert.equal(wolf.actionTendencies.DEFEND_VILLAGE || 50, tendDefBefore, "Petting after 8s does not grant +12 bonus");
});

test("Đợt 2 balance: Miner +25% stone bonus, Dock+Market trade bonus, Early Wave +10💎, and Endless Grand Trial", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Villager, Building, TownAltar, VillageManager, WaveManager, Creature } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getZoneAt: () => "town",
    getIslandField: () => 0.4,
    getRandomWalkablePoint: () => ({ x: 520, y: 520 }),
  };
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(520, 520);

  const floatTexts = [];
  const particles = {
    spawn() {},
    spawnBurst() {},
    spawnRing() {},
    spawnText(_x, _y, text) { floatTexts.push(text); },
  };
  const sfx = { pickup() {}, warHorn() {}, victory() {} };

  // 1. Miner stone delivery: 18 baseline, 23 (+25%) with School or Granary Lv >= 2
  const miner = new Villager({ id: "v_miner", gender: "male", x: 545, y: 514, profession: "miner" });
  miner.carrying = "stone";
  village.stone = 0;
  miner.update(0.2, { island, villagers: [miner], village, enemies: [], resources: [], particles, sfx });
  assert.equal(village.stone, 18, "Base miner delivery awards 18 stone");

  const granary = new Building({ type: "granary", x: 600, y: 500, sprites: {}, built: true, level: 2 });
  village.buildings.push(granary);
  miner.x = 545;
  miner.y = 514;
  miner.carrying = "stone";
  village.stone = 0;
  miner.update(0.2, { island, villagers: [miner], village, enemies: [], resources: [], particles, sfx });
  assert.equal(village.stone, 23, "Granary Lv2 grants +25% stone delivery (23)");

  // 2. Dock + Market 30% fish trade bonus (+4 Stone or +2 Diamonds)
  const dock = new Building({ type: "dock", x: 700, y: 500, sprites: {}, built: true, level: 1 });
  const market = new Building({ type: "market", x: 650, y: 500, sprites: {}, built: true, level: 1 });
  village.buildings.push(dock, market);

  // Roll Stone (+4)
  dock.dockTimer = 0.05;
  village.stone = 10;
  const seqStone = [0.1, 0.2];
  let idxS = 0;
  dock.update(0.1, particles, { village, creature: wolf, sfx, weatherKind: "sunny", rng: () => seqStone[idxS++] ?? 0.9 });
  assert.equal(village.stone, 14, "Dock + Market trade roll grants +4 Stone");

  // Roll Faith (+6 Mana, Spec 1 replaced Diamonds with Faith)
  dock.dockTimer = 0.05;
  village.mana = 20;
  const seqFaith = [0.1, 0.8];
  let idxD = 0;
  dock.update(0.1, particles, { village, creature: wolf, sfx, weatherKind: "sunny", rng: () => seqFaith[idxD++] ?? 0.9 });
  assert.equal(village.mana, 26, "Dock + Market trade roll grants +6 Faith (Mana)");

  // 3. Early wave call (> 15s remaining -> +12 Diamonds, -6s CD, +10 Wood/Stone/Grain, +12M when Mana < 85%)
  const wm = new WaveManager(island);
  wm.state = "COUNTDOWN";
  wm.countdown = 42;
  village.mana = 20;
  village.wood = 0;
  village.stone = 0;
  village.grain = 0;
  wolf.equipment.essence = 5;
  wolf.quakeRoarCooldown = 10;
  floatTexts.length = 0;
  wm.callWaveNow(village, particles, sfx, wolf);
  assert.equal(village.mana, 32, "Early wave call awards +12 Mana when below 85% cap");
  assert.equal(wolf.equipment.essence, 17, "Early wave call (>15s) awards +12 Diamonds");
  assert.equal(wolf.quakeRoarCooldown, 4, "Early wave call reduces Wolf skill cooldowns by 6s");
  assert.ok(village.wood >= 10 && village.stone >= 10 && village.grain >= 10, "Early wave call adds +10 Wood/Stone/Grain");
  assert.ok(floatTexts.some((t) => t.includes("+12💎") && t.includes("-6s Hồi Chiêu")));

  // Late call (<= 15s remaining -> still awards +6 Diamonds; no +12M if Mana >= 85%)
  wm.state = "COUNTDOWN";
  wm.countdown = 12;
  village.mana = village.maxMana;
  wolf.equipment.essence = 5;
  wm.callWaveNow(village, particles, sfx, wolf);
  assert.equal(wolf.equipment.essence, 11, "Wave call with <=15s remaining still awards +6 Diamonds");
  assert.equal(village.mana, village.maxMana, "Wave call does not add Mana when >= 85% cap");

  // 4. Endless Grand Trial every 5 waves from wave 15
  assert.equal(wm.isGrandTrialWave(10), false);
  assert.equal(wm.isGrandTrialWave(14), false);
  assert.equal(wm.isGrandTrialWave(15), true);
  assert.equal(wm.isGrandTrialWave(20), true);
  assert.equal(wm.isGrandTrialWave(21), false);

  wm.waveNumber = 15;
  wm.state = "WARNING";
  wm.warningTimer = 0.05;
  wm.activeBeach = wm.beaches[0];
  let startedPayload = null;
  floatTexts.length = 0;
  wm.update(0.1, {
    island,
    creature: wolf,
    villagers: [],
    village,
    resources: [],
    militia: [],
    particles,
    sfx,
    onWaveStarted: (waveNum, info) => {
      startedPayload = { waveNum, info };
    },
  });
  assert.ok(startedPayload && startedPayload.waveNum === 15 && startedPayload.info.isGrandTrial === true);
  assert.ok(floatTexts.some((t) => t.includes("🔥 ĐẠI THỬ THÁCH ĐỢT 15!")));
});

test("SoundFX.updateAmbience synthesizes Day/Night/Combat/Kraken audio only when unlocked and stops immediately on mute", () => {
  const sb = loadBrowserScripts(["js/assets.js"]);
  const { SoundFX } = sb.BW2;

  const sfx = new SoundFX();
  // Before AudioContext is unlocked, updateAmbience must not create nodes or throw
  sfx.updateAmbience(0.1, { isNight: false, isCombat: false, hasKraken: false });
  assert.equal(sfx.ambienceNodes, null);

  // Inject mock running Web AudioContext
  const events = { oscStarts: [], gainTargets: [], masterInstant: [] };
  const makeParam = (tag) => ({
    value: 0,
    setValueAtTime(v) {
      this.value = v;
      if (tag === "master") events.masterInstant.push(v);
    },
    setTargetAtTime(v) {
      this.value = v;
      events.gainTargets.push({ tag, v });
    },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
  });

  let gainIdx = 0;
  const gainTags = ["master", "ocean", "wind"];
  sfx.ctx = {
    state: "running",
    currentTime: 1.0,
    sampleRate: 8000,
    destination: {},
    resume() { return Promise.resolve(); },
    createBuffer(ch, len) {
      const data = new Float32Array(len);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return { buffer: null, loop: false, connect() {}, start() {}, stop() {} };
    },
    createBiquadFilter() {
      return { type: "lowpass", frequency: makeParam("freq"), Q: makeParam("q"), connect() {} };
    },
    createGain() {
      const tag = gainTags[gainIdx++] || "temp";
      return { gain: makeParam(tag), connect() {} };
    },
    createOscillator() {
      const osc = {
        type: "sine",
        frequency: makeParam("oscFreq"),
        connect() {},
        start() { events.oscStarts.push({ type: osc.type, freq: osc.frequency.value }); },
        stop() {},
      };
      return osc;
    },
  };

  // Day peaceful: initializes ocean + wind nodes, ocean > wind
  sfx.updateAmbience(0.1, { isNight: false, isCombat: false, hasKraken: false });
  assert.ok(sfx.ambienceNodes !== null, "Ambience nodes initialize when AudioContext is running");
  assert.equal(sfx._lastAmbienceMode, "day");
  assert.ok(sfx.ambienceNodes.oceanGain.gain.value > sfx.ambienceNodes.windGain.gain.value);

  // Night peaceful: ocean softens, wind rises, cricket chirps after timer
  sfx.ambienceCricketTimer = 0.05;
  sfx.updateAmbience(0.1, { isNight: true, isCombat: false, hasKraken: false });
  assert.equal(sfx._lastAmbienceMode, "night");
  assert.ok(events.oscStarts.some((o) => o.freq >= 3500), "Night ambience triggers soft cricket chirp");

  // Combat drum pulse
  events.oscStarts.length = 0;
  sfx.ambienceDrumTimer = 0.05;
  sfx.updateAmbience(0.1, { isNight: false, isCombat: true, hasKraken: false });
  assert.equal(sfx._lastAmbienceMode, "combat");
  assert.ok(events.oscStarts.some((o) => o.freq <= 40), "Combat ambience triggers low sine kick pulse");

  // Kraken deeper drum + sub pulse
  events.oscStarts.length = 0;
  sfx.ambienceDrumTimer = 0.05;
  sfx.updateAmbience(0.1, { isNight: true, isCombat: true, hasKraken: true });
  assert.equal(sfx._lastAmbienceMode, "kraken");
  assert.ok(events.oscStarts.length >= 2, "Kraken ambience layers deep kick + sub harmonic");

  // Mute immediately silences masterGain
  const muted = sfx.toggleMute();
  assert.equal(muted, true);
  assert.equal(sfx.ambienceNodes.masterGain.gain.value, 0.0001, "toggleMute silences ambience immediately");
});

test("Creature Animation Juice: step dust cadence, elemental slashArcs (max 4), and strike squash timer", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js", "js/combat.js", "js/creature.js"]);
  const { Creature, KrakenBoss } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    clampToLand: (x, y) => ({ x, y }),
  };

  const spawned = [];
  const particles = {
    spawn(x, y, opts) { spawned.push({ x, y, ...opts }); },
    spawnRing() {},
    spawnText() {},
    spawnBurst() {},
  };

  const wolf = new Creature(500, 500);
  // 1. Step dust in moveToward (walking vs waveCombatLock)
  const isStepDust = (p) => (p.color === "#d8cfa8" || p.color === "#b7b18e") && p.life === 0.35 && p.size >= 2.5 && p.size <= 4.0;
  wolf.waveCombatLock = false;
  wolf._stepDustTimer = 0.01;
  wolf.moveToward(640, 500, 120, 0.05, island, particles);
  const walkDust = spawned.filter(isStepDust);
  assert.ok(walkDust.length >= 2 && walkDust.length <= 3, "Spawns 2-3 dust particles on step");
  assert.equal(wolf._stepDustTimer, 0.28, "Walking step dust interval is 0.28s");

  spawned.length = 0;
  wolf.waveCombatLock = true;
  wolf._stepDustTimer = 0.01;
  wolf.moveToward(720, 500, 150, 0.05, island, particles);
  const combatDust = spawned.filter(isStepDust);
  assert.equal(wolf._stepDustTimer, 0.16, "Combat step dust interval is 0.16s");
  assert.ok(combatDust.length >= 2 && combatDust.length <= 3);

  // 2. Elemental slash colors
  wolf.alignment = 25; // Good default
  assert.equal(wolf.getSlashColor(), "#fff2b2", "Good default slash color");
  wolf.alignment = -40; // Evil default
  assert.equal(wolf.getSlashColor(), "#ff4d6d", "Evil default slash color");

  wolf.equipment.equipped.claw = { element: "flame" };
  assert.equal(wolf.getSlashColor(), "#ff6b3d", "Flame imprint slash color");

  wolf.equipment.equipped.claw = { element: "sea" };
  assert.equal(wolf.getSlashColor(), "#4de8ff", "Sea imprint slash color");

  wolf.equipment.equipped.amulet = { element: "light", affix: { id: "lightning_chain" } };
  assert.equal(wolf.getSlashColor(), "#c084fc", "Lightning imprint/affix slash color");

  // 3. pushSlashArc caps at 4, sets _slashFxTimer = 0.12, and decays in update(dt)
  for (let i = 0; i < 6; i++) {
    wolf.pushSlashArc(550 + i * 5, 500, 0.2, i === 5);
  }
  assert.equal(wolf.slashArcs.length, 4, "slashArcs capped at max 4 entries");
  assert.equal(wolf._slashFxTimer, 0.12);
  assert.equal(wolf.slashArcs[3].isCrit, true);

  wolf.update(0.15, { island, resources: [], villagers: [], enemies: [], particles });
  assert.equal(wolf._slashFxTimer, 0, "_slashFxTimer decays to 0 after 0.15s");
  assert.ok(wolf.slashArcs.length === 4 && wolf.slashArcs[0].life < 0.1);
  wolf.update(0.1, { island, resources: [], villagers: [], enemies: [], particles });
  assert.equal(wolf.slashArcs.length, 0, "Expired slashArcs are removed");

  // 4. Kraken melee strike spawns a slash arc
  wolf.growth = 75; // Lv 8 biped
  const kr = new KrakenBoss({ shoreX: wolf.x, shoreY: wolf.y, waterX: wolf.x + 80, waterY: wolf.y });
  kr.phase = "active";
  wolf.krakenTarget = kr;
  wolf.krakenAttackCooldown = 0;
  wolf.update(0.05, { island, resources: [], villagers: [], enemies: [], kraken: kr, particles });
  assert.equal(wolf.slashArcs.length, 1, "Kraken melee attack pushes elemental slash arc");
  assert.equal(wolf._slashFxTimer, 0.12, "Kraken melee attack triggers strike squash timer");
});

test("Wolf autonomously hunts FishSchool at hunger >= 14 ignoring oracleCooldown, while honoring FISH_AT_BEACH forbid", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, FishSchool } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getIslandField: () => 0.5,
    getRandomWalkablePoint: () => ({ x: 520, y: 520 }),
  };

  const school = new FishSchool({ standX: 700, standY: 500, waterX: 760, waterY: 500, ttl: 55 });

  // Force Math.random inside sandbox to 0.5 (below 0.90) so test is deterministic
  const origRandom = sb.Math.random;
  sb.Math.random = () => 0.5;
  try {
    const wolf = new Creature(500, 500);
    wolf.hunger = 15; // Below old 32 threshold, above new 14 threshold
    wolf.oracleCooldown = 90; // Active oracle cooldown must NOT block FishSchool hunting
    wolf.decideNextBehavior([], [], null, island, [], null, school);

    assert.equal(wolf.aiState, "THINKING");
    assert.equal(wolf.thinking && wolf.thinking.action, "FISH_AT_BEACH");
    assert.equal(wolf.thinking && wolf.thinking.targetPoint && wolf.thinking.targetPoint.fishSchool, school);

    // When FISH_AT_BEACH is explicitly forbidden by player decree, Wolf must NOT hunt FishSchool
    const wolfForbidden = new Creature(500, 500);
    wolfForbidden.hunger = 25;
    wolfForbidden.oracleCooldown = 0;
    wolfForbidden.habitDecrees.FISH_AT_BEACH = "forbid";
    wolfForbidden.decideNextBehavior([], [], null, island, [], null, school);
    assert.notEqual(
      wolfForbidden.thinking && wolfForbidden.thinking.action,
      "FISH_AT_BEACH",
      "Forbidden FISH_AT_BEACH must still block autonomous FishSchool hunting"
    );
  } finally {
    sb.Math.random = origRandom;
  }
});

test("EquipmentManager.compareItemToEquipped computes positive/negative stat diffs, lost stats, and 2/4 set notices", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js"]);
  const { EquipmentManager } = sb.BW2;
  const eq = new EquipmentManager();

  // Equip 1 ocean_god armor and 1 war_wolf claw
  const curArmor = {
    uid: "eq_cur_armor",
    slot: "armor",
    rarity: "epic",
    element: "sea",
    setId: "ocean_god",
    level: 0,
    stats: { maxHp: 60, damageReduce: 8.5, reflectPct: 12 },
  };
  const curClaw = {
    uid: "eq_cur_claw",
    slot: "claw",
    rarity: "rare",
    element: "sea",
    setId: "ocean_god",
    level: 0,
    stats: { atk: 10, critChance: 6 },
  };
  eq.equipped.armor = curArmor;
  eq.equipped.claw = curClaw;

  // Candidate claw in inventory: higher ATK (+6), lower crit (-2), different set (war_wolf -> breaks ocean_god 2/4!)
  const candClaw = {
    uid: "eq_cand_claw",
    slot: "claw",
    rarity: "epic",
    element: "sea",
    setId: "war_wolf",
    level: 0,
    stats: { atk: 16, critChance: 4 },
  };
  eq.inventory.push(candClaw);

  const cmpClaw = eq.compareItemToEquipped(candClaw, false);
  assert.equal(cmpClaw.isEquipped, false);
  const atkRow = cmpClaw.statRows.find((r) => r.key === "atk");
  const critRow = cmpClaw.statRows.find((r) => r.key === "critChance");
  assert.equal(atkRow.diff, 6, "ATK diff should be +6");
  assert.equal(critRow.diff, -2, "Crit diff should be -2");
  assert.ok(
    cmpClaw.setNotices.some((n) => n.kind === "loss" && n.text.includes("2/4")),
    "Swapping out 2nd ocean_god piece should warn about losing 2/4 set"
  );

  // Candidate armor missing reflectPct -> should still include lost reflectPct (-12)
  const candArmor = {
    uid: "eq_cand_armor",
    slot: "armor",
    rarity: "rare",
    element: "sea",
    setId: "ocean_god",
    level: 0,
    stats: { maxHp: 80, damageReduce: 6.0 },
  };
  eq.inventory.push(candArmor);
  const cmpArmor = eq.compareItemToEquipped(candArmor, false);
  const reflRow = cmpArmor.statRows.find((r) => r.key === "reflectPct");
  assert.ok(reflRow && reflRow.diff === -12 && reflRow.isLossOnly === true, "Lost stat from equipped item appears as negative diff");

  // Candidate crest completing war_wolf 2/4 when collar is already war_wolf
  eq.equipped.collar = {
    uid: "eq_cur_collar",
    slot: "collar",
    rarity: "rare",
    element: "sea",
    setId: "war_wolf",
    level: 0,
    stats: { speedBonus: 10 },
  };
  const candCrest = {
    uid: "eq_cand_crest",
    slot: "crest",
    rarity: "epic",
    element: "sea",
    setId: "war_wolf",
    level: 0,
    stats: { cooldownReduce: 12, spellPower: 15 },
  };
  eq.inventory.push(candCrest);
  const cmpCrest = eq.compareItemToEquipped(candCrest, false);
  assert.ok(
    cmpCrest.setNotices.some((n) => n.kind === "gain" && n.text.includes("Kích Bộ") && n.text.includes("2/4") && !n.text.includes("bộ Bộ")),
    "Completing 2/4 war_wolf set shows clean activation notice without duplicate 'bộ'"
  );

  // Inspecting already-equipped ocean_god armor while 2/4 active -> warns about unequipping
  const cmpEquipped = eq.compareItemToEquipped(curArmor, false);
  assert.equal(cmpEquipped.isEquipped, true);
  assert.ok(
    cmpEquipped.setNotices.some((n) => n.kind === "loss" && n.text.includes("Tháo món này sẽ mất Bộ") && n.text.includes("2/4")),
    "Inspecting equipped 2/4 set piece warns that unequipping breaks the set"
  );
});

test("Gói B: Transcendent cards, new blessing effects (ult_haste/burn/frost/combat_regen), and Divine Apex spells/harvest work cleanly", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, Enemy, KrakenBoss } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(520, 520);
  wolf.growth = 95;
  wolf.syncCombatStats(village);

  // 1. Transcendent Power stacks infinitely (+4% ATK & +4% HP per stack)
  const baseHp = wolf.maxHp;
  const baseAtk = wolf.atk;
  const p1 = wolf.addBlessing("transcend_power", village);
  const p2 = wolf.addBlessing("transcend_power", village);
  assert.equal(p1.ok, true);
  assert.equal(p2.ok, true);
  assert.equal(wolf.infinitePowerStacks, 2);
  assert.ok(wolf.maxHp >= Math.round(baseHp * 1.07), "2 stacks of transcend_power boost maxHp by ~8%");
  assert.ok(wolf.atk >= Math.round(baseAtk * 1.07), "2 stacks of transcend_power boost atk by ~8%");

  // 2. Transcendent Vault (Ân Sủng Cổ Thần) grants +60 Đức Tin & +25 Uy Danh (pure Godgame, no RPG Diamonds/items)
  const beforeFaith = village.faith || 0;
  const vRes = wolf.addBlessing("transcend_vault", village);
  assert.equal(vRes.ok, true);
  assert.equal(vRes.faithGain, 60);
  assert.ok((village.faith || 0) >= Math.min(village.maxFaith || 999, beforeFaith + 60), "transcend_vault grants +60 Đức Tin");

  // 3. Transcendent Revive restores 100% Wolf HP, 100% Altar HP, and 100% Ult Charge
  wolf.hp = 10;
  wolf.ultCharge = 5;
  altar.hp = 20;
  const rRes = wolf.addBlessing("transcend_revive", village);
  assert.equal(rRes.ok, true);
  assert.equal(wolf.hp, wolf.maxHp);
  assert.equal(altar.hp, altar.maxHp);
  assert.equal(wolf.ultCharge, 100);

  // 4. ult_haste increases addUltCharge rate by +16%/lv
  wolf.ultCharge = 0;
  wolf.blessings = { ult_haste: 5, lifesteal: 4, combat_regen: 4 };
  wolf.syncCombatStats(village);
  wolf.addUltCharge(10);
  assert.ok(Math.abs(wolf.ultCharge - 18) < 0.01, "ult_haste Lv.5 (+80%) turns +10 charge into +18");
  assert.equal(wolf.equipStats.lifestealPct, 20);
  assert.equal(wolf.equipStats.combatRegenPerSec, 10);

  // 5. Phước Lành Thần Đảo (-4%/lv mana cost, +8%/lv harvest yield, skipping demolish refunds)
  wolf.apexUpgrades = { hp: 0, atk: 5, speed: 0, magic: 5 };
  village.recalculateMaxMana(wolf);
  const { SPELL_COSTS } = sb.BW2;
  assert.equal(village.getSpellCost("rain"), Math.round(SPELL_COSTS.rain * 0.8), "rain (15) with -20% = 12");
  assert.equal(village.getSpellCost("lightning"), Math.round(SPELL_COSTS.lightning * 0.8), "lightning (25) with -20% = 20");
  assert.equal(village.getSpellCost("shield"), Math.round(SPELL_COSTS.shield * 0.8), "shield (20) with -20% = 16");
  assert.equal(village.getSpellCost("meteor"), Math.round(SPELL_COSTS.meteor * 0.8), "meteor (35) with -20% = 28");
  const woodBefore = village.wood;
  village.addWood(100);
  assert.equal(village.wood - woodBefore, 140, "+40% harvest yield turns +100 wood into +140");
  const woodBeforeRefund = village.wood;
  village.addWood(100, { skipMultiplier: true });
  assert.equal(village.wood - woodBeforeRefund, 100, "skipMultiplier avoids demolish refund exploit");

  // 6. Sát Tinh Đại Dương reduces Kraken slap damage on Wolf
  wolf.bond = 0;
  wolf.tauntShieldTimer = 0;
  wolf.blessings = {};
  wolf.syncCombatStats(village);
  wolf.hp = wolf.maxHp;
  const hpBeforeKraken = wolf.hp;
  wolf.takeDamage(100, { isKraken: true });
  const dmgTaken = hpBeforeKraken - wolf.hp;
  assert.equal(dmgTaken, 70, "Sát Tinh Đại Dương Lv.5 (-30% boss/Kraken dmg) reduces 100 Kraken slap to 70");

  // 7. burn_dot ticks on Kraken during active phase
  const kr = new KrakenBoss({ waterX: 200, waterY: 200, shoreX: 260, shoreY: 220, waveNumber: 3 });
  kr.phase = "active";
  kr.burnTimer = 3.0;
  kr.burnPctPerSec = 10;
  kr._burnTickTimer = 0;
  const krHpBefore = kr.hp;
  kr.update(0.1, { creature: wolf, island: { isOnLand: () => true } });
  assert.ok(kr.hp < krHpBefore, "burn_dot deals DoT damage to active Kraken");

  // 8. Enemy burn_dot & frost_bite slow work in Enemy.update
  const dummyIsland = { isOnLand: () => true, getIslandField: () => 0.5, centerX: 500, centerY: 500 };
  const en = new Enemy({ kind: "raider", x: 100, y: 100, waveNumber: 1, sprites: {} });
  en.hasLanded = true;
  en.burnTimer = 3.0;
  en.burnPctPerSec = 10;
  en._burnTickTimer = 0;
  en.frostSlowTimer = 2.5;
  en.frostSlowPct = 36;
  const enHpBefore = en.hp;
  en.update(0.1, { island: dummyIsland, creature: wolf, villagers: [], village, resources: [], militia: [] });
  assert.ok(en.hp < enHpBefore, "burn_dot deals DoT damage to Enemy");
  assert.ok(en.frostSlowTimer < 2.5, "frostSlowTimer ticks down cleanly");
});

test("KrakenBoss dynamic HP/slap scaling, Enrage (-35% armor vs x2 Lightning), interruptible Wave Slam, Boss burn cap, and Endless wave > 10 scaling", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Enemy, TownAltar, VillageManager, WaveManager, KrakenBoss } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.5,
  };
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});

  // 1. Dynamic Kraken HP scaling & activeTimer = 38.0
  const kEarly = new KrakenBoss({
    waterX: 200,
    waterY: 200,
    shoreX: 260,
    shoreY: 220,
    waveNumber: 1,
    creatureAtk: 18,
    creatureMaxHp: 120,
    krakenKilled: 0,
  });
  assert.equal(kEarly.activeTimer, 38.0);
  // baseHp = 520 + 120 + 0 = 640; scaleByWolf = round(18*18 + 120*1.35) = 486 -> 640
  assert.equal(kEarly.maxHp, 640);

  const kLate = new KrakenBoss({
    waterX: 200,
    waterY: 200,
    shoreX: 260,
    shoreY: 220,
    waveNumber: 12,
    creatureAtk: 180,
    creatureMaxHp: 1200,
    krakenKilled: 3,
  });
  // baseHp = 520 + 1440 + 840 = 2800; scaleByWolf = round(180*18 + 1200*1.35) = 4860
  // Gói 3 sizeScale = 1 + 0*0.035 + 3*0.08 = 1.24 -> round(4860 * 1.24) = 6026
  assert.equal(kLate.sizeScale, 1.24);
  assert.equal(kLate.maxHp, Math.round(4860 * 1.24));

  // 2. Enrage at <= 50% HP: -35% normal armor, Lightning x2 armor-piercing
  const wolf = new Creature(260, 220);
  wolf.growth = 95; // Lv 10 biped
  wolf.bond = 0;
  wolf.tauntShieldTimer = 0;
  wolf.syncCombatStats(village);
  wolf.maxHp = 1000;
  wolf.hp = 1000;

  kLate.phase = "active";
  kLate.hp = Math.round(kLate.maxHp * 0.52);
  let hornCount = 0;
  let shakeCount = 0;
  const floatTexts = [];
  const particles = {
    spawn() {},
    spawnRing() {},
    spawnBurst() {},
    spawnText(_x, _y, text) { floatTexts.push(text); },
  };
  const sfx = {
    warHorn() { hornCount++; },
    hit() {},
    thunder() {},
    slap() {},
  };
  const triggerShake = () => { shakeCount++; };

  // Drop Kraken to <= 50% HP -> triggers Enrage
  kLate.takeDamage(200, { source: "wolf", creature: wolf, island, particles, sfx, triggerShake });
  assert.equal(kLate.enraged, true, "Kraken must enrage at <= 50% HP");
  assert.equal(hornCount, 1);
  assert.ok(shakeCount >= 1);
  assert.ok(floatTexts.some((t) => t.includes("KRAKEN CUỒNG NỘ")));

  // Enraged normal damage reduced by 35% (100 -> 65)
  const hpBeforeNorm = kLate.hp;
  const normDealt = kLate.takeDamage(100, { source: "wolf", creature: wolf, island, particles, sfx });
  assert.equal(normDealt, 65, "Enraged Kraken shell must reduce normal damage by 35%");
  assert.equal(kLate.hp, hpBeforeNorm - 65);

  // Lightning pierces Enraged armor at x2.0 (100 -> 200)
  const hpBeforeBolt = kLate.hp;
  const boltDealt = kLate.takeDamage(100, { source: "lightning", creature: wolf, island, particles, sfx });
  assert.equal(boltDealt, 200, "Lightning must pierce Enraged Kraken armor at x2.0");
  assert.equal(kLate.hp, hpBeforeBolt - 200);

  // 3. Wave Slam windup (1.4s) + Lightning interrupt (3.0s stun)
  kLate.stunTimer = 0;
  kLate.slamCooldown = 0.05;
  kLate.slamWindupTimer = 0;
  kLate.attackCooldown = 5.0; // isolate slam
  floatTexts.length = 0;
  kLate.update(0.1, { creature: wolf, island, particles, sfx, triggerShake });
  assert.ok(kLate.slamWindupTimer > 1.3 && kLate.slamWindupTimer <= 1.4, "Wave Slam enters 1.4s windup");
  assert.ok(floatTexts.some((t) => t.includes("GỒNG ĐẬP SÓNG")));

  floatTexts.length = 0;
  kLate.takeDamage(80, { source: "lightning", creature: wolf, island, particles, sfx, triggerShake });
  assert.equal(kLate.slamWindupTimer, 0, "Lightning cancels Wave Slam windup");
  assert.ok(kLate.stunTimer >= 3.0, "Interrupting Wave Slam stuns Kraken for 3.0s");
  assert.equal(kLate.slamCooldown, 7.5);
  assert.ok(floatTexts.some((t) => t.includes("NGẮT CHIÊU KRAKEN! CHOÁNG 3s!")));

  // 4. Uninterrupted Enraged Wave Slam deals ~22% Wolf Max HP, stuns Wolf 1.1s, and summons 1-2 raiders
  kLate.stunTimer = 0;
  kLate.slamWindupTimer = 0.05;
  kLate.attackCooldown = 5.0;
  wolf.hp = 1000;
  wolf.stunnedTimer = 0;
  wolf.combatStunTimer = 0;
  wolf.tauntShieldTimer = 0;
  let summoned = null;
  kLate.update(0.1, {
    creature: wolf,
    island,
    particles,
    sfx,
    triggerShake,
    onSummonMinions: (sx, sy, count) => {
      summoned = { sx, sy, count };
    },
  });
  assert.equal(wolf.hp, 780, "Uninterrupted Wave Slam deals 22% of Wolf Max HP (220)");
  assert.ok(wolf.combatStunTimer >= 1.1, "Uninterrupted Wave Slam stuns unshielded Wolf for 1.1s");
  assert.equal(wolf.stunnedTimer, 0, "Wave Slam short stun must not trigger 55%-HP KO recovery");
  assert.ok(summoned && summoned.count >= 1 && summoned.count <= 2, "Enraged Wave Slam summons 1-2 sea raiders");

  // 5. Tentacle slap scales with >= 11% Wolf maxHp and 1.45s cooldown
  kLate.stunTimer = 0;
  kLate.slamCooldown = 7.5;
  kLate.slamWindupTimer = 0;
  kLate.attackCooldown = 0.05;
  wolf.x = kLate.shoreX;
  wolf.y = kLate.shoreY;
  wolf.hp = 1000;
  kLate.update(0.1, { creature: wolf, island, particles, sfx });
  // max(36 + 12*8 = 132, 1000*0.11 = 110) = 132
  assert.equal(wolf.hp, 1000 - 132, "Tentacle slap deals max(36 + wave*8, 11% Wolf maxHp)");
  assert.equal(kLate.attackCooldown, 1.45, "Tentacle slap resets attackCooldown to 1.45s");

  // 6. burn_dot cap (35% effectiveness, capped at 3.5% Max HP/sec) on Kraken & Boss vs full burn on normal raider
  const kBurn = new KrakenBoss({
    waterX: 200,
    waterY: 200,
    shoreX: 260,
    shoreY: 220,
    waveNumber: 5,
    creatureAtk: 50,
    creatureMaxHp: 400,
  });
  kBurn.phase = "active";
  kBurn.maxHp = 2000;
  kBurn.hp = 2000;
  kBurn.burnTimer = 3.0;
  kBurn.burnPctPerSec = 11; // Lv5 burn_dot: 11 * 0.35 = 3.85 -> capped at 3.5% -> 70/s -> 35 per 0.5s tick
  kBurn._burnTickTimer = 0;
  kBurn.stunTimer = 5.0;
  kBurn.update(0.1, { creature: wolf, island, particles });
  assert.equal(2000 - kBurn.hp, 35, "Kraken burn_dot must cap at 3.5% Max HP/s (35 per 0.5s tick on 2000 HP)");

  const bossEnemy = new Enemy({ kind: "boss", x: 100, y: 100, waveNumber: 5, sprites: {} });
  bossEnemy.hasLanded = true;
  bossEnemy.maxHp = 2000;
  bossEnemy.hp = 2000;
  bossEnemy.burnTimer = 3.0;
  bossEnemy.burnPctPerSec = 11;
  bossEnemy._burnTickTimer = 0;
  bossEnemy.update(0.1, { island, creature: null, villagers: [], village, resources: [], militia: [], particles });
  assert.equal(2000 - bossEnemy.hp, 35, "Boss Enemy burn_dot must cap at 3.5% Max HP/s (35 per 0.5s tick)");

  const raider = new Enemy({ kind: "raider", x: 100, y: 100, waveNumber: 1, sprites: {} });
  raider.hasLanded = true;
  raider.maxHp = 200;
  raider.hp = 200;
  raider.burnTimer = 3.0;
  raider.burnPctPerSec = 10; // Normal enemy: full 10%/s -> 10 per 0.5s tick
  raider._burnTickTimer = 0;
  raider.update(0.1, { island, creature: null, villagers: [], village, resources: [], militia: [], particles });
  assert.equal(200 - raider.hp, 10, "Normal raider still takes full 100% burn_dot");

  // 7. Endless wave > 10 scaling: Math.pow(1.11, waveNumber - 10) on hpScale & atkScale
  const wm10 = new WaveManager(island);
  wm10.waveNumber = 10;
  wm10.activeBeach = wm10.beaches[0];
  wm10.spawnWaveEnemies();
  const r10 = wm10.enemies.find((e) => e.kind === "raider");

  const wm15 = new WaveManager(island);
  wm15.waveNumber = 15;
  wm15.activeBeach = wm15.beaches[0];
  wm15.spawnWaveEnemies();
  const r15 = wm15.enemies.find((e) => e.kind === "raider");

  assert.ok(r10 && r15);
  const w10Scale = 1 + (10 - 1) * 0.14 + (10 - 4) * 0.14;
  const w15Scale = w10Scale * Math.pow(1.11, 5);
  const expectedRatio = w15Scale / w10Scale;
  const actualHpRatio = r15.maxHp / r10.maxHp;
  assert.ok(
    Math.abs(actualHpRatio - expectedRatio) < 0.06,
    `Expected Endless Wave 15 HP ratio ~${expectedRatio.toFixed(2)}, got ${actualHpRatio.toFixed(2)}`
  );

  // 8. spawnKrakenMinions puts sea raiders on land into seaPredators
  const beforePreds = wm15.seaPredators.length;
  const spawnedList = wm15.spawnKrakenMinions(260, 220, 2, particles);
  assert.equal(spawnedList.length, 2);
  assert.equal(wm15.seaPredators.length, beforePreds + 2);
});

test("Pincer 2-beach landings (even waves >= 6), Wave 5-10 steeper slope, tighter countdowns (>= 32s), and Nightmare 1.35x boost", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/combat.js"]);
  const { WaveManager, KrakenBoss } = sb.BW2;

  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.4,
  };

  const rings = [];
  const texts = [];
  const particles = {
    spawn() {},
    spawnRing(x, y, r, color) { rings.push({ x, y, r, color }); },
    spawnText(_x, _y, text) { texts.push(text); },
  };
  const sfx = { warHorn() {} };

  // 1. Pincer wave selection & enemy split on Wave 6, 8, 10, 12 (not on 4, 5, 7, 9)
  const wm = new WaveManager(island);
  assert.equal(wm.isPincerWave(4), false);
  assert.equal(wm.isPincerWave(5), false);
  assert.equal(wm.isPincerWave(6), true);
  assert.equal(wm.isPincerWave(7), false);
  assert.equal(wm.isPincerWave(8), true);
  assert.equal(wm.isPincerWave(10), true);
  assert.equal(wm.isPincerWave(12), true);

  wm.waveNumber = 10;
  wm.activeBeach = wm.pickBeach();
  let startInfo = null;
  wm.spawnWaveEnemies(particles, sfx, (_w, info) => { startInfo = info; });
  assert.equal(startInfo.isPincer, true);
  assert.ok(startInfo.secondaryBeach && startInfo.secondaryBeach.id !== startInfo.primaryBeach.id);

  // Verify bosses stay on primaryBeach and ~35-40% regular enemies land on secondaryBeach
  const bosses = wm.enemies.filter((e) => e.kind === "boss" || e.kind === "rival_tiger" || e.kind === "rival_bear");
  const regulars = wm.enemies.filter((e) => e.kind !== "boss" && e.kind !== "rival_tiger" && e.kind !== "rival_bear");
  const secRegulars = regulars.filter((e) => e.spawnBeachId === startInfo.secondaryBeach.id);
  assert.equal(bosses.length, 2);
  assert.ok(bosses.every((b) => b.spawnBeachId === startInfo.primaryBeach.id), "Bosses must spawn at primaryBeach");
  assert.ok(secRegulars.length >= 1 && secRegulars.length <= Math.ceil(regulars.length * 0.45), "35-40% regulars spawn at secondaryBeach");
  assert.ok(rings.length >= 2, "Red warning rings must spawn at both beaches");
  assert.ok(texts.some((t) => t.includes("⚔ QUÁI ĐỔ BỘ GỌNG KÌM 2 HƯỚNG!")));

  // Verify secondaryBeach is indeed the farthest beach from primaryBeach
  const chosenDist = Math.hypot(
    startInfo.secondaryBeach.spawnX - startInfo.primaryBeach.spawnX,
    startInfo.secondaryBeach.spawnY - startInfo.primaryBeach.spawnY
  );
  for (const b of wm.beaches) {
    const d = Math.hypot(b.spawnX - startInfo.primaryBeach.spawnX, b.spawnY - startInfo.primaryBeach.spawnY);
    assert.ok(chosenDist + 0.01 >= d, "secondaryBeach must be farthest from primaryBeach");
  }

  // 2. Inter-wave countdown tightens from Wave 5+ in Nightmare mode and never drops below 32s
  wm.difficulty = "nightmare";
  assert.equal(wm.getNextWaveCountdown(1), 80);
  assert.equal(wm.getNextWaveCountdown(3), 80);
  assert.equal(wm.getNextWaveCountdown(4), 64, "20% shorter heading into Wave 5");
  assert.ok(wm.getNextWaveCountdown(6) < 64 && wm.getNextWaveCountdown(6) >= 48);
  assert.equal(wm.getNextWaveCountdown(20), 48, "Nightmare Endless floor 48s keeps 1v1 duels unlocked");

  // 3. Nightmare 1.35x multiplier on Wave enemies, early wave diamonds (+13), and KrakenBoss
  const wmNorm = new WaveManager(island);
  wmNorm.difficulty = "normal";
  wmNorm.waveNumber = 7;
  wmNorm.activeBeach = wmNorm.pickBeach();
  wmNorm.spawnWaveEnemies();
  const rNorm = wmNorm.enemies.find((e) => e.kind === "raider");

  const wmNight = new WaveManager(island);
  wmNight.difficulty = "nightmare";
  wmNight.waveNumber = 7;
  wmNight.activeBeach = wmNight.pickBeach();
  wmNight.spawnWaveEnemies();
  const rNight = wmNight.enemies.find((e) => e.kind === "raider");

  assert.ok(Math.abs(rNight.maxHp / rNorm.maxHp - 1.35) < 0.03, "Nightmare raider HP must be ~1.35x Normal");
  assert.ok(Math.abs(rNight.atk / rNorm.atk - 1.35) < 0.06, "Nightmare raider ATK must be ~1.35x Normal");

  const fakeCreature = { equipment: { essence: 0 } };
  wmNight.state = "COUNTDOWN";
  wmNight.countdown = 40;
  wmNight.callWaveNow({ addMana() {} }, particles, sfx, fakeCreature);
  assert.equal(fakeCreature.equipment.essence, 15, "Nightmare early wave call (>15s) grants +15 Diamonds (12 * 1.25)");

  const kNorm = new KrakenBoss({ waveNumber: 8, creatureAtk: 80, creatureMaxHp: 600, difficulty: "normal" });
  const kNight = new KrakenBoss({ waveNumber: 8, creatureAtk: 80, creatureMaxHp: 600, difficulty: "nightmare" });
  assert.equal(kNight.maxHp, Math.round(kNorm.maxHp * 1.35), "Nightmare Kraken HP must be 1.35x Normal");
});

test("Black & White 2 Peaceful Pacing: Normal 120s/140-155s timers, Peace Pause, Impressiveness Milestones, and Wolf Fetch", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/blessings.js", "js/village.js", "js/combat.js", "js/creature.js"]);
  const { WaveManager, VillageManager, IMPRESSIVENESS_MILESTONES, Creature } = sb.BW2;

  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getSafeLandPoint: (x, y) => ({ x, y }),
    clampToLand: (x, y) => ({ x, y }),
    isInStream: () => false,
    isInWater: () => false,
  };
  const particles = {
    spawn() {},
    spawnRing() {},
    spawnText() {},
    spawnBurst() {},
  };
  const sfx = {
    warHorn() {},
    pet() {},
    play() {},
  };

  // 1. Relaxed Normal wave & predator timers + Peace Pause
  const wm = new WaveManager(island);
  assert.equal(wm.countdown, 120, "Normal Wave 1 opening countdown should be 120s");
  assert.equal(wm.predatorTimer, 150, "Normal opening predatorTimer should be 150s");
  for (const cleared of [1, 2, 3, 4, 5, 9]) {
    const nextCd = wm.getNextWaveCountdown(cleared);
    assert.ok(nextCd >= 140 && nextCd <= 155, `Normal post-wave ${cleared} countdown (${nextCd}s) must be in 140-155s`);
  }
  const endlessCd10 = wm.getNextWaveCountdown(10);
  assert.ok(endlessCd10 >= 90 && endlessCd10 <= 105, `Normal Endless post-wave 10 countdown (${endlessCd10}s) must be in 90-105s`);

  // Peace Pause freezes countdown and predatorTimer in Normal mode
  const activeVillagers = [
    { alive: true, inHouse: false },
    { alive: true, inHouse: false },
  ];
  const startCd = wm.countdown;
  const startPred = wm.predatorTimer;
  wm.update(10.0, {
    village: { buildings: [], villagers: activeVillagers, altarX: 1200, altarY: 900, getBuildingStats: () => ({}) },
    villagers: activeVillagers,
    creature: null,
    particles,
    sfx,
    peacePause: true,
  });
  assert.equal(wm.countdown, startCd, "Peace Pause must freeze wave countdown in Normal mode");
  assert.equal(wm.predatorTimer, startPred, "Peace Pause must freeze predatorTimer in Normal mode");

  // Nightmare ignores Peace Pause
  wm.difficulty = "nightmare";
  wm.update(5.0, {
    village: { buildings: [], villagers: activeVillagers, altarX: 1200, altarY: 900, getBuildingStats: () => ({}) },
    villagers: activeVillagers,
    creature: null,
    particles,
    sfx,
    peacePause: true,
  });
  assert.ok(wm.countdown < startCd, "Nightmare mode must ignore Peace Pause");
  assert.ok(wm.predatorTimer < startPred, "Nightmare mode must keep predatorTimer ticking");

  // 2. Impressiveness Milestones
  assert.deepEqual([...IMPRESSIVENESS_MILESTONES], [300, 600, 1000, 1500, 2200, 3000]);
  const vm = new VillageManager(island);
  vm.petitionImpressivenessBonus = 0;
  assert.deepEqual([...vm.getUnclaimedImpressMilestones([])], []);
  vm.petitionImpressivenessBonus = 650;
  assert.deepEqual([...vm.getUnclaimedImpressMilestones([])], [300, 600]);
  assert.deepEqual([...vm.getUnclaimedImpressMilestones([300])], [600]);
  vm.petitionImpressivenessBonus = 3100;
  assert.deepEqual([...vm.getUnclaimedImpressMilestones([300, 600, 1000])], [1500, 2200, 3000]);

  // 3. Leisurely Wolf Fetch mini-game
  const wolf = new Creature(1200, 900);
  wolf.energy = 90;
  wolf.hunger = 15;
  wolf.mood = 50;
  const startGrowth = wolf.growth;
  let manaGained = 0;
  const fakeVillage = {
    altarX: 1200,
    altarY: 900,
    buildings: [],
    villagers: [],
    addMana(v) { manaGained += v; },
    getBuildingStats() { return {}; },
  };

  // Reject too close (< 120px) and too far (> 420px)
  const nearTree = { kind: "tree", alive: true, x: 1280, y: 900, isAirborne: false };
  assert.equal(wolf.noticeThrownRock(nearTree, particles, { dist: 80 }), false);
  const farWood = { kind: "wood", alive: true, x: 1700, y: 900, isAirborne: false };
  assert.equal(wolf.noticeThrownRock(farWood, particles, { dist: 500 }), false);

  // Accept thrown tree/wood/rock/stone/ore at 120-420px
  const thrownTree = { kind: "tree", alive: true, x: 1420, y: 900, isAirborne: false };
  assert.equal(wolf.noticeThrownRock(thrownTree, particles, { dist: 220 }), true);
  assert.equal(wolf.aiState, "FETCH_ROCK");
  assert.equal(wolf.currentThought, "🐾 Chơi nhặt đồ với Thần nào!");

  // Move wolf right next to the landed item and step update() to complete Fetch
  wolf.x = 1400;
  wolf.y = 900;
  wolf.update(0.1, {
    island,
    village: fakeVillage,
    resources: [thrownTree],
    hand: null,
    particles,
    sfx,
    enemies: [],
    kraken: null,
    fishShoal: null,
  });

  assert.equal(wolf.aiState, "IDLE");
  assert.equal(wolf.actionAnim && wolf.actionAnim.key, "wolf_happy_pet");
  assert.ok(wolf.mood >= 68, `Expected +18 Mood (got ${wolf.mood})`);
  assert.ok(wolf.growth >= startGrowth + 1.19, `Expected +1.2% Growth (got ${wolf.growth - startGrowth})`);
  assert.equal(manaGained, 15, "Expected +15 Mana on Fetch completion");
  assert.ok(wolf.fetchCooldown >= 19.5, `Expected 20s fetchCooldown (got ${wolf.fetchCooldown})`);

  // Cooldown blocks immediate re-trigger
  const anotherRock = { kind: "rock", alive: true, x: 1620, y: 900, isAirborne: false };
  assert.equal(wolf.noticeThrownRock(anotherRock, particles, { dist: 220 }), false);
});

test("SoundFX integrates libs/ZzFX.js across all 32 SFX methods with valid samples, throttling, mute safety, and fallback", async () => {
  // Stub global AudioContext & StereoPannerNode so we can import the unmodified ES module libs/ZzFX.js in Node
  const origAudioCtx = globalThis.AudioContext;
  const origPanner = globalThis.StereoPannerNode;
  class StubAudioContext {
    constructor() {
      this.state = "suspended";
      this.sampleRate = 44100;
      this.currentTime = 0;
      this.destination = {};
      this.resumedCount = 0;
    }
    resume() {
      this.resumedCount += 1;
      this.state = "running";
      return Promise.resolve();
    }
    createBuffer(ch, len) {
      const data = new Float32Array(len);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      return { buffer: null, playbackRate: { value: 1 }, loop: false, connect() { return this; }, start() {}, stop() {} };
    }
    createGain() {
      return { gain: { value: 1 }, connect() { return this; } };
    }
  }
  class StubStereoPannerNode {
    connect(dest) { return dest; }
  }
  globalThis.AudioContext = StubAudioContext;
  globalThis.StereoPannerNode = StubStereoPannerNode;

  let zzfxMod;
  try {
    zzfxMod = await import("../libs/ZzFX.js");
  } finally {
    if (origAudioCtx === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = origAudioCtx;
    if (origPanner === undefined) delete globalThis.StereoPannerNode;
    else globalThis.StereoPannerNode = origPanner;
  }

  const { ZZFX } = zzfxMod;
  assert.equal(typeof zzfxMod.zzfx, "function");
  assert.equal(typeof ZZFX.buildSamples, "function");

  const sb = loadBrowserScripts(["js/assets.js"]);
  const { SoundFX } = sb.BW2;

  let fakeNow = 1000;
  sb.performance = { now: () => fakeNow };
  const scheduled = [];
  sb.setTimeout = (fn, ms) => {
    scheduled.push({ fn, ms });
    return scheduled.length;
  };

  const calls = [];
  sb.ZZFX = ZZFX;
  sb.zzfx = (...params) => {
    calls.push(params);
    // Validate every emitted parameter vector through the REAL ZzFX v1.4.0 synth engine
    const samples = ZZFX.buildSamples(...params);
    assert.ok(samples instanceof Float32Array && samples.length > 0, "ZZFX.buildSamples must return non-empty Float32Array");
    for (let i = 0; i < samples.length; i += Math.max(1, Math.floor(samples.length / 32))) {
      assert.ok(Number.isFinite(samples[i]), `Sample ${i} must be finite (got ${samples[i]})`);
    }
    return {};
  };

  const sfx = new SoundFX();

  // 1. Trigger all 32 SFX methods (including boolean variants)
  const invocations = [
    () => sfx.pickup(),
    () => sfx.throwObj(),
    () => sfx.bounce(0.8),
    () => sfx.splash(),
    () => sfx.pet(),
    () => sfx.slap(),
    () => sfx.eat(false),
    () => sfx.eat(true),
    () => sfx.learn(true),
    () => sfx.learn(false),
    () => sfx.morph(true),
    () => sfx.morph(false),
    () => sfx.chop(),
    () => sfx.build(),
    () => sfx.buildDone(),
    () => sfx.rain(),
    () => sfx.thunder(),
    () => sfx.assignJob(),
    () => sfx.blueprint(),
    () => sfx.error(),
    () => sfx.growUp(),
    () => sfx.creatureBless(),
    () => sfx.creatureInferno(),
    () => sfx.dance(),
    () => sfx.roar(),
    () => sfx.wolfHowl(false),
    () => sfx.wolfHowl(true),
    () => sfx.heavyStep(false),
    () => sfx.heavyStep(true),
    () => sfx.fetch(),
    () => sfx.treat(),
    () => sfx.scold(),
    () => sfx.whip(),
    () => sfx.arrow(),
    () => sfx.hit(false),
    () => sfx.hit(true),
    () => sfx.warHorn(),
    () => sfx.victory(),
  ];

  for (const fn of invocations) {
    fakeNow += 500;
    const before = calls.length;
    fn();
    assert.ok(calls.length > before, "Each SFX method must trigger window.zzfx(...)");
  }

  // Run all scheduled multi-note sequence callbacks and confirm they also synthesize cleanly
  assert.ok(scheduled.length >= 20, "Multi-note arpeggios/fanfares should schedule delayed ZzFX steps");
  const callsBeforeSeq = calls.length;
  for (const job of scheduled) job.fn();
  assert.equal(calls.length, callsBeforeSeq + scheduled.length, "All scheduled ZzFX sequence notes must fire when unmuted");

  // ensureContext should share & resume ZZFX.audioContext
  assert.equal(sfx.ctx, ZZFX.audioContext, "SoundFX should share ZZFX.audioContext");
  assert.ok(ZZFX.audioContext.resumedCount >= 1, "SoundFX.ensureContext must resume suspended ZZFX.audioContext");

  // 2. Per-key spam throttling prevents distortion on rapid calls
  fakeNow += 500;
  const beforeSpam = calls.length;
  sfx.chop();
  sfx.chop();
  sfx.chop();
  assert.equal(calls.length, beforeSpam + 1, "Rapid duplicate chop() calls within minGapMs must be throttled");

  // 3. Mute guard blocks both immediate SFX and pending delayed arpeggio notes
  fakeNow += 500;
  scheduled.length = 0;
  sfx.victory();
  const afterVictoryStart = calls.length;
  sfx.toggleMute();
  assert.equal(sfx.muted, true);
  for (const job of scheduled) job.fn();
  fakeNow += 500;
  sfx.thunder();
  sfx.slap();
  assert.equal(calls.length, afterVictoryStart, "Muted SoundFX must block both new calls and pending sequence notes");

  // 4. Graceful fallback to Web Audio playTone/playNoise if window.zzfx is unavailable
  sfx.toggleMute();
  delete sb.zzfx;
  let fallbackTones = 0;
  sfx.playTone = () => { fallbackTones += 1; };
  sfx.playNoise = () => {};
  fakeNow += 500;
  sfx.pickup();
  assert.ok(fallbackTones >= 1, "SoundFX must fall back to playTone when window.zzfx is unavailable");
});

test("4-Season Cycle modifiers: Summer Dock/Market +25%, Autumn Wood/Grain +30%, Winter Wolf +15% ATK/+15% Speed & Energy Regen", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/blessings.js", "js/village.js", "js/creature.js"]);
  const { VillageManager, Building, Creature } = sb.BW2;

  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getSafeLandPoint: (x, y) => ({ x, y }),
    clampToLand: (x, y) => ({ x, y }),
    isInStream: () => false,
    isInWater: () => false,
  };
  const altar = { x: 1200, y: 900, hp: 600, maxHp: 600, syncMaxHp() {} };
  const village = new VillageManager(altar, null);
  assert.equal(village.seasonId, "spring", "Village starts in Spring by default");

  // 1. Autumn: +30% Wood & Grain delivery yield (and skipMultiplier bypasses it)
  village.seasonId = "autumn";
  const woodBefore = village.wood;
  const grainBefore = village.grain;
  village.addWood(20);
  village.addGrain(20);
  assert.equal(village.wood - woodBefore, 26, "Autumn adds +30% Wood delivery yield (20 -> 26)");
  assert.equal(village.grain - grainBefore, 26, "Autumn adds +30% Grain delivery yield (20 -> 26)");
  village.addWood(20, { skipMultiplier: true });
  assert.equal(village.wood - woodBefore, 46, "skipMultiplier must bypass Autumn bonus");

  // 2. Summer: +25% Dock fishing yield & +25% Market diamond timer speed
  village.seasonId = "summer";
  const market = new Building({ type: "market", x: 1250, y: 900, built: true });
  market.marketTimer = 10.0;
  market.update(4.0, null, { village, creature: null, villagers: [], sfx: null });
  assert.equal(market.marketTimer, 5.0, "Summer speeds up Market timer by 1.25x (4s * 1.25 = 5s elapsed)");

  const dock = new Building({ type: "dock", x: 1400, y: 900, built: true });
  dock.dockTimer = 0.05;
  const grainBeforeDock = village.grain;
  dock.update(0.1, null, { village, creature: null, villagers: [], sfx: null, weatherKind: "sunny" });
  assert.equal(village.grain - grainBeforeDock, 15, "Summer Dock Lv 1 fishing yields +25% (12 -> 15)");

  // 3. Winter: Snow Wolf gets +15% ATK, +15% Speed, and passive Energy regen
  const wolf = new Creature(1200, 900);
  village.seasonId = "spring";
  wolf.syncCombatStats(village);
  const springAtk = wolf.atk;
  const springSpeed = wolf.speed;

  village.seasonId = "winter";
  wolf.syncCombatStats(village);
  assert.equal(wolf.atk, Math.round(springAtk * 1.15), "Winter boosts Wolf ATK by +15%");
  assert.equal(wolf.speed, Math.round(springSpeed * 1.15), "Winter boosts Wolf Speed by +15%");

  wolf.energy = 50;
  wolf.hunger = 10;
  wolf.update(1.0, {
    island,
    village,
    seasonId: "winter",
    resources: [],
    villagers: [],
    enemies: [],
    particles: null,
    sfx: null,
  });
  assert.ok(wolf.energy > 51.0, `Winter must regenerate Snow Wolf energy faster (got ${wolf.energy.toFixed(2)})`);
});

test("Rival Beast 1v1 Duel: wolf-only targeting, non-lethal 10% HP stop, and natural quarry AoE rules", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/blessings.js", "js/village.js", "js/combat.js", "js/creature.js"]);
  const { Enemy, Creature, Villager, VillageManager, Building, createEnemySprites } = sb.BW2;
  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getSafeLandPoint: (x, y) => ({ x, y }),
    clampToLand: (x, y) => ({ x, y }),
    isInStream: () => false,
    isInWater: () => false,
  };
  const altar = { x: 1200, y: 800, hp: 600, maxHp: 600, syncMaxHp() {} };
  const village = new VillageManager(altar, null);
  const house = new Building({ type: "house", x: 1240, y: 900, built: true });
  village.buildings.push(house);

  const wolf = new Creature(1150, 900);
  wolf.maxHp = 300;
  wolf.hp = 300;
  wolf.atk = 40;
  const sprites = createEnemySprites();

  // 1. Spawn Rival Beast Duel Boss with dynamic HP/ATK scaling
  const duelMaxHp = Math.max(480, Math.round(wolf.maxHp * 1.45));
  const duelAtk = Math.max(18, Math.round(wolf.atk * 0.72));
  const rival = new Enemy({
    kind: "rival_tiger",
    x: 1260,
    y: 900,
    maxHp: duelMaxHp,
    atk: duelAtk,
    isDuelBoss: true,
    hasLanded: true,
    sprites,
  });
  assert.equal(rival.isDuelBoss, true);
  assert.equal(rival.maxHp, 480);
  assert.equal(rival.atk, 29);

  // Rival Duel Boss targets ONLY the Snow Wolf for primary 1v1 targeting
  const villager = new Villager({ x: 1250, y: 910 });
  const chosen = rival.findTarget(wolf, [villager], village, [], []);
  assert.equal(chosen.kind, "wolf");
  assert.equal(chosen.target, wolf);

  // 2. Wolf taking lethal-level hit from isDuelBoss auto-stops at 10% HP without stunning/killing Wolf
  let defeatTriggered = false;
  wolf.hp = 45;
  wolf.takeDamage(120, {
    attacker: rival,
    village,
    onDuelWolfDefeated: () => {
      defeatTriggered = true;
    },
  });
  assert.equal(defeatTriggered, true, "onDuelWolfDefeated must trigger when Wolf HP drops to <= 10%");
  assert.equal(wolf.isStunned(), false, "Wolf must NOT be stunned/killed in a 1v1 Duel");
  assert.ok(wolf.hp >= Math.ceil(wolf.maxHp * 0.1), "Wolf HP must stay at >= 10% floor");

  // 3. Nearby villager caught inside boss 3rd-hit AoE takes natural collateral damage (no artificial duel shield)
  const miner = new Villager({ x: 1290, y: 900 });
  const minerHpBefore = miner.hp;
  rival.hitCount = 2;
  rival.attackCooldown = 0;
  rival.x = wolf.x + 20;
  rival.y = wolf.y;
  wolf.hp = 300;
  rival.update(0.1, {
    island,
    creature: wolf,
    villagers: [miner],
    village,
    resources: [],
    enemies: [rival],
    particles: null,
    sfx: null,
  });
  assert.ok(miner.hp < minerHpBefore || !miner.alive, "Miner caught in rival beast AoE takes natural collateral damage");
});

test("Mid-to-Late-Game Rebalance: resource caps, 15s grain upkeep & starving, 600 Mana cap, 55% regen, Apex costs, Tower %HP+slow, Militia scaling/aura, and Military Tech", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/village.js",
    "js/entities.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { VillageManager, Building, TownAltar, Villager, Enemy, Projectile, MilitiaUnit, Creature } = sb.BW2;

  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getIslandField: () => 0.4,
  };
  const sprites = { altar: { canvas: {} }, granary: { canvas: {} }, market: { canvas: {} }, tower: { canvas: {} }, shrine: { canvas: {} }, wonder: { canvas: {} } };
  const altar = new TownAltar(1200, 900, sprites);
  const village = new VillageManager(altar, sprites);

  // 1. Resource storage caps + clamping (legacy over-cap safe)
  assert.equal(village.getResourceCap(), 1200, "Base resource cap is 1200");
  village.buildings.push(new Building({ type: "granary", x: 1100, y: 900, sprites, built: true, level: 2 }));
  village.buildings.push(new Building({ type: "market", x: 1300, y: 900, sprites, built: true, level: 1 }));
  assert.equal(village.getResourceCap(), 1200 + 1200 + 300, "Lv2 Granary (+1200) + Market (+300) = 2700 cap");
  village.wood = 99999;
  village.stone = 50000;
  village.grain = 40000;
  village.clampResources();
  assert.equal(village.wood, 2700);
  assert.equal(village.stone, 2700);
  assert.equal(village.grain, 2700);
  village.addWood(500);
  assert.equal(village.wood, 2700, "addWood clamps at resource cap");

  // 2. Periodic 15s grain consumption (normal vs winter) & starving -25% villager work speed
  const popList = [];
  for (let i = 0; i < 10; i++) popList.push(new Villager({ x: 1220 + i * 5, y: 920 }));
  village.grain = 100;
  village.seasonId = "spring";
  village.grainUpkeepTimer = 0;
  village.update(15.0, null, null, popList, null, null, "sunny", "spring");
  assert.equal(village.grain, 100 - Math.round(10 * 0.75), "10 pop consumes 8 grain per 15s in spring");
  assert.equal(village.starving, false);

  village.grain = 10;
  village.grainUpkeepTimer = 0;
  village.update(15.0, null, null, popList, null, null, "sunny", "winter");
  assert.equal(village.grain, 0, "Winter 10 pop upkeep (12) drains 10 grain to 0");
  assert.equal(village.starving, true, "Village enters starving state at 0 grain");

  const worker = popList[0];
  worker.update(0.1, { island, village, resources: [], enemies: [], creature: null });
  assert.equal(worker.getWorkSpeedMult(), 0.75, "Starving slows villager work speed by -25%");

  // 3. Mana cap <= 600 & passive + worshipper regen at 55%
  const wolf = new Creature(1200, 940);
  wolf.growth = 100;
  wolf.apexUpgrades = { hp: 5, atk: 5, speed: 5, magic: 5 };
  village.buildings.push(new Building({ type: "wonder", x: 1000, y: 800, sprites, built: true, level: 3 }));
  village.buildings.push(new Building({ type: "shrine", x: 1050, y: 800, sprites, built: true, level: 3 }));
  village.buildings.push(new Building({ type: "shrine", x: 1100, y: 800, sprites, built: true, level: 3 }));
  assert.equal(village.recalculateMaxMana(wolf), 600, "Max Mana is strictly capped at 600");
  const manaBefore = 100;
  village.mana = manaBefore;
  village.update(1.0, null, wolf, [], null, null, "sunny", "spring");
  const expectedPassive = (1.2 + (2.5 + 2 * 1.2) + 2 * (0.8 + 2 * 0.4) + 1.5) * 0.55;
  assert.ok(
    Math.abs(village.mana - manaBefore - expectedPassive) < 0.05,
    `Passive mana regen must be scaled to 55% (~${expectedPassive.toFixed(2)}/s, got ${(village.mana - manaBefore).toFixed(2)}/s)`
  );

  // 4. Diamond-only Apex upgrade cost curve (zero Mana!)
  wolf.apexUpgrades = { hp: 0, atk: 4, speed: 7, magic: 0 };
  const c0 = wolf.getApexUpgradeCost("hp");
  const c4 = wolf.getApexUpgradeCost("atk");
  const c7 = wolf.getApexUpgradeCost("speed");
  assert.deepEqual({ ...c0 }, { mana: 0, diamond: 40 });
  assert.deepEqual({ ...c4 }, { mana: 0, diamond: Math.round(40 * Math.pow(1.38, 4)) });
  assert.equal(c7.mana, 0, "Apex upgrade costs zero Mana");
  assert.equal(c7.diamond, Math.round(40 * Math.pow(1.38, 7)), "Apex Diamond cost scales smoothly at 1.38^lv");

  // 5. Watchtower Projectile % Max HP armor-piercing + 25% slow (halved %HP on Boss)
  const normalEnemy = new Enemy({ kind: "brute", x: 1200, y: 900, waveNumber: 1, sprites: {} });
  normalEnemy.maxHp = 1000;
  normalEnemy.hp = 1000;
  const projLv3 = new Projectile({ x: 1200, y: 900, target: normalEnemy, damage: 30, towerLevel: 3 });
  projLv3.update(0.1, null, null, village, null, [normalEnemy]);
  assert.equal(1000 - normalEnemy.hp, 30 + Math.round(1000 * 0.03), "Lv3 tower arrow deals base + 3.0% MaxHP");
  assert.equal(normalEnemy.frostSlowPct, 25, "Tower arrow applies 25% slow");
  assert.ok(normalEnemy.frostSlowTimer >= 1.7, "Tower slow lasts ~1.8s");

  const bossEnemy = new Enemy({ kind: "boss", x: 1200, y: 900, waveNumber: 5, sprites: {} });
  bossEnemy.maxHp = 2000;
  bossEnemy.hp = 2000;
  const projBoss = new Projectile({ x: 1200, y: 900, target: bossEnemy, damage: 30, towerLevel: 3 });
  projBoss.update(0.25, null, null, village, null, [bossEnemy]);
  assert.equal(2000 - bossEnemy.hp, 30 + Math.round(2000 * 0.015), "Tower % MaxHP is halved on Bosses (1.5%)");

  // 6. Military Tech upgrade (smooth 1.25^lv + <= 88% resource cap at Lv.10+) & Militia scaling + -30% aura reduction near Tower/Wolf
  village.wood = 2000;
  village.stone = 2000;
  village.grain = 2000;
  const techCost0 = village.getMilitaryTechCost();
  assert.deepEqual({ ...techCost0 }, { wood: 250, stone: 250, grain: 400 });
  const up1 = village.upgradeMilitaryTech();
  assert.equal(up1.ok, true);
  assert.equal(village.militaryTechLv, 1);
  assert.equal(village.getMilitaryTechMult(), 1.15);
  const techCost1 = village.getMilitaryTechCost();
  assert.deepEqual({ ...techCost1 }, { wood: Math.round(250 * 1.25), stone: Math.round(250 * 1.25), grain: Math.round(400 * 1.25) });

  // Verify Lv.10 & Lv.15 Military Tech costs NEVER exceed getResourceCap() (no deadlock)
  const capNow = village.getResourceCap();
  const prevTechLv = village.militaryTechLv;
  for (const highLv of [10, 12, 15, 25]) {
    village.militaryTechLv = highLv;
    const highCost = village.getMilitaryTechCost();
    assert.ok(highCost.wood <= capNow && highCost.stone <= capNow && highCost.grain <= capNow, `Lv.${highLv} Military Tech cost must stay <= resource cap (${capNow})`);
    assert.ok(highCost.grain <= Math.floor(capNow * 0.88), `Lv.${highLv} Military Tech grain cost must cap at 88% of storage cap`);
  }
  village.militaryTechLv = prevTechLv;

  // Verify addGrain(..., { skipMultiplier: true }) clamps at cap and clears starving flag
  village.grain = 0;
  village.starving = true;
  village.addGrain(99999, { skipMultiplier: true });
  assert.equal(village.grain, capNow, "addGrain({ skipMultiplier: true }) must clamp to getResourceCap()");
  assert.equal(village.starving, false, "addGrain({ skipMultiplier: true }) must clear starving flag");

  wolf.maxHp = 1000;
  wolf.atk = 100;
  const militia = new MilitiaUnit({ x: 1210, y: 940, slotIndex: 0, sprites: {} });
  militia.syncScaledStats(village, 20, wolf);
  assert.ok(militia.maxHp > 600, `Militia should inherit wave + 18% Wolf HP + 15% MilitaryTech (got ${militia.maxHp})`);
  assert.ok(militia.scaledAtk > 75, `Militia should inherit wave + 14% Wolf ATK + 15% MilitaryTech (got ${militia.scaledAtk})`);

  // Near Wolf -> _nearDefenseAura true -> -30% damage taken
  militia.update(0.05, { island, village, creature: wolf, enemies: [], waveNumber: 20 });
  assert.equal(militia._nearDefenseAura, true);
  const hpBeforeAuraHit = militia.hp;
  militia.takeDamage(100, null, null, 0);
  assert.equal(hpBeforeAuraHit - militia.hp, 70, "Militia near Wolf/Tower takes -30% damage");
});

test("Gói 1: Miracle Titan 1.48x drawHeight scaling (cap 390) + expiry & Building isRuin villager auto-rebuild", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Building, VillageManager, Villager, Enemy } = sb.BW2;

  const island = {
    centerX: 1440,
    centerY: 864,
    rx: 1200,
    ry: 720,
    isOnLand: () => true,
    isWalkable: () => true,
    clampToLand: (x, y) => ({ x, y }),
    getRandomWalkablePoint: () => ({ x: 1440, y: 864 }),
  };

  // 1. Miracle Titan scaling: 1.48x baseH (capped at 390), growScale = 1.12 pulse, smooth restore when titanTimer -> 0
  const wolf = new Creature(1440, 864);
  wolf.growth = 45; // Mid-stage
  wolf.syncGrowthStage(false);
  const baseH = wolf.drawHeight;
  assert.ok(baseH >= 92 && baseH <= 268, `Expected normal baseH, got ${baseH}`);

  wolf.titanTimer = 18.0;
  wolf.syncGrowthStage(false);
  wolf.growScale = 1.12;
  assert.equal(
    wolf.drawHeight,
    Math.min(390, Math.round(baseH * 1.48)),
    "Titan drawHeight must immediately scale to 1.48x baseH"
  );
  assert.equal(wolf.growScale, 1.12, "Titan cast sets immediate growScale pop to 1.12");

  // Cap check at max growth (100% -> baseH = 268 -> 268*1.48 = 397 -> capped at 390)
  wolf.growth = 100;
  wolf.syncGrowthStage(false);
  assert.equal(wolf.drawHeight, 390, "Titan drawHeight at Lv10 must cap cleanly at 390px");

  // Expire titanTimer -> reverts to baseH & growScale = 1
  wolf.growth = 45;
  wolf.titanTimer = 0.05;
  wolf.update(0.1, { island, resources: [], villagers: [], enemies: [], village: null });
  assert.equal(wolf.titanTimer, 0);
  assert.equal(wolf.growScale, 1, "growScale resets to 1 when Titan expires");
  assert.equal(wolf.drawHeight, baseH, "drawHeight restores smoothly back to baseH when titanTimer reaches 0");

  // 2. Monster-destroyed Building -> isRuin (not vanished), ignored by enemies, auto-rebuilt by builder/idle villager
  const altar = { x: 1440, y: 864, alive: true, hp: 500, maxHp: 500, syncMaxHp() {} };
  const village = new VillageManager(altar, {});
  const house = new Building({ type: "house", x: 1320, y: 860, sprites: {}, built: true });
  village.buildings.push(house);

  // Monster destroys house via takeDamage -> becomes ruin
  const destroyed = house.takeDamage(house.maxHp + 50, null, null);
  assert.equal(destroyed, true);
  assert.equal(house.isRuin, true, "Monster-destroyed building converts to isRuin = true");
  assert.equal(house.built, false, "Ruined building is no longer built");
  assert.equal(house.buildProgress, 0, "Ruined building starts at buildProgress = 0");
  assert.equal(house.alive, true, "Ruined building remains alive as foundation on map");
  assert.equal(house.hp, Math.max(20, Math.round(house.maxHp * 0.2)), "Ruined foundation hp set to 20% maxHp (min 20)");

  // Enemy targeting ignores ruined buildings
  const brute = new Enemy({ kind: "brute", x: 1310, y: 860, sprites: {} });
  const target = brute.findTarget(wolf, [], village, []);
  assert.notEqual(target && target.target, house, "Enemies must ignore ruined foundations and not stall on them");

  // Builder rebuilds ruin with 50% resource cost when village can afford it
  const woodBefore = (village.wood = 200);
  const stoneBefore = (village.stone = 200);
  const expectedWoodCost = Math.round((house.def.woodCost || 0) * 0.5);
  const expectedStoneCost = Math.round((house.def.stoneCost || 0) * 0.5);
  const builder = new Villager({ x: 1360, y: 868, profession: "builder", villageSprites: {} });
  for (let i = 0; i < 40 && !house.built; i++) {
    builder.update(0.5, { island, village, resources: [], villagers: [builder], creature: wolf, enemies: [] });
  }
  assert.equal(house.built, true, "Builder automatically rebuilds ruined house to completion");
  assert.equal(house.isRuin, false, "Completed rebuild clears isRuin flag");
  assert.equal(house.hp, house.maxHp, "Completed rebuild restores full maxHp");
  assert.equal(village.wood, woodBefore - expectedWoodCost, "Rebuilding deducts 50% wood when affordable");
  assert.equal(village.stone, stoneBefore - expectedStoneCost, "Rebuilding deducts 50% stone when affordable");

  // Idle villager smart-fallback rebuilds ruin FOR FREE when village lacks resources
  const house2 = new Building({ type: "house", x: 1560, y: 860, sprites: {}, built: true });
  village.buildings.push(house2);
  house2.destroy(null);
  assert.equal(house2.isRuin, true);
  village.wood = 0;
  village.stone = 0;
  const idleVillager = new Villager({ x: 1520, y: 868, profession: null, villageSprites: {} });
  for (let i = 0; i < 50 && !house2.built; i++) {
    idleVillager.update(0.6, { island, village, resources: [], villagers: [idleVillager], creature: wolf, enemies: [] });
  }
  assert.equal(house2.built, true, "Idle villager automatically pitches in to rebuild ruin when resources are 0");
  assert.equal(house2.isRuin, false);
  assert.equal(village.wood, 0, "Free rebuild does not go negative");

  // Player demolishBuilding still permanently removes the building (does NOT turn into ruin)
  const demRes = village.demolishBuilding(house2, null, null, [idleVillager]);
  assert.ok(demRes, "demolishBuilding returns refund summary");
  assert.equal(house2.alive, false, "Player demolish permanently removes building");
  assert.equal(village.buildings.includes(house2), false);
});

test("Goi 2: Apex 20-point total cap, 0 Mana cost, 70% Reset refund & all Lv.8 Capstones", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, Enemy } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  village.mana = 5; // Intentionally tiny Mana to prove 0 Mana required
  const wolf = new Creature(520, 520);
  wolf.growth = 100;
  wolf.equipment.essence = 50000;

  // Max two branches to Lv.8 + 4 points in defense => 20/20 total points
  for (let i = 0; i < 8; i++) {
    assert.equal(wolf.upgradeApexStat("hp", village).ok, true);
    assert.equal(wolf.upgradeApexStat("atk", village).ok, true);
  }
  for (let i = 0; i < 4; i++) {
    assert.equal(wolf.upgradeApexStat("defense", village).ok, true);
  }
  assert.equal(village.mana, 5, "Mana is completely untouched by Apex upgrades");
  assert.equal(wolf.getTotalApexPoints(), 20, "Total Apex points reach 20/20");

  // 21st point on another branch MUST be blocked
  const blocked21 = wolf.upgradeApexStat("speed", village);
  assert.equal(blocked21.ok, false, "Cannot exceed 20 total Apex points");
  assert.ok(blocked21.reason.includes("20/20"));

  // Capstone 1: Bất Khuất (hp Lv.8) -> HP < 30% triggers 25% MaxHP shield (25s CD)
  wolf.syncCombatStats(village);
  wolf.hp = Math.round(wolf.maxHp * 0.35);
  wolf.undyingShieldHp = 0;
  wolf._undyingShieldCd = 0;
  wolf.takeDamage(Math.round(wolf.maxHp * 0.15), {});
  assert.ok(wolf.hp < wolf.maxHp * 0.3, "HP dropped below 30%");
  const expectedShield = Math.max(20, Math.round(wolf.maxHp * 0.25));
  assert.equal(wolf.undyingShieldHp, expectedShield, "Bất Khuất grants 25% MaxHP shield");
  assert.equal(wolf._undyingShieldCd, 25, "Bất Khuất sets 25s cooldown");
  const hpBeforeAbsorb = wolf.hp;
  wolf.takeDamage(20, {});
  assert.equal(wolf.hp, hpBeforeAbsorb, "Undying shield absorbs incoming damage before HP");
  assert.ok(wolf.undyingShieldHp < expectedShield, "Undying shield pool decreases when absorbing damage");

  // Capstone 2: Đồ Long (atk Lv.8) -> 20% chance +4% Boss MaxHP true damage
  const boss = new Enemy({ kind: "boss", x: 560, y: 520, waveNumber: 5, sprites: {} });
  boss.maxHp = 2500;
  boss.hp = 2500;
  const trueDmg = wolf.applyDragonSlayerBonus(boss, false, { rng: () => 0.05 });
  assert.equal(trueDmg, 100, "Đồ Long deals 4% of Boss MaxHP (100) true damage");
  assert.equal(boss.hp, 2400);
  const missDmg = wolf.applyDragonSlayerBonus(boss, false, { rng: () => 0.5 });
  assert.equal(missDmg, 0, "Đồ Long respects 20% proc chance");

  // Reset Apex (80💎 cost, refunds 70% of total diamonds spent)
  const spentBeforeReset = wolf.getApexSpentDiamonds();
  const diamondBeforeReset = wolf.equipment.essence;
  const resetRes = wolf.resetApexUpgrades(village);
  assert.equal(resetRes.ok, true, "Reset Apex succeeds with >= 80 diamonds");
  assert.equal(wolf.getTotalApexPoints(), 0, "Reset Apex zeroes all 4 branches");
  assert.equal(
    wolf.equipment.essence,
    diamondBeforeReset - 80 + Math.round(spentBeforeReset * 0.7),
    "Reset Apex deducts 80💎 and refunds 70% of spent diamonds"
  );

  // Capstone 3: Lôi Thần Tốc (speed Lv.8) -> Ult resets lv7SkillCooldown to 0
  wolf.apexUpgrades = { hp: 0, atk: 0, speed: 8, magic: 8 };
  wolf.lv7SkillCooldown = 18.5;
  wolf.ultCharge = 100;
  const ultOk = wolf.triggerUltimate({ village, enemies: [] });
  assert.equal(ultOk, true);
  assert.equal(wolf.lv7SkillCooldown, 0, "Lôi Thần Tốc resets Lv.7 skill cooldown to 0 immediately");

  // Capstone 4: Thiên Đạo (magic Lv.8) -> God spell restores +8% Energy & +6% Ult
  wolf.energy = 50;
  wolf.ultCharge = 20;
  const daoTriggered = wolf.onGodCastSpell(null);
  assert.equal(daoTriggered, true);
  assert.equal(wolf.energy, 58, "Thiên Đạo restores +8 Energy");
  assert.equal(wolf.ultCharge, 26, "Thiên Đạo restores +6 Ult charge");
});

test("Goi 2/B: Blessing 15-slot build cap blocks 16th normal stack and rolls Transcendent cards", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const api = sb.BW2Blessings;
  const { Creature } = sb.BW2;
  const wolf = new Creature(500, 500);

  assert.equal(api.MAX_BLESSING_SLOTS, 15);
  // Add 15 normal stacks (3 each of 5 blessings)
  const picks = ["atk_up", "hp_up", "crit_up", "atk_speed", "thorns_armor"];
  for (const id of picks) {
    for (let i = 0; i < 3; i++) {
      const r = wolf.addBlessing(id);
      assert.equal(r.ok, true, `Adding ${id} stack ${i + 1} succeeds`);
    }
  }
  assert.equal(api.getTotalBlessingPoints(wolf.blessings), 15);
  assert.equal(api.canAddNormalBlessing(wolf.blessings), false);

  // 16th normal blessing is blocked
  const blocked = wolf.addBlessing("def_up");
  assert.equal(blocked.ok, false, "16th normal blessing must be blocked at 15/15 cap");
  assert.equal(blocked.capped, true);

  // Rolling choices at 15/15 offers only Transcendent cards
  const rolled = api.rollBlessingChoices(wolf.blessings, 3, () => 0.1);
  assert.equal(rolled.length, 3);
  assert.ok(rolled.every((c) => c.isInfinite === true), "At 15/15 normal blessings, draft falls back to Transcendent cards");
});

test("Goi 2: Wolf AI prioritizes CAST_LIGHTNING on clusters at full HP, avoids Rain spam, and obeys smartly without autonomy loop", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Enemy } = sb.BW2;
  const wolf = new Creature(500, 500);
  wolf.alignment = 80; // Good wolf!
  wolf.activeArchetypeId = "mystic"; // Even Mystic Good wolf with Crest!
  wolf.equipment.equipped.crest = { uid: "c1", slot: "crest", rarity: "epic", level: 1, stats: {} };
  wolf.spellKnowledge.rain = 100;
  wolf.spellKnowledge.lightning = 100;
  wolf.hp = wolf.maxHp; // 100% HP

  const soloEnemy = new Enemy({ kind: "raider", x: 580, y: 500, waveNumber: 1, sprites: {} });
  const c1 = new Enemy({ kind: "raider", x: 700, y: 520, waveNumber: 1, sprites: {} });
  const c2 = new Enemy({ kind: "raider", x: 720, y: 530, waveNumber: 1, sprites: {} });
  const c3 = new Enemy({ kind: "raider", x: 710, y: 510, waveNumber: 1, sprites: {} });

  // At 100% HP with >= 2 enemies: MUST choose CAST_LIGHTNING (never spam Rain!) targeting the densest cluster!
  const pickFullHp = wolf.chooseCombatDirectSpell([soloEnemy, c1, c2, c3], null);
  assert.ok(pickFullHp, "Wolf chooses a combat spell");
  assert.equal(pickFullHp.spell, "lightning", "Good Mystic wolf at 100% HP prioritizes Lightning over Rain");
  assert.ok([c1, c2, c3].includes(pickFullHp.target), "Lightning targets the densest 3-enemy cluster rather than isolated enemy");

  // When HP drops below 60%: chooses CAST_RAIN to heal!
  wolf.hp = Math.round(wolf.maxHp * 0.5);
  const pickLowHp = wolf.chooseCombatDirectSpell([soloEnemy, c1, c2], null);
  assert.equal(pickLowHp.spell, "rain", "Wolf prioritizes Rain heal when HP < 60%");

  // Faster Lightning learning: observing God's Lightning from far away still gives +12%, without raising SMASH_BUILDING when hitting enemies
  wolf.spellKnowledge.lightning = 0;
  const smashBefore = wolf.weights.SMASH_BUILDING;
  wolf.observePlayerSpell("lightning", 1200, 1200, { hittingEnemy: true });
  assert.equal(wolf.spellKnowledge.lightning, 12, "Far God Lightning grants +12% Lightning knowledge");
  assert.equal(wolf.weights.SMASH_BUILDING, smashBefore, "Enemy-targeted Lightning does not increase SMASH_BUILDING weight");

  // Obedience: refusal on low energy does NOT inflate autonomy; high bond obeys and boosts alignment
  wolf.personality.autonomy = 50;
  wolf.energy = 10;
  wolf.bond = 50;
  const lowEnergyRes = wolf.receiveGodSuggestion({ kind: "wood", point: { x: 600, y: 500 }, label: "chặt gỗ" });
  assert.equal(lowEnergyRes.accepted, false, "Refuses when energy < 15");
  assert.equal(wolf.personality.autonomy, 50, "Refusal must NOT add +2 autonomy spiral");

  wolf.energy = 80;
  wolf.hunger = 20;
  wolf.bond = 50;
  wolf.mood = 80;
  const alignBefore = wolf.alignment;
  // Deterministic check with Math.random mocked right below 0.92 floor
  const origRand = Math.random;
  try {
    Math.random = () => 0.91;
    const combatRes = wolf.receiveGodSuggestion({ kind: "combat", target: soloEnemy, label: "đánh quái" });
    assert.equal(combatRes.accepted, true, "High-bond / combat command has >= 0.92 obedience probability");
    assert.ok(wolf.alignment > alignBefore, "Accepting helpful God command shifts alignment positively");
  } finally {
    Math.random = origRand;
  }
});

test("Gói 3: Harpy Raider spawns from Wave 3+, kidnaps villagers, and drops them safely with +10M/+6💎 on hit", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Enemy, Villager, TownAltar, VillageManager, Creature, WaveManager, ENEMY_DEFS } = sb.BW2;

  assert.ok(ENEMY_DEFS.harpy_raider, "ENEMY_DEFS must contain harpy_raider");
  assert.equal(ENEMY_DEFS.harpy_raider.isFlying, true);
  assert.equal(ENEMY_DEFS.harpy_raider.maxHp, 68);
  assert.equal(ENEMY_DEFS.harpy_raider.speed, 108);

  const island = {
    centerX: 500,
    centerY: 500,
    radiusX: 360,
    radiusY: 260,
    isOnLand: (x, y) => Math.hypot((x - 500) / 360, (y - 500) / 260) <= 1.0,
    getIslandField: (x, y) => Math.hypot((x - 500) / 360, (y - 500) / 260),
    getRandomWalkablePoint: () => ({ x: 500, y: 500 }),
  };

  // Wave 3 spawns at least 1 harpy_raider; Wave 9 spawns 3
  const wm = new WaveManager(island);
  wm.waveNumber = 3;
  wm.activeBeach = wm.beaches[0];
  wm.spawnWaveEnemies();
  assert.equal(wm.enemies.filter((e) => e.kind === "harpy_raider").length, 1, "Wave 3 spawns 1 harpy_raider");

  wm.enemies = [];
  wm.waveNumber = 9;
  wm.activeBeach = wm.beaches[0];
  wm.spawnWaveEnemies();
  assert.equal(wm.enemies.filter((e) => e.kind === "harpy_raider").length, 3, "Wave 9 caps harpy_raider count at 3");

  // Kidnap & rescue flow
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(500, 500);
  const v = new Villager({ id: "kidnap_v1", gender: "female", x: 540, y: 500 });
  const harpy = new Enemy({ kind: "harpy_raider", x: 550, y: 500, sprites: wm.sprites });

  // Harpy flies within 34px and grabs villager
  harpy.update(0.2, { island, creature: wolf, villagers: [v], village, resources: [] });
  assert.equal(harpy.carryingVillager, v, "Harpy grabs nearby villager");
  assert.equal(v.isKidnapped, true, "Villager marked isKidnapped");
  assert.ok(harpy.z >= 10, "Harpy hovers above ground");

  // Villager update skips normal movement while kidnapped
  const vxBefore = v.x;
  v.update(0.5, { island, creature: wolf, villagers: [v], village, resources: [], enemies: [harpy] });
  assert.equal(v.x, vxBefore, "Kidnapped villager does not walk away on its own");

  // Hitting Harpy (e.g., Watchtower or Hand slap) immediately drops villager safely + awards +10M & +6💎
  const manaBefore = village.mana;
  const diaBefore = wolf.equipment.essence || 0;
  harpy.takeDamage(20, { source: "tower", village, creature: wolf, island });
  assert.equal(harpy.carryingVillager, null, "Harpy immediately drops villager on hit");
  assert.equal(v.isKidnapped, false, "Villager is no longer kidnapped");
  assert.equal(v.z, 0, "Villager safely returned to z = 0");
  assert.equal(v.alive, true, "Rescued villager survives");
  assert.equal(village.mana, manaBefore + 10, "Rescue awards +10 Mana");
  assert.equal(wolf.equipment.essence, diaBefore + 6, "Rescue awards +6 Diamonds");

  // If Harpy escapes off-island edge carrying a villager -> villager dies and harpy leaves
  const v2 = new Villager({ id: "kidnap_v2", gender: "male", x: 960, y: 500 });
  const harpy2 = new Enemy({ kind: "harpy_raider", x: 965, y: 500, sprites: wm.sprites });
  harpy2.carryingVillager = v2;
  v2.isKidnapped = true;
  harpy2.escapePoint = { x: 1050, y: 500 };
  harpy2.update(0.1, { island, creature: wolf, villagers: [v2], village, resources: [] });
  assert.equal(v2.alive, false, "Escaping off island edge kills kidnapped villager");
  assert.equal(harpy2.alive, false, "Harpy despawns after escaping with villager");
});

test("Gói 3: All 6 Rival Beasts are valid bosses with unique skills (Reflect, Stun Dive, Frenzy, Charge, Burn, Slow)", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Enemy, Creature, TownAltar, VillageManager, RIVAL_BEAST_KINDS, createEnemySprites } = sb.BW2;

  assert.equal(RIVAL_BEAST_KINDS.length, 6, "Must have 6 Rival Beasts");
  const expectedKinds = [
    "rival_tiger",
    "rival_bear",
    "rival_shadow_wolf",
    "rival_storm_hawk",
    "rival_stone_turtle",
    "rival_crimson_boar",
  ];
  assert.deepEqual([...RIVAL_BEAST_KINDS], expectedKinds);

  const sprites = createEnemySprites();
  const mockCtx = sb.document.createElement("canvas").getContext("2d");
  const island = { centerX: 500, centerY: 500, isOnLand: () => true, getIslandField: () => 0.3 };
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});

  const mockMasterCanvas = sb.document.createElement("canvas");
  mockMasterCanvas.width = 3072;
  mockMasterCanvas.height = 1792;
  const mockAssets = { get: (k) => (k === "wolf_good_master" ? { canvas: mockMasterCanvas, width: 3072, height: 1792 } : null) };
  for (const kind of expectedKinds) {
    assert.ok(sprites[kind], `Sprite must exist for ${kind}`);
    const beast = new Enemy({ kind, x: 520, y: 500, isDuelBoss: true, sprites });
    assert.equal(beast.isRivalBeast, true, `${kind} must have isRivalBeast === true`);
    assert.equal(beast.isBossLike(), true, `${kind} must have isBossLike() === true`);
    assert.doesNotThrow(() => beast.render(mockCtx, mockAssets, false), `${kind} renders cleanly`);
  }

  // 1. Huyền Vũ Thạch Quy: Giáp Phản Đòn reduces incoming damage by 45% & reflects 35% melee damage back
  const wolf = new Creature(500, 500);
  wolf.growth = 60;
  wolf.syncCombatStats(village);
  wolf.hp = wolf.maxHp;
  const turtle = new Enemy({ kind: "rival_stone_turtle", x: 540, y: 500, isDuelBoss: true, sprites });
  turtle.reflectShieldTimer = 3.5;
  const turtleHpBefore = turtle.hp;
  const wolfHpBefore = wolf.hp;
  turtle.takeDamage(100, { source: "wolf", attacker: wolf, village });
  assert.equal(turtle.hp, turtleHpBefore - 55, "Stone Turtle reflect shield reduces incoming damage by 45% (100 -> 55)");
  assert.ok(wolf.hp < wolfHpBefore, "Stone Turtle reflect shield reflects 35% melee damage back to attacker");

  // 2. Ưng Bão Thần: Lao Kích Lôi Điện stuns Wolf for 0.8s
  const hawk = new Enemy({ kind: "rival_storm_hawk", x: 580, y: 500, isDuelBoss: true, sprites });
  hawk.bossCastState = "storm_dive";
  hawk.bossCastDuration = 0.9;
  hawk.bossCastTimer = 0.05;
  hawk.diveTarget = { x: wolf.x, y: wolf.y };
  wolf.combatStunTimer = 0;
  hawk.update(0.1, { island, creature: wolf, villagers: [], village, resources: [] });
  assert.ok(wolf.combatStunTimer >= 0.8, "Storm Hawk dive applies 0.8s stun to Wolf");

  // 3. Sói Bóng Đêm: Hú Bóng Đêm activates 4s frenzy (+40% attack speed)
  const shadowWolf = new Enemy({ kind: "rival_shadow_wolf", x: 540, y: 500, isDuelBoss: true, sprites });
  shadowWolf.bossCastState = "shadow_howl";
  shadowWolf.bossCastTimer = 0.05;
  shadowWolf.update(0.1, { island, creature: wolf, villagers: [], village, resources: [] });
  assert.equal(shadowWolf.shadowFrenzyTimer, 4.0, "Shadow Wolf howl grants 4s frenzy");

  // 4. Huyết Trư Cổ Thú: Húc Cuồng Nộ starts high-speed charge dash
  const boar = new Enemy({ kind: "rival_crimson_boar", x: 600, y: 500, isDuelBoss: true, sprites });
  boar.bossCastState = "boar_charge";
  boar.bossCastTimer = 0.05;
  boar.chargeDir = { x: -1, y: 0 };
  boar.update(0.1, { island, creature: wolf, villagers: [], village, resources: [] });
  assert.ok(boar.chargeDashTimer > 0.5, "Crimson Boar transitions from telegraph into charge dash");

  // 5. Hổ Thần (Burn 3s) & Gấu Băng (Slow 30% + Ice Shield)
  const tiger = new Enemy({ kind: "rival_tiger", x: 530, y: 500, isDuelBoss: true, sprites });
  tiger.bossCastState = "flame_leap";
  tiger.bossCastTimer = 0.05;
  wolf.enemyBurnTimer = 0;
  tiger.update(0.1, { island, creature: wolf, villagers: [], village, resources: [] });
  assert.equal(wolf.enemyBurnTimer, 3.0, "Rival Tiger flame_leap applies 3s burn to Wolf");

  const bear = new Enemy({ kind: "rival_bear", x: 530, y: 500, isDuelBoss: true, sprites });
  bear.bossCastState = "glacial_slam";
  bear.bossCastTimer = 0.05;
  wolf.enemySlowTimer = 0;
  bear.update(0.1, { island, creature: wolf, villagers: [], village, resources: [] });
  assert.equal(wolf.enemySlowTimer, 3.5, "Rival Bear glacial_slam applies 3.5s frost slow");
  assert.equal(wolf.enemySlowPct, 30, "Rival Bear glacial_slam applies 30% slow");
  assert.ok(bear.bossShieldTimer >= 4.5, "Rival Bear glacial_slam grants Ice Shield");
});

test("Gói 3: KrakenBoss sizeScale scales with elapsedMinutes and krakenKilled and caps at 1.65", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/combat.js"]);
  const { KrakenBoss } = sb.BW2;
  const mockCtx = sb.document.createElement("canvas").getContext("2d");

  const kStart = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500, elapsedMinutes: 0, krakenKilled: 0 });
  assert.equal(kStart.sizeScale, 1.0, "Fresh Kraken starts at sizeScale 1.0");
  assert.equal(kStart.drawHeight, 148);

  const kMid = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500, elapsedMinutes: 10, krakenKilled: 2 });
  // 1 + 10*0.035 + 2*0.08 = 1 + 0.35 + 0.16 = 1.51
  assert.equal(kMid.sizeScale, 1.51, "Kraken sizeScale = 1 + elapsedMinutes*0.035 + krakenKilled*0.08");
  assert.ok(kMid.maxHp > kStart.maxHp, "Scaled Kraken has higher maxHp");
  assert.ok(kMid.getReachMult() > kStart.getReachMult(), "Scaled Kraken has longer tentacle reach");
  assert.ok(kMid.drawHeight > kStart.drawHeight, "Scaled Kraken has larger drawHeight");

  const kCap = new KrakenBoss({ shoreX: 700, shoreY: 500, waterX: 780, waterY: 500, elapsedMinutes: 60, krakenKilled: 10 });
  assert.equal(kCap.sizeScale, 1.65, "Kraken sizeScale caps cleanly at 1.65");

  kMid.phase = "active";
  assert.doesNotThrow(() => kMid.render(mockCtx, null), "Scaled Kraken renders cleanly");
});

test("Patch: Farmer harvest drops grain growScale to 0.25 with slow ~13s regrow and drops immature target", () => {
  const sb = loadBrowserScripts(["js/entities.js"]);
  const { Villager, Resource } = sb.BW2;

  const island = {
    isOnLand: () => true,
    isWalkable: () => true,
  };
  const village = {
    buildings: [],
    altar: { x: 400, y: 400 },
    getGrainMultiplier: () => 1,
    addGrain() {},
    addWood() {},
    addMana() {},
  };

  const grain = new Resource({ x: 520, y: 500, kind: "grain", sprites: {} });
  grain.growScale = 1.0;

  const farmer = new Villager({ x: 515, y: 500, profession: "farmer", sprites: {} });
  farmer.workTarget = grain;
  farmer.workTick = 1.05;

  farmer.update(0.1, {
    island,
    creature: null,
    village,
    resources: [grain],
  });

  assert.equal(farmer.carrying, "grain", "Farmer completes harvest and carries grain");
  assert.equal(grain.growScale, 0.25, "Harvested grain bush shrinks to growScale = 0.25");
  assert.equal(grain.harvestRegrow, true, "Harvested grain enables slow regrow mode");
  assert.equal(farmer.workTarget, null, "Farmer clears workTarget after harvesting");

  // After 2 seconds, grain is still below 0.85 harvest threshold (no instant regrow!)
  grain.update(2.0, island, 0);
  assert.ok(grain.growScale > 0.3 && grain.growScale < 0.5, `Slow regrow after 2s should be ~0.36, got ${grain.growScale}`);

  // Farmer must not pick up an immature bush (< 0.85)
  farmer.carrying = null;
  farmer.workTarget = grain;
  farmer.update(0.05, { island, creature: null, village, resources: [grain] });
  assert.notEqual(farmer.workTarget, grain, "Farmer drops immature grain target with growScale < 0.85");

  // After 12 more seconds (~14s total), grain reaches full maturity 1.0
  grain.update(12.0, island, 0);
  assert.equal(grain.growScale, 1.0, "Harvested grain reaches full 1.0 after ~14s");
  assert.equal(grain.harvestRegrow, false, "harvestRegrow flag clears when fully grown");
});

test("Patch: Standardized 2-way Villager <-> Beast reactions (Good wave/play/cheer +10% atk speed, Evil fear)", () => {
  const sb = loadBrowserScripts(["js/entities.js"]);
  const { Villager } = sb.BW2;

  const island = { isOnLand: () => true, isWalkable: () => true };
  const village = { buildings: [], altar: { x: 400, y: 400 }, addMana() {} };

  // 1. Adult waves at Good Wolf
  const goodWolf = { x: 500, y: 500, alignment: 45, mood: 60, bond: 20, aiState: "IDLE", _villagerSocialCd: 0, villagerCheerBuffTimer: 0, isEvil: () => false };
  const adult = new Villager({ x: 540, y: 500, sprites: {} });
  adult.update(0.05, { island, creature: goodWolf, village, resources: [], enemies: [] });
  assert.equal(adult.emote && adult.emote.symbol, "🙏", "Adult waves 🙏 when Good Wolf passes within 95px");
  assert.ok(goodWolf.mood > 60 && goodWolf.bond > 20, "Good Wolf gains mood & bond from villager greeting");
  assert.ok(adult.creatureReactCooldown >= 10, "Villager sets anti-spam cooldown");

  // 2. Child plays with Good Wolf
  goodWolf._villagerSocialCd = 0;
  const child = new Villager({ x: 550, y: 500, isChild: true, sprites: {} });
  child.update(0.05, { island, creature: goodWolf, village, resources: [], enemies: [] });
  assert.equal(child.emote && child.emote.symbol, "❤", "Child shows ❤ when playing near Good Wolf");

  // 3. Combat cheer buffs Wolf with 6s villagerCheerBuffTimer
  goodWolf.aiState = "COMBAT";
  const cheerer = new Villager({ x: 530, y: 500, sprites: {} });
  cheerer.update(0.05, { island, creature: goodWolf, village, resources: [], enemies: [{ alive: true, x: 560, y: 500 }] });
  assert.equal(cheerer.emote && cheerer.emote.symbol, "⚔✨", "Villager cheers ⚔✨ during Good Wolf combat");
  assert.equal(goodWolf.villagerCheerBuffTimer, 6.0, "Cheering grants 6s +10% attack speed buff timer");

  // 4. Evil Wolf causes panic 😱 and fear work boost
  const evilWolf = { x: 500, y: 500, alignment: -35, aiState: "IDLE", isEvil: () => true };
  const scared = new Villager({ x: 545, y: 500, sprites: {} });
  scared.update(0.05, { island, creature: evilWolf, village, resources: [], enemies: [] });
  assert.equal(scared.emote && scared.emote.symbol, "😱", "Villager panics 😱 near Evil Wolf");
  assert.equal(scared.workBoostKind, "fear", "Scared villager receives fear work boost");
});

test("Patch: Standardized Beast <-> Building & Resource autonomous interactions (7 targets + zero-Mana Apex)", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js", "js/blessings.js", "js/village.js", "js/creature.js"]);
  const { Creature, Building, Resource } = sb.BW2;

  const wolf = new Creature({ x: 500, y: 500, sprites: {} });
  wolf.alignment = 40;
  wolf.spellKnowledge = { rain: 20, lightning: 30 };
  wolf.bond = 10;
  wolf.mood = 50;
  wolf.equipment.essence = 10;

  // Verify Apex upgrades cost 0 Mana (Diamonds only)
  const apexCost = wolf.getApexUpgradeCost("atk");
  assert.equal(apexCost.mana, 0, "Apex upgrade must cost 0 Mana");
  assert.ok(apexCost.diamond > 0, "Apex upgrade costs Diamonds");

  const village = {
    grain: 100,
    wood: 100,
    stone: 100,
    mana: 50,
    buildings: [],
    addMana(v) { this.mana += v; },
    addWood(v) { this.wood += v; },
    addStone(v) { this.stone += v; },
  };

  // School: +8% spell learn & +bond
  const school = new Building({ type: "school", x: 520, y: 500, built: true, sprites: {} });
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_SCHOOL", targetEntity: school }, { village });
  assert.equal(wolf.spellKnowledge.rain, 28, "School interaction adds +8% to lowest spell");
  assert.ok(wolf.bond > 10, "School interaction adds bond");

  // Market: -5s marketTimer
  const market = new Building({ type: "market", x: 520, y: 500, built: true, sprites: {} });
  market.marketTimer = 14;
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_MARKET", targetEntity: market }, { village });
  assert.equal(market.marketTimer, 9, "Market interaction reduces marketTimer by 5s");

  // Watchtower: 10s wolfBoostTimer (-30% reload)
  const tower = new Building({ type: "tower", x: 520, y: 500, built: true, sprites: {} });
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_TOWER", targetEntity: tower }, { village });
  assert.equal(tower.wolfBoostTimer, 10, "Tower interaction grants 10s wolfBoostTimer");

  // Tree rub: +10 Wood without destroying tree
  const tree = new Resource({ x: 520, y: 500, kind: "tree", sprites: {} });
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_TREE_RUB", targetEntity: tree }, { village });
  assert.equal(village.wood, 110, "Tree rub adds +10 Wood");
  assert.equal(tree.alive, true, "Tree rub does NOT destroy the tree");

  // Ore sniff: +4 Diamonds or +12 Stone without destroying ore
  const ore = new Resource({ x: 520, y: 500, kind: "ore", sprites: {} });
  const stoneBefore = village.stone;
  const essBefore = wolf.equipment.essence;
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_ORE_SNIFF", targetEntity: ore }, { village });
  assert.ok(village.stone === stoneBefore + 12 || wolf.equipment.essence === essBefore + 4, "Ore sniff grants +4💎 or +12 Đá");
  assert.equal(ore.alive, true, "Ore sniff does NOT destroy the ore");

  // Young grain splash: instant growScale = 1.0
  const youngGrain = new Resource({ x: 520, y: 500, kind: "grain", sprites: {} });
  youngGrain.growScale = 0.25;
  youngGrain.harvestRegrow = true;
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_GRAIN_SPLASH", targetEntity: youngGrain }, { village });
  assert.equal(youngGrain.growScale, 1.0, "Grain splash instantly grows young grain to 1.0");
  assert.equal(youngGrain.harvestRegrow, false, "Grain splash clears harvestRegrow flag");

  // Evil Wolf sneaking -15 grain from Granary when hunger > 75
  const granary = new Building({ type: "granary", x: 520, y: 500, built: true, sprites: {} });
  wolf.alignment = -50;
  wolf.hunger = 85;
  wolf.executeAutonomousWorldInteraction({ action: "WORLD_GRANARY_STEAL", targetEntity: granary }, { village });
  assert.equal(village.grain, 85, "Evil hungry Wolf steals 15 grain from Granary");
  assert.equal(wolf.hunger, 55, "Stealing grain reduces Wolf hunger by 30");
});

test("Patch: Static guardrails for Kraken 150s global cooldown, >=115px grain spacing, iPhone 11 CSS & zero Mana in Blessings/Apex", () => {
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");

  assert.ok(mainSrc.includes("applyKrakenRestCooldown()"), "main.js defines applyKrakenRestCooldown()");
  assert.ok(mainSrc.includes("this.krakenGlobalCooldown = 150"), "Kraken defeat/retreat sets 150s global cooldown");
  assert.ok(mainSrc.includes("isSafeGrainSpot(x, y, minDist = 115)"), "main.js enforces >=115px grain spacing from Granaries/Altar");
  assert.ok(mainSrc.includes("wolfTowerMult = (b.wolfBoostTimer || 0) > 0 ? 0.7 : 1.0"), "Watchtower reload is reduced by 30% during wolfBoostTimer");
  assert.ok(cssSrc.includes("@media (max-width: 932px) and (max-height: 440px)"), "style.css includes iPhone 11 landscape media query");
  assert.ok(!htmlSrc.includes("bằng ✦ Niềm Tin &amp; 💎 Kim Cương"), "index.html Apex description has no Mana/Faith reference");
  assert.ok(!htmlSrc.includes('id="btnRerollBlessings"'), "Blessing reroll button removed per locked organic philosophy");
});

test("Đợt 2: Villager dodges harpy_raider (<=165px) to Watchtower/House/Altar with ⚠ & gathers at night campfire", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/village.js", "js/combat.js"]);
  const { Villager, Building, TownAltar, VillageManager, Enemy } = sb.BW2;

  const island = {
    centerX: 600,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getRandomWalkablePoint: () => ({ x: 600, y: 500 }),
  };
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  const tower = new Building({ type: "tower", x: 760, y: 500, built: true, sprites: {} });
  const house = new Building({ type: "house", x: 520, y: 500, built: true, sprites: {} });
  village.buildings.push(tower, house);

  const v = new Villager({ id: "v_dodge", name: "An", x: 620, y: 500 });
  v.speed = 50;
  const harpy = new Enemy({ kind: "harpy_raider", x: 540, y: 500, sprites: {} });
  harpy.alive = true;

  // Priority #1: Watchtower (x=760) even though House (x=520) is closer!
  const startX = v.x;
  v.update(0.2, { island, village, resources: [], enemies: [harpy], sunState: { nightFactor: 0 } });
  assert.ok(v.x > startX, "Villager runs toward built Watchtower (priority #1) when harpy_raider <= 165px");
  assert.equal(v.emote && v.emote.symbol, "⚠", "Villager displays ⚠ warning emote when dodging harpy");
  assert.ok(v.x - startX >= 50 * 1.35 * 0.2 - 1.5, "Villager sprints at 1.35x speed toward shelter");

  // Fallback to House when no Watchtower exists
  village.buildings = [house];
  v.x = 620;
  v.y = 500;
  v.update(0.2, { island, village, resources: [], enemies: [harpy], sunState: { nightFactor: 0 } });
  assert.ok(v.x < 620, "Villager falls back to nearest built House when no Watchtower is built");

  // Night campfire gathering when peaceful & nightFactor > 0.45 (fire at altar.x + 88, altar.y + 52)
  const vNight = new Villager({ id: "v_night", name: "Bình", x: 420, y: 420, speed: 50 });
  const fireX = altar.x + 88;
  const fireY = altar.y + 52;
  const dBefore = Math.hypot(fireX - vNight.x, fireY - vNight.y);
  vNight.update(0.5, { island, village, resources: [], enemies: [], sunState: { nightFactor: 0.8 } });
  const dAfter = Math.hypot(fireX - vNight.x, fireY - vNight.y);
  assert.ok(dAfter < dBefore, "Idle villager walks toward the plaza night campfire when nightFactor > 0.45");
});

test("Đợt 2: Wolf observeGodBuildHelp (<=320px), everyday peaceful behaviors, and Glowing Kraken Meat rewards", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Building, Resource, TownAltar, VillageManager } = sb.BW2;

  const island = {
    centerX: 600,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getIslandField: () => 0.5,
    getRandomWalkablePoint: () => ({ x: 600, y: 500 }),
  };
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});

  const wolf = new Creature(500, 500);
  wolf.bond = 10;
  const wBefore = wolf.weights.HELP_VILLAGE;
  const texts = [];
  const particles = {
    spawn() {},
    spawnRing() {},
    spawnBurst() {},
    spawnText(_x, _y, txt) { texts.push(txt); },
  };

  // Out of range (>320px) must NOT trigger
  const farSite = new Building({ type: "house", x: 920, y: 500, built: false, sprites: {} });
  assert.equal(wolf.observeGodBuildHelp(farSite, particles, null), false, "Out of 320px range should not trigger");

  // Within <=320px triggers 💡 Học theo Thần!, +bond, +HELP_VILLAGE, HELP_BUILD state
  const nearSite = new Building({ type: "house", x: 680, y: 500, built: false, sprites: {} });
  assert.equal(wolf.observeGodBuildHelp(nearSite, particles, null), true);
  assert.equal(wolf.aiState, "HELP_BUILD");
  assert.equal(wolf.targetEntity, nearSite);
  assert.ok(wolf.bond > 10, "observeGodBuildHelp increases bond");
  assert.ok(wolf.weights.HELP_VILLAGE > wBefore, "observeGodBuildHelp boosts HELP_VILLAGE weight");
  assert.ok(texts.some((t) => t.includes("💡 Học theo Thần!")), "Shows 💡 Học theo Thần! floating text");

  // Empty hand hover within <=140px for >1.5s triggers GREET_HAND
  wolf.aiState = "IDLE";
  wolf.everydayState = null;
  wolf.everydayCooldown = 5;
  wolf._handHoverTimer = 0;
  wolf.decisionCooldown = 20;
  for (let i = 0; i < 16; i++) {
    wolf.update(0.11, {
      island,
      resources: [],
      villagers: [],
      village,
      enemies: [],
      particles,
      handEmpty: true,
      handWorldX: wolf.x + 60,
      handWorldY: wolf.y,
    });
  }
  assert.equal(wolf.everydayState && wolf.everydayState.kind, "GREET_HAND", "Wolf greets hovering empty hand after 1.5s");

  // Glowing Kraken Meat: feedFromHand grants +5.5% Growth, +40% HP heal, +45% Ult charge
  wolf.growth = 40;
  wolf.syncCombatStats(village);
  wolf.hp = Math.round(wolf.maxHp * 0.3);
  wolf.ultCharge = 10;
  const hpBefore = wolf.hp;
  const kMeat = new Resource({ id: "km1", kind: "kraken_meat", x: wolf.x, y: wolf.y, sprites: {} });
  assert.equal(wolf.feedFromHand(kMeat, particles, null), true);
  assert.equal(kMeat.alive, false);
  assert.ok(Math.abs(wolf.growth - 45.5) < 0.01, "Kraken meat grants +5.5% growth");
  assert.equal(wolf.hp, Math.min(wolf.maxHp, hpBefore + Math.max(20, Math.round(wolf.maxHp * 0.4))), "Kraken meat heals +40% MaxHP");
  assert.ok(wolf.ultCharge >= 55, "Kraken meat grants +45% Ult charge");

  // Autonomous consumeTarget on kraken_meat grants the exact same bonuses
  wolf.growth = 50;
  wolf.syncCombatStats(village);
  wolf.hp = Math.round(wolf.maxHp * 0.25);
  wolf.ultCharge = 5;
  const hpBeforeAuto = wolf.hp;
  const kMeat2 = new Resource({ id: "km2", kind: "kraken_meat", x: wolf.x, y: wolf.y, sprites: {} });
  wolf.consumeTarget(kMeat2, "EAT_GRAIN", particles, null);
  assert.ok(Math.abs(wolf.growth - 55.5) < 0.01, "Autonomous kraken_meat eat grants +5.5% growth");
  assert.equal(wolf.hp, Math.min(wolf.maxHp, hpBeforeAuto + Math.max(20, Math.round(wolf.maxHp * 0.4))));
  assert.ok(wolf.ultCharge >= 50, "Autonomous kraken_meat eat grants +45% Ult charge");
});

test("Đợt 2: Pirate Shaman spawns from Wave 5+, heals up to 3 allies +14% MaxHP & applies 3.5s -25% damage shield", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Enemy, WaveManager, TownAltar, VillageManager, Creature } = sb.BW2;

  const island = {
    centerX: 600,
    centerY: 500,
    radiusX: 500,
    radiusY: 360,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getBeachZones: () => [
      { id: "south", name: "Bãi Nam", spawnX: 600, spawnY: 820, inlandX: 600, inlandY: 700 },
    ],
  };
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(600, 560);

  // Wave 4 -> 0 pirate_shaman
  const wm4 = new WaveManager(island, {});
  wm4.waveNumber = 4;
  wm4.spawnWaveEnemies(null, null);
  assert.equal(wm4.enemies.filter((e) => e.kind === "pirate_shaman").length, 0, "Wave 4 has no pirate_shaman");

  // Wave 5 -> 1 pirate_shaman; Wave 8 -> 2 pirate_shaman
  const wm5 = new WaveManager(island, {});
  wm5.waveNumber = 5;
  wm5.spawnWaveEnemies(null, null);
  assert.equal(wm5.enemies.filter((e) => e.kind === "pirate_shaman").length, 1, "Wave 5 spawns 1 pirate_shaman");

  const wm8 = new WaveManager(island, {});
  wm8.waveNumber = 8;
  wm8.spawnWaveEnemies(null, null);
  assert.equal(wm8.enemies.filter((e) => e.kind === "pirate_shaman").length, 2, "Wave 8 spawns 2 pirate_shaman");

  // Heal +14% MaxHP & 3.5s -25% shield to up to 3 allies
  const shaman = new Enemy({ kind: "pirate_shaman", x: 600, y: 720, sprites: {} });
  shaman.hasLanded = true;
  shaman.shamanHealCd = 0.05;
  assert.equal(shaman.pickable, true, "Pirate Shaman can be picked up and thrown into sea");

  const allies = [0, 1, 2, 3].map((i) => {
    const a = new Enemy({ kind: "brute", x: 560 + i * 25, y: 650, maxHp: 200, sprites: {} });
    a.hasLanded = true;
    a.hp = 100 + i * 10; // first 3 are most injured
    return a;
  });

  shaman.update(0.1, {
    island,
    creature: wolf,
    villagers: [],
    village,
    resources: [],
    militia: [],
    allies: [shaman, ...allies],
  });

  // Top 3 most injured allies get +28 HP (14% of 200) and 3.5s shield; 4th ally untouched
  assert.equal(allies[0].hp, 128, "Most injured ally healed by +14% MaxHP");
  assert.equal(allies[1].hp, 138, "2nd injured ally healed by +14% MaxHP");
  assert.equal(allies[2].hp, 148, "3rd injured ally healed by +14% MaxHP");
  assert.equal(allies[3].hp, 130, "4th ally not healed (max 3 targets)");
  assert.equal(allies[0].shamanShieldTimer, 3.5, "Healed ally receives 3.5s damage reduction shield");
  assert.equal(allies[3].shamanShieldTimer, 0, "4th ally does not receive shield");
  assert.equal(shaman.shamanBeamTargets.length, 3, "Shaman stores 3 beam targets for green tether visual");

  // Shield reduces incoming damage by 25% (100 -> 75)
  const hpShieldedBefore = allies[0].hp;
  allies[0].takeDamage(100, { source: "wolf" });
  assert.equal(hpShieldedBefore - allies[0].hp, 75, "Shaman shield reduces incoming damage by 25%");

  // Static check for main.js Kraken meat drop threshold & underwater shadow
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const combatSrc = fs.readFileSync(path.resolve(process.cwd(), "js/combat.js"), "utf8");
  assert.ok(mainSrc.includes('this.spawnResource("kraken_meat"'), "handleKrakenDefeated spawns kraken_meat");
  assert.ok(mainSrc.includes("kScale >= 1.35 && typeof this.spawnResource"), "kraken_meat spawns when Kraken sizeScale >= 1.35");
  assert.ok(combatSrc.includes("rgba(5, 18, 32, 0.55)"), "KrakenBoss.render draws underwater tentacle shadow");
});

test("Gói A: Endless ATK splits 1.075 (regular) vs 1.095 (boss) vs 1.11 (HP), and melee crowd cap staggers 5th+ attackers", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { WaveManager, Enemy, Creature, TownAltar, VillageManager } = sb.BW2;

  const island = {
    centerX: 500,
    centerY: 500,
    isOnLand: () => true,
    getBeachSpots: () => [
      { id: "south", label: "Bãi Nam", spawnX: 500, spawnY: 800, inlandX: 500, inlandY: 650 },
      { id: "east", label: "Bãi Đông", spawnX: 800, spawnY: 500, inlandX: 650, inlandY: 500 },
    ],
  };

  const wm = new WaveManager(island, {});
  // Wave 21 (boss wave in Endless: 21 % 3 === 0)
  wm.waveNumber = 21;
  wm.spawnWaveEnemies(null, null, null);
  const w = 21;
  const wLin = Math.min(w, 10);
  const baseAtkScale = 1 + (wLin - 1) * 0.06 + Math.max(0, wLin - 4) * 0.10;
  const boss = wm.enemies.find((e) => e.isBossLike());
  const raider = wm.enemies.find((e) => e.kind === "raider");
  assert.ok(boss && raider, "Wave 21 spawns both boss and regular raiders");
  const baseRaiderAtk = new Enemy({ kind: "raider", sprites: {} }).atk;
  const baseBossAtk = new Enemy({ kind: boss.kind, sprites: {} }).atk;
  const expectedRaiderAtk = Math.round(baseRaiderAtk * baseAtkScale * Math.pow(1.075, w - 10));
  const expectedBossAtk = Math.round(baseBossAtk * baseAtkScale * Math.pow(1.095, w - 10));
  assert.equal(raider.atk, expectedRaiderAtk, "Regular mob uses 1.075^(w-10) Endless ATK scaling");
  assert.equal(boss.atk, expectedBossAtk, "Boss uses 1.095^(w-10) Endless ATK scaling");
  assert.ok(raider.atk < Math.round(baseRaiderAtk * baseAtkScale * Math.pow(1.11, w - 10)), "Regular mob ATK is strictly lower than old 1.11 curve");

  // Melee crowd cap: 6 raiders within <= 75px of Wolf -> outer attackers get +0.45s extra cooldown
  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(500, 500);
  wolf.hp = 5000;
  wolf.maxHp = 5000;
  const swarm = [];
  for (let i = 0; i < 6; i++) {
    const dist = 20 + i * 8;
    const e = new Enemy({ kind: "raider", x: 500 + dist, y: 500, sprites: {} });
    e.hasLanded = true;
    e.attackCooldown = 0;
    swarm.push(e);
  }
  const outer = swarm[5];
  const inner = swarm[0];
  outer.update(0.05, { island, village, creature: wolf, villagers: [], militia: [], allies: swarm });
  inner.update(0.05, { island, village, creature: wolf, villagers: [], militia: [], allies: swarm });
  assert.ok(outer.attackCooldown >= outer.attackCadence + 0.4, "Outer/5th+ melee attacker around Wolf gets +0.45s crowd cooldown penalty");
  assert.ok(inner.attackCooldown <= inner.attackCadence + 0.05, "Inner melee attacker keeps normal attack cadence");
});

test("Gói A: 5th Apex Defense branch (Lv.8 Phản Chấn Hộ Thể) + Wave 11+ Endless Diamond Forge", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, Enemy } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(500, 500);
  wolf.growth = 100;
  wolf.equipment.essence = 20000;
  wolf.syncCombatStats(village);
  const baseMaxHp = wolf.maxHp;

  const defs = wolf.getApexUpgradeDefs();
  assert.ok(defs.defense && defs.defense.maxLevel === 8, "5th Apex branch 'defense' exists with maxLevel 8");
  assert.equal(wolf.getMaxApexPoints(), 20, "Apex total cap is 20 points");

  for (let i = 0; i < 8; i++) {
    assert.equal(wolf.upgradeApexStat("defense", village).ok, true);
  }
  const bonuses = wolf.getApexBonuses();
  assert.equal(bonuses.defenseDamageReducePct, 48, "Defense Lv.8 grants +48% DR");
  assert.equal(bonuses.defenseMaxHpPct, 64, "Defense Lv.8 grants +64% MaxHP");
  assert.equal(bonuses.defenseCrowdReducePct, 40, "Defense Lv.8 grants -40% crowd DR when >=3 enemies nearby");
  assert.equal(bonuses.capstoneDefensePulse, true, "Defense Lv.8 unlocks Phản Chấn Hộ Thể capstone");
  assert.ok(wolf.maxHp >= Math.round(baseMaxHp * 1.6), "Defense MaxHP scaling applied to wolf.maxHp");

  // Capstone Phản Chấn Hộ Thể triggers when >= 3 enemies within 145px
  const attackers = [
    new Enemy({ kind: "raider", x: 540, y: 500, hpScale: 4, sprites: {} }),
    new Enemy({ kind: "raider", x: 460, y: 500, hpScale: 4, sprites: {} }),
    new Enemy({ kind: "raider", x: 500, y: 540, hpScale: 4, sprites: {} }),
  ];
  const hpBefore = attackers.map((e) => e.hp);
  wolf._defensePulseCd = 0;
  wolf.takeDamage(100, { attacker: attackers[0], enemies: attackers, village });
  assert.equal(wolf._defensePulseCd, 8.0, "Phản Chấn Hộ Thể enters 8s cooldown");
  const expectedPulseDmg = Math.max(8, Math.round(wolf.atk * 1.2));
  for (let i = 0; i < attackers.length; i++) {
    assert.ok(attackers[i].hp <= hpBefore[i] - expectedPulseDmg, "Shockwave deals 120% ATK to nearby enemies");
    assert.ok(attackers[i].stunTimer >= 0.85, "Shockwave stuns nearby enemies for 0.9s");
  }

  // Endless Diamond Forge locked before Wave 11, unlocked at Wave 11+
  assert.equal(wolf.upgradeEndlessStat("armor", 10, village).ok, false, "Endless Forge locked before Wave 11");
  const atkBefore = wolf.atk;
  const hpBeforeEndless = wolf.maxHp;
  const cost0 = wolf.getEndlessUpgradeCost("armor");
  assert.equal(cost0.diamond, 55, "Endless Forge Lv.0 -> Lv.1 costs 55💎");
  assert.equal(wolf.upgradeEndlessStat("armor", 11, village).ok, true, "Endless Armor upgrades at Wave 11");
  assert.equal(wolf.upgradeEndlessStat("might", 11, village).ok, true, "Endless Might upgrades at Wave 11");
  assert.ok(wolf.maxHp > hpBeforeEndless, "Endless Armor increases MaxHP");
  assert.ok(wolf.atk > atkBefore, "Endless Might increases ATK");
  assert.ok(wolf.equipStats.spellPower >= 3, "Endless Might increases Wolf Spell Power (+3%/lv)");
  assert.equal(wolf.getEndlessUpgradeCost("armor").diamond, 100, "Endless Forge Lv.1 -> Lv.2 costs 100💎 (55 + 40 + 5)");
});

test("Gói A: Equipment +15 milestones, Lock, Reroll (35💎), Ascend (60/140/300💎) & 1-tap Salvage respecting locks", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js"]);
  const { EquipmentManager } = sb.BW2;

  const eq = new EquipmentManager();
  eq.essence = 50000;

  // Legacy saved item with maxLevel: 5 normalizes to maxLevel: 15
  const legacyArmor = eq.createItem({ slot: "armor", rarity: "common", element: "sea" });
  legacyArmor.maxLevel = 5;
  eq.equipItem(legacyArmor);
  eq.syncNextUidFromState();
  assert.equal(legacyArmor.maxLevel, 15, "Legacy item normalizes to maxLevel 15");

  // Enchant to +15 with 0 Mana cost; verify +5, +10, +15 milestones
  const crest = eq.createItem({ slot: "crest", rarity: "rare", element: "sea" });
  const claw = eq.createItem({ slot: "claw", rarity: "epic", element: "sea" });
  const collar = eq.createItem({ slot: "collar", rarity: "mythic", element: "sea" });
  eq.equipItem(crest);
  eq.equipItem(claw);
  eq.equipItem(collar);

  for (const it of [legacyArmor, crest, claw, collar]) {
    for (let lv = 0; lv < 15; lv++) {
      const c = eq.getEnchantCost(it);
      assert.equal(c.mana, 0, "Enchanting costs 0 Mana");
      const r = eq.enchantItem(it.uid, { mana: 0 });
      assert.equal(r.ok, true);
    }
    assert.equal(it.level, 15);
    assert.equal(eq.getEnchantCost(it), null, "Cannot enchant past +15");
  }
  assert.equal(legacyArmor.hiddenStat10.key, "damageReduce");
  assert.equal(legacyArmor.hiddenStat15.key, "reflectPct");
  assert.equal(crest.hiddenStat10.key, "lifestealPct");
  assert.equal(crest.hiddenStat15.key, "cooldownReduce");
  assert.equal(claw.hiddenStat10.key, "cleaveBonusPct");
  assert.equal(claw.hiddenStat15.key, "critChance");
  assert.equal(collar.hiddenStat10.key, "maxHpPct");
  assert.equal(collar.hiddenStat15.key, "maxHpRegenPct");

  const stats = eq.computeStats(false);
  assert.ok(stats.cleaveBonusPct >= 18, "+10 Claw cleaveBonusPct flows into computeStats");
  assert.ok(stats.maxHpPct >= 15, "+10 Collar maxHpPct flows into computeStats");
  assert.ok(stats.maxHpRegenPct >= 1.5, "+15 Collar maxHpRegenPct flows into computeStats");
  assert.ok(stats.reflectPct >= 25, "+15 Armor reflectPct flows into computeStats");

  // Reroll (35💎) keeps rarity, level, milestones
  const beforeEss = eq.essence;
  const rr = eq.rerollItemStats(claw.uid);
  assert.equal(rr.ok, true);
  assert.equal(beforeEss - eq.essence, 35, "Reroll costs 35💎");
  assert.equal(claw.level, 15, "Reroll preserves enchant level");
  assert.equal(claw.rarity, "epic", "Reroll preserves rarity");
  assert.ok(claw.hiddenStat10 && claw.hiddenStat15, "Reroll preserves +10/+15 milestones");

  // Ascend common -> rare (60) -> epic (140) -> mythic (300)
  const ascItem = eq.createItem({ slot: "claw", rarity: "common", element: "sea" });
  eq.addToInventory(ascItem);
  assert.equal(eq.getAscendCost(ascItem).diamond, 60);
  assert.equal(eq.ascendItemRarity(ascItem.uid).toRarity, "rare");
  assert.equal(eq.getAscendCost(ascItem).diamond, 140);
  assert.equal(eq.ascendItemRarity(ascItem.uid).toRarity, "epic");
  assert.ok(ascItem.affix, "Ascending to Epic grants an affix");
  assert.equal(eq.getAscendCost(ascItem).diamond, 300);
  assert.equal(eq.ascendItemRarity(ascItem.uid).toRarity, "mythic");
  assert.equal(eq.getAscendCost(ascItem), null, "Mythic cannot ascend further");

  // Lock protection & 1-tap Salvage (Rã ≤ Hiếm, Rã Hết)
  eq.inventory = [];
  const iCommonLocked = eq.createItem({ slot: "armor", rarity: "common" });
  const iCommonFree = eq.createItem({ slot: "armor", rarity: "common" });
  const iRareFree = eq.createItem({ slot: "claw", rarity: "rare" });
  const iEpicLocked = eq.createItem({ slot: "crest", rarity: "epic" });
  const iEpicFree = eq.createItem({ slot: "collar", rarity: "epic" });
  [iCommonLocked, iCommonFree, iRareFree, iEpicLocked, iEpicFree].forEach((x) => eq.addToInventory(x));
  eq.toggleLockItem(iCommonLocked.uid);
  eq.toggleLockItem(iEpicLocked.uid);

  assert.equal(eq.salvageItem(iCommonLocked.uid).ok, false, "Locked item cannot be manually salvaged");
  const rRare = eq.salvageUpToRare();
  assert.equal(rRare.count, 2, "salvageUpToRare salvages unlocked common + rare only");
  assert.ok(eq.getItemById(iCommonLocked.uid), "Locked common survives salvageUpToRare");
  assert.ok(eq.getItemById(iEpicFree.uid), "Unlocked epic survives salvageUpToRare");

  const rAll = eq.salvageAllUnlocked();
  assert.equal(rAll.count, 1, "salvageAllUnlocked salvages remaining unlocked epic");
  assert.equal(eq.inventory.length, 2, "Only the 2 locked items remain in inventory");
  assert.ok(eq.isEquipped(legacyArmor.uid), "Equipped items are never touched by salvageAllUnlocked");
});

test("Gói A: Villager Petition priority command, stranded cleanup on death, and static UI/cache guardrails", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Villager } = sb.BW2;

  const wolf = new Creature(400, 400);
  const v = new Villager({ id: 99, name: "Bình", x: 680, y: 420, villageSprites: {} });
  v.isStranded = true;
  wolf.thinking = { nextState: "IDLE", timer: 2.0 };
  wolf.everydayState = { kind: "NAP", timer: 5.0 };
  wolf.pendingQuestion = { action: "PRAY_ALTAR" };

  assert.equal(wolf.commandPetitionPriority("rescue", v), true, "Priority rescue command always succeeds");
  assert.equal(wolf.aiState, "COMMAND_MOVE", "Wolf immediately enters COMMAND_MOVE");
  assert.equal(wolf.targetPoint.x, v.x);
  assert.equal(wolf.thinking, null, "Competing thinking state cleared");
  assert.equal(wolf.everydayState, null, "Competing everyday state cleared");
  assert.equal(wolf.pendingQuestion, null, "Competing oracle question cleared");

  assert.equal(wolf.commandPetitionPriority("cheer", v), true, "Priority cheer command always succeeds");
  assert.equal(wolf.aiState, "ENTERTAIN_VILLAGERS", "Wolf immediately enters ENTERTAIN_VILLAGERS");
  assert.equal(wolf.targetEntity, v, "Wolf targets petition villager directly");

  // Villager death clears isStranded
  v.takeDamage(999, null, null);
  assert.equal(v.alive, false);
  assert.equal(v.isStranded, false, "Dying villager always clears isStranded");

  // Static checks for HTML, SW cache bump, and main.js supply_drop tap + clearAllStrandedVillagers
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  assert.equal(htmlSrc.includes("btnAutoSalvage") || htmlSrc.includes("btnSalvageAll"), false, "Dead salvage buttons removed from index.html");
  assert.ok(!htmlSrc.includes('id="btnSalvageCommon"') && !htmlSrc.includes('id="btnSalvageUpToRare"'), "Redundant salvage buttons removed from index.html");
  assert.equal(htmlSrc.includes("apexEndlessBox") || htmlSrc.includes("btnEndlessArmor") || htmlSrc.includes("btnEndlessMight"), false, "Dead Endless Forge UI removed from index.html");
  assert.ok(/bw2pixel-cache-v(2[5-9]|[3-9]\d)/.test(swSrc), "Service Worker cache bumped cleanly");
  assert.ok(mainSrc.includes("clearAllStrandedVillagers"), "main.js clears isStranded across villagers");
  assert.ok(mainSrc.includes('commandPetitionPriority'), "main.js uses commandPetitionPriority for petition banner buttons");
});

test("Gói B: 20 Combat Blessings, 15-point Build Cap, and Quake Roar (Lv.5) & Aegis Coat (Lv.8) active skills", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const api = sb.BW2Blessings;
  const { Creature, Enemy } = sb.BW2;

  assert.equal(api.BLESSING_ORDER.length, 20, "Total normal combat blessings expanded to 20");
  assert.equal(api.MAX_BLESSING_SLOTS, 15, "Build Cap raised from 12 to 15");

  const wolf = new Creature(500, 500);
  // Locked at Lv.1
  wolf.growth = 0;
  assert.equal(wolf.canCastQuakeRoar(), false, "Quake Roar locked below Lv.5");
  assert.equal(wolf.canCastAegisCoat(), false, "Aegis Coat locked below Lv.8");

  // Unlock Lv.5 -> Quake Roar works, Aegis Coat still locked
  wolf.growth = 45;
  assert.ok(wolf.getStageLevel() >= 5 && wolf.getStageLevel() < 8);
  assert.equal(wolf.canCastQuakeRoar(), true, "Quake Roar unlocked at Lv.5");
  assert.equal(wolf.canCastAegisCoat(), false, "Aegis Coat still locked below Lv.8");

  const nearEnemy = new Enemy({ kind: "brute", x: 580, y: 500, sprites: {} });
  nearEnemy.maxHp = 500;
  nearEnemy.hp = 500;
  const farEnemy = new Enemy({ kind: "brute", x: 820, y: 500, sprites: {} });
  farEnemy.maxHp = 500;
  farEnemy.hp = 500;

  const expectedQuakeDmg = Math.round(wolf.atk * 1.35);
  const qRes = wolf.castQuakeRoar({ enemies: [nearEnemy, farEnemy] });
  assert.equal(qRes.ok, true);
  assert.equal(qRes.hitCount, 1, "Only enemy within 210px is hit");
  assert.equal(wolf.quakeRoarCooldown, 14, "Quake Roar sets 14s cooldown");
  assert.equal(nearEnemy.hp, 500 - expectedQuakeDmg, "Deals 135% ATK damage");
  assert.ok(nearEnemy.knockVx > 150, "Knocks enemy outward strongly");
  assert.ok(nearEnemy.stunTimer >= 1.5, "Stuns hit enemy for 1.5s");
  assert.ok(nearEnemy.atkDebuffTimer >= 5.0 && nearEnemy.atkDebuffPct >= 30, "Applies -30% ATK debuff for 5s");
  assert.equal(farEnemy.hp, 500, "Enemy outside 210px is unaffected");

  // Verify -30% ATK debuff actually lowers Enemy outgoing attack damage
  const dmgBeforeDebuff = Math.round(nearEnemy.atk * 1.0);
  const dmgWithDebuff = Math.round(nearEnemy.atk * (1 - nearEnemy.atkDebuffPct / 100));
  assert.ok(dmgWithDebuff < dmgBeforeDebuff, "ATK debuff reduces enemy attack power by 30%");

  // Unlock Lv.8 -> Aegis Coat creates 35% MaxHP absorb shield for 6s + 40% melee reflect
  wolf.growth = 80;
  wolf.syncCombatStats(null);
  assert.ok(wolf.getStageLevel() >= 8);
  assert.equal(wolf.canCastAegisCoat(), true, "Aegis Coat unlocked at Lv.8");
  const expectedShield = Math.round(wolf.maxHp * 0.35);
  const aRes = wolf.castAegisCoat({});
  assert.equal(aRes.ok, true);
  assert.equal(wolf.aegisCoatCooldown, 18, "Aegis Coat sets 18s cooldown");
  assert.equal(wolf.aegisShieldHp, expectedShield, "Aegis Coat creates 35% MaxHP shield");
  assert.equal(wolf.aegisCoatTimer, 6.0, "Aegis Coat lasts 6s");

  // Shield absorbs damage before Wolf HP and reflects 40% melee damage
  const wolfHpBefore = wolf.hp;
  const attacker = new Enemy({ kind: "brute", x: 530, y: 500, sprites: {} });
  attacker.maxHp = 400;
  attacker.hp = 400;
  wolf.bond = 0; // avoid light armor so math is simple
  wolf.takeDamage(50, { attacker, enemies: [attacker] });
  assert.equal(wolf.hp, wolfHpBefore, "Aegis shield absorbs incoming damage before touching real HP");
  assert.ok(wolf.aegisShieldHp < expectedShield, "Aegis shield HP decreases by absorbed damage");
  assert.equal(attacker.hp, 400 - Math.round(50 * 0.4), "Aegis Coat reflects 40% melee damage back to attacker");
});

test("Gói B: New Blessings (Undying Will lethal save, Corpse Blast AoE, Soul Harvest +MaxHP, Combo Barrier, Frost Aura, Swarm Ward)", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Enemy } = sb.BW2;

  const wolf = new Creature(500, 500);
  wolf.growth = 90;
  wolf.bond = 0;
  wolf.addBlessing("undying_will"); // Lv.1: 15% HP + 2.2s invuln, 60s CD
  wolf.addBlessing("corpse_blast"); // Lv.1: 14% dead MaxHP in 125px
  wolf.addBlessing("soul_harvest"); // Lv.1: +3 MaxHP/kill (cap 1200)
  wolf.addBlessing("thorns_armor"); // Lv.1: +18% reflect
  wolf.addBlessing("swarm_ward"); // Lv.1: -8% damage when >=3 enemies
  wolf.addBlessing("frost_aura"); // Lv.1: 20% slow + light frost dmg every 2.2s
  wolf.syncCombatStats(null);

  // 1) Undying Will saves Wolf from lethal blow, keeps 15% MaxHP, grants 2.2s invuln
  wolf.hp = 20;
  const exhausted = wolf.takeDamage(9999, {});
  assert.equal(exhausted, false, "Undying Will prevents exhaustion on lethal damage");
  assert.equal(wolf.stunnedTimer, 0, "Wolf is not stunned/exhausted");
  assert.equal(wolf.hp, Math.max(10, Math.round(wolf.maxHp * 0.15)), "Wolf keeps 15% MaxHP");
  assert.equal(wolf.undyingWillTimer, 2.2, "Grants 2.2s invulnerability at Lv.1");
  assert.equal(wolf._undyingWillCd, 60, "Sets 60s cooldown at Lv.1");

  // Follow-up hit during invulnerability deals 0 damage
  const hpSaved = wolf.hp;
  wolf.takeDamage(500, {});
  assert.equal(wolf.hp, hpSaved, "Invulnerability blocks damage while undyingWillTimer > 0");

  // 2) Corpse Blast explodes 125px for 14% of dead enemy MaxHP + Soul Harvest grants +3 permanent MaxHP
  const deadEnemy = new Enemy({ kind: "brute", x: 540, y: 500, sprites: {} });
  deadEnemy.maxHp = 200;
  deadEnemy.hp = 0;
  deadEnemy.alive = false;
  const bystanderNear = new Enemy({ kind: "raider", x: 600, y: 500, sprites: {} });
  bystanderNear.maxHp = 200;
  bystanderNear.hp = 200;
  const bystanderFar = new Enemy({ kind: "raider", x: 760, y: 500, sprites: {} });
  bystanderFar.maxHp = 200;
  bystanderFar.hp = 200;

  const maxHpBeforeKill = wolf.maxHp;
  wolf.onWolfKillEnemy(deadEnemy, { enemies: [deadEnemy, bystanderNear, bystanderFar] });
  assert.equal(bystanderNear.hp, 200 - Math.round(200 * 0.10), "Corpse Blast deals 10% of dead enemy's MaxHP within 125px");
  assert.equal(bystanderFar.hp, 200, "Enemies outside 125px take no Corpse Blast damage");
  assert.equal(wolf.soulHarvestBonusHp, 3, "Soul Harvest Lv.1 grants +3 permanent MaxHP per kill");
  assert.equal(wolf.maxHp, maxHpBeforeKill + 3, "Wolf MaxHP increases immediately by Soul Harvest bonus");

  // Static guardrails for Gói B UI & cache bump
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.equal(htmlSrc.includes('id="btnWolfSkillE"') || htmlSrc.includes('id="btnWolfSkillT"'), false, "Dead #btnWolfSkillE and #btnWolfSkillT removed from index.html");
  assert.equal(htmlSrc.includes('id="mindBlessingsSection"'), false, "Dead #mindBlessingsSection removed from index.html");
  assert.ok(/bw2pixel-cache-v(2[6-9]|[3-9]\d)/.test(swSrc), "sw.js cache bumped to v26+");
});

test("Mana Overflow to Uy Danh, Early Wave Rewards (<=15s included), and East Quarry 1v1 Arena Spot", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { VillageManager, WaveManager, Creature } = sb.BW2;

  const texts = [];
  const particles = {
    spawnRing() {},
    spawnText(_x, _y, text) {
      texts.push(text);
    },
  };
  const sfx = { warHorn() {} };

  const altar = { x: 1440, y: 864, hp: 600, maxHp: 600, syncMaxHp() {} };
  const village = new VillageManager(altar, null);
  const wolf = new Creature(1440, 900);

  // 1. addMana with overflowToDiamond converts overflow >= 8 into Uy Danh (floor(overflow / 8))
  village.maxMana = 300;
  village.mana = 290;
  const impBefore = village.petitionImpressivenessBonus || 0;
  texts.length = 0;
  const res1 = village.addMana(35, { overflowToDiamond: true, creature: wolf, particles });
  assert.equal(village.mana, 300, "Mana clamps to maxMana");
  assert.equal(res1.overflow, 25, "Overflow is 25");
  assert.equal(res1.convertedDiamonds, 0, "Overflow no longer awards Diamonds");
  assert.equal(res1.convertedImp, 3, "25 overflow Mana converts to 3 Uy Danh");
  assert.equal(village.petitionImpressivenessBonus, impBefore + 3, "Uy Danh increased by 3");
  assert.ok(texts.some((t) => t.includes("+3★ Uy Danh") && t.includes("Đức Tin tràn đầy")), "Floating conversion text spawned");

  // Passive addMana (without overflowToDiamond) must NOT convert overflow into Uy Danh
  village.mana = 300;
  const impMid = village.petitionImpressivenessBonus;
  village.addMana(50);
  assert.equal(village.petitionImpressivenessBonus, impMid, "Passive addMana does not convert overflow into Uy Danh");

  // 2. callWaveNow awards Diamonds even when countdown <= 15, reduces Wolf skill CDs by 6s, adds +10 G/Đ/L, conditional +12M
  const island = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getSafeLandPoint: (x, y) => ({ x, y }),
    getZoneAt(x, y) {
      const nx = (x - this.centerX) / this.radiusX;
      const ny = (y - this.centerY) / this.radiusY;
      const edgeWaveY = Math.sin(ny * 4.5 + 0.6) * 0.045 + Math.cos(ny * 8.2) * 0.018;
      const edgeWaveX = Math.sin(nx * 5.0 - 0.5) * 0.038;
      if (nx <= -0.45 + edgeWaveY && ny <= 0.44 + edgeWaveX) return "forest";
      if (nx >= 0.45 + edgeWaveY && ny <= 0.44 - edgeWaveX) return "mine";
      if (ny >= 0.44 + edgeWaveX && Math.abs(nx) <= 0.48 + Math.sin(ny * 6) * 0.04) return "farm";
      return "town";
    },
  };
  const wm = new WaveManager(island);
  wm.state = "COUNTDOWN";
  wm.countdown = 10; // <= 15s
  village.mana = 280; // >= 85% of 300 (255), so no +12M
  village.wood = 20;
  village.stone = 20;
  village.grain = 20;
  wolf.equipment.essence = 0;
  wolf.lv7SkillCooldown = 14;
  wolf.quakeRoarCooldown = 8;
  wolf.aegisCoatCooldown = 4;
  wm.callWaveNow(village, particles, sfx, wolf);
  assert.equal(wolf.equipment.essence, 6, "Normal countdown <= 15s still grants +6 Diamonds");
  assert.equal(wolf.lv7SkillCooldown, 8, "lv7SkillCooldown reduced by 6s");
  assert.equal(wolf.quakeRoarCooldown, 2, "quakeRoarCooldown reduced by 6s");
  assert.equal(wolf.aegisCoatCooldown, 0, "aegisCoatCooldown clamped at 0");
  assert.equal(village.mana, 280, "Does not add +12M when Mana >= 85% cap");
  assert.ok(village.wood >= 30 && village.stone >= 30 && village.grain >= 30, "Adds +10 Wood/Stone/Grain");

  // Nightmare countdown <= 15s -> round(6 * 1.25) = 8 Diamonds
  wm.difficulty = "nightmare";
  wm.state = "COUNTDOWN";
  wm.countdown = 9;
  wolf.equipment.essence = 0;
  wm.callWaveNow(village, particles, sfx, wolf);
  assert.equal(wolf.equipment.essence, 8, "Nightmare countdown <= 15s grants +8 Diamonds");

  // 3. pickRivalDuelSpot() returns fixed East Quarry spot inside zone "mine"
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const pickMatch = mainSrc.match(/pickRivalDuelSpot\(\)\s*\{[\s\S]*?\n    \}/);
  assert.ok(pickMatch, "pickRivalDuelSpot method exists in js/main.js");
  const pickFn = new Function(`return function ${pickMatch[0]}`)();
  const spot = pickFn.call({ island });
  assert.equal(spot.x, Math.round(island.centerX + island.radiusX * 0.62), "arenaX matches centerX + radiusX * 0.62");
  assert.equal(spot.y, Math.round(island.centerY - 24), "arenaY matches centerY - 24");
  assert.equal(island.isOnLand(spot.x, spot.y), true, "Arena spot is on land");
  assert.equal(island.getZoneAt(spot.x, spot.y), "mine", 'pickRivalDuelSpot() must be inside zone "mine"');

  // Static cache & UI checks
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/js\/village\.js\?v=(1[6-9]|[2-9]\d)/.test(htmlSrc), "index.html bumped village.js to v16+");
  assert.ok(/js\/combat\.js\?v=(19|[2-9]\d)/.test(htmlSrc), "index.html bumped combat.js to v19+");
  assert.ok(/js\/main\.js\?v=(3[4-9]|[4-9]\d)/.test(htmlSrc), "index.html bumped main.js to v34+");
  assert.ok(/bw2pixel-cache-v(2[7-9]|[3-9]\d)/.test(swSrc), "sw.js cache bumped to v27+");
  assert.ok(!mainSrc.includes("<small>(+15M)</small>"), "btnCallWave no longer shows old +15M label");
});

test("Endless Balance Patch: Wave 40 linear cap (~71x), Overflow DR -> MaxHP/Regen, Lv.12 Military Tech cap, and Corpse Blast / Tower %HP rebalance", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { WaveManager, Enemy, Projectile, Creature, VillageManager, computeBlessingBonuses } = sb.BW2;

  const island = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
    getBeachSpots: () => [
      { id: "south", name: "Bãi Nam", spawnX: 1440, spawnY: 1300, inlandX: 1440, inlandY: 1180 },
      { id: "east", name: "Bãi Đông", spawnX: 2200, spawnY: 864, inlandX: 2050, inlandY: 864 },
    ],
  };

  // 1. Wave 40 linear cap at wLin=10: hpScale = 3.10 * 1.11^30 ≈ 70.97x (NOT ~263x)
  const wm40 = new WaveManager(island, {});
  wm40.waveNumber = 40;
  wm40.spawnWaveEnemies(null, null, null);
  const r40 = wm40.enemies.find((e) => e.kind === "raider");
  const baseRaider = new Enemy({ kind: "raider", sprites: {} });
  const expectedHpScale40 = (1 + 9 * 0.14 + 6 * 0.14) * Math.pow(1.11, 30);
  assert.ok(expectedHpScale40 > 70 && expectedHpScale40 < 72, `Wave 40 HP scale should be ~71x (got ${expectedHpScale40.toFixed(2)})`);
  assert.equal(r40.maxHp, Math.round(baseRaider.maxHp * expectedHpScale40), "Wave 40 raider HP matches wLin=10 capped formula");

  // Boss pendingSummons at Wave 40 uses 1.075^(w-10) for ATK (not 1.11)
  const boss40 = new Enemy({ kind: "boss", x: 1440, y: 864, sprites: {}, hasLanded: true });
  boss40.pendingSummons = 1;
  wm40.enemies = [boss40];
  wm40.state = "ACTIVE";
  wm40.update(0.05, { island, village: null, creature: null, villagers: [], resources: [] });
  const summonedRaider = wm40.enemies.find((e) => e.kind === "raider");
  const expectedAtkScale40 = (1 + 9 * 0.06 + 6 * 0.10) * Math.pow(1.075, 30);
  assert.ok(summonedRaider, "Boss summons minion raider");
  assert.equal(summonedRaider.atk, Math.round(baseRaider.atk * expectedAtkScale40), "Boss summoned minion uses 1.075^(w-10) ATK scale");

  // 2. Overflow DR past 78% cap produces overflowDrPct > 0 and increases maxHp + equipStats.maxHpRegenPct
  const wolfBase = new Creature(500, 500);
  wolfBase.growth = 100;
  wolfBase.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 8 };
  wolfBase.endlessUpgrades = { armor: 1, might: 0 };
  wolfBase.syncCombatStats(null);
  const hpAtCap = wolfBase.maxHp;
  const regenAtCap = wolfBase.equipStats.maxHpRegenPct || 0;

  const wolfOver = new Creature(500, 500);
  wolfOver.growth = 100;
  wolfOver.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 8 };
  wolfOver.endlessUpgrades = { armor: 10, might: 0 };
  wolfOver.addBlessing("def_up");
  wolfOver.addBlessing("def_up");
  wolfOver.addBlessing("def_up");
  wolfOver.addBlessing("def_up");
  wolfOver.equipment.computeStats = () => ({ damageReduce: 40, maxHpRegenPct: 0 });
  wolfOver.syncCombatStats(null);
  assert.equal(wolfOver.equipStats.damageReduce, 78, "Hard DR cap stays at 78% with endlessArmorLv > 0");
  assert.ok(wolfOver.equipStats.overflowDrPct > 0, `Overflow DR must be > 0 (got ${wolfOver.equipStats.overflowDrPct})`);
  assert.ok(wolfOver.maxHp > hpAtCap, "Overflow DR increases Wolf maxHp");
  assert.ok(
    Math.abs(wolfOver.equipStats.maxHpRegenPct - (regenAtCap + wolfOver.equipStats.overflowDrPct * 0.15)) < 0.001,
    "Overflow DR converts to +0.15% MaxHP/s combat regen per 1% DR overflow"
  );

  // 3. Military Tech caps at Lv.12 (maxed: true)
  const altar = { x: 1440, y: 864, hp: 600, maxHp: 600, syncMaxHp() {} };
  const village = new VillageManager(altar, null);
  assert.equal(village.getMaxMilitaryTechLevel(), 12);
  village.militaryTechLv = 12;
  village.wood = 9999;
  village.stone = 9999;
  village.grain = 9999;
  assert.equal(village.canAffordMilitaryTech(), false, "Cannot buy Military Tech past Lv.12");
  const maxedRes = village.upgradeMilitaryTech();
  assert.equal(maxedRes.ok, false);
  assert.equal(maxedRes.maxed, true);
  assert.equal(maxedRes.level, 12);

  // 4. corpse_blast Lv.3 returns 22%, caps at 6*ATK and halves vs boss; Tower Lv.3 hpPct === 0.03
  const wolfBlast = new Creature(500, 500);
  wolfBlast.growth = 50;
  wolfBlast.addBlessing("corpse_blast");
  wolfBlast.addBlessing("corpse_blast");
  wolfBlast.addBlessing("corpse_blast");
  wolfBlast.syncCombatStats(null);
  assert.equal(wolfBlast.getBlessingBonuses().corpseBlastPct, 22, "corpse_blast Lv.3 must return 22%");
  wolfBlast.atk = 50; // maxBlastCap = 300
  const hugeDead = new Enemy({ kind: "brute", x: 520, y: 500, sprites: {} });
  hugeDead.maxHp = 10000; // raw 22% = 2200 -> capped at 300
  hugeDead.hp = 0;
  hugeDead.alive = false;
  const nearBoss = new Enemy({ kind: "boss", x: 560, y: 500, sprites: {} });
  nearBoss.maxHp = 5000;
  nearBoss.hp = 5000;
  wolfBlast.onWolfKillEnemy(hugeDead, { enemies: [hugeDead, nearBoss] });
  assert.equal(nearBoss.hp, 5000 - 150, "Corpse blast caps at 6x Wolf ATK (300) and halves to 150 vs Boss");

  const pLv3 = new Projectile({ x: 0, y: 0, target: nearBoss, damage: 20, towerLevel: 3 });
  const pLv2 = new Projectile({ x: 0, y: 0, target: nearBoss, damage: 20, towerLevel: 2 });
  const pLv1 = new Projectile({ x: 0, y: 0, target: nearBoss, damage: 20, towerLevel: 1 });
  assert.equal(pLv3.hpPct, 0.03, "Lv.3 tower arrow hpPct === 0.03");
  assert.equal(pLv2.hpPct, 0.022, "Lv.2 tower arrow hpPct === 0.022");
  assert.equal(pLv1.hpPct, 0.015, "Lv.1 tower arrow hpPct === 0.015");

  // Cache bump checks
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.match(htmlSrc, /js\/blessings\.js\?v=202612(1[6-9]|2\d)[a-z]/, "index.html bumped blessings.js");
  assert.match(htmlSrc, /js\/village\.js\?v=(1[7-9]|[2-9]\d)/, "index.html bumped village.js");
  assert.match(htmlSrc, /js\/combat\.js\?v=(2\d|[3-9]\d)/, "index.html bumped combat.js");
  assert.match(htmlSrc, /js\/creature\.js\?v=(2[4-9]|[3-9]\d)/, "index.html bumped creature.js");
  assert.match(htmlSrc, /js\/main\.js\?v=(3[5-9]|[4-9]\d)/, "index.html bumped main.js");
  assert.match(swSrc, /bw2pixel-cache-v(2[89]|[3-9]\d)/, "sw.js cache bumped");
});

test("52. Auto-Salvage by rarity tier & combat popup deferral checks", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js"]);
  const { EquipmentManager } = sb.BW2;
  const eq = new EquipmentManager();

  // Default tier & cycle order
  assert.equal(eq.autoSalvageTier, "off", "Default autoSalvageTier must be off");
  assert.equal(eq.cycleAutoSalvageTier(), "common");
  assert.equal(eq.cycleAutoSalvageTier(), "rare");
  assert.equal(eq.cycleAutoSalvageTier(), "epic");
  assert.equal(eq.cycleAutoSalvageTier(), "off");
  assert.equal(eq.setAutoSalvageTier("invalid_tier"), "off", "Unknown tier falls back to off");

  // Set tier to "rare": common & rare auto-salvaged, epic & mythic stored
  assert.equal(eq.setAutoSalvageTier("rare"), "rare");
  const commonItem = eq.createItem({ slot: "claw", rarity: "common", element: "light" });
  const rareItem = eq.createItem({ slot: "armor", rarity: "rare", element: "sea" });
  const epicItem = eq.createItem({ slot: "crest", rarity: "epic", element: "flame" });
  const mythicItem = eq.createItem({ slot: "collar", rarity: "mythic", element: "light" });

  const expectedCommonVal = eq.getSalvageValue(commonItem);
  const expectedRareVal = eq.getSalvageValue(rareItem);

  const resCommon = eq.addToInventory(commonItem);
  assert.equal(resCommon.stored, false, "Common item must not be stored when tier=rare");
  assert.equal(resCommon.autoSalvaged, true, "Common item must report autoSalvaged=true");
  assert.equal(resCommon.salvagedEssence, expectedCommonVal);
  assert.equal(eq.essence, expectedCommonVal);

  const resRare = eq.addToInventory(rareItem);
  assert.equal(resRare.stored, false, "Rare item must not be stored when tier=rare");
  assert.equal(resRare.autoSalvaged, true, "Rare item must report autoSalvaged=true");
  assert.equal(resRare.salvagedEssence, expectedRareVal);
  assert.equal(eq.essence, expectedCommonVal + expectedRareVal);

  const resEpic = eq.addToInventory(epicItem);
  assert.equal(resEpic.stored, true, "Epic item must be stored when tier=rare");
  assert.notEqual(resEpic.autoSalvaged, true);

  const resMythic = eq.addToInventory(mythicItem);
  assert.equal(resMythic.stored, true, "Mythic item must be stored when tier=rare");
  assert.equal(eq.inventory.length, 2, "Only epic & mythic should be in inventory");

  // Locked items and Mythic items are NEVER auto-salvaged even at tier="epic"
  eq.setAutoSalvageTier("epic");
  const lockedCommon = eq.createItem({ slot: "claw", rarity: "common", element: "light" });
  lockedCommon.locked = true;
  assert.equal(eq.shouldAutoSalvage(lockedCommon), false, "Locked item must never auto-salvage");
  assert.equal(eq.shouldAutoSalvage(mythicItem), false, "Mythic item must never auto-salvage");
  assert.equal(eq.shouldAutoSalvage(epicItem), true, "Unlocked epic item auto-salvages at tier=epic");

  // Static checks for UI wiring, combat popup blocking, and cache bumps
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.equal(htmlSrc.includes('id="btnAutoSalvage"'), false, "Dead btnAutoSalvage removed from index.html");
  assert.match(htmlSrc, /js\/equipment\.js\?v=20261216[a-z]/, "index.html bumped equipment.js");
  assert.match(htmlSrc, /js\/main\.js\?v=(3[6-9]|[4-9]\d)/, "index.html bumped main.js to v36+");
  assert.match(swSrc, /bw2pixel-cache-v(29|[3-9]\d)/, "sw.js cache bumped to v29+");
  const saveSysSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  assert.ok(mainSrc.includes("isCombatPopupBlocked()"), "js/main.js defines isCombatPopupBlocked()");
  assert.ok(saveSysSrc.includes("autoSalvageTier"), "save_system.js keeps backward-compatible autoSalvageTier");
});

test("53. SaveSystemMixin extracted cleanly into js/save_system.js with 15 methods & full save/records compatibility", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/village.js",
    "js/entities.js",
    "js/equipment.js",
    "js/save_system.js",
  ]);

  const mixin = sb.BW2.SaveSystemMixin;
  assert.ok(mixin && typeof mixin === "object", "BW2.SaveSystemMixin must be exported");

  const expected15 = [
    "loadRecords",
    "saveRecords",
    "formatSavedAt",
    "syncSaveTimeMeta",
    "inspectSavedProgress",
    "openSaveChoiceModal",
    "closeSaveChoiceModal",
    "openResetConfirmModal",
    "closeResetConfirmModal",
    "saveProgress",
    "exportSaveCode",
    "importSaveCode",
    "loadProgress",
    "resetProgressInPlace",
    "resetProgress",
  ];
  assert.equal(Object.keys(mixin).length, 15, "SaveSystemMixin must expose exactly 15 methods");
  for (const name of expected15) {
    assert.equal(typeof mixin[name], "function", `SaveSystemMixin.${name} must be a function`);
  }

  // Provide mock localStorage + btoa/atob + MAIN_SHARED in sandbox
  const store = new Map();
  sb.window.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  sb.window.btoa = (s) => Buffer.from(s, "binary").toString("base64");
  sb.window.atob = (s) => Buffer.from(s, "base64").toString("binary");
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    MAX_VISIBLE_VILLAGERS: 20,
    SEASON_DURATION: 210,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    ParticleSystem: class {},
    DivineHand: class {},
  };

  // Records round-trip via bw2_records_v1
  const fakeGame = Object.assign(Object.create(mixin), {
    ready: true,
    sessionState: "PLAYING",
    elapsed: 42,
    dayClock: 60,
    timeMode: "auto",
    difficulty: "normal",
    peacePause: false,
    seasonIndex: 1,
    seasonTimer: 120,
    trials: [{ id: "t1", goal: 5, progress: 3 }],
    trialIndex: 0,
    villagers: [],
    altar: { x: 1440, y: 800, hp: 580, maxHp: 600, syncMaxHp() {} },
    island: { centerX: 1440, centerY: 864, isOnLand: () => true },
    village: {
      wood: 123,
      stone: 45,
      grain: 67,
      mana: 88,
      maxMana: 250,
      militaryTechLv: 9,
      reservePop: 3,
      buildings: [],
      refreshSynergies() {},
      recalculateMaxMana() {},
      clampResources() {},
    },
    creature: {
      growth: 85,
      alignment: 40,
      hunger: 80,
      energy: 90,
      mood: 85,
      bond: 75,
      creativity: 60,
      hp: 400,
      maxHp: 500,
      ultCharge: 55,
      x: 1440,
      y: 900,
      lastStageIndex: 8,
      weights: {},
      habitDecrees: {},
      personality: {},
      activeArchetypeId: "guardian",
      spellKnowledge: {},
      apexUpgrades: { hp: 3, atk: 2, speed: 1, magic: 2, defense: 4 },
      endlessUpgrades: { armor: 5, might: 3 },
      blessings: { corpse_blast: 2 },
      infinitePowerStacks: 2,
      soulHarvestBonusHp: 350,
      hasMetKraken: true,
      krakenOracleAsked: true,
      equipment: new sb.BW2.EquipmentManager(),
      isEvil: () => false,
      updateGrowthScale() {},
      syncCombatStats() {},
      getArchetype: () => ({ id: "guardian" }),
      pushLog() {},
    },
    waves: { waveNumber: 12, wavesCleared: 11, totalKilled: 99, countdown: 45, predatorTimer: 60, enemies: [], seaPredators: [] },
    weather: { kind: "sunny", timer: 30, duration: 50, lastHarsh: null },
    miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
    clearAllStrandedVillagers() {},
    getWeatherMeta: () => ({ duration: 50 }),
    getCurrentSeason: () => ({ id: "summer" }),
    syncDifficultyUI() {},
    _readTutorialDone: () => true,
    recordArchetypeUnlocked() {},
    recordBestWave() {},
    getTotalPop: () => 4,
  });

  // Default loadRecords() when storage is empty + formatSavedAt(Date.now())
  const defaultRec = fakeGame.loadRecords();
  assert.deepEqual(JSON.parse(JSON.stringify(defaultRec)), {
    bestWave: 0,
    bestYear: 1,
    bestPop: 4,
    bestImpressiveness: 48,
    wolfSpellsLearned: 0,
    wolfSpellsCast: 0,
    totalKrakenDefeated: 0,
    totalEnemiesKilled: 0,
    duelsWon: 0,
    unlockedArchetypes: [],
    clearedNightmare: false,
    milestoneWaves: [],
    milestoneBadges: [],
    unlockedEndings: [],
  });
  const formattedNow = fakeGame.formatSavedAt(Date.now());
  assert.ok(typeof formattedNow === "string" && formattedNow.length > 0, "formatSavedAt(Date.now()) returns non-empty string");

  fakeGame.records = {
    bestWave: 15,
    totalKrakenDefeated: 2,
    totalEnemiesKilled: 240,
    duelsWon: 3,
    unlockedArchetypes: ["guardian", "mystic"],
    clearedNightmare: true,
  };
  fakeGame.saveRecords();
  assert.ok(store.has("bw2_records_v1"), "saveRecords writes to bw2_records_v1");
  const loadedRec = fakeGame.loadRecords();
  assert.equal(loadedRec.bestWave, 15);
  assert.equal(loadedRec.clearedNightmare, true);

  // Save -> Inspect -> Export -> Import (Base64 & JSON) -> Reject garbage -> Load round-trip
  fakeGame.creature.equipment.setAutoSalvageTier("rare");
  assert.equal(fakeGame.saveProgress({ manual: false }), true, "saveProgress succeeds");
  assert.ok(store.has("bw2_dao_than_thoai_save_v1"), "saveProgress writes to bw2_dao_than_thoai_save_v1");

  const inspected = fakeGame.inspectSavedProgress();
  assert.equal(inspected.v, 3);
  assert.equal(inspected.village.militaryTechLv, 9);
  assert.equal(inspected.creature.endlessUpgrades.armor, 5);
  assert.equal(inspected.creature.equipment.autoSalvageTier, "rare");

  const code = fakeGame.exportSaveCode({ silent: true });
  const rawJson = store.get("bw2_dao_than_thoai_save_v1");
  assert.ok(typeof code === "string" && code.length > 40, "exportSaveCode returns base64 string");

  // Garbage input rejected cleanly without crashing or overwriting existing save
  assert.equal(fakeGame.importSaveCode("!!!not_valid_base64_or_json!!!", { reload: false }), false);
  assert.equal(fakeGame.importSaveCode("", { reload: false }), false);
  assert.equal(fakeGame.importSaveCode("{}", { reload: false }), false);
  assert.equal(store.get("bw2_dao_than_thoai_save_v1"), rawJson, "Invalid import preserves existing save");

  // Valid JSON import
  store.delete("bw2_dao_than_thoai_save_v1");
  assert.equal(fakeGame.importSaveCode(rawJson, { reload: false }), true, "importSaveCode accepts raw JSON");
  assert.ok(store.has("bw2_dao_than_thoai_save_v1"));

  // Valid Base64 import
  store.delete("bw2_dao_than_thoai_save_v1");
  assert.equal(fakeGame.importSaveCode(code, { reload: false }), true, "importSaveCode restores save from Base64");

  // Mutate fields then loadProgress to verify restoration
  fakeGame.village.militaryTechLv = 0;
  fakeGame.creature.endlessUpgrades = { armor: 0, might: 0 };
  fakeGame.creature.equipment.setAutoSalvageTier("off");
  assert.equal(fakeGame.loadProgress(), true, "loadProgress succeeds");
  assert.equal(fakeGame.village.militaryTechLv, 9, "militaryTechLv restored");
  assert.equal(fakeGame.creature.endlessUpgrades.armor, 5, "endlessUpgrades restored");
  assert.equal(fakeGame.creature.equipment.autoSalvageTier, "rare", "autoSalvageTier restored");

  // Static guardrails on main.js, index.html, sw.js
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(mainSrc.includes("global.BW2.MAIN_SHARED = {"), "main.js exports MAIN_SHARED");
  assert.ok(
    mainSrc.includes("Object.assign(BlackAndWhiteGame.prototype, global.BW2.SaveSystemMixin)"),
    "main.js attaches SaveSystemMixin to BlackAndWhiteGame.prototype"
  );
  for (const name of expected15) {
    assert.equal(
      new RegExp(`^    ${name}\\(`, "m").test(mainSrc),
      false,
      `main.js must no longer define ${name}() directly`
    );
  }
  const saveTagIdx = htmlSrc.indexOf("js/save_system.js");
  const mainTagMatch = htmlSrc.match(/js\/main\.js\?v=(3[7-9]|[4-9]\d)/);
  const mainTagIdx = mainTagMatch ? htmlSrc.indexOf(mainTagMatch[0]) : -1;
  assert.ok(saveTagIdx > 0 && mainTagIdx > saveTagIdx, "index.html loads js/save_system.js before js/main.js?v=37+");
  assert.match(swSrc, /bw2pixel-cache-v[3-9]\d/, "sw.js cache bumped to v30+");
});

test("54. UiHudMixin extracted cleanly into js/ui_hud.js with 35 methods & pure method execution", () => {
  const sb = loadBrowserScripts(["js/ui_hud.js"]);
  const mixin = sb.BW2.UiHudMixin;
  assert.ok(mixin && typeof mixin === "object", "BW2.UiHudMixin must be exported");

  const expected35 = [
    "isCompactMobileHud",
    "isLandscapeRailHud",
    "syncOrientationLock",
    "syncHudLayoutMetrics",
    "setHudHidden",
    "getHudSafeInsets",
    "syncTouchModeChip",
    "syncDrawerButtons",
    "syncMindPanel",
    "syncBlessingsUI",
    "openBlessingDraft",
    "renderBlessingDraftCards",
    "selectBlessingChoice",
    "closeBlessingDraft",
    "rerollBlessingDraft",
    "getManualBlessingCost",
    "triggerManualBlessingDraw",
    "resetBlessings",
    "syncDifficultyUI",
    "syncPeacePauseUI",
    "syncQuestUI",
    "syncExpansionHUD",
    "syncHUD",
    "setMindTab",
    "showApexNotice",
    "syncUpgradeUI",
    "syncEquipmentUI",
    "openBuildingUpgradePopup",
    "closeBuildingUpgradePopup",
    "updateBuildingUpgradePopupPosition",
    "getGuideStep",
    "syncGuideUI",
    "openRecordsModal",
    "closeRecordsModal",
    "showVictoryModal",
  ];
  assert.ok(Object.keys(mixin).length >= 35, "UiHudMixin must expose at least the 35 extracted methods");
  for (const name of expected35) {
    assert.equal(typeof mixin[name], "function", `UiHudMixin.${name} must be a function`);
  }

  // Test pure/mock methods directly in sandbox without ReferenceError
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    MAX_VISIBLE_VILLAGERS: 20,
    SEASON_DURATION: 210,
    SEASONS: [],
    getCanvasW: () => 896,
    getCanvasH: () => 414,
  };
  const mockHudGame = Object.assign(Object.create(mixin), {
    manualBlessingDraws: 0,
    tutorialDone: false,
    guideDismissed: false,
    tutorialStep: 2,
    hudHidden: false,
    canvas: {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 896, height: 414 }),
    },
  });

  // 1) isCompactMobileHud & isLandscapeRailHud
  sb.window.innerWidth = 896;
  sb.window.innerHeight = 414;
  assert.equal(mockHudGame.isCompactMobileHud(), true, "896x414 iPhone 11 landscape is compact mobile HUD");
  assert.equal(mockHudGame.isLandscapeRailHud(), true, "896x414 iPhone 11 landscape uses landscape rail HUD");

  sb.window.innerWidth = 1280;
  sb.window.innerHeight = 720;
  assert.equal(mockHudGame.isCompactMobileHud(), false, "1280x720 desktop is not compact mobile HUD");
  assert.equal(mockHudGame.isLandscapeRailHud(), false, "1280x720 desktop is not landscape rail HUD");

  // 2) getManualBlessingCost (stubbed to 0 after replacing Cổ Ngữ with 12 Thần Tích)
  const c0 = mockHudGame.getManualBlessingCost();
  assert.equal(c0.mana, 0, "Manual blessing draw costs 0 mana");
  assert.equal(c0.essence, 0, "Manual blessing draw costs 0 essence");

  // 3) getGuideStep
  assert.equal(mockHudGame.getGuideStep(), 2, "Returns active tutorial step 2");
  mockHudGame.guideDismissed = true;
  assert.equal(mockHudGame.getGuideStep(), 0, "Returns 0 when guide is dismissed");

  // 4) getHudSafeInsets reads dynamic canvas getters cleanly
  const insets = mockHudGame.getHudSafeInsets();
  assert.ok(
    Number.isFinite(insets.topSafe) &&
      Number.isFinite(insets.leftTopSafe) &&
      Number.isFinite(insets.bottomSafe) &&
      Number.isFinite(insets.rightSafe),
    "getHudSafeInsets returns finite safe inset numbers using MAIN_SHARED canvas getters"
  );

  // Static guardrails
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(mainSrc.includes("getCanvasW: () => CANVAS_W"), "main.js exports getCanvasW getter in MAIN_SHARED");
  assert.ok(mainSrc.includes("getCanvasH: () => CANVAS_H"), "main.js exports getCanvasH getter in MAIN_SHARED");
  assert.ok(
    mainSrc.includes("Object.assign(BlackAndWhiteGame.prototype, global.BW2.UiHudMixin)"),
    "main.js attaches UiHudMixin to BlackAndWhiteGame.prototype"
  );
  assert.ok(/^    renderCanvasHUD\(ctx\)/m.test(mainSrc), "renderCanvasHUD(ctx) remains in js/main.js");
  for (const name of expected35) {
    assert.equal(
      new RegExp(`^    ${name}\\(`, "m").test(mainSrc),
      false,
      `main.js must no longer define ${name}() directly`
    );
  }
  const saveIdx = htmlSrc.indexOf("js/save_system.js");
  const uiMatch = htmlSrc.match(/js\/ui_hud\.js\?v=\d+/);
  const mainMatch = htmlSrc.match(/js\/main\.js\?v=\d+/);
  const uiIdx = uiMatch ? uiMatch.index : -1;
  const mainIdx = mainMatch ? mainMatch.index : -1;
  assert.ok(saveIdx > 0 && uiIdx > saveIdx && mainIdx > uiIdx, "index.html loads save_system.js -> ui_hud.js -> main.js");
  assert.match(swSrc, /bw2pixel-cache-v(3[1-9]|[4-9]\d)/, "sw.js cache bumped to v31+");
});

test("55) Altar economy popover groups 3 secondary buttons while preserving all IDs, has-ready sync, and v32 cache bump", () => {
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiHudSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1) HTML popover structure inside #dockPanelAltar preserves all 3 secondary IDs & 5 primary buttons
  const altarStart = htmlSrc.indexOf('id="dockPanelAltar"');
  const altarEnd = htmlSrc.indexOf('class="dock-fixed-right"', altarStart);
  assert.ok(altarStart > 0 && altarEnd > altarStart, "dockPanelAltar section exists");
  const altarHtml = htmlSrc.slice(altarStart, altarEnd);

  const popStart = altarHtml.indexOf('id="altarEconomyPopover"');
  const bloomIdx = altarHtml.indexOf('id="btnAltarBloom"');
  const offerIdx = altarHtml.indexOf('id="btnOffering"');
  const festIdx = altarHtml.indexOf('id="btnFestival"');
  assert.ok(altarHtml.includes('id="btnAltarEconomyMenu"'), "btnAltarEconomyMenu toggle button exists");
  assert.ok(popStart > 0, "altarEconomyPopover container exists");
  assert.ok(bloomIdx > popStart && offerIdx > bloomIdx && festIdx > offerIdx, "2 economy buttons (btnAltarBloom, btnOffering) live verbatim inside altarEconomyPopover before btnFestival");
  assert.ok(!altarHtml.includes('id="btnTradeSurplus"'), "Redundant btnTradeSurplus removed from altarEconomyPopover");
  assert.ok(altarHtml.includes('id="btnFestival"'), "Primary Altar button btnFestival remains directly visible");
  assert.equal(altarHtml.includes('id="btnMilitaryTech"'), false, "Legacy Rèn Quân button removed from Altar tab");

  // 2) CSS rules & mobile landscape polish
  assert.ok(cssSrc.includes(".altar-econ-wrap"), "style.css defines .altar-econ-wrap");
  assert.ok(cssSrc.includes(".altar-econ-popover"), "style.css defines .altar-econ-popover");
  assert.ok(cssSrc.includes("#btnAltarEconomyMenu.has-ready"), "style.css defines ready indicator for #btnAltarEconomyMenu");
  assert.ok(cssSrc.includes("@media (pointer: coarse) and (max-height: 460px)"), "style.css includes iPhone 11 landscape polish media query");

  // 3) JS wiring (main.js & ui_hud.js)
  assert.ok(mainSrc.includes("closeAltarEconomyPopover()"), "main.js defines closeAltarEconomyPopover()");
  assert.ok(mainSrc.includes('document.getElementById("btnAltarEconomyMenu")'), "main.js caches btnAltarEconomyMenu");
  assert.ok(mainSrc.includes('document.getElementById("altarEconomyPopover")'), "main.js caches altarEconomyPopover");
  assert.ok(uiHudSrc.includes('this.btnAltarEconomyMenu.classList.toggle("has-ready", econReady)'), "ui_hud.js syncs has-ready class on btnAltarEconomyMenu");

  // 4) Cache version bumps
  assert.match(htmlSrc, /style\.css\?v=(2[1-9]|[3-9]\d)/, "index.html bumps style.css to v=21+");
  assert.match(htmlSrc, /js\/ui_hud\.js\?v=([2-9]|\d{2,})/, "index.html bumps js/ui_hud.js to v=2+");
  assert.match(htmlSrc, /js\/main\.js\?v=(39|[4-9]\d)/, "index.html bumps js/main.js to v=39+");
  assert.match(swSrc, /bw2pixel-cache-v(3[2-9]|[4-9]\d)/, "sw.js bumps CACHE_NAME to v32+");
});

test("56) Final Endless Balance: polynomial Forge cost & exponential bonus, Kraken Endless HP floor/diamonds, and 35% Militia & Tower resonance", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, KrakenBoss, MilitiaUnit } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});

  // 1) Endless Forge cost (Lv.0=55, Lv.10=955, Lv.20=2855) & exponential bonuses (Lv.20 armor=119%, might=141%)
  const wolf0 = new Creature(500, 500);
  wolf0.growth = 100;
  wolf0.endlessUpgrades = { armor: 0, might: 0 };
  wolf0.syncCombatStats(village);
  assert.equal(wolf0.getEndlessUpgradeCost("might").diamond, 55, "Endless Might Lv.0 costs 55💎");

  wolf0.endlessUpgrades.might = 10;
  assert.equal(wolf0.getEndlessUpgradeCost("might").diamond, 955, "Endless Might Lv.10 costs 955💎");

  const wolf20 = new Creature(500, 500);
  wolf20.growth = 100;
  wolf20.endlessUpgrades = { armor: 20, might: 20 };
  wolf20.syncCombatStats(village);
  assert.equal(wolf20.getEndlessUpgradeCost("might").diamond, 2855, "Endless Might Lv.20 costs 2855💎");
  const apex20 = wolf20.getApexBonuses();
  assert.equal(apex20.endlessAtkPct, 141, "Endless Might Lv.20 grants +141% ATK");
  assert.equal(apex20.endlessMaxHpPct, 119, "Endless Armor Lv.20 grants +119% MaxHP");
  assert.equal(apex20.endlessDamageReducePct, 40, "Endless Armor Lv.20 keeps +40% DR (2%/lv)");
  assert.equal(apex20.endlessSpellPct, 60, "Endless Might Lv.20 keeps +60% Spell Power (3%/lv)");

  // 2) KrakenBoss Wave 40 Endless HP floor >= 30000
  const krakenW40 = new KrakenBoss({ waveNumber: 40, difficulty: "normal" });
  assert.ok(krakenW40.maxHp >= 30000, `KrakenBoss Wave 40 maxHp (${krakenW40.maxHp}) must be >= 30000`);
  const krakenW8 = new KrakenBoss({ waveNumber: 8, difficulty: "normal" });
  assert.ok(krakenW8.maxHp < 5000, "KrakenBoss pre-Endless (Wave 8) keeps standard HP curve");

  // 3) MilitiaUnit 35% Endless Forge resonance (Lv.20 vs Lv.0 >= +35% maxHp & atk)
  wolf0.endlessUpgrades = { armor: 0, might: 0 };
  wolf0.syncCombatStats(village);
  const militiaLv0 = new MilitiaUnit({ x: 720, y: 450, sprites: {}, slotIndex: 0 });
  militiaLv0.syncScaledStats(village, 30, wolf0);

  const militiaLv20 = new MilitiaUnit({ x: 720, y: 450, sprites: {}, slotIndex: 0 });
  militiaLv20.syncScaledStats(village, 30, wolf20);

  assert.ok(
    militiaLv20.maxHp >= militiaLv0.maxHp * 1.35,
    `Militia maxHp with Endless Lv.20 (${militiaLv20.maxHp}) should be >= 1.35x Lv.0 (${militiaLv0.maxHp})`
  );
  assert.ok(
    militiaLv20.scaledAtk >= militiaLv0.scaledAtk * 1.35,
    `Militia atk with Endless Lv.20 (${militiaLv20.scaledAtk}) should be >= 1.35x Lv.0 (${militiaLv0.scaledAtk})`
  );

  // 4) Static guardrails for Kraken Endless diamond bonus, Watchtower 35% resonance, and v33 cache bump
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(mainSrc.includes("this.creature.tryAutoUnlockDivineTrait"), "main.js unlocks Divine Trait & Faith on Kraken defeat (Spec 1-2)");
  assert.ok(mainSrc.includes("towerEndlessMult"), "main.js multiplies towerEndlessMult (35% resonance) into Watchtower damage");
  assert.match(htmlSrc, /js\/combat\.js\?v=(2[1-9]|[3-9]\d)/, "index.html bumps js/combat.js to v=21+");
  assert.match(htmlSrc, /js\/creature\.js\?v=(2[5-9]|[3-9]\d)/, "index.html bumps js/creature.js to v=25+");
  assert.match(htmlSrc, /js\/main\.js\?v=(4\d|[5-9]\d)/, "index.html bumps js/main.js to v=40+");
  assert.match(swSrc, /bw2pixel-cache-v(3[3-9]|[4-9]\d)/, "sw.js bumps CACHE_NAME to v33+");
});

test("57) Alignment Doctrines (Thánh Đảo vs Hắc Đảo) & 3 Endless Wonder Relics", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, TownAltar, VillageManager, Building, EquipmentManager, MilitiaUnit, WONDER_RELICS } = sb.BW2;

  const altar = new TownAltar(500, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(500, 500);
  wolf.growth = 100;

  // 1) Alignment Doctrine states: Good / Neutral / Evil
  wolf.alignment = 40;
  const goodDoc = wolf.getAlignmentDoctrine();
  assert.equal(goodDoc.id, "good");
  assert.equal(goodDoc.allyHealPct, 4);
  assert.equal(goodDoc.buildingRegenPct, 1.2);
  assert.equal(goodDoc.festivalReducePct, 25);
  assert.equal(goodDoc.destructiveSpellCdMult, 1.0);

  wolf.alignment = 0;
  const neuDoc = wolf.getAlignmentDoctrine();
  assert.equal(neuDoc.id, "neutral");
  assert.equal(neuDoc.buildingRegenPct, 0.4);
  assert.equal(neuDoc.harvestBonusPct, 10);

  wolf.alignment = -35;
  const evilDoc = wolf.getAlignmentDoctrine();
  assert.equal(evilDoc.id, "evil");
  assert.equal(evilDoc.harvestBonusPct, 30);
  assert.equal(evilDoc.evilLifestealPct, 8);
  assert.equal(evilDoc.destructiveSpellCdMult, 0.7);

  // Neutral harvest (+10% on villager fromHarvest) & Evil harvest (+30%) + Evil bloodlustStacks cap 5
  wolf.alignment = 0;
  village.recalculateMaxMana(wolf);
  village.wood = 0;
  village.addWood(100, { fromHarvest: true });
  assert.equal(village.wood, 110, "Neutral doctrine adds +10% villager harvest");

  wolf.alignment = -35;
  village.recalculateMaxMana(wolf);
  village.wood = 0;
  village.addWood(100);
  assert.equal(village.wood, 130, "Evil doctrine adds +30% wood harvest");

  wolf.syncCombatStats(village);
  const baseAtkEvil = wolf.atk;
  const baseSpdEvil = wolf.equipStats.atkSpeedMult;
  assert.ok(wolf.equipStats.lifestealPct >= 8, "Evil doctrine adds +8% lifestealPct");

  for (let i = 0; i < 8; i++) {
    wolf.onWolfKillEnemy({ x: 520, y: 500, alive: false }, { village, enemies: [] });
  }
  assert.equal(wolf.bloodlustStacks, 5, "Evil bloodlustStacks caps at 5");
  assert.ok(wolf.bloodlustTimer > 5.5, "bloodlustTimer refreshes to 6s on kill");
  assert.ok(wolf.atk > baseAtkEvil, `Evil bloodlust increases ATK (${wolf.atk} > ${baseAtkEvil})`);
  assert.ok(wolf.equipStats.atkSpeedMult > baseSpdEvil, "Evil bloodlust increases atkSpeedMult");

  // Good Festival Holy Shield (-25% damage to Altar, Building, Militia) & building auto-regen
  wolf.alignment = 40;
  village.recalculateMaxMana(wolf);
  village.festivalTimer = 20;
  const house = new Building({ type: "house", x: 580, y: 520, sprites: {}, built: true, level: 1 });
  house.hp = Math.round(house.maxHp * 0.5);
  village.buildings.push(house);
  const hpBeforeRegen = house.hp;
  village.update(1.0, null, { creature: wolf, villagers: [], elapsed: 10 });
  assert.ok(house.hp > hpBeforeRegen, "Good doctrine auto-regenerates living built buildings");
  assert.equal(altar.festivalHolyShield, true, "Altar receives festivalHolyShield during Good festival");
  assert.equal(house.festivalHolyShield, true, "Building receives festivalHolyShield during Good festival");

  const altarBeforeHit = altar.hp;
  altar.takeDamage(100, null, null);
  assert.equal(altarBeforeHit - altar.hp, 75, "Altar takes 25% less damage under Good Festival Holy Shield");

  const mil = new MilitiaUnit({ x: 520, y: 500, sprites: {}, slotIndex: 0 });
  mil.maxHp = 400;
  mil.hp = 400;
  mil.takeDamage(100, null, null, 40, village);
  // Good alignment >= 20 gives 0.75x AND Good Festival Holy Shield gives another 0.75x => round(100 * 0.75 * 0.75) = 56
  assert.equal(400 - mil.hp, 56, "Militia receives -25% Festival Holy Shield stacked with Good shield");

  // 2) Wonder Relics slots (0 without Wonder / W10, 1 at W15, 2 at W20, 3 at W25) & unlock
  assert.ok(WONDER_RELICS && WONDER_RELICS.eternal_frost && WONDER_RELICS.ancient_forge && WONDER_RELICS.celestial_beacon);
  assert.equal(village.getUnlockedWonderRelicSlots(25), 0, "0 Wonder Relic slots without a built Wonder");

  const wonder = new Building({ type: "wonder", x: 640, y: 520, sprites: {}, built: true, level: 1 });
  village.buildings.push(wonder);
  assert.equal(village.getUnlockedWonderRelicSlots(10), 0, "Wave 10 => 0 slots");
  assert.equal(village.getUnlockedWonderRelicSlots(15), 1, "Wave 15 => 1 slot");
  assert.equal(village.getUnlockedWonderRelicSlots(20), 1, "Wave 20 => 1 slot");
  assert.equal(village.getUnlockedWonderRelicSlots(25), 2, "Wave 25 => 2 slots (max 2/3)");

  village.wood = 2000;
  village.stone = 2000;
  village.grain = 2000;
  const cost0 = village.getNextWonderRelicCost();
  assert.ok(cost0 && cost0.wood > 0 && cost0.stone > 0 && cost0.grain > 0, "First relic has valid resource cost");

  const unlockedFrost = village.unlockWonderRelic("eternal_frost", 15, null, null);
  assert.equal(unlockedFrost && unlockedFrost.ok, true, "unlockWonderRelic('eternal_frost', 15) succeeds");
  assert.equal(village.hasWonderRelic("eternal_frost"), true, "hasWonderRelic('eternal_frost') is true");
  assert.equal(village.wood, 2000 - cost0.wood, "Wood deducted accurately");
  assert.equal(village.stone, 2000 - cost0.stone, "Stone deducted accurately");
  assert.equal(village.grain, 2000 - cost0.grain, "Grain deducted accurately");

  // Cannot unlock 2nd relic at Wave 15 or Wave 20 (only 1 slot) or duplicate relic at Wave 25
  assert.equal(village.unlockWonderRelic("ancient_forge", 15, null, null).ok, false, "Blocked when slots full at Wave 15");
  assert.equal(village.unlockWonderRelic("ancient_forge", 20, null, null).ok, false, "Still 1 slot at Wave 20");
  assert.equal(village.unlockWonderRelic("eternal_frost", 25, null, null).ok, false, "Duplicate relic rejected");
  assert.equal(village.unlockWonderRelic("ancient_forge", 25, null, null).ok, true, "2nd relic unlocks at Wave 25");
  assert.equal(village.unlockWonderRelic("celestial_beacon", 30, null, null).ok, false, "3rd relic blocked by max 2/3 cap");

  // 3) Ancient Forge +20% salvage diamond bonus
  const eq = new EquipmentManager();
  const rareClaw = eq.createItem({ slot: "claw", rarity: "rare", element: "light" });
  const baseSalvage = eq.getSalvageValue(rareClaw);
  eq.setSalvageBonusMult(1.2);
  const boostedSalvage = eq.getSalvageValue(rareClaw);
  assert.equal(boostedSalvage, Math.round(baseSalvage * 1.2), "Ancient Forge boosts salvage value by +20%");

  // 4) Static guardrails for Celestial Beacon, UI, Save/Load, and v34 cache bump
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiHudSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const combatSrc = fs.readFileSync(path.resolve(process.cwd(), "js/combat.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(mainSrc.includes("celestial_beacon") && mainSrc.includes("wonderBeaconBeams"), "main.js implements Celestial Beacon attack & beams");
  assert.ok(mainSrc.includes("destructiveSpellCdMult"), "main.js applies Evil destructiveSpellCdMult to Lightning & Meteor");
  assert.ok(combatSrc.includes("eternal_frost"), "combat.js applies Eternal Frost movement & attack speed slow");
  assert.ok(uiHudSrc.includes("buWonderRelics") && uiHudSrc.includes("mindDoctrineBadge"), "ui_hud.js renders Wonder Relics & Doctrine badge");
  assert.ok(saveSrc.includes("wonderRelics"), "save_system.js saves & restores wonderRelics");
  assert.ok(htmlSrc.includes('id="buWonderRelics"') && htmlSrc.includes('id="mindDoctrineBadge"'), "index.html contains #buWonderRelics & #mindDoctrineBadge");
  assert.ok(/js\/creature\.js\?v=(2[6-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped creature.js to v=26+");
  assert.ok(/js\/village\.js\?v=(1[89]|[2-9]\d)/.test(htmlSrc), "index.html bumped village.js to v=18+");
  assert.ok(/js\/equipment\.js\?v=(20261216[b-z]|202612(1[7-9]|[23]\d)|202[7-9]\d+)/.test(htmlSrc), "index.html bumped equipment.js to v=20261216b+");
  assert.ok(/js\/combat\.js\?v=(2[2-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped combat.js to v=22+");
  assert.ok(/js\/save_system\.js\?v=([2-9]|\d{2,})/.test(htmlSrc), "index.html bumped save_system.js to v=2+");
  assert.ok(/js\/ui_hud\.js\?v=([3-9]|\d{2,})/.test(htmlSrc), "index.html bumped ui_hud.js to v=3+");
  assert.ok(/js\/main\.js\?v=(4[1-9]|[5-9]\d)/.test(htmlSrc), "index.html bumped main.js to v=41+");
  assert.ok(/bw2pixel-cache-v(3[4-9]|[4-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to bw2pixel-cache-v34+");
});

test("Elemental Spell Combos (Wet+Lightning & Holy Fervor), Endless Wave Modifiers (Wave 12+), and Safe 1x/1.5x/2x Speed", () => {
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Enemy, WaveManager, Creature, MilitiaUnit, WAVE_MODIFIERS } = sb.BW2;

  // 1) Wet + Lightning combo: +30% damage vs dry enemy
  const dryEnemy = new Enemy({ kind: "brute", x: 500, y: 500, sprites: {}, hpScale: 4 });
  const wetEnemy = new Enemy({ kind: "brute", x: 520, y: 500, sprites: {}, hpScale: 4 });
  dryEnemy.maxHp = 1000;
  dryEnemy.hp = 1000;
  wetEnemy.maxHp = 1000;
  wetEnemy.hp = 1000;
  wetEnemy.wetTimer = 5.0;

  dryEnemy.takeDamage(100, { source: "lightning", isLightning: true });
  wetEnemy.takeDamage(100, { source: "lightning", isLightning: true });
  const dryDmg = 1000 - dryEnemy.hp;
  const wetDmg = 1000 - wetEnemy.hp;
  assert.equal(dryDmg, 100, "Dry enemy takes baseline 100 Lightning damage");
  assert.equal(wetDmg, 130, "Wet enemy takes +30% (130) Lightning damage");

  // 2) Wave Modifier: iron_carapace (-25% physical / +25% spell & lightning)
  const armored = new Enemy({
    kind: "brute",
    x: 540,
    y: 500,
    sprites: {},
    waveModifierId: "iron_carapace",
  });
  armored.maxHp = 1000;
  armored.hp = 1000;
  armored.takeDamage(100, { source: "wolf" });
  assert.equal(1000 - armored.hp, 75, "iron_carapace reduces Wolf physical damage by 25%");

  const hpAfterPhys = armored.hp;
  armored.takeDamage(100, { source: "lightning", isLightning: true });
  assert.equal(hpAfterPhys - armored.hp, 125, "iron_carapace increases Lightning/spell damage by +25%");

  // 3) WaveManager Wave Modifiers: null before Wave 12, non-null & non-repeating at Wave 12+
  assert.ok(
    WAVE_MODIFIERS &&
      WAVE_MODIFIERS.swift_tide &&
      WAVE_MODIFIERS.iron_carapace &&
      WAVE_MODIFIERS.dark_skies &&
      WAVE_MODIFIERS.blood_frenzy,
    "BW2.WAVE_MODIFIERS exports all 4 Endless modifiers"
  );
  const island = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
    getBeachSpots: () => [
      { id: "south", name: "Bãi Nam", spawnX: 1440, spawnY: 1300, inlandX: 1440, inlandY: 1180 },
      { id: "east", name: "Bãi Đông", spawnX: 2200, spawnY: 864, inlandX: 2050, inlandY: 864 },
    ],
  };
  const wm = new WaveManager(island, {});
  wm.waveNumber = 10;
  wm.spawnWaveEnemies(null, null, null);
  assert.equal(wm.activeModifier, null, "Wave 10 has no activeModifier (null)");

  wm.waveNumber = 12;
  wm.enemies = [];
  wm.spawnWaveEnemies(null, null, null);
  assert.ok(wm.activeModifier && WAVE_MODIFIERS[wm.activeModifier.id], "Wave 12 activates a valid Endless modifier");
  const mod12Id = wm.activeModifier.id;
  assert.ok(
    wm.enemies.every((e) => e.waveModifierId === mod12Id),
    "Wave 12 enemies inherit activeModifier id"
  );

  wm.waveNumber = 13;
  wm.enemies = [];
  wm.spawnWaveEnemies(null, null, null);
  assert.ok(wm.activeModifier && WAVE_MODIFIERS[wm.activeModifier.id], "Wave 13 activates a valid Endless modifier");
  assert.notEqual(wm.activeModifier.id, mod12Id, "Consecutive Endless waves do not repeat the same modifier");

  // 4) Creature & MilitiaUnit Holy Fervor (stun immunity & timer decay)
  const wolf = new Creature(500, 500);
  wolf.stunnedTimer = 3.0;
  assert.equal(wolf.isStunned(), true, "Wolf is stunned when stunnedTimer > 0 without Holy Fervor");
  wolf.holyFervorTimer = 6.0;
  assert.equal(wolf.isStunned(), false, "Wolf with holyFervorTimer > 0 is immune to stun (isStunned() === false)");

  const mil = new MilitiaUnit({ x: 520, y: 500, sprites: {}, slotIndex: 0 });
  mil.holyFervorTimer = 6.0;
  assert.equal(mil.holyFervorTimer, 6.0, "MilitiaUnit tracks holyFervorTimer");

  // 5) Static guardrails for Safe 1x/1.5x/2x Speed, HUD integration, and v35 cache bump
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiHudSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(mainSrc.includes("cycleGameSpeed") && mainSrc.includes("this.gameSpeed"), "main.js implements cycleGameSpeed & gameSpeed");
  assert.ok(mainSrc.includes("bossCastState") && mainSrc.includes("stepDt"), "main.js sub-steps physics and auto-slows to 1x on bossCastState");
  assert.ok(mainSrc.includes("HÀO QUANG +20% TỐC ĐÁNH!"), "castShield grants Holy Fervor floating text");
  assert.equal(uiHudSrc.includes("combatTacticsText"), false, "Dead combatTacticsText removed from ui_hud.js");
  assert.ok(htmlSrc.includes('id="btnGameSpeed"'), "index.html includes #btnGameSpeed top bar toggle");
  assert.ok(cssSrc.includes("#btnGameSpeed.is-active"), "style.css styles #btnGameSpeed.is-active");
  assert.ok(/style\.css\?v=(2[3-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped style.css to v=23+");
  assert.ok(/js\/combat\.js\?v=(2[3-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped combat.js to v=23+");
  assert.ok(/js\/creature\.js\?v=(2[7-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped creature.js to v=27+");
  assert.ok(/js\/ui_hud\.js\?v=([4-9]|\d{2,})/.test(htmlSrc), "index.html bumped ui_hud.js to v=4+");
  assert.ok(/js\/main\.js\?v=(4[2-9]|[5-9]\d)/.test(htmlSrc), "index.html bumped main.js to v=42+");
  assert.ok(/bw2pixel-cache-v(3[5-9]|[4-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to bw2pixel-cache-v35+");
});

test("ProtonLightningFX mobile caps, maxArcs ring cap, Good/Evil evolution colors, and 2-pass render batching", () => {
  const sb = loadBrowserScripts(["libs/proton.min.js", "js/proton_lightning.js"]);
  const { ProtonLightningFX } = sb.BW2ProtonLightning;

  // 1) Mobile vs Desktop caps
  const mobileFx = new ProtonLightningFX({ isMobile: true });
  assert.equal(mobileFx.maxParticles, 160, "Mobile maxParticles === 160");
  assert.equal(mobileFx.maxArcs, 16, "Mobile maxArcs === 16");
  assert.equal(mobileFx.maxLinks, 6, "Mobile maxLinks === 6");

  const desktopFx = new ProtonLightningFX({ isMobile: false });
  assert.equal(desktopFx.maxParticles, 320, "Desktop maxParticles === 320");
  assert.equal(desktopFx.maxArcs, 28, "Desktop maxArcs === 28");
  assert.equal(desktopFx.maxLinks, 14, "Desktop maxLinks === 14");

  // 2) Calling emitChainArc 30 times never exceeds fx.maxArcs
  for (let i = 0; i < 30; i++) {
    mobileFx.emitChainArc(100 + i, 100, 220 + i, 160);
    assert.ok(mobileFx.arcs.length <= mobileFx.maxArcs, `Arc count ${mobileFx.arcs.length} <= maxArcs ${mobileFx.maxArcs}`);
  }
  assert.equal(mobileFx.arcs.length, 16, "Mobile arcs capped cleanly at 16 after 30 emitChainArc calls");

  // 3) Good vs Evil evolution burst uses dedicated emitter & outline color
  desktopFx.clear();
  desktopFx.emitEvolutionBurst(400, 300, { isEvil: true });
  desktopFx.update(0.016);
  assert.ok(desktopFx.emitters.evolutionEvil, "evolutionEvil emitter exists");
  assert.equal(desktopFx.emitters.evolutionEvil._outlineColor, "#b82810", "evolutionEvil uses red-orange outline");
  assert.ok(
    desktopFx.emitters.evolutionEvil.particles.length > 0,
    "emitEvolutionBurst({ isEvil: true }) emits from evolutionEvil"
  );
  assert.equal(
    desktopFx.emitters.evolution.particles.length,
    0,
    "emitEvolutionBurst({ isEvil: true }) does not mix blue evolution particles"
  );

  // 4) 2-Pass render switches globalCompositeOperation at most 2 times with both arcs and particles active
  desktopFx.emitStrike(300, 260);
  desktopFx.emitChainArc(200, 200, 360, 280);
  desktopFx.update(0.016);
  assert.ok(desktopFx.arcs.length > 0 && desktopFx.getActiveParticleCount() > 0, "Both arcs and particles are active");

  const compOps = [];
  let _compOp = "source-over";
  const strokeStylesPass1 = [];
  const mockCtx = {
    get globalCompositeOperation() {
      return _compOp;
    },
    set globalCompositeOperation(val) {
      _compOp = val;
      compOps.push(val);
    },
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    strokeStyle: "",
    fillStyle: "",
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() {
      if (_compOp === "source-over") strokeStylesPass1.push(this.strokeStyle);
    },
    fill() {},
  };

  desktopFx.render(mockCtx);
  assert.ok(compOps.length <= 2, `globalCompositeOperation switched ${compOps.length} times (expected <= 2)`);
  assert.deepEqual(compOps, ["source-over", "lighter"], "2-pass render executes source-over once then lighter once");
  assert.ok(strokeStylesPass1.includes("#b82810"), "Pass 1 uses evolutionEvil #b82810 outline color");
  assert.ok(strokeStylesPass1.includes("#1290e8"), "Pass 1 uses lightning #1290e8 outline color");

  // 5) Zero-GC buffer pooling & Superconduct 3-arc violet outline verification
  const sparksPoolRef = desktopFx._sparks;
  const orbsPoolRef = desktopFx._orbs;
  desktopFx.clear();
  desktopFx.emitStrike(320, 260, { isSuperconduct: true });
  desktopFx.update(0.016);
  assert.equal(desktopFx.arcs.length, 3, "Superconduct emitStrike spawns 3 ground micro-arcs");
  strokeStylesPass1.length = 0;
  compOps.length = 0;
  desktopFx.render(mockCtx);
  assert.strictEqual(desktopFx._sparks, sparksPoolRef, "render() reuses _sparks pool array (zero-GC)");
  assert.strictEqual(desktopFx._orbs, orbsPoolRef, "render() reuses _orbs pool array (zero-GC)");
  assert.ok(strokeStylesPass1.includes("#5b2ee8"), "Superconduct arcs use indigo-violet #5b2ee8 contrast outline");
  assert.deepEqual(compOps, ["source-over", "lighter"], "Superconduct render maintains 2-pass batching");

  // 6) Static cache bump verification
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/js\/proton_lightning\.js\?v=20261217[b-z]/.test(htmlSrc), "index.html bumped proton_lightning.js to v=20261217b+");
  assert.ok(/js\/main\.js\?v=(4[3-9]|[5-9]\d)/.test(htmlSrc), "index.html bumped main.js to v=43+");
  assert.ok(/bw2pixel-cache-v(3[7-9]|[4-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to bw2pixel-cache-v37+");
});

test("60) Sổ Tay Thần Chủ (?) modal pause/resume & 5-step TutorialManager state machine", () => {
  const tutSrc = fs.readFileSync(path.resolve(process.cwd(), "js/tutorial.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");

  // 1) Verify Handbook modal HTML & 4 <details> sections
  assert.ok(htmlSrc.includes('id="btnHandbook"'), "index.html includes ? Handbook button");
  assert.ok(htmlSrc.includes('id="handbookModal"'), "index.html includes #handbookModal");
  assert.ok(htmlSrc.includes('id="btnRestartTutorial"'), "index.html includes #btnRestartTutorial");
  assert.ok(htmlSrc.includes("Chu kỳ 4 Mùa (Xuân – Hạ – Thu – Đông)"), "Handbook contains Section 1");
  assert.ok(htmlSrc.includes("Đánh bắt biển &amp; Kraken"), "Handbook contains Section 2");
  assert.ok(htmlSrc.includes("Đấu Sói (Mỏ Đá)"), "Handbook contains Section 3");
  assert.ok(htmlSrc.includes("Đức Tin, Vòng Ảnh Hưởng &amp; Dạy Sói"), "Handbook contains Section 4 (Godgame Faith/Influence/Creature)");
  assert.ok(mainSrc.includes("this.handbookOpen"), "main.js wires handbookOpen pause flag");
  assert.ok(mainSrc.includes("openHandbookModal()"), "main.js defines openHandbookModal()");
  assert.ok(mainSrc.includes("closeHandbookModal()"), "main.js defines closeHandbookModal()");

  // 2) Execute TutorialManager in isolated VM sandbox
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  let pendingTimer = null;
  let clearedCount = 0;
  const sandbox = {
    window: {},
    setTimeout: (fn, ms) => {
      pendingTimer = { fn, ms };
      return pendingTimer;
    },
    clearTimeout: (id) => {
      if (id && id === pendingTimer) {
        pendingTimer = null;
        clearedCount += 1;
      }
    },
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(tutSrc, sandbox);
  const TutorialManager = sandbox.window.BW2.TutorialManager;
  assert.equal(typeof TutorialManager, "function", "BW2.TutorialManager exported");

  let petitionSpawned = 0;
  const mockGame = {
    sessionState: "PLAYING",
    activePetition: null,
    elapsed: 1.5,
    creature: { x: 400, y: 300, drawWidth: 96, drawHeight: 96 },
    spawnVillagerPetition: () => {
      petitionSpawned += 1;
      mockGame.activePetition = { kind: "cheer" };
    },
    syncHUD: () => {},
    syncGuideUI: () => {},
  };

  const tm = new TutorialManager(mockGame, { storage: mockStorage, document: null });
  assert.equal(tm.isDone(), false, "Fresh player has bw2_tutorial_done unset");
  assert.equal(tm.startIfFirstTime(), true, "startIfFirstTime() starts at Step 0");
  assert.equal(tm.getStep(), 0);
  assert.ok(pendingTimer && pendingTimer.ms === 15000, "15s fail-safe timer scheduled on Step 1");

  // Wrong event does not advance
  assert.equal(tm.notify("building_placed"), false);
  assert.equal(tm.getStep(), 0);

  // Step 1 -> Step 2 -> Step 3 -> Step 4 -> Step 5 -> Complete
  assert.equal(tm.notify("resource_deposited"), true);
  assert.equal(tm.getStep(), 1);
  assert.equal(tm.notify("building_placed"), true);
  assert.equal(tm.getStep(), 2);

  // Step 3 Canvas highlight draws rings around Wolf
  let arcCalls = 0;
  const mockCtx = {
    save() {},
    restore() {},
    beginPath() {},
    arc() {
      arcCalls += 1;
    },
    setLineDash() {},
    stroke() {},
  };
  tm.renderCanvasHighlight(mockCtx, mockGame);
  assert.equal(arcCalls, 2, "Step 3 renders pulsing double ring around Wolf on Canvas");

  assert.equal(tm.notify("wolf_interacted"), true);
  assert.equal(tm.getStep(), 3);
  assert.equal(petitionSpawned, 1, "Entering Step 4 spawns a villager petition when none active");

  assert.equal(tm.notify("petition_opened"), true);
  assert.equal(tm.getStep(), 4);
  assert.equal(pendingTimer, null, "Step 5 clears fail-safe timer");

  assert.equal(tm.notify("tutorial_finish"), true);
  assert.equal(tm.isActive(), false);
  assert.equal(store.get("bw2_tutorial_done"), "true", "Completing Step 5 persists bw2_tutorial_done='true'");

  // Restart clears flag and starts back at Step 0
  assert.equal(tm.restart(), true);
  assert.equal(tm.getStep(), 0);
  assert.equal(store.has("bw2_tutorial_done"), false, "restart() removes bw2_tutorial_done");

  // Skip clears timer and marks done
  tm.skip();
  assert.equal(tm.isActive(), false);
  assert.equal(pendingTimer, null, "skip() clears active fail-safe timer");
  assert.ok(clearedCount >= 4, "clearTimeout called cleanly on step transitions & skip");
  assert.equal(store.get("bw2_tutorial_done"), "true", "skip() persists bw2_tutorial_done='true'");
});

test("61) ProtonLightningFX 3 physics bursts (meteorBurst, krakenSplash, festivalFirework), mobile cap, and 2-pass render", () => {
  const sb = loadBrowserScripts(["libs/proton.min.js", "js/proton_lightning.js"]);
  const { ProtonLightningFX } = sb.BW2ProtonLightning;

  // 1. Desktop instance has all 3 new emitters & metadata feeding existing 2-pass render
  const fx = new ProtonLightningFX({ isMobile: false });
  assert.equal(fx.enabled, true, "ProtonLightningFX enabled");
  assert.ok(fx.emitters.meteorBurst, "meteorBurst emitter registered");
  assert.ok(fx.emitters.krakenSplash, "krakenSplash emitter registered");
  assert.ok(fx.emitters.festivalFirework, "festivalFirework emitter registered");
  assert.equal(fx.emitters.meteorBurst._fxKind, "spark");
  assert.equal(fx.emitters.meteorBurst._outlineColor, "#7a1608");
  assert.equal(fx.emitters.krakenSplash._fxKind, "spark");
  assert.equal(fx.emitters.krakenSplash._outlineColor, "#0f5c78");
  assert.equal(fx.emitters.festivalFirework._fxKind, "orb");

  assert.equal(fx.emitMeteorBurst(400, 320), true, "emitMeteorBurst emits cleanly");
  assert.equal(fx.emitKrakenSplash(640, 580), true, "emitKrakenSplash emits cleanly");
  assert.equal(fx.emitFestivalFirework(720, 360), true, "emitFestivalFirework emits cleanly");
  fx.update(0.016);
  assert.ok(fx.getActiveParticleCount() > 0, "3 bursts spawned active Proton particles");

  // 2. Verify 2-pass render batches with at most 2 globalCompositeOperation switches and zero errors
  const ops = [];
  let strokeCalls = 0;
  let fillCalls = 0;
  let currentOp = "source-over";
  const mockCtx = {
    get globalCompositeOperation() {
      return currentOp;
    },
    set globalCompositeOperation(v) {
      currentOp = v;
      ops.push(v);
    },
    globalAlpha: 1,
    strokeStyle: "#fff",
    fillStyle: "#fff",
    lineWidth: 1,
    lineCap: "round",
    lineJoin: "round",
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() {
      strokeCalls += 1;
    },
    fill() {
      fillCalls += 1;
    },
  };
  assert.doesNotThrow(() => fx.render(mockCtx), "2-pass render handles all 3 new bursts cleanly");
  assert.ok(ops.length <= 2, `2-pass render switches composite op at most twice (got ${ops.length})`);
  assert.ok(strokeCalls > 0 && fillCalls > 0, "renders both spark streaks and orb fireworks");

  // 3. Mobile cap respected: spamming bursts stops emitting once maxParticles + allowance reached
  const mobileFx = new ProtonLightningFX({ isMobile: true, maxParticles: 24 });
  for (let i = 0; i < 6; i++) {
    mobileFx.emitMeteorBurst(100 + i * 5, 100);
    mobileFx.emitKrakenSplash(200 + i * 5, 200);
    mobileFx.emitFestivalFirework(300 + i * 5, 300);
    mobileFx.update(0.016);
  }
  const blocked =
    !mobileFx.emitMeteorBurst(100, 100) &&
    !mobileFx.emitKrakenSplash(200, 200) &&
    !mobileFx.emitFestivalFirework(300, 300);
  assert.equal(blocked, true, "All 3 burst methods respect mobile maxParticles cap");

  // 4. Static wiring & cache bump checks
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const combatSrc = fs.readFileSync(path.resolve(process.cwd(), "js/combat.js"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(mainSrc.includes("emitMeteorBurst(x, y)"), "castMeteor triggers emitMeteorBurst");
  assert.ok(mainSrc.includes("emitFestivalFirework(this.altar.x, this.altar.y - 68)"), "Festival triggers emitFestivalFirework");
  assert.ok(combatSrc.includes("emitKrakenSplash(this.shoreX, this.shoreY)"), "Kraken slam triggers emitKrakenSplash");
  assert.ok(combatSrc.includes("emitKrakenSplash(this.waterX, this.waterY)"), "Kraken rise triggers emitKrakenSplash");
  assert.ok(/js\/proton_lightning\.js\?v=20261217[c-z]/.test(htmlSrc), "index.html bumped proton_lightning.js");
  assert.ok(/bw2pixel-cache-v(4[3-9]|[5-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to v43+");
});

test("62) Wolf locomotion grace, single afterimage decay with real sprite frames, and Endless Might % MaxHP armor-piercing shred", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js", "js/blessings.js", "js/village.js", "js/combat.js", "js/creature.js"]);
  const { Creature } = sb.BW2;

  // 1. getApexBonuses() computes endlessHpShredPct (0.18%/lv, capped at 4.5%)
  const wolf = new Creature(600, 420);
  wolf.growth = 100;
  wolf.endlessUpgrades = { armor: 0, might: 10 };
  assert.equal(wolf.getApexBonuses().endlessHpShredPct, 1.8, "endlessMight Lv.10 yields 1.8% MaxHP shred");
  wolf.endlessUpgrades.might = 30;
  assert.equal(wolf.getApexBonuses().endlessHpShredPct, 4.5, "endlessMight Lv.30 clamps shred at 4.5%");

  // 2. Melee strike vs 200,000 HP Boss deals significantly higher damage with endlessMight=20 (+3.6% / 2 = +3,600 shred)
  const makeBoss = () => {
    let taken = 0;
    return {
      kind: "boss",
      alive: true,
      isHeld: false,
      isAirborne: false,
      x: 636,
      y: 420,
      hp: 200000,
      maxHp: 200000,
      takeDamage(amt) {
        taken += amt;
        this.hp = Math.max(0, this.hp - amt);
        return this.hp <= 0;
      },
      getTaken() {
        return taken;
      },
    };
  };

  const w0 = new Creature(600, 420);
  w0.growth = 100;
  w0.atk = 1000;
  w0.creativity = 0;
  w0.equipStats = { critChance: 0 };
  w0.endlessUpgrades = { armor: 0, might: 0 };
  const boss0 = makeBoss();
  w0.pendingStrike = { kind: "combat", timer: 0.01, target: boss0, reach: 90, isHeavySlam: false };
  w0.resolvePendingStrike({ enemies: [boss0], village: null, particles: null, sfx: null, island: null });

  const w20 = new Creature(600, 420);
  w20.growth = 100;
  w20.atk = 1000;
  w20.creativity = 0;
  w20.equipStats = { critChance: 0 };
  w20.endlessUpgrades = { armor: 0, might: 20 };
  const boss20 = makeBoss();
  w20.pendingStrike = { kind: "combat", timer: 0.01, target: boss20, reach: 90, isHeavySlam: false };
  w20.resolvePendingStrike({ enemies: [boss20], village: null, particles: null, sfx: null, island: null });

  assert.equal(boss20.getTaken() - boss0.getTaken(), 3600, "endlessMight=20 adds exact 1.8% (3,600) Boss MaxHP shred");

  // 3. afterimages decays by exactly 1 * dt per update(dt) (duplicate decay loop removed)
  const wDecay = new Creature(600, 420);
  wDecay.afterimages = [{ x: 580, y: 420, facing: 1, drawHeight: 112, biped: false, isEvil: false, life: 0.26, maxLife: 0.26, sprite: null }];
  wDecay._afterimageCd = 1.0;
  const fakeIsland = { centerX: 600, centerY: 420, isOnLand: () => true, getZoneAt: () => "town", getIslandField: () => 0.3 };
  const fakeVillage = {
    grain: 50,
    wood: 50,
    stone: 50,
    mana: 50,
    buildings: [],
    seasonId: "spring",
    getBonuses: () => ({}),
    getWonderRelicBonuses: () => ({}),
  };
  wDecay.update(0.05, { island: fakeIsland, village: fakeVillage, resources: [], villagers: [], enemies: [] });
  assert.ok(
    Math.abs(wDecay.afterimages[0].life - 0.21) < 1e-6,
    `afterimages.life decayed by exactly 1*dt (got ${wDecay.afterimages[0].life})`
  );

  // 4. Static cache & UI guardrails
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.equal(htmlSrc.includes('id="btnEndlessMight"'), false, "Dead btnEndlessMight removed from index.html");
  assert.ok(/js\/creature\.js\?v=(29|[3-9]\d)/.test(htmlSrc), "index.html bumped creature.js to v=29+");
  assert.ok(/bw2pixel-cache-v(4[4-9]|[5-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to v44+");
});

test("63) Endless Challenge Cards: 4 cards, pincer + 5-wave expiry, relentless_storm 45s cap, unique 3-card roll, and gameplay/UI/save hooks", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js", "js/blessings.js", "js/village.js", "js/combat.js", "js/creature.js"]);
  const { ENDLESS_CHALLENGES, WaveManager, Creature, TownAltar, VillageManager } = sb.BW2;

  // 1. BW2.ENDLESS_CHALLENGES contains all 4 required challenges
  assert.ok(ENDLESS_CHALLENGES && typeof ENDLESS_CHALLENGES === "object", "ENDLESS_CHALLENGES exported on BW2");
  for (const id of ["dual_tide", "ocean_bloodlust", "relentless_storm", "no_retreat"]) {
    assert.ok(ENDLESS_CHALLENGES[id], `ENDLESS_CHALLENGES includes ${id}`);
    assert.equal(ENDLESS_CHALLENGES[id].id, id);
  }
  assert.equal(Object.keys(ENDLESS_CHALLENGES).length, 4, "Exactly 4 Endless Challenges defined");

  // 2. waves.setChallenge("dual_tide", 5) forces isPincerWave(16) and odd waves, expires cleanly to null after 5 clears
  const island = { centerX: 600, centerY: 420, radiusX: 460, radiusY: 320, isOnLand: () => true, getZoneAt: () => "town", getIslandField: () => 0.3 };
  const waves = new WaveManager(island);
  waves.setChallenge("dual_tide", 5);
  assert.equal(waves.isPincerWave(15), true, "dual_tide forces pincer on odd wave 15");
  assert.equal(waves.isPincerWave(16), true, "dual_tide forces pincer on wave 16");
  assert.equal(waves.getActiveChallenge().id, "dual_tide");
  assert.equal(waves.challengeWavesLeft, 5);

  const altar = new TownAltar(600, 420, null);
  const village = new VillageManager(altar, null);
  const clearedChallenges = [];
  for (let i = 0; i < 5; i++) {
    waves.waveNumber = 16 + i;
    waves.state = "ACTIVE";
    waves.enemies = [];
    waves.update(0.05, {
      island,
      village,
      creature: null,
      villagers: [],
      militia: [],
      particles: null,
      sfx: null,
      onWaveCleared: (_w, info) => clearedChallenges.push(info && info.challenge ? info.challenge.id : null),
    });
  }
  assert.deepEqual(
    clearedChallenges,
    ["dual_tide", "dual_tide", "dual_tide", "dual_tide", "dual_tide"],
    "All 5 wave clears report dual_tide challenge in waveInfo"
  );
  assert.equal(waves.challengeWavesLeft, 0, "challengeWavesLeft reaches 0 after 5 clears");
  assert.equal(waves.activeChallengeId, null, "activeChallengeId resets to null after 5 clears");
  assert.equal(waves.getActiveChallenge(), null, "getActiveChallenge() returns null after expiry");
  assert.equal(waves.isPincerWave(15), false, "Odd wave returns to non-pincer once dual_tide expires");

  // 3. relentless_storm caps getNextWaveCountdown(20) at <= 45s
  waves.difficulty = "normal";
  assert.ok(
    waves.getNextWaveCountdown(20) >= 90 && waves.getNextWaveCountdown(20) <= 105,
    "Normal Endless countdown is 90-105s"
  );
  waves.setChallenge("relentless_storm", 5);
  assert.equal(waves.getNextWaveCountdown(20), 45, "relentless_storm caps getNextWaveCountdown(20) at 45s");

  // 4. rollChallengeChoices(3) always returns 3 unique cards
  for (let r = 0; r < 10; r++) {
    const rolled = waves.rollChallengeChoices(3);
    assert.equal(rolled.length, 3, "rollChallengeChoices(3) returns exactly 3 choices");
    const ids = new Set(rolled.map((c) => c.id));
    assert.equal(ids.size, 3, "All 3 rolled challenges are unique");
  }

  // 5. no_retreat boosts Wolf ATK (+25%) & atkSpeedMult (+30%), and pauses building auto-regen
  const wolf = new Creature(600, 420);
  wolf.growth = 100;
  wolf.alignment = 100;
  wolf._activeChallenge = null;
  wolf.syncCombatStats(village);
  const baseAtk = wolf.atk;
  const baseSpd = wolf.equipStats.atkSpeedMult;
  wolf._activeChallenge = ENDLESS_CHALLENGES.no_retreat;
  wolf.syncCombatStats(village);
  assert.ok(Math.abs(wolf.atk - Math.round(baseAtk * 1.25)) <= 2, "no_retreat boosts Wolf ATK by +25%");
  assert.ok(Math.abs(wolf.equipStats.atkSpeedMult - baseSpd * 1.3) < 1e-6, "no_retreat boosts Wolf atkSpeedMult by +30%");

  altar.hp = altar.maxHp * 0.5;
  const hpBefore = altar.hp;
  village._activeChallenge = ENDLESS_CHALLENGES.no_retreat;
  village.update(1.0, null, wolf, [], null);
  assert.equal(altar.hp, hpBefore, "no_retreat pauses building/Altar auto-regen");

  // 6. Static modal, cache bump & script version guardrails (Phương án A: #challengeDraftModal removed)
  const htmlSrc = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.equal(htmlSrc.includes('id="challengeDraftModal"'), false, "Dead #challengeDraftModal removed from index.html");
  assert.ok(/js\/combat\.js\?v=(2[8-9]|[3-9]\d)/.test(htmlSrc), "index.html bumped combat.js to v=28+");
  assert.ok(/js\/main\.js\?v=(4[8-9]|[5-9]\d)/.test(htmlSrc), "index.html bumped main.js to v=48+");
  assert.ok(/bw2pixel-cache-v(4[5-9]|[5-9]\d)/.test(swSrc), "sw.js bumped CACHE_NAME to v45+");
});

test("64) 10-Wave Milestone Bosses: wave mapping, Abyssal Leviathan ice shield 4x lightning shred, createEnchantedMythic(5), and legacy loadRecords()", () => {
  const sb = loadBrowserScripts(["js/entities.js", "js/equipment.js", "js/combat.js", "js/save_system.js"]);
  const { MILESTONE_BOSSES, getMilestoneBossForWave, Enemy, WaveManager, EquipmentManager, SaveSystemMixin } = sb.BW2;

  // 1. Wave mapping: 10 -> null, 20 -> dread_admiral, 30 -> abyssal_leviathan, 40 -> void_archmage, 50 -> dread_admiral
  assert.ok(MILESTONE_BOSSES && typeof MILESTONE_BOSSES === "object", "MILESTONE_BOSSES exported on BW2");
  assert.equal(getMilestoneBossForWave(10), null, "Wave 10 has no Milestone Boss");
  assert.equal(getMilestoneBossForWave(15), null, "Wave 15 has no Milestone Boss");
  assert.equal(getMilestoneBossForWave(20).id, "dread_admiral");
  assert.equal(getMilestoneBossForWave(30).id, "abyssal_leviathan");
  assert.equal(getMilestoneBossForWave(40).id, "void_archmage");
  assert.equal(getMilestoneBossForWave(50).id, "dread_admiral");
  assert.equal(getMilestoneBossForWave(60).id, "abyssal_leviathan");
  assert.equal(getMilestoneBossForWave(70).id, "void_archmage");

  const island = { centerX: 600, centerY: 420, radiusX: 460, radiusY: 320, isOnLand: () => true, getIslandField: () => 0.3 };
  const wm = new WaveManager(island);
  assert.equal(wm.getMilestoneBossForWave(10), null);
  assert.equal(wm.getMilestoneBossForWave(20).id, "dread_admiral");
  assert.equal(wm.getMilestoneBossForWave(30).id, "abyssal_leviathan");
  assert.equal(wm.getMilestoneBossForWave(40).id, "void_archmage");
  assert.equal(wm.getMilestoneBossForWave(50).id, "dread_admiral");

  // 2. abyssal_leviathan raises iceShieldHp > 0 below 60% HP; lightning deals 4x shield dmg vs physical wolf hit
  const leviathan = new Enemy({
    kind: "boss",
    milestoneBossId: "abyssal_leviathan",
    x: 600,
    y: 420,
    maxHp: 2000,
    atk: 60,
    sprites: wm.sprites,
    hasLanded: true,
  });
  assert.equal(leviathan.iceShieldHp, 0, "Ice shield starts inactive at 100% HP");
  // Drop HP below 60% (from 2000 to 1100 = 55%)
  leviathan.takeDamage(900, { source: "wolf" });
  assert.ok(leviathan.hp <= leviathan.maxHp * 0.6, "HP dropped below 60%");
  assert.ok(leviathan.iceShieldHp > 0, "Abyssal Leviathan activates iceShieldHp > 0 below 60% HP");
  assert.ok(leviathan.iceShieldTimer > 0, "Abyssal Leviathan sets iceShieldTimer > 0");

  // Make sure shield is large enough so neither hit breaks it, then compare wolf (0.5x) vs lightning (2.0x)
  leviathan.iceShieldHp = 1000;
  leviathan.iceShieldTimer = 8.0;
  const beforeWolf = leviathan.iceShieldHp;
  leviathan.takeDamage(100, { source: "wolf" });
  const wolfShieldDmg = beforeWolf - leviathan.iceShieldHp;

  const beforeLightning = leviathan.iceShieldHp;
  leviathan.takeDamage(100, { source: "lightning" });
  const lightningShieldDmg = beforeLightning - leviathan.iceShieldHp;

  assert.equal(wolfShieldDmg, 50, "Physical wolf hit deals 0.5x damage to ice shield");
  assert.equal(lightningShieldDmg, 200, "Lightning hit deals 2.0x damage to ice shield");
  assert.equal(lightningShieldDmg / wolfShieldDmg, 4, "Lightning shreds ice shield 4x faster than physical attacks");

  // 3. EquipmentManager.createEnchantedMythic(5) returns Mythic +5 with unlocked hiddenStat
  const eq = new EquipmentManager();
  const mythic5 = eq.createEnchantedMythic(5);
  assert.equal(mythic5.rarity, "mythic", "Item rarity must be mythic");
  assert.equal(mythic5.level, 5, "Item level must be 5");
  assert.ok(mythic5.hiddenStat !== null && typeof mythic5.hiddenStat === "object", "Mythic +5 must unlock hiddenStat");

  // 4. loadRecords() backward compatibility with legacy bw2_records_v1 JSON (without milestoneWaves/milestoneBadges)
  const store = {
    bw2_records_v1: JSON.stringify({
      bestWave: 18,
      totalKrakenDefeated: 3,
      totalEnemiesKilled: 240,
      duelsWon: 2,
      unlockedArchetypes: ["guardian", "tyrant"],
      clearedNightmare: true,
    }),
  };
  sb.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
  };
  const loaded = JSON.parse(JSON.stringify(SaveSystemMixin.loadRecords()));
  assert.equal(loaded.bestWave, 18);
  assert.equal(loaded.totalKrakenDefeated, 3);
  assert.equal(loaded.totalEnemiesKilled, 240);
  assert.equal(loaded.duelsWon, 2);
  assert.deepEqual(loaded.unlockedArchetypes, ["guardian", "tyrant"]);
  assert.equal(loaded.clearedNightmare, true);
  assert.deepEqual(loaded.milestoneWaves, [], "Legacy records default milestoneWaves to []");
  assert.deepEqual(loaded.milestoneBadges, [], "Legacy records default milestoneBadges to []");
});

test("HD-2D Visual Upgrade: 6 Hi-Bit enemy/boss sprites + procedural fallback + Ice Shield shatter VFX/hit-stop + quality toggle", () => {
  const sb = loadBrowserScripts(["js/assets.js", "js/entities.js", "js/combat.js"]);
  const { Enemy, ENEMY_ASSET_KEYS, ASSET_MANIFEST } = sb.BW2;

  // 1. All 6 Hi-Bit transparent enemy/boss PNGs exist on disk & are registered in ASSET_MANIFEST
  const expectedFiles = [
    ["enemy_raider", "assets/enemies/enemy_raider.png"],
    ["enemy_brute", "assets/enemies/enemy_brute.png"],
    ["enemy_boss", "assets/enemies/enemy_boss.png"],
    ["boss_dread_admiral", "assets/enemies/boss_dread_admiral.png"],
    ["boss_abyssal_leviathan", "assets/enemies/boss_abyssal_leviathan.png"],
    ["boss_void_archmage", "assets/enemies/boss_void_archmage.png"],
  ];
  for (const [key, relPath] of expectedFiles) {
    assert.ok(ASSET_MANIFEST && typeof ASSET_MANIFEST[key] === "string", `ASSET_MANIFEST includes ${key}`);
    assert.ok(fs.existsSync(path.resolve(process.cwd(), relPath)), `Sprite file exists on disk: ${relPath}`);
  }
  assert.equal(ENEMY_ASSET_KEYS.dread_admiral, "boss_dread_admiral");
  assert.equal(ENEMY_ASSET_KEYS.abyssal_leviathan, "boss_abyssal_leviathan");
  assert.equal(ENEMY_ASSET_KEYS.void_archmage, "boss_void_archmage");

  // 2. Enemy.getEnemyAssetKey & getRenderSprite use Hi-Bit sprite when loaded, fallback cleanly when missing
  const fallbackSprite = { canvas: { width: 32, height: 32 }, bbox: { x: 0, y: 0, w: 32, h: 32 } };
  const hiSprite = { canvas: { width: 256, height: 256 }, bbox: { x: 0, y: 0, w: 256, h: 256 } };
  const admiral = new Enemy({
    kind: "boss",
    milestoneBossId: "dread_admiral",
    x: 400,
    y: 400,
    sprites: { boss: fallbackSprite },
  });
  assert.equal(admiral.getEnemyAssetKey(), "boss_dread_admiral");
  assert.equal(
    admiral.getRenderSprite({ get: (k) => (k === "boss_dread_admiral" ? hiSprite : null) }),
    hiSprite,
    "Milestone Boss resolves bespoke Hi-Bit sprite when loaded"
  );
  assert.equal(
    admiral.getRenderSprite({ get: () => null }),
    fallbackSprite,
    "Milestone Boss gracefully falls back to procedural sprite when offline"
  );

  // 3. Ice Shield shatter invokes spawnIceShatter, frost ground decal, and micro hit-stop (<= 55ms)
  const levi = new Enemy({
    kind: "boss",
    milestoneBossId: "abyssal_leviathan",
    x: 500,
    y: 500,
    maxHp: 2000,
    sprites: { boss: fallbackSprite },
    hasLanded: true,
  });
  levi.iceShieldHp = 120;
  levi.iceShieldTimer = 6.0;
  let shatterCalls = 0;
  let frostDecalCalls = 0;
  let hitStopSec = 0;
  const mockParticles = {
    spawn() {},
    spawnBurst() {},
    spawnRing() {},
    spawnText() {},
    spawnIceShatter() {
      shatterCalls++;
    },
    spawnGroundDecal(_x, _y, opts) {
      if (opts && opts.kind === "frost") frostDecalCalls++;
    },
  };
  levi.takeDamage(100, {
    source: "lightning",
    particles: mockParticles,
    onHitStop: (sec) => {
      hitStopSec = sec;
    },
  });
  assert.equal(levi.iceShieldHp, 0, "Lightning breaks remaining 120 Ice Shield");
  assert.equal(shatterCalls, 1, "Ice Shield break triggers spawnIceShatter VFX");
  assert.equal(frostDecalCalls, 1, "Ice Shield break leaves frost ground decal");
  assert.ok(hitStopSec > 0 && hitStopSec <= 0.055, `Micro hit-stop clamped <= 55ms (got ${hitStopSec})`);

  // 4. Settings UI toggle & SW cache version updated
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(html.includes('id="btnVisualQuality"'), "index.html exposes HD-2D visual quality toggle");
  assert.ok(/bw2pixel-cache-v(4[7-9]|[5-9]\d)/.test(sw), "sw.js cache version bumped to v47+");
});

test("66) Living Soul & Grey Dilemmas: hidden alignment, delayed echoes, Village Pulse, Wolf memories/quirks, 3-path doctrine balance, and 4-beat pacing", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/entities.js",
    "js/equipment.js",
    "js/blessings.js",
    "js/village.js",
    "js/creature.js",
  ]);
  const { GREY_DILEMMAS, SoulSystem, Creature, TownAltar, VillageManager } = sb.BW2;

  // 1. 18 Grey Dilemmas with 3 neutral choices and ZERO alignment spoiler labels
  assert.ok(GREY_DILEMMAS.length >= 18, "At least 18 grey-zone mythic dilemmas defined");
  for (const d of GREY_DILEMMAS) {
    for (const key of ["compassionate", "pragmatic", "ruthless"]) {
      const ch = d.choices[key];
      assert.ok(ch && ch.title && ch.tradeoff && ch.echo, `${d.id}.${key} defines title, tradeoff, and delayed echo`);
      assert.ok(
        !/\+\d*\s*(Thiện|Ác)/i.test(`${ch.title} ${ch.tradeoff}`),
        `${d.id}.${key} hides explicit +Thiện/+Ác spoiler labels`
      );
    }
  }

  // 2. Delayed Echo queue triggers cleanly at target wave
  const queue = [];
  const queued = SoulSystem.queueDelayedEcho(queue, "shipwreck", "pragmatic", 3);
  assert.ok(queued && queued.triggerWave === 4, "Pragmatic shipwreck echo scheduled for wave 4");
  assert.equal(SoulSystem.popDueDelayedEcho(queue, 3), null, "Echo does not fire before triggerWave");
  const due = SoulSystem.popDueDelayedEcho(queue, 4);
  assert.ok(due && due.id === "echo_shipwreck_pragmatic", "Echo pops on wave 4");
  assert.equal(queue.length, 0, "Popped echo removed from queue");

  // 3. Village Pulse (Devotion vs Dread) + Festival soothing + Evil dread amplification
  const altar = new TownAltar(600, 420, null);
  const village = new VillageManager(altar, null);
  const wolf = new Creature(600, 420);
  wolf.alignment = -40;
  const evilDoc = wolf.getAlignmentDoctrine();
  assert.equal(evilDoc.id, "evil");
  assert.ok(evilDoc.dreadRiskMult > 1.2, "Evil doctrine amplifies Dread buildup");
  assert.ok(evilDoc.manaRegenMult < 1.0, "Evil doctrine trades slightly tighter passive mana");

  wolf.alignment = 0;
  const neuDoc = wolf.getAlignmentDoctrine();
  assert.equal(neuDoc.id, "neutral");
  assert.equal(neuDoc.pragmaticTradeBonusPct, 15, "Pragmatic Neutral gets +15% pragmatic trade bonus");
  assert.equal(neuDoc.echoPenaltyMult, 0.75, "Pragmatic Neutral mitigates 25% of negative delayed echoes");

  village.villagePulse = { devotion: 35, dread: 68 };
  const dreadState = village.getPulseState();
  assert.equal(dreadState.moodId, "dreadful", "Dread >= 65 triggers dreadful state");
  assert.ok(dreadState.workRateMult < 0.9, "High Dread slows panicked villagers without Festival");
  village.festivalTimer = 12;
  const calmedState = village.getPulseState();
  assert.equal(calmedState.workRateMult, 1.0, "Active Festival temporarily calms Dread slowdown");

  village.festivalTimer = 0;
  village.villagePulse = { devotion: 75, dread: 12 };
  const devotedState = village.getPulseState();
  assert.equal(devotedState.moodId, "devoted");
  assert.ok(devotedState.workRateMult > 1.05 && devotedState.faithRateMult > 1.1, "Devoted village boosts labor & faith");

  // 4. Wolf Living Memories, Observed Acts & Quirks
  const gentleWolf = new Creature(600, 420);
  gentleWolf.alignment = 25;
  gentleWolf.onPet(null, null, { wave: 2 });
  gentleWolf.onPet(null, null, { wave: 3 });
  gentleWolf.observeGodHand("nurture");
  assert.ok(gentleWolf.wolfMemories.length >= 1, "onPet records living Wolf memory");
  assert.equal(gentleWolf.getLivingQuirk().id, "gentle_guardian", "Repeated petting/nurture shapes gentle_guardian quirk");

  const fierceWolf = new Creature(600, 420);
  fierceWolf.alignment = -30;
  fierceWolf.onSlap(10, 0, null, null, null, { wave: 4 });
  fierceWolf.onSlap(10, 0, null, null, null, { wave: 5 });
  fierceWolf.observeGodHand("wrath");
  assert.equal(fierceWolf.getLivingQuirk().id, "iron_hunter", "Repeated slapping/wrath shapes iron_hunter quirk");

  // 5. 4-Beat Pacing helper
  assert.equal(SoulSystem.getPacingPhase({ waveActive: true }), "combat");
  assert.equal(SoulSystem.getPacingPhase({ waveActive: false, waveCountdown: 6 }), "tension_warning");
  assert.equal(SoulSystem.getPacingPhase({ waveActive: false, waveCountdown: 30, postWaveSafeTimer: 16 }), "aftermath");
  assert.equal(SoulSystem.getPacingPhase({ waveActive: false, waveCountdown: 30, postWaveSafeTimer: 4 }), "living_calm");

  // 6. Static HTML/CSS/SW guardrails
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(html.includes("js/soul_system.js"), "index.html loads js/soul_system.js");
  assert.ok(html.includes('id="btnMoralGrey"') && html.includes('id="hudPulseLabel"'), "index.html contains 3rd neutral choice and HUD pulse readout");
  assert.ok(html.includes('id="mindQuirkBadge"') && html.includes('id="mindMemoryList"'), "index.html contains Wolf quirk & memory UI");
  assert.ok(!html.includes("moral-good") && !html.includes("moral-evil"), "index.html removes color-coded moral-good/moral-evil spoiler classes");
  assert.ok(/bw2pixel-cache-v(4[8-9]|[5-9]\d)/.test(sw), "sw.js bumped to v48+");
});

test("Unified Hi-Bit Monster Roster: all 14 enemy/boss/rival PNGs registered, valid RGBA files, fallback-safe, and proportional heights", () => {
  const sb = loadBrowserScripts(["js/assets.js", "js/entities.js", "js/combat.js"]);
  const { Enemy, ENEMY_ASSET_KEYS, ASSET_MANIFEST } = sb.BW2;

  const fullRoster = [
    ["raider", "enemy_raider", "assets/enemies/enemy_raider.png"],
    ["brute", "enemy_brute", "assets/enemies/enemy_brute.png"],
    ["devourer", "enemy_devourer", "assets/enemies/enemy_devourer.png"],
    ["harpy_raider", "enemy_harpy_raider", "assets/enemies/enemy_harpy_raider.png"],
    ["pirate_shaman", "enemy_pirate_shaman", "assets/enemies/enemy_pirate_shaman.png"],
    ["boss", "enemy_boss", "assets/enemies/enemy_boss.png"],
    ["dread_admiral", "boss_dread_admiral", "assets/enemies/boss_dread_admiral.png"],
    ["abyssal_leviathan", "boss_abyssal_leviathan", "assets/enemies/boss_abyssal_leviathan.png"],
    ["void_archmage", "boss_void_archmage", "assets/enemies/boss_void_archmage.png"],
    ["rival_tiger", "rival_tiger", "assets/enemies/rival_tiger.png"],
    ["rival_bear", "rival_bear", "assets/enemies/rival_bear.png"],
    ["rival_storm_hawk", "rival_storm_hawk", "assets/enemies/rival_storm_hawk.png"],
    ["rival_stone_turtle", "rival_stone_turtle", "assets/enemies/rival_stone_turtle.png"],
    ["rival_crimson_boar", "rival_crimson_boar", "assets/enemies/rival_crimson_boar.png"],
  ];

  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const fallbackSprite = { canvas: { width: 32, height: 32 }, bbox: { x: 0, y: 0, w: 32, h: 32 } };
  const mockHiSprite = { canvas: { width: 200, height: 200 }, bbox: { x: 0, y: 0, w: 200, h: 200 } };

  for (const [kindOrBoss, assetKey, relPath] of fullRoster) {
    assert.equal(ENEMY_ASSET_KEYS[kindOrBoss], assetKey, `ENEMY_ASSET_KEYS maps ${kindOrBoss} -> ${assetKey}`);
    assert.ok(
      typeof ASSET_MANIFEST[assetKey] === "string" && ASSET_MANIFEST[assetKey].startsWith(relPath),
      `ASSET_MANIFEST registers ${assetKey} at ${relPath}`
    );
    const absPath = path.resolve(process.cwd(), relPath);
    assert.ok(fs.existsSync(absPath), `PNG exists on disk: ${relPath}`);
    const bytes = fs.readFileSync(absPath);
    assert.ok(bytes.length > 5000, `PNG is non-empty artwork: ${relPath}`);
    assert.ok(bytes.subarray(0, 8).equals(PNG_SIG), `File has valid PNG signature: ${relPath}`);

    const isMilestone = kindOrBoss === "dread_admiral" || kindOrBoss === "abyssal_leviathan" || kindOrBoss === "void_archmage";
    const enemy = new Enemy({
      kind: isMilestone ? "boss" : kindOrBoss,
      milestoneBossId: isMilestone ? kindOrBoss : null,
      x: 420,
      y: 420,
      sprites: { [isMilestone ? "boss" : kindOrBoss]: fallbackSprite },
    });
    assert.equal(enemy.getEnemyAssetKey(), assetKey, `Enemy(${kindOrBoss}).getEnemyAssetKey() === ${assetKey}`);
    assert.equal(
      enemy.getRenderSprite({ get: (k) => (k === assetKey ? mockHiSprite : null) }),
      mockHiSprite,
      `Enemy(${kindOrBoss}) uses Hi-Bit sprite when loaded`
    );
    assert.equal(
      enemy.getRenderSprite({ get: () => null }),
      fallbackSprite,
      `Enemy(${kindOrBoss}) falls back cleanly when asset unavailable`
    );
  }

  // Harmonized proportional drawHeight hierarchy across monster tiers
  const mk = (kind) => new Enemy({ kind, x: 400, y: 400, sprites: { [kind]: fallbackSprite } });
  assert.ok(mk("raider").drawHeight >= 30, "Raider height boosted for Hi-Bit legibility");
  assert.ok(mk("raider").drawHeight < mk("pirate_shaman").drawHeight, "Shaman taller than Raider");
  assert.ok(mk("pirate_shaman").drawHeight <= mk("devourer").drawHeight, "Devourer >= Shaman");
  assert.ok(mk("devourer").drawHeight < mk("harpy_raider").drawHeight, "Harpy wings taller than Devourer");
  assert.ok(mk("harpy_raider").drawHeight < mk("brute").drawHeight, "Brute towers over regular raiders");
  assert.ok(mk("brute").drawHeight * 2.5 < mk("rival_shadow_wolf").drawHeight, "Rival Beasts tower over regular enemies");
  assert.ok(mk("rival_shadow_wolf").drawHeight <= mk("rival_tiger").drawHeight, "Shadow Wolf harmonized with Rival Beasts");
  assert.ok(mk("rival_tiger").drawHeight <= mk("boss").drawHeight, "Boss >= Rival Beasts");

  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/bw2pixel-cache-v(49|[5-9]\d)/.test(sw), "sw.js bumped to v49+");
});

test("68) Combat animation polish: Enemy lunge/recoil, zero ctx.filter in MilitiaUnit.render, and WaveManager.deathGhosts cleanup", () => {
  const sb = loadBrowserScripts(["js/assets.js", "js/entities.js", "js/combat.js"]);
  const { Enemy, WaveManager } = sb.BW2;

  // 1. Enemy.takeDamage activates recoilTimer > 0 and valid recoilDir
  const raider = new Enemy({ kind: "raider", x: 500, y: 500, sprites: {} });
  raider.facing = 1;
  assert.equal(raider.lungeTimer, 0, "lungeTimer initializes to 0");
  assert.equal(raider.recoilTimer, 0, "recoilTimer initializes to 0");
  raider.takeDamage(10, { knockVx: -45 });
  assert.ok(raider.recoilTimer > 0, "takeDamage sets recoilTimer > 0");
  assert.equal(raider.recoilDir, -1, "recoilDir follows negative knockVx");

  raider.takeDamage(10, { knockVx: 60 });
  assert.equal(raider.recoilDir, 1, "recoilDir follows positive knockVx");

  raider.facing = -1;
  raider.takeDamage(10, {});
  assert.equal(raider.recoilDir, 1, "recoilDir defaults to opposite of facing when knockVx omitted");

  // 2. No ctx.filter = "brightness(2)" in MilitiaUnit.render
  const combatSrc = fs.readFileSync(path.resolve(process.cwd(), "js/combat.js"), "utf8");
  const militiaIdx = combatSrc.indexOf("class MilitiaUnit");
  assert.ok(militiaIdx > 0, "MilitiaUnit class exists in js/combat.js");
  const militiaSlice = combatSrc.slice(militiaIdx, militiaIdx + 9500);
  assert.ok(
    !militiaSlice.includes('ctx.filter = "brightness(2)"'),
    'MilitiaUnit.render must not use ctx.filter = "brightness(2)"'
  );

  // 3. WaveManager.deathGhosts initializes empty, spawns on death without keeping alive=true, and cleans up on update(dt)
  const mockIsland = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
  };
  const wm = new WaveManager(mockIsland);
  assert.ok(Array.isArray(wm.deathGhosts) && wm.deathGhosts.length === 0, "WaveManager.deathGhosts starts as empty array");

  const doomed = new Enemy({ kind: "brute", x: 620, y: 510, sprites: {} });
  doomed.hp = 0;
  doomed.alive = false;
  wm.state = "ACTIVE";
  wm.enemies.push(doomed);
  wm.update(0.05, { island: mockIsland });
  assert.equal(wm.enemies.length, 0, "Dead enemy is removed immediately (alive stays false)");
  assert.equal(wm.deathGhosts.length, 1, "Death ghost spawned for defeated enemy");
  assert.equal(wm.deathGhosts[0].spriteKey, "enemy_brute", "Ghost stores proper Hi-Bit spriteKey");

  // Expired ghosts are pruned cleanly by update(dt)
  wm.deathGhosts.push({
    x: 500,
    y: 500,
    facing: 1,
    drawHeight: 40,
    drawWidth: 40,
    spriteKey: "enemy_raider",
    timer: 0.05,
    maxTime: 0.28,
    isBig: false,
  });
  wm.update(0.6, { island: mockIsland });
  assert.equal(wm.deathGhosts.length, 0, "All expired deathGhosts (timer <= 0) are pruned after update(dt)");

  // Cache bump checks
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/js\/combat\.js\?v=(3[2-9]|[4-9]\d)/.test(html), "index.html bumped combat.js to v32+");
  assert.ok(/bw2pixel-cache-v(5[1-9]|[6-9]\d)/.test(sw), "sw.js bumped to v51+");
});

test("69) Combat dock unification: 3 Miracles inside #dockPanelSpell & Wolf AI smart auto-cast for Aegis Coat and Quake Roar", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const css = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1. All 3 Miracle buttons live inside #dockPanelSpell (not #dockPanelAltar)
  const spellStart = html.indexOf('id="dockPanelSpell"');
  const altarStart = html.indexOf('id="dockPanelAltar"');
  const altarEnd = html.indexOf('class="dock-fixed-right"', altarStart);
  assert.ok(spellStart > 0 && altarStart > spellStart && altarEnd > altarStart, "dockPanelSpell & dockPanelAltar exist");
  const spellHtml = html.slice(spellStart, altarStart);
  const altarHtml = html.slice(altarStart, altarEnd);
  assert.ok(spellHtml.includes('class="dock-sep"'), "dockPanelSpell separates base spells and Miracles with .dock-sep");
  for (const miracleId of ["btnMiracleStorm", "btnMiracleGoldRain", "btnMiracleTitan"]) {
    assert.ok(spellHtml.includes(`id="${miracleId}"`), `${miracleId} is inside #dockPanelSpell`);
    assert.ok(!altarHtml.includes(`id="${miracleId}"`), `${miracleId} is no longer inside #dockPanelAltar`);
  }
  assert.ok(css.includes(".dock-sep") && css.includes(".wolf-mini-skills-row"), "style.css styles .dock-sep and mobile .wolf-mini-skills-row");
  assert.ok(/style\.css\?v=(2[6-9]|[3-9]\d)/.test(html), "index.html bumped style.css to v26+");
  assert.ok(/js\/creature\.js\?v=(3[2-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v32+");
  assert.ok(/bw2pixel-cache-v(5[3-9]|[6-9]\d)/.test(sw), "sw.js bumped to v53+");

  // 2 & 3. Wolf AI smart auto-cast in Creature.update
  const sb = loadBrowserScripts([
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, Enemy } = sb.BW2;
  const mockIsland = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
    getSafeLandPoint: (x, y) => ({ x, y }),
  };

  // 2. Lv.8+ Wolf in COMBAT with HP < 55% MaxHP & nearby enemy auto-casts Aegis Coat
  const wolfAegis = new Creature(600, 600);
  wolfAegis.growth = 80; // Lv.8+
  wolfAegis.syncCombatStats(null);
  wolfAegis.aiState = "COMBAT";
  wolfAegis.hp = Math.floor(wolfAegis.maxHp * 0.45);
  wolfAegis.aegisCoatCooldown = 0;
  wolfAegis.aegisCoatTimer = 0;
  wolfAegis._autoSkillCheckCd = 0;
  const nearFoe = new Enemy({ kind: "raider", x: 720, y: 600, sprites: {} });
  nearFoe.hasLanded = true;
  wolfAegis.update(0.05, { island: mockIsland, enemies: [nearFoe], villagers: [], resources: [] });
  assert.ok(wolfAegis.aegisCoatTimer > 0, "Lv.8+ Wolf in COMBAT with <55% HP auto-casts Aegis Coat (aegisCoatTimer > 0)");
  assert.ok(wolfAegis.aegisCoatCooldown > 0, "Auto-cast Aegis Coat triggers normal cooldown");

  // 3. Lv.5+ Wolf in COMBAT surrounded by 4 enemies within 155px auto-casts Quake Roar
  const wolfQuake = new Creature(600, 600);
  wolfQuake.growth = 50; // Lv.5+
  wolfQuake.syncCombatStats(null);
  wolfQuake.aiState = "COMBAT";
  wolfQuake.hp = wolfQuake.maxHp;
  wolfQuake.quakeRoarCooldown = 0;
  wolfQuake._autoSkillCheckCd = 0;
  const swarm = [
    new Enemy({ kind: "raider", x: 740, y: 600, sprites: {} }), // 140px <= 155px
    new Enemy({ kind: "raider", x: 460, y: 600, sprites: {} }), // 140px <= 155px
    new Enemy({ kind: "raider", x: 600, y: 745, sprites: {} }), // 145px <= 155px
    new Enemy({ kind: "raider", x: 600, y: 455, sprites: {} }), // 145px <= 155px
  ];
  swarm.forEach((e) => {
    e.hasLanded = true;
  });
  wolfQuake.update(0.05, { island: mockIsland, enemies: swarm, villagers: [], resources: [] });
  assert.ok(wolfQuake.quakeRoarCooldown > 0, "Lv.5+ Wolf surrounded by 4 enemies within 155px auto-casts Quake Roar");
});

test("70) Unified peace-event coordinator (1/wave + Wolf memory) & Wonder Relic 2/3 cap with swapWonderRelic", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { VillageManager, Building, Creature } = sb.BW2;

  // 1. Wonder Relic swapWonderRelic("eternal_frost", "celestial_beacon") deducts cost, swaps in-place, keeps length === 2
  const altar = { x: 1440, y: 864, hp: 600, maxHp: 600, syncMaxHp() {} };
  const village = new VillageManager(altar, null);
  village.buildings.push(new Building({ type: "wonder", x: 1520, y: 864, sprites: {}, built: true, level: 1 }));
  village.wood = 2400;
  village.stone = 2400;
  village.grain = 2400;
  assert.equal(village.unlockWonderRelic("eternal_frost", 15).ok, true);
  assert.equal(village.unlockWonderRelic("ancient_forge", 25).ok, true);
  assert.equal(village.wonderRelics.length, 2);

  const swapCost = village.getSwapWonderRelicCost();
  const wBefore = village.wood;
  const sBefore = village.stone;
  const gBefore = village.grain;
  const swapRes = village.swapWonderRelic("eternal_frost", "celestial_beacon", null, null);
  assert.equal(swapRes.ok, true, "swapWonderRelic succeeds with sufficient resources");
  assert.equal(village.wonderRelics.length, 2, "Total wonderRelics stays capped at 2");
  assert.deepEqual(Array.from(village.wonderRelics), ["celestial_beacon", "ancient_forge"], "Replaces oldId in-place with newId");
  assert.equal(village.wood, wBefore - swapCost.wood, "Wood deducted by swapCost.wood");
  assert.equal(village.stone, sBefore - swapCost.stone, "Stone deducted by swapCost.stone");
  assert.equal(village.grain, gBefore - swapCost.grain, "Grain deducted by swapCost.grain");
  assert.equal(village.swapWonderRelic("eternal_frost", "celestial_beacon").ok, false, "Cannot swap relic no longer equipped");

  // 2. Shared peace-event coordinator extracted from js/main.js
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const canMatch = mainSrc.match(/canTriggerPeaceEvent\(\)\s*\{[\s\S]*?\n    \}/);
  const markMatch = mainSrc.match(/markPeaceEventServed\(\)\s*\{[\s\S]*?\n    \}/);
  assert.ok(canMatch && markMatch, "canTriggerPeaceEvent and markPeaceEventServed exist in js/main.js");
  const canTriggerPeaceEvent = new Function(`return function ${canMatch[0]}`)();
  const markPeaceEventServed = new Function(`return function ${markMatch[0]}`)();

  const mockGame = {
    peaceEventWaveToken: -1,
    postWaveSafeTimer: 0,
    activePetition: null,
    activeMoralEvent: null,
    creature: { aiState: "IDLE" },
    waves: { waveNumber: 4 },
    isCombatPopupBlocked: () => false,
  };
  assert.equal(canTriggerPeaceEvent.call(mockGame), true, "Peace event allowed when wave token not yet served");
  markPeaceEventServed.call(mockGame);
  assert.equal(mockGame.peaceEventWaveToken, 4, "markPeaceEventServed stores current waveNumber");
  assert.equal(canTriggerPeaceEvent.call(mockGame), false, "Blocks second peace event during the same wave interval");

  // Clearing wave resets peaceEventWaveToken = -1 -> allows next peace event once postWaveSafeTimer finishes
  mockGame.waves.waveNumber = 5;
  mockGame.peaceEventWaveToken = -1;
  assert.equal(canTriggerPeaceEvent.call(mockGame), true, "Peace event re-enabled after wave clear reset");

  // Blocked while Oracle WAITING_DECREE is active
  mockGame.creature.aiState = "WAITING_DECREE";
  assert.equal(canTriggerPeaceEvent.call(mockGame), false, "Blocked while creature is WAITING_DECREE");

  // Creature.enterThinking respects _canTriggerOracle === false and calls _onOracleTriggered when allowed
  const wolf = new Creature(600, 600);
  wolf.oracleCooldown = 0;
  wolf._canTriggerOracle = false;
  wolf.enterThinking({ action: "EAT_GRAIN", targetPoint: { x: 650, y: 600 } });
  assert.notEqual(wolf.aiState, "WAITING_DECREE", "enterThinking skips WAITING_DECREE when _canTriggerOracle === false");

  let oracleMarked = 0;
  wolf._canTriggerOracle = true;
  wolf._onOracleTriggered = () => { oracleMarked++; };
  wolf.enterThinking({ action: "EAT_GRAIN", targetPoint: { x: 650, y: 600 } });
  assert.equal(wolf.aiState, "WAITING_DECREE", "enterThinking enters WAITING_DECREE when allowed");
  assert.equal(oracleMarked, 1, "onOracleTriggered callback invoked once");

  // Creature.recordWolfMemory logs to SoulSystem
  const mems = wolf.recordWolfMemory("Thánh Chỉ thử nghiệm", "warm", 4);
  assert.ok(Array.isArray(mems) && mems.length >= 1, "Creature.recordWolfMemory stores unified memory entry");

  // Cache bump checks
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/js\/village\.js\?v=(2[2-9]|[3-9]\d)/.test(html), "index.html bumped village.js to v22+");
  assert.ok(/js\/creature\.js\?v=(3[3-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v33+");
  assert.ok(/js\/ui_hud\.js\?v=(1\d|[2-9]\d)/.test(html), "index.html bumped ui_hud.js to v10+");
  assert.ok(/js\/main\.js\?v=(5[4-9]|[6-9]\d)/.test(html), "index.html bumped main.js to v54+");
  assert.ok(/bw2pixel-cache-v(5[4-9]|[6-9]\d)/.test(sw), "sw.js bumped to v54+");
});

test("71) Organic Wolf Growth (Đợt 1): grantRandomLockedUpgrade, applyHiddenOrganicGrowth, and save/load persistence", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { Creature } = sb.BW2;

  // 1. grantRandomLockedUpgrade auto-grants 1 random blessing without picker & emits no numbers/%
  const wolf = new Creature(600, 600);
  const spawnedTexts = [];
  const mockParticles = {
    spawnRing() {},
    spawnText(_x, _y, text) {
      spawnedTexts.push(String(text));
    },
  };
  const totalBlessingsBefore = Object.values(wolf.blessings || {}).reduce((a, b) => a + b, 0);
  const grantRes = wolf.grantRandomLockedUpgrade(null, mockParticles, null);
  const totalBlessingsAfter = Object.values(wolf.blessings || {}).reduce((a, b) => a + b, 0);
  assert.equal(grantRes.ok, true, "grantRandomLockedUpgrade returns ok: true");
  assert.equal(grantRes.kind, "blessing", "Grants a blessing when under cap");
  assert.equal(totalBlessingsAfter, totalBlessingsBefore + 1, "Adds exactly 1 blessing point automatically");
  assert.equal(wolf.blessings[grantRes.id], 1, "Blessing recorded directly on creature.blessings");
  assert.ok(spawnedTexts.some((t) => t.includes("SÓI LĨNH NGỘ")), "Spawns emotional enlightenment text");
  assert.ok(
    spawnedTexts.every((t) => !/\d|%/.test(t)),
    "grantRandomLockedUpgrade floating text reveals zero numbers or percentages"
  );

  // When normal blessing slots are capped (15), falls back to strong organic growth
  const cappedWolf = new Creature(600, 600);
  cappedWolf.blessings = { hp_up: 5, atk_up: 5, atk_speed: 5 };
  const capRes = cappedWolf.grantRandomLockedUpgrade(null, null, null);
  assert.equal(capRes.ok, true);
  assert.equal(capRes.kind, "organic", "Falls back to organic growth when blessing cap is reached");
  assert.equal(cappedWolf.organicBonuses.rolls, 1, "Capped fallback increments organicBonuses.rolls");

  // 2. applyHiddenOrganicGrowth("good") shifts alignment +3..+8, increases rolls & actual combat stats
  const gWolf = new Creature(600, 600);
  gWolf.alignment = 10;
  gWolf.syncCombatStats(null);
  const hpBefore = gWolf.maxHp;
  const atkBefore = gWolf.atk;
  const spdBefore = gWolf.speed;
  const drBefore = gWolf.equipStats.damageReduce;
  const spBefore = gWolf.equipStats.spellPower;

  // Deterministic rng picks maxHp (idx 0 -> 0.05) and +3..+8 alignment
  const goodTexts = [];
  const goodParticles = {
    spawnRing() {},
    spawnText(_x, _y, text) {
      goodTexts.push(String(text));
    },
  };
  let seqIdx = 0;
  const seqGood = [0.5, 0.05, 0.5]; // alignDelta = 3 + floor(3)=6, statKey = maxHp, value roll=0.5
  const goodRes = gWolf.applyHiddenOrganicGrowth("good", {
    particles: goodParticles,
    wave: 5,
    rng: () => seqGood[seqIdx++] ?? 0.5,
  });
  assert.equal(goodRes.ok, true);
  assert.ok(goodRes.alignDelta >= 3 && goodRes.alignDelta <= 8, "Good branch shifts alignment by +3..+8");
  assert.equal(gWolf.alignment, 10 + goodRes.alignDelta, "Alignment updated silently");
  assert.equal(gWolf.organicBonuses.rolls, 1, "organicBonuses.rolls incremented");
  assert.ok(gWolf.maxHp > hpBefore, "Actual maxHp increased after syncCombatStats()");
  assert.ok(
    goodTexts.length > 0 && goodTexts.every((t) => !/\d|%/.test(t)),
    "Hidden organic growth floating text contains no numbers or percentages"
  );

  // Verify atk, speed, damageReduce, spellPower also take effect in syncCombatStats
  gWolf.organicBonuses.atk += 10;
  gWolf.organicBonuses.speed += 6;
  gWolf.organicBonuses.damageReduce += 3.5;
  gWolf.organicBonuses.spellPower += 12;
  gWolf.syncCombatStats(null);
  assert.ok(gWolf.atk > atkBefore, "organicBonuses.atk raises creature.atk");
  assert.ok(gWolf.speed >= spdBefore + 6, "organicBonuses.speed raises creature.speed");
  assert.ok(gWolf.equipStats.damageReduce > drBefore, "organicBonuses.damageReduce raises damageReduce");
  assert.ok(gWolf.equipStats.spellPower >= spBefore + 12, "organicBonuses.spellPower raises spellPower");

  // Evil branch shifts alignment by -3..-8
  const alignBeforeEvil = gWolf.alignment;
  const evilRes = gWolf.applyHiddenOrganicGrowth("evil", { wave: 5, rng: () => 0.4 });
  assert.ok(evilRes.alignDelta <= -3 && evilRes.alignDelta >= -8, "Evil branch shifts alignment by -3..-8");
  assert.equal(gWolf.alignment, alignBeforeEvil + evilRes.alignDelta);

  // 3. Save / Load round-trip via SaveSystemMixin preserves organicBonuses (and legacy saves default to 0)
  const saveMixin = sb.BW2.SaveSystemMixin;
  assert.ok(saveMixin && typeof saveMixin.saveProgress === "function" && typeof saveMixin.loadProgress === "function");
  const mockStorage = new Map();
  sb.window.localStorage = {
    getItem: (k) => (mockStorage.has(k) ? mockStorage.get(k) : null),
    setItem: (k, v) => mockStorage.set(k, String(v)),
    removeItem: (k) => mockStorage.delete(k),
  };
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    MAX_VISIBLE_VILLAGERS: 20,
    SEASON_DURATION: 210,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    ParticleSystem: class {},
    DivineHand: class {},
  };
  const fakeGame = Object.assign(Object.create(saveMixin), {
    ready: true,
    sessionState: "PLAYING",
    elapsed: 42,
    dayClock: 60,
    timeMode: "auto",
    difficulty: "normal",
    peacePause: false,
    seasonIndex: 0,
    seasonTimer: 120,
    creature: gWolf,
    island: { centerX: 1440, centerY: 864, isOnLand: () => true },
    altar: { x: 1440, y: 864, hp: 600, maxHp: 600, syncMaxHp() {} },
    village: {
      wood: 100, stone: 100, grain: 100, mana: 50, maxMana: 100,
      buildings: [], wonderRelics: [],
      refreshSynergies() {}, recalculateMaxMana() {}, clampResources() {},
      getShrineBuffs() { return { hpBonus: 0, atkBonus: 0 }; },
    },
    waves: {
      waveNumber: 6, wavesCleared: 5, totalKilled: 30, state: "REST", countdown: 40,
      predatorTimer: 90, activeChallengeId: null, challengeWavesLeft: 0, enemies: [], seaPredators: [],
    },
    weather: { kind: "sunny", timer: 30, duration: 50, lastHarsh: null },
    miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
    villagers: [], resources: [], trials: [{ id: "t1", goal: 5, progress: 1 }], trialIndex: 0,
    claimedImpressMilestones: [], pendingConsequences: [],
    clearAllStrandedVillagers() {}, getWeatherMeta: () => ({ duration: 50 }),
    getCurrentSeason: () => ({ id: "spring" }), _readTutorialDone: () => true,
    recordArchetypeUnlocked() {}, recordBestWave() {}, getTotalPop: () => 2,
    updateSaveStatusUI() {}, syncHUD() {}, syncDifficultyUI() {}, syncQuestUI() {},
    syncSpellCooldownUI() {}, setWorkforceAuto() {},
  });
  const savedOk = fakeGame.saveProgress({ manual: false });
  assert.equal(savedOk, true, "saveProgress succeeds with organicBonuses");
  const rawPayload = JSON.parse(mockStorage.get("bw2_dao_than_thoai_save_v1"));
  assert.deepEqual(
    rawPayload.creature.organicBonuses,
    Object.assign({}, gWolf.organicBonuses),
    "Saved JSON contains exact organicBonuses snapshot"
  );

  // Reload into a fresh creature and verify restoration
  const freshWolf = new Creature(600, 600);
  fakeGame.creature = freshWolf;
  assert.equal(fakeGame.loadProgress(rawPayload), true, "loadProgress restores saved organicBonuses");
  assert.equal(freshWolf.organicBonuses.maxHp, gWolf.organicBonuses.maxHp);
  assert.equal(freshWolf.organicBonuses.atk, gWolf.organicBonuses.atk);
  assert.equal(freshWolf.organicBonuses.speed, gWolf.organicBonuses.speed);
  assert.equal(freshWolf.organicBonuses.damageReduce, gWolf.organicBonuses.damageReduce);
  assert.equal(freshWolf.organicBonuses.spellPower, gWolf.organicBonuses.spellPower);
  assert.equal(freshWolf.organicBonuses.rolls, gWolf.organicBonuses.rolls);

  // Legacy save without organicBonuses defaults safely to zeros
  delete rawPayload.creature.organicBonuses;
  const legacyWolf = new Creature(600, 600);
  fakeGame.creature = legacyWolf;
  assert.equal(fakeGame.loadProgress(rawPayload), true, "loadProgress handles legacy save cleanly");
  assert.deepEqual(
    Object.assign({}, legacyWolf.organicBonuses),
    { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 },
    "Legacy save without organicBonuses safely defaults to all zeros"
  );

  // Cache bump checks
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(/js\/creature\.js\?v=(3[4-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v34+");
  assert.ok(/js\/save_system\.js\?v=([7-9]|\d{2,})/.test(html), "index.html bumped save_system.js to v7+");
  assert.ok(/js\/main\.js\?v=(5[5-9]|[6-9]\d)/.test(html), "index.html bumped main.js to v55+");
  assert.ok(/bw2pixel-cache-v(5[5-9]|[6-9]\d)/.test(sw), "sw.js bumped to v55+");
});

test("72) Organic Wolf Philosophy (Đợt 2): 5 reset/reroll buttons removed, auto milestone capstones at Lv.7 & Lv.10, and hidden alignment/trait numbers", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1. All 5 anti-locked-philosophy buttons removed from index.html
  const removedBtns = [
    "btnResetBlessings",
    "btnDrawBlessing",
    "btnRerollBlessings",
    "btnEqReroll",
    "btnResetApex",
  ];
  for (const id of removedBtns) {
    assert.equal(html.includes(`id="${id}"`), false, `${id} must be removed from index.html`);
  }
  assert.equal(html.includes('id="btnEndlessArmor"') || html.includes('id="btnEndlessMight"'), false, "Endless Forge buttons removed from Godgame HTML");

  // 2. unlockRandomMilestoneCapstone sets 1 Apex branch to Lv.8 and activates its capstone in getApexBonuses()
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature } = sb.BW2;
  const capstoneFlagByKey = {
    hp: "capstoneUndying",
    atk: "capstoneDragonSlayer",
    speed: "capstoneThunderHaste",
    magic: "capstoneHeavenlyDao",
    defense: "capstoneDefensePulse",
  };

  const wolf = new Creature(600, 600);
  const res1 = wolf.unlockRandomMilestoneCapstone(null, null, { rng: () => 0.25 }); // picks "atk"
  assert.equal(res1.ok, true, "unlockRandomMilestoneCapstone succeeds");
  assert.ok(capstoneFlagByKey[res1.statKey], "Returns a valid Apex branch key");
  assert.equal(wolf.apexUpgrades[res1.statKey], 8, "Sets picked Apex branch straight to Lv.8");
  const b1 = wolf.getApexBonuses();
  assert.equal(b1[capstoneFlagByKey[res1.statKey]], true, "Activates matching capstone flag in getApexBonuses()");

  // Second unlock picks a distinct branch
  const res2 = wolf.unlockRandomMilestoneCapstone(null, null, { rng: () => 0.5 });
  assert.equal(res2.ok, true);
  assert.notEqual(res2.statKey, res1.statKey, "Second capstone unlocks a different Apex branch");
  assert.equal(wolf.apexUpgrades[res2.statKey], 8);
  assert.equal(wolf.getApexBonuses()[capstoneFlagByKey[res2.statKey]], true);

  // 3. Auto-awakens 1st capstone on reaching Lv.7 (growth >= 60) and 2nd on reaching Lv.10 (growth >= 90)
  const growWolf = new Creature(600, 600);
  const countAwakened = (w) =>
    ["hp", "atk", "speed", "magic", "defense"].filter((k) => (w.apexUpgrades[k] || 0) >= 8).length;
  assert.equal(countAwakened(growWolf), 0, "Starts with 0 awakened capstones");
  growWolf.addGrowth(60, null, null, { raw: true }); // 5 -> 65 (Lv.7)
  assert.equal(growWolf.getStageLevel(), 7);
  assert.equal(countAwakened(growWolf), 1, "Reaching Lv.7 auto-awakens 1st milestone capstone");
  growWolf.addGrowth(35, null, null, { raw: true }); // 65 -> 100 (Lv.10)
  assert.equal(growWolf.getStageLevel(), 10);
  assert.equal(countAwakened(growWolf), 2, "Reaching Lv.10 auto-awakens 2nd milestone capstone");

  // 4. Cache bumps verified
  assert.ok(/js\/creature\.js\?v=(3[5-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v35+");
  assert.ok(/js\/ui_hud\.js\?v=(1[1-9]|[2-9]\d)/.test(html), "index.html bumped ui_hud.js to v11+");
  assert.ok(/js\/main\.js\?v=(5[6-9]|[6-9]\d)/.test(html), "index.html bumped main.js to v56+");
  assert.ok(/bw2pixel-cache-v(5[6-9]|[6-9]\d)/.test(sw), "sw.js bumped to v56+");
});

test("73. Organic polish: zero-number stat thoughts, maturity titles, Divine Feast 1/wave, and wave cadence", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, WaveManager } = sb.BW2;

  // 1. getOrganicTitle() scales across rolls 0 / 5 / 12 / 20 and doctrines good / evil / neutral
  const wolf = new Creature(600, 600);
  wolf.alignment = 0;
  wolf.organicBonuses.rolls = 0;
  assert.equal(wolf.getOrganicTitle(), "🌱 Sói Tập Sự");
  wolf.organicBonuses.rolls = 5;
  assert.equal(wolf.getOrganicTitle(), "🐾 Sói Trưởng Thành");
  wolf.alignment = 40;
  assert.equal(wolf.getOrganicTitle(), "✨ Linh Lang Đang Lớn");
  wolf.organicBonuses.rolls = 12;
  assert.equal(wolf.getOrganicTitle(), "☀️ Thánh Lang Vệ Quốc");
  wolf.organicBonuses.rolls = 20;
  assert.equal(wolf.getOrganicTitle(), "👑 Cổ Thần Hộ Đảo");
  wolf.alignment = -40;
  assert.equal(wolf.getOrganicTitle(), "👑 Ma Vương Biển Cả");
  wolf.alignment = 0;
  assert.equal(wolf.getOrganicTitle(), "👑 Linh Thú Truyền Thuyết");
  assert.equal(/\d/.test(wolf.getOrganicTitle()), false, "Organic title must never expose numbers");

  // 2. applyHiddenOrganicGrowth sets stat-specific currentThought with zero digits or percent signs
  const statThoughtSamples = [0.05, 0.25, 0.45, 0.65, 0.85];
  const seenThoughts = new Set();
  for (const rVal of statThoughtSamples) {
    const res = wolf.applyHiddenOrganicGrowth("neutral", { rng: () => rVal });
    assert.ok(res && res.statKey, "applyHiddenOrganicGrowth returns statKey");
    assert.ok(typeof wolf.currentThought === "string" && wolf.currentThought.length > 6, "Sets non-empty organic thought");
    assert.equal(/\d|%/.test(wolf.currentThought), false, `Thought must contain zero numbers: ${wolf.currentThought}`);
    seenThoughts.add(wolf.currentThought);
  }
  assert.equal(seenThoughts.size, 5, "Each of the 5 hidden stats produces a distinct emotional thought");

  // 3. feedDivineFeast(wave): deducts 25 diamonds, increments organic rolls, limits 1/wave, allows next wave
  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    getIslandField: () => 0.4,
    getSafeLandPoint: (x, y) => ({ x, y }),
    clampToLand: (x, y) => ({ x, y }),
    isInStream: () => false,
    isInWater: () => false,
  };
  const feastWolf = new Creature(600, 600);
  feastWolf.equipment.essence = 60;
  feastWolf.hp = Math.round(feastWolf.maxHp * 0.4);
  feastWolf.energy = 30;
  feastWolf.hunger = 70;
  const rollsBefore = feastWolf.organicBonuses.rolls;

  const f1 = feastWolf.feedDivineFeast(3, { rng: () => 0.1 });
  assert.equal(f1.ok, true, "First Divine Feast on Wave 3 succeeds");
  assert.equal(feastWolf.equipment.essence, 35, "Deducts 25 diamonds from equipment.essence");
  assert.equal(feastWolf.lastFeastWave, 3, "Records lastFeastWave = 3");
  assert.equal(feastWolf.energy, 100, "Restores full energy");
  assert.equal(feastWolf.hunger, 0, "Clears hunger to 0");
  assert.equal(feastWolf.organicBonuses.rolls, rollsBefore + 1, "Triggers 1 hidden organic growth roll");

  const f1Dup = feastWolf.feedDivineFeast(3);
  assert.equal(f1Dup.ok, false, "Second Divine Feast on same Wave 3 is blocked");
  assert.equal(feastWolf.equipment.essence, 35, "Blocked feast does not deduct diamonds");

  const f2 = feastWolf.feedDivineFeast(4, { rng: () => 0.5 });
  assert.equal(f2.ok, true, "Divine Feast unlocks again on Wave 4");
  assert.equal(feastWolf.equipment.essence, 10, "Deducts 25 diamonds on Wave 4");
  assert.equal(feastWolf.lastFeastWave, 4);

  const f3Low = feastWolf.feedDivineFeast(5);
  assert.equal(f3Low.ok, false, "Blocks Divine Feast when diamonds < 25");

  // 4. Wave cadence rebalance: Normal W1-9 (140-155s), Normal Endless W10+ (90-105s), Nightmare floor 48s
  const wm = new WaveManager(island);
  wm.difficulty = "normal";
  assert.ok(wm.getNextWaveCountdown(5) >= 140 && wm.getNextWaveCountdown(5) <= 155, "Normal W1-9 stays 140-155s");
  assert.ok(wm.getNextWaveCountdown(11) >= 90 && wm.getNextWaveCountdown(11) <= 105, "Normal Endless W11+ is 90-105s");
  wm.difficulty = "nightmare";
  assert.equal(wm.getNextWaveCountdown(15), 48, "Nightmare Endless floors at 48s");

  // 5. DOM button & cache bumps verified
  assert.ok(html.includes('id="btnBeastFeast"'), "index.html includes #btnBeastFeast inside Wolf popup");
  assert.ok(/js\/combat\.js\?v=(3[3-9]|[4-9]\d)/.test(html), "index.html bumped combat.js to v33+");
  assert.ok(/js\/creature\.js\?v=(3[6-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v36+");
  assert.ok(/js\/save_system\.js\?v=([89]|[1-9]\d)/.test(html), "index.html bumped save_system.js to v8+");
  assert.ok(/js\/ui_hud\.js\?v=(1[3-9]|[2-9]\d)/.test(html), "index.html bumped ui_hud.js to v13+");
  assert.ok(/js\/main\.js\?v=(5[89]|[6-9]\d)/.test(html), "index.html bumped main.js to v58+");
  assert.ok(/bw2pixel-cache-v(5[89]|[6-9]\d)/.test(sw), "sw.js bumped to v58+");
});

test("74. Island Destiny: 5 Tribe Traits, 4 Wolf Temperaments, 18 anti-repeat Grey Dilemmas, and split Village+Oracle peace events", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");

  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { SoulSystem, GREY_DILEMMAS, Creature, ISLAND_INTERACTIONS } = sb.BW2;

  // 1. 5 TRIBE_TRAITS, 4 WOLF_TEMPERAMENTS, >= 18 GREY_DILEMMAS (all tagged with 3 choices + traits + echo)
  assert.equal(Object.keys(SoulSystem.TRIBE_TRAITS).length, 5, "Exactly 5 TRIBE_TRAITS exported");
  assert.equal(Object.keys(SoulSystem.WOLF_TEMPERAMENTS).length, 4, "Exactly 4 WOLF_TEMPERAMENTS exported");
  assert.ok(GREY_DILEMMAS.length >= 18, "At least 18 GREY_DILEMMAS available");
  for (const d of GREY_DILEMMAS) {
    assert.ok(["mystic", "war", "economy", "nature", "trust"].includes(d.tag), `${d.id} has valid tag`);
    for (const k of ["compassionate", "pragmatic", "ruthless"]) {
      assert.ok(d.choices[k] && d.choices[k].traits && d.choices[k].echo, `${d.id}.${k} has traits and delayed echo`);
    }
  }

  // 2. pickGreyDilemma never repeats any ID in seenIds until all 18 are exhausted
  const seen = [];
  let lastId = null;
  for (let i = 0; i < GREY_DILEMMAS.length; i++) {
    const picked = SoulSystem.pickGreyDilemma(lastId, null, { seenIds: seen, tribeTraitId: "mystic" });
    assert.ok(picked && picked.id, "pickGreyDilemma returns valid dilemma");
    assert.equal(seen.includes(picked.id), false, `Dilemma ${picked.id} must not repeat within same run`);
    seen.push(picked.id);
    lastId = picked.id;
  }
  assert.equal(seen.length, GREY_DILEMMAS.length, "All 18 dilemmas drawn once without repeat");
  const nextCycle = SoulSystem.pickGreyDilemma(lastId, null, { seenIds: seen, tribeTraitId: "mystic" });
  assert.ok(nextCycle && nextCycle.id !== lastId, "Resets cycle cleanly after all 18 dilemmas are seen");

  // 3. rollNewIslandIdentity() shifts initial wolf personality clearly off 50/50/50/50
  for (const r of [0.05, 0.3, 0.55, 0.85]) {
    const identity = SoulSystem.rollNewIslandIdentity(() => r);
    assert.ok(identity.tribeTrait && identity.birthTemperament, "rollNewIslandIdentity returns tribe + temperament");
    const wolf = new Creature(600, 600);
    wolf.shiftPersonality(identity.personalityShift);
    const p = wolf.personality;
    const totalDeviation =
      Math.abs(p.kindness - 50) +
      Math.abs(p.diligence - 50) +
      Math.abs(p.autonomy - 50) +
      Math.abs(p.spirituality - 50);
    assert.ok(totalDeviation >= 18, `New island wolf deviates strongly from 50/50/50/50 (dev=${totalDeviation})`);
  }

  // 4. 6 new daily-life Oracle interactions present
  for (const act of [
    "NIGHT_WATCH_ALTAR",
    "MEDITATE_WONDER",
    "SCARE_STRANGER_BOAT",
    "SHARE_FISH_CHILDREN",
    "PATROL_QUARRY",
    "STALK_SAND_SHORE",
  ]) {
    assert.ok(ISLAND_INTERACTIONS[act] && ISLAND_INTERACTIONS[act].question, `Daily-life interaction ${act} defined`);
  }

  // 5. Split peace events: Village (canTriggerPeaceEvent) & Oracle (canTriggerOracleEvent) independent per wave with 28s gap
  const canPeaceM = mainSrc.match(/canTriggerPeaceEvent\(\)\s*\{[\s\S]*?\n    \}/);
  const markPeaceM = mainSrc.match(/markPeaceEventServed\(\)\s*\{[\s\S]*?\n    \}/);
  const canOracleM = mainSrc.match(/canTriggerOracleEvent\(\)\s*\{[\s\S]*?\n    \}/);
  const markOracleM = mainSrc.match(/markOracleEventServed\(\)\s*\{[\s\S]*?\n    \}/);
  assert.ok(canPeaceM && markPeaceM && canOracleM && markOracleM, "All 4 split peace-event helpers exist in js/main.js");
  const canPeace = new Function(`return function ${canPeaceM[0]}`)();
  const markPeace = new Function(`return function ${markPeaceM[0]}`)();
  const canOracle = new Function(`return function ${canOracleM[0]}`)();
  const markOracle = new Function(`return function ${markOracleM[0]}`)();

  const game = {
    peaceEventWaveToken: -1,
    oracleEventWaveToken: -1,
    peaceEventGapTimer: 0,
    _peaceGapWave: -1,
    postWaveSafeTimer: 0,
    activePetition: null,
    activeMoralEvent: null,
    creature: { aiState: "IDLE" },
    waves: { waveNumber: 3 },
    isCombatPopupBlocked: () => false,
  };
  assert.equal(canPeace.call(game), true, "Village slot open on wave 3");
  assert.equal(canOracle.call(game), true, "Oracle slot open on wave 3");
  markPeace.call(game);
  assert.equal(game.peaceEventGapTimer, 28, "Serving Village event enforces 28s gap");
  assert.equal(canPeace.call(game), false, "Village slot closed after serving on wave 3");
  assert.equal(canOracle.call(game), false, "Oracle slot waits during 28s gap");
  game.peaceEventGapTimer = 0;
  assert.equal(canOracle.call(game), true, "Oracle slot unlocks independently on wave 3 once 28s gap ends");
  assert.equal(canPeace.call(game), false, "Village slot stays closed for wave 3");
  markOracle.call(game);
  assert.equal(game.peaceEventGapTimer, 28, "Serving Oracle event sets 28s gap");
  assert.equal(canOracle.call(game), false, "Oracle slot closed after serving on wave 3");

  // 6. Cache bumps verified
  assert.ok(/js\/soul_system\.js\?v=([2-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v2+");
  assert.ok(/js\/village\.js\?v=(2[3-9]|[3-9]\d)/.test(html), "index.html bumped village.js to v23+");
  assert.ok(/js\/creature\.js\?v=(3[7-9]|[4-9]\d)/.test(html), "index.html bumped creature.js to v37+");
  assert.ok(/js\/save_system\.js\?v=([9]|[1-9]\d)/.test(html), "index.html bumped save_system.js to v9+");
  assert.ok(/js\/ui_hud\.js\?v=(1[4-9]|[2-9]\d)/.test(html), "index.html bumped ui_hud.js to v14+");
  assert.ok(/js\/main\.js\?v=(59|[6-9]\d)/.test(html), "index.html bumped main.js to v59+");
  assert.ok(/bw2pixel-cache-v(59|[6-9]\d)/.test(sw), "sw.js bumped to v59+");
});

test("75) Balance & Gameplay Audit Fixes (P0+P1+P2): Endless infinitePower, Mythic +5 no double-scale, Boss rareLuck, Apex/Doctrine parity, Shaman/VoidArchmage & Feast", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, EquipmentManager, TownAltar, VillageManager, Enemy, WaveManager } = sb.BW2;

  // 1. P0: Capped grantRandomLockedUpgrade grants infinitePowerStacks (+4% ATK/HP), scales with wave, and preserves alignment
  const wolf = new Creature(600, 600);
  wolf.alignment = 42;
  wolf.blessings = { hp_up: 5, atk_up: 5, atk_speed: 5 };
  wolf.syncCombatStats(null);
  const atkBefore = wolf.atk;
  const resCap = wolf.grantRandomLockedUpgrade(null, null, null, { wave: 25 });
  assert.equal(resCap.ok, true);
  assert.equal(resCap.kind, "organic");
  assert.equal(wolf.infinitePowerStacks, 1, "Capped upgrade grants +1 infinitePowerStacks for Endless scaling");
  assert.equal(wolf.alignment, 42, "Capped upgrade preserves cultivated Good/Evil alignment");
  assert.ok(wolf.atk > atkBefore, "infinitePowerStacks + organic growth boosts Wolf ATK");

  // 2. P0: createEnchantedMythic(5) does not double-scale base item.stats
  const eq = new EquipmentManager();
  const m5 = eq.createEnchantedMythic(5);
  assert.equal(m5.level, 5);
  assert.ok(m5.hiddenStat, "Mythic +5 unlocks +5 milestone hiddenStat");
  // Normal base mythic stat bounds (single-scaled in computeStats, not pre-multiplied by 1.5x)
  const rawBaseClawMaxAtk = 32; // base (8..13)*2.1 ≈ 17..28; double-scaled would hit 35..42+
  let maxObservedAtk = 0;
  for (let i = 0; i < 40; i++) {
    const it = eq.createEnchantedMythic(5);
    if (it.slot === "claw" && it.stats.atk > maxObservedAtk) maxObservedAtk = it.stats.atk;
  }
  assert.ok(maxObservedAtk <= rawBaseClawMaxAtk, `Mythic +5 claw base stats not pre-multiplied (max=${maxObservedAtk})`);

  // 3. P1: rollDropForEnemy applies rareLuckBonus on Bosses (higher mythic + 2nd drop rate)
  let mythicBase = 0;
  let mythicLucky = 0;
  for (let i = 0; i < 400; i++) {
    const eqA = new EquipmentManager();
    eqA.firstBossDropped = true;
    const eqB = new EquipmentManager();
    eqB.firstBossDropped = true;
    const dA = eqA.rollDropForEnemy({ kind: "boss" }, 20, { rareLuckBonus: 0 });
    const dB = eqB.rollDropForEnemy({ kind: "boss" }, 20, { rareLuckBonus: 0.85 });
    if (dA.some((x) => x.rarity === "mythic")) mythicBase++;
    if (dB.some((x) => x.rarity === "mythic")) mythicLucky++;
  }
  assert.ok(
    mythicLucky > mythicBase,
    `Boss mythic drops increase with rareLuckBonus (lucky=${mythicLucky} > base=${mythicBase})`
  );

  // 4. P1: magic Apex branch adds combat stats & defense Apex branch contributes to Max Mana
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  const apexWolf = new Creature(600, 560);
  apexWolf.syncCombatStats(village);
  const baseMaxHp = apexWolf.maxHp;
  const baseAtk = apexWolf.atk;
  apexWolf.apexUpgrades.magic = 8;
  apexWolf.syncCombatStats(village);
  assert.ok(apexWolf.maxHp > baseMaxHp, "magic Lv.8 grants MaxHP bonus");
  assert.ok(apexWolf.atk > baseAtk, "magic Lv.8 grants ATK bonus");
  assert.ok(apexWolf.equipStats.spellPower >= 32, "magic Lv.8 grants +32% spellPower");

  const defWolf = new Creature(600, 560);
  const manaNoDef = village.getMaxManaBreakdown(defWolf).apexBonus;
  defWolf.apexUpgrades.defense = 8;
  const manaWithDef = village.getMaxManaBreakdown(defWolf).apexBonus;
  assert.equal(manaWithDef - manaNoDef, 160, "defense Lv.8 adds +160 apexBonus to Max Mana breakdown");

  // 5. P1: pirate_shaman caps Boss heal to 4.5% MaxHP & void_archmage uses interruptible void_portal cast
  const island = {
    centerX: 1200,
    centerY: 900,
    radiusX: 700,
    radiusY: 500,
    isOnLand: () => true,
    clampToLand: (x, y) => ({ x, y }),
    getIslandField: () => 0.4,
  };
  const shaman = new Enemy({ kind: "pirate_shaman", x: 600, y: 650, sprites: {} });
  shaman.hasLanded = true;
  shaman.shamanHealCd = 0.05;
  const boss = new Enemy({ kind: "boss", x: 620, y: 650, maxHp: 10000, sprites: {} });
  boss.hasLanded = true;
  boss.hp = 5000;
  shaman.update(0.1, { island, creature: wolf, villagers: [], village, resources: [], militia: [], allies: [shaman, boss] });
  assert.equal(boss.hp, 5450, "Pirate Shaman heals Boss by capped 4.5% MaxHP (+450), not 14% (+1400)");

  const archmage = new Enemy({ kind: "boss", milestoneBossId: "void_archmage", x: 650, y: 650, maxHp: 5000, sprites: {} });
  archmage.hasLanded = true;
  archmage.milestoneSkillCd = 0.05;
  archmage.bossSkillCooldown = 99;
  archmage.update(0.1, { island, creature: wolf, villagers: [], village, resources: [], militia: [], allies: [archmage] });
  assert.equal(archmage.bossCastState, "void_portal", "void_archmage starts interruptible void_portal windup");
  assert.equal(archmage.pendingMilestoneSummons, false, "void_archmage does not instantly summon before cast finishes");
  const interrupted = archmage.interruptBossCast({ village });
  assert.equal(interrupted, true, "void_portal can be interrupted by Lightning/Meteor");
  assert.equal(archmage.bossCastState, null);

  // 6. P1: devotionFaithBonusPct boosts passive faith when devoted, and alignment -10 does not get full +25% Evil ATK
  const goodV = new VillageManager(new TownAltar(600, 500, {}), {});
  const goodW = new Creature(600, 560);
  goodW.alignment = 45;
  goodV.villagePulse = { devotion: 75, dread: 10 };
  goodV.mana = 0;
  goodV.update(1.0, null, goodW, [], null, null, "sunny", "spring");
  const devotedGoodMana = goodV.mana;

  const lowDevV = new VillageManager(new TownAltar(600, 500, {}), {});
  lowDevV.villagePulse = { devotion: 50, dread: 10 };
  lowDevV.mana = 0;
  lowDevV.update(1.0, null, goodW, [], null, null, "sunny", "spring");
  assert.ok(devotedGoodMana > lowDevV.mana * 1.25, "Devoted Good village benefits from both pulse and devotionFaithBonusPct");

  const neuWolf = new Creature(600, 560);
  neuWolf.alignment = 0;
  neuWolf.syncCombatStats(null);
  const atkZero = neuWolf.atk;
  neuWolf.alignment = -10;
  neuWolf.syncCombatStats(null);
  const atkLightEvil = neuWolf.atk;
  neuWolf.alignment = -35;
  neuWolf.syncCombatStats(null);
  const atkFullEvil = neuWolf.atk;
  assert.ok(atkLightEvil > atkZero && atkLightEvil < atkFullEvil, "Alignment -10 gets transition ATK (< full Evil doctrine +25%)");

  // 7. P2: Divine Feast preserves alignment, zero waves.waveActive in main.js, wolfTagAlertDot uses Endless Forge, sw v61
  const feastWolf = new Creature(600, 560);
  feastWolf.alignment = 35;
  feastWolf.equipment.essence = 50;
  const fRes = feastWolf.feedDivineFeast(2, { rng: () => 0.1 });
  assert.equal(fRes.ok, true);
  assert.equal(feastWolf.alignment, 35, "Divine Feast preserves cultivated alignment");

  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiHudSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.equal(mainSrc.includes("this.waves.waveActive"), false, "main.js no longer reads nonexistent waves.waveActive");
  assert.equal(uiHudSrc.includes("btnEndlessArmor"), false, "Dead Endless Forge UI removed from ui_hud.js");
  assert.match(swSrc, /bw2pixel-cache-v(6[1-9]|[7-9]\d)/, "sw.js cache bumped to v61+");
});

test("76. Random Providence Phase 1: Petition echoes & marks, Decree lock, Wild Spark mutations, and persistence", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { SoulSystem, WOLF_WILD_MUTATIONS, Villager, TownAltar, VillageManager, Creature, Enemy } = sb.BW2;

  // 1. SoulSystem dynamic echoes & 4 wild mutations
  assert.equal(Object.keys(WOLF_WILD_MUTATIONS).length, 4, "4 WOLF_WILD_MUTATIONS exported");
  const goodEcho = SoulSystem.buildPetitionEcho("good", { villagerName: "An", kind: "feed" });
  const evilEcho = SoulSystem.buildPetitionEcho("evil", { villagerName: "Bình", kind: "rain" });
  const ign1Echo = SoulSystem.buildPetitionEcho("ignored", { villagerName: "Cúc", ignoredCount: 1 });
  const ign2Echo = SoulSystem.buildPetitionEcho("ignored", { villagerName: "Cúc", ignoredCount: 2 });
  assert.ok(goodEcho && goodEcho.title && goodEcho.effect.devotion > 0, "Good petition echo grants devotion");
  assert.ok(evilEcho && evilEcho.effect.dread > 0, "Evil petition echo raises dread");
  assert.ok(ign1Echo && ign1Echo.effect.devotion < 0 && !ign1Echo.effect.spawnRaiders, "1st ignored petition shifts pulse without raiders");
  assert.ok(ign2Echo && ign2Echo.effect.spawnRaiders === 1, "2nd+ ignored petition spawns sea raiders");

  const queue = [];
  const queued = SoulSystem.queueDynamicEcho(queue, ign2Echo, 3);
  assert.ok(queued && queued.isDynamic && queued.triggerWave >= 4, "queueDynamicEcho schedules future wave");
  assert.equal(SoulSystem.popDueDelayedEcho(queue, 3), null, "Not due on same wave");
  const popped = SoulSystem.popDueDelayedEcho(queue, queued.triggerWave);
  assert.ok(popped && popped.effect && popped.effect.spawnRaiders === 1, "popDueDelayedEcho resolves customEcho when due");

  // 2. Villager devotedMark (+15%) and resentfulMark (-10%) work speed
  const baseV = new Villager({ name: "Base", x: 600, y: 600 });
  const devV = new Villager({ name: "Devoted", x: 600, y: 600, devotedMark: true });
  const resV = new Villager({ name: "Resentful", x: 600, y: 600, resentfulMark: true });
  assert.equal(baseV.getWorkSpeedMult(), 1.0);
  assert.ok(Math.abs(devV.getWorkSpeedMult() - 1.15) < 0.001, "devotedMark gives +15% work speed");
  assert.ok(Math.abs(resV.getWorkSpeedMult() - 0.9) < 0.001, "resentfulMark gives -10% work speed");

  // 3. answerDecree Pulse shifts, forbidDecreeCount, Sacred Decree lock, and Wild Spark mutations (every 3 'free', cap 3)
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  village.villagePulse = { devotion: 50, dread: 20 };
  const wolf = new Creature(600, 560);
  wolf.bond = 50;

  wolf.pendingQuestion = { action: "HELP_VILLAGE", plan: { nextState: "IDLE", action: "HELP_VILLAGE" } };
  assert.equal(wolf.answerDecree("allow", { village }), true);
  assert.equal(village.villagePulse.devotion, 54, "Allowing good act increases village devotion");

  wolf.pendingQuestion = { action: "ENTERTAIN_VILLAGERS", plan: { nextState: "IDLE", action: "ENTERTAIN_VILLAGERS" } };
  const bondBeforeForbid = wolf.bond;
  assert.equal(wolf.answerDecree("forbid", { village }), true);
  assert.equal(wolf.forbidDecreeCount, 1, "forbidDecreeCount increments on forbid");
  assert.equal(wolf.bond, bondBeforeForbid - 4, "Forbidding a good act reduces Wolf bond by 4");

  const lockRes = wolf.cycleHabitDecree("HELP_VILLAGE");
  assert.equal(lockRes.ok, false, "cycleHabitDecree is locked by default");
  assert.equal(lockRes.locked, true, "cycleHabitDecree signals locked: true");
  assert.equal(wolf.habitDecrees.HELP_VILLAGE, "allow", "Locked decree stays unchanged");
  const forcedNext = wolf.cycleHabitDecree("HELP_VILLAGE", { force: true });
  assert.equal(forcedNext, "forbid", "Explicit { force: true } still cycles decree");

  // 12 'free' decrees awaken 3 distinct mutations (at 3, 6, 9) and cap at 3
  const rngVals = [0.05, 0.35, 0.65, 0.95];
  let rngIdx = 0;
  for (let i = 1; i <= 12; i++) {
    wolf.pendingQuestion = { action: "EXPLORE_BEACH", plan: { nextState: "IDLE", action: "EXPLORE_BEACH" } };
    wolf.answerDecree("free", { village, wave: i, rng: () => rngVals[rngIdx++ % rngVals.length] });
    if (i === 3) assert.equal(wolf.wildMutations.length, 1, "3rd 'free' decree awakens 1st wild mutation");
    if (i === 6) assert.equal(wolf.wildMutations.length, 2, "6th 'free' decree awakens 2nd wild mutation");
    if (i === 9) assert.equal(wolf.wildMutations.length, 3, "9th 'free' decree awakens 3rd wild mutation");
  }
  assert.equal(wolf.wildSparkCount, 12);
  assert.equal(wolf.wildMutations.length, 3, "Wild mutations are capped at 3 per run");
  assert.equal(new Set(wolf.wildMutations).size, 3, "All awakened wild mutations are unique");

  // 4. night_prowler, pack_sentinel, and storm_born combat effects
  const npWolf = new Creature(600, 560);
  npWolf.wildMutations = ["night_prowler"];
  npWolf._isNightNow = false;
  npWolf.hp = npWolf.maxHp;
  npWolf.syncCombatStats(null);
  const dayAtk = npWolf.atk;
  const daySpd = npWolf.speed;
  npWolf._isNightNow = true;
  npWolf.syncCombatStats(null);
  assert.ok(npWolf.atk > dayAtk * 1.12, "night_prowler boosts ATK at night");
  assert.ok(npWolf.speed > daySpd * 1.1, "night_prowler boosts speed at night");
  npWolf._isNightNow = false;
  npWolf.hp = Math.round(npWolf.maxHp * 0.5);
  npWolf.syncCombatStats(null);
  assert.ok(npWolf.atk > dayAtk * 1.12, "night_prowler also triggers below 65% HP during daytime");

  const psWolf = new Creature(600, 560);
  psWolf.alignment = 0;
  psWolf.wildMutations = ["pack_sentinel", "storm_born"];
  psWolf.holyAuraHealCd = 0;
  const militia = { alive: true, x: 650, y: 560, hp: 50, maxHp: 100 };
  const dummyEnemy = new Enemy({ kind: "raider", x: 620, y: 560, maxHp: 2000, sprites: {} });
  dummyEnemy.hasLanded = true;
  const origRandom = Math.random;
  Math.random = () => 0.05; // triggers storm_born (< 0.18)
  try {
    psWolf.pendingStrike = { kind: "combat", target: dummyEnemy, reach: 90 };
    psWolf.resolvePendingStrike({
      island: { centerX: 600, centerY: 560, radiusX: 600, radiusY: 400, isOnLand: () => true, clampToLand: (x, y) => ({ x, y }) },
      enemies: [dummyEnemy],
      militia: [militia],
      village,
      villagers: [],
      resources: [],
    });
  } finally {
    Math.random = origRandom;
  }
  assert.ok(militia.hp > 50, "pack_sentinel heals nearby militia on melee hit even for Neutral wolf");
  assert.ok(dummyEnemy.stunTimer > 0, "storm_born procs lightning shock stun on melee hit");

  // 5. Persistence & cache bump verification
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(saveSrc.includes("devotedMark") && saveSrc.includes("resentfulMark"), "save_system persists villager fate marks");
  assert.ok(saveSrc.includes("wildSparkCount") && saveSrc.includes("wildMutations") && saveSrc.includes("forbidDecreeCount"), "save_system persists wild mutations and forbid counter");
  assert.ok(saveSrc.includes("ignoredPetitionsCount"), "save_system persists ignoredPetitionsCount");
  assert.ok(/js\/soul_system\.js\?v=([3-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v3+");
  assert.ok(/js\/main\.js\?v=(6[2-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v62+");
  assert.match(sw, /bw2pixel-cache-v(6[2-9]|[7-9]\d)/, "sw.js bumped to v62+");
});

test("77. Random Providence Phase 2: 6 Seasonal Omens, Silence Echoes, Pulse Threshold Covenants, and v63 persistence", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { SoulSystem, SEASONAL_OMENS, Villager, TownAltar, VillageManager, Creature, Enemy } = sb.BW2;

  // 1. 6 Seasonal Omens & non-repeating rollSeasonalOmen
  const omenIds = Object.keys(SEASONAL_OMENS);
  assert.equal(omenIds.length, 6, "Exactly 6 SEASONAL_OMENS exported");
  for (const prevId of omenIds) {
    const next = SoulSystem.rollSeasonalOmen(prevId, () => 0.42);
    assert.ok(next && next.id && next.id !== prevId, `rollSeasonalOmen(${prevId}) never repeats immediately`);
  }

  // 2. Silence Echoes on Grey Dilemma timeout (1st vs 2nd+)
  const sil1 = SoulSystem.buildSilenceEcho({ dilemmaTitle: "Thuyền Đắm", wave: 2, ignoredCount: 1, rng: () => 0.2 });
  const sil2 = SoulSystem.buildSilenceEcho({ dilemmaTitle: "Thuyền Đắm", wave: 3, ignoredCount: 2, rng: () => 0.2 });
  assert.ok(sil1 && sil1.effect.devotion < 0 && !sil1.effect.spawnRaiders, "1st silence echo penalizes devotion without raiders");
  assert.ok(sil2 && sil2.effect.spawnRaiders === 1, "2nd+ silence echo summons 1 raider");

  // 3. Village Pulse Threshold Covenants (once per season token)
  const evDev = SoulSystem.evaluatePulseThresholdEvent({ devotion: 86, dread: 14 }, -1, 1);
  assert.equal(evDev.kind, "devoted_lantern", "High devotion triggers Devoted Lantern covenant");
  assert.equal(evDev.effect.grantDevotedMark, true);
  assert.equal(
    SoulSystem.evaluatePulseThresholdEvent({ devotion: 86, dread: 14 }, 1, 1),
    null,
    "Same seasonCount token prevents repeat firing"
  );
  const evDread = SoulSystem.evaluatePulseThresholdEvent({ devotion: 45, dread: 78 }, 1, 2);
  assert.equal(evDread.kind, "dread_tribute", "High dread triggers Dread Tribute covenant");
  assert.equal(evDread.effect.spawnRaiders, 1);
  const evCold = SoulSystem.evaluatePulseThresholdEvent({ devotion: 24, dread: 35 }, 2, 3);
  assert.equal(evCold.kind, "cold_faith", "Low devotion triggers Cold Faith covenant");

  // 4. Seasonal Omen gameplay effects across Village, Villager, and Creature
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  village.villagePulse = { devotion: 50, dread: 20 };

  // ancestral_whisper scales Village Pulse shifts by 1.35x
  village.activeOmenId = "ancestral_whisper";
  village.shiftPulse(+4, -2);
  assert.equal(village.villagePulse.devotion, 55, "ancestral_whisper scales +4 devotion to +5");
  assert.equal(village.villagePulse.dread, 17, "ancestral_whisper scales -2 dread to -3");

  // spirit_mist discounts rain/lightning spell cost & boosts passive faith regen
  village.activeOmenId = null;
  const baseRainCost = village.getSpellCost("rain");
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  const baseFaithPerSec = village.mana;

  village.activeOmenId = "spirit_mist";
  assert.ok(village.getSpellCost("rain") < baseRainCost, "spirit_mist reduces rain spell cost");
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  assert.ok(village.mana > baseFaithPerSec * 1.2, "spirit_mist boosts passive faith regen by +28%");

  // golden_monsoon boosts Villager work speed & devotedMark passive faith
  village.activeOmenId = "golden_monsoon";
  const devVillager = new Villager({ name: "Lan", x: 600, y: 600, devotedMark: true });
  devVillager._omenWorkMult = SEASONAL_OMENS.golden_monsoon.workSpeedMult;
  assert.ok(Math.abs(devVillager.getWorkSpeedMult() - 1.15 * 1.2) < 0.001, "golden_monsoon stacks 1.2x with devotedMark 1.15x");
  village.mana = 0;
  village.update(1.0, null, null, [devVillager], null, null, "sunny", "spring");
  assert.ok(village.mana > baseFaithPerSec + 0.3, "golden_monsoon grants extra passive faith from devoted villagers");

  // blood_tide boosts Wolf ultCharge gain by 1.2x
  const wolf = new Creature(600, 560);
  wolf.ultCharge = 0;
  wolf._activeOmen = SEASONAL_OMENS.blood_tide;
  wolf.addUltCharge(10);
  assert.equal(wolf.ultCharge, 12, "blood_tide amplifies ultCharge gain by 1.2x");

  // starfall_omen splashes nearby enemies on melee strike
  const starWolf = new Creature(600, 560);
  starWolf._activeOmen = SEASONAL_OMENS.starfall_omen;
  const e1 = new Enemy({ kind: "raider", x: 620, y: 560, maxHp: 2000, sprites: {} });
  const e2 = new Enemy({ kind: "raider", x: 660, y: 560, maxHp: 2000, sprites: {} });
  e1.hasLanded = true;
  e2.hasLanded = true;
  const origRandom = Math.random;
  Math.random = () => 0.05; // triggers starfall_omen (< 0.12)
  try {
    starWolf.pendingStrike = { kind: "combat", target: e1, reach: 90 };
    starWolf.resolvePendingStrike({
      island: { centerX: 600, centerY: 560, radiusX: 600, radiusY: 400, isOnLand: () => true, clampToLand: (x, y) => ({ x, y }) },
      enemies: [e1, e2],
      militia: [],
      village,
      villagers: [],
      resources: [],
    });
  } finally {
    Math.random = origRandom;
  }
  assert.ok(e2.hp < e2.maxHp, "starfall_omen splashes AoE star damage to nearby secondary enemy");

  // 5. Persistence, HUD badge, and v63 cache checks
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(
    saveSrc.includes("activeOmenId") && saveSrc.includes("ignoredDilemmasCount") && saveSrc.includes("pulseOmenSeasonToken"),
    "save_system persists Phase 2 fields"
  );
  assert.ok(uiSrc.includes("this.getActiveOmen"), "ui_hud renders active Seasonal Omen on seasonBadge");
  assert.ok(/js\/soul_system\.js\?v=([4-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v4+");
  assert.ok(/js\/main\.js\?v=(6[3-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v63+");
  assert.match(sw, /bw2pixel-cache-v(6[3-9]|[7-9]\d)/, "sw.js bumped to v63+");
});

test("78. Random Providence Phase 3: Fate Follow-up chains, 6 Island Endings, Endless buffs, Chronicle, and v64 records", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { SoulSystem, FATE_FOLLOWUP_DILEMMAS, ISLAND_ENDINGS, Villager, TownAltar, VillageManager, Creature } = sb.BW2;

  // 1. Fate Follow-up chains personalized by past choices + delayed echo compatibility
  assert.ok(FATE_FOLLOWUP_DILEMMAS.length >= 3, "At least 3 FATE_FOLLOWUP_DILEMMAS exported");
  const shipReturnGood = SoulSystem.pickGreyDilemma(null, null, {
    seenIds: ["shipwreck"],
    fateChoices: { shipwreck: "compassionate" },
    wave: 4,
    preferFollowup: true,
    rng: () => 0.1,
  });
  assert.equal(shipReturnGood.id, "shipwreck_return", "Unlocks shipwreck_return follow-up at wave >= 3");
  assert.equal(shipReturnGood.pastBranch, "compassionate");
  assert.ok(shipReturnGood.desc.includes("cờ lễ trắng"), "Follow-up desc reflects compassionate shipwreck past");

  const shipReturnEvil = SoulSystem.buildFateFollowupDilemma("shipwreck_return", { shipwreck: "ruthless" });
  assert.ok(shipReturnEvil.desc.includes("tịch thu"), "Follow-up desc reflects ruthless shipwreck past");

  const fQueue = [];
  const fQueued = SoulSystem.queueDelayedEcho(fQueue, "shipwreck_return", "compassionate", 4);
  assert.ok(fQueued && fQueued.triggerWave === 5, "queueDelayedEcho supports FATE_FOLLOWUP_DILEMMAS");
  const fPopped = SoulSystem.popDueDelayedEcho(fQueue, 5);
  assert.ok(fPopped && fPopped.effect.lootRarity === "epic", "popDueDelayedEcho resolves follow-up echo");

  // 2. All 6 Island Endings resolve distinctly based on run history
  assert.equal(Object.keys(ISLAND_ENDINGS).length, 6, "Exactly 6 ISLAND_ENDINGS exported");
  assert.equal(SoulSystem.resolveIslandEnding({ totalIgnored: 4 }).id, "silent_veil");
  assert.equal(SoulSystem.resolveIslandEnding({ wildMutationsCount: 2 }).id, "wild_providence");
  assert.equal(SoulSystem.resolveIslandEnding({ doctrineId: "good", devotion: 80, dread: 15 }).id, "sanctuary_of_dawn");
  assert.equal(SoulSystem.resolveIslandEnding({ doctrineId: "evil", devotion: 35, dread: 65 }).id, "obsidian_dominion");
  assert.equal(SoulSystem.resolveIslandEnding({ doctrineId: "neutral", devotion: 55, dread: 25 }).id, "iron_republic");
  assert.equal(SoulSystem.resolveIslandEnding({ doctrineId: "good", devotion: 55, dread: 40 }).id, "mythic_harmony");

  // 3. Chronicle append deduplicates and caps at 16 entries
  const chron = [];
  for (let i = 1; i <= 20; i++) {
    SoulSystem.appendChronicleEntry(chron, { wave: i, icon: "📜", text: `Mốc ${i}` });
  }
  SoulSystem.appendChronicleEntry(chron, { wave: 20, icon: "📜", text: "Mốc 20" });
  assert.equal(chron.length, 16, "Chronicle caps cleanly at 16 entries without duplicate tail");

  // 4. Endless Ending buffs apply across Village, Villager, and Creature
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  const baseFaith = village.mana;
  village.islandEndingId = "sanctuary_of_dawn";
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  assert.ok(village.mana > baseFaith * 1.12, "sanctuary_of_dawn boosts Endless passive faith regen (+15%)");

  const wolf = new Creature(600, 560);
  wolf.growth = 60;
  wolf.syncCombatStats(null);
  const baseAtk = wolf.atk;
  wolf._endingBuff = ISLAND_ENDINGS.obsidian_dominion.buffs;
  wolf.syncCombatStats(null);
  assert.ok(wolf.atk > baseAtk * 1.1, "obsidian_dominion boosts Endless Wolf ATK (+12%)");
  wolf.ultCharge = 0;
  wolf.addUltCharge(20);
  assert.equal(wolf.ultCharge, 23, "obsidian_dominion boosts Endless ultCharge gain (+15%)");

  const v = new Villager({ name: "Minh", x: 600, y: 600 });
  village.islandEndingId = "iron_republic";
  v._omenWorkMult = village.getEndingBuffs().workSpeedMult;
  assert.ok(Math.abs(v.getWorkSpeedMult() - 1.15) < 0.001, "iron_republic boosts Endless villager work speed (+15%)");

  // 5. Persistence, Records UI, Victory UI, and v64 cache bump checks
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(
    saveSrc.includes("unlockedEndings") && saveSrc.includes("islandEndingId") && saveSrc.includes("fateChoices"),
    "save_system persists endings, fateChoices, chronicle, and unlockedEndings records"
  );
  assert.ok(mainSrc.includes("recordEndingUnlocked("), "main.js records unlocked Island Endings");
  assert.ok(uiSrc.includes("resolveIslandEnding") && uiSrc.includes("recEndingsGrid"), "ui_hud renders endings in victory and records modals");
  assert.ok(html.includes('id="recEndingsGrid"') && html.includes('id="recEndingCount"'), "index.html includes 6 Island Endings gallery");
  assert.ok(/js\/soul_system\.js\?v=([5-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v5+");
  assert.ok(/js\/main\.js\?v=(6[4-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v64+");
  assert.match(sw, /bw2pixel-cache-v(6[4-9]|[7-9]\d)/, "sw.js bumped to v64+");
});

test("79. Causality Package A: causeOrigin, spoiler-free omenHint, priority 1/wave echo pacing, God Hand Karma, and Mind Chronicle UI", () => {
  const sb = loadBrowserScripts(["js/soul_system.js"]);
  const { SoulSystem } = sb.BW2;

  // 1. Priority-aware popDueDelayedEcho + causeOrigin + spoiler-free omenHint
  const queue = [];
  const petSpec = SoulSystem.buildPetitionEcho("good", { villagerName: "An", petKind: "feed", wave: 2, rng: () => 0.1 });
  const qPet = SoulSystem.queueDynamicEcho(queue, petSpec, 2); // priority 1, triggerWave 3
  const qDilemma = SoulSystem.queueDelayedEcho(queue, "shipwreck", "compassionate", 2); // priority 2
  const wrathSpec = SoulSystem.buildGodHandKarmaEcho("wrath", { wave: 2, tier: 1, reason: "giáng sét trúng xóm làng" });
  const qKarma = SoulSystem.queueDynamicEcho(queue, wrathSpec, 2); // priority 3, triggerWave 3

  assert.ok(qPet.causeOrigin && qPet.causeOrigin.includes("An"), "Petition echo carries villager causeOrigin");
  assert.ok(qDilemma.causeOrigin && qDilemma.causeOrigin.includes("Đợt 2"), "Dilemma echo carries wave causeOrigin");
  assert.ok(qKarma.causeOrigin && qKarma.causeOrigin.includes("giáng sét"), "Karma echo carries action causeOrigin");

  for (const item of [qPet, qDilemma, qKarma]) {
    assert.ok(typeof item.omenHint === "string" && item.omenHint.length > 10, "Each echo has atmospheric omenHint");
    assert.equal(/\d|%/.test(item.omenHint), false, `omenHint must contain zero numbers/%: ${item.omenHint}`);
  }

  // pickPendingOmenHint surfaces highest-priority (priority 3 wrath karma) hint first
  assert.equal(SoulSystem.pickPendingOmenHint(queue), qKarma.omenHint, "pickPendingOmenHint prioritizes highest-weight echo");

  // popDueDelayedEcho at wave 5 pops priority 3 -> priority 2 -> priority 1 in strict priority order
  const pop1 = SoulSystem.popDueDelayedEcho(queue, 5);
  assert.equal(pop1.sourceDilemmaId, "god_wrath", "Highest priority (3) God Hand Karma pops first");
  assert.ok(pop1.causeOrigin.includes("giáng sét"), "Popped echo preserves causeOrigin");
  assert.equal(pop1.effect.grantResentfulMark, true, "Wrath karma echo applies resentfulMark");

  const pop2 = SoulSystem.popDueDelayedEcho(queue, 5);
  assert.equal(pop2.sourceDilemmaId, "shipwreck", "Priority 2 Grey Dilemma pops second");
  assert.ok(pop2.causeOrigin && pop2.causeOrigin.includes("Đợt 2"), "Popped dilemma echo preserves causeOrigin");

  const pop3 = SoulSystem.popDueDelayedEcho(queue, 5);
  assert.equal(pop3.sourceDilemmaId, "petition_good", "Priority 1 Petition pops third");
  assert.equal(SoulSystem.pickPendingOmenHint(queue), null, "Empty queue returns null omenHint");

  // 2. Mercy God Hand Karma echo grants devotedMark + altarHeal
  const mercySpec = SoulSystem.buildGodHandKarmaEcho("mercy", { wave: 4, tier: 2, reason: "tưới mưa giải hạn" });
  assert.equal(mercySpec.priority, 3);
  assert.equal(mercySpec.effect.grantDevotedMark, true);
  assert.ok(mercySpec.effect.altarHeal > 0 && mercySpec.effect.mana > 0);
  assert.equal(/\d|%/.test(mercySpec.omenHint), false, "Mercy omenHint contains zero numbers");

  // 3. Pacing, Mind Chronicle UI, Save persistence, and v65 cache checks
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(mainSrc.includes("this.lastEchoResolvedWave === clearedWave"), "main.js enforces max 1 delayed echo per wave");
  assert.ok(mainSrc.includes("recordGodHandKarma("), "main.js implements recordGodHandKarma");
  assert.ok(uiSrc.includes("pickPendingOmenHint") && uiSrc.includes("mindChronicleList"), "ui_hud renders omen hint & Chronicle in Mind panel");
  assert.ok(html.includes('id="mindForeshadow"') && html.includes('id="mindChronicleList"'), "index.html includes Mind Foreshadow & Chronicle elements");
  assert.ok(saveSrc.includes("lastEchoResolvedWave") && saveSrc.includes("godHandKarma"), "save_system persists echo pacing & God Hand karma");
  assert.ok(/js\/soul_system\.js\?v=([6-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v6+");
  assert.ok(/js\/main\.js\?v=(6[5-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v65+");
  assert.match(sw, /bw2pixel-cache-v(6[5-9]|[7-9]\d)/, "sw.js bumped to v65+");
});

test("80. Causality Package B: 6 Fate Follow-up chains, 3 Island Boons, Sea Karma, Wolf Defiance, living Villager behaviors, and v66 persistence", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { SoulSystem, FATE_FOLLOWUP_DILEMMAS, ISLAND_BOONS, Villager, TownAltar, VillageManager, Creature } = sb.BW2;

  // 1. Expanded 6 Fate Follow-up chains with personalized memory descriptions
  assert.equal(FATE_FOLLOWUP_DILEMMAS.length, 6, "6 FATE_FOLLOWUP_DILEMMAS exported");
  const tradersFollow = SoulSystem.buildFateFollowupDilemma("traders_guild_return", { refugee_traders: "compassionate" });
  const pearlFollow = SoulSystem.buildFateFollowupDilemma("pearl_tide_reckoning", { ocean_pearl: "ruthless" });
  const mercFollow = SoulSystem.buildFateFollowupDilemma("mercenary_oath_return", { mercenary_ship: "pragmatic" });
  assert.ok(tradersFollow.desc.includes("che chở"), "traders_guild_return reflects compassionate past");
  assert.ok(pearlFollow.desc.includes("chiếm đoạt"), "pearl_tide_reckoning reflects ruthless past");
  assert.ok(mercFollow.desc.includes("hợp đồng cũ"), "mercenary_oath_return reflects pragmatic past");

  // 2. 3 Island Boons & live bonuses across Village, Villager, and Creature
  assert.equal(Object.keys(ISLAND_BOONS).length, 3, "3 ISLAND_BOONS exported");
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  const baseRain = village.getSpellCost("rain");
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  const baseFaith = village.mana;

  village.islandBoons = ["allied_harbor", "forged_pact"];
  assert.ok(village.getSpellCost("rain") < baseRain, "forged_pact reduces rain spell cost (-10%)");
  village.mana = 0;
  village.update(1.0, null, null, [], null, null, "sunny", "spring");
  assert.ok(village.mana > baseFaith * 1.1, "allied_harbor boosts passive faith regen (+12%)");

  const wolf = new Creature(600, 560);
  wolf.growth = 60;
  wolf.syncCombatStats(null);
  const baseAtk = wolf.atk;
  wolf._boonBuff = SoulSystem.computeIslandBoonBonuses(["iron_scar"]);
  wolf.syncCombatStats(null);
  assert.ok(wolf.atk > baseAtk * 1.08, "iron_scar boosts Wolf ATK (+10%)");
  wolf.ultCharge = 0;
  wolf.addUltCharge(25);
  assert.ok(Math.abs(wolf.ultCharge - 28) < 0.001, "iron_scar boosts Wolf ultCharge gain (+12%)");

  // 3. Sea Karma axis: sea_grace, sea_calm, sea_wrath
  assert.equal(SoulSystem.shiftSeaKarma(95, 20), 100, "shiftSeaKarma clamps upper bound at 100");
  assert.equal(SoulSystem.shiftSeaKarma(-95, -20), -100, "shiftSeaKarma clamps lower bound at -100");
  const grace = SoulSystem.computeSeaKarmaState(40);
  const calm = SoulSystem.computeSeaKarmaState(0);
  const wrath = SoulSystem.computeSeaKarmaState(-45);
  assert.equal(grace.id, "sea_grace");
  assert.ok(grace.treasureCadenceMult < 1 && grace.krakenStalkMult > 1, "sea_grace speeds treasures & calms Kraken");
  assert.equal(calm.id, "sea_calm");
  assert.equal(wrath.id, "sea_wrath");
  assert.ok(wrath.krakenStalkMult < 1 && wrath.diamondMult > 1 && wrath.rareLuckBonus > 0, "sea_wrath hastens Kraken & boosts loot");

  // 4. Wolf Defiance event builder
  const defEv = SoulSystem.buildWolfDefianceDilemma("EAT_GRAIN", "Ăn Lúa");
  assert.equal(defEv.id, "wolf_defiance");
  assert.equal(defEv.isWolfDefiance, true);
  assert.equal(defEv.defianceActKey, "EAT_GRAIN");
  assert.ok(defEv.choices.compassionate.title.includes("Ăn Lúa"), "Compassionate choice unlocks specific forbidden decree");

  // 5. Living Villager _resentSlowTimer contagion & boon work speed
  const v = new Villager({ name: "Tú", x: 600, y: 600 });
  assert.equal(v.getWorkSpeedMult(), 1.0);
  v._resentSlowTimer = 6.0;
  assert.ok(Math.abs(v.getWorkSpeedMult() - 0.85) < 0.001, "_resentSlowTimer slows nearby villager by 0.85x");

  // 6. Persistence, HUD display, Festival healing, and v66 cache checks
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(
    mainSrc.includes("triggerWolfDefianceEvent(") && mainSrc.includes("grantIslandBoon(") && mainSrc.includes("healedV.resentfulMark = false"),
    "main.js wires Wolf Defiance, Island Boons, and Festival resentment healing"
  );
  assert.ok(uiSrc.includes("getSeaKarmaState") && uiSrc.includes("ISLAND_BOONS"), "ui_hud renders Sea Karma and Island Boons");
  assert.ok(saveSrc.includes("seaKarma") && saveSrc.includes("islandBoons") && saveSrc.includes("wolfDefianceTriggered"), "save_system persists Package B state");
  assert.ok(/js\/soul_system\.js\?v=([7-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v7+");
  assert.ok(/js\/main\.js\?v=(6[6-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v66+");
  assert.match(sw, /bw2pixel-cache-v(6[6-9]|[7-9]\d)/, "sw.js bumped to v66+");
});

test("81. Mechanics Audit Fixes: wave no-skip on load/rebuild, post-buff HP/Mana restore, debug hotkey gate, Fate Follow-up dedup, modal pause & v67 cache", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { SoulSystem, SaveSystemMixin, TownAltar, VillageManager, Creature, WaveManager } = sb.BW2;

  // 1. Fate Follow-up already resolved in fateChoices MUST NOT repeat even when seenIds is empty
  const pickedAfterResolve = SoulSystem.pickGreyDilemma(null, null, {
    seenIds: [],
    fateChoices: {
      pirate_captive: "compassionate",
      pirate_reckoning: "pragmatic",
    },
    wave: 8,
    preferFollowup: true,
    rng: () => 0.1,
  });
  assert.ok(pickedAfterResolve, "pickGreyDilemma returns a dilemma");
  assert.notEqual(
    pickedAfterResolve.id,
    "pirate_reckoning",
    "Resolved Fate Follow-up in fateChoices must never repeat even after seenDilemmas rotation"
  );

  // 2. loadProgress: mid-wave save (wave 10 active, wavesCleared 9) clamps waveNumber -> 9 so Wave 10 Boss is never skipped
  //    AND preserves post-buff Wolf HP / Village Mana after restoring activeOmenId, islandEndingId, islandBoons, tribeTraitId, season
  const island = {
    centerX: 600,
    centerY: 500,
    isOnLand: () => true,
    isWalkable: () => true,
    getIslandField: () => 0.3,
    getBeachSpots: () => [{ id: "south", name: "Bãi Nam", spawnX: 600, spawnY: 820, inlandX: 600, inlandY: 700 }],
    getRandomWalkablePoint: () => ({ x: 600, y: 500 }),
  };
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(600, 560);
  wolf.growth = 75;
  const waves = new WaveManager(island, {});
  waves.secondaryBeach = { id: "east" };
  waves.activeModifier = { id: "fog" };

  // Compute expected boosted ATK and maxMana with obsidian_dominion + iron_scar + winter + mystic_sea
  village.tribeTraitId = "mystic_sea";
  village.seasonId = "winter";
  village.recalculateMaxMana(wolf);
  const boostedMaxMana = village.maxMana;
  wolf._seasonId = "winter";
  wolf._endingBuff = SoulSystem.ISLAND_ENDINGS.obsidian_dominion.buffs;
  wolf._boonBuff = SoulSystem.computeIslandBoonBonuses(["iron_scar"]);
  wolf.syncCombatStats(village);
  const boostedAtk = wolf.atk;
  const boostedMaxHp = wolf.maxHp;

  // Reset live objects back to bare state before loading save payload
  village.tribeTraitId = null;
  village.seasonId = "spring";
  wolf._seasonId = "spring";
  wolf._endingBuff = null;
  wolf._boonBuff = null;
  wolf.syncCombatStats(village);
  const bareAtk = wolf.atk;
  assert.ok(boostedAtk > bareAtk, "Test fixture: obsidian_dominion + iron_scar + winter raise Wolf ATK above bare ATK");

  const savePayload = {
    version: 1,
    savedAt: Date.now(),
    difficulty: "normal",
    seasonIndex: 3,
    seasonTimer: 60,
    village: {
      grain: 120,
      wood: 100,
      stone: 80,
      mana: boostedMaxMana,
      altarHp: altar.maxHp,
      buildings: [],
      tribeTraitId: "mystic_sea",
    },
    creature: {
      x: 600,
      y: 560,
      growth: 75,
      hp: boostedMaxHp,
      alignment: 40,
      hunger: 20,
      energy: 90,
      mood: 80,
      bond: 50,
    },
    waves: {
      waveNumber: 10,
      wavesCleared: 9,
      totalKilled: 85,
      countdown: 18,
    },
    meta: {
      islandEndingId: "obsidian_dominion",
      islandBoons: ["iron_scar"],
      activeOmenId: "starfall_omen",
    },
  };

  const store = new Map();
  sb.window.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  sb.window.localStorage.setItem("bw2_dao_than_thoai_save_v1", JSON.stringify(savePayload));
  const mockGame = Object.assign(
    {
      island,
      altar,
      village,
      creature: wolf,
      waves,
      villagers: [],
      militia: [],
      resources: [],
      lootDrops: [],
      trials: [],
      trialIndex: 0,
      weather: { kind: "sunny", timer: 60, duration: 60, lastHarsh: null },
      miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
      getCurrentSeason() {
        const list = [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }];
        return list[this.seasonIndex || 0] || list[0];
      },
      getWeatherMeta() {
        return { duration: 60 };
      },
      getTotalPop() {
        return 10;
      },
      syncActiveOmenToSubsystems() {},
      syncEndingBuffsToSubsystems() {
        this.creature._endingBuff =
          this.islandEndingId && SoulSystem.ISLAND_ENDINGS[this.islandEndingId]
            ? SoulSystem.ISLAND_ENDINGS[this.islandEndingId].buffs
            : null;
      },
      syncIslandBoonsToSubsystems() {
        this.creature._boonBuff = SoulSystem.computeIslandBoonBonuses(this.islandBoons || []);
      },
      syncDifficultyUI() {},
      syncSaveTimeMeta() {},
      recordArchetypeUnlocked() {},
      recordBestWave() {},
      _readTutorialDone() {
        return true;
      },
      createNextEndlessBounty() {
        return null;
      },
      clearAllStrandedVillagers() {},
    },
    SaveSystemMixin
  );

  // Provide minimal shared globals used by SaveSystemMixin
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    SEASON_DURATION: 120,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    MAX_VISIBLE_VILLAGERS: 20,
    makeRng: () => Math.random,
    pickRandom: (arr) => arr[0],
  };

  const loaded = mockGame.loadProgress(savePayload);
  assert.equal(loaded, true, "loadProgress succeeds on valid save payload");
  assert.equal(waves.state, "COUNTDOWN");
  assert.equal(waves.waveNumber, 9, "Mid-wave save (Wave 10 active, 9 cleared) rolls waveNumber back to 9 so Wave 10 Boss is not skipped");
  assert.equal(waves.secondaryBeach, null, "loadProgress clears stale secondaryBeach");
  assert.equal(waves.activeModifier, null, "loadProgress clears stale activeModifier");
  assert.equal(wolf.atk, boostedAtk, "loadProgress syncs Wolf ATK with restored winter season, ending buffs, and island boons");
  assert.equal(wolf.hp, boostedMaxHp, "loadProgress preserves Wolf HP up to post-buff maxHp");
  assert.equal(village.mana, boostedMaxMana, "loadProgress preserves Village Mana up to post-tribe maxMana");

  // 3. Static guardrails for remaining audit fixes across main.js, save_system.js, ui_hud.js, index.html, sw.js
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(
    mainSrc.includes('(e.code === "Equal" || e.code === "NumpadAdd" || e.key === "+") && (this.showDebug || this.debugMode)') &&
      mainSrc.includes('(e.code === "Minus" || e.code === "NumpadSubtract" || e.key === "-") && (this.showDebug || this.debugMode)'),
    "+/- Wolf level hotkeys must be gated behind Debug mode"
  );
  assert.ok(!mainSrc.includes("setSettingsMenuOpen"), "openHandbookModal must not call non-existent setSettingsMenuOpen");
  assert.ok(
    mainSrc.includes("this.challengeDraftOpen") && uiSrc.includes("const wasOpen = Boolean(this.challengeDraftOpen);"),
    "challengeDraftOpen pauses simulation and resets frame clock on close"
  );
  assert.ok(saveSrc.includes("this.closeHandbookModal()"), "resetProgressInPlace closes Handbook modal and unpauses game");
  assert.ok(
    uiSrc.includes('if (typeof this.saveProgress === "function") this.saveProgress();\n      this.victoryModal.classList.remove("hidden");'),
    "showVictoryModal persists islandEndingId via saveProgress()"
  );
  assert.ok(html.includes('data-dock-tab="spell" data-hotkey="⇧E"'), "Spell tab badge matches Shift+E hotkey");
  assert.ok(/js\/soul_system\.js\?v=([8-9]|[1-9]\d)/.test(html), "index.html bumped soul_system.js to v8+");
  assert.ok(/js\/save_system\.js\?v=(1[6-9]|[2-9]\d)/.test(html), "index.html bumped save_system.js to v16+");
  assert.ok(/js\/ui_hud\.js\?v=(2[2-9]|[3-9]\d)/.test(html), "index.html bumped ui_hud.js to v22+");
  assert.ok(/js\/main\.js\?v=(6[7-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v67+");
  assert.match(sw, /bw2pixel-cache-v(6[7-9]|[7-9]\d)/, "sw.js bumped to v67+");
});

test("82) Post-d49f199 Audit: Apex free-milestone refund exploit fix, Rival bossDmgReducePct, independent crowdDrPct, Villager/Militia/Enemy AI & mystic_seeker quirk", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { Creature, TownAltar, VillageManager, Enemy, Villager, MilitiaUnit, Building, SaveSystemMixin } = sb.BW2;

  const island = {
    centerX: 600,
    centerY: 500,
    radiusX: 460,
    radiusY: 320,
    isOnLand: (x, y) => Math.hypot(x - 600, y - 500) <= 300,
    isWalkable: (x, y) => Math.hypot(x - 600, y - 500) <= 300,
    getIslandField: () => 0.3,
    getRandomWalkablePoint: () => ({ x: 600, y: 500 }),
  };
  const altar = new TownAltar(600, 500, {});
  const village = new VillageManager(altar, {});

  // 1. Free milestone capstones MUST NOT generate free diamonds on resetApexUpgrades; paid upgrades refund exact 70%
  const wolfApex = new Creature(600, 520);
  wolfApex.growth = 100;
  wolfApex.equipment.essence = 500;
  const cap1 = wolfApex.unlockRandomMilestoneCapstone(null, null, { rng: () => 0.05 });
  const cap2 = wolfApex.unlockRandomMilestoneCapstone(null, null, { rng: () => 0.5 });
  assert.equal(cap1.ok, true);
  assert.equal(cap2.ok, true);
  assert.equal(wolfApex.getApexSpentDiamonds(), 0, "Free milestone capstones add 0 to apexActualSpentDiamonds");
  assert.equal(wolfApex.apexFreeMilestoneKeys.length, 2, "Records both free milestone keys without duplicates");
  const essenceBeforeFreeReset = wolfApex.equipment.essence;
  const freeReset = wolfApex.resetApexUpgrades(village);
  assert.equal(freeReset.ok, true);
  assert.equal(freeReset.refund, 0, "Resetting free-only Apex upgrades refunds 0 diamonds (no diamond printing exploit)");
  assert.equal(wolfApex.equipment.essence, essenceBeforeFreeReset - 80, "Only deducts 80 diamond reset fee with 0 refund");
  assert.equal(wolfApex.apexActualSpentDiamonds, 0);

  // Paid upgrades accumulate exact apexActualSpentDiamonds and refund 70% of actual spent
  wolfApex.equipment.essence = 1000;
  const cost1 = wolfApex.getApexUpgradeCost("atk").diamond;
  assert.equal(wolfApex.upgradeApexStat("atk", village).ok, true);
  const cost2 = wolfApex.getApexUpgradeCost("atk").diamond;
  assert.equal(wolfApex.upgradeApexStat("atk", village).ok, true);
  const expectedSpent = cost1 + cost2;
  assert.equal(wolfApex.apexActualSpentDiamonds, expectedSpent, "upgradeApexStat tracks exact diamonds spent");
  assert.equal(wolfApex.getApexSpentDiamonds(), expectedSpent);
  // Also grant a free milestone capstone afterward: spent must remain unchanged
  wolfApex.unlockRandomMilestoneCapstone(null, null, { rng: () => 0.01 });
  assert.equal(wolfApex.getApexSpentDiamonds(), expectedSpent, "Subsequent free milestone capstone does not inflate spent diamonds");
  const essenceBeforePaidReset = wolfApex.equipment.essence;
  const paidReset = wolfApex.resetApexUpgrades(village);
  assert.equal(paidReset.ok, true);
  assert.equal(paidReset.totalSpent, expectedSpent);
  assert.equal(paidReset.refund, Math.round(expectedSpent * 0.7));
  assert.equal(wolfApex.equipment.essence, essenceBeforePaidReset - 80 + Math.round(expectedSpent * 0.7));
  assert.equal(wolfApex.apexActualSpentDiamonds, 0, "apexActualSpentDiamonds resets to 0 after resetApexUpgrades");

  // Save backward compatibility: legacy save without apexActualSpentDiamonds loads safely as 0
  const legacyWolf = new Creature(600, 520);
  legacyWolf.apexActualSpentDiamonds = 999;
  const mockLoadGame = Object.assign(
    {
      island,
      altar,
      village,
      creature: legacyWolf,
      waves: {
        waveNumber: 1,
        wavesCleared: 0,
        totalKilled: 0,
        countdown: 60,
        state: "COUNTDOWN",
        enemies: [],
        pendingSpawns: [],
        secondaryBeach: null,
        activeModifier: null,
      },
      villagers: [],
      militia: [],
      resources: [],
      lootDrops: [],
      trials: [],
      trialIndex: 0,
      weather: { kind: "sunny", timer: 60, duration: 60, lastHarsh: null },
      miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
      getCurrentSeason: () => ({ id: "spring" }),
      getWeatherMeta: () => ({ duration: 60 }),
      getTotalPop: () => 4,
      syncActiveOmenToSubsystems() {},
      syncEndingBuffsToSubsystems() {},
      syncIslandBoonsToSubsystems() {},
      syncDifficultyUI() {},
      syncSaveTimeMeta() {},
      recordArchetypeUnlocked() {},
      recordBestWave() {},
      _readTutorialDone: () => true,
      createNextEndlessBounty: () => null,
      clearAllStrandedVillagers() {},
    },
    SaveSystemMixin
  );
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    SEASON_DURATION: 120,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    MAX_VISIBLE_VILLAGERS: 20,
    makeRng: () => Math.random,
    pickRandom: (arr) => arr[0],
  };
  mockLoadGame.loadProgress({
    v: 3,
    savedAt: Date.now(),
    village: { grain: 50, wood: 50, stone: 30, mana: 50, altarHp: altar.maxHp, buildings: [] },
    creature: {
      x: 600,
      y: 520,
      growth: 100,
      hp: 300,
      apexUpgrades: { hp: 8, atk: 8, speed: 0, magic: 0, defense: 0 },
    },
    waves: { waveNumber: 10, wavesCleared: 10, totalKilled: 100, countdown: 30 },
  });
  assert.equal(legacyWolf.apexActualSpentDiamonds, 0, "Legacy save missing apexActualSpentDiamonds defaults safely to 0");
  assert.deepEqual(
    Array.from(legacyWolf.apexFreeMilestoneKeys),
    [],
    "Legacy save missing apexFreeMilestoneKeys defaults safely to []"
  );

  // 2. Creature.takeDamage() applies bossDmgReducePct against Rival Beasts (rival_tiger, rival_bear)
  const makeTestWolf = () => {
    const w = new Creature(600, 520);
    w.growth = 100;
    w.alignment = -40; // Neutralize Light Armor so only base + apex DR applies
    w.bond = 0;
    w.equipStats = { damageReduce: 0, affixes: new Set() };
    w.maxHp = 2000;
    w.hp = 2000;
    return w;
  };
  const rivalTiger = new Enemy({ kind: "rival_tiger", x: 640, y: 520, sprites: {} });
  const rivalBear = new Enemy({ kind: "rival_bear", x: 640, y: 520, sprites: {} });
  assert.equal(rivalTiger.isBossLike(), true);
  assert.equal(rivalBear.isBossLike(), true);

  const wNoBossDr = makeTestWolf();
  wNoBossDr.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
  wNoBossDr.takeDamage(200, { attacker: rivalTiger });
  const dmgNoBossDr = 2000 - wNoBossDr.hp;

  const wWithBossDr = makeTestWolf();
  wWithBossDr.apexUpgrades = { hp: 0, atk: 8, speed: 0, magic: 0, defense: 0 }; // 48% bossDmgReducePct
  wWithBossDr.takeDamage(200, { attacker: rivalTiger });
  const dmgTigerDr = 2000 - wWithBossDr.hp;

  wWithBossDr.hp = 2000;
  wWithBossDr.takeDamage(200, { attacker: rivalBear });
  const dmgBearDr = 2000 - wWithBossDr.hp;

  assert.equal(dmgNoBossDr, 200, "Baseline damage without bossDmgReducePct is 200");
  assert.equal(dmgTigerDr, Math.round(200 * 0.52), "rival_tiger damage reduced by 48% bossDmgReducePct");
  assert.equal(dmgBearDr, Math.round(200 * 0.52), "rival_bear damage reduced by 48% bossDmgReducePct");

  // 3. crowdDrPct reduces damage independently even when equipStats.damageReduce hits drCap (75%)
  const wCapNoCrowd = makeTestWolf();
  wCapNoCrowd.equipStats = { damageReduce: 75, affixes: new Set() };
  wCapNoCrowd.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
  wCapNoCrowd.blessings = {};
  wCapNoCrowd.takeDamage(400, { enemies: [] });
  const dmgAtCapOnly = 2000 - wCapNoCrowd.hp;

  const wCapWithCrowd = makeTestWolf();
  wCapWithCrowd.equipStats = { damageReduce: 75, affixes: new Set() };
  wCapWithCrowd.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 8 }; // 40% defenseCrowdReducePct
  wCapWithCrowd.blessings = { swarm_ward: 3 }; // +22% swarmWardPct -> total 62%, clamped at 45% (0.55x)
  const crowdEnemies = [
    new Enemy({ kind: "raider", x: 610, y: 520, sprites: {} }),
    new Enemy({ kind: "raider", x: 620, y: 530, sprites: {} }),
    new Enemy({ kind: "raider", x: 590, y: 510, sprites: {} }),
  ];
  wCapWithCrowd.takeDamage(400, { enemies: crowdEnemies });
  const dmgAtCapWithCrowd = 2000 - wCapWithCrowd.hp;

  assert.equal(dmgAtCapOnly, 100, "75% base DR reduces 400 damage to 100");
  assert.equal(dmgAtCapWithCrowd, 55, "Independent crowdDrPct (capped at 45%) reduces 100 further to 55");

  // 4. Raider Enemy.findTarget() ignores Villager with inHouse === true
  const hiddenVillager = new Villager({ x: 630, y: 500 });
  hiddenVillager.inHouse = true;
  const exposedVillager = new Villager({ x: 700, y: 500 });
  exposedVillager.inHouse = false;
  const raider = new Enemy({ kind: "raider", x: 620, y: 500, sprites: {}, hasLanded: true });
  const pickHiddenOnly = raider.findTarget(null, [hiddenVillager], village, [], []);
  assert.notEqual(pickHiddenOnly && pickHiddenOnly.kind, "villager", "Raider ignores villager hiding inHouse === true");
  const pickWithExposed = raider.findTarget(null, [hiddenVillager, exposedVillager], village, [], []);
  assert.equal(pickWithExposed && pickWithExposed.target, exposedVillager, "Raider selects exposed villager instead of inHouse villager");

  // Villager sheltering in House against harpy_raider sets inHouse = true + harpyHideTimer = 2.5, then exits safely
  const house = new Building({ type: "house", x: 600, y: 500, built: true });
  house.built = true;
  house.alive = true;
  const villageWithHouse = { altar, buildings: [house] };
  const shelterVillager = new Villager({ x: 600, y: 520 });
  const harpyNear = new Enemy({ kind: "harpy_raider", x: 650, y: 520, sprites: {} });
  shelterVillager.update(0.1, {
    island,
    village: villageWithHouse,
    resources: [],
    enemies: [harpyNear],
    villagers: [shelterVillager],
  });
  assert.equal(shelterVillager.inHouse, true, "Villager reaching house shelter hides with inHouse = true");
  assert.equal(shelterVillager.harpyHideTimer, 2.5, "Sets harpyHideTimer = 2.5s");
  // After 2.6s with harpy gone, villager exits house cleanly
  shelterVillager.update(1.5, { island, village: villageWithHouse, resources: [], enemies: [], villagers: [shelterVillager] });
  assert.equal(shelterVillager.inHouse, true, "Still hiding while harpyHideTimer > 0");
  shelterVillager.update(1.2, { island, village: villageWithHouse, resources: [], enemies: [], villagers: [shelterVillager] });
  assert.equal(shelterVillager.inHouse, false, "Exits house once harpyHideTimer expires and no harpy is within 180px");

  // 5. MilitiaUnit.update() ignores flying harpy_raider and targets ground raider; Good Wolf regen scales with maxHp
  const militia = new MilitiaUnit({ x: 600, y: 500, sprites: {}, slotIndex: 0 });
  const goodWolf = new Creature(600, 500);
  goodWolf.alignment = 50;
  militia.syncScaledStats(village, 40, goodWolf);
  assert.ok(militia.maxHp > 350, "Wave 40 Militia maxHp scales high enough that 1.5% maxHp > 4.5");
  const hpStart = Math.round(militia.maxHp * 0.5);
  militia.hp = hpStart;
  const flyingHarpy = new Enemy({ kind: "harpy_raider", x: 620, y: 500, sprites: {} });
  assert.equal(flyingHarpy.isFlying, true);
  const groundRaider = new Enemy({ kind: "raider", x: 760, y: 500, sprites: {}, hasLanded: true });
  const xBeforeMilitia = militia.x;
  militia.update(0.5, { island, village, creature: goodWolf, enemies: [flyingHarpy], waveNumber: 40 });
  assert.equal(flyingHarpy.hp, flyingHarpy.maxHp, "Melee Militia does not attack flying harpy_raider");
  const expectedHeal = Math.max(4.5, militia.maxHp * 0.015) * 0.5;
  assert.ok(
    Math.abs(militia.hp - (hpStart + expectedHeal)) < 1e-4,
    `Good Wolf Militia heals Math.max(4.5, maxHp * 0.015) * dt (got ${militia.hp - hpStart}, expected ${expectedHeal})`
  );

  // Now with both flying harpy (close) and ground raider (farther), militia moves toward ground raider
  militia.x = xBeforeMilitia;
  militia.update(0.25, { island, village, creature: goodWolf, enemies: [flyingHarpy, groundRaider], waveNumber: 40 });
  assert.ok(militia.x > xBeforeMilitia, "Militia ignores close flying harpy and pursues ground raider");

  // 6. Villager cornered near water edge by a raider steers inland instead of freezing
  const shoreVillager = new Villager({ x: 896, y: 500 }); // Right near eastern land boundary (center=600, radius=300 => edge at x=900)
  const chasingRaider = new Enemy({ kind: "raider", x: 850, y: 500, sprites: {}, hasLanded: true }); // Direct away goes to x > 900 (water!)
  const distToCenterBefore = Math.hypot(shoreVillager.x - island.centerX, shoreVillager.y - island.centerY);
  shoreVillager.update(0.2, {
    island,
    village,
    resources: [],
    enemies: [chasingRaider],
    villagers: [shoreVillager],
  });
  const distToCenterAfter = Math.hypot(shoreVillager.x - island.centerX, shoreVillager.y - island.centerY);
  assert.equal(shoreVillager.isMoving, true, "Cornered villager keeps moving instead of freezing at shoreline");
  assert.ok(island.isOnLand(shoreVillager.x, shoreVillager.y), "Steered position remains on land");
  assert.ok(distToCenterAfter < distToCenterBefore, "Cornered villager steers inward toward island center");

  // 7. Static guardrails: mystic_seeker in main.js, isBossLike() in creature.js combat reach, Endless scaling, cache v68+
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const creatureSrc = fs.readFileSync(path.resolve(process.cwd(), "js/creature.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(
    mainSrc.includes('else if (qId === "mystic_seeker"') && mainSrc.includes("Linh Hồn Thông Tuệ: +8 Đức Tin"),
    "js/main.js wires mystic_seeker quirk gameplay effect"
  );
  assert.ok(
    mainSrc.includes("🏆 BÌNH YÊN TRỞ LẠI: +30✦ Đức Tin!"),
    "js/main.js awards pure Godgame Đức Tin instead of Endless RPG diamonds"
  );
  assert.ok(
    creatureSrc.includes("const targetIsBoss =") &&
      creatureSrc.includes('const reach = 68 + (targetIsBoss ? 40 : target.kind === "brute" ? 14 : 0);'),
    "js/creature.js uses targetIsBoss (with isBossLike()) for Boss roar and melee reach"
  );
  assert.ok(/js\/entities\.js\?v=(2[2-9]|[3-9]\d)/.test(html), "index.html bumped entities.js to v22+");
  assert.ok(/js\/combat\.js\?v=(3[6-9]|[4-9]\d)/.test(html), "index.html bumped combat.js to v36+");
  assert.ok(/js\/creature\.js\?v=(4[3-9]|[5-9]\d)/.test(html), "index.html bumped creature.js to v43+");
  assert.ok(/js\/save_system\.js\?v=(1[7-9]|[2-9]\d)/.test(html), "index.html bumped save_system.js to v17+");
  assert.ok(/js\/main\.js\?v=(6[8-9]|[7-9]\d)/.test(html), "index.html bumped main.js to v68+");
  assert.match(sw, /bw2pixel-cache-v(6[8-9]|[7-9]\d)/, "sw.js bumped to v68+");
});

test("83) Top-5 Balance & Logic Audit Fixes: Shaman range guard, Milestone Boss cap + skill lockout, Winter dock/grain balance, Wolf retreat heal & moveBlocked, Kraken/Duel/Shield cooldowns", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { VillageManager, Building, TownAltar, Resource, Enemy, WaveManager, Creature } = sb.BW2;

  // 1. Pirate Shaman blocked by water at long range NEVER fires out-of-range hitscan attack
  const coveIsland = {
    centerX: 600,
    centerY: 500,
    isOnLand(x, y) {
      // Narrow land peninsula around x <= 260, water channel between 260..500, main land x >= 500
      return x <= 260 || x >= 500;
    },
    isWalkable(x, y) {
      return this.isOnLand(x, y);
    },
    addScorch() {},
  };
  const shaman = new Enemy({ kind: "pirate_shaman", x: 258, y: 500, sprites: {}, hasLanded: true });
  shaman.attackCooldown = 0;
  shaman.shamanHealCd = 10;
  const farWolf = new Creature(760, 500);
  farWolf.maxHp = 500;
  farWolf.hp = 500;
  const farAltar = new TownAltar(780, 500, {});
  const farVillage = new VillageManager(farAltar, {});
  shaman.update(0.25, {
    island: coveIsland,
    creature: farWolf,
    villagers: [],
    militia: [],
    village: farVillage,
    allies: [shaman],
    enemies: [shaman],
  });
  assert.equal(farWolf.hp, 500, "Water-blocked Pirate Shaman must NOT deal hitscan damage from 500px away");
  assert.equal(shaman.attackCooldown, 0, "Out-of-range Pirate Shaman must not consume attackCooldown");

  // 2a. 5-wave Challenge debuff (ocean_bloodlust) does NOT stack HP/ATK multipliers onto 10-wave Milestone Bosses
  const mockBeachIsland = {
    centerX: 600,
    centerY: 500,
    isOnLand: () => true,
    getBeaches: () => [{ id: "south", name: "Bãi Nam", spawnX: 600, spawnY: 820, inlandX: 600, inlandY: 700 }],
  };
  const origRand = sb.Math.random;
  let bossW20Plain, raiderW20Plain, bossW20Blood, raiderW20Blood;
  try {
    sb.Math.random = () => 0.1;
    const wmNoCh = new WaveManager(mockBeachIsland);
    wmNoCh.waveNumber = 20;
    wmNoCh.spawnWaveEnemies(null, null, null);
    bossW20Plain = wmNoCh.enemies.find((e) => e.milestoneBossId === "dread_admiral");
    raiderW20Plain = wmNoCh.enemies.find((e) => e.kind === "raider");
    assert.ok(bossW20Plain, "Wave 20 spawns dread_admiral Milestone Boss");

    sb.Math.random = () => 0.1;
    const wmWithCh = new WaveManager(mockBeachIsland);
    wmWithCh.setChallenge("ocean_bloodlust", 5);
    wmWithCh.waveNumber = 20;
    wmWithCh.spawnWaveEnemies(null, null, null);
    bossW20Blood = wmWithCh.enemies.find((e) => e.milestoneBossId === "dread_admiral");
    raiderW20Blood = wmWithCh.enemies.find((e) => e.kind === "raider");
  } finally {
    sb.Math.random = origRand;
  }
  assert.equal(bossW20Blood.maxHp, bossW20Plain.maxHp, "Milestone Boss HP is capped against 5-wave Challenge hpMult");
  assert.equal(bossW20Blood.atk, bossW20Plain.atk, "Milestone Boss ATK is capped against 5-wave Challenge atkMult");
  assert.ok(raiderW20Blood.maxHp > raiderW20Plain.maxHp, "Escort raiders still receive ocean_bloodlust Challenge hpMult");

  // 2b. Milestone Boss enforces >= 4.0s lockout between milestoneSkillCd and bossSkillCooldown
  const admiral = new Enemy({ kind: "boss", x: 600, y: 500, milestoneBossId: "dread_admiral", sprites: {}, hasLanded: true });
  admiral.bossCastState = "fleet_barrage";
  admiral.bossCastTimer = 0.05;
  admiral.bossSkillCooldown = 0.2;
  admiral.update(0.1, {
    island: { centerX: 600, centerY: 500, isOnLand: () => true, addScorch() {} },
    creature: farWolf,
    villagers: [],
    militia: [],
    village: farVillage,
    allies: [admiral],
    enemies: [admiral],
  });
  assert.ok(admiral.bossSkillCooldown >= 4.0, "Finishing fleet_barrage enforces >= 4.0s lockout on bossSkillCooldown");

  admiral.bossCastState = "tidal_slam";
  admiral.bossCastTimer = 0.05;
  admiral.milestoneSkillCd = 0.1;
  admiral.update(0.1, {
    island: { centerX: 600, centerY: 500, isOnLand: () => true, addScorch() {} },
    creature: farWolf,
    villagers: [],
    militia: [],
    village: farVillage,
    allies: [admiral],
    enemies: [admiral],
  });
  assert.ok(admiral.milestoneSkillCd >= 4.0, "Finishing regular boss skill enforces >= 4.0s lockout on milestoneSkillCd");

  // 3. Winter Grain balance: Dock uses skipMultiplier & 0.70x Winter mult, and Resource.update applies seasonRegrowMult
  const winAltar = new TownAltar(600, 500, {});
  const winVillage = new VillageManager(winAltar, {});
  winVillage.grain = 0;
  winVillage.seasonId = "winter";
  for (let i = 0; i < 3; i++) {
    const gr = new Building({ type: "granary", x: 520 + i * 60, y: 500, built: true });
    gr.built = true;
    gr.level = 3;
    winVillage.buildings.push(gr);
  }
  assert.ok(winVillage.getGrainMultiplier() >= 4.0, "3x Lv.3 Granaries give >= 4.0x grain multiplier");
  const dock = new Building({ type: "dock", x: 100, y: 520, built: true });
  dock.built = true;
  dock.level = 3;
  dock.dockTimer = 0.05;
  winVillage.buildings.push(dock);
  dock.update(0.1, null, { village: winVillage, weatherKind: "sunny", rng: () => 0.99 });
  assert.equal(winVillage.grain, Math.round(26 * 0.7), "Lv.3 Dock in Winter adds 18 fish (26*0.7) without Granary multiplier");

  const regrowGrainNormal = new Resource({ kind: "grain", x: 600, y: 500, sprites: { grain: {} }, growScale: 0.25 });
  regrowGrainNormal.harvestRegrow = true;
  regrowGrainNormal.update(1.0, { isOnLand: () => true }, 0, null, null, null, 1.0);
  const regrowGrainWinter = new Resource({ kind: "grain", x: 600, y: 500, sprites: { grain: {} }, growScale: 0.25 });
  regrowGrainWinter.harvestRegrow = true;
  regrowGrainWinter.update(1.0, { isOnLand: () => true }, 0, null, null, null, 0.65);
  assert.ok(
    regrowGrainWinter.growScale < regrowGrainNormal.growScale,
    "Resource.update slows grain harvestRegrow in Winter using seasonRegrowMult (0.65)"
  );

  // 4. Wolf RETREAT_SHAME heals at Shrine/Altar for retreatHealTimer before re-entering COMBAT + moveToward sets _moveBlocked
  const flatIsland = {
    centerX: 600,
    centerY: 500,
    isOnLand(x, y) {
      return x >= 100 && x <= 1100 && y >= 100 && y <= 900;
    },
    isWalkable(x, y) {
      return this.isOnLand(x, y);
    },
  };
  const retreatWolf = new Creature(900, 500);
  retreatWolf.homeX = 600;
  retreatWolf.homeY = 500;
  retreatWolf.syncCombatStats(farVillage);
  retreatWolf.hp = Math.max(5, Math.floor(retreatWolf.maxHp * 0.15)); // < 25% triggers tactical retreat
  retreatWolf.aiState = "COMBAT";
  retreatWolf.tacticalRetreatTimer = 0;
  const dummyEnemy = new Enemy({ kind: "raider", x: 960, y: 500, sprites: {}, hasLanded: true });
  retreatWolf.update(0.1, {
    island: flatIsland,
    village: farVillage,
    resources: [],
    villagers: [],
    enemies: [dummyEnemy],
    waveState: "ACTIVE",
  });
  assert.equal(retreatWolf.aiState, "RETREAT_SHAME", "Low-HP wolf enters RETREAT_SHAME");
  assert.equal(retreatWolf.retreatHealTimer, 3.5, "Tactical retreat arms 3.5s recovery window");
  // Teleport wolf to retreatPoint and tick 1.0s under combatLocked -> must stay in RETREAT_SHAME and heal!
  retreatWolf.x = retreatWolf.retreatPoint.x;
  retreatWolf.y = retreatWolf.retreatPoint.y;
  retreatWolf.update(0.1, {
    island: flatIsland,
    village: farVillage,
    resources: [],
    villagers: [],
    enemies: [dummyEnemy],
    waveState: "ACTIVE",
  });
  assert.equal(retreatWolf.aiState, "RETREAT_SHAME", "Wolf remains in RETREAT_SHAME upon arrival to recover HP");
  const hpBeforeRecover = retreatWolf.hp;
  retreatWolf.update(1.0, {
    island: flatIsland,
    village: farVillage,
    resources: [],
    villagers: [],
    enemies: [dummyEnemy],
    waveState: "ACTIVE",
  });
  assert.ok(
    retreatWolf.hp >= hpBeforeRecover + retreatWolf.maxHp * 0.09,
    "Wolf heals +10% MaxHP/s during Shrine/Altar recovery pause"
  );

  const blockedWolf = new Creature(1099, 500);
  const moveRes = blockedWolf.moveToward(1500, 500, 120, 0.2, flatIsland, null);
  assert.equal(moveRes, true);
  assert.equal(blockedWolf._moveBlocked, true, "moveToward sets _moveBlocked = true when blocked by water");

  // 5. Static guardrails for Kraken duplicate guard, Duel challenge isolation, Shield 7.5s & CD multipliers, cache v69+
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(mainSrc.includes("if (this.kraken && this.kraken.alive) return this.kraken;"), "spawnKrakenNear guards against duplicate Kraken");
  assert.ok(mainSrc.includes('const duelChallengeNow = Boolean(this.rivalDuel && this.rivalDuel.state === "challenge");'), "rivalDuel challenge state pauses wave/predators");
  assert.ok(mainSrc.includes('this.rivalDuel.state === "active" || this.rivalDuel.state === "challenge"'), "rivalDuel challenge state blocks Kraken");
  assert.ok(mainSrc.includes("c.tauntShieldTimer = Math.max(c.tauntShieldTimer || 0, 7.5);"), "castShield tauntShieldTimer balanced to 7.5s");
  assert.ok(mainSrc.includes("this.miracleCooldowns.storm = 35 * stormChCdMult * stormEndCdMult;"), "Grand Miracles apply challenge & ending cooldown multipliers");
  assert.ok(mainSrc.includes("dockFishMult: 0.7"), "Winter SEASONS entry sets dockFishMult to 0.7");
  assert.ok(/js\/village\.js\?v=(2[89]|[3-9]\d)/.test(html), "index.html bumped village.js to v28+");
  assert.ok(/js\/entities\.js\?v=(2[3-9]|[3-9]\d)/.test(html), "index.html bumped entities.js to v23+");
  assert.ok(/js\/combat\.js\?v=(3[7-9]|[4-9]\d)/.test(html), "index.html bumped combat.js to v37+");
  assert.ok(/js\/creature\.js\?v=(4[4-9]|[5-9]\d)/.test(html), "index.html bumped creature.js to v44+");
  assert.ok(/js\/main\.js\?v=(69|[7-9]\d)/.test(html), "index.html bumped main.js to v69+");
  assert.match(sw, /bw2pixel-cache-v(69|[7-9]\d)/, "sw.js bumped to v69+");
});

test("84) Godgame Redesign Specs 1-3: Influence Ring 4 tiers, Faith economy, Divine Traits + legacy_echo migration, 6.5s Khen/Phat, 3-spell Shield, Soft Leash, Fisher & Disciple Lock, Planning Aura & v70 cache", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/village.js",
    "js/entities.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { VillageManager, Building, TownAltar, Villager, Creature, SaveSystemMixin } = sb.BW2;
  const blessingsApi = sb.window.BW2Blessings;

  // === SPEC 1: 4-tier Influence Ring + Faith-only Lv2->3 upgrade + Market Faith payout ===
  const altar = new TownAltar(1000, 700, {});
  const village = new VillageManager(altar, {});
  assert.equal(village.getInfluenceTier().tier, 1, "Initial impressiveness starts at Influence Tier 1");
  const r1 = village.getInfluenceRadii();
  assert.equal(village.isInsideInfluence(altar.x + r1.rx * 0.5, altar.y), true, "Point inside Tier 1 Influence Ring is valid");
  assert.equal(village.isInsideInfluence(altar.x + r1.rx * 1.4, altar.y), false, "Point outside Tier 1 Influence Ring is rejected");

  village.petitionImpressivenessBonus = 620; // Total > 650 => Tier 4
  assert.equal(village.getInfluenceTier().tier, 4, "Impressiveness >= 650 reaches Influence Tier 4");
  const r4 = village.getInfluenceRadii();
  assert.ok(r4.rx > r1.rx * 1.8, "Tier 4 Influence Ring expands dramatically across the island");

  const lv2House = new Building({ type: "house", x: 1050, y: 720, built: true, level: 2 });
  const upCost = lv2House.getUpgradeCost();
  assert.equal(upCost.mana, 35, "Lv2->3 building upgrade costs 35 Faith (Mana)");
  assert.equal(upCost.essence, 0, "Lv2->3 building upgrade no longer costs Diamonds");

  // === SPEC 2: Divine Traits, 6.5s learningWindow, 3-spell Shield, Soft Leash, Grain/Mana Feast & legacy_echo migration ===
  assert.equal(blessingsApi.DIVINE_TRAIT_ORDER.length, 12, "12 organic DIVINE_TRAITS defined");
  assert.ok(blessingsApi.DIVINE_TRAITS.legacy_echo, "legacy_echo migration trait exists");

  const wolf = new Creature(1000, 760);
  wolf.growth = 50;
  wolf.syncCombatStats(village);
  const baseHp = wolf.maxHp;
  const baseAtk = wolf.atk;
  const granted = wolf.grantDivineTrait("tide_walker", null, null, village);
  assert.equal(granted, true, "grantDivineTrait unlocks tide_walker");
  assert.ok(wolf.divineTraits.includes("tide_walker"));
  assert.ok(wolf.atk > baseAtk, "Divine Trait tide_walker boosts Wolf ATK");
  assert.equal(wolf.grantDivineTrait("obsidian_hide", null, null, village), true);
  assert.ok(wolf.maxHp > baseHp, "Divine Trait obsidian_hide boosts Wolf Max HP");
  const autoTrait = wolf.tryAutoUnlockDivineTrait({ village, particles: null, sfx: null });
  assert.ok(autoTrait && autoTrait.id && autoTrait.name, "tryAutoUnlockDivineTrait returns trait metadata object");

  // Revived 6.5s Khen/Phat learning window
  wolf.openLearningWindow("HELP_VILLAGE", "giúp làng");
  assert.ok(wolf.learningWindow && wolf.learningWindow.timer === 6.5 && wolf.learningWindow.maxTime === 6.5);

  // 3-spell observational learning: Shield
  const observedShield = wolf.observePlayerSpell("shield", wolf.x + 40, wolf.y, { particles: null, sfx: null, village });
  assert.equal(observedShield, true, "Wolf learns Shield spell when player casts nearby");
  assert.ok(wolf.spellKnowledge.shield > 0, "spellKnowledge.shield increases on observation");

  // Soft Leash mode
  assert.equal(wolf.setLeashMode("guardian"), "guardian");
  assert.equal(wolf.leashMode, "guardian");
  assert.equal(wolf.setLeashMode("invalid_mode"), "free");

  // Divine Feast uses 45 Grain (or 25 Mana) instead of Diamonds
  village.grain = 80;
  village.mana = 50;
  wolf.hunger = 60;
  const feastRes = wolf.feedDivineFeast(1, { village, particles: null, sfx: null });
  assert.equal(feastRes.ok, true, "feedDivineFeast succeeds with village grain");
  assert.equal(village.grain, 35, "feedDivineFeast deducts 45 Grain");

  // Save migration: legacy ARPG save with equipped item automatically receives legacy_echo
  const migratedWolf = new Creature(1000, 760);
  const mockIsland = {
    centerX: 1000,
    centerY: 700,
    isOnLand: () => true,
    isWalkable: () => true,
  };
  const mockGame = Object.assign(
    {
      island: mockIsland,
      altar,
      village,
      creature: migratedWolf,
      waves: {
        waveNumber: 3,
        wavesCleared: 3,
        totalKilled: 20,
        countdown: 60,
        state: "COUNTDOWN",
        enemies: [],
        pendingSpawns: [],
        secondaryBeach: null,
        activeModifier: null,
      },
      villagers: [],
      militia: [],
      resources: [],
      lootDrops: [],
      trials: [],
      trialIndex: 0,
      weather: { kind: "sunny", timer: 60, duration: 60, lastHarsh: null },
      miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
      getCurrentSeason: () => ({ id: "spring" }),
      getWeatherMeta: () => ({ duration: 60 }),
      getTotalPop: () => 4,
      syncActiveOmenToSubsystems() {},
      syncEndingBuffsToSubsystems() {},
      syncIslandBoonsToSubsystems() {},
      syncDifficultyUI() {},
      syncSaveTimeMeta() {},
      recordArchetypeUnlocked() {},
      recordBestWave() {},
      _readTutorialDone: () => true,
      createNextEndlessBounty: () => null,
      clearAllStrandedVillagers() {},
    },
    SaveSystemMixin
  );
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    SEASON_DURATION: 120,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    MAX_VISIBLE_VILLAGERS: 20,
  };
  mockGame.loadProgress({
    v: 3,
    savedAt: Date.now(),
    difficulty: "normal",
    village: { grain: 60, wood: 60, stone: 40, mana: 80, altarHp: altar.maxHp, buildings: [] },
    creature: {
      x: 1000,
      y: 760,
      growth: 45,
      hp: 200,
      equipment: {
        equipped: { armor: { uid: 1, slot: "armor", rarity: "rare", level: 2 }, crest: null, claw: null, collar: null },
        inventory: [],
        essence: 40,
      },
    },
    waves: { waveNumber: 3, wavesCleared: 3, totalKilled: 20, countdown: 45 },
  });
  assert.ok(
    migratedWolf.divineTraits.includes("legacy_echo"),
    "Legacy ARPG save automatically grants legacy_echo Divine Trait on load"
  );
  assert.equal(mockGame.peacePause, true, "Legacy normal save without peacePause defaults to peaceful Godgame mode");
  assert.equal(mockGame.workforceAuto, true, "Legacy save without workforceAuto defaults to autonomous workforce");

  // === SPEC 3: Fisher profession, Disciple Lock 90s, Planning Aura & martial_garrison ===
  const fisher = new Villager({ name: "Lộc", x: 980, y: 740 });
  fisher.setProfession("fisher", null, null, { lockDuration: 90 });
  assert.equal(fisher.profession, "fisher");
  assert.equal(fisher.discipleLockTimer, 90, "Disciple drop locks villager profession for 90s");

  const planningBlds = [
    new Building({ type: "tower", x: 900, y: 700, built: true }),
    new Building({ type: "tower", x: 960, y: 700, built: true }),
    new Building({ type: "tower", x: 1020, y: 700, built: true }),
    new Building({ type: "house", x: 1080, y: 700, built: true }),
  ];
  const aura = blessingsApi.computePlanningAura(planningBlds);
  assert.equal(aura.mode, "martial", "3 towers + 1 house yields martial Planning Aura");
  assert.ok(aura.towerDmgMult > 1.0 && aura.alignmentDriftPerMin < 0, "Martial Planning Aura boosts tower damage and drifts alignment toward Dread/Evil");
  const synResult = blessingsApi.computeBuildingSynergies(planningBlds);
  assert.ok(synResult.martialGarrisonCount >= 1, "Adjacent towers activate martial_garrison synergy");
  assert.ok(
    synResult.links.some((l) => l.kind === "martial_garrison"),
    "Adjacent towers + house activate martial_garrison synergy link"
  );

  // Static guardrails across main.js, ui_hud.js, index.html, sw.js
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.ok(mainSrc.includes("resolveDiscipleDropTarget("), "main.js implements 7-target resolveDiscipleDropTarget");
  assert.ok(mainSrc.includes("renderInfluenceRingWorld("), "main.js renders live Influence Ring on Canvas");
  assert.ok(mainSrc.includes('this._touchState.mode = "pendingPickOrPan"'), "main.js implements iOS Safari touch pick/pan disambiguation");
  assert.ok(mainSrc.includes("const bldPad = 150;"), "main.js applies AABB viewport culling to village buildings");
  assert.ok(uiSrc.includes("this.wolfFeedbackPill") && uiSrc.includes("this.mindTraitsList"), "ui_hud.js syncs Khen/Phat pill & Divine Traits");
  assert.ok(html.includes('id="wolfFeedbackPill"') && html.includes('id="wolfLeashRow"') && html.includes('id="cntFisher"'), "index.html renders Specs 1-3 UI elements");
  assert.ok(/js\/main\.js\?v=(7\d|[89]\d)/.test(html), "index.html bumped main.js to v70+");
  assert.match(sw, /bw2pixel-cache-v(7\d|[89]\d)/, "sw.js bumped to v70+");
});

test("85) Step 4 Event Pacer & Unified Alignment: 45-60s global cooldown, anti-overlap, legacy save alignment=0, crossing 0, Good Faith/Uy Danh & Evil fear speed", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/village.js",
    "js/entities.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { VillageManager, TownAltar, Villager, Creature, SaveSystemMixin } = sb.BW2;
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const soulSrc = fs.readFileSync(path.resolve(process.cwd(), "js/soul_system.js"), "utf8");

  // 1. Event Pacer methods extracted and verified: 45-60s global cooldown + anti-overlap + modal guard
  const extractMethod = (name) => {
    const re = new RegExp(`${name}\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n    \\}`);
    const m = mainSrc.match(re);
    assert.ok(m, `${name} must exist in js/main.js`);
    return new Function(`return function ${m[0]}`)();
  };
  const isAnyBlockingModalOpen = extractMethod("isAnyBlockingModalOpen");
  const hasActiveUrgentEvent = extractMethod("hasActiveUrgentEvent");
  const canTriggerPacedEvent = extractMethod("canTriggerPacedEvent");
  const armEventPacerCooldown = extractMethod("armEventPacerCooldown");

  const pacerCtx = {
    eventPacerCooldown: 0,
    weatherEventBufferTimer: 0,
    activePetition: null,
    activeMoralEvent: null,
    kraken: null,
    rivalDuel: null,
    fishSchool: null,
    creature: { aiState: "IDLE" },
    handbookModal: { classList: { contains: (c) => c === "hidden" } },
    isCombatPopupBlocked: () => false,
    isAnyBlockingModalOpen,
    hasActiveUrgentEvent,
    canTriggerPacedEvent,
    armEventPacerCooldown,
  };
  assert.equal(pacerCtx.canTriggerPacedEvent("petition"), true, "Allows event when idle and cooldown is 0");
  const armed = pacerCtx.armEventPacerCooldown(45, 60);
  assert.ok(armed >= 45 && armed <= 60, `armEventPacerCooldown sets 45-60s (got ${armed})`);
  assert.equal(pacerCtx.canTriggerPacedEvent("petition"), false, "Global cooldown blocks subsequent urgent events");

  pacerCtx.eventPacerCooldown = 0;
  pacerCtx.kraken = { alive: true, active: true };
  assert.equal(pacerCtx.hasActiveUrgentEvent(), true, "Active Kraken counts as urgent event");
  assert.equal(pacerCtx.canTriggerPacedEvent("petition"), false, "Kraken blocks SOS/Petition");
  assert.equal(pacerCtx.canTriggerPacedEvent("moral"), false, "Kraken blocks Moral Event");

  pacerCtx.kraken = null;
  pacerCtx.handbookModal = { classList: { contains: () => false } };
  assert.equal(pacerCtx.isAnyBlockingModalOpen(), true, "Visible handbookModal blocks urgent events");
  assert.equal(pacerCtx.canTriggerPacedEvent("moral"), false, "Open modal prevents Moral Event trigger");

  pacerCtx.handbookModal = { classList: { contains: (c) => c === "hidden" } };
  pacerCtx.weatherEventBufferTimer = 12;
  assert.equal(pacerCtx.canTriggerPacedEvent("petition"), false, "Weather/Season buffer prevents immediate ambush");

  // 2. Legacy save missing creature.alignment defaults cleanly to 0 (no NaN/undefined)
  const altar = new TownAltar(1000, 700, {});
  const village = new VillageManager(altar, {});
  const legacyWolf = new Creature(1000, 760);
  legacyWolf.alignment = 42;
  const mockGame = Object.assign(
    {
      island: { centerX: 1000, centerY: 700, isOnLand: () => true, isWalkable: () => true },
      altar,
      village,
      creature: legacyWolf,
      waves: { waveNumber: 0, wavesCleared: 0, totalKilled: 0, countdown: 60, state: "COUNTDOWN", enemies: [], pendingSpawns: [] },
      villagers: [],
      militia: [],
      resources: [],
      lootDrops: [],
      trials: [],
      trialIndex: 0,
      weather: { kind: "sunny", timer: 60, duration: 60, lastHarsh: null },
      miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
      getCurrentSeason: () => ({ id: "spring" }),
      getWeatherMeta: () => ({ duration: 60 }),
      getTotalPop: () => 4,
      syncActiveOmenToSubsystems() {},
      syncEndingBuffsToSubsystems() {},
      syncIslandBoonsToSubsystems() {},
      syncDifficultyUI() {},
      syncSaveTimeMeta() {},
      recordArchetypeUnlocked() {},
      recordBestWave() {},
      _readTutorialDone: () => true,
      createNextEndlessBounty: () => null,
      clearAllStrandedVillagers() {},
    },
    SaveSystemMixin
  );
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    SEASON_DURATION: 120,
    SEASONS: [{ id: "spring" }, { id: "summer" }, { id: "autumn" }, { id: "winter" }],
    MAX_VISIBLE_VILLAGERS: 20,
  };
  mockGame.loadProgress({
    v: 2,
    savedAt: Date.now(),
    village: { grain: 50, wood: 50, stone: 30, mana: 80, altarHp: altar.maxHp, buildings: [] },
    creature: { x: 1000, y: 760, growth: 15, hp: 140 }, // intentionally missing alignment
    waves: { waveNumber: 0, wavesCleared: 0, totalKilled: 0, countdown: 60 },
  });
  assert.equal(legacyWolf.alignment, 0, "Legacy save without alignment defaults cleanly to 0");
  assert.equal(Number.isFinite(mockGame.eventPacerCooldown), true, "Legacy save without eventPacerCooldown is finite");
  assert.equal(mockGame._visualAlignment, 0, "Visual alignment syncs to 0 on legacy load");

  // 3. Crossing Alignment 0 boundary flips state cleanly & applies Good (Faith/Uy Danh) vs Evil (Fear speed)
  legacyWolf.shiftAlignment(+60, null, null);
  assert.equal(legacyWolf.isEvil(), false);
  assert.equal(legacyWolf.spriteKey, "wolf_good");
  village.update(0.1, null, legacyWolf, [], null, null, "sunny", "spring");
  const goodImp = village.getImpressiveness();
  legacyWolf.shiftAlignment(-120, null, null); // +60 -> -60 crossing 0
  assert.equal(legacyWolf.alignment, -60);
  assert.equal(legacyWolf.isEvil(), true);
  assert.equal(legacyWolf.spriteKey, "wolf_evil");
  village.update(0.1, null, legacyWolf, [], null, null, "sunny", "spring");
  const evilImp = village.getImpressiveness();
  assert.ok(goodImp > evilImp, `Good alignment increases Uy Danh (${goodImp} > ${evilImp})`);

  // Evil alignment boosts villager gather/work speed via fear
  const worker = new Villager({ name: "Tâm", x: 1000, y: 740 });
  const flatIsland = { centerX: 1000, centerY: 700, isOnLand: () => true, isWalkable: () => true, clampToLand: (x, y) => ({ x, y }) };
  worker.update(0.1, { island: flatIsland, village, creature: legacyWolf, resources: [], villagers: [worker], enemies: [] });
  const evilWorkMult = worker.getWorkSpeedMult();
  legacyWolf.shiftAlignment(+120, null, null); // -60 -> +60
  worker.update(0.1, { island: flatIsland, village, creature: legacyWolf, resources: [], villagers: [worker], enemies: [] });
  const goodWorkMult = worker.getWorkSpeedMult();
  assert.ok(evilWorkMult > goodWorkMult, `Evil fear boosts villager work speed (${evilWorkMult.toFixed(2)} > ${goodWorkMult.toFixed(2)})`);

  // Good alignment boosts worshipper prayer Faith gain
  const worshipper = new Villager({ name: "An", x: altar.x + 76, y: altar.y + 12 });
  worshipper.profession = "worshipper";
  worshipper.prayAngle = 0;
  worshipper.workTick = 1.8;
  village.mana = 10;
  worshipper.update(0.1, { island: flatIsland, village, creature: legacyWolf, resources: [], villagers: [worshipper], enemies: [] });
  const goodPrayerMana = village.mana - 10;
  legacyWolf.alignment = 0;
  worshipper.workTick = 1.8;
  village.mana = 10;
  worshipper.update(0.1, { island: flatIsland, village, creature: legacyWolf, resources: [], villagers: [worshipper], enemies: [] });
  const neutralPrayerMana = village.mana - 10;
  assert.ok(goodPrayerMana > neutralPrayerMana, `Good alignment speeds up prayer Faith regen (${goodPrayerMana} > ${neutralPrayerMana})`);

  // 4. Zero leftover diamond tradeoffs in SOS petitions or Grey Dilemmas
  assert.equal(/Bỏ mặc cướp \(\+14💎\)|Gầm dọa \(\+12💎\)/.test(mainSrc), false, "SOS evil branches contain no diamond rewards");
  assert.equal(/tradeoff:.*💎/.test(soulSrc), false, "Grey Dilemma tradeoffs contain no diamond rewards");
});

test("86) Step 5 HUD Polish & 3 Display Bug Fixes: SVG close icon, WORLD_TREE_RUB Vietnamese map + zero duplicate emoji, workforce-rail wrap & 44px mobile touch targets", () => {
  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/village.js",
    "js/entities.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
  ]);
  const { Creature, ACTION_LABELS, ISLAND_INTERACTION_KEYS, formatActionLabel, VillageManager, TownAltar } = sb.BW2;
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const css = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // Bug 1: Zero ✕ dingbat characters in index.html; Handbook close button uses crisp inline SVG
  assert.equal(html.includes("✕"), false, "index.html contains zero U+2715 ✕ glyphs that render as □");
  assert.match(html, /id="btnCloseHandbook"[\s\S]*?<svg[\s\S]*?<\/svg>/, "Handbook close button uses inline SVG");

  // Bug 2: All 26 ISLAND_INTERACTION_KEYS + 8 WORLD_* keys mapped to Vietnamese with diacritics, zero raw UPPER_SNAKE_CASE leaks, zero duplicate 🐟 🐟
  const worldKeys = [
    "WORLD_SCHOOL",
    "WORLD_MARKET",
    "WORLD_TOWER",
    "WORLD_GRANARY_BLESS",
    "WORLD_GRANARY_STEAL",
    "WORLD_TREE_RUB",
    "WORLD_ORE_SNIFF",
    "WORLD_GRAIN_SPLASH",
  ];
  assert.equal(ISLAND_INTERACTION_KEYS.length, 26, "All 26 Island Interactions registered");
  for (const k of [...ISLAND_INTERACTION_KEYS, ...worldKeys]) {
    assert.ok(ACTION_LABELS[k] && !/^[A-Z0-9_]+$/.test(ACTION_LABELS[k]), `${k} has a Vietnamese label in ACTION_LABELS`);
  }
  assert.equal(formatActionLabel("WORLD_TREE_RUB"), "Cọ lưng vào thân cây");
  assert.equal(/^[A-Z0-9_]+$/.test(formatActionLabel("UNKNOWN_RAW_KEY")), false, "Unknown UPPER_SNAKE_CASE key never leaks raw");

  const wolf = new Creature(1000, 760);
  wolf.pushLog("✨ Thưởng WORLD_TREE_RUB thành công");
  assert.equal(wolf.memoryLog[0].includes("WORLD_TREE_RUB"), false, "pushLog sanitizes WORLD_TREE_RUB");
  assert.ok(wolf.memoryLog[0].includes("Cọ lưng vào thân cây"), "pushLog translates WORLD_TREE_RUB to Vietnamese");

  const altar = new TownAltar(1000, 700, {});
  const village = new VillageManager(altar, {});
  const mockSchool = { alive: true };
  wolf.executeIslandInteraction(
    { action: "FISH_AT_BEACH", targetPoint: { x: 1020, y: 760, waterX: 1060, waterY: 770, fishSchool: mockSchool } },
    { village, particles: null, sfx: null, villagers: [], enemies: [] }
  );
  assert.equal(wolf.memoryLog[0].includes("🐟 🐟"), false, "FISH_AT_BEACH log has no duplicate 🐟 🐟 emoji");
  assert.ok(wolf.memoryLog[0].startsWith("🐟 SĂN LUỒNG CÁ THẦN!"), "FISH_AT_BEACH log keeps single clean 🐟 icon");

  // Bug 3 + HUD Polish: Alignment pill, utility group, Handbook Godgame sync, workforce-rail wrap & drawer-open max-width, v71 cache
  assert.ok(html.includes('id="hudAlignmentPill"') && html.includes('class="hud-utility-group"'), "Top HUD includes Alignment pill and utility button group");
  const hbBlock = html.slice(html.indexOf('id="handbookModal"'), html.indexOf('id="oracleModal"'));
  assert.equal(/Kim Cương|💎|Tự Rã|Auto-Salvage/i.test(hbBlock), false, "Handbook contains no outdated Diamond or Auto-Salvage references");
  assert.ok(hbBlock.includes("Thiện ↔ Ác"), "Handbook documents unified Good/Evil landscape & Event Pacer");
  assert.ok(css.includes(".workforce-rail") && css.includes("flex-wrap: wrap;") && css.includes(".game-viewport.drawer-open .workforce-rail"), "Workforce rail wraps cleanly within drawer-open safe width");
  assert.ok(css.includes(".hud-utility-group .mythic-btn") && css.includes("min-height: 44px;"), "Mobile utility buttons enforce >= 44x44px touch targets");
  assert.match(sw, /bw2pixel-cache-v(7[1-9]|[8-9]\d)/, "sw.js bumped to v71+");
});

test("87) Commit 1 Cleanup: 1-way legacy save migration, dead RPG/Wave DOM removed, Godgame records, Year/Season history & Đài Thần", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");

  const deletedIds = [
    "btnTabEquip",
    "mindTabEquip",
    "btnTabUpgrade",
    "mindTabUpgrade",
    "btnAutoSalvage",
    "btnSalvageAll",
    "btnEndlessArmor",
    "btnEndlessMight",
    "chipDiamond",
    "statDiamond",
    "btnCallWave",
    "btnWolfSkillE",
    "btnWolfSkillT",
    "btnWolfLv7Skill",
    "combatTacticsBar",
    "btnMilitaryTech",
    "militiaStepper",
    "btnWolfUlt",
    "btnDiffNightmare",
    "recBestWave",
    "recTotalKills",
    "recNightmareClear",
    "recMilestoneCount",
  ];
  for (const id of deletedIds) {
    assert.equal(html.includes(`id="${id}"`), false, `Dead DOM #${id} must be deleted from index.html`);
  }

  assert.ok(html.includes('id="scCivMeta"') && !html.includes("Ác Mộng"), "Welcome modal shows civilization summary without Nightmare mode");
  for (const recId of ["recBestYear", "recBestPop", "recBestImp", "recWolfSpells"]) {
    assert.ok(html.includes(`id="${recId}"`), `Records modal contains Godgame stat #${recId}`);
  }
  assert.ok(html.includes('id="btnMindWolfUlt"'), "Compact archetype ultimate button lives inside Mind drawer");

  const trialsBlock = mainSrc.slice(mainSrc.indexOf("    createInitialTrials() {"), mainSrc.indexOf("    async start() {"));
  assert.equal(/Kim Cương|💎|Rương Hiếm|Rương Sử Thi|Ấn Ký|Đợt 6/.test(trialsBlock), false, "createInitialTrials has zero Diamond/Chest/Wave remnants");

  const sb = loadBrowserScripts([
    "js/soul_system.js",
    "js/blessings.js",
    "js/entities.js",
    "js/village.js",
    "js/equipment.js",
    "js/combat.js",
    "js/creature.js",
    "js/save_system.js",
  ]);
  const { Creature, TownAltar, VillageManager, WaveManager, SaveSystemMixin, SoulSystem, BUILDING_DEFS } = sb.BW2;
  assert.equal(BUILDING_DEFS.shrine.name, "Đài Thần", "Shrine building renamed to Đài Thần");

  const store = new Map();
  sb.window.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  sb.BW2.MAIN_SHARED = {
    WORLD_W: 2880,
    WORLD_H: 1728,
    MAX_VISIBLE_VILLAGERS: 20,
    SEASON_DURATION: 210,
    SEASONS: [
      { id: "spring", name: "Xuân" },
      { id: "summer", name: "Hạ" },
      { id: "autumn", name: "Thu" },
      { id: "winter", name: "Đông" },
    ],
  };

  const mockIsland = {
    centerX: 1440,
    centerY: 864,
    radiusX: 900,
    radiusY: 540,
    isOnLand: () => true,
    getSafeLandPoint: (x, y) => ({ x, y }),
    getBeachSpots: () => [{ id: "south", name: "Bãi Nam", spawnX: 1440, spawnY: 1300, inlandX: 1440, inlandY: 1180 }],
  };
  const altar = new TownAltar(1440, 820, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(1440, 880);
  const waves = new WaveManager(mockIsland, {});
  const game = Object.assign(Object.create(SaveSystemMixin), {
    island: mockIsland,
    altar,
    village,
    creature: wolf,
    waves,
    villagers: [],
    resources: [],
    trials: [{ id: "decree_1", goal: 1, progress: 0 }],
    trialIndex: 0,
    weather: { kind: "sunny", timer: 50, duration: 50, lastHarsh: null },
    miracleCooldowns: { storm: 0, goldRain: 0, titan: 0 },
    seasonIndex: 0,
    seasonCount: 0,
    seasonTimer: 210,
    difficulty: "normal",
    peacePause: false,
    getCurrentSeason() {
      return sb.BW2.MAIN_SHARED.SEASONS[this.seasonIndex % 4];
    },
    getCalendarStamp() {
      const yr = Math.floor((this.seasonCount || 0) / 4) + 1;
      return { year: yr, seasonName: this.getCurrentSeason().name, label: `Năm ${yr} · Mùa ${this.getCurrentSeason().name}` };
    },
    getWeatherMeta: () => ({ duration: 50 }),
    getTotalPop: () => 4,
    syncDifficultyUI() {},
    syncSaveTimeMeta() {},
    recordArchetypeUnlocked() {},
    clearAllStrandedVillagers() {},
    _readTutorialDone: () => true,
    createNextEndlessBounty: () => null,
  });

  const legacySave = {
    v: 3,
    difficulty: "nightmare",
    peacePause: false,
    diamond: 999,
    equips: [{ id: "old_sword" }],
    upgrades: { armor: 5 },
    wave: 15,
    village: { wood: 100, stone: 50, grain: 80, mana: 120, buildings: [] },
    creature: { growth: 25, alignment: 10, hp: 200, energy: 80, mood: 75, hunger: 20 },
    waves: { waveNumber: 15, wavesCleared: 15, countdown: 49 },
    meta: { seasonCount: 5 },
  };
  assert.equal(game.loadProgress(legacySave), true, "Legacy save with diamond/equips/upgrades/nightmare loads cleanly");
  assert.equal(game.difficulty, "normal", "Legacy nightmare save normalized to normal");
  assert.equal(game.peacePause, true, "Legacy save migrated 1-way to peacePause=true");
  assert.equal(waves.peacePause, true, "WaveManager inherits peacePause=true on legacy migration");
  assert.equal(waves.state, "COUNTDOWN", "WaveManager stays in valid COUNTDOWN state");
  assert.equal(Number.isNaN(wolf.hp) || Number.isNaN(village.mana), false, "No NaN values after loading legacy save");

  const migratedOptIn = Object.assign({}, legacySave, { godgameMigrated: true, peacePause: false });
  assert.equal(game.loadProgress(migratedOptIn), true);
  assert.equal(game.peacePause, true, "Phương án A keeps peaceful Godgame mode locked on without TD wave timers");

  wolf._calendarLabel = "Năm 2 · Mùa Hạ";
  wolf.rememberEvent("Bảo vệ dân làng an toàn", "warm", 0);
  assert.equal(wolf.wolfMemories[0].calendar, "Năm 2 · Mùa Hạ");
  const chron = [];
  SoulSystem.appendChronicleEntry(chron, { wave: 0, calendar: "Năm 2 · Mùa Hạ", icon: "📜", text: "Khởi dựng Đài Thần" });
  assert.equal(chron[0].calendar, "Năm 2 · Mùa Hạ");
  assert.equal(uiSrc.includes("Đợt ${m.wave}") || uiSrc.includes("Đợt ${ch.wave}"), false, "ui_hud.js no longer renders Đợt X in Wolf memories or Chronicle");
});

test("88) Commit 2: Canvas HUD 1:1 CSS scale, zero Niềm Tin, grain 🌾 icon, single Bước 1/4, Khen/Phạt & Oracle overlap guards, v72+ cache", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const css = fs.readFileSync(path.resolve(process.cwd(), "style.css"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1. Canvas HUD 1:1 CSS pixel scaling & hide wave countdown when peacePause is active
  const hudStart = mainSrc.indexOf("    renderCanvasHUD(ctx) {");
  const hudEnd = mainSrc.indexOf("    render(", hudStart);
  const hudFn = mainSrc.slice(hudStart, hudEnd > hudStart ? hudEnd : hudStart + 6000);
  assert.ok(
    hudFn.includes("const sx = CANVAS_W / cssW;") && hudFn.includes("ctx.scale(sx, sy);"),
    "renderCanvasHUD normalizes Canvas HUD to 1:1 CSS pixels"
  );
  assert.ok(
    hudFn.includes("else if (!this.peacePause)"),
    "renderCanvasHUD hides top-right wave countdown when peacePause is enabled"
  );

  // 2. Single Bước 1/4 in static HTML & dynamic syncGuideUI + hide guideBanner when Khen/Phạt pill is open
  assert.ok(html.includes('<span id="guideStepBadge" class="guide-badge">Bước 1/4</span>'));
  assert.equal(html.includes("Bước 1/4: Nhấc 1 người dân"), false, "index.html #guideStepText does not repeat Bước 1/4");
  assert.equal(uiSrc.includes('1: "Bước 1/4:'), false, "ui_hud.js STEP_TEXTS[1] does not repeat Bước 1/4");
  assert.ok(
    uiSrc.includes('const feedbackOpen = Boolean(this.wolfFeedbackPill && !this.wolfFeedbackPill.classList.contains("hidden"));') &&
      uiSrc.includes("oracleOpen || feedbackOpen || tutActive"),
    "syncGuideUI hides #guideBanner while #wolfFeedbackPill is visible"
  );

  // 3. Grain icon on top HUD uses 🌾 instead of diamond ◆
  const grainChipIdx = html.indexOf('id="chipGrain"');
  const grainChipSnippet = html.slice(grainChipIdx, grainChipIdx + 220);
  assert.ok(grainChipSnippet.includes("🌾"), "#chipGrain uses 🌾 grain icon");
  assert.equal(grainChipSnippet.includes("◆"), false, "#chipGrain no longer uses diamond ◆ icon");

  // 4. Terminology sync: zero user-facing "Niềm Tin" / "niềm tin" in HTML & user-facing JS strings
  for (const rel of ["index.html", "js/main.js", "js/ui_hud.js", "js/creature.js", "js/blessings.js", "js/soul_system.js", "js/combat.js"]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(/niềm tin/i.test(src), false, `${rel} uses Đức Tin consistently with zero Niềm Tin remnants`);
  }

  // 5. Overlap guards in CSS & JS (top HUD overflow, #oracleModal vs #altarEconomyPopover, 44x44 touch targets)
  assert.ok(css.includes(".hud-top-bar .empire-strip") && css.includes("overflow-x: auto;"), "Top HUD empire-strip guards against colliding with #wolfTagGroup");
  assert.ok(
    css.includes(".game-viewport.altar-popover-open .oracle-modal") &&
      css.includes("#commandDock.command-dock.has-altar-popover-open"),
    "CSS lifts #oracleModal & raises #commandDock z-index when Altar Economy popover is open"
  );
  assert.ok(
    mainSrc.includes('vp.classList.add("altar-popover-open")') && mainSrc.includes('vp.classList.remove("altar-popover-open")'),
    "main.js toggles altar-popover-open fallback class on .game-viewport"
  );
  assert.ok(
    css.includes("@media (pointer: coarse)") && css.includes("min-width: 44px;") && css.includes("min-height: 44px;"),
    "Coarse-pointer touch targets enforce >= 44x44px"
  );

  // 6. Cache busting bumped to v72+ / style v29
  assert.ok(html.includes("style.css?v=29") && /js\/main\.js\?v=(7[2-9]|[8-9]\d)/.test(html), "index.html bumped style.css?v=29 and main.js?v=72+");
  assert.match(sw, /bw2pixel-cache-v(7[2-9]|[8-9]\d)/, "sw.js bumped to bw2pixel-cache-v72+");
});

test("89) Phương án A Pure Godgame: zero RPG Diamonds/Cổ Ngữ/TD Waves UI, Lighthouse building, Civilization Honor & Sức Khỏe/Thể Chất/Linh Khí HUD", () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), "js/ui_hud.js"), "utf8");
  const soulSrc = fs.readFileSync(path.resolve(process.cwd(), "js/soul_system.js"), "utf8");
  const villageSrc = fs.readFileSync(path.resolve(process.cwd(), "js/village.js"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1. Removed dead RPG/TD DOM panels & buttons
  for (const removedId of ["mindBlessingsSection", "btnPeacePause", "challengeDraftModal"]) {
    assert.equal(html.includes(`id="${removedId}"`), false, `Removed RPG/TD DOM #${removedId} from index.html`);
  }

  // 2. Lighthouse (Hải Đăng) replaces Tháp Canh while keeping "tower" type key for legacy saves
  assert.ok(html.includes("🗼 Hải Đăng"), "index.html build button shows 🗼 Hải Đăng");
  assert.equal(html.includes("🗼 Tháp Canh"), false, "index.html no longer shows 🗼 Tháp Canh");
  assert.ok(villageSrc.includes('name: "Hải Đăng"'), "BUILDING_DEFS.tower renamed to Hải Đăng");

  // 3. Godgame HUD terminology: Sức Khỏe, Thể Chất, Linh Khí (no NỘ!, no raw ATK/HP labels, no 10-wave TD victory)
  assert.ok(html.includes('<span class="combat-lbl">Sức Khỏe</span>'), "Mind drawer shows Sức Khỏe");
  assert.ok(html.includes('<span class="combat-lbl">Thể Chất</span>'), "Mind drawer shows Thể Chất");
  assert.equal(uiSrc.includes('"NỘ!"'), false, "Top HUD wolf tag no longer displays NỘ!");
  assert.ok(html.includes("VINH DANH VĂN MINH ĐẢO THẦN THOẠI"), "#victoryModal reframed to Civilization Honor");
  assert.equal(html.includes("qua 10 đợt Hải Quái"), false, "#victoryModal removes 10-wave TD copy");

  // 4. Zero 💎 / Ấn Ký in soul_system.js & sw.js bumped to v73+
  assert.equal(/💎|Kim Cương|Ấn Ký/.test(soulSrc), false, "soul_system.js has zero Diamond/Ấn Ký remnants");
  assert.match(sw, /bw2pixel-cache-v(7[3-9]|[8-9]\d)/, "sw.js bumped to bw2pixel-cache-v73+");
});

test("90) Fix FishSchool starvation bug: fishSchoolTimer ticks independently of Event Pacer and prioritizes Tutorial Step 4/4", () => {
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const idx = mainSrc.indexOf("const hasActiveBossOrKraken = Boolean(this.waves.getActiveBoss()");
  assert.ok(idx > 0, "Found FishSchool update block in js/main.js");
  const block = mainSrc.slice(idx, idx + 900);
  assert.equal(
    block.includes('else if (!hasActiveBossOrKraken && this.canTriggerPacedEvent("fish_school"))'),
    false,
    "fishSchoolTimer is no longer gated behind canTriggerPacedEvent before counting down"
  );
  assert.ok(
    block.includes("const isStep4 = this.tutorialStep === 4 && !this.tutorialDone;") &&
      block.includes("if (isStep4 && nextTimer > 6) nextTimer = 6;") &&
      block.includes("if (this.fishSchoolTimer <= 0 && canSpawnFish)"),
    "fishSchoolTimer ticks independently and prioritizes Tutorial Step 4/4 within 6s"
  );
});

test("91) Phase 2 Living Village: night rest cycle, Tribe Prayer Requests, cached Organic Footpaths, Alignment Architecture & v74 cache", () => {
  const entitiesSrc = fs.readFileSync(path.resolve(process.cwd(), "js/entities.js"), "utf8");
  const villageSrc = fs.readFileSync(path.resolve(process.cwd(), "js/village.js"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  // 1. Night rest cycle & prayer emotes in Villager.update
  assert.ok(
    entitiesSrc.includes("const isNightVillager = Boolean(") &&
      entitiesSrc.includes('this.showEmote("💤"') &&
      entitiesSrc.includes('this.showEmote("🏠?"') &&
      entitiesSrc.includes("if (ctxObj && ctxObj.activePrayer && !this.isChild"),
    "Villager.update implements night house rest, homeless indicator, and active prayer emotes"
  );

  // 2. Alignment Architecture overlays in Building.render
  assert.ok(
    villageSrc.includes("const isGoodArch = bAlign >= 25;") &&
      villageSrc.includes('ctx.fillStyle = "#ffe27a"') &&
      villageSrc.includes('ctx.fillStyle = "#ff4b36"'),
    "Building.render renders Good golden/flower and Evil obsidian/brazier architecture overlays"
  );

  // 3. Tribe Prayer Requests & Organic Footpaths in main.js
  assert.ok(
    mainSrc.includes("evaluateNextTribePrayer()") &&
      mainSrc.includes("updateTribePrayer(dt)") &&
      mainSrc.includes("fulfillTribePrayer(triggerKind)") &&
      mainSrc.includes("renderTribePrayerBubble(ctx)") &&
      mainSrc.includes("renderOrganicVillageTrails(ctx, evilRatio = 0)"),
    "main.js implements Tribe Prayer Requests and cached Organic Village Footpaths"
  );
  assert.ok(
    mainSrc.includes('this.fulfillTribePrayer("rain")') &&
      mainSrc.includes('this.fulfillTribePrayer("house")') &&
      mainSrc.includes('this.fulfillTribePrayer("blessing")'),
    "Player God actions fulfill active Tribe Prayer Requests"
  );
  assert.match(sw, /bw2pixel-cache-v(7[4-9]|[8-9]\d)/, "sw.js bumped to bw2pixel-cache-v74+");
});

test("92) Phase 3 Emergent Creature AI: observeGodHabit, drought Rain auto-cast, child play, auto-fish, Altar showcase & Good/Evil aura visuals", () => {
  const sb = loadBrowserScripts(["js/blessings.js", "js/entities.js", "js/village.js", "js/equipment.js", "js/combat.js", "js/creature.js"]);
  const { Creature, TownAltar, VillageManager } = sb.BW2;
  const altar = new TownAltar(1000, 700, {});
  const village = new VillageManager(altar, {});
  const wolf = new Creature(1040, 720);

  // 1. Habit memory increments cleanly
  wolf.observeGodHabit("buildHelp");
  wolf.observeGodHabit("rainNurture");
  wolf.observeGodHabit("fireWrath");
  assert.equal(wolf.godHabits.buildHelp, 1);
  assert.equal(wolf.godHabits.rainNurture, 1);
  assert.equal(wolf.godHabits.fireWrath, 1);

  // 2. Emergent drought Rain auto-cast when spellKnowledge.rain >= 50
  wolf.spellKnowledge.rain = 60;
  let rainCalled = false;
  const didRain = wolf.tryEmergentCreatureBehavior({
    village,
    villagers: [],
    weatherKind: "drought",
    onWolfCastRain: () => {
      rainCalled = true;
    },
  });
  assert.equal(didRain, true);
  assert.equal(rainCalled, true, "Wolf autonomously casts learned Rain during drought");

  // 3. Emergent child play accelerates child growth & shifts village devotion
  const child = { alive: true, isChild: true, name: "Bé An", x: 1060, y: 720, childAgeTimer: 18, showEmote() {} };
  const didPlay = wolf.tryEmergentCreatureBehavior({ village, villagers: [child], weatherKind: "sunny" });
  assert.equal(didPlay, true);
  assert.ok(child.childAgeTimer < 18, "Playing with child accelerates child growth");

  // 4. Alignment Evolution Visuals in Creature.render
  const creatureSrc = fs.readFileSync(path.resolve(process.cwd(), "js/creature.js"), "utf8");
  assert.ok(
    creatureSrc.includes("if (alignVal >= 30)") && creatureSrc.includes("else if (alignVal <= -30)"),
    "Creature.render draws Good divine halo & Evil crimson ember visuals"
  );
});

test("93) Phase 4 World Cycle & Ascension: 4 Civilization Eras, 3 Natural Island Events, ascendToNewIsland keeping Wolf & v75 cache", () => {
  const sb = loadBrowserScripts(["js/soul_system.js", "js/blessings.js", "js/entities.js", "js/village.js"]);
  const { VillageManager, TownAltar, SoulSystem } = sb.BW2;
  const altar = new TownAltar(1000, 700, {});
  const village = new VillageManager(altar, {});

  // 1. 4 Civilization Eras progression
  assert.equal(village.getCivilizationEra().era, 1, "Starts in Era 1 (Bộ Lạc Sơ Khai)");
  village.petitionImpressivenessBonus = 100;
  assert.equal(village.getCivilizationEra().era, 2, "Reaches Era 2 (Làng Biển Thịnh Vượng) at 120★+");
  village.petitionImpressivenessBonus = 260;
  assert.equal(village.getCivilizationEra().era, 3, "Reaches Era 3 (Thánh Địa Đảo) at 280★+");
  village.petitionImpressivenessBonus = 540;
  const era4 = village.getCivilizationEra();
  assert.equal(era4.era, 4, "Reaches Era 4 (Đế Chế Huyền Thoại) at 550★+");
  assert.equal(era4.canAscend, true, "Era 4 unlocks New Island Ascension");

  // 2. 3 Natural Island Events present in SoulSystem.GREY_DILEMMAS
  const ids = new Set((SoulSystem.GREY_DILEMMAS || []).map((d) => d.id));
  for (const id of ["wildfire_dry_season", "merchant_caravel_port", "mild_village_fever"]) {
    assert.ok(ids.has(id), `GREY_DILEMMAS includes natural Godgame event ${id}`);
  }

  // 3. Ascension button, ascendToNewIsland, biome persistence & v75 cache
  const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const saveSrc = fs.readFileSync(path.resolve(process.cwd(), "js/save_system.js"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");
  assert.ok(html.includes('id="btnAscendNewIsland"'), "index.html contains #btnAscendNewIsland");
  assert.ok(mainSrc.includes("ascendToNewIsland()") && mainSrc.includes('this.islandBiome === "frost"'), "main.js implements ascendToNewIsland and Frost/Volcanic biome rendering");
  assert.ok(saveSrc.includes("ascensionCount:") && saveSrc.includes("islandBiome:"), "save_system.js persists ascensionCount and islandBiome");
  assert.match(sw, /bw2pixel-cache-v(7[5-9]|[8-9]\d)/, "sw.js bumped to bw2pixel-cache-v75+");
});

test("94) Final Ấn Ký / LootDrop Purge: zero new LootDrop spawns, zero RPG pickup/salvage text, v76 cache", () => {
  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), "js/main.js"), "utf8");
  const creatureSrc = fs.readFileSync(path.resolve(process.cwd(), "js/creature.js"), "utf8");
  const blessingsSrc = fs.readFileSync(path.resolve(process.cwd(), "js/blessings.js"), "utf8");
  const sw = fs.readFileSync(path.resolve(process.cwd(), "sw.js"), "utf8");

  assert.equal(mainSrc.includes("new LootDrop("), false, "js/main.js has zero new LootDrop() spawns");
  assert.equal(mainSrc.includes("Rớt Ấn Ký"), false, "js/main.js has zero Rớt Ấn Ký floating/log text");
  assert.equal(mainSrc.includes("Tự rã"), false, "js/main.js has zero Tự rã RPG salvage text");
  assert.equal(mainSrc.includes("🎒 Đã cất vào Kho"), false, "js/main.js has zero RPG inventory pickup text");
  assert.ok(mainSrc.includes("🏺 Cổ Vật Biển:"), "collectLootItem converts any stray legacy drop into Đức Tin & Uy Danh");
  assert.equal(creatureSrc.includes("KHO BÁU CỔ THẦN! +45💎"), false, "creature.js transcend_vault no longer grants RPG Diamonds/items");
  assert.equal(blessingsSrc.includes("tỉ lệ rớt Ấn Ký"), false, "blessings.js loot_luck no longer mentions Ấn Ký drops");
  assert.match(sw, /bw2pixel-cache-v76/, "sw.js bumped to bw2pixel-cache-v76");
});






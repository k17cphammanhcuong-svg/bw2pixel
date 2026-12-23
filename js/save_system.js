/**
 * js/save_system.js
 * Hệ thống Save / Load / Export / Import / Reset / Kỷ Lục tách khỏi js/main.js
 * bằng mô hình Prototype Mixin (`window.BW2.SaveSystemMixin`).
 * Giữ nguyên 100% cấu trúc JSON save và các key localStorage:
 * - bw2_dao_than_thoai_save_v1
 * - bw2_records_v1
 * - bw2_tutorial_done_v1 (đọc qua this._readTutorialDone())
 */
(function (global) {
  "use strict";

  global.BW2 = global.BW2 || {};

  function getShared() {
    return (global.BW2 && global.BW2.MAIN_SHARED) || {};
  }

  const SaveSystemMixin = {
    /** Gói 2: Bảng Kỷ Lục & Thành Tựu Đảo lưu vĩnh viễn ở localStorage key "bw2_records_v1" */
    loadRecords() {
      const validIds = ["guardian", "feral", "free_spirit", "tyrant", "mystic"];
      const validBadgeIds = ["milestone_admiral", "milestone_leviathan", "milestone_archmage"];
      const validEndingIds = [
        "sanctuary_of_dawn",
        "obsidian_dominion",
        "wild_providence",
        "iron_republic",
        "silent_veil",
        "mythic_harmony",
      ];
      const fallback = {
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
      };
      try {
        const raw = window.localStorage.getItem("bw2_records_v1");
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return fallback;
        const unlocked = Array.isArray(parsed.unlockedArchetypes)
          ? Array.from(new Set(parsed.unlockedArchetypes.filter((id) => validIds.includes(id))))
          : [];
        const milestoneWaves = Array.isArray(parsed.milestoneWaves)
          ? Array.from(
              new Set(
                parsed.milestoneWaves
                  .map((n) => Math.floor(Number(n) || 0))
                  .filter((n) => n >= 20 && n % 10 === 0)
              )
            ).sort((a, b) => a - b)
          : [];
        const milestoneBadges = Array.isArray(parsed.milestoneBadges)
          ? Array.from(new Set(parsed.milestoneBadges.filter((id) => validBadgeIds.includes(id))))
          : [];
        const unlockedEndings = Array.isArray(parsed.unlockedEndings)
          ? Array.from(new Set(parsed.unlockedEndings.filter((id) => validEndingIds.includes(id))))
          : [];
        return {
          bestWave: Math.max(0, Math.floor(Number(parsed.bestWave) || 0)),
          bestYear: Math.max(1, Math.floor(Number(parsed.bestYear) || 1)),
          bestPop: Math.max(4, Math.floor(Number(parsed.bestPop) || 4)),
          bestImpressiveness: Math.max(48, Math.floor(Number(parsed.bestImpressiveness) || 48)),
          wolfSpellsLearned: Math.max(0, Math.min(3, Math.floor(Number(parsed.wolfSpellsLearned) || 0))),
          wolfSpellsCast: Math.max(0, Math.floor(Number(parsed.wolfSpellsCast) || 0)),
          totalKrakenDefeated: Math.max(0, Math.floor(Number(parsed.totalKrakenDefeated) || 0)),
          totalEnemiesKilled: Math.max(0, Math.floor(Number(parsed.totalEnemiesKilled) || 0)),
          duelsWon: Math.max(0, Math.floor(Number(parsed.duelsWon) || 0)),
          unlockedArchetypes: unlocked,
          clearedNightmare: Boolean(parsed.clearedNightmare),
          milestoneWaves,
          milestoneBadges,
          unlockedEndings,
        };
      } catch {
        return fallback;
      }
    },

    saveRecords() {
      try {
        window.localStorage.setItem("bw2_records_v1", JSON.stringify(this.records || this.loadRecords()));
      } catch {}
    },

    formatSavedAt(ts) {
      if (!Number.isFinite(ts) || ts <= 0) return "Bản lưu trước";
      const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diffSec < 45) return "Vừa xong";
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      return `${hh}:${mm} · ${dd}/${mo}`;
    },

    syncSaveTimeMeta() {
      if (!this.saveTimeMeta) return;
      if (this._saveFlashTimer) return;
      this.saveTimeMeta.textContent = this.lastSavedAt ? this.formatSavedAt(this.lastSavedAt) : "Chưa lưu";
    },

    inspectSavedProgress() {
      try {
        const raw = window.localStorage.getItem("bw2_dao_than_thoai_save_v1");
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || typeof data !== "object") return null;
        if (data.v !== 1 && data.v !== 2 && data.v !== 3) return null;
        if (!data.creature && !data.village) return null;
        return data;
      } catch (err) {
        console.warn("[BW2 Load Inspect]", err);
        return null;
      }
    },

    openSaveChoiceModal(data) {
      if (!this.saveChoiceModal || !data) return;
      const { SEASONS } = getShared();
      const growth = Math.round(Math.max(0, Math.min(100, (data.creature && data.creature.growth) || 0)));
      const stageNames = [
        "Ấu Lang",
        "Linh Sói Con",
        "Sói Thiếu Niên",
        "Sói Thanh Niên",
        "Sói Trưởng Thành",
        "Cự Lang Vương",
        "Lang Nhân Giác Tỉnh",
        "Chiến Lang Thần Tướng",
        "Hộ Quốc Lang Vương",
        "Thượng Cổ Chiến Thần Lang",
      ];
      const stageIdx = Math.min(stageNames.length - 1, Math.floor(growth / 10));
      const vVisible = Array.isArray(data.villagers) ? data.villagers.length : 4;
      const vReserve =
        data.village && Number.isFinite(data.village.reservePop)
          ? Math.max(0, Math.floor(data.village.reservePop))
          : 0;
      const vCount = vVisible + vReserve;
      const bList = data.village && Array.isArray(data.village.buildings) ? data.village.buildings : [];
      const bCount = Math.max(1, bList.length);
      const seasonCount =
        data.meta && Number.isFinite(Number(data.meta.seasonCount))
          ? Math.max(0, Math.floor(Number(data.meta.seasonCount)))
          : 0;
      const yearNum = Math.floor(seasonCount / 4) + 1;
      const sList = Array.isArray(SEASONS) && SEASONS.length ? SEASONS : [{ name: "Xuân" }, { name: "Hạ" }, { name: "Thu" }, { name: "Đông" }];
      const sIdx = Number.isFinite(Number(data.seasonIndex))
        ? ((Math.floor(Number(data.seasonIndex)) % sList.length) + sList.length) % sList.length
        : seasonCount % sList.length;
      const rawSeasonName = (sList[sIdx] && sList[sIdx].name) || "Xuân";
      const seasonLabel = /^Mùa\s+/i.test(rawSeasonName) ? rawSeasonName : `Mùa ${rawSeasonName}`;
      let estImp = Number.isFinite(Number(data.village && data.village.savedImpressiveness))
        ? Math.max(0, Math.round(Number(data.village.savedImpressiveness)))
        : 0;
      if (estImp <= 0) {
        const bDefs = (global.BW2 && global.BW2.BUILDING_DEFS) || {};
        estImp = 48 + Math.max(0, Math.floor(Number(data.village && data.village.petitionImpressivenessBonus) || 0));
        for (const sb of bList) {
          if (sb && sb.built !== false && bDefs[sb.type]) {
            const lv = Math.max(1, Math.floor(Number(sb.level) || 1));
            estImp += Math.round((bDefs[sb.type].impressiveness || 0) * (1 + (lv - 1) * 0.45));
          }
        }
      }

      if (this.scWolfMeta) this.scWolfMeta.textContent = `${stageNames[stageIdx]} · ${growth}%`;
      if (this.scVillageMeta) this.scVillageMeta.textContent = `${vCount} dân · ${bCount} công trình`;
      const civTarget = this.scCivMeta || this.scWaveMeta;
      if (civTarget) civTarget.textContent = `Năm ${yearNum} · ${seasonLabel} · Uy Danh ${estImp}★`;
      if (this.scSavedAtMeta) this.scSavedAtMeta.textContent = this.formatSavedAt(data.savedAt);

      this.selectedNewDifficulty = "normal";
      if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.add("hidden");
      if (this.saveChoiceActions) this.saveChoiceActions.classList.remove("hidden");
      this.saveChoiceModal.classList.remove("hidden");
    },

    closeSaveChoiceModal() {
      if (this.saveChoiceModal) this.saveChoiceModal.classList.add("hidden");
      if (this.saveChoiceNewConfirm) this.saveChoiceNewConfirm.classList.add("hidden");
      if (this.saveChoiceActions) this.saveChoiceActions.classList.remove("hidden");
    },

    openResetConfirmModal() {
      if (this.resetConfirmModal) this.resetConfirmModal.classList.remove("hidden");
    },

    closeResetConfirmModal() {
      if (this.resetConfirmModal) this.resetConfirmModal.classList.add("hidden");
    },

    saveProgress(opts = {}) {
      if (!this.ready || this.sessionState !== "PLAYING") return false;
      if (opts.passive && !this._hasSessionProgress && this.elapsed < 8) return false;
      const { WORLD_W, WORLD_H, SEASON_DURATION, SEASONS } = getShared();
      try {
        const c = this.creature;
        const eq = c.equipment;
        const savedBuildings = (this.village.buildings || [])
          .filter((b) => b && b.alive)
          .map((b) => ({
            id: b.id,
            type: b.type,
            x: Math.round(b.x),
            y: Math.round(b.y),
            level: b.level || 1,
            built: Boolean(b.built),
            isRuin: Boolean(b.isRuin),
            progress: Number((b.progress || 0).toFixed(3)),
            hp: Math.round(b.hp || 100),
          }));
        const savedVillagers = (this.villagers || [])
          .filter((v) => v && v.alive)
          .map((v) => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            x: Math.round(v.x),
            y: Math.round(v.y),
            profession: v.isChild ? null : v.profession || null,
            isChild: Boolean(v.isChild),
            childAgeTimer: Number((v.childAgeTimer || 0).toFixed(2)),
            hp: Math.round(v.hp || 38),
            breedCooldown: Number((v.breedCooldown || 12).toFixed(1)),
            devotedMark: Boolean(v.devotedMark),
            resentfulMark: Boolean(v.resentfulMark),
            discipleLockTimer: Number((v.discipleLockTimer || 0).toFixed(1)),
          }));
        const now = Date.now();
        const payload = {
          v: 3,
          savedAt: now,
          creature: {
            growth: c.growth,
            alignment: c.alignment,
            hunger: c.hunger,
            energy: c.energy,
            mood: c.mood,
            bond: c.bond,
            creativity: c.creativity,
            hp: Math.round(c.hp || c.maxHp || 260),
            ultCharge: Number((c.ultCharge || 0).toFixed(1)),
            x: Math.round(c.x),
            y: Math.round(c.y),
            lastStageIndex: Number.isFinite(c.lastStageIndex) ? c.lastStageIndex : 0,
            weights: c.weights,
            habitDecrees: c.habitDecrees || {},
            personality: c.personality || null,
            wolfMemories: Array.isArray(c.wolfMemories) ? c.wolfMemories.slice(0, 5) : [],
            observedActs: c.observedActs || { nurture: 0, wrath: 0, pet: 0, slap: 0 },
            activeArchetypeId: c.activeArchetypeId || "origin",
            shapingInteractions: Math.max(0, Math.floor(Number(c.shapingInteractions) || 0)),
            learnedHabits: c.learnedHabits ? { gather: Math.round(c.learnedHabits.gather || 0), inspire: Math.round(c.learnedHabits.inspire || 0) } : { gather: 0, inspire: 0 },
            spellKnowledge: c.spellKnowledge,
            apexUpgrades: c.apexUpgrades || { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 },
            apexActualSpentDiamonds: Math.max(0, Math.round(Number(c.apexActualSpentDiamonds) || 0)),
            apexFreeMilestoneKeys: Array.isArray(c.apexFreeMilestoneKeys)
              ? Array.from(
                  new Set(
                    c.apexFreeMilestoneKeys.filter((k) =>
                      ["hp", "atk", "speed", "magic", "defense"].includes(k)
                    )
                  )
                )
              : [],
            endlessUpgrades: c.endlessUpgrades || { armor: 0, might: 0 },
            blessings: c.blessings || {},
            divineTraits: Array.isArray(c.divineTraits) ? c.divineTraits.slice() : [],
            leashMode: c.leashMode || "free",
            organicBonuses: Object.assign(
              { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 },
              c.organicBonuses || {}
            ),
            lastFeastWave: Number.isFinite(c.lastFeastWave) ? c.lastFeastWave : -1,
            birthTemperamentId: c.birthTemperamentId || null,
            wildSparkCount: Math.max(0, Math.floor(Number(c.wildSparkCount) || 0)),
            wildMutations: Array.isArray(c.wildMutations) ? c.wildMutations.slice(0, 3) : [],
            forbidDecreeCount: Math.max(0, Math.floor(Number(c.forbidDecreeCount) || 0)),
            infinitePowerStacks: Math.max(0, Math.floor(Number(c.infinitePowerStacks) || 0)),
            soulHarvestBonusHp: Math.min(1200, Math.max(0, Math.floor(Number(c.soulHarvestBonusHp) || 0))),
            hasMetKraken: Boolean(c.hasMetKraken),
            krakenOracleAsked: Boolean(c.krakenOracleAsked),
            equipment: eq
              ? {
                  equipped: eq.equipped,
                  inventory: eq.inventory,
                  essence: eq.essence,
                  nonBossDryKills: eq.nonBossDryKills,
                  bossDryMythic: eq.bossDryMythic,
                  firstBossDropped: eq.firstBossDropped,
                  autoSalvageTier: eq.autoSalvageTier || "off",
                }
              : null,
          },
          village: {
            wood: this.village.wood,
            stone: this.village.stone,
            grain: this.village.grain,
            mana: this.village.mana,
            altarHp: this.altar ? Math.round(this.altar.hp) : 600,
            festivalBlessing: this.village.festivalBlessing || 0,
            festivalTimer: this.village.festivalTimer || 0,
            festivalsHeld: this.village.festivalsHeld || 0,
            reservePop: Math.max(0, Math.floor(this.village.reservePop || 0)),
            petitionImpressivenessBonus: Math.max(0, Math.floor(this.village.petitionImpressivenessBonus || 0)),
            militaryTechLv: Math.max(0, Math.floor(this.village.militaryTechLv || 0)),
            wonderRelics: Array.isArray(this.village.wonderRelics) ? [...this.village.wonderRelics] : [],
            villagePulse: this.village.villagePulse
              ? {
                  devotion: Math.max(0, Math.min(100, Math.round(this.village.villagePulse.devotion || 55))),
                  dread: Math.max(0, Math.min(100, Math.round(this.village.villagePulse.dread || 15))),
                }
              : { devotion: 55, dread: 15 },
            tribeTraitId: this.village.tribeTraitId || null,
            buildings: savedBuildings,
          },
          villagers: savedVillagers,
          waves: {
            waveNumber: this.waves.waveNumber,
            wavesCleared: this.waves.wavesCleared,
            totalKilled: this.waves.totalKilled,
            countdown: Number((this.waves.countdown || 50).toFixed(1)),
            predatorTimer: Number((this.waves.predatorTimer || 45).toFixed(1)),
            activeChallengeId: this.waves.activeChallengeId || null,
            challengeWavesLeft: Math.max(0, Math.floor(this.waves.challengeWavesLeft || 0)),
          },
          trialIndex: this.trialIndex,
          trialProgress: this.trials.map((t) => t.progress),
          trialProgressById: Object.fromEntries(this.trials.map((t) => [t.id, t.progress])),
          endlessBounty: this.endlessBounty || null,
          bountiesCompleted: this.bountiesCompleted || 0,
          meta: {
            elapsed: Number((this.elapsed || 0).toFixed(1)),
            dayClock: Number((this.dayClock || 24).toFixed(1)),
            timeMode: this.timeMode || "auto",
            guideDismissed: Boolean(this.guideDismissed),
            victoryShown: Boolean(this.victoryShown),
            civilizationVictoryShown: Boolean(this.civilizationVictoryShown),
            pilgrimShipCooldown: Number(Math.max(0, Number(this.pilgrimShipCooldown) || 0).toFixed(1)),
            freeBlessingDraws: Math.max(0, Math.floor(this.freeBlessingDraws || 0)),
            manualBlessingDraws: Math.max(0, Math.floor(this.manualBlessingDraws || 0)),
            manualBlessingDrawsThisWave: Math.max(0, Math.floor(this.manualBlessingDrawsThisWave || 0)),
            rivalDuelCooldown: Number((Number.isFinite(this.rivalDuelCooldown) ? this.rivalDuelCooldown : 240).toFixed(1)),
            krakenGlobalCooldown: Number(Math.max(0, Number(this.krakenGlobalCooldown) || 0).toFixed(1)),
            eventPacerCooldown: Number(Math.max(0, Number(this.eventPacerCooldown) || 0).toFixed(1)),
            firstArtifactGuaranteed: Boolean(this._firstArtifactGuaranteed),
            militiaDesired: Math.max(0, Math.floor(this.militiaDesired || 0)),
            autoMilitiaAnnounced: Boolean(this._autoMilitiaAnnounced),
            weather: this.weather
              ? {
                  kind: this.weather.kind,
                  timer: Number((this.weather.timer || 40).toFixed(1)),
                  duration: this.weather.duration || 50,
                  lastHarsh: this.weather.lastHarsh || null,
                }
              : null,
            miracleCooldowns: this.miracleCooldowns
              ? {
                  storm: Number((this.miracleCooldowns.storm || 0).toFixed(1)),
                  goldRain: Number((this.miracleCooldowns.goldRain || 0).toFixed(1)),
                  titan: Number((this.miracleCooldowns.titan || 0).toFixed(1)),
                }
              : null,
            ascensionCount: Math.max(0, Math.floor(Number(this.ascensionCount) || 0)),
            islandBiome: ["emerald", "frost", "volcanic"].includes(this.islandBiome) ? this.islandBiome : "emerald",
            currentEraNumber: Math.max(1, Math.min(4, Math.floor(Number(this.currentEraNumber) || 1))),
            pendingConsequences: Array.isArray(this.pendingConsequences) ? this.pendingConsequences.slice(0, 12) : [],
            lastEchoResolvedWave: Number.isFinite(Number(this.lastEchoResolvedWave)) ? Math.floor(Number(this.lastEchoResolvedWave)) : -1,
            godHandKarma:
              this.godHandKarma && typeof this.godHandKarma === "object"
                ? {
                    mercy: Math.max(0, Math.floor(Number(this.godHandKarma.mercy) || 0)),
                    wrath: Math.max(0, Math.floor(Number(this.godHandKarma.wrath) || 0)),
                    mercyTier: Math.max(0, Math.floor(Number(this.godHandKarma.mercyTier) || 0)),
                    wrathTier: Math.max(0, Math.floor(Number(this.godHandKarma.wrathTier) || 0)),
                  }
                : { mercy: 0, wrath: 0, mercyTier: 0, wrathTier: 0 },
            ignoredPetitionsCount: Math.max(0, Math.floor(Number(this.ignoredPetitionsCount) || 0)),
            ignoredDilemmasCount: Math.max(0, Math.floor(Number(this.ignoredDilemmasCount) || 0)),
            activeOmenId: this.activeOmenId || null,
            seasonCount: Math.max(0, Math.floor(Number(this.seasonCount) || 0)),
            pulseOmenSeasonToken: Number.isFinite(Number(this.pulseOmenSeasonToken)) ? Math.floor(Number(this.pulseOmenSeasonToken)) : -1,
            fateChoices: this.fateChoices && typeof this.fateChoices === "object" ? Object.assign({}, this.fateChoices) : {},
            chronicle: Array.isArray(this.chronicle) ? this.chronicle.slice(-16) : [],
            islandEndingId: this.islandEndingId || null,
            seaKarma: Math.max(-100, Math.min(100, Math.round(Number(this.seaKarma) || 0))),
            islandBoons: Array.isArray(this.islandBoons) ? this.islandBoons.slice(0, 2) : [],
            wolfDefianceTriggered: Boolean(this.wolfDefianceTriggered),
            lastMoralEventId: this.lastMoralEventId || null,
            seenDilemmas: Array.isArray(this.seenDilemmas) ? this.seenDilemmas.slice(0, 32) : [],
          },
          difficulty: "normal",
          godgameMigrated: true,
          peacePause: Boolean(this.peacePause),
          seasonIndex: Math.max(0, Math.floor(this.seasonIndex || 0)) % SEASONS.length,
          seasonTimer: Number((Number.isFinite(this.seasonTimer) ? this.seasonTimer : SEASON_DURATION).toFixed(1)),
          claimedImpressMilestones: Array.isArray(this.claimedImpressMilestones)
            ? this.claimedImpressMilestones.slice()
            : [],
          workforceAuto: Boolean(this.workforceAuto),
          seaDisturbance: this.seaDisturbance || 0,
          krakenKilled: this.krakenKilled || 0,
          worldW: WORLD_W,
          worldH: WORLD_H,
        };
        if (this.village && typeof this.village.getImpressiveness === "function") {
          payload.village.savedImpressiveness = Math.round(this.village.getImpressiveness());
        }
        if (typeof this.syncGodgameRecords === "function") {
          this.syncGodgameRecords();
        }
        window.localStorage.setItem("bw2_dao_than_thoai_save_v1", JSON.stringify(payload));
        this._hasSessionProgress = true;
        this.lastSavedAt = now;
        this.syncSaveTimeMeta();
        if (opts.manual && this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "💾 Đã lưu tiến trình Đảo Thần Thoại!", "#9bf5c2", 20);
        }
        return true;
      } catch (err) {
        console.warn("[BW2 Save]", err);
        if (opts.manual && this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "⚠ Trình duyệt đang chặn lưu bộ nhớ!", "#ff8a75", 20);
        }
        return false;
      }
    },

    /** Mã hóa & sao chép mã Save (Base64 UTF-8) ra clipboard kèm fallback window.prompt */
    exportSaveCode(opts = {}) {
      this.saveProgress({ manual: false });
      const raw = window.localStorage.getItem("bw2_dao_than_thoai_save_v1");
      if (!raw) {
        if (this.sfx) this.sfx.error();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 84, "⚠ Chưa có dữ liệu Save để xuất!", "#ff8a75", 20);
        }
        return null;
      }
      let encoded = "";
      try {
        encoded = window.btoa(unescape(encodeURIComponent(raw)));
      } catch (err) {
        console.warn("[BW2 ExportSave]", err);
        if (this.sfx) this.sfx.error();
        return null;
      }
      const notifySuccess = () => {
        if (this.sfx) this.sfx.pickup();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "📤 Đã sao chép mã Save!", "#9bf5c2", 21);
        }
      };
      const fallbackPrompt = () => {
        if (!opts.silent) {
          window.prompt("Sao chép mã Save bên dưới để chuyển sang máy khác:", encoded);
        }
        notifySuccess();
      };
      if (!opts.silent && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(encoded)
          .then(() => notifySuccess())
          .catch(() => fallbackPrompt());
      } else if (!opts.silent) {
        fallbackPrompt();
      }
      return encoded;
    },

    /** Giải mã & kiểm tra tính hợp lệ của mã Save (Base64 hoặc JSON) trước khi ghi đè localStorage */
    importSaveCode(rawInput, opts = {}) {
      const trimmed = typeof rawInput === "string" ? rawInput.trim() : "";
      if (!trimmed) {
        if (this.sfx) this.sfx.error();
        return false;
      }
      let parsed = null;
      const tryDecode = (str) => {
        if (str.startsWith("{")) {
          return JSON.parse(str);
        }
        try {
          const decoded = decodeURIComponent(escape(window.atob(str)));
          return JSON.parse(decoded);
        } catch (_b64Err) {
          return JSON.parse(str);
        }
      };
      try {
        parsed = tryDecode(trimmed);
      } catch (_err) {
        parsed = null;
      }
      if (!parsed || typeof parsed !== "object" || (!parsed.village && !parsed.creature)) {
        if (this.sfx) this.sfx.error();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "⚠ Mã Save không hợp lệ — giữ nguyên bản lưu cũ!", "#ff8a75", 20);
        }
        return false;
      }
      try {
        window.localStorage.setItem("bw2_dao_than_thoai_save_v1", JSON.stringify(parsed));
        if (this.sfx) this.sfx.pickup();
        if (this.particles && this.altar) {
          this.particles.spawnText(this.altar.x, this.altar.y - 86, "📥 Đã nhập mã Save! Đang khôi phục đảo...", "#9bf5c2", 21);
        }
        if (opts.reload) {
          window.location.reload();
        }
        return true;
      } catch (err) {
        console.warn("[BW2 ImportSave]", err);
        if (this.sfx) this.sfx.error();
        return false;
      }
    },

    loadProgress(preParsedData = null) {
      const { WORLD_W, WORLD_H, MAX_VISIBLE_VILLAGERS, SEASON_DURATION, SEASONS } = getShared();
      const { BUILDING_DEFS, Building, Villager } = global.BW2;
      try {
        const data = preParsedData || this.inspectSavedProgress();
        if (!data) return false;

        // Tự động căn giữa lại tọa độ làng cũ khi mở rộng kích thước đảo (2400x1440 -> 2880x1728)
        const savedWorldW = Number.isFinite(data.worldW) ? data.worldW : 2400;
        const savedWorldH = Number.isFinite(data.worldH) ? data.worldH : 1440;
        const offsetX = (WORLD_W - savedWorldW) * 0.5;
        const offsetY = (WORLD_H - savedWorldH) * 0.5;

        const c = this.creature;
        if (data.village) {
          if (Number.isFinite(data.village.wood)) this.village.wood = data.village.wood;
          if (Number.isFinite(data.village.stone)) this.village.stone = data.village.stone;
          if (Number.isFinite(data.village.grain)) this.village.grain = data.village.grain;
          if (Number.isFinite(data.village.festivalBlessing)) this.village.festivalBlessing = data.village.festivalBlessing;
          if (Number.isFinite(data.village.festivalTimer)) this.village.festivalTimer = Math.max(0, data.village.festivalTimer);
          if (Number.isFinite(data.village.festivalsHeld)) this.village.festivalsHeld = data.village.festivalsHeld;
          this.village.reservePop = Number.isFinite(data.village.reservePop)
            ? Math.max(0, Math.floor(data.village.reservePop))
            : 0;
          this.village.petitionImpressivenessBonus = Number.isFinite(data.village.petitionImpressivenessBonus)
            ? Math.max(0, Math.floor(data.village.petitionImpressivenessBonus))
            : 0;
          this.village.militaryTechLv = Number.isFinite(data.village.militaryTechLv)
            ? Math.min(12, Math.max(0, Math.floor(data.village.militaryTechLv)))
            : 0;
          const validRelicDefs = global.BW2 && global.BW2.WONDER_RELICS ? global.BW2.WONDER_RELICS : null;
          this.village.wonderRelics = Array.isArray(data.village.wonderRelics)
            ? Array.from(
                new Set(
                  data.village.wonderRelics.filter((id) =>
                    typeof id === "string" && (!validRelicDefs || Boolean(validRelicDefs[id]))
                  )
                )
              )
            : [];
          const ssLoad = global.BW2 && global.BW2.SoulSystem;
          this.village.villagePulse =
            ssLoad && typeof ssLoad.normalizeVillagePulse === "function"
              ? ssLoad.normalizeVillagePulse(data.village.villagePulse)
              : { devotion: 55, dread: 15 };
          // Khôi phục toàn bộ công trình đã xây & cấp nâng cấp (hỗ trợ cả khi 0 công trình)
          if (Array.isArray(data.village.buildings)) {
            const restored = [];
            for (const sb of data.village.buildings) {
              if (!sb || !BUILDING_DEFS[sb.type]) continue;
              if (!Number.isFinite(sb.x) || !Number.isFinite(sb.y)) continue;
              const bx = Math.max(120, Math.min(WORLD_W - 120, sb.x + offsetX));
              const by = Math.max(120, Math.min(WORLD_H - 120, sb.y + offsetY));
              restored.push(
                new Building({
                  id: sb.id,
                  type: sb.type,
                  x: bx,
                  y: by,
                  sprites: this.villageSprites,
                  built: Boolean(sb.built),
                  isRuin: Boolean(sb.isRuin),
                  progress: sb.progress,
                  level: sb.level || 1,
                  hp: sb.hp,
                })
              );
            }
            this.village.buildings = restored;
          }
        }

        // Khôi phục toàn bộ dân làng & nghề nghiệp
        if (Array.isArray(data.villagers) && data.villagers.length > 0) {
          const restoredV = [];
          for (const sv of data.villagers) {
            if (!sv || !Number.isFinite(sv.x) || !Number.isFinite(sv.y)) continue;
            let vx = sv.x + offsetX;
            let vy = sv.y + offsetY;
            if (!this.island.isOnLand(vx, vy)) {
              vx = this.island.centerX + (Math.random() - 0.5) * 140;
              vy = this.island.centerY + 120 + (Math.random() - 0.5) * 60;
            }
            restoredV.push(
              new Villager({
                id: sv.id,
                name: sv.name,
                gender: sv.gender === "female" ? "female" : "male",
                x: vx,
                y: vy,
                profession: sv.isChild ? null : sv.profession || null,
                isChild: Boolean(sv.isChild),
                childAgeTimer: sv.childAgeTimer,
                hp: sv.hp,
                breedCooldown: sv.breedCooldown,
                devotedMark: Boolean(sv.devotedMark),
                resentfulMark: Boolean(sv.resentfulMark),
                discipleLockTimer: Number.isFinite(sv.discipleLockTimer) ? Math.max(0, Number(sv.discipleLockTimer)) : 0,
                villageSprites: this.villageSprites,
              })
            );
          }
          if (restoredV.length > MAX_VISIBLE_VILLAGERS) {
            const overflow = restoredV.length - MAX_VISIBLE_VILLAGERS;
            this.villagers = restoredV.slice(0, MAX_VISIBLE_VILLAGERS);
            this.village.reservePop = Math.max(0, Math.floor(this.village.reservePop || 0)) + overflow;
          } else if (restoredV.length > 0) {
            this.villagers = restoredV;
          }
        }
        this.clearAllStrandedVillagers();

        if (data.creature) {
          if (Number.isFinite(data.creature.growth)) c.growth = Math.max(0, Math.min(100, data.creature.growth));
          c.alignment = Number.isFinite(data.creature.alignment)
            ? Math.max(-100, Math.min(100, data.creature.alignment))
            : 0;
          c.spriteKey = c.isEvil() ? "wolf_evil" : "wolf_good";
          this._visualAlignment = c.alignment;
          if (this.village) this.village._alignment = c.alignment;
          if (Number.isFinite(data.creature.hunger)) c.hunger = data.creature.hunger;
          if (Number.isFinite(data.creature.energy)) c.energy = data.creature.energy;
          if (Number.isFinite(data.creature.mood)) c.mood = data.creature.mood;
          if (Number.isFinite(data.creature.bond)) c.bond = data.creature.bond;
          if (Number.isFinite(data.creature.creativity)) c.creativity = data.creature.creativity;
          if (Number.isFinite(data.creature.ultCharge)) c.ultCharge = Math.max(0, Math.min(100, data.creature.ultCharge));
          if (Number.isFinite(data.creature.lastStageIndex)) c.lastStageIndex = data.creature.lastStageIndex;
          if (Number.isFinite(data.creature.x) && Number.isFinite(data.creature.y)) {
            const cx = data.creature.x + offsetX;
            const cy = data.creature.y + offsetY;
            if (this.island.isOnLand(cx, cy)) {
              c.x = cx;
              c.y = cy;
            }
          }
          if (data.creature.weights) Object.assign(c.weights, data.creature.weights);
          if (data.creature.habitDecrees && typeof data.creature.habitDecrees === "object") {
            c.habitDecrees = Object.assign({}, data.creature.habitDecrees);
          }
          if (data.creature.personality && typeof data.creature.personality === "object") {
            Object.assign(c.personality, data.creature.personality);
          }
          c.wolfMemories = Array.isArray(data.creature.wolfMemories)
            ? data.creature.wolfMemories
                .filter((m) => m && typeof m.text === "string" && m.text.trim())
                .slice(0, 5)
            : [];
          c.observedActs =
            data.creature.observedActs && typeof data.creature.observedActs === "object"
              ? {
                  nurture: Math.max(0, Math.floor(Number(data.creature.observedActs.nurture) || 0)),
                  wrath: Math.max(0, Math.floor(Number(data.creature.observedActs.wrath) || 0)),
                  pet: Math.max(0, Math.floor(Number(data.creature.observedActs.pet) || 0)),
                  slap: Math.max(0, Math.floor(Number(data.creature.observedActs.slap) || 0)),
                }
              : { nurture: 0, wrath: 0, pet: 0, slap: 0 };
          if (typeof data.creature.activeArchetypeId === "string") {
            c.activeArchetypeId = data.creature.activeArchetypeId;
          }
          if (Number.isFinite(Number(data.creature.shapingInteractions))) {
            c.shapingInteractions = Math.max(0, Math.floor(Number(data.creature.shapingInteractions)));
          } else if (c.activeArchetypeId && c.activeArchetypeId !== "origin") {
            c.shapingInteractions = 3;
          }
          if (data.creature.learnedHabits && typeof data.creature.learnedHabits === "object") {
            c.learnedHabits = {
              gather: Math.max(0, Math.min(100, Math.round(Number(data.creature.learnedHabits.gather) || 0))),
              inspire: Math.max(0, Math.min(100, Math.round(Number(data.creature.learnedHabits.inspire) || 0))),
            };
          } else {
            c.learnedHabits = { gather: 0, inspire: 0 };
          }
          if (data.creature.spellKnowledge) {
            c.spellKnowledge = Object.assign({ rain: 0, lightning: 0, shield: 0 }, data.creature.spellKnowledge);
          }
          if (data.creature.apexUpgrades && typeof data.creature.apexUpgrades === "object") {
            const rawApex = data.creature.apexUpgrades;
            const safeApexLv = (v) => Math.min(8, Math.max(0, Math.floor(Number(v) || 0)));
            c.apexUpgrades = {
              hp: safeApexLv(rawApex.hp),
              atk: safeApexLv(rawApex.atk),
              speed: safeApexLv(rawApex.speed),
              magic: safeApexLv(rawApex.magic),
              defense: safeApexLv(rawApex.defense),
            };
          } else {
            c.apexUpgrades = { hp: 0, atk: 0, speed: 0, magic: 0, defense: 0 };
          }
          c.apexActualSpentDiamonds = Number.isFinite(Number(data.creature.apexActualSpentDiamonds))
            ? Math.max(0, Math.round(Number(data.creature.apexActualSpentDiamonds)))
            : 0;
          c.apexFreeMilestoneKeys = Array.isArray(data.creature.apexFreeMilestoneKeys)
            ? Array.from(
                new Set(
                  data.creature.apexFreeMilestoneKeys.filter((k) =>
                    ["hp", "atk", "speed", "magic", "defense"].includes(k)
                  )
                )
              )
            : [];
          if (data.creature.endlessUpgrades && typeof data.creature.endlessUpgrades === "object") {
            const rawEu = data.creature.endlessUpgrades;
            const safeEu = (v) => Math.max(0, Math.floor(Number(v) || 0));
            c.endlessUpgrades = {
              armor: safeEu(rawEu.armor),
              might: safeEu(rawEu.might),
            };
          } else {
            c.endlessUpgrades = { armor: 0, might: 0 };
          }
          if (data.creature.blessings && typeof data.creature.blessings === "object") {
            c.blessings = window.BW2Blessings
              ? window.BW2Blessings.sanitizeBlessings(data.creature.blessings)
              : Object.assign({}, data.creature.blessings);
          } else {
            c.blessings = {};
          }
          if (Array.isArray(data.creature.divineTraits)) {
            c.divineTraits =
              window.BW2Blessings && typeof window.BW2Blessings.sanitizeDivineTraits === "function"
                ? window.BW2Blessings.sanitizeDivineTraits(data.creature.divineTraits)
                : data.creature.divineTraits.filter((id) => typeof id === "string");
          } else {
            c.divineTraits = [];
          }
          c.leashMode = ["free", "guardian", "diligent", "feral"].includes(data.creature.leashMode)
            ? data.creature.leashMode
            : "free";
          if (data.creature.organicBonuses && typeof data.creature.organicBonuses === "object") {
            const rawOrg = data.creature.organicBonuses;
            const safeOrgNum = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
            c.organicBonuses = {
              maxHp: Math.round(safeOrgNum(rawOrg.maxHp)),
              atk: Math.round(safeOrgNum(rawOrg.atk)),
              speed: Math.min(36, Math.round(safeOrgNum(rawOrg.speed))),
              damageReduce: Math.min(12, Number(safeOrgNum(rawOrg.damageReduce).toFixed(1))),
              spellPower: Math.round(safeOrgNum(rawOrg.spellPower)),
              rolls: Math.floor(safeOrgNum(rawOrg.rolls)),
            };
          } else {
            c.organicBonuses = { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 };
          }
          c.lastFeastWave = Number.isFinite(data.creature.lastFeastWave) ? Math.floor(data.creature.lastFeastWave) : -1;
          const ssLoad = global.BW2 && global.BW2.SoulSystem;
          const validTemps = ssLoad && ssLoad.WOLF_TEMPERAMENTS ? ssLoad.WOLF_TEMPERAMENTS : null;
          c.birthTemperamentId =
            typeof data.creature.birthTemperamentId === "string" && (!validTemps || validTemps[data.creature.birthTemperamentId])
              ? data.creature.birthTemperamentId
              : null;
          const validMuts = ssLoad && ssLoad.WOLF_WILD_MUTATIONS ? ssLoad.WOLF_WILD_MUTATIONS : null;
          c.wildSparkCount = Math.max(0, Math.floor(Number(data.creature.wildSparkCount) || 0));
          c.wildMutations = Array.isArray(data.creature.wildMutations)
            ? Array.from(
                new Set(
                  data.creature.wildMutations.filter(
                    (id) => typeof id === "string" && (!validMuts || Boolean(validMuts[id]))
                  )
                )
              ).slice(0, 3)
            : [];
          c.forbidDecreeCount = Math.max(0, Math.floor(Number(data.creature.forbidDecreeCount) || 0));
          c.infinitePowerStacks = Math.max(0, Math.floor(Number(data.creature.infinitePowerStacks) || 0));
          c.soulHarvestBonusHp = Math.min(1200, Math.max(0, Math.floor(Number(data.creature.soulHarvestBonusHp) || 0)));
          c.hasMetKraken = Boolean(data.creature.hasMetKraken);
          c.krakenOracleAsked = Boolean(data.creature.krakenOracleAsked);
          if (data.creature.equipment && c.equipment) {
            const deq = data.creature.equipment;
            if (deq.equipped) c.equipment.equipped = Object.assign({ armor: null, crest: null, claw: null, collar: null }, deq.equipped);
            if (Array.isArray(deq.inventory)) c.equipment.inventory = deq.inventory.slice(0, c.equipment.maxInventory);
            if (Number.isFinite(deq.essence)) c.equipment.essence = deq.essence;
            if (Number.isFinite(deq.nonBossDryKills)) c.equipment.nonBossDryKills = deq.nonBossDryKills;
            if (Number.isFinite(deq.bossDryMythic)) c.equipment.bossDryMythic = deq.bossDryMythic;
            if (typeof deq.firstBossDropped === "boolean") c.equipment.firstBossDropped = deq.firstBossDropped;
            if (typeof c.equipment.setAutoSalvageTier === "function") {
              c.equipment.setAutoSalvageTier(deq.autoSalvageTier || "off");
            }
            if (typeof c.equipment.syncNextUidFromState === "function") {
              c.equipment.syncNextUidFromState();
            }
            if (typeof c.equipment.setSalvageBonusMult === "function") {
              c.equipment.setSalvageBonusMult(
                this.village && typeof this.village.hasWonderRelic === "function" && this.village.hasWonderRelic("ancient_forge")
                  ? 1.2
                  : 1.0
              );
            }
          }
          // Spec 2 Migration: Save cũ từng có trang bị ARPG hoặc Cổ Ngữ -> tự động chuyển hóa thành Thần Tích "Dư Âm Cổ Xưa"
          {
            const hadLegacyEquip = Boolean(
              c.equipment &&
                ((c.equipment.equipped && Object.values(c.equipment.equipped).some(Boolean)) ||
                  (Array.isArray(c.equipment.inventory) && c.equipment.inventory.length > 0))
            );
            const hadLegacyBlessings = Boolean(c.blessings && Object.keys(c.blessings).length > 0);
            if ((hadLegacyEquip || hadLegacyBlessings) && !c.divineTraits.includes("legacy_echo")) {
              c.divineTraits.push("legacy_echo");
            }
          }
          c.spriteKey = c.isEvil() ? "wolf_evil" : "wolf_good";
          c.updateGrowthScale(false);
          if (typeof this.village.refreshSynergies === "function") {
            this.village.refreshSynergies();
          }
          if (typeof this.village.recalculateMaxMana === "function") {
            this.village.recalculateMaxMana(c);
          }
          if (this.altar && typeof this.altar.syncMaxHp === "function") {
            this.altar.syncMaxHp(this.village.buildings);
            if (data.village && Number.isFinite(data.village.altarHp)) {
              this.altar.hp = Math.max(1, Math.min(this.altar.maxHp, data.village.altarHp));
            }
          }
          c.syncCombatStats(this.village);
          if (Number.isFinite(data.creature.hp)) {
            c.hp = Math.max(1, Math.min(c.maxHp, data.creature.hp));
          }
        }

        if (data.village) {
          const ssVil = global.BW2 && global.BW2.SoulSystem;
          const validTribes = ssVil && ssVil.TRIBE_TRAITS ? ssVil.TRIBE_TRAITS : null;
          this.village.tribeTraitId =
            typeof data.village.tribeTraitId === "string" && (!validTribes || validTribes[data.village.tribeTraitId])
              ? data.village.tribeTraitId
              : null;
          if (typeof this.village.recalculateMaxMana === "function") {
            this.village.recalculateMaxMana(c);
          }
          if (Number.isFinite(data.village.mana)) {
            this.village.mana = Math.min(this.village.maxMana, Math.max(0, data.village.mana));
          }
          if (typeof this.village.clampResources === "function") {
            this.village.clampResources();
          }
        }
        // Save cũ thiếu tribeTraitId hoặc birthTemperamentId -> tự bốc 1 bộ hợp lệ (không ghi đè personality đã nuôi)
        {
          const ssLegacy = global.BW2 && global.BW2.SoulSystem;
          if (ssLegacy && typeof ssLegacy.rollNewIslandIdentity === "function") {
            if (!this.village.tribeTraitId || (c && !c.birthTemperamentId)) {
              const rolled = ssLegacy.rollNewIslandIdentity();
              if (!this.village.tribeTraitId && rolled && rolled.tribeTraitId) {
                this.village.tribeTraitId = rolled.tribeTraitId;
              }
              if (c && !c.birthTemperamentId && rolled && rolled.birthTemperamentId) {
                c.birthTemperamentId = rolled.birthTemperamentId;
              }
            }
          }
        }
        this.pendingConsequences =
          data.meta && Array.isArray(data.meta.pendingConsequences)
            ? data.meta.pendingConsequences.filter(
                (e) =>
                  e &&
                  !e.resolved &&
                  (typeof e.sourceDilemmaId === "string" || (e.isDynamic && e.customEcho && typeof e.customEcho === "object"))
              )
            : [];
        this.lastEchoResolvedWave =
          data.meta && Number.isFinite(Number(data.meta.lastEchoResolvedWave))
            ? Math.floor(Number(data.meta.lastEchoResolvedWave))
            : -1;
        this.godHandKarma =
          data.meta && data.meta.godHandKarma && typeof data.meta.godHandKarma === "object"
            ? {
                mercy: Math.max(0, Math.floor(Number(data.meta.godHandKarma.mercy) || 0)),
                wrath: Math.max(0, Math.floor(Number(data.meta.godHandKarma.wrath) || 0)),
                mercyTier: Math.max(0, Math.floor(Number(data.meta.godHandKarma.mercyTier) || 0)),
                wrathTier: Math.max(0, Math.floor(Number(data.meta.godHandKarma.wrathTier) || 0)),
              }
            : { mercy: 0, wrath: 0, mercyTier: 0, wrathTier: 0 };
        this.ignoredPetitionsCount =
          data.meta && Number.isFinite(Number(data.meta.ignoredPetitionsCount))
            ? Math.max(0, Math.floor(Number(data.meta.ignoredPetitionsCount)))
            : 0;
        this.ignoredDilemmasCount =
          data.meta && Number.isFinite(Number(data.meta.ignoredDilemmasCount))
            ? Math.max(0, Math.floor(Number(data.meta.ignoredDilemmasCount)))
            : 0;
        this.seasonCount =
          data.meta && Number.isFinite(Number(data.meta.seasonCount))
            ? Math.max(0, Math.floor(Number(data.meta.seasonCount)))
            : 0;
        this.pulseOmenSeasonToken =
          data.meta && Number.isFinite(Number(data.meta.pulseOmenSeasonToken))
            ? Math.floor(Number(data.meta.pulseOmenSeasonToken))
            : -1;
        {
          const ssOmen = global.BW2 && global.BW2.SoulSystem;
          const validOmens = ssOmen && ssOmen.SEASONAL_OMENS ? ssOmen.SEASONAL_OMENS : null;
          const rawOmen = data.meta && typeof data.meta.activeOmenId === "string" ? data.meta.activeOmenId : null;
          if (rawOmen && (!validOmens || validOmens[rawOmen])) {
            this.activeOmenId = rawOmen;
          } else if (ssOmen && typeof ssOmen.rollSeasonalOmen === "function") {
            const rolledOmen = ssOmen.rollSeasonalOmen(null);
            this.activeOmenId = rolledOmen ? rolledOmen.id : null;
          } else {
            this.activeOmenId = null;
          }
          if (typeof this.syncActiveOmenToSubsystems === "function") {
            this.syncActiveOmenToSubsystems();
          }
          this.fateChoices =
            data.meta && data.meta.fateChoices && typeof data.meta.fateChoices === "object"
              ? Object.assign({}, data.meta.fateChoices)
              : {};
          this.chronicle =
            data.meta && Array.isArray(data.meta.chronicle)
              ? data.meta.chronicle
                  .filter((ch) => ch && typeof ch.text === "string" && ch.text.trim())
                  .slice(-16)
              : [];
          const validEndings = ssOmen && ssOmen.ISLAND_ENDINGS ? ssOmen.ISLAND_ENDINGS : null;
          const rawEnd = data.meta && typeof data.meta.islandEndingId === "string" ? data.meta.islandEndingId : null;
          this.islandEndingId = rawEnd && (!validEndings || validEndings[rawEnd]) ? rawEnd : null;
          this.seaKarma =
            data.meta && Number.isFinite(Number(data.meta.seaKarma))
              ? Math.max(-100, Math.min(100, Math.round(Number(data.meta.seaKarma))))
              : 0;
          const validBoons = ssOmen && ssOmen.ISLAND_BOONS ? ssOmen.ISLAND_BOONS : null;
          this.islandBoons =
            data.meta && Array.isArray(data.meta.islandBoons)
              ? Array.from(new Set(data.meta.islandBoons.filter((id) => typeof id === "string" && (!validBoons || validBoons[id])))).slice(0, 2)
              : [];
          this.wolfDefianceTriggered = Boolean(data.meta && data.meta.wolfDefianceTriggered);
          if (typeof this.syncEndingBuffsToSubsystems === "function") {
            this.syncEndingBuffsToSubsystems();
          }
          if (typeof this.syncIslandBoonsToSubsystems === "function") {
            this.syncIslandBoonsToSubsystems();
          }
        }
        this.lastMoralEventId = data.meta && typeof data.meta.lastMoralEventId === "string" ? data.meta.lastMoralEventId : null;
        this.seenDilemmas =
          data.meta && Array.isArray(data.meta.seenDilemmas)
            ? data.meta.seenDilemmas.filter((id) => typeof id === "string").slice(0, 32)
            : [];
        this.ambientChatter = [];
        if (data.waves) {
          if (Number.isFinite(data.waves.waveNumber)) this.waves.waveNumber = data.waves.waveNumber;
          if (Number.isFinite(data.waves.wavesCleared)) this.waves.wavesCleared = data.waves.wavesCleared;
          if (Number.isFinite(data.waves.totalKilled)) this.waves.totalKilled = data.waves.totalKilled;
          this.waves.enemies = [];
          this.waves.seaPredators = [];
          this.waves.state = "COUNTDOWN";
          this.waves.warningTimer = 0;
          this.waves.activeBeach = null;
          this.waves.secondaryBeach = null;
          this.waves.activeModifier = null;
          if (this.waves.waveNumber > this.waves.wavesCleared) {
            this.waves.waveNumber = this.waves.wavesCleared;
          }
          if (Number.isFinite(data.waves.countdown)) {
            this.waves.countdown = Math.max(12, Math.min(180, data.waves.countdown));
          }
          if (Number.isFinite(data.waves.predatorTimer)) {
            this.waves.predatorTimer = Math.max(18, Math.min(180, data.waves.predatorTimer));
          }
          const chMap = global.BW2 && global.BW2.ENDLESS_CHALLENGES ? global.BW2.ENDLESS_CHALLENGES : null;
          const savedChId = typeof data.waves.activeChallengeId === "string" ? data.waves.activeChallengeId : null;
          const savedChLeft = Number.isFinite(data.waves.challengeWavesLeft)
            ? Math.max(0, Math.floor(data.waves.challengeWavesLeft))
            : 0;
          if (savedChId && chMap && chMap[savedChId] && savedChLeft > 0) {
            this.waves.activeChallengeId = savedChId;
            this.waves.challengeWavesLeft = savedChLeft;
          } else {
            this.waves.activeChallengeId = null;
            this.waves.challengeWavesLeft = 0;
          }
        }
        if (Number.isFinite(data.trialIndex)) {
          this.trialIndex = Math.max(0, Math.min(this.trials.length, data.trialIndex));
        }
        if (data.trialProgressById && typeof data.trialProgressById === "object") {
          this.trials.forEach((t) => {
            if (Number.isFinite(data.trialProgressById[t.id])) {
              t.progress = Math.min(t.goal, Math.max(0, data.trialProgressById[t.id]));
            }
          });
        } else if (Array.isArray(data.trialProgress)) {
          data.trialProgress.forEach((p, idx) => {
            if (this.trials[idx] && Number.isFinite(p)) this.trials[idx].progress = Math.min(this.trials[idx].goal, p);
          });
        }
        if (Number.isFinite(data.bountiesCompleted)) {
          this.bountiesCompleted = Math.max(0, Math.floor(data.bountiesCompleted));
        }
        if (data.endlessBounty && typeof data.endlessBounty === "object") {
          this.endlessBounty = data.endlessBounty;
        } else if (this.trialIndex >= this.trials.length) {
          this.endlessBounty = this.createNextEndlessBounty();
        }
        this.eventPacerCooldown = 0;
        this.weatherEventBufferTimer = 0;
        if (data.meta && typeof data.meta === "object") {
          if (Number.isFinite(data.meta.elapsed)) {
            this.elapsed = Math.max(0, Number(data.meta.elapsed));
          }
          if (typeof data.meta.firstArtifactGuaranteed === "boolean") {
            this._firstArtifactGuaranteed = data.meta.firstArtifactGuaranteed;
          }
          if (Number.isFinite(data.meta.dayClock)) this.dayClock = data.meta.dayClock;
          if (["auto", "day", "sunset", "night"].includes(data.meta.timeMode)) {
            this.timeMode = data.meta.timeMode;
            const labels = {
              auto: "☀ Tự động",
              day: "☀ Ban Ngày",
              sunset: "🌅 Hoàng Hôn",
              night: "🌙 Ban Đêm",
            };
            if (this.btnTimeCycle && this._setSettingsBtnLabel) {
              this._setSettingsBtnLabel(this.btnTimeCycle, labels[this.timeMode]);
              this.btnTimeCycle.classList.toggle("is-active", this.timeMode !== "auto");
            }
          }
          if (typeof data.meta.guideDismissed === "boolean") this.guideDismissed = data.meta.guideDismissed;
          if (typeof data.meta.victoryShown === "boolean") this.victoryShown = data.meta.victoryShown;
          if (typeof data.meta.civilizationVictoryShown === "boolean") {
            this.civilizationVictoryShown = data.meta.civilizationVictoryShown;
          }
          if (Number.isFinite(Number(data.meta.pilgrimShipCooldown))) {
            this.pilgrimShipCooldown = Math.max(0, Number(data.meta.pilgrimShipCooldown));
          }
          if (Number.isFinite(data.meta.freeBlessingDraws)) {
            this.freeBlessingDraws = Math.max(0, Math.floor(data.meta.freeBlessingDraws));
          }
          this.manualBlessingDraws = Number.isFinite(data.meta.manualBlessingDraws)
            ? Math.max(0, Math.floor(data.meta.manualBlessingDraws))
            : 0;
          this.manualBlessingDrawsThisWave = Number.isFinite(data.meta.manualBlessingDrawsThisWave)
            ? Math.max(0, Math.floor(data.meta.manualBlessingDrawsThisWave))
            : 0;
          if (Number.isFinite(data.meta.rivalDuelCooldown)) {
            this.rivalDuelCooldown = Math.max(10, Number(data.meta.rivalDuelCooldown));
          }
          if (Number.isFinite(data.meta.krakenGlobalCooldown)) {
            this.krakenGlobalCooldown = Math.max(0, Number(data.meta.krakenGlobalCooldown));
          } else {
            this.krakenGlobalCooldown = 0;
          }
          if (Number.isFinite(data.meta.eventPacerCooldown)) {
            this.eventPacerCooldown = Math.max(0, Math.min(90, Number(data.meta.eventPacerCooldown)));
          } else {
            this.eventPacerCooldown = 0;
          }
          this.weatherEventBufferTimer = 0;
          if (Number.isFinite(data.meta.militiaDesired)) {
            this.militiaDesired = Math.max(0, Math.min(6, Math.floor(data.meta.militiaDesired)));
          }
          if (typeof data.meta.autoMilitiaAnnounced === "boolean") {
            this._autoMilitiaAnnounced = data.meta.autoMilitiaAnnounced;
          }
          if (data.meta.weather && typeof data.meta.weather === "object") {
            const wk = ["sunny", "drought", "storm", "bloodmoon"].includes(data.meta.weather.kind)
              ? data.meta.weather.kind
              : "sunny";
            const wmeta = this.getWeatherMeta(wk);
            this.weather.kind = wk;
            this.weather.duration = wmeta.duration;
            this.weather.timer = Number.isFinite(data.meta.weather.timer)
              ? Math.max(4, Math.min(wmeta.duration, data.meta.weather.timer))
              : wmeta.duration;
            this.weather.lastHarsh = data.meta.weather.lastHarsh || null;
          }
          if (data.meta.miracleCooldowns && typeof data.meta.miracleCooldowns === "object") {
            this.miracleCooldowns.storm = Math.max(0, Number(data.meta.miracleCooldowns.storm) || 0);
            this.miracleCooldowns.goldRain = Math.max(0, Number(data.meta.miracleCooldowns.goldRain) || 0);
            this.miracleCooldowns.titan = Math.max(0, Number(data.meta.miracleCooldowns.titan) || 0);
          }
          this.ascensionCount = Math.max(0, Math.floor(Number(data.meta.ascensionCount) || 0));
          this.islandBiome = ["emerald", "frost", "volcanic"].includes(data.meta.islandBiome) ? data.meta.islandBiome : "emerald";
          this.currentEraNumber = Math.max(1, Math.min(4, Math.floor(Number(data.meta.currentEraNumber) || 1)));
        }
        // Phương án A: Chế độ Godgame thuần túy (gỡ hẳn đồng hồ đợt quái Tower Defense; giữ Kraken & Đấu Thần Thú)
        const wasMigrated = Boolean(data.godgameMigrated);
        this.difficulty = "normal";
        this.peacePause = true;
        this.godgameMigrated = true;
        if (this.waves) {
          this.waves.difficulty = "normal";
          this.waves.peacePause = true;
          if (this.waves.state !== "ACTIVE") {
            this.waves.state = "COUNTDOWN";
            this.waves.activeBeach = null;
            this.waves.warningTimer = 0;
            this.waves.countdown = 50;
          }
        }
        this.seasonIndex = Number.isFinite(data.seasonIndex)
          ? ((Math.floor(data.seasonIndex) % SEASONS.length) + SEASONS.length) % SEASONS.length
          : 0;
        this.seasonTimer = Number.isFinite(data.seasonTimer)
          ? Math.max(1, Math.min(SEASON_DURATION, Number(data.seasonTimer)))
          : SEASON_DURATION;
        if (this.village) this.village.seasonId = this.getCurrentSeason().id;
        if (this.creature) {
          this.creature._seasonId = this.getCurrentSeason().id;
          if (typeof this.getCalendarStamp === "function") {
            this.creature._calendarLabel = this.getCalendarStamp().label;
          }
        }
        // Đồng bộ lại MaxMana & chỉ số chiến đấu sau khi đã khôi phục đủ Bộ Tộc, Mùa, Thiên Thời, Kết Cục & Di Tích Đảo
        if (this.village && typeof this.village.recalculateMaxMana === "function") {
          this.village.recalculateMaxMana(c);
        }
        if (c && typeof c.syncCombatStats === "function") {
          c.syncCombatStats(this.village);
          if (data.creature && Number.isFinite(data.creature.hp)) {
            c.hp = Math.max(1, Math.min(c.maxHp, data.creature.hp));
          }
        }
        if (this.village) {
          if (data.village && Number.isFinite(data.village.mana)) {
            this.village.mana = Math.min(this.village.maxMana, Math.max(0, data.village.mana));
          }
          if (typeof this.village.clampResources === "function") {
            this.village.clampResources();
          }
        }
        this.claimedImpressMilestones = Array.isArray(data.claimedImpressMilestones)
          ? data.claimedImpressMilestones.map((n) => Number(n)).filter((n) => Number.isFinite(n))
          : [];
        this.syncDifficultyUI();
        if (Number.isFinite(data.seaDisturbance)) {
          this.seaDisturbance = Math.max(0, data.seaDisturbance);
        }
        if (Number.isFinite(data.krakenKilled)) {
          this.krakenKilled = Math.max(0, Math.floor(data.krakenKilled));
        }
        const savedAuto = data.workforceAuto !== undefined ? Boolean(data.workforceAuto) : true;
        this.workforceAuto = savedAuto;
        this.workforceAutoTimer = 1.5;
        if (this.btnWorkforceAuto) {
          this.btnWorkforceAuto.textContent = savedAuto ? "⚡ Tự động: BẬT" : "⚡ Tự động: TẮT";
          this.btnWorkforceAuto.classList.toggle("is-active", savedAuto);
          this.btnWorkforceAuto.setAttribute("aria-pressed", savedAuto ? "true" : "false");
        }
        this._hasSessionProgress = true;
        this.lastSavedAt = Number.isFinite(data.savedAt) ? data.savedAt : Date.now();
        this.tutorialDone = this._readTutorialDone();
        if (this.tutorialDone) this.tutorialStep = 0;
        const loadedArch = typeof c.getArchetype === "function" ? c.getArchetype() : null;
        if (loadedArch && loadedArch.id && loadedArch.id !== "origin") {
          this.recordArchetypeUnlocked(loadedArch.id);
        }
        if (typeof this.syncGodgameRecords === "function") {
          this.syncGodgameRecords();
        }
        this.syncSaveTimeMeta();
        if (!wasMigrated) {
          c.pushLog("🕊 Đã chuyển đổi bản lưu cũ sang chế độ Đảo Thần Thoại Bình Yên (bạn có thể bật lại Thử Thách Đột Kích bất cứ lúc nào).");
        }
        c.pushLog(`💾 Đã khôi phục Đảo Thần Thoại (${this.village.buildings.length} công trình · ${this.getTotalPop()} dân).`);
        return true;
      } catch (err) {
        console.warn("[BW2 Load]", err);
        return false;
      }
    },

    /** Xóa sạch bản lưu và khởi tạo lại toàn bộ hòn đảo ngay trong game mà không tải lại trang */
    resetProgressInPlace(opts = {}) {
      const { SEASON_DURATION, ParticleSystem, DivineHand } = getShared();
      const { ToolManager, TownAltar, VillageManager, Creature, WaveManager } = global.BW2;

      this.sessionState = "RESETTING";
      try {
        window.localStorage.removeItem("bw2_dao_than_thoai_save_v1");
      } catch (err) {
        console.warn("[BW2 Reset]", err);
      }

      if (this._saveFlashTimer) {
        clearTimeout(this._saveFlashTimer);
        this._saveFlashTimer = null;
      }
      if (this.btnManualSave) this.btnManualSave.classList.remove("is-saved-flash");

      // Đóng toàn bộ hộp thoại, ngăn kéo & chế độ đang mở
      this.closeResetConfirmModal();
      this.closeSaveChoiceModal();
      this.setSettingsOpen(false);
      this.closeBuildingUpgradePopup();
      this.closeBeastCommandPopup();
      this.setDirectingBeast(false);
      this.setBlueprintMode(null);
      if (this.mindPanel) this.mindPanel.classList.add("hidden");
      if (this.oracleModal) this.oracleModal.classList.add("hidden");
      if (this.moralEventModal) this.moralEventModal.classList.add("hidden");
      if (this.victoryModal) this.victoryModal.classList.add("hidden");
      this.closeRecordsModal();
      if (typeof this.closeHandbookModal === "function") {
        this.closeHandbookModal();
      } else {
        this.handbookOpen = false;
        if (this.handbookModal) this.handbookModal.classList.add("hidden");
      }
      if (this.duelChallengeActions) this.duelChallengeActions.classList.add("hidden");
      if (this.islandEventBanner) {
        this.islandEventBanner.classList.remove("has-actions");
        this.islandEventBanner.classList.add("hidden");
      }
      this.closeBlessingDraft();
      this._pendingChallengeDraft = false;
      if (typeof this.closeChallengeDraft === "function") this.closeChallengeDraft();
      this.altarDefeatOpen = false;
      this.freeBlessingDraws = 0;
      this.manualBlessingDraws = 0;
      this.manualBlessingDrawsThisWave = 0;
      this._pendingPostVictoryDraft = false;
      this._lastBlessingSig = "";
      if (this.altarDefeatModal) this.altarDefeatModal.classList.add("hidden");

      // Dọn sạch các nút cảnh báo ven màn hình còn sót
      if (this._edgeAlertNodes) {
        for (const node of this._edgeAlertNodes.values()) {
          if (node && node.parentNode) node.parentNode.removeChild(node);
        }
        this._edgeAlertNodes.clear();
      }
      if (this.edgeAlertsLayer) this.edgeAlertsLayer.innerHTML = "";

      // Khởi tạo mới toàn bộ phân hệ & thực thể đảo
      this.particles = new ParticleSystem();
      if (this.protonLightning) {
        this.protonLightning.clear();
      } else if (window.BW2ProtonLightning && typeof window.BW2ProtonLightning.ProtonLightningFX === "function") {
        this.protonLightning = new window.BW2ProtonLightning.ProtonLightningFX();
      }
      this.particles.protonLightning = this.protonLightning;
      this.hand = new DivineHand();
      this.tools = new ToolManager();
      const nextDifficulty =
        opts.difficulty === "nightmare"
          ? "nightmare"
          : opts.difficulty === "normal"
            ? "normal"
            : this.selectedNewDifficulty || "normal";
      this.difficulty = nextDifficulty;
      this.selectedNewDifficulty = nextDifficulty;

      this.altar = new TownAltar(this.island.centerX, this.island.centerY - 96, this.villageSprites);
      this.village = new VillageManager(this.altar, this.villageSprites);
      if (this.difficulty === "nightmare") {
        this.village.wood = 60;
        this.village.stone = 25;
        this.village.grain = 40;
        this.village.mana = 60;
      }
      this.creature = new Creature(this.island.centerX, this.island.centerY + 115);
      this.creature.apexActualSpentDiamonds = 0;
      this.creature.apexFreeMilestoneKeys = [];
      this.creature.organicBonuses = { maxHp: 0, atk: 0, speed: 0, damageReduce: 0, spellPower: 0, rolls: 0 };
      this.creature.lastFeastWave = -1;
      this.creature.wildSparkCount = 0;
      this.creature.wildMutations = [];
      this.creature.divineTraits = [];
      this.creature.leashMode = "free";
      this.creature.forbidDecreeCount = 0;
      this.waves = new WaveManager(this.island);
      this.waves.activeChallengeId = null;
      this.waves.challengeWavesLeft = 0;
      this.waves.difficulty = this.difficulty;
      this.peacePause = this.difficulty !== "nightmare";
      this.waves.peacePause = this.peacePause;
      this.claimedImpressMilestones = [];
      if (this.difficulty === "nightmare") {
        this.waves.countdown = 60.0;
        this.waves.predatorTimer = 70 + Math.random() * 30;
      } else {
        this.waves.countdown = 120.0;
        this.waves.predatorTimer = 150 + Math.random() * 50;
      }
      this.spellCooldowns = { rain: 0, lightning: 0, shield: 0, meteor: 0 };
      this.syncDifficultyUI();

      this.projectiles = [];
      this.shrineHealBeams = [];
      this.wonderBeaconCd = 0;
      this.wonderBeaconBeams = [];
      this.lootDrops = [];
      this.villagers = [];
      this.resources = [];
      this.rainMiracles = [];
      this.lightningBolts = [];
      this.spellZones = [];
      this.beachCritters = [];
      this.beachTreasures = [];

      this.beachTreasureTimer = 14.0;
      this.beachPlayCooldown = 0;
      this.fishSchool = null;
      this.fishSchoolTimer = 46 + Math.random() * 14;
      this.kraken = null;
      this.seaDisturbance = 0;
      this.krakenKilled = 0;
      this.krakenGlobalCooldown = 0;
      this.krakenStalkCooldown = 140 + Math.random() * 50;
      this.krakenStalkWaitTimer = 0;
      this.eventPacerCooldown = 22;
      this.weatherEventBufferTimer = 0;
      this._visualAlignment = this.creature ? this.creature.alignment : 0;
      this.rivalDuel = null;
      this.rivalDuelCooldown = 220 + Math.random() * 60;
      this.setWorkforceAuto(true, true);
      this.activeMoralEvent = null;
      this.pendingConsequences = [];
      this.lastEchoResolvedWave = -1;
      this.godHandKarma = { mercy: 0, wrath: 0, mercyTier: 0, wrathTier: 0 };
      this._karmaMercyCd = 0;
      this._karmaWrathCd = 0;
      this.ignoredPetitionsCount = 0;
      this.ignoredDilemmasCount = 0;
      this.seasonCount = 0;
      this.pulseOmenSeasonToken = -1;
      if (typeof this.rollNewSeasonalOmen === "function") {
        this.activeOmenId = null;
        this.rollNewSeasonalOmen(false);
      }
      this.fateChoices = {};
      this.chronicle = [];
      this.islandEndingId = null;
      this.seaKarma = 0;
      this.islandBoons = [];
      this.wolfDefianceTriggered = false;
      if (typeof this.syncEndingBuffsToSubsystems === "function") {
        this.syncEndingBuffsToSubsystems();
      }
      if (typeof this.syncIslandBoonsToSubsystems === "function") {
        this.syncIslandBoonsToSubsystems();
      }
      this.lastMoralEventId = null;
      this.ambientChatter = [];
      this._chatterCooldown = 7.0;
      this._wolfSoulMomentCd = 18.0;
      this._tensionWarnedWave = 0;
      this.selectedBuilding = null;
      this.islandEventTimer = 42;
      this.islandEventBannerTimer = 0;
      this.guideDismissed = false;
      this.tutorialDone = this._readTutorialDone();
      this.tutorialStep = this.tutorialDone ? 0 : 1;
      this._tutorialRainRecentTimer = 0;
      this.victoryShown = false;
      this.civilizationVictoryShown = false;
      this.pilgrimShip = null;
      this.pilgrimShipCooldown = 45;
      this._lastWaitingDecree = false;
      this.autoSaveTimer = 0;
      this.lastSavedAt = null;
      this._pendingSaveData = null;
      this._hasSessionProgress = false;

      this.skyFlash = 0;
      this.grainRespawnTimer = 0;
      this.forestRespawnTimer = 0;
      this.oreRespawnTimer = 0;
      this.altarBloomTimer = 0;
      this.altarBloomBoostTimer = 0;
      this.marketDiamondTimer = 0;
      this.breedingTimer = 4.0;
      this.reserveWorkTimer = 0;
      this.reserveToastCooldown = 0;
      this.militia = [];
      this.militiaDesired = 0;
      this.militiaRespawnTimer = 0;
      this._autoMilitiaAnnounced = false;
      this.seasonIndex = 0;
      this.seasonTimer = SEASON_DURATION;
      if (this.village) this.village.seasonId = "spring";
      if (this.creature) {
        this.creature._seasonId = "spring";
        this.creature._calendarLabel = "Năm 1 · Mùa Xuân";
      }
      this._seasonParticles = this.createSeasonParticles();
      this.weather = {
        kind: "sunny",
        timer: 50,
        duration: 50,
        droughtDryTimer: 0,
        stormFlashTimer: 8,
        goldenRainTimer: 0,
        lastHarsh: null,
      };
      this.miracleCooldowns = { storm: 0, goldRain: 0, titan: 0 };
      this.offeringCooldown = 0;
      this.activePetition = null;
      this.petitionCooldown = 28;
      if (this.petitionBanner) this.petitionBanner.classList.add("hidden");
      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.elapsed = 0;
      this.timeMode = "auto";
      this.dayClock = 24;
      this.trialIndex = 0;
      this.trials = this.createInitialTrials();
      this.postWaveSafeTimer = 0;
      this.peaceEventWaveToken = -1;
      this.oracleEventWaveToken = -1;
      this.peaceEventGapTimer = 0;
      this._peaceGapWave = -1;
      this.seenDilemmas = [];
      if (typeof this.applyNewIslandIdentity === "function") {
        this.applyNewIslandIdentity();
      }
      this.endlessBounty = null;
      this.bountiesCompleted = 0;
      this._firstArtifactGuaranteed = false;
      this.spellLockContinuous = false;

      if (this.btnTimeCycle && this._setSettingsBtnLabel) {
        this._setSettingsBtnLabel(this.btnTimeCycle, "☀ Tự động");
        this.btnTimeCycle.classList.remove("is-active");
      }

      this.spawnInitialWorldEntities();

      this.camera.resetOverview();
      this.camera.zoom = this.camera.targetZoom;
      this.camera.clamp();
      this.setDockTab("build");
      this.selectSpell("rain");
      this.setTouchMode("hand");
      this.selectTool("hand", true);

      this.sessionState = "PLAYING";
      if (this.tutorialManager) this.tutorialManager.startIfFirstTime();
      this.syncDrawerButtons();
      this.syncSaveTimeMeta();
      this.syncHUD();
      this.syncEquipmentUI();
      this.syncMindPanel();

      if (opts.announce) {
        this.sfx.growUp();
        this.particles.spawnRing(this.altar.x, this.altar.y - 24, 140, this.difficulty === "nightmare" ? "#ff6b52" : "#ffe27a");
        this.particles.spawnText(
          this.altar.x,
          this.altar.y - 84,
          this.difficulty === "nightmare"
            ? "🔥 ĐẢO ÁC MỘNG KHỞI TẠO! (+35% Quái · +25% Đức Tin)"
            : "✦ Đảo Thần Thoại đã khởi tạo mới từ đầu!",
          this.difficulty === "nightmare" ? "#ff927a" : "#ffe27a",
          22
        );
      }
    },

    resetProgress() {
      this.resetProgressInPlace({ announce: true });
    },
  };

  global.BW2.SaveSystemMixin = SaveSystemMixin;
})(window);

/**
 * js/proton_lightning.js
 * ============================================================================
 * Động cơ hiệu ứng Sét & Hào Quang Điện bằng thư viện Proton.js (libs/proton.min.js)
 * chạy trực tiếp trong không gian tọa độ thế giới (World-space) của Đảo Thần Thoại:
 *  - Giáng Sét (emitStrike): tia lửa điện văng có trọng lực, cột plasma ion dọc thân sét,
 *    vòng phóng điện mặt đất & vi tia điện nối giữa các hạt Proton gần nhau.
 *  - Sét Nhảy / Lôi Trảo / Pháo Đài Thần Lực (emitChainArc): tia sét răng cưa phát sáng
 *    kèm hạt điện Proton bám dọc tia & nổ điện tại mục tiêu bị giật.
 *  - Tiến Hóa Mức 7 & Thức Tỉnh (emitEvolutionBurst): vụ nổ hạt ánh sáng/sét 360° mạnh mẽ.
 *  - Hào Quang Tụ Điện (emitElectricAura): tia tĩnh điện nhảy quanh Sói Thần khi niệm Sét/gầm.
 */
(function (global) {
  "use strict";

  function resolveProtonConstructor(candidate = global.Proton) {
    if (typeof candidate === "function") return candidate;
    if (candidate && typeof candidate.default === "function") return candidate.default;
    return null;
  }

  /** Tạo đường tia sét răng cưa nhiều đoạn giữa 2 điểm */
  function buildJaggedSegment(x1, y1, x2, y2, segments = 6, jitter = 18) {
    const pts = [];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const offset = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 2 * jitter;
      pts.push({
        x: x1 + dx * t + nx * offset,
        y: y1 + dy * t + ny * offset,
      });
    }
    return pts;
  }

  class ProtonLightningFX {
    constructor(opts = {}) {
      this.ProtonLib = resolveProtonConstructor(opts.ProtonLib || global.Proton);
      this.proton = null;
      this.emitters = {};
      this.arcs = []; // Tia sét ngắn (giật sét lan / sét tháp canh / vi tia)
      const isMobile =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
      this.isMobile = opts.isMobile !== undefined ? Boolean(opts.isMobile) : isMobile;
      this.maxParticles = opts.maxParticles || (this.isMobile ? 160 : 320);
      this.maxArcs = opts.maxArcs || (this.isMobile ? 16 : 28);
      this.maxLinks = opts.maxLinks || (this.isMobile ? 6 : 14);
      // Bộ đệm tái sử dụng mỗi frame (zero-GC) cho 2-Pass Batching
      this._sparks = [];
      this._orbs = [];
      this._sparkPts = [];
      this.enabled = false;
      this.init();
    }

    _pushArc(arc) {
      if (this.arcs.length >= this.maxArcs) {
        this.arcs.shift();
      }
      this.arcs.push(arc);
    }

    init() {
      const P = this.ProtonLib;
      if (!P) {
        this.enabled = false;
        return false;
      }
      try {
        this.proton = new P();

        // 1. Tia lửa điện bắn tung tại điểm Sét đánh xuống đất (có trọng lực + RandomDrift)
        const sparkEm = new P.Emitter();
        sparkEm.rate = new P.Rate(new P.Span(22, 32), 0.02);
        sparkEm.addInitialize(new P.Mass(1));
        sparkEm.addInitialize(new P.Radius(2.2, 5.2));
        sparkEm.addInitialize(new P.Life(0.28, 0.68));
        sparkEm.addInitialize(new P.Velocity(new P.Span(2.4, 7.6), new P.Span(-85, 85), "polar"));
        sparkEm.addBehaviour(new P.Alpha(1, 0));
        sparkEm.addBehaviour(new P.Scale(1.25, 0.15));
        sparkEm.addBehaviour(new P.Color(["#ffffff", "#7cf5ff", "#ffe27a"]));
        sparkEm.addBehaviour(new P.Gravity(4.2));
        sparkEm.addBehaviour(new P.RandomDrift(28, 22, 0.05));
        sparkEm._fxKind = "spark";
        sparkEm._outlineColor = "#1290e8";
        this.proton.addEmitter(sparkEm);
        this.emitters.strikeSparks = sparkEm;

        // 2. Vòng phóng điện ion lan sát mặt đất tại tâm sét đánh
        const ringEm = new P.Emitter();
        ringEm.rate = new P.Rate(new P.Span(14, 20), 0.02);
        ringEm.addInitialize(new P.Mass(1));
        ringEm.addInitialize(new P.Radius(3.0, 6.8));
        ringEm.addInitialize(new P.Life(0.25, 0.52));
        ringEm.addInitialize(new P.Position(new P.CircleZone(0, 0, 22)));
        ringEm.addInitialize(new P.Velocity(new P.Span(2.2, 4.8), new P.Span(0, 360), "polar"));
        ringEm.addBehaviour(new P.Alpha(0.95, 0));
        ringEm.addBehaviour(new P.Scale(1.1, 0.25));
        ringEm.addBehaviour(new P.Color(["#7cf5ff", "#b8f7ff", "#ffffff"]));
        ringEm.addBehaviour(new P.RandomDrift(18, 12, 0.06));
        ringEm._fxKind = "orb";
        this.proton.addEmitter(ringEm);
        this.emitters.strikeRing = ringEm;

        // 3. Cột hạt ion lơ lửng dọc đường tia sét giáng từ trời xuống
        const colEm = new P.Emitter();
        colEm.rate = new P.Rate(new P.Span(4, 6), 0.02);
        colEm.addInitialize(new P.Mass(1));
        colEm.addInitialize(new P.Radius(2.0, 4.4));
        colEm.addInitialize(new P.Life(0.22, 0.48));
        colEm.addInitialize(new P.Position(new P.CircleZone(0, 0, 14)));
        colEm.addInitialize(new P.Velocity(new P.Span(0.4, 1.8), new P.Span(0, 360), "polar"));
        colEm.addBehaviour(new P.Alpha(0.92, 0));
        colEm.addBehaviour(new P.Scale(1.15, 0.1));
        colEm.addBehaviour(new P.Color(["#d8fbff", "#7cf5ff", "#ffe880"]));
        colEm.addBehaviour(new P.RandomDrift(36, 36, 0.04));
        colEm._fxKind = "spark";
        colEm._outlineColor = "#1290e8";
        this.proton.addEmitter(colEm);
        this.emitters.columnIon = colEm;

        // 4. Hạt điện nhảy mục tiêu cho Cổ Ngữ Lôi Trảo Giật Sét & Pháo Đài Thần Lực
        const chainEm = new P.Emitter();
        chainEm.rate = new P.Rate(new P.Span(10, 15), 0.02);
        chainEm.addInitialize(new P.Mass(1));
        chainEm.addInitialize(new P.Radius(2.0, 4.6));
        chainEm.addInitialize(new P.Life(0.22, 0.5));
        chainEm.addInitialize(new P.Velocity(new P.Span(1.6, 5.2), new P.Span(0, 360), "polar"));
        chainEm.addBehaviour(new P.Alpha(1, 0));
        chainEm.addBehaviour(new P.Scale(1.2, 0.15));
        chainEm.addBehaviour(new P.Color(["#7cf5ff", "#ffffff", "#c49bff"]));
        chainEm.addBehaviour(new P.RandomDrift(30, 30, 0.05));
        chainEm._fxKind = "spark";
        chainEm._outlineColor = "#1290e8";
        this.proton.addEmitter(chainEm);
        this.emitters.chainShock = chainEm;

        // 5. Nổ ánh sáng/sét 360° khi tiến hóa Lv 6 -> Lv 7 hoặc tung kỹ năng Thức Tỉnh (nhánh Thiện)
        const evoEm = new P.Emitter();
        evoEm.rate = new P.Rate(new P.Span(38, 50), 0.02);
        evoEm.addInitialize(new P.Mass(1));
        evoEm.addInitialize(new P.Radius(3.2, 7.6));
        evoEm.addInitialize(new P.Life(0.45, 0.95));
        evoEm.addInitialize(new P.Position(new P.CircleZone(0, 0, 24)));
        evoEm.addInitialize(new P.Velocity(new P.Span(2.8, 8.6), new P.Span(0, 360), "polar"));
        evoEm.addBehaviour(new P.Alpha(1, 0));
        evoEm.addBehaviour(new P.Scale(1.35, 0.12));
        evoEm.addBehaviour(new P.Color(["#ffe880", "#7cf5ff", "#ffffff"]));
        evoEm.addBehaviour(new P.RandomDrift(26, 26, 0.06));
        evoEm._fxKind = "spark";
        evoEm._outlineColor = "#1290e8";
        this.proton.addEmitter(evoEm);
        this.emitters.evolution = evoEm;

        // 5b. Nổ lửa đỏ-cam 360° khi Hỏa Lang Hắc Ám tiến hóa / thức tỉnh (đồng bộ màu Ác)
        const evoEvilEm = new P.Emitter();
        evoEvilEm.rate = new P.Rate(new P.Span(38, 50), 0.02);
        evoEvilEm.addInitialize(new P.Mass(1));
        evoEvilEm.addInitialize(new P.Radius(3.2, 7.6));
        evoEvilEm.addInitialize(new P.Life(0.45, 0.95));
        evoEvilEm.addInitialize(new P.Position(new P.CircleZone(0, 0, 24)));
        evoEvilEm.addInitialize(new P.Velocity(new P.Span(2.8, 8.6), new P.Span(0, 360), "polar"));
        evoEvilEm.addBehaviour(new P.Alpha(1, 0));
        evoEvilEm.addBehaviour(new P.Scale(1.35, 0.12));
        evoEvilEm.addBehaviour(new P.Color(["#ff5c28", "#ff9b42", "#ffe27a"]));
        evoEvilEm.addBehaviour(new P.RandomDrift(26, 26, 0.06));
        evoEvilEm._fxKind = "spark";
        evoEvilEm._outlineColor = "#b82810";
        this.proton.addEmitter(evoEvilEm);
        this.emitters.evolutionEvil = evoEvilEm;

        // 6. Hào quang tĩnh điện khi Sói Thần gầm / tụ phép Sét
        const auraEm = new P.Emitter();
        auraEm.rate = new P.Rate(new P.Span(3, 5), 0.02);
        auraEm.addInitialize(new P.Mass(1));
        auraEm.addInitialize(new P.Radius(1.8, 4.0));
        auraEm.addInitialize(new P.Life(0.24, 0.52));
        auraEm.addInitialize(new P.Position(new P.CircleZone(0, 0, 42)));
        auraEm.addInitialize(new P.Velocity(new P.Span(0.5, 1.8), new P.Span(-35, 35), "polar"));
        auraEm.addBehaviour(new P.Alpha(0.95, 0));
        auraEm.addBehaviour(new P.Scale(1.1, 0.2));
        auraEm.addBehaviour(new P.Color(["#7cf5ff", "#ffffff", "#ffe27a"]));
        auraEm.addBehaviour(new P.RandomDrift(24, 24, 0.05));
        auraEm._fxKind = "orb";
        this.proton.addEmitter(auraEm);
        this.emitters.aura = auraEm;

        // 7. Vụ nổ tàn lửa Thiên Thạch văng parabol có trọng lực
        const meteorEm = new P.Emitter();
        meteorEm.rate = new P.Rate(this.isMobile ? new P.Span(12, 18) : new P.Span(18, 26), 0.02);
        meteorEm.addInitialize(new P.Mass(1));
        meteorEm.addInitialize(new P.Radius(2.4, 5.4));
        meteorEm.addInitialize(new P.Life(0.35, 0.78));
        meteorEm.addInitialize(new P.Velocity(new P.Span(3.0, 8.2), new P.Span(-75, 75), "polar"));
        meteorEm.addBehaviour(new P.Alpha(1, 0));
        meteorEm.addBehaviour(new P.Scale(1.25, 0.12));
        meteorEm.addBehaviour(new P.Color(["#fff2a6", "#ff8428", "#d92b14"]));
        meteorEm.addBehaviour(new P.Gravity(5.2));
        meteorEm.addBehaviour(new P.RandomDrift(22, 18, 0.05));
        meteorEm._fxKind = "spark";
        meteorEm._outlineColor = "#7a1608";
        this.proton.addEmitter(meteorEm);
        this.emitters.meteorBurst = meteorEm;

        // 8. Cột bọt sóng biển văng parabol khi Kraken trồi lên / Đập Sóng
        const splashEm = new P.Emitter();
        splashEm.rate = new P.Rate(this.isMobile ? new P.Span(10, 16) : new P.Span(16, 24), 0.02);
        splashEm.addInitialize(new P.Mass(1));
        splashEm.addInitialize(new P.Radius(2.2, 5.0));
        splashEm.addInitialize(new P.Life(0.32, 0.68));
        splashEm.addInitialize(new P.Velocity(new P.Span(2.8, 7.4), new P.Span(-58, 58), "polar"));
        splashEm.addBehaviour(new P.Alpha(0.95, 0));
        splashEm.addBehaviour(new P.Scale(1.15, 0.2));
        splashEm.addBehaviour(new P.Color(["#ffffff", "#aef7ff", "#38b6d9"]));
        splashEm.addBehaviour(new P.Gravity(6.2));
        splashEm.addBehaviour(new P.RandomDrift(14, 10, 0.06));
        splashEm._fxKind = "spark";
        splashEm._outlineColor = "#0f5c78";
        this.proton.addEmitter(splashEm);
        this.emitters.krakenSplash = splashEm;

        // 9. Pháo hoa 360° rơi rũ khi mở Lễ Hội Làng hoặc rớt trang bị Thần Thoại
        const fireworkEm = new P.Emitter();
        fireworkEm.rate = new P.Rate(this.isMobile ? new P.Span(12, 18) : new P.Span(20, 28), 0.02);
        fireworkEm.addInitialize(new P.Mass(1));
        fireworkEm.addInitialize(new P.Radius(2.4, 5.2));
        fireworkEm.addInitialize(new P.Life(0.45, 0.92));
        fireworkEm.addInitialize(new P.Velocity(new P.Span(2.4, 6.4), new P.Span(0, 360), "polar"));
        fireworkEm.addBehaviour(new P.Alpha(1, 0));
        fireworkEm.addBehaviour(new P.Scale(1.2, 0.15));
        fireworkEm.addBehaviour(new P.Color(["#ffe880", "#7cf5ff", "#ff82c4", "#a8ff7a"]));
        fireworkEm.addBehaviour(new P.Gravity(2.4));
        fireworkEm.addBehaviour(new P.RandomDrift(16, 16, 0.06));
        fireworkEm._fxKind = "orb";
        this.proton.addEmitter(fireworkEm);
        this.emitters.festivalFirework = fireworkEm;

        this.enabled = true;
        return true;
      } catch (err) {
        console.warn("[ProtonLightningFX] Init failed:", err);
        this.proton = null;
        this.enabled = false;
        return false;
      }
    }

    getActiveParticleCount() {
      if (!this.proton || !Array.isArray(this.proton.emitters)) return 0;
      let total = 0;
      for (const em of this.proton.emitters) {
        total += em && Array.isArray(em.particles) ? em.particles.length : 0;
      }
      return total;
    }

    _canEmit(allowance = 0) {
      if (!this.enabled || !this.proton) return false;
      return this.getActiveParticleCount() < this.maxParticles + allowance;
    }

    /** Kích hoạt bộ hạt sét Proton tại vị trí sét đánh (kèm dọc theo các điểm đường tia sét nếu có) */
    emitStrike(x, y, opts = {}) {
      const sx = Number(x) || 0;
      const sy = Number(y) || 0;

      // Luôn đẩy vi tia phóng điện sát mặt đất trước (đã có trần _pushArc) để không bị mất tia khi đầy hạt
      const isSuper = Boolean(opts.isSuperconduct);
      const color = opts.color || (isSuper ? "#b894ff" : "#7cf5ff");
      const arcCount = isSuper ? 3 : 2;
      for (let i = 0; i < arcCount; i++) {
        const ang = (i / arcCount) * Math.PI * 2 + Math.random() * 1.1;
        const dist = (isSuper ? 54 : 42) + Math.random() * (isSuper ? 52 : 44);
        this._pushArc({
          points: buildJaggedSegment(sx, sy - 6, sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist * 0.55, 5, isSuper ? 18 : 14),
          color,
          life: isSuper ? 0.30 : 0.24,
          maxLife: isSuper ? 0.30 : 0.24,
          width: isSuper ? 4.8 : 4,
        });
      }

      if (!this._canEmit(0)) return false;

      if (this.emitters.strikeSparks) {
        this.emitters.strikeSparks.p.x = sx;
        this.emitters.strikeSparks.p.y = sy - 6;
        this.emitters.strikeSparks.emit("once");
      }
      if (this.emitters.strikeRing) {
        this.emitters.strikeRing.p.x = sx;
        this.emitters.strikeRing.p.y = sy;
        this.emitters.strikeRing.emit("once");
      }
      if (this.emitters.columnIon) {
        const pts = Array.isArray(opts.points) && opts.points.length >= 2 ? opts.points : null;
        if (pts) {
          const step = Math.max(1, Math.floor(pts.length / 4));
          for (let i = 1; i < pts.length - 1; i += step) {
            this.emitters.columnIon.p.x = pts[i].x;
            this.emitters.columnIon.p.y = pts[i].y;
            this.emitters.columnIon.emit("once");
          }
        } else {
          for (let k = 1; k <= 3; k++) {
            this.emitters.columnIon.p.x = sx + (Math.random() - 0.5) * 26;
            this.emitters.columnIon.p.y = sy - k * 95;
            this.emitters.columnIon.emit("once");
          }
        }
      }
      return true;
    }

    /** Kích hoạt tia sét nhảy + hạt Proton tại điểm nguồn & mục tiêu (Lôi Trảo / Tháp Thần Lực) */
    emitChainArc(x1, y1, x2, y2, opts = {}) {
      if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
        return false;
      }
      const color = opts.color || "#7cf5ff";
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const segs = Math.max(4, Math.min(9, Math.round(dist / 36)));
      this._pushArc({
        points: buildJaggedSegment(x1, y1, x2, y2, segs, 18),
        color,
        life: opts.duration || 0.28,
        maxLife: opts.duration || 0.28,
        width: opts.width || 5,
      });

      if (!this._canEmit(0)) return false;
      if (this.emitters.chainShock) {
        this.emitters.chainShock.p.x = x2;
        this.emitters.chainShock.p.y = y2;
        this.emitters.chainShock.emit("once");
      }
      if (this.emitters.columnIon) {
        this.emitters.columnIon.p.x = (x1 + x2) * 0.5;
        this.emitters.columnIon.p.y = (y1 + y2) * 0.5;
        this.emitters.columnIon.emit("once");
      }
      return true;
    }

    /** Nổ hạt ánh sáng/sét 360° bằng Proton khi Sói tiến hóa Lv 6 -> Lv 7 hoặc tung chiêu Thức Tỉnh */
    emitEvolutionBurst(x, y, opts = {}) {
      const sx = Number(x) || 0;
      const sy = Number(y) || 0;
      const isEvil = Boolean(opts.isEvil);
      const arcCol = isEvil ? "#ff8552" : "#7cf5ff";
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
        const rad = 64 + Math.random() * 48;
        this._pushArc({
          points: buildJaggedSegment(sx, sy, sx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad * 0.72, 5, 16),
          color: arcCol,
          life: 0.34,
          maxLife: 0.34,
          width: 4.5,
        });
      }

      if (!this._canEmit(0)) return false;
      const evoEmitter =
        isEvil && this.emitters.evolutionEvil ? this.emitters.evolutionEvil : this.emitters.evolution;
      if (evoEmitter) {
        evoEmitter.p.x = sx;
        evoEmitter.p.y = sy;
        evoEmitter.emit("once");
      }
      return true;
    }

    /** Hào quang tĩnh điện nhẹ quanh nhân vật khi tụ phép Sét hoặc gầm */
    emitElectricAura(x, y) {
      if (!this._canEmit(0) || !this.emitters.aura) return false;
      this.emitters.aura.p.x = Number(x) || 0;
      this.emitters.aura.p.y = Number(y) || 0;
      this.emitters.aura.emit("once");
      return true;
    }

    /** Vụ nổ tàn lửa Thiên Thạch có trọng lực parabol */
    emitMeteorBurst(x, y) {
      if (!this._canEmit(30) || !this.emitters.meteorBurst) return false;
      this.emitters.meteorBurst.p.x = Number(x) || 0;
      this.emitters.meteorBurst.p.y = (Number(y) || 0) - 8;
      this.emitters.meteorBurst.emit("once");
      return true;
    }

    /** Cột bọt sóng bắn parabol khi Kraken trồi lên hoặc Đập Sóng */
    emitKrakenSplash(x, y) {
      if (!this._canEmit(26) || !this.emitters.krakenSplash) return false;
      this.emitters.krakenSplash.p.x = Number(x) || 0;
      this.emitters.krakenSplash.p.y = Number(y) || 0;
      this.emitters.krakenSplash.emit("once");
      return true;
    }

    /** Pháo hoa 360° rơi rũ khi mở Lễ Hội Làng hoặc rớt đồ Thần Thoại */
    emitFestivalFirework(x, y) {
      if (!this._canEmit(32) || !this.emitters.festivalFirework) return false;
      this.emitters.festivalFirework.p.x = Number(x) || 0;
      this.emitters.festivalFirework.p.y = Number(y) || 0;
      this.emitters.festivalFirework.emit("once");
      return true;
    }

    clear() {
      this.arcs = [];
      if (this.proton && Array.isArray(this.proton.emitters)) {
        for (const em of this.proton.emitters) {
          if (!em) continue;
          if (typeof em.removeAllParticles === "function") {
            em.removeAllParticles();
          }
          if (Array.isArray(em.particles)) {
            em.particles.length = 0;
          }
        }
      }
    }

    update(dt) {
      const clampedDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
      if (this.enabled && this.proton) {
        try {
          this.proton.update(clampedDt);
        } catch (err) {
          console.warn("[ProtonLightningFX] Update error:", err);
        }
      }
      for (let i = this.arcs.length - 1; i >= 0; i--) {
        this.arcs[i].life -= clampedDt;
        if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
      }
    }

    /** Vẽ toàn bộ hạt điện Proton + tia sét cộng sáng trực tiếp trong không gian thế giới của Canvas (2-Pass Batching, Zero-GC) */
    render(ctx) {
      if (!ctx) return;
      const hasProton = this.enabled && this.proton && Array.isArray(this.proton.emitters);
      const hasArcs = this.arcs.length > 0;
      if (!hasProton && !hasArcs) return;

      // Tái sử dụng bộ đệm có sẵn thay vì cấp phát mảng/object mới mỗi frame
      const sparks = this._sparks;
      const orbs = this._orbs;
      const sparkPts = this._sparkPts;
      let sparkCount = 0;
      let orbCount = 0;
      let ptCount = 0;

      if (hasProton) {
        for (let ei = 0; ei < this.proton.emitters.length; ei++) {
          const em = this.proton.emitters[ei];
          if (!em || !Array.isArray(em.particles) || em.particles.length === 0) continue;
          const isSpark = em._fxKind === "spark";
          const outlineCol = em._outlineColor || "#1290e8";
          const parts = em.particles;
          for (let pi = 0; pi < parts.length; pi++) {
            const pt = parts[pi];
            if (!pt || pt.dead) continue;
            const alpha = Math.max(0, Math.min(1, pt.alpha));
            if (alpha <= 0.02) continue;
            const px = pt.p.x;
            const py = pt.p.y;
            const r = Math.max(1.1, (pt.radius || 3) * (pt.scale || 1));
            const col = pt.color || "#7cf5ff";

            if (isSpark) {
              const vx = pt.v ? pt.v.x : 0;
              const vy = pt.v ? pt.v.y : 0;
              const speed = Math.hypot(vx, vy);
              const streakLen =
                speed > 25
                  ? Math.min(26, Math.max(6, speed * 0.04))
                  : Math.min(22, Math.max(5, speed * 2.4));
              const ux = speed > 0.1 ? vx / speed : 0;
              const uy = speed > 0.1 ? vy / speed : -1;
              let slot = sparks[sparkCount];
              if (!slot) {
                slot = { px: 0, py: 0, ux: 0, uy: -1, streakLen: 6, r: 2, col: "#7cf5ff", outlineCol: "#1290e8", alpha: 1 };
                sparks[sparkCount] = slot;
              }
              slot.px = px;
              slot.py = py;
              slot.ux = ux;
              slot.uy = uy;
              slot.streakLen = streakLen;
              slot.r = r;
              slot.col = col;
              slot.outlineCol = outlineCol;
              slot.alpha = alpha;
              sparkCount++;

              if (ptCount < 36 && outlineCol === "#1290e8") {
                let ptSlot = sparkPts[ptCount];
                if (!ptSlot) {
                  ptSlot = { x: 0, y: 0, a: 1 };
                  sparkPts[ptCount] = ptSlot;
                }
                ptSlot.x = px;
                ptSlot.y = py;
                ptSlot.a = alpha;
                ptCount++;
              }
            } else {
              let oSlot = orbs[orbCount];
              if (!oSlot) {
                oSlot = { px: 0, py: 0, r: 3, col: "#7cf5ff", alpha: 1 };
                orbs[orbCount] = oSlot;
              }
              oSlot.px = px;
              oSlot.py = py;
              oSlot.r = r;
              oSlot.col = col;
              oSlot.alpha = alpha;
              orbCount++;
            }
          }
        }
      }

      if (!hasArcs && sparkCount === 0 && orbCount === 0) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // LƯỢT 1 (source-over — đặt 1 lần duy nhất): Vẽ toàn bộ viền ngoài tương phản của tia sét & hạt tia lửa
      if (hasArcs || sparkCount > 0) {
        ctx.globalCompositeOperation = "source-over";

        for (let ai = 0; ai < this.arcs.length; ai++) {
          const arc = this.arcs[ai];
          const pts = arc.points;
          if (!pts || pts.length < 2) continue;
          const a = Math.max(0, arc.life / arc.maxLife);
          ctx.beginPath();
          for (let i = 0; i < pts.length; i++) {
            if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
            else ctx.lineTo(pts[i].x, pts[i].y);
          }
          ctx.strokeStyle =
            arc.color === "#ff8552"
              ? "#d93b18"
              : arc.color === "#b894ff" || arc.color === "#c49bff"
                ? "#5b2ee8"
                : "#1290e8";
          ctx.globalAlpha = a * 0.72;
          ctx.lineWidth = (arc.width || 4.5) * 2.1;
          ctx.stroke();
        }

        for (let i = 0; i < sparkCount; i++) {
          const s = sparks[i];
          ctx.globalAlpha = s.alpha * 0.62;
          ctx.strokeStyle = s.outlineCol;
          ctx.lineWidth = Math.max(2.6, s.r * 1.15);
          ctx.beginPath();
          ctx.moveTo(s.px - s.ux * s.streakLen, s.py - s.uy * s.streakLen);
          ctx.lineTo(s.px, s.py);
          ctx.stroke();
        }
      }

      // LƯỢT 2 (lighter — đặt 1 lần duy nhất): Vẽ toàn bộ lớp sáng màu, lõi trắng & vi tia tĩnh điện
      ctx.globalCompositeOperation = "lighter";

      for (let ai = 0; ai < this.arcs.length; ai++) {
        const arc = this.arcs[ai];
        const pts = arc.points;
        if (!pts || pts.length < 2) continue;
        const a = Math.max(0, arc.life / arc.maxLife);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.strokeStyle = arc.color || "#7cf5ff";
        ctx.globalAlpha = a * 0.78;
        ctx.lineWidth = (arc.width || 4.5) * 1.15;
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = Math.min(1, a * 1.1);
        ctx.lineWidth = Math.max(1.5, (arc.width || 4.5) * 0.48);
        ctx.stroke();
      }

      for (let i = 0; i < sparkCount; i++) {
        const s = sparks[i];
        // Vệt tia lửa điện kéo dài theo vector vận tốc Proton
        ctx.globalAlpha = s.alpha * 0.82;
        ctx.strokeStyle = s.col;
        ctx.lineWidth = Math.max(1.6, s.r * 0.72);
        ctx.beginPath();
        ctx.moveTo(s.px - s.ux * s.streakLen, s.py - s.uy * s.streakLen);
        ctx.lineTo(s.px, s.py);
        ctx.stroke();

        // Lõi trắng điện áp cao
        ctx.globalAlpha = Math.min(1, s.alpha * 1.05);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s.px, s.py, Math.max(1.1, s.r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < orbCount; i++) {
        const o = orbs[i];
        // Hào quang plasma tròn phát sáng
        ctx.globalAlpha = o.alpha * 0.42;
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.arc(o.px, o.py, o.r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = o.alpha * 0.92;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(o.px, o.py, o.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vi tia tĩnh điện nhảy giữa các hạt tia lửa Proton ở gần nhau (giới hạn bởi this.maxLinks)
      if (ptCount >= 2) {
        const maxLinks = this.maxLinks || 14;
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "#9ef7ff";
        let linksDrawn = 0;
        for (let i = 0; i < ptCount && linksDrawn < maxLinks; i++) {
          const a = sparkPts[i];
          for (let j = i + 1; j < ptCount && linksDrawn < maxLinks; j++) {
            const b = sparkPts[j];
            const d = Math.hypot(b.x - a.x, b.y - a.y);
            if (d > 14 && d < 66) {
              const mx = (a.x + b.x) * 0.5 + (Math.random() - 0.5) * 10;
              const my = (a.y + b.y) * 0.5 + (Math.random() - 0.5) * 10;
              ctx.globalAlpha = Math.min(a.a, b.a) * 0.55;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(mx, my);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
              linksDrawn++;
            }
          }
        }
      }

      ctx.restore();
    }
  }

  const api = {
    ProtonLightningFX,
    resolveProtonConstructor,
    buildJaggedSegment,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BW2ProtonLightning = api;
  }
})(typeof window !== "undefined" ? window : globalThis);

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
      this.maxParticles = opts.maxParticles || 340;
      this.enabled = false;
      this.init();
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
        this.proton.addEmitter(chainEm);
        this.emitters.chainShock = chainEm;

        // 5. Nổ ánh sáng/sét 360° khi tiến hóa Lv 6 -> Lv 7 hoặc tung kỹ năng Thức Tỉnh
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
        this.proton.addEmitter(evoEm);
        this.emitters.evolution = evoEm;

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
      if (!this._canEmit(40)) return false;
      const sx = Number(x) || 0;
      const sy = Number(y) || 0;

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

      // Thêm 2 vi tia phóng điện sát mặt đất
      const color = opts.color || "#7cf5ff";
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 42 + Math.random() * 44;
        this.arcs.push({
          points: buildJaggedSegment(sx, sy - 6, sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist * 0.55, 5, 14),
          color,
          life: 0.24,
          maxLife: 0.24,
          width: 4,
        });
      }
      return true;
    }

    /** Kích hoạt tia sét nhảy + hạt Proton tại điểm nguồn & mục tiêu (Lôi Trảo / Tháp Thần Lực) */
    emitChainArc(x1, y1, x2, y2, opts = {}) {
      const color = opts.color || "#7cf5ff";
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const segs = Math.max(4, Math.min(9, Math.round(dist / 36)));
      this.arcs.push({
        points: buildJaggedSegment(x1, y1, x2, y2, segs, 18),
        color,
        life: opts.duration || 0.28,
        maxLife: opts.duration || 0.28,
        width: opts.width || 5,
      });

      if (!this._canEmit(24)) return false;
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
      if (!this._canEmit(60)) return false;
      const sx = Number(x) || 0;
      const sy = Number(y) || 0;
      if (this.emitters.evolution) {
        this.emitters.evolution.p.x = sx;
        this.emitters.evolution.p.y = sy;
        this.emitters.evolution.emit("once");
      }
      const isEvil = Boolean(opts.isEvil);
      const arcCol = isEvil ? "#ff8552" : "#7cf5ff";
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
        const rad = 64 + Math.random() * 48;
        this.arcs.push({
          points: buildJaggedSegment(sx, sy, sx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad * 0.72, 5, 16),
          color: arcCol,
          life: 0.34,
          maxLife: 0.34,
          width: 4.5,
        });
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

    /** Vẽ toàn bộ hạt điện Proton + tia sét cộng sáng trực tiếp trong không gian thế giới của Canvas */
    render(ctx) {
      if (!ctx) return;
      const hasProton = this.enabled && this.proton && Array.isArray(this.proton.emitters);
      const hasArcs = this.arcs.length > 0;
      if (!hasProton && !hasArcs) return;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // 1. Vẽ các tia sét nhảy & vi tia phóng điện (viền xanh điện tương phản cao + lõi trắng sáng)
      for (const arc of this.arcs) {
        const a = Math.max(0, arc.life / arc.maxLife);
        const pts = arc.points;
        if (!pts || pts.length < 2) continue;

        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }

        // Viền ngoài xanh điện đậm giúp tia sét nổi bật rõ trên nền cỏ/đá ban ngày
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = arc.color === "#ff8552" ? "#d93b18" : "#1290e8";
        ctx.globalAlpha = a * 0.72;
        ctx.lineWidth = (arc.width || 4.5) * 2.1;
        ctx.stroke();

        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = arc.color || "#7cf5ff";
        ctx.globalAlpha = a * 0.78;
        ctx.lineWidth = (arc.width || 4.5) * 1.15;
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = Math.min(1, a * 1.1);
        ctx.lineWidth = Math.max(1.5, (arc.width || 4.5) * 0.48);
        ctx.stroke();
      }

      // 2. Vẽ toàn bộ hạt điện do Proton.js mô phỏng vật lý (dạng tia lửa kéo vệt + lõi plasma phát sáng)
      if (hasProton) {
        const sparkPts = [];
        for (const em of this.proton.emitters) {
          if (!em || !Array.isArray(em.particles) || em.particles.length === 0) continue;
          const isSpark = em._fxKind === "spark";
          for (const pt of em.particles) {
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
              const streakLen = Math.min(28, Math.max(6, speed * 0.036));
              const ux = speed > 1 ? vx / speed : 0;
              const uy = speed > 1 ? vy / speed : -1;

              // Viền xanh điện sắc nét dưới vệt tia lửa Proton
              ctx.globalCompositeOperation = "source-over";
              ctx.globalAlpha = alpha * 0.62;
              ctx.strokeStyle = "#1290e8";
              ctx.lineWidth = Math.max(2.6, r * 1.15);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(px - ux * streakLen, py - uy * streakLen);
              ctx.lineTo(px, py);
              ctx.stroke();

              // Vệt tia lửa điện kéo dài theo vector vận tốc Proton
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = alpha * 0.82;
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1.6, r * 0.72);
              ctx.stroke();

              // Lõi trắng điện áp cao
              ctx.globalAlpha = Math.min(1, alpha * 1.05);
              ctx.fillStyle = "#ffffff";
              ctx.beginPath();
              ctx.arc(px, py, Math.max(1.1, r * 0.45), 0, Math.PI * 2);
              ctx.fill();

              if (sparkPts.length < 36) sparkPts.push({ x: px, y: py, a: alpha });
            } else {
              // Hào quang plasma tròn phát sáng
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = alpha * 0.42;
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.arc(px, py, r * 2.1, 0, Math.PI * 2);
              ctx.fill();

              ctx.globalAlpha = alpha * 0.92;
              ctx.fillStyle = "#ffffff";
              ctx.beginPath();
              ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // 3. Vi tia tĩnh điện nhảy giữa các hạt tia lửa Proton ở gần nhau (tạo cảm giác điện trường sống động)
        if (sparkPts.length >= 2) {
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = "#9ef7ff";
          let linksDrawn = 0;
          for (let i = 0; i < sparkPts.length && linksDrawn < 14; i++) {
            const a = sparkPts[i];
            for (let j = i + 1; j < sparkPts.length && linksDrawn < 14; j++) {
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

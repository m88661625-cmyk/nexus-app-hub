/* ==========================================================================
   HELIOS-IX // PARTICLE BOOT & ORBITAL CORE ENGINE
   ========================================================================== */

(function (global) {
  "use strict";

  function getThemeColors() {
    const style = getComputedStyle(document.documentElement);
    return {
      primary: style.getPropertyValue("--accent-primary").trim() || "#F59E0B",
      bright: style.getPropertyValue("--accent-bright").trim() || "#FFC247",
      deep: style.getPropertyValue("--accent-deep").trim() || "#B45309",
      cyan: style.getPropertyValue("--telemetry-cyan").trim() || "#38BDF8",
      text: style.getPropertyValue("--text-primary").trim() || "#F4EFE6"
    };
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    if (clean.length !== 6) return `rgba(245, 158, 11, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* ------------------------------------------------------------------------
     1. Boot Startup Particle Sequence
     ------------------------------------------------------------------------ */
  class BootParticleEngine {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.callbacks = callbacks;

      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.particles = [];
      this.shockwaves = [];
      this.pointer = { x: -9999, y: -9999, active: false };

      this.config = {
        callsign: "HELIOS-IX",
        particleBudget: 1100,
        turbulence: 1.0,
        durationMs: 4100
      };

      this.running = false;
      this.rafId = null;
      this.startTime = 0;
      this.stageIndex = -1;

      this._bindEvents();
      this.resize();
    }

    _bindEvents() {
      window.addEventListener("resize", () => this.resize());
      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.active = false;
      });
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, window.innerWidth || 800);
      this.height = Math.max(240, window.innerHeight || 600);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setConfig(partial) {
      Object.assign(this.config, partial);
    }

    sampleTextTargets(text) {
      const offscreen = document.createElement("canvas");
      const octx = offscreen.getContext("2d");
      const w = Math.max(160, Math.min(920, Math.floor(this.width * 0.85)));
      const h = 220;
      offscreen.width = w;
      offscreen.height = h;

      const label = (text || "HELIOS-IX").trim().slice(0, 16) || "HELIOS-IX";
      const baseSize = label.length > 10 ? 76 : 104;
      const fontSize = Math.max(40, Math.min(baseSize, Math.floor(w / (label.length * 0.72))));

      octx.clearRect(0, 0, w, h);
      octx.fillStyle = "#FFFFFF";
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.font = `700 ${fontSize}px "Bahnschrift", "Segoe UI", sans-serif`;
      octx.fillText(label, w / 2, h / 2);

      const imgData = octx.getImageData(0, 0, w, h).data;
      const rawPoints = [];
      const step = this.width < 640 ? 4 : 3;

      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alpha = imgData[(y * w + x) * 4 + 3];
          if (alpha > 128) {
            rawPoints.push({
              x: this.width / 2 - w / 2 + x,
              y: this.height * 0.44 - h / 2 + y
            });
          }
        }
      }
      return rawPoints;
    }

    buildParticles() {
      const colors = getThemeColors();
      const textTargets = this.sampleTextTargets(this.config.callsign);
      const count = Math.max(450, Math.min(1800, this.config.particleBudget));
      const cx = this.width / 2;
      const cy = this.height * 0.44;
      const maxRadius = Math.max(this.width, this.height) * 0.72;

      this.particles = [];
      this.shockwaves = [];

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = (0.35 + Math.random() * 0.65) * maxRadius;
        const startX = cx + Math.cos(angle) * dist;
        const startY = cy + Math.sin(angle) * dist;

        // Assign ~72% of particles to typography targets, ~28% to outer HUD ring
        let tx, ty, isRing = false;
        if (textTargets.length > 0 && i < count * 0.74) {
          const sample = textTargets[(i * 7) % textTargets.length];
          tx = sample.x + (Math.random() - 0.5) * 1.4;
          ty = sample.y + (Math.random() - 0.5) * 1.4;
        } else {
          isRing = true;
          const ringAngle = (i / Math.max(1, count * 0.26)) * Math.PI * 2;
          const ringR = Math.min(this.width, this.height) * (i % 2 === 0 ? 0.27 : 0.32);
          tx = cx + Math.cos(ringAngle) * ringR;
          ty = cy + Math.sin(ringAngle) * ringR;
        }

        const paletteRoll = Math.random();
        let color = colors.primary;
        if (paletteRoll > 0.72) color = colors.bright;
        else if (paletteRoll < 0.08) color = colors.cyan;
        else if (paletteRoll < 0.22) color = colors.text;

        this.particles.push({
          x: startX,
          y: startY,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          tx,
          ty,
          orbitAngle: angle,
          orbitSpeed: (0.015 + Math.random() * 0.025) * (i % 2 === 0 ? 1 : -1),
          size: isRing ? 1.3 + Math.random() * 1.3 : 1.5 + Math.random() * 1.8,
          alpha: 0.35 + Math.random() * 0.65,
          color,
          isRing,
          disperseVx: Math.cos(angle) * (4 + Math.random() * 10),
          disperseVy: Math.sin(angle) * (4 + Math.random() * 10)
        });
      }
    }

    start() {
      this.stop();
      this.resize();
      this.buildParticles();
      this.running = true;
      this.startTime = performance.now();
      this.stageIndex = -1;

      if (global.HeliosAudio) global.HeliosAudio.playBootPulse();
      this._tick(this.startTime);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _emitStage(index, label, logPair) {
      if (this.stageIndex === index) return;
      this.stageIndex = index;
      if (this.callbacks.onStage) {
        this.callbacks.onStage(index, label, logPair);
      }
    }

    _tick(now) {
      if (!this.running) return;
      const elapsed = now - this.startTime;
      const progress = Math.min(1, elapsed / this.config.durationMs);
      const colors = getThemeColors();
      const ctx = this.ctx;
      const cx = this.width / 2;
      const cy = this.height * 0.44;

      // Motion trail clear
      ctx.fillStyle = "rgba(5, 6, 9, 0.26)";
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle radial core glow
      const glowR = Math.min(this.width, this.height) * 0.42;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
      grad.addColorStop(0, hexToRgba(colors.primary, progress < 0.85 ? 0.14 : 0.04));
      grad.addColorStop(1, "rgba(5, 6, 9, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Stage transitions
      if (progress < 0.24) {
        this._emitStage(0, "PHASE 01 // QUANTUM IGNITION — 粒子聚变点火", [
          "INIT_VECTOR_FIELD",
          "ACTIVE"
        ]);
      } else if (progress < 0.62) {
        this._emitStage(1, "PHASE 02 // GYROSCOPIC ASSEMBLY — 星环矩阵校准", [
          `CALIBRATE_CALLSIGN [${this.config.callsign}]`,
          "LOCKING"
        ]);
      } else if (progress < 0.86) {
        if (this.stageIndex < 2) {
          this.shockwaves.push({ r: 16, maxR: Math.max(this.width, this.height) * 0.55, alpha: 0.9 });
          if (global.HeliosAudio) global.HeliosAudio.playLockChime();
        }
        this._emitStage(2, "PHASE 03 // OBSIDIAN SKIN SYNC — 曜石琥珀皮肤装载完成", [
          "SKIN_OBSIDIAN_AMBER_V4",
          "VERIFIED"
        ]);
      } else {
        this._emitStage(3, "PHASE 04 // SYSTEM READY — 正在展开战术指挥台", [
          "HANDOFF_TO_BRIDGE",
          "100%"
        ]);
      }

      if (this.callbacks.onProgress) {
        this.callbacks.onProgress(Math.round(progress * 100));
      }

      // Draw gyroscopic HUD rings
      this._drawReticle(ctx, cx, cy, progress, elapsed, colors);

      // Update & draw particles
      const turb = this.config.turbulence;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        if (progress < 0.24) {
          // Swirl inward vortex
          p.orbitAngle += p.orbitSpeed * 1.4;
          const swirlX = cx + Math.cos(p.orbitAngle) * (120 + (i % 90));
          const swirlY = cy + Math.sin(p.orbitAngle) * (120 + (i % 90));
          p.vx += (swirlX - p.x) * 0.008 * turb;
          p.vy += (swirlY - p.y) * 0.008 * turb;
          p.vx *= 0.91;
          p.vy *= 0.91;
        } else if (progress < 0.86) {
          // Spring assemble onto text & ring targets
          const spring = progress < 0.55 ? 0.085 : 0.14;
          p.vx += (p.tx - p.x) * spring;
          p.vy += (p.ty - p.y) * spring;
          if (p.isRing) {
            const dx = p.x - cx;
            const dy = p.y - cy;
            p.vx += -dy * 0.0018;
            p.vy += dx * 0.0018;
          }
          p.vx *= 0.78;
          p.vy *= 0.78;
        } else {
          // Disperse into ambient space
          p.vx += p.disperseVx * 0.06;
          p.vy += p.disperseVy * 0.06;
          p.alpha *= 0.94;
        }

        // Pointer magnetic repulsion
        if (this.pointer.active) {
          const mdx = p.x - this.pointer.x;
          const mdy = p.y - this.pointer.y;
          const distSq = mdx * mdx + mdy * mdy;
          if (distSq < 9000 && distSq > 1) {
            const force = (1 - distSq / 9000) * 3.2;
            const d = Math.sqrt(distSq);
            p.vx += (mdx / d) * force;
            p.vy += (mdy / d) * force;
          }
        }

        p.x += p.vx;
        p.y += p.vy;

        ctx.fillStyle = hexToRgba(p.color, Math.max(0, p.alpha));
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }

      // Draw expanding shockwaves
      for (let s = this.shockwaves.length - 1; s >= 0; s--) {
        const wave = this.shockwaves[s];
        wave.r += 14;
        wave.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(cx, cy, wave.r, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(colors.bright, wave.alpha);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (wave.alpha < 0.02 || wave.r > wave.maxR) {
          this.shockwaves.splice(s, 1);
        }
      }

      if (elapsed >= this.config.durationMs) {
        this.stop();
        if (this.callbacks.onComplete) this.callbacks.onComplete();
        return;
      }

      this.rafId = requestAnimationFrame((t) => this._tick(t));
    }

    _drawReticle(ctx, cx, cy, progress, elapsed, colors) {
      const baseR = Math.min(this.width, this.height) * 0.29;
      const ringAlpha = progress < 0.12 ? progress * 5 : progress > 0.85 ? (1 - progress) * 5 : 0.6;
      if (ringAlpha <= 0.01) return;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer dashed tactical ring
      ctx.save();
      ctx.rotate(elapsed * 0.00045);
      ctx.beginPath();
      ctx.setLineDash([10, 14]);
      ctx.arc(0, 0, baseR * 1.15, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(colors.primary, ringAlpha * 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Segmented inner arcs
      ctx.save();
      ctx.rotate(-elapsed * 0.0008);
      ctx.strokeStyle = hexToRgba(colors.bright, ringAlpha * 0.72);
      ctx.lineWidth = 2;
      for (let a = 0; a < 4; a++) {
        const start = a * (Math.PI / 2) + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.9, start, start + 0.75);
        ctx.stroke();
      }
      ctx.restore();

      // Crosshair ticks
      ctx.strokeStyle = hexToRgba(colors.cyan, ringAlpha * 0.45);
      ctx.lineWidth = 1;
      const tick = baseR * 1.24;
      [
        [-tick, 0, -tick + 18, 0],
        [tick - 18, 0, tick, 0],
        [0, -tick, 0, -tick + 18],
        [0, tick - 18, 0, tick]
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     2. Ambient Background Starfield
     ------------------------------------------------------------------------ */
  class AmbientFieldEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.stars = [];
      this.density = 95;
      this.pointer = { x: -9999, y: -9999 };
      this._init();
    }

    _init() {
      this.resize();
      this.populate();
      window.addEventListener("resize", () => this.resize());
      window.addEventListener("pointermove", (e) => {
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
      });
      this._loop();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setDensity(count) {
      this.density = Math.max(20, Math.min(200, count));
      this.populate();
    }

    populate() {
      this.stars = [];
      for (let i = 0; i < this.density; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -0.1 - Math.random() * 0.22,
          size: 0.9 + Math.random() * 1.6,
          alpha: 0.15 + Math.random() * 0.55
        });
      }
    }

    _loop() {
      const ctx = this.ctx;
      const colors = getThemeColors();
      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -10) s.y = this.height + 10;
        if (s.x < -10) s.x = this.width + 10;
        if (s.x > this.width + 10) s.x = -10;

        ctx.fillStyle = hexToRgba(colors.primary, s.alpha);
        ctx.fillRect(s.x, s.y, s.size, s.size);

        // Subtle neural filament near cursor
        const dx = s.x - this.pointer.x;
        const dy = s.y - this.pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 18000) {
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(this.pointer.x, this.pointer.y);
          ctx.strokeStyle = hexToRgba(colors.bright, (1 - d2 / 18000) * 0.22);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      requestAnimationFrame(() => this._loop());
    }
  }

  /* ------------------------------------------------------------------------
     3. Interactive 3D Particle Core Visualizer (Bridge View)
     ------------------------------------------------------------------------ */
  class ReactorCoreEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.points = [];
      this.rotY = 0;
      this.rotX = 0.25;
      this.velY = 0.0055;
      this.velX = 0;
      this.pulse = 0;
      this.dragging = false;
      this.lastPointer = { x: 0, y: 0 };

      this._buildSphere(260);
      this._bindEvents();
      this.resize();
      this._loop();
    }

    _buildSphere(count) {
      this.points = [];
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / (count - 1)) * 2;
        const radius = Math.sqrt(1 - y * y);
        const theta = goldenAngle * i;
        this.points.push({
          x: Math.cos(theta) * radius,
          y,
          z: Math.sin(theta) * radius,
          isCyan: i % 9 === 0
        });
      }
    }

    _bindEvents() {
      window.addEventListener("resize", () => this.resize());
      this.canvas.addEventListener("pointerdown", (e) => {
        this.dragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.triggerPulse();
      });
      window.addEventListener("pointermove", (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.velY = dx * 0.0022;
        this.velX = dy * 0.0022;
        this.rotY += dx * 0.008;
        this.rotX += dy * 0.008;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      });
      window.addEventListener("pointerup", () => {
        this.dragging = false;
      });
    }

    triggerPulse() {
      this.pulse = 1;
      if (global.HeliosAudio) global.HeliosAudio.playClick(340);
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.floor(rect.width * dpr);
      this.canvas.height = Math.floor(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _loop() {
      if (!this.width || !this.height) this.resize();
      const ctx = this.ctx;
      const w = this.width || 400;
      const h = this.height || 300;
      const cx = w / 2;
      const cy = h / 2;
      const colors = getThemeColors();

      ctx.clearRect(0, 0, w, h);

      if (!this.dragging) {
        this.rotY += this.velY;
        this.rotX += this.velX;
        this.velY = this.velY * 0.97 + 0.005 * 0.03;
        this.velX *= 0.94;
      }

      this.pulse *= 0.92;
      const scale = Math.min(w, h) * (0.31 + this.pulse * 0.045);

      // Core glow
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, scale * 1.45);
      glow.addColorStop(0, hexToRgba(colors.primary, 0.22 + this.pulse * 0.25));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Orbital ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotY * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, scale * 1.32, scale * 0.42, 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(colors.bright, 0.32);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      const cosY = Math.cos(this.rotY);
      const sinY = Math.sin(this.rotY);
      const cosX = Math.cos(this.rotX);
      const sinX = Math.sin(this.rotX);

      // Project 3D Fibonacci particle sphere
      const projected = [];
      for (let i = 0; i < this.points.length; i++) {
        const pt = this.points[i];
        const x1 = pt.x * cosY - pt.z * sinY;
        const z1 = pt.z * cosY + pt.x * sinY;
        const y2 = pt.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + pt.y * sinX;

        const perspective = 2.6 / (2.6 - z2);
        projected.push({
          sx: cx + x1 * scale * perspective,
          sy: cy + y2 * scale * perspective,
          z: z2,
          size: Math.max(1.1, 2.3 * perspective),
          alpha: Math.max(0.15, (z2 + 1.2) / 2.2),
          isCyan: pt.isCyan
        });
      }

      projected.sort((a, b) => a.z - b.z);
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        const col = p.isCyan ? colors.cyan : p.z > 0.3 ? colors.bright : colors.primary;
        ctx.fillStyle = hexToRgba(col, p.alpha);
        ctx.fillRect(p.sx, p.sy, p.size, p.size);
      }

      requestAnimationFrame(() => this._loop());
    }
  }

  global.HeliosEngines = {
    BootParticleEngine,
    AmbientFieldEngine,
    ReactorCoreEngine
  };
})(window);

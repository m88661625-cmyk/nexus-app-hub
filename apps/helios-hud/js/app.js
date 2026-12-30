/* ==========================================================================
   HELIOS-IX // HUD APPLICATION CONTROLLER
   ========================================================================== */

(function () {
  "use strict";

  const SWATCH_DEFINITIONS = [
    { varName: "--bg-void", role: "深空底层背景 (Void)" },
    { varName: "--bg-surface", role: "装甲面板底色 (Surface)" },
    { varName: "--bg-elevated", role: "控制台抬升层 (Elevated)" },
    { varName: "--accent-primary", role: "核心琥珀主色 (Primary)" },
    { varName: "--accent-bright", role: "高能高亮钨丝 (Bright)" },
    { varName: "--accent-deep", role: "暗部仪器描边 (Deep)" },
    { varName: "--telemetry-cyan", role: "冷青遥测点缀 (Cyan)" },
    { varName: "--telemetry-nominal", role: "锁定/正常状态 (Nominal)" },
    { varName: "--telemetry-critical", role: "告警/过载状态 (Alert)" },
    { varName: "--text-primary", role: "暖钛白主文字 (Primary Text)" },
    { varName: "--text-secondary", role: "冷灰次级文本 (Secondary)" },
    { varName: "--text-muted", role: "暗调刻度文字 (Muted)" }
  ];

  const SKIN_LABELS = {
    standard: "OBSIDIAN & AMBER",
    overdrive: "OVERDRIVE ALERT",
    stealth: "STEALTH NIGHT"
  };

  document.addEventListener("DOMContentLoaded", () => {
    const bootOverlay = document.getElementById("boot-overlay");
    const bootCanvas = document.getElementById("boot-canvas");
    const bootPhaseLabel = document.getElementById("boot-phase-label");
    const bootProgressFill = document.getElementById("boot-progress-fill");
    const bootPercent = document.getElementById("boot-percent");
    const bootLogStream = document.getElementById("boot-log-stream");
    const bootSkinName = document.getElementById("boot-skin-name");
    const hudShell = document.getElementById("hud-shell");
    const toastEl = document.getElementById("hud-toast");

    let toastTimer = null;
    function showToast(message) {
      toastEl.textContent = message;
      toastEl.classList.add("is-visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastEl.classList.remove("is-visible");
      }, 2400);
    }

    // ----------------------------------------------------------------------
    // 1. Initialize Engines
    // ----------------------------------------------------------------------
    const ambientEngine = new window.HeliosEngines.AmbientFieldEngine(
      document.getElementById("ambient-canvas")
    );
    const reactorEngine = new window.HeliosEngines.ReactorCoreEngine(
      document.getElementById("reactor-canvas")
    );

    const bootEngine = new window.HeliosEngines.BootParticleEngine(bootCanvas, {
      onStage: (index, label, logPair) => {
        bootPhaseLabel.textContent = label;
        const line = document.createElement("div");
        line.className = "boot-log-line";
        line.innerHTML = `<span>&gt; ${logPair[0]}</span><span>[${logPair[1]}]</span>`;
        bootLogStream.appendChild(line);
        if (bootLogStream.children.length > 4) {
          bootLogStream.removeChild(bootLogStream.firstChild);
        }
      },
      onProgress: (pct) => {
        bootProgressFill.style.width = `${pct}%`;
        bootPercent.textContent = `${pct}%`;
      },
      onComplete: () => {
        finishBoot();
      }
    });

    function startBoot() {
      bootLogStream.innerHTML = "";
      bootProgressFill.style.width = "0%";
      bootPercent.textContent = "0%";
      hudShell.classList.remove("is-visible");
      bootOverlay.classList.remove("is-hidden");
      bootEngine.start();
    }

    function finishBoot() {
      bootEngine.stop();
      bootOverlay.classList.add("is-hidden");
      hudShell.classList.add("is-visible");
      setTimeout(() => reactorEngine.resize(), 120);
      appendTerminal("BOOT", "粒子序列引导完成，战术 HUD 皮肤已激活", "ok");
    }

    document.getElementById("btn-skip-boot").addEventListener("click", () => {
      window.HeliosAudio.playClick(620);
      finishBoot();
    });

    document.getElementById("btn-replay-boot").addEventListener("click", () => {
      window.HeliosAudio.playClick(540);
      startBoot();
    });

    // ----------------------------------------------------------------------
    // 2. Skin Variant Switcher & Swatch Board
    // ----------------------------------------------------------------------
    const skinButtons = document.querySelectorAll("[data-skin-btn]");
    const specSkinMode = document.getElementById("spec-skin-mode");

    function renderSwatches() {
      const grid = document.getElementById("swatch-grid");
      const styles = getComputedStyle(document.documentElement);
      grid.innerHTML = "";

      SWATCH_DEFINITIONS.forEach((item) => {
        const value = styles.getPropertyValue(item.varName).trim();
        const card = document.createElement("button");
        card.type = "button";
        card.className = "swatch-card";
        card.innerHTML = `
          <div class="swatch-chip" style="background: ${value};"></div>
          <div class="swatch-info">
            <div class="swatch-name">${item.varName}</div>
            <div class="swatch-hex">${value}</div>
            <div class="swatch-role">${item.role}</div>
          </div>
        `;
        card.addEventListener("click", () => {
          window.HeliosAudio.playClick(740);
          copyText(`${item.varName}: ${value};`, `已复制令牌 ${item.varName} (${value})`);
        });
        grid.appendChild(card);
      });
    }

    function setSkin(skinName) {
      document.documentElement.setAttribute("data-skin", skinName);
      skinButtons.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.skinBtn === skinName);
      });
      const label = SKIN_LABELS[skinName] || "OBSIDIAN & AMBER";
      specSkinMode.textContent = skinName.toUpperCase();
      bootSkinName.textContent = label;
      renderSwatches();
      appendTerminal("SKIN", `主题变体已切换为 [${label}]`, "cyan");
    }

    skinButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        window.HeliosAudio.playClick(600);
        setSkin(btn.dataset.skinBtn);
      });
    });

    // ----------------------------------------------------------------------
    // 3. Global Toggles (Scanlines & Web Audio Synth)
    // ----------------------------------------------------------------------
    const btnScanlines = document.getElementById("btn-scanlines");
    let scanlinesOn = true;
    btnScanlines.addEventListener("click", () => {
      scanlinesOn = !scanlinesOn;
      document.body.classList.toggle("no-scanlines", !scanlinesOn);
      btnScanlines.textContent = `扫描线: ${scanlinesOn ? "开" : "关"}`;
      window.HeliosAudio.playClick(480);
    });

    const btnAudio = document.getElementById("btn-audio");
    const btnBootAudio = document.getElementById("btn-boot-audio");
    let audioOn = false;
    function toggleAudio() {
      audioOn = !audioOn;
      window.HeliosAudio.setEnabled(audioOn);
      const label = `音效: ${audioOn ? "开" : "关"}`;
      btnAudio.textContent = label;
      btnBootAudio.textContent = label;
    }
    btnAudio.addEventListener("click", toggleAudio);
    btnBootAudio.addEventListener("click", toggleAudio);

    // ----------------------------------------------------------------------
    // 4. Navigation Views
    // ----------------------------------------------------------------------
    const navButtons = document.querySelectorAll(".nav-item[data-view]");
    const viewSections = document.querySelectorAll(".view-section");

    navButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.view;
        navButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        viewSections.forEach((sec) => {
          sec.classList.toggle("is-active", sec.id === `view-${target}`);
        });
        window.HeliosAudio.playClick(660);
        if (target === "bridge") {
          setTimeout(() => reactorEngine.resize(), 40);
        }
      });
    });

    // ----------------------------------------------------------------------
    // 5. Telemetry Clock, KPI Simulation & Terminal Feed
    // ----------------------------------------------------------------------
    const clockEl = document.getElementById("mission-clock");
    function updateClock() {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} LOC`;
    }
    updateClock();
    setInterval(updateClock, 1000);

    const terminalFeed = document.getElementById("terminal-feed");
    function appendTerminal(tag, message, level = "ok") {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const entry = document.createElement("div");
      entry.className = "terminal-entry";
      entry.innerHTML = `
        <span class="terminal-time">${timeStr}</span>
        <span class="terminal-tag terminal-tag--${level}">[${tag}]</span>
        <span>${message}</span>
      `;
      terminalFeed.appendChild(entry);
      terminalFeed.scrollTop = terminalFeed.scrollHeight;
      while (terminalFeed.children.length > 35) {
        terminalFeed.removeChild(terminalFeed.firstChild);
      }
    }

    document.querySelectorAll("[data-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.cmd;
        window.HeliosAudio.playClick(580);
        if (cmd === "ping") {
          const ms = (3.4 + Math.random() * 1.4).toFixed(1);
          appendTerminal("PING", `量子核心响应正常 (RTT ${ms} ms)`, "ok");
        } else if (cmd === "pulse") {
          reactorEngine.triggerPulse();
          appendTerminal("CORE", "已向 3D 反应堆核心注入高能琥珀脉冲", "cyan");
        } else if (cmd === "alert") {
          appendTerminal("ALERT", "模拟告警：2 号散热通道温度短暂越界，已自动补偿", "warn");
        } else if (cmd === "clear") {
          terminalFeed.innerHTML = "";
        }
      });
    });

    // Subtle live telemetry fluctuation
    setInterval(() => {
      const core = (93.2 + Math.random() * 2.4).toFixed(1);
      const shield = (98.1 + Math.random() * 1.1).toFixed(1);
      const thermal = Math.round(310 + Math.random() * 6);
      const latency = (3.6 + Math.random() * 1.1).toFixed(1);

      document.getElementById("kpi-core").innerHTML = `${core}<span>MW</span>`;
      document.getElementById("bar-core").style.width = `${core}%`;

      document.getElementById("kpi-shield").innerHTML = `${shield}<span>%</span>`;
      document.getElementById("bar-shield").style.width = `${shield}%`;

      document.getElementById("kpi-thermal").innerHTML = `${thermal}<span>K</span>`;
      document.getElementById("bar-thermal").style.width = `${Math.min(100, (thermal - 250) * 0.9)}%`;

      document.getElementById("kpi-latency").innerHTML = `${latency}<span>ms</span>`;
    }, 2200);

    // ----------------------------------------------------------------------
    // 6. Theme Export & Copy Helpers
    // ----------------------------------------------------------------------
    function copyText(text, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(msg),
          () => showToast(msg)
        );
      } else {
        showToast(msg);
      }
    }

    document.getElementById("btn-copy-css").addEventListener("click", () => {
      window.HeliosAudio.playClick(700);
      const styles = getComputedStyle(document.documentElement);
      const lines = SWATCH_DEFINITIONS.map(
        (d) => `  ${d.varName}: ${styles.getPropertyValue(d.varName).trim()};`
      );
      const cssBlock = `:root {\n${lines.join("\n")}\n}`;
      copyText(cssBlock, "已复制当前皮肤全套 CSS 变量");
    });

    document.getElementById("btn-download-tokens").addEventListener("click", () => {
      window.HeliosAudio.playClick(760);
      const styles = getComputedStyle(document.documentElement);
      const payload = {
        name: "HELIOS-IX Obsidian & Amber HUD",
        activeVariant: document.documentElement.getAttribute("data-skin"),
        tokens: {}
      };
      SWATCH_DEFINITIONS.forEach((d) => {
        payload.tokens[d.varName] = styles.getPropertyValue(d.varName).trim();
      });

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "obsidian-amber-theme-tokens.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("已导出 obsidian-amber-theme-tokens.json");
    });

    // ----------------------------------------------------------------------
    // 7. UI Kit & Particle Lab Controls
    // ----------------------------------------------------------------------
    const demoSlider = document.getElementById("demo-slider");
    const demoSliderVal = document.getElementById("demo-slider-val");
    demoSlider.addEventListener("input", () => {
      demoSliderVal.textContent = `${demoSlider.value}%`;
    });

    const inputCallsign = document.getElementById("input-callsign");
    const sliderBudget = document.getElementById("slider-particle-budget");
    const sliderTurbulence = document.getElementById("slider-turbulence");
    const sliderDuration = document.getElementById("slider-duration");
    const sliderAmbient = document.getElementById("slider-ambient-density");

    const valBudget = document.getElementById("val-particle-budget");
    const valTurbulence = document.getElementById("val-turbulence");
    const valDuration = document.getElementById("val-duration");
    const valAmbient = document.getElementById("val-ambient-density");

    const specParticleCount = document.getElementById("spec-particle-count");
    const specCallsign = document.getElementById("spec-callsign");

    sliderBudget.addEventListener("input", () => {
      valBudget.textContent = sliderBudget.value;
    });
    sliderTurbulence.addEventListener("input", () => {
      valTurbulence.textContent = `${Number(sliderTurbulence.value).toFixed(1)}x`;
    });
    sliderDuration.addEventListener("input", () => {
      valDuration.textContent = `${(Number(sliderDuration.value) / 1000).toFixed(1)}s`;
    });
    sliderAmbient.addEventListener("input", () => {
      valAmbient.textContent = sliderAmbient.value;
      ambientEngine.setDensity(Number(sliderAmbient.value));
    });

    document.getElementById("btn-apply-replay").addEventListener("click", () => {
      const callsign = (inputCallsign.value || "HELIOS-IX").trim().toUpperCase() || "HELIOS-IX";
      const budget = Number(sliderBudget.value);
      const turbulence = Number(sliderTurbulence.value);
      const durationMs = Number(sliderDuration.value);

      bootEngine.setConfig({
        callsign,
        particleBudget: budget,
        turbulence,
        durationMs
      });
      specParticleCount.textContent = `${budget} PTS`;
      specCallsign.textContent = callsign;
      window.HeliosAudio.playClick(720);
      startBoot();
    });

    document.getElementById("btn-reset-lab").addEventListener("click", () => {
      inputCallsign.value = "HELIOS-IX";
      sliderBudget.value = 1100;
      sliderTurbulence.value = 1.0;
      sliderDuration.value = 4100;
      sliderAmbient.value = 95;
      valBudget.textContent = "1100";
      valTurbulence.textContent = "1.0x";
      valDuration.textContent = "4.1s";
      valAmbient.textContent = "95";
      ambientEngine.setDensity(95);
      bootEngine.setConfig({
        callsign: "HELIOS-IX",
        particleBudget: 1100,
        turbulence: 1.0,
        durationMs: 4100
      });
      specParticleCount.textContent = "1100 PTS";
      specCallsign.textContent = "HELIOS-IX";
      showToast("粒子实验室参数已恢复默认");
    });

    // Initial render & launch boot sequence
    renderSwatches();
    appendTerminal("INIT", "HELIOS-IX 曜石琥珀主题初始化就绪", "ok");
    startBoot();
  });
})();

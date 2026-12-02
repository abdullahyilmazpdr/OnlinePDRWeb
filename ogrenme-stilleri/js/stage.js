/* ==========================================================================
   Dinamik Sinematik Arka Plan & Sunum Sahnesi Motoru
   - Gerçek zamanlı Canvas hareketli arka plan (tema duyarlı: hoş geldiniz, görsel, işitsel, dokunsal, piramit)
   - Google Flow / Google Vids MP4 arka plan video desteği (varsa otomatik katman olarak oynatır)
   - Senkronize etkileşimli sunu kartları
   ========================================================================== */

window.CinemaStage = (function () {
  "use strict";

  const THEMES = {
    welcome: { bg1: "#0b132b", bg2: "#1c2541", bg3: "#1d3557", c1: "#38bdf8", c2: "#f59e0b", c3: "#818cf8" },
    pillars: { bg1: "#0f172a", bg2: "#1e1b4b", bg3: "#0f2942", c1: "#38bdf8", c2: "#a855f7", c3: "#f59e0b" },
    benefits: { bg1: "#0c1b2a", bg2: "#132a3e", bg3: "#1b3a4b", c1: "#2dd4bf", c2: "#38bdf8", c3: "#fbbf24" },
    pyramid: { bg1: "#0f172a", bg2: "#1e293b", bg3: "#13293d", c1: "#22c55e", c2: "#38bdf8", c3: "#f59e0b" },
    cta: { bg1: "#14102c", bg2: "#1e1b4b", bg3: "#0c4a6e", c1: "#38bdf8", c2: "#f472b6", c3: "#fbbf24" },
    visual: { bg1: "#07182e", bg2: "#0c2d57", bg3: "#1e1b4b", c1: "#38bdf8", c2: "#6366f1", c3: "#22d3ee" },
    auditory: { bg1: "#190b2e", bg2: "#2e1065", bg3: "#4a044e", c1: "#c084fc", c2: "#ec4899", c3: "#38bdf8" },
    kinesthetic: { bg1: "#1f1308", bg2: "#3b1f09", bg3: "#064e3b", c1: "#fbbf24", c2: "#10b981", c3: "#fb923c" }
  };

  class StageEngine {
    constructor(canvasEl, videoEl, slideContentEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext("2d");
      this.video = videoEl;
      this.slideEl = slideContentEl;
      this.themeKey = "welcome";
      this.customVideos = {}; // { intro: url, visual: url, auditory: url, kinesthetic: url }
      this.particles = [];
      this.time = 0;
      this.rafId = null;
      this.isSpeaking = false;

      this.initParticles();
      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.startLoop();
    }

    initParticles() {
      this.particles = [];
      for (let i = 0; i < 52; i++) {
        this.particles.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.00045,
          vy: (Math.random() - 0.5) * 0.00045,
          r: 1.5 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          colorIdx: i % 3
        });
      }
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(320, rect.width);
      this.h = Math.max(240, rect.height);
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setSpeaking(flag) {
      this.isSpeaking = !!flag;
    }

    highlightPillar(code) {
      if (!this.slideEl) return;
      const cards = this.slideEl.querySelectorAll(".slide-pillar-card");
      if (!cards.length) return;
      cards.forEach(card => {
        const c = card.getAttribute("data-pillar-code");
        if (!code) {
          card.classList.remove("is-highlighted", "is-dimmed");
        } else if (c === code) {
          card.classList.add("is-highlighted");
          card.classList.remove("is-dimmed");
        } else {
          card.classList.remove("is-highlighted");
          card.classList.add("is-dimmed");
        }
      });
    }

    highlightPyramidRows(indices) {
      if (!this.slideEl) return;
      const rows = this.slideEl.querySelectorAll(".pyramid-row");
      if (!rows.length) return;
      const activeSet = Array.isArray(indices) && indices.length > 0 ? new Set(indices) : null;
      rows.forEach((row, idx) => {
        if (!activeSet) {
          row.classList.remove("is-highlighted", "is-dimmed");
        } else if (activeSet.has(idx)) {
          row.classList.add("is-highlighted");
          row.classList.remove("is-dimmed");
        } else {
          row.classList.remove("is-highlighted");
          row.classList.add("is-dimmed");
        }
      });
    }

    setCustomVideo(slot, url) {
      if (url) {
        this.customVideos[slot] = url;
      } else {
        delete this.customVideos[slot];
      }
      this.syncVideoLayer();
    }

    setTheme(themeKey) {
      this.themeKey = THEMES[themeKey] ? themeKey : "welcome";
      this.syncVideoLayer();
    }

    syncVideoLayer() {
      if (!this.video) return;
      let chosenUrl = null;
      if (this.themeKey === "visual" && this.customVideos.visual) {
        chosenUrl = this.customVideos.visual;
      } else if (this.themeKey === "auditory" && this.customVideos.auditory) {
        chosenUrl = this.customVideos.auditory;
      } else if (this.themeKey === "kinesthetic" && this.customVideos.kinesthetic) {
        chosenUrl = this.customVideos.kinesthetic;
      } else if (this.customVideos.intro) {
        chosenUrl = this.customVideos.intro;
      }

      if (chosenUrl) {
        if (this.video.dataset.activeSrc !== chosenUrl) {
          this.video.src = chosenUrl;
          this.video.dataset.activeSrc = chosenUrl;
          this.video.play().catch(() => {});
        }
        this.video.classList.add("is-visible");
      } else {
        this.video.classList.remove("is-visible");
        this.video.pause();
        this.video.removeAttribute("src");
        this.video.dataset.activeSrc = "";
      }
    }

    renderSlide(scene) {
      if (!this.slideEl || !scene) return;
      this.setTheme(scene.theme || "welcome");

      let bodyHtml = "";

      if (scene.highlights) {
        bodyHtml = `
          <div class="slide-cards-grid">
            ${scene.highlights
              .map(
                (h, idx) => `
              <div class="slide-mini-card" style="--stagger:${idx}">
                <span class="mini-icon">${h.icon}</span>
                <h4>${h.title}</h4>
                <p>${h.text}</p>
              </div>`
              )
              .join("")}
          </div>
        `;
      } else if (scene.pillars) {
        bodyHtml = `
          <div class="slide-pillars-grid">
            ${scene.pillars
              .map(
                (p, idx) => `
              <div class="slide-pillar-card" data-pillar-code="${p.code}" style="--pillar-color:${p.color}; --stagger:${idx}">
                <div class="pillar-badge">${p.code}</div>
                <h4>${p.title}</h4>
                <p>${p.desc}</p>
              </div>`
              )
              .join("")}
          </div>
        `;
      } else if (scene.benefits) {
        bodyHtml = `
          <div class="slide-benefits-grid">
            ${scene.benefits
              .map(
                (b, idx) => `
              <div class="slide-benefit-item" style="--stagger:${idx}">
                <div class="benefit-stat">${b.stat}</div>
                <div>
                  <h4>${b.label}</h4>
                  <p>${b.detail}</p>
                </div>
              </div>`
              )
              .join("")}
          </div>
        `;
      } else if (scene.retention) {
        bodyHtml = `
          <div class="slide-pyramid">
            ${scene.retention
              .map(
                (r, idx) => `
              <div class="pyramid-row" data-row-idx="${idx}" style="--row-color:${r.color}; --stagger:${idx}">
                <div class="pyramid-label">${r.label}</div>
                <div class="pyramid-bar-track">
                  <div class="pyramid-bar-fill" style="width:${r.percent}%; background:${r.color}"></div>
                </div>
                <div class="pyramid-pct" style="color:${r.color}">%${r.percent}</div>
              </div>`
              )
              .join("")}
          </div>
          ${scene.closingNote ? `<p class="slide-closing-note">${scene.closingNote}</p>` : ""}
        `;
      } else if (scene.scores) {
        bodyHtml = `
          <div class="slide-score-board">
            ${scene.scores
              .map(
                (item, idx) => `
              <div class="score-bar-card ${idx === 0 ? "is-winner" : ""}" style="--bar-color:${item.style.color}; --stagger:${idx}">
                <div class="score-bar-top">
                  <span class="score-bar-name">
                    ${idx === 0 ? "🏆 " : ""}${item.style.categoryName}: <strong>${item.style.name}</strong>
                  </span>
                  <span class="score-bar-val">${item.score} / 200 puan</span>
                </div>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width:${Math.max(4, item.percentOfMax)}%; background:linear-gradient(90deg, ${item.style.color}, ${item.style.accent})"></div>
                </div>
              </div>`
              )
              .join("")}
          </div>
        `;
      } else if (scene.listItems) {
        bodyHtml = `
          <div class="slide-bullet-box" style="--list-accent:${scene.accentColor || "#38bdf8"}">
            <div class="slide-bullet-title">${scene.listTitle || ""}</div>
            <ul class="slide-bullet-list">
              ${scene.listItems
                .map(
                  (txt, idx) => `
                <li style="--stagger:${idx}">
                  <span class="bullet-dot"></span>
                  <span>${txt}</span>
                </li>`
                )
                .join("")}
            </ul>
          </div>
        `;
      }

      this.slideEl.innerHTML = `
        <div class="slide-enter">
          <div class="slide-badge">${scene.badge || ""}</div>
          <h2 class="slide-title">${scene.title || ""}</h2>
          <p class="slide-subtitle">${scene.subtitle || ""}</p>
          ${bodyHtml}
        </div>
      `;
    }

    startLoop() {
      const tick = () => {
        this.time += this.isSpeaking ? 0.022 : 0.011;
        this.draw();
        this.rafId = requestAnimationFrame(tick);
      };
      tick();
    }

    draw() {
      if (!this.ctx || !this.w || !this.h) return;
      const ctx = this.ctx;
      const t = this.time;
      const pal = THEMES[this.themeKey] || THEMES.welcome;

      // 1) Derin hareketli gradyan arka plan
      const grad = ctx.createLinearGradient(0, 0, this.w, this.h);
      grad.addColorStop(0, pal.bg1);
      grad.addColorStop(0.55, pal.bg2);
      grad.addColorStop(1, pal.bg3);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);

      // 2) Yumuşak sinematik aurora ışık bulutları
      const blobs = [
        { x: 0.22 + Math.sin(t * 0.5) * 0.08, y: 0.25 + Math.cos(t * 0.4) * 0.08, r: this.w * 0.36, color: pal.c1 },
        { x: 0.78 + Math.cos(t * 0.45) * 0.08, y: 0.72 + Math.sin(t * 0.35) * 0.08, r: this.w * 0.4, color: pal.c2 },
        { x: 0.52 + Math.sin(t * 0.3) * 0.1, y: 0.18 + Math.sin(t * 0.5) * 0.06, r: this.w * 0.28, color: pal.c3 }
      ];
      blobs.forEach(b => {
        const rg = ctx.createRadialGradient(b.x * this.w, b.y * this.h, 0, b.x * this.w, b.y * this.h, b.r);
        rg.addColorStop(0, this.hexAlpha(b.color, 0.22));
        rg.addColorStop(1, this.hexAlpha(b.color, 0));
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, this.w, this.h);
      });

      // 3) Temaya özel sinematik katman
      if (this.themeKey === "auditory") {
        this.drawSoundWaves(ctx, t, pal);
      } else if (this.themeKey === "visual" || this.themeKey === "pillars") {
        this.drawConstellation(ctx, t, pal);
      } else if (this.themeKey === "kinesthetic" || this.themeKey === "benefits") {
        this.drawKineticHexagons(ctx, t, pal);
      } else {
        this.drawSubtleGridAndWaves(ctx, t, pal);
      }

      // 4) Yüzen ışık parçacıkları
      const colors = [pal.c1, pal.c2, pal.c3];
      for (const p of this.particles) {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        const px = p.x * this.w;
        const py = p.y * this.h;
        const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.8 + p.phase));
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = this.hexAlpha(colors[p.colorIdx], alpha);
        ctx.fill();
      }
    }

    drawSoundWaves(ctx, t, pal) {
      const ampBoost = this.isSpeaking ? 1.55 : 0.85;
      const lines = [
        { color: pal.c1, yBase: 0.72, amp: 24 * ampBoost, freq: 0.011, speed: 2.1 },
        { color: pal.c2, yBase: 0.76, amp: 18 * ampBoost, freq: 0.015, speed: 2.8 },
        { color: pal.c3, yBase: 0.80, amp: 14 * ampBoost, freq: 0.008, speed: 1.6 }
      ];
      lines.forEach(l => {
        ctx.beginPath();
        for (let x = 0; x <= this.w; x += 8) {
          const env = Math.sin((x / this.w) * Math.PI);
          const y = l.yBase * this.h + Math.sin(x * l.freq + t * l.speed) * l.amp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = this.hexAlpha(l.color, 0.35);
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });
    }

    drawConstellation(ctx, t, pal) {
      const pts = this.particles.slice(0, 22);
      ctx.lineWidth = 1;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = (pts[i].x - pts[j].x) * this.w;
          const dy = (pts[i].y - pts[j].y) * this.h;
          const dist = Math.hypot(dx, dy);
          if (dist < 155) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x * this.w, pts[i].y * this.h);
            ctx.lineTo(pts[j].x * this.w, pts[j].y * this.h);
            ctx.strokeStyle = this.hexAlpha(pal.c1, (1 - dist / 155) * 0.24);
            ctx.stroke();
          }
        }
      }
    }

    drawKineticHexagons(ctx, t, pal) {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const cx = ((i + 0.5) / count) * this.w + Math.sin(t * 0.7 + i) * 26;
        const cy = this.h * (0.25 + ((i * 37) % 55) / 100) + Math.cos(t * 0.6 + i) * 18;
        const size = 22 + (i % 3) * 12;
        const rot = t * 0.35 * (i % 2 === 0 ? 1 : -1) + i;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        for (let s = 0; s < 6; s++) {
          const a = (Math.PI / 3) * s;
          const x = Math.cos(a) * size;
          const y = Math.sin(a) * size;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = this.hexAlpha(i % 2 === 0 ? pal.c1 : pal.c2, 0.22);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawSubtleGridAndWaves(ctx, t, pal) {
      ctx.beginPath();
      for (let x = 0; x <= this.w; x += 12) {
        const y = this.h * 0.85 + Math.sin(x * 0.007 + t * 1.4) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = this.hexAlpha(pal.c1, 0.22);
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    hexAlpha(hex, alpha) {
      const h = hex.replace("#", "");
      const r = parseInt(h.substring(0, 2), 16);
      const g = parseInt(h.substring(2, 4), 16);
      const b = parseInt(h.substring(4, 6), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
  }

  return { StageEngine };
})();

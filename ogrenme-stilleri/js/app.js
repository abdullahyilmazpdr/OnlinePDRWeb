/* ==========================================================================
   Öğrenme Stilleri Keşif Stüdyosu — Ana Uygulama Denetleyicisi
   Akış:
     1) Karşılama & Animasyonlu Öğretmen Giriş Sunumu (5 Sahne)
     2) Etkileşimli 60 Maddelik Öğrenme Stilleri Testi (6 Adım × 10 Madde)
     3) Kişiselleştirilmiş Animasyonlu Sonuç Anlatımı (4 Sahne) + Detaylı Rapor & PDF
   ========================================================================== */

(function () {
  "use strict";

  const PAGE_SIZE = 10;
  const TOTAL_PAGES = Math.ceil(AppData.QUESTIONS.length / PAGE_SIZE);

  const state = {
    view: "welcome", // "welcome" | "stage" | "test" | "results"
    stageMode: "intro", // "intro" | "result"
    scenes: AppData.INTRO_SCENES,
    sceneIndex: 0,
    autoAdvance: true,
    isPlaying: false,

    // Öğrenci bilgileri & yanıtlar
    studentFirstName: "",
    studentLastName: "",
    studentClass: "",
    selectedIds: new Set(),
    testPage: 0,
    evaluation: null,

    // Medya Stüdyosu durumları
    persona: "male",
    notebookAudioUrl: null
  };

  let avatar = null;
  let stage = null;
  let audio = null;
  let autoNextTimer = null;

  // DOM yardımcısı
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  function init() {
    avatar = new TeacherAvatar.AvatarController($("#avatarMount"));
    stage = new CinemaStage.StageEngine($("#stageCanvas"), $("#stageVideo"), $("#slideContent"));
    audio = new AudioStudio.StudioAudio();

    // Tarayıcıdaki gerçek Türkçe okuyucu sesinin cinsiyetine göre avatarı otomatik eşitle
    audio.onVoiceGenderResolved = detectedGender => {
      syncPersonaUI(detectedGender);
    };
    if (audio.resolvedGender) {
      syncPersonaUI(audio.resolvedGender);
    }

    populateClassSelect();
    bindEvents();
    showView("welcome");

    // Arka plan sahnesini ilk temayla başlat
    stage.setTheme("welcome");
  }

  function syncPersonaUI(gender) {
    const target = gender === "female" ? "female" : "male";
    if (state.persona !== target) {
      state.persona = target;
      if (avatar) avatar.setPersona(target);
    }
    const radio = document.querySelector(`input[name='personaChoice'][value='${target}']`);
    if (radio) radio.checked = true;
  }

  function populateClassSelect() {
    const selects = [$("#welcomeClass"), $("#testClass")];
    selects.forEach(sel => {
      if (!sel) return;
      sel.innerHTML = `<option value="">Sınıfınızı seçiniz (İsteğe bağlı)</option>`;
      AppData.CLASSES.forEach(cls => {
        const opt = document.createElement("option");
        opt.value = cls;
        opt.textContent = cls;
        sel.appendChild(opt);
      });
    });
  }

  function bindEvents() {
    // Karşılama ekranı başlatma
    $("#btnStartIntro").addEventListener("click", () => {
      syncStudentFromWelcome();
      audio.loadVoices();
      audio.startMusic();
      const introScenes = AppData.buildIntroScenes(
        state.studentFirstName,
        state.studentLastName,
        state.studentClass,
        state.persona
      );
      startStagePresentation("intro", introScenes, 0);
    });

    $("#btnSkipToTest").addEventListener("click", () => {
      syncStudentFromWelcome();
      openTestView();
    });

    // Üst bar kontrolleri
    $("#btnToggleVoice").addEventListener("click", () => {
      const next = !audio.voiceEnabled;
      audio.setVoiceEnabled(next);
      updateMediaButtons();
      if (state.view === "stage" && next) {
        playCurrentScene();
      }
    });

    $("#btnToggleMusic").addEventListener("click", () => {
      audio.setMusicEnabled(!audio.musicEnabled);
      updateMediaButtons();
    });

    $("#btnOpenStudio").addEventListener("click", () => openModal("#studioModal"));
    $("#btnCloseStudio").addEventListener("click", () => closeModal("#studioModal"));
    $("#studioModal").addEventListener("click", e => {
      if (e.target.id === "studioModal") closeModal("#studioModal");
    });

    // Sahne (Sunum) kontrolleri
    $("#btnPrevScene").addEventListener("click", () => goToScene(state.sceneIndex - 1));
    $("#btnNextScene").addEventListener("click", () => {
      if (state.sceneIndex < state.scenes.length - 1) {
        goToScene(state.sceneIndex + 1);
      } else {
        handleStageFinished();
      }
    });
    $("#btnReplayScene").addEventListener("click", () => playCurrentScene());
    $("#btnPauseResume").addEventListener("click", () => {
      if (state.isPlaying) {
        stopNarration();
      } else {
        playCurrentScene();
      }
    });
    $("#btnStageAction").addEventListener("click", () => handleStageFinished());
    $("#speedSelect").addEventListener("change", e => {
      audio.setSpeechRate(parseFloat(e.target.value));
      if (state.isPlaying) playCurrentScene();
    });

    // Test navigasyonu
    $("#btnBackToIntro").addEventListener("click", () => {
      const introScenes = AppData.buildIntroScenes(
        state.studentFirstName,
        state.studentLastName,
        state.studentClass,
        state.persona
      );
      startStagePresentation("intro", introScenes, 0);
    });
    $("#btnTestPrev").addEventListener("click", () => {
      if (state.testPage > 0) {
        state.testPage--;
        renderTestPage();
        scrollToTop();
      }
    });
    $("#btnTestNext").addEventListener("click", () => {
      if (state.testPage < TOTAL_PAGES - 1) {
        state.testPage++;
        renderTestPage();
        scrollToTop();
      } else {
        submitTest();
      }
    });
    $("#btnTestSubmitTop").addEventListener("click", () => submitTest());

    $("#testFirstName").addEventListener("input", e => {
      state.studentFirstName = e.target.value;
    });
    $("#testLastName").addEventListener("input", e => {
      state.studentLastName = e.target.value;
    });
    $("#testClass").addEventListener("change", e => {
      state.studentClass = e.target.value;
    });

    // Sonuç sayfası butonları
    $("#btnReplayResultStage").addEventListener("click", () => {
      if (!state.evaluation) return;
      const scenes = AppData.buildResultScenes(
        state.studentFirstName,
        state.studentLastName,
        state.studentClass,
        state.evaluation
      );
      startStagePresentation("result", scenes, 0);
    });
    $("#btnPrintReport").addEventListener("click", () => window.print());
    $("#btnRetakeTest").addEventListener("click", () => {
      state.selectedIds.clear();
      state.testPage = 0;
      openTestView();
    });
    $("#btnCopyPrompt").addEventListener("click", () => {
      const promptText = $("#notebookPromptBox").textContent;
      navigator.clipboard?.writeText(promptText).then(() => {
        showToast("NotebookLM çalışma promptu kopyalandı!");
      }).catch(() => {
        showToast("Metni seçip Ctrl+C ile kopyalayabilirsiniz.");
      });
    });

    // Medya Stüdyosu (Vids, Flow, Suno, NotebookLM + Öğretmen Seçimi + Demo Profilleri)
    $$("input[name='personaChoice']").forEach(radio => {
      radio.addEventListener("change", e => {
        const chosen = e.target.value;
        state.persona = chosen;
        avatar.setPersona(chosen);
        audio.setPersona(chosen, true);
        // Eğer tarayıcıda seçilen cinsiyette Türkçe ses yoksa avatar gerçek okuyucu sesine eşitlenir
        const finalPersona = state.persona;
        showToast(
          finalPersona === "male"
            ? "Abdullah Öğretmen (Erkek) aktif."
            : "Ayşegül Öğretmen (Kadın) aktif."
        );
      });
    });

    $("#musicVolRange").addEventListener("input", e => {
      audio.setMusicVolume(parseFloat(e.target.value));
    });

    bindMediaFileInput("#fileVideoIntro", url => {
      stage.setCustomVideo("intro", url);
      showToast("Giriş arka plan videosu (Flow/Vids) yüklendi!");
    });
    bindMediaFileInput("#fileVideoVisual", url => {
      stage.setCustomVideo("visual", url);
      showToast("Görsel stil videosu yüklendi!");
    });
    bindMediaFileInput("#fileVideoAuditory", url => {
      stage.setCustomVideo("auditory", url);
      showToast("İşitsel stil videosu yüklendi!");
    });
    bindMediaFileInput("#fileVideoKinesthetic", url => {
      stage.setCustomVideo("kinesthetic", url);
      showToast("Dokunsal stil videosu yüklendi!");
    });
    bindMediaFileInput("#fileMusicSuno", url => {
      audio.setCustomMusic(url);
      showToast("Suno arka plan müziği aktif edildi!");
    });
    bindMediaFileInput("#fileAudioNotebook", url => {
      state.notebookAudioUrl = url;
      const playerWrap = $("#notebookAudioWrap");
      const player = $("#notebookAudioPlayer");
      if (player && playerWrap) {
        player.src = url;
        playerWrap.classList.remove("hidden");
      }
      showToast("NotebookLM Sesli Özeti sonuç ekranına eklendi!");
    });

    // Sunum Demo Profilleri (Sınıfta / Hocaya tek tıkla sunum yapabilmek için)
    $$("[data-demo-profile]").forEach(btn => {
      btn.addEventListener("click", () => {
        const type = btn.getAttribute("data-demo-profile");
        applyDemoProfile(type);
        closeModal("#studioModal");
      });
    });
  }

  function bindMediaFileInput(selector, onLoaded) {
    const el = $(selector);
    if (!el) return;
    el.addEventListener("change", e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      onLoaded(url, file.name);
      const status = el.parentElement.querySelector(".upload-file-name");
      if (status) status.textContent = "✓ " + file.name;
    });
  }

  function syncStudentFromWelcome() {
    state.studentFirstName = ($("#welcomeFirstName").value || "").trim();
    state.studentLastName = ($("#welcomeLastName").value || "").trim();
    state.studentClass = $("#welcomeClass").value || "";
    $("#testFirstName").value = state.studentFirstName;
    $("#testLastName").value = state.studentLastName;
    $("#testClass").value = state.studentClass;
  }

  function showView(viewName) {
    state.view = viewName;
    ["welcome", "stage", "test", "results"].forEach(v => {
      const el = $(`#view-${v}`);
      if (el) el.classList.toggle("active", v === viewName);
    });

    // Üst adım göstergesini güncelle
    const stepMap = { welcome: 1, stage: state.stageMode === "intro" ? 1 : 3, test: 2, results: 3 };
    const currentStep = stepMap[viewName] || 1;
    $$(".top-step").forEach(el => {
      const s = Number(el.dataset.step);
      el.classList.toggle("is-active", s === currentStep);
      el.classList.toggle("is-done", s < currentStep);
    });

    if (viewName !== "stage") {
      stopNarration();
    }
    if (viewName === "stage") {
      setTimeout(() => stage.resize(), 60);
    }
    updateMediaButtons();
  }

  function updateMediaButtons() {
    const vBtn = $("#btnToggleVoice");
    const mBtn = $("#btnToggleMusic");
    if (vBtn) {
      vBtn.classList.toggle("is-muted", !audio.voiceEnabled);
      vBtn.querySelector(".btn-lbl").textContent = audio.voiceEnabled ? "Seslendirme Açık" : "Seslendirme Kapalı";
    }
    if (mBtn) {
      mBtn.classList.toggle("is-muted", !audio.musicEnabled);
      mBtn.querySelector(".btn-lbl").textContent = audio.musicEnabled ? "Müzik Açık" : "Müzik Kapalı";
    }
  }

  // ---------- Sahne (Animasyonlu Öğretmen Sunumu) ----------
  function startStagePresentation(mode, scenes, startIdx = 0) {
    state.stageMode = mode;
    state.scenes = scenes;
    state.sceneIndex = startIdx;
    showView("stage");

    const actionBtn = $("#btnStageAction");
    if (mode === "intro") {
      actionBtn.textContent = "Teste Başla →";
    } else {
      actionBtn.textContent = "Detaylı Sonuç Karnemi Gör →";
    }
    actionBtn.classList.remove("is-cta-pulse");

    renderSceneDots();
    goToScene(startIdx);
  }

  function renderSceneDots() {
    const wrap = $("#sceneDots");
    if (!wrap) return;
    wrap.innerHTML = state.scenes
      .map(
        (s, idx) =>
          `<button type="button" class="scene-dot ${idx === state.sceneIndex ? "is-active" : ""}" data-idx="${idx}" title="${s.title}"></button>`
      )
      .join("");
    wrap.querySelectorAll(".scene-dot").forEach(dot => {
      dot.addEventListener("click", () => goToScene(Number(dot.dataset.idx)));
    });
  }

  function goToScene(idx) {
    if (idx < 0 || idx >= state.scenes.length) return;
    clearTimeout(autoNextTimer);
    state.sceneIndex = idx;
    const scene = state.scenes[idx];

    // Noktaları güncelle
    $$("#sceneDots .scene-dot").forEach((d, i) => {
      d.classList.toggle("is-active", i === idx);
      d.classList.toggle("is-visited", i < idx);
    });

    const isLastScene = idx === state.scenes.length - 1;
    $("#btnPrevScene").disabled = idx === 0;
    $("#btnNextScene").classList.toggle("hidden", isLastScene);
    $("#btnNextScene").textContent = "Sonraki Sahne →";

    // Sahne ve avatarı güncelle
    stage.renderSlide(scene);
    avatar.setGesture(scene.gesture);
    avatar.setExpression(scene.expression);

    const actionBtn = $("#btnStageAction");
    if (actionBtn) {
      actionBtn.classList.toggle("is-cta-pulse", !!scene.isFinalCta);
    }

    playCurrentScene();
  }

  function playCurrentScene() {
    clearTimeout(autoNextTimer);
    const scene = state.scenes[state.sceneIndex];
    if (!scene) return;

    const subtitleEl = $("#subtitleText");
    subtitleEl.textContent = scene.narration;

    state.isPlaying = true;
    updatePlayPauseBtn();

    audio.speak(scene.narration, {
      onStart: () => {
        avatar.startSpeaking();
        stage.setSpeaking(true);
        stage.highlightPillar(null);
        stage.highlightPyramidRows(null);
      },
      onSentence: (sentence, idx) => {
        subtitleEl.textContent = sentence;
        subtitleEl.classList.remove("sub-pop");
        void subtitleEl.offsetWidth;
        subtitleEl.classList.add("sub-pop");

        // Öğrenme stilleri sahnesinde o an anlatılan kartı vurgula
        if (Array.isArray(scene.pillarHighlightMap)) {
          const code = scene.pillarHighlightMap[idx] || null;
          stage.highlightPillar(code);
        }

        // Öğrenme piramidi sahnesinde o an anlatılan oran satırlarını vurgula
        if (Array.isArray(scene.pyramidHighlightMap)) {
          const rows = scene.pyramidHighlightMap[idx] || null;
          stage.highlightPyramidRows(rows);
        }
      },
      onWord: () => {
        avatar.pulseWord();
      },
      onEnd: () => {
        state.isPlaying = false;
        avatar.stopSpeaking();
        stage.setSpeaking(false);
        stage.highlightPillar(null);
        stage.highlightPyramidRows(null);
        updatePlayPauseBtn();

        // Sonraki sahneye nazik otomatik geçiş
        if (state.autoAdvance && state.view === "stage") {
          if (state.sceneIndex < state.scenes.length - 1) {
            autoNextTimer = setTimeout(() => {
              if (state.view === "stage") {
                goToScene(state.sceneIndex + 1);
              }
            }, 1300);
          }
        }
      }
    });
  }

  function stopNarration() {
    clearTimeout(autoNextTimer);
    state.isPlaying = false;
    audio.stopSpeech();
    avatar.stopSpeaking();
    stage.setSpeaking(false);
    updatePlayPauseBtn();
  }

  function updatePlayPauseBtn() {
    const btn = $("#btnPauseResume");
    if (!btn) return;
    btn.textContent = state.isPlaying ? "⏸ Duraklat" : "▶ Oynat";
  }

  function handleStageFinished() {
    stopNarration();
    if (state.stageMode === "intro") {
      openTestView();
    } else {
      showResultsDashboard();
    }
  }

  // ---------- Etkileşimli 60 Maddelik Test ----------
  function openTestView() {
    $("#testFirstName").value = state.studentFirstName;
    $("#testLastName").value = state.studentLastName;
    $("#testClass").value = state.studentClass;
    showView("test");
    renderTestPage();
    scrollToTop();
  }

  function renderTestPage() {
    const start = state.testPage * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, AppData.QUESTIONS.length);
    const items = AppData.QUESTIONS.slice(start, end);

    const grid = $("#questionsGrid");
    grid.innerHTML = items
      .map(q => {
        const checked = state.selectedIds.has(q.id);
        return `
          <label class="q-card ${checked ? "is-checked" : ""}" data-qid="${q.id}">
            <input type="checkbox" ${checked ? "checked" : ""} />
            <span class="q-num">${String(q.id).padStart(2, "0")}</span>
            <span class="q-text">${q.text}</span>
            <span class="q-check" aria-hidden="true">✓</span>
          </label>
        `;
      })
      .join("");

    grid.querySelectorAll(".q-card").forEach(card => {
      const qid = Number(card.dataset.qid);
      const cb = card.querySelector("input");
      cb.addEventListener("change", () => {
        if (cb.checked) {
          state.selectedIds.add(qid);
          card.classList.add("is-checked");
        } else {
          state.selectedIds.delete(qid);
          card.classList.remove("is-checked");
        }
        updateTestProgress();
      });
    });

    // Sayfa adımı göstergeleri
    const stepDots = $("#testPageSteps");
    stepDots.innerHTML = Array.from({ length: TOTAL_PAGES }, (_, i) => {
      const pStart = i * PAGE_SIZE + 1;
      const pEnd = Math.min((i + 1) * PAGE_SIZE, AppData.QUESTIONS.length);
      return `<button type="button" class="page-pill ${i === state.testPage ? "is-current" : ""}" data-page="${i}">${pStart}-${pEnd}</button>`;
    }).join("");

    stepDots.querySelectorAll(".page-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        state.testPage = Number(pill.dataset.page);
        renderTestPage();
        scrollToTop();
      });
    });

    $("#testPageLabel").textContent = `Bölüm ${state.testPage + 1} / ${TOTAL_PAGES} (Sorular ${start + 1}–${end})`;
    $("#btnTestPrev").disabled = state.testPage === 0;
    $("#btnTestNext").textContent =
      state.testPage === TOTAL_PAGES - 1 ? "Testi Tamamla ve Sonucu Dinle ✨" : "Sonraki 10 Soru →";

    updateTestProgress();
  }

  function updateTestProgress() {
    const pct = Math.round(((state.testPage + 1) / TOTAL_PAGES) * 100);
    $("#testProgressBar").style.width = pct + "%";
    $("#selectedCountBadge").textContent = `${state.selectedIds.size} / 60 işaretlendi`;
  }

  function submitTest() {
    state.studentFirstName = ($("#testFirstName").value || "").trim();
    state.studentLastName = ($("#testLastName").value || "").trim();
    state.studentClass = $("#testClass").value || "";

    if (state.selectedIds.size === 0) {
      showToast("Henüz hiçbir madde işaretlemediniz. Size uyan en az birkaç ifade seçmeniz önerilir!");
      return;
    }

    state.evaluation = AppData.evaluateAnswers(state.selectedIds);
    const resultScenes = AppData.buildResultScenes(
      state.studentFirstName,
      state.studentLastName,
      state.studentClass,
      state.evaluation
    );
    renderResultsContent();
    audio.startMusic();
    startStagePresentation("result", resultScenes, 0);
  }

  // ---------- Detaylı Sonuç Karnesi & Grafikler ----------
  function showResultsDashboard() {
    renderResultsContent();
    showView("results");
    scrollToTop();
  }

  function renderResultsContent() {
    const ev = state.evaluation;
    if (!ev) return;

    const dom = ev.dominantStyle;
    const today = new Date().toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    const fullName = [state.studentFirstName, state.studentLastName].filter(Boolean).join(" ").trim();
    const displayName = fullName || "Değerli Öğrenci";
    $("#resStudentMeta").textContent =
      `${displayName}${state.studentClass ? " • " + state.studentClass : ""} • ${today}`;
    $("#resDominantTitle").textContent = dom.name;
    $("#resDominantTagline").textContent = dom.tagline;

    const heroEl = $("#resultHeroCard");
    heroEl.style.setProperty("--dom-color", dom.color);
    heroEl.style.setProperty("--dom-accent", dom.accent);

    // Eşitlik notu varsa göster
    const tieBanner = $("#resTieBanner");
    if (ev.isTie) {
      const names = ev.topGroups.map(c => AppData.STYLES[c].name).join(" ve ");
      tieBanner.textContent = `Not: En yüksek puanınız birden fazla alanda eşit çıktı (${names}). Her iki alandaki yöntemleri birlikte kullanmanız harika sonuç verir!`;
      tieBanner.classList.remove("hidden");
    } else {
      tieBanner.classList.add("hidden");
    }

    // 3 Kategori Puan Kartları
    $("#resScoreCards").innerHTML = ev.ranked
      .map(
        (item, idx) => `
      <div class="res-score-card ${idx === 0 ? "is-top" : ""}" style="--sc-color:${item.style.color}">
        <div class="res-sc-head">
          <span class="res-sc-cat">${item.style.categoryName}</span>
          ${idx === 0 ? `<span class="res-sc-winner">Baskın Stil</span>` : ""}
        </div>
        <h4>${item.style.name}</h4>
        <div class="res-sc-num">${item.score} <small>/ 200 puan</small></div>
        <div class="res-sc-bar">
          <div class="res-sc-fill" style="width:${Math.max(4, item.percentOfMax)}%"></div>
        </div>
        <div class="res-sc-foot">${item.count} / 20 madde işaretlendi • Dağılım payı %${item.sharePercent}</div>
      </div>`
      )
      .join("");

    // SVG Üçgen / Radar Profil Grafiği
    $("#resRadarMount").innerHTML = buildTriangleChartSVG(ev.scores);

    // Özellikler ve Öneriler
    $("#resTraitsList").innerHTML = dom.traits.map(t => `<li>${t}</li>`).join("");
    $("#resTipsList").innerHTML = dom.tips.map(t => `<li>${t}</li>`).join("");

    // Öğrenme Piramidi (UNUTMA)
    $("#resPyramidList").innerHTML = AppData.RETENTION_DATA.map(
      r => `
      <div class="res-pyr-row">
        <div class="res-pyr-label">
          <strong>${r.label}</strong>
          <span>${r.note}</span>
        </div>
        <div class="res-pyr-track">
          <div class="res-pyr-fill" style="width:${r.percent}%; background:${r.color}"></div>
        </div>
        <div class="res-pyr-val" style="color:${r.color}">%${r.percent}</div>
      </div>`
    ).join("");

    // NotebookLM kişisel çalışma promptu
    $("#notebookPromptBox").textContent = dom.notebookLMPrompt;
  }

  function buildTriangleChartSVG(scores) {
    const cx = 160, cy = 152, R = 104;
    const angles = [
      { key: "A", label: "Görsel (A)", angle: -Math.PI / 2, color: "#38bdf8" },
      { key: "B", label: "İşitsel (B)", angle: Math.PI / 6, color: "#a855f7" },
      { key: "C", label: "Dokunsal (C)", angle: (5 * Math.PI) / 6, color: "#f59e0b" }
    ];

    const pointAt = (angle, ratio) => [
      (cx + Math.cos(angle) * R * ratio).toFixed(1),
      (cy + Math.sin(angle) * R * ratio).toFixed(1)
    ];

    const rings = [0.25, 0.5, 0.75, 1].map(r => {
      const pts = angles.map(a => pointAt(a.angle, r).join(",")).join(" ");
      return `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>`;
    });

    const axes = angles.map(a => {
      const [x, y] = pointAt(a.angle, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(148,163,184,0.25)" stroke-width="1"/>`;
    });

    const dataPts = angles.map(a => {
      const ratio = Math.max(0.12, Math.min(1, scores[a.key] / 200));
      return pointAt(a.angle, ratio);
    });

    const dots = dataPts.map((pt, i) =>
      `<circle cx="${pt[0]}" cy="${pt[1]}" r="5.5" fill="${angles[i].color}" stroke="#ffffff" stroke-width="2"/>`
    );

    const labels = angles.map(a => {
      const [x, y] = pointAt(a.angle, 1.24);
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="#cbd5e1" font-size="12" font-weight="600">${a.label} (${scores[a.key]})</text>`;
    });

    return `
      <svg viewBox="0 0 320 278" class="radar-svg" role="img" aria-label="Öğrenme Stilleri Üçgen Profil Grafiği">
        <defs>
          <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
            <stop offset="50%" stop-color="#a855f7" stop-opacity="0.40"/>
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.45"/>
          </linearGradient>
        </defs>
        ${rings.join("")}
        ${axes.join("")}
        <polygon points="${dataPts.map(p => p.join(",")).join(" ")}" fill="url(#radarFill)" stroke="#38bdf8" stroke-width="2.5"/>
        ${dots.join("")}
        ${labels.join("")}
      </svg>
    `;
  }

  // ---------- Sunum İçin Tek Tıkla Demo Profilleri ----------
  function applyDemoProfile(profile) {
    state.selectedIds.clear();
    const presets = {
      visual: {
        firstName: "Zeynep",
        lastName: "YILMAZ",
        cls: "10-B",
        ids: [2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 15, 16, 17, 18, 20, 24, 27, 42, 44, 52]
      },
      auditory: {
        firstName: "Kerem",
        lastName: "DEMİR",
        cls: "11-A",
        ids: [8, 16, 21, 22, 24, 27, 28, 29, 31, 33, 34, 36, 37, 39, 40, 42, 45, 52]
      },
      kinesthetic: {
        firstName: "Ece",
        lastName: "KAYA",
        cls: "9-C",
        ids: [5, 9, 24, 27, 41, 42, 43, 44, 45, 47, 49, 50, 52, 53, 54, 55, 56, 58, 59]
      }
    };

    const p = presets[profile] || presets.visual;
    state.studentFirstName = p.firstName;
    state.studentLastName = p.lastName;
    state.studentClass = p.cls;
    p.ids.forEach(id => state.selectedIds.add(id));

    $("#testFirstName").value = p.firstName;
    $("#testLastName").value = p.lastName;
    $("#testClass").value = p.cls;
    $("#welcomeFirstName").value = p.firstName;
    $("#welcomeLastName").value = p.lastName;
    $("#welcomeClass").value = p.cls;

    state.evaluation = AppData.evaluateAnswers(state.selectedIds);
    const resultScenes = AppData.buildResultScenes(p.firstName, p.lastName, p.cls, state.evaluation);
    renderResultsContent();
    audio.startMusic();
    startStagePresentation("result", resultScenes, 0);
    showToast(`Demo profili yüklendi: ${p.firstName} ${p.lastName} (${state.evaluation.dominantStyle.shortName})`);
  }

  // ---------- Yardımcılar ----------
  function openModal(sel) {
    const el = $(sel);
    if (el) el.classList.add("is-open");
  }

  function closeModal(sel) {
    const el = $(sel);
    if (el) el.classList.remove("is-open");
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = $("#toastBox");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-show"), 3200);
  }

  document.addEventListener("DOMContentLoaded", init);
})();

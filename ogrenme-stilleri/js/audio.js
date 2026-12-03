/* ==========================================================================
   Seslendirme (Türkçe TTS) ve Arka Plan Müziği (Web Audio / Suno MP3) Motoru
   ========================================================================== */

window.AudioStudio = (function () {
  "use strict";

  class StudioAudio {
    constructor() {
      this.voiceEnabled = true;
      this.musicEnabled = true;
      this.speechRate = 1.02;
      this.musicVolume = 0.22;
      this.selectedVoice = null;
      this.voices = [];
      this.persona = "male";

      // TTS queue state
      this.queue = [];
      this.speaking = false;
      this.paused = false;
      this.runId = 0;
      this.fallbackTimer = null;

      // Ambient synth state
      this.ctx = null;
      this.masterGain = null;
      this.synthTimer = null;
      this.chordIndex = 0;
      this.isDucked = false;

      // Custom Suno music audio element
      this.customMusicEl = null;
      this.customMusicUrl = null;

      // Callbacks
      this.onStart = null;
      this.onWord = null;
      this.onEnd = null;
      this.onSentence = null;
      this.onVoiceGenderResolved = null;
      this.isMobile =
        typeof navigator !== "undefined" &&
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "");
      // Mobil cihazlarda (Android/iOS) varsayılan sistem Türkçe sesi kadın sesidir
      this.resolvedGender = this.isMobile ? "female" : "male";
      this.persona = this.resolvedGender;
      this.userLockedPersona = false;

      this.loadVoices();
      if (typeof window.speechSynthesis !== "undefined") {
        window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
      }
    }

    loadVoices() {
      if (typeof window.speechSynthesis === "undefined") return;
      this.voices = window.speechSynthesis.getVoices() || [];
      this.pickBestTurkishVoice();
    }

    setPersona(persona, isManual = false) {
      this.persona = persona === "female" ? "female" : "male";
      if (isManual) this.userLockedPersona = true;
      this.pickBestTurkishVoice();
    }

    detectVoiceGender(voice) {
      if (!voice) return this.isMobile ? "female" : null;
      const n = (voice.name || "").toLowerCase();
      const uri = (voice.voiceURI || "").toLowerCase();
      const combined = `${n} ${uri}`;

      const maleHints = [
        "ahmet", "tolga", "mehmet", "murat", "cem", "kerem", "erkek", " male", "(male)", "_male", "-male",
        "tr-tr-x-mfm", "tr-tr-x-cfs",
        "tr-tr-standard-b", "tr-tr-standard-e", "tr-tr-wavenet-b", "tr-tr-wavenet-e"
      ];
      if (maleHints.some(h => combined.includes(h))) return "male";

      // Android (Türkçe (Türkiye), tr-tr-x-ama, tr-tr-x-tmc, Samsung TTS), iOS (Yelda),
      // Chrome (Google Türkçe) ve Edge (Emel) dahil diğer tüm Türkçe sistem sesleri kadın sesidir.
      if ((voice.lang || "").toLowerCase().startsWith("tr") || combined.includes("türk") || combined.includes("turk")) {
        return "female";
      }
      return this.isMobile ? "female" : null;
    }

    pickBestTurkishVoice() {
      const trVoices = this.voices.filter(v =>
        (v.lang || "").toLowerCase().startsWith("tr")
      );
      if (trVoices.length === 0) {
        this.selectedVoice = null;
        if (this.isMobile && !this.userLockedPersona) {
          this.resolvedGender = "female";
          this.persona = "female";
          if (typeof this.onVoiceGenderResolved === "function") {
            this.onVoiceGenderResolved("female", "Mobil Varsayılan Türkçe Ses");
          }
        }
        return;
      }

      const targetGender = this.persona;
      const matchesGender = v => this.detectVoiceGender(v) === targetGender;

      // 1) Natural / Online + istenen cinsiyet
      let match = trVoices.find(v => {
        const n = v.name.toLowerCase();
        return (n.includes("natural") || n.includes("online")) && matchesGender(v);
      });
      // 2) İstenen cinsiyetle eşleşen herhangi bir Türkçe ses
      if (!match) {
        match = trVoices.find(matchesGender);
      }
      // 3) Yoksa en doğal Türkçe ses (ör. Chrome/Android/iOS kadın sesi)
      if (!match) {
        match = trVoices.find(v => {
          const n = v.name.toLowerCase();
          return n.includes("natural") || n.includes("online") || n.includes("google");
        });
      }
      this.selectedVoice = match || trVoices[0];

      // Gerçek okuyucu sesinin cinsiyetini algıla ve avatarla kesin eşitle
      const detected = this.detectVoiceGender(this.selectedVoice);
      if (detected) {
        this.resolvedGender = detected;
        // Seçili gerçek sesin cinsiyeti neyse avatar her zaman o cinsiyette olur
        this.persona = detected;
        if (typeof this.onVoiceGenderResolved === "function") {
          this.onVoiceGenderResolved(detected, this.selectedVoice.name);
        }
      }
    }

    getTurkishVoices() {
      return this.voices.filter(v => (v.lang || "").toLowerCase().startsWith("tr"));
    }

    // ---------- Arka Plan Müziği (Yerleşik Sakin Akorlar veya Suno MP3) ----------
    setCustomMusic(url) {
      if (this.customMusicEl) {
        this.customMusicEl.pause();
        this.customMusicEl = null;
      }
      this.customMusicUrl = url || null;
      if (this.customMusicUrl) {
        this.stopSynth();
        const audio = new Audio(this.customMusicUrl);
        audio.loop = true;
        audio.volume = this.musicEnabled ? this.getEffectiveMusicVol() : 0;
        this.customMusicEl = audio;
        if (this.musicEnabled) {
          audio.play().catch(() => {});
        }
      } else if (this.musicEnabled) {
        this.startSynth();
      }
    }

    startMusic() {
      if (!this.musicEnabled) return;
      if (this.customMusicEl) {
        this.customMusicEl.volume = this.getEffectiveMusicVol();
        this.customMusicEl.play().catch(() => {});
        return;
      }
      this.startSynth();
    }

    stopMusic() {
      if (this.customMusicEl) {
        this.customMusicEl.pause();
      }
      this.stopSynth();
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = !!enabled;
      if (this.musicEnabled) {
        this.startMusic();
      } else {
        this.stopMusic();
      }
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, Number(val) || 0));
      this.applyMusicVolume();
    }

    getEffectiveMusicVol() {
      return this.isDucked ? this.musicVolume * 0.42 : this.musicVolume;
    }

    duckMusic(duck) {
      this.isDucked = !!duck;
      this.applyMusicVolume();
    }

    applyMusicVolume() {
      const target = this.musicEnabled ? this.getEffectiveMusicVol() : 0;
      if (this.customMusicEl) {
        this.customMusicEl.volume = target;
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(target * 0.35, this.ctx.currentTime, 0.35);
      }
    }

    startSynth() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.0001;

          // Sıcak, yumuşak dinlendirici ana filtre (sert tizleri keser)
          this.warmFilter = this.ctx.createBiquadFilter();
          this.warmFilter.type = "lowpass";
          this.warmFilter.frequency.value = 640;
          this.warmFilter.Q.value = 0.6;

          this.warmFilter.connect(this.masterGain);
          this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        this.applyMusicVolume();

        if (this.synthTimer) return;

        // Dinlendirici, huzurlu ambient fon müziği (Re Majör / Si Minör pentatonik sıcak pad + yumuşak piyano damlaları)
        const progressions = [
          { pad: [146.83, 220.00, 277.18, 329.63], melody: [587.33, 440.00, 369.99] }, // Dmaj9
          { pad: [123.47, 185.00, 246.94, 293.66], melody: [493.88, 369.99, 329.63] }, // Bm9
          { pad: [196.00, 246.94, 293.66, 369.99], melody: [587.33, 493.88, 369.99] }, // Gmaj7
          { pad: [110.00, 164.81, 220.00, 293.66], melody: [440.00, 329.63, 293.66] }  // Asus4
        ];

        const playAmbientBar = () => {
          if (!this.musicEnabled || !this.ctx || !this.warmFilter) return;
          const now = this.ctx.currentTime;
          const bar = progressions[this.chordIndex % progressions.length];
          this.chordIndex++;

          // 1) Yavaş nefes alan sıcak ambient pad
          bar.pad.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now);
            // Çok hafif koro sıcaklığı
            osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 3.5, now);

            const peak = 0.14 / bar.pad.length;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(peak, now + 2.4);
            gain.gain.setValueAtTime(peak * 0.92, now + 4.4);
            gain.gain.exponentialRampToValueAtTime(0.0006, now + 7.2);

            osc.connect(gain);
            gain.connect(this.warmFilter);

            osc.start(now);
            osc.stop(now + 7.4);
          });

          // 2) Yumuşak "felt piano" huzurlu melodi notaları
          bar.melody.forEach((noteFreq, idx) => {
            const start = now + 0.9 + idx * 1.95;
            const osc = this.ctx.createOscillator();
            const noteFilter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            osc.type = "triangle";
            osc.frequency.setValueAtTime(noteFreq, start);

            noteFilter.type = "lowpass";
            noteFilter.frequency.setValueAtTime(780, start);
            noteFilter.frequency.exponentialRampToValueAtTime(340, start + 2.6);

            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.032, start + 0.12);
            gain.gain.exponentialRampToValueAtTime(0.0005, start + 2.8);

            osc.connect(noteFilter);
            noteFilter.connect(gain);
            gain.connect(this.masterGain);

            osc.start(start);
            osc.stop(start + 2.95);
          });
        };

        playAmbientBar();
        this.synthTimer = setInterval(playAmbientBar, 6400);
      } catch (e) {
        // Sessizce geç (tarayıcı izin vermezse)
      }
    }

    stopSynth() {
      if (this.synthTimer) {
        clearInterval(this.synthTimer);
        this.synthTimer = null;
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      }
    }

    // ---------- Türkçe Seslendirme (Cümle Kuyruğu + Güvenli Zamanlayıcı) ----------
    setVoiceEnabled(enabled) {
      this.voiceEnabled = !!enabled;
      if (!this.voiceEnabled && this.speaking) {
        this.stopSpeech();
      }
    }

    setSpeechRate(rate) {
      this.speechRate = Math.max(0.75, Math.min(1.4, Number(rate) || 1.0));
    }

    splitIntoSentences(text) {
      const cleaned = (text || "").replace(/\s+/g, " ").trim();
      if (!cleaned) return [];
      const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
      return parts.map(s => s.trim()).filter(Boolean);
    }

    speak(text, callbacks = {}) {
      this.stopSpeech();
      this.runId++;
      const currentRun = this.runId;
      this.onStart = callbacks.onStart || null;
      this.onWord = callbacks.onWord || null;
      this.onSentence = callbacks.onSentence || null;
      this.onEnd = callbacks.onEnd || null;

      const sentences = this.splitIntoSentences(text);
      if (sentences.length === 0) {
        if (this.onEnd) this.onEnd();
        return;
      }

      this.speaking = true;
      this.paused = false;
      this.duckMusic(true);
      if (this.onStart) this.onStart();

      const hasTTS =
        this.voiceEnabled &&
        typeof window.speechSynthesis !== "undefined" &&
        typeof window.SpeechSynthesisUtterance !== "undefined";

      if (!hasTTS) {
        this.runSilentSubtitlePlayback(sentences, currentRun);
        return;
      }

      this.queue = sentences.slice();
      this.speakNextSentence(currentRun, 0, sentences.length);
    }

    speakNextSentence(currentRun, idx, total) {
      if (currentRun !== this.runId || !this.speaking) return;
      if (idx >= total) {
        this.finishSpeech(currentRun);
        return;
      }

      const sentence = this.queue[idx];
      if (this.onSentence) this.onSentence(sentence, idx, total);

      try {
        const utt = new SpeechSynthesisUtterance(sentence);
        utt.lang = "tr-TR";
        utt.rate = this.speechRate;
        // Seçili gerçek sesin cinsiyetine doğal perde (pitch) ayarı
        utt.pitch = this.resolvedGender === "female" ? 1.02 : 0.96;
        if (this.selectedVoice) {
          utt.voice = this.selectedVoice;
        }

        let finished = false;
        const doneOnce = () => {
          if (finished || currentRun !== this.runId) return;
          finished = true;
          clearTimeout(watchdog);
          this.speakNextSentence(currentRun, idx + 1, total);
        };

        // Güvenlik zaman aşımı (bazı tarayıcılar onend tetiklemeyebilir)
        const estimatedMs = Math.max(2600, Math.min(18000, sentence.length * 95 / this.speechRate + 1800));
        const watchdog = setTimeout(doneOnce, estimatedMs);

        utt.onboundary = () => {
          if (currentRun === this.runId && this.onWord) {
            this.onWord();
          }
        };
        utt.onend = doneOnce;
        utt.onerror = doneOnce;

        window.speechSynthesis.speak(utt);
      } catch (e) {
        this.runSilentSubtitlePlayback(this.queue.slice(idx), currentRun);
      }
    }

    runSilentSubtitlePlayback(sentences, currentRun) {
      let i = 0;
      const step = () => {
        if (currentRun !== this.runId || !this.speaking) return;
        if (i >= sentences.length) {
          this.finishSpeech(currentRun);
          return;
        }
        const s = sentences[i];
        if (this.onSentence) this.onSentence(s, i, sentences.length);
        const ms = Math.max(2400, Math.min(6800, s.length * 52 / this.speechRate));
        i++;
        this.fallbackTimer = setTimeout(step, ms);
      };
      step();
    }

    finishSpeech(currentRun) {
      if (currentRun !== this.runId) return;
      this.speaking = false;
      this.paused = false;
      this.duckMusic(false);
      if (this.onEnd) this.onEnd();
    }

    stopSpeech() {
      this.runId++;
      this.speaking = false;
      this.paused = false;
      this.queue = [];
      if (this.fallbackTimer) {
        clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      try {
        if (typeof window.speechSynthesis !== "undefined") {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
      this.duckMusic(false);
    }
  }

  return { StudioAudio };
})();

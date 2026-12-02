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

    setPersona(persona) {
      this.persona = persona === "female" ? "female" : "male";
      this.pickBestTurkishVoice();
    }

    pickBestTurkishVoice() {
      const trVoices = this.voices.filter(v =>
        (v.lang || "").toLowerCase().startsWith("tr")
      );
      if (trVoices.length === 0) {
        this.selectedVoice = null;
        return;
      }

      const maleHints = ["ahmet", "tolga", "mehmet", "murat", "male", "erkek"];
      const femaleHints = ["emel", "yelda", "seda", "female", "kadın", "google türkçe"];
      const preferred = this.persona === "male" ? maleHints : femaleHints;

      // 1) Natural / Online + persona match
      let match = trVoices.find(v => {
        const n = v.name.toLowerCase();
        return (n.includes("natural") || n.includes("online")) && preferred.some(h => n.includes(h));
      });
      // 2) Persona match
      if (!match) {
        match = trVoices.find(v => preferred.some(h => v.name.toLowerCase().includes(h)));
      }
      // 3) Natural / Online / Google
      if (!match) {
        match = trVoices.find(v => {
          const n = v.name.toLowerCase();
          return n.includes("natural") || n.includes("online") || n.includes("google");
        });
      }
      this.selectedVoice = match || trVoices[0];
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
          this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        this.applyMusicVolume();

        if (this.synthTimer) return;

        // Sıcak, huzurlu akademik lo-fi akor dizisi (Cmaj9 -> Am9 -> Fmaj9 -> G6)
        const chords = [
          [261.63, 329.63, 392.00, 493.88, 587.33],
          [220.00, 261.63, 329.63, 392.00, 493.88],
          [174.61, 220.00, 261.63, 329.63, 392.00],
          [196.00, 246.94, 293.66, 329.63, 392.00]
        ];

        const playChord = () => {
          if (!this.musicEnabled || !this.ctx || !this.masterGain) return;
          const now = this.ctx.currentTime;
          const notes = chords[this.chordIndex % chords.length];
          this.chordIndex++;

          notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            osc.type = idx === 0 ? "sine" : "triangle";
            osc.frequency.setValueAtTime(freq, now);

            filter.type = "lowpass";
            filter.frequency.setValueAtTime(920, now);

            const startOffset = idx * 0.14;
            gain.gain.setValueAtTime(0.0001, now + startOffset);
            gain.gain.linearRampToValueAtTime(0.11 / notes.length, now + startOffset + 0.9);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 4.8);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now + startOffset);
            osc.stop(now + 5.0);
          });
        };

        playChord();
        this.synthTimer = setInterval(playChord, 4400);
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
        utt.pitch = this.persona === "male" ? 0.94 : 1.08;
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

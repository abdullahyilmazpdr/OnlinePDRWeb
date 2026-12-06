/* ============================================================
   BİLSEM Uzay Akademisi — Web Audio SFX & Turkish TTS Engine
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});

  let audioCtx = null;
  let turkishVoice = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function isSfxOn() {
    return App.Storage.getState().settings.sfxEnabled;
  }

  function isVoiceOn() {
    return App.Storage.getState().settings.voiceEnabled;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.14, delay = 0) {
    if (!isSfxOn()) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playClick() {
    playTone(580, 0.07, 'triangle', 0.09);
  }

  function playCorrect() {
    playTone(523.25, 0.14, 'triangle', 0.14, 0);
    playTone(659.25, 0.14, 'triangle', 0.14, 0.09);
    playTone(783.99, 0.22, 'triangle', 0.16, 0.18);
    playTone(1046.5, 0.28, 'sine', 0.14, 0.27);
  }

  function playWrong() {
    playTone(320, 0.18, 'sine', 0.12, 0);
    playTone(255, 0.26, 'sine', 0.12, 0.13);
  }

  function playHint() {
    playTone(698.46, 0.12, 'sine', 0.1, 0);
    playTone(880.0, 0.18, 'sine', 0.1, 0.1);
  }

  function playTick() {
    playTone(880, 0.05, 'sine', 0.06, 0);
  }

  function playMemoryHide() {
    playTone(660, 0.1, 'sine', 0.1, 0);
    playTone(440, 0.16, 'sine', 0.1, 0.08);
  }

  function playCelebration() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.3, 0.44, 0.56];
    notes.forEach((n, idx) => {
      playTone(n, 0.22, 'triangle', 0.15, delays[idx]);
    });
  }

  // --- Turkish Voiceover via Web Speech API ---
  function loadVoices() {
    if (!('speechSynthesis' in global)) return;
    const voices = global.speechSynthesis.getVoices();
    if (!voices || !voices.length) return;
    turkishVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('tr') && v.localService) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('tr')) ||
      null;
  }

  if ('speechSynthesis' in global) {
    loadVoices();
    global.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function stopSpeaking() {
    if ('speechSynthesis' in global) {
      try {
        global.speechSynthesis.cancel();
      } catch (e) {
        // ignore
      }
    }
  }

  function speak(text, force = false) {
    if (!text || (!isVoiceOn() && !force)) return;
    if (!('speechSynthesis' in global)) return;
    try {
      global.speechSynthesis.cancel();
      const clean = String(text)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) return;
      const utt = new SpeechSynthesisUtterance(clean);
      utt.lang = 'tr-TR';
      if (turkishVoice) utt.voice = turkishVoice;
      utt.rate = 0.94; // Gentle pace for 1st grader
      utt.pitch = 1.06;
      global.speechSynthesis.speak(utt);
    } catch (e) {
      // gracefully ignore TTS issues
    }
  }

  App.Audio = {
    playClick,
    playCorrect,
    playWrong,
    playHint,
    playTick,
    playMemoryHide,
    playCelebration,
    speak,
    stopSpeaking,
  };
})(window);

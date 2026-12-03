/* ==========================================================================
   Animasyonlu Rehber Öğretmen Avatar Motoru
   - Doğal nefes alma, göz kırpma, baş hareketi, jestler ve gerçek zamanlı dudak senkronu
   - Varsayılan: Erkek Psikolojik Danışman (Abdullah Öğretmen), isteğe bağlı Kadın Rehber seçimi
   ========================================================================== */

window.TeacherAvatar = (function () {
  "use strict";

  const MOUTH_PATHS = {
    rest: "M 136 162 Q 150 171 164 162",
    small: "M 140 163 Q 150 171 160 163 Q 150 167 140 163 Z",
    mid: "M 137 161 Q 150 176 163 161 Q 150 166 137 161 Z",
    open: "M 136 159 Q 150 181 164 159 Q 150 164 136 159 Z",
    wide: "M 134 161 Q 150 174 166 161 Q 150 168 134 161 Z",
    smile: "M 133 160 Q 150 176 167 160"
  };

  class AvatarController {
    constructor(containerEl) {
      this.container = containerEl;
      this.persona = "male"; // "male" | "female"
      this.isSpeaking = false;
      this.gesture = "wave";
      this.expression = "smile";
      this.lipTimer = null;
      this.blinkTimer = null;
      this.lipStep = 0;
      this.render();
      this.startBlinkLoop();
    }

    setPersona(persona) {
      this.persona = persona === "female" ? "female" : "male";
      this.render();
      this.setGesture(this.gesture);
      this.setExpression(this.expression);
    }

    render() {
      const isMale = this.persona === "male";

      const hairBack = isMale
        ? `<path d="M 96 108 C 94 74 118 56 150 56 C 182 56 206 74 204 108 L 200 120 L 100 120 Z" fill="#1e293b"/>`
        : `<path d="M 80 116 C 78 66 110 42 150 42 C 190 42 222 66 220 116 C 224 166 218 208 202 224 C 186 218 176 214 150 214 C 124 214 114 218 98 224 C 82 208 76 166 80 116 Z" fill="#432312"/>`;

      const hairFront = isMale
        ? `<path d="M 98 106 C 102 72 128 60 154 62 C 178 64 198 76 202 106 C 194 92 180 86 164 87 C 145 88 132 82 122 86 C 110 90 103 98 98 106 Z" fill="#1e293b"/>
           <path d="M 118 68 C 134 62 156 62 172 68" stroke="#334155" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.7"/>`
        : `<path d="M 92 114 C 95 66 122 50 150 50 C 178 50 205 66 208 114 C 196 92 180 82 162 84 C 146 86 135 72 119 82 C 106 90 97 101 92 114 Z" fill="#542c16"/>
           <!-- Yandan dökülen zarif saç tutamları -->
           <path d="M 96 108 C 88 136 90 170 98 196 C 104 180 104 150 104 124 Z" fill="#432312"/>
           <path d="M 204 108 C 212 136 210 170 202 196 C 196 180 196 150 196 124 Z" fill="#432312"/>
           <path d="M 116 64 C 134 55 166 55 184 66" stroke="#7c4728" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.65"/>`;

      const facialDetail = isMale
        ? `<!-- Hafif bakımlı sakal gölgesi -->
           <path d="M 110 144 C 110 178 126 196 150 196 C 174 196 190 178 190 144 C 186 165 173 184 150 184 C 127 184 114 165 110 144 Z" fill="#334155" opacity="0.13"/>`
        : `<!-- İnci küpeler ve zarif kirpik vurgusu -->
           <circle cx="101" cy="147" r="4.2" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.1"/>
           <circle cx="199" cy="147" r="4.2" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.1"/>
           <path d="M 121 124 L 118 121 M 124 122 L 122 119" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>
           <path d="M 179 124 L 182 121 M 176 122 L 178 119" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>`;

      const outfit = isMale
        ? `<!-- Lacivert modern ceket, beyaz gömlek ve şık kravat -->
           <path d="M 68 320 C 70 245 96 218 150 218 C 204 218 230 245 232 320 Z" fill="url(#blazerGrad)"/>
           <path d="M 124 218 L 150 278 L 176 218 Z" fill="#f8fafc"/>
           <path d="M 145 236 L 155 236 L 158 272 L 150 286 L 142 272 Z" fill="#0ea5e9"/>
           <path d="M 144 226 L 156 226 L 154 238 L 146 238 Z" fill="#0284c7"/>
           <!-- Yaka -->
           <path d="M 122 218 L 106 250 L 138 276 L 126 220 Z" fill="#1e293b"/>
           <path d="M 178 218 L 194 250 L 162 276 L 174 220 Z" fill="#1e293b"/>
           <!-- Yaka kartı -->
           <rect x="172" y="256" width="26" height="14" rx="3" fill="#e2e8f0" opacity="0.9"/>
           <rect x="175" y="260" width="14" height="3" rx="1.5" fill="#0ea5e9"/>
           <rect x="175" y="265" width="20" height="2" rx="1" fill="#64748b"/>`
        : `<!-- Zarif mürdüm-indigo ceket, krem bluz ve inci kolye -->
           <path d="M 70 320 C 74 246 98 220 150 220 C 202 220 226 246 230 320 Z" fill="url(#blazerGradFemale)"/>
           <path d="M 126 220 C 134 258 166 258 174 220 Z" fill="#fffbeb"/>
           <path d="M 134 232 Q 150 245 166 232" stroke="#fde68a" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round" fill="none"/>
           <path d="M 124 220 L 112 254 L 142 276 L 128 222 Z" fill="#4c1d95"/>
           <path d="M 176 220 L 188 254 L 158 276 L 172 222 Z" fill="#4c1d95"/>
           <!-- Yaka kartı -->
           <rect x="172" y="256" width="26" height="14" rx="3" fill="#f5f3ff" opacity="0.94"/>
           <rect x="175" y="260" width="14" height="3" rx="1.5" fill="#c084fc"/>
           <rect x="175" y="265" width="20" height="2" rx="1" fill="#64748b"/>`;

      const blazerColor = isMale ? "#1e3a5f" : "#5b21b6";
      const labelName = isMale ? "Abdullah Öğretmen" : "Ayşegül Öğretmen";

      this.container.innerHTML = `
        <div class="avatar-stage-wrap" data-gesture="${this.gesture}" data-speaking="false">
          <div class="avatar-halo"></div>
          <svg class="avatar-svg" viewBox="0 0 300 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${labelName} animasyonu">
            <defs>
              <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#fde1c6"/>
                <stop offset="100%" stop-color="#f3c19a"/>
              </linearGradient>
              <linearGradient id="blazerGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#1e3a5f"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
              <linearGradient id="blazerGradFemale" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#7c3aed"/>
                <stop offset="100%" stop-color="#4c1d95"/>
              </linearGradient>
              <filter id="softShadow" x="-15%" y="-15%" width="130%" height="130%">
                <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#020617" flood-opacity="0.38"/>
              </filter>
            </defs>

            <g class="av-body-group" filter="url(#softShadow)">
              <!-- Arka Saç -->
              ${hairBack}

              <!-- Gövde & Kıyafet -->
              ${outfit}

              <!-- Sol Kol (Sakin) -->
              <g class="av-arm-left">
                <path d="M 82 246 C 56 266 54 294 64 316" stroke="${blazerColor}" stroke-width="26" stroke-linecap="round" fill="none"/>
                <circle cx="64" cy="312" r="13" fill="url(#skinGrad)"/>
              </g>

              <!-- Sağ Kol (Jest Yapan Aktif Kol) -->
              <g class="av-arm-right">
                <path d="M 218 244 C 246 258 258 232 252 204" stroke="${blazerColor}" stroke-width="24" stroke-linecap="round" fill="none"/>
                <!-- El & İşaret -->
                <g class="av-hand">
                  <ellipse cx="252" cy="196" rx="13" ry="15" fill="url(#skinGrad)"/>
                  <path d="M 244 186 L 240 172" stroke="#f5c6a1" stroke-width="5" stroke-linecap="round"/>
                  <path d="M 250 183 L 249 167" stroke="#f5c6a1" stroke-width="5" stroke-linecap="round"/>
                  <path d="M 256 184 L 258 170" stroke="#f5c6a1" stroke-width="5" stroke-linecap="round"/>
                  <path d="M 261 189 L 266 179" stroke="#f5c6a1" stroke-width="4.5" stroke-linecap="round"/>
                </g>
              </g>

              <!-- Boyun -->
              <rect x="136" y="186" width="28" height="38" rx="12" fill="#eab58e"/>

              <!-- Baş Grubu -->
              <g class="av-head-group">
                <!-- Kulaklar -->
                <ellipse cx="101" cy="134" rx="10" ry="14" fill="#f3c19a"/>
                <ellipse cx="199" cy="134" rx="10" ry="14" fill="#f3c19a"/>

                <!-- Yüz -->
                <rect x="104" y="76" width="92" height="118" rx="44" fill="url(#skinGrad)"/>
                ${facialDetail}

                <!-- Yanak kızarıklığı -->
                <ellipse cx="121" cy="147" rx="9" ry="5" fill="#fb7185" opacity="0.22"/>
                <ellipse cx="179" cy="147" rx="9" ry="5" fill="#fb7185" opacity="0.22"/>

                <!-- Ön Saç -->
                ${hairFront}

                <!-- Kaşlar -->
                <g class="av-brows">
                  <path class="av-brow-l" d="M 118 115 Q 130 109 141 114" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round" fill="none"/>
                  <path class="av-brow-r" d="M 159 114 Q 170 109 182 115" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round" fill="none"/>
                </g>

                <!-- Gözler -->
                <g class="av-eyes">
                  <g class="av-eye-open">
                    <ellipse cx="131" cy="130" rx="8.5" ry="9" fill="#ffffff"/>
                    <circle cx="132" cy="130" r="5" fill="#1e293b"/>
                    <circle cx="134" cy="128" r="2" fill="#ffffff"/>

                    <ellipse cx="169" cy="130" rx="8.5" ry="9" fill="#ffffff"/>
                    <circle cx="168" cy="130" r="5" fill="#1e293b"/>
                    <circle cx="170" cy="128" r="2" fill="#ffffff"/>
                  </g>
                  <g class="av-eye-closed" opacity="0">
                    <path d="M 122 130 Q 131 135 140 130" stroke="#1e293b" stroke-width="3" stroke-linecap="round" fill="none"/>
                    <path d="M 160 130 Q 169 135 178 130" stroke="#1e293b" stroke-width="3" stroke-linecap="round" fill="none"/>
                  </g>
                </g>

                <!-- Modern Gözlük -->
                <g class="av-glasses" stroke="#334155" stroke-width="2.4" fill="rgba(255,255,255,0.12)">
                  <rect x="116" y="119" width="29" height="22" rx="8"/>
                  <rect x="155" y="119" width="29" height="22" rx="8"/>
                  <path d="M 145 129 L 155 129" fill="none"/>
                  <path d="M 105 127 L 116 128" fill="none"/>
                  <path d="M 184 128 L 195 127" fill="none"/>
                </g>

                <!-- Burun -->
                <path d="M 150 134 C 148 143 147 148 152 149" stroke="#d49972" stroke-width="2.6" stroke-linecap="round" fill="none"/>

                <!-- Ağız (Dudak Senkronu) -->
                <g class="av-mouth-group">
                  <path class="av-mouth" d="${MOUTH_PATHS.rest}" stroke="#7c2d12" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                  <path class="av-teeth" d="M 141 163 L 159 163" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0"/>
                </g>
              </g>
            </g>
          </svg>

          <!-- Ses Dalgası & İsim Rozeti -->
          <div class="avatar-badge">
            <span class="avatar-live-dot"></span>
            <span class="avatar-name">${labelName}</span>
            <span class="avatar-eq" aria-hidden="true">
              <i></i><i></i><i></i><i></i>
            </span>
          </div>
        </div>
      `;

      this.wrapEl = this.container.querySelector(".avatar-stage-wrap");
      this.mouthEl = this.container.querySelector(".av-mouth");
      this.teethEl = this.container.querySelector(".av-teeth");
      this.eyeOpenEl = this.container.querySelector(".av-eye-open");
      this.eyeClosedEl = this.container.querySelector(".av-eye-closed");
      this.browsEl = this.container.querySelector(".av-brows");
    }

    setGesture(gesture) {
      this.gesture = gesture || "explain";
      if (this.wrapEl) {
        this.wrapEl.setAttribute("data-gesture", this.gesture);
      }
    }

    setExpression(expr) {
      this.expression = expr || "smile";
      if (!this.browsEl) return;
      if (expr === "enthusiastic") {
        this.browsEl.style.transform = "translateY(-3px)";
      } else if (expr === "engaged") {
        this.browsEl.style.transform = "translateY(-1.5px)";
      } else {
        this.browsEl.style.transform = "translateY(0)";
      }
    }

    startSpeaking() {
      this.isSpeaking = true;
      if (this.wrapEl) this.wrapEl.setAttribute("data-speaking", "true");
      if (this.lipTimer) clearInterval(this.lipTimer);
      const sequence = ["small", "open", "mid", "wide", "small", "mid", "open", "rest"];
      this.lipTimer = setInterval(() => {
        if (!this.isSpeaking || !this.mouthEl) return;
        const shapeKey = sequence[this.lipStep % sequence.length];
        this.lipStep++;
        this.applyMouth(shapeKey);
      }, 125);
    }

    pulseWord() {
      if (!this.isSpeaking || !this.mouthEl) return;
      const choices = ["open", "mid", "wide"];
      const key = choices[Math.floor(Math.random() * choices.length)];
      this.applyMouth(key);
    }

    stopSpeaking() {
      this.isSpeaking = false;
      if (this.wrapEl) this.wrapEl.setAttribute("data-speaking", "false");
      if (this.lipTimer) {
        clearInterval(this.lipTimer);
        this.lipTimer = null;
      }
      this.applyMouth(this.expression === "enthusiastic" ? "smile" : "rest");
    }

    applyMouth(key) {
      if (!this.mouthEl) return;
      const path = MOUTH_PATHS[key] || MOUTH_PATHS.rest;
      this.mouthEl.setAttribute("d", path);
      const isFilled = key === "open" || key === "mid" || key === "small" || key === "wide";
      this.mouthEl.setAttribute("fill", isFilled ? "#7f1d1d" : "none");
      if (this.teethEl) {
        this.teethEl.setAttribute("opacity", key === "open" || key === "wide" ? "0.9" : "0");
      }
    }

    startBlinkLoop() {
      const schedule = () => {
        const delay = 2600 + Math.random() * 2800;
        this.blinkTimer = setTimeout(() => {
          this.blinkOnce();
          schedule();
        }, delay);
      };
      schedule();
    }

    blinkOnce() {
      if (!this.eyeOpenEl || !this.eyeClosedEl) return;
      this.eyeOpenEl.setAttribute("opacity", "0");
      this.eyeClosedEl.setAttribute("opacity", "1");
      setTimeout(() => {
        if (this.eyeOpenEl && this.eyeClosedEl) {
          this.eyeOpenEl.setAttribute("opacity", "1");
          this.eyeClosedEl.setAttribute("opacity", "0");
        }
      }, 130);
    }
  }

  return { AvatarController };
})();

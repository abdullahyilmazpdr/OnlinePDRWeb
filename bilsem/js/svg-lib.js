/* ============================================================
   BİLSEM Uzay Akademisi — Crisp Vector SVG & 3D Isometric Library
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});

  // Colorblind-friendly, high-contrast BİLSEM visual palette
  const PALETTE = {
    blue:   { fill: '#2563EB', light: '#60A5FA', dark: '#1D4ED8', name: 'mavi' },
    red:    { fill: '#EF4444', light: '#F87171', dark: '#B91C1C', name: 'kırmızı' },
    yellow: { fill: '#FACC15', light: '#FEF08A', dark: '#CA8A04', name: 'sarı' },
    green:  { fill: '#10B981', light: '#34D399', dark: '#047857', name: 'yeşil' },
    purple: { fill: '#8B5CF6', light: '#A78BFA', dark: '#6D28D9', name: 'mor' },
    orange: { fill: '#F97316', light: '#FB923C', dark: '#C2410C', name: 'turuncu' },
    cyan:   { fill: '#06B6D4', light: '#22D3EE', dark: '#0E7490', name: 'turkuaz' },
    pink:   { fill: '#EC4899', light: '#F472B6', dark: '#BE185D', name: 'pembe' },
    dark:   { fill: '#1E293B', light: '#475569', dark: '#0F172A', name: 'siyah' },
    white:  { fill: '#FFFFFF', light: '#FFFFFF', dark: '#CBD5E1', name: 'beyaz' },
    gray:   { fill: '#94A3B8', light: '#CBD5E1', dark: '#64748B', name: 'gri' },
  };

  const MAIN_COLORS = ['blue', 'red', 'yellow', 'green', 'purple', 'orange'];
  const SHAPE_NAMES = ['circle', 'square', 'triangle', 'star', 'diamond', 'hexagon', 'pentagon', 'heart', 'cross'];

  function getColor(key) {
    return PALETTE[key] || PALETTE.blue;
  }

  function svgWrap(inner, w = 120, h = 120, extraClass = '') {
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="bilsem-svg ${extraClass}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }

  // --- Core Geometric Shapes centered at (cx, cy) with radius r ---
  function shapePath(type, cx = 50, cy = 50, r = 32) {
    switch (type) {
      case 'circle':
        return `<circle cx="${cx}" cy="${cy}" r="${r}" />`;
      case 'square': {
        const s = r * 1.72;
        return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${r * 0.14}" />`;
      }
      case 'triangle': {
        const p1 = `${cx},${cy - r * 1.08}`;
        const p2 = `${cx + r * 1.02},${cy + r * 0.86}`;
        const p3 = `${cx - r * 1.02},${cy + r * 0.86}`;
        return `<polygon points="${p1} ${p2} ${p3}" stroke-linejoin="round" />`;
      }
      case 'diamond': {
        const pts = `${cx},${cy - r * 1.1} ${cx + r * 0.88},${cy} ${cx},${cy + r * 1.1} ${cx - r * 0.88},${cy}`;
        return `<polygon points="${pts}" stroke-linejoin="round" />`;
      }
      case 'pentagon': {
        const pts = [];
        for (let i = 0; i < 5; i++) {
          const ang = ((i * 72 - 90) * Math.PI) / 180;
          pts.push(`${(cx + r * 1.02 * Math.cos(ang)).toFixed(1)},${(cy + r * 1.02 * Math.sin(ang)).toFixed(1)}`);
        }
        return `<polygon points="${pts.join(' ')}" stroke-linejoin="round" />`;
      }
      case 'hexagon': {
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const ang = ((i * 60 - 30) * Math.PI) / 180;
          pts.push(`${(cx + r * 1.02 * Math.cos(ang)).toFixed(1)},${(cy + r * 1.02 * Math.sin(ang)).toFixed(1)}`);
        }
        return `<polygon points="${pts.join(' ')}" stroke-linejoin="round" />`;
      }
      case 'star': {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? r * 1.12 : r * 0.48;
          const ang = ((i * 36 - 90) * Math.PI) / 180;
          pts.push(`${(cx + rad * Math.cos(ang)).toFixed(1)},${(cy + rad * Math.sin(ang)).toFixed(1)}`);
        }
        return `<polygon points="${pts.join(' ')}" stroke-linejoin="round" />`;
      }
      case 'cross': {
        const a = r * 0.36;
        const b = r * 0.96;
        const d = [
          `M ${cx - a} ${cy - b}`,
          `H ${cx + a} V ${cy - a} H ${cx + b} V ${cy + a}`,
          `H ${cx + a} V ${cy + b} H ${cx - a} V ${cy + a}`,
          `H ${cx - b} V ${cy - a} H ${cx - a} Z`,
        ].join(' ');
        return `<path d="${d}" stroke-linejoin="round" />`;
      }
      case 'heart': {
        const s = r / 30;
        const d = `M ${cx} ${cy + 26 * s} C ${cx - 34 * s} ${cy + 6 * s}, ${cx - 34 * s} ${cy - 22 * s}, ${cx - 14 * s} ${cy - 22 * s} C ${cx - 3 * s} ${cy - 22 * s}, ${cx} ${cy - 11 * s}, ${cx} ${cy - 11 * s} C ${cx} ${cy - 11 * s}, ${cx + 3 * s} ${cy - 22 * s}, ${cx + 14 * s} ${cy - 22 * s} C ${cx + 34 * s} ${cy - 22 * s}, ${cx + 34 * s} ${cy + 6 * s}, ${cx} ${cy + 26 * s} Z`;
        return `<path d="${d}" stroke-linejoin="round" />`;
      }
      case 'crescent': {
        const d = `M ${cx + r * 0.35} ${cy - r * 0.92} A ${r} ${r} 0 1 0 ${cx + r * 0.35} ${cy + r * 0.92} A ${r * 0.72} ${r * 0.72} 0 1 1 ${cx + r * 0.35} ${cy - r * 0.92} Z`;
        return `<path d="${d}" stroke-linejoin="round" />`;
      }
      case 'arrow': {
        const d = `M ${cx} ${cy - r} L ${cx + r * 0.85} ${cy - r * 0.05} H ${cx + r * 0.34} V ${cy + r} H ${cx - r * 0.34} V ${cy - r * 0.05} H ${cx - r * 0.85} Z`;
        return `<path d="${d}" stroke-linejoin="round" />`;
      }
      case 'semi': {
        const d = `M ${cx - r} ${cy + r * 0.35} A ${r} ${r} 0 0 1 ${cx + r} ${cy + r * 0.35} Z`;
        return `<path d="${d}" stroke-linejoin="round" />`;
      }
      default:
        return `<circle cx="${cx}" cy="${cy}" r="${r}" />`;
    }
  }

  // Render a single styled geometric shape with optional hollow, rotation, inner dot, inner shape, count
  function renderShape(opts) {
    const {
      shape = 'circle',
      color = 'blue',
      cx = 50,
      cy = 50,
      r = 30,
      rot = 0,
      hollow = false,
      innerDot = false,
      innerShape = null,
      innerColor = 'white',
      stroke = '#1E293B',
      strokeWidth = 3,
      silhouette = false,
    } = opts;

    const c = getColor(color);
    const fillVal = silhouette ? '#1E293B' : hollow ? '#FFFFFF' : c.fill;
    const strokeVal = silhouette ? '#1E293B' : hollow ? c.fill : stroke;
    const sw = hollow ? Math.max(5, strokeWidth + 1.5) : strokeWidth;

    let body = shapePath(shape, cx, cy, r)
      .replace('/>', ` fill="${fillVal}" stroke="${strokeVal}" stroke-width="${sw}" />`);

    let extras = '';
    if (innerDot && !silhouette) {
      const dotColor = hollow ? c.fill : color === 'yellow' || color === 'white' ? '#1E293B' : '#FFFFFF';
      extras += `<circle cx="${cx}" cy="${cy}" r="${r * 0.25}" fill="${dotColor}" />`;
    }
    if (innerShape && !silhouette) {
      const ic = getColor(innerColor);
      extras += shapePath(innerShape, cx, cy, r * 0.44).replace(
        '/>',
        ` fill="${ic.fill}" stroke="#1E293B" stroke-width="2" />`
      );
    }

    if (rot) {
      return `<g transform="rotate(${rot} ${cx} ${cy})">${body}${extras}</g>`;
    }
    return `<g>${body}${extras}</g>`;
  }

  // Render 1..4 copies of a shape neatly arranged inside a 100x100 cell
  function renderCountShapes(opts) {
    const count = opts.count || 1;
    const layouts = {
      1: [[50, 50, opts.r || 30]],
      2: [[30, 50, 19], [70, 50, 19]],
      3: [[50, 27, 16], [28, 69, 16], [72, 69, 16]],
      4: [[30, 30, 16], [70, 30, 16], [30, 70, 16], [70, 70, 16]],
    };
    const pts = layouts[Math.min(4, Math.max(1, count))];
    return pts
      .map(([cx, cy, r]) => renderShape({ ...opts, cx, cy, r: opts.scale ? r * opts.scale : r }))
      .join('');
  }

  // --- STRICTLY ASYMMETRIC COMPOSITE FIGURES (Guaranteed unique across all 4 rotations AND mirror flips!) ---
  // Every figure is drawn in a 100x100 coordinate space centered at (50,50).
  function renderAsymmetricFigure(variant, primaryColor = 'blue', secondaryColor = 'yellow', accentColor = 'red') {
    const c1 = getColor(primaryColor).fill;
    const c2 = getColor(secondaryColor).fill;
    const c3 = getColor(accentColor).fill;
    const st = '#1E293B';

    switch (variant % 8) {
      case 0: // Space Flag with notch and corner beacon
        return `
          <rect x="22" y="16" width="12" height="68" rx="4" fill="${c1}" stroke="${st}" stroke-width="3"/>
          <polygon points="34,18 82,28 34,50" fill="${c2}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="48" cy="32" r="6" fill="${c3}" stroke="${st}" stroke-width="2"/>
          <rect x="16" y="76" width="32" height="10" rx="4" fill="${c3}" stroke="${st}" stroke-width="3"/>
        `;
      case 1: // Asymmetric L-Bot Antenna
        return `
          <path d="M 22 18 H 44 V 62 H 80 V 82 H 22 Z" fill="${c1}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="33" cy="30" r="7" fill="${c2}" stroke="${st}" stroke-width="2.5"/>
          <polygon points="62,48 76,62 62,62" fill="${c3}" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="44" y="22" width="18" height="10" rx="3" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
        `;
      case 2: // Space Key with asymmetric teeth & gem
        return `
          <circle cx="32" cy="32" r="18" fill="${c1}" stroke="${st}" stroke-width="3"/>
          <circle cx="28" cy="28" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2"/>
          <rect x="46" y="26" width="38" height="12" rx="4" fill="${c2}" stroke="${st}" stroke-width="3"/>
          <rect x="66" y="38" width="10" height="20" rx="2" fill="${c2}" stroke="${st}" stroke-width="3"/>
          <rect x="52" y="38" width="8" height="11" rx="2" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
          <polygon points="24,52 38,52 24,78" fill="${c3}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
      case 3: // Curved Arrow & Satellite Pod
        return `
          <path d="M 22 76 V 32 H 58 V 18 L 84 40 L 58 62 V 48 H 38 V 76 Z" fill="${c1}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="30" cy="70" r="8" fill="${c2}" stroke="${st}" stroke-width="2.5"/>
          <rect x="56" y="66" width="22" height="14" rx="4" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
        `;
      case 4: // Asymmetric Rocket Wing Emblem
        return `
          <polygon points="34,14 68,42 54,84 22,70" fill="${c1}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="42" cy="40" r="9" fill="${c2}" stroke="${st}" stroke-width="2.5"/>
          <rect x="58" y="20" width="20" height="14" rx="3" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
          <line x1="20" y1="30" x2="36" y2="30" stroke="${st}" stroke-width="5" stroke-linecap="round"/>
        `;
      case 5: // Asymmetric P-Ship
        return `
          <rect x="20" y="16" width="16" height="68" rx="5" fill="${c1}" stroke="${st}" stroke-width="3"/>
          <path d="M 36 16 H 66 A 20 20 0 0 1 66 56 H 36 Z" fill="${c2}" stroke="${st}" stroke-width="3"/>
          <circle cx="62" cy="36" r="8" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
          <polygon points="44,64 78,64 78,82" fill="${c3}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
      case 6: // Asymmetric Telescope / Periscope
        return `
          <path d="M 24 82 V 28 L 76 16 V 42 L 42 48 V 82 Z" fill="${c1}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <rect x="74" y="14" width="10" height="30" rx="3" fill="${c2}" stroke="${st}" stroke-width="3"/>
          <circle cx="33" cy="68" r="7" fill="${c3}" stroke="${st}" stroke-width="2.5"/>
          <circle cx="62" cy="68" r="10" fill="${c2}" stroke="${st}" stroke-width="2.5"/>
        `;
      default: // Asymmetric Space Crane
        return `
          <rect x="18" y="68" width="64" height="14" rx="4" fill="${c1}" stroke="${st}" stroke-width="3"/>
          <rect x="24" y="20" width="14" height="48" rx="3" fill="${c2}" stroke="${st}" stroke-width="3"/>
          <polygon points="38,20 82,20 38,44" fill="${c3}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="72" cy="48" r="10" fill="${c1}" stroke="${st}" stroke-width="3"/>
        `;
    }
  }

  // Transform wrapper (supports rotation + horizontal/vertical mirror)
  function transformGroup(inner, { rot = 0, flipX = false, flipY = false } = {}, cx = 50, cy = 50) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const parts = [];
    if (rot) parts.push(`rotate(${rot} ${cx} ${cy})`);
    if (flipX || flipY) {
      parts.push(`translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`);
    }
    if (!parts.length) return inner;
    return `<g transform="${parts.join(' ')}">${inner}</g>`;
  }

  // --- CRISP CUSTOM VECTOR CONCEPTUAL ILLUSTRATIONS (For İlişkilendirme, Dizilim, Bellek, Şifreleme) ---
  // Each drawn cleanly in 100x100 space so 1st graders recognize them instantaneously!
  const ICON_LABELS = {
    rocket: 'Roket',
    astronaut: 'Astronot',
    sun: 'Güneş',
    sunglasses: 'Gözlük',
    raincloud: 'Yağmur Bulutu',
    umbrella: 'Şemsiye',
    key: 'Anahtar',
    lock: 'Kilit',
    bee: 'Arı',
    flower: 'Çiçek',
    fish: 'Balık',
    aquarium: 'Akvaryum',
    pencil: 'Kalem',
    notebook: 'Defter',
    rabbit: 'Tavşan',
    carrot: 'Havuç',
    hammer: 'Çekiç',
    nail: 'Çivi',
    battery: 'Pil',
    flashlight: 'El Feneri',
    ship: 'Gemi',
    anchor: 'Çapa',
    wateringcan: 'Sulama Kabı',
    telescope: 'Teleskop',
    star_obj: 'Yıldız',
    planet: 'Gezegen',
    moon: 'Ay',
    bird: 'Kuş',
    nest: 'Yuva',
    scissors: 'Makas',
    paper: 'Kağıt',
    apple: 'Elma',
    tree: 'Ağaç',
    car: 'Araba',
    wheel: 'Tekerlek',
    plane: 'Uçak',
    balloon: 'Balon',
    butterfly: 'Kelebek',
    book: 'Kitap',
    clock: 'Saat',
    cup: 'Fincan',
    robot: 'Robot',
    soup: 'Çorba',
    spoon: 'Kaşık',
    palette: 'Boya Paleti',
    easel: 'Şövale',
    wheat: 'Buğday',
    bread: 'Ekmek',
    mouse: 'Fare',
    cheese: 'Peynir',
    cat: 'Kedi',
    milkbowl: 'Süt Kasesi',
    backpack: 'Okul Çantası',
    ball: 'Top',
    bicycle: 'Bisiklet',
    cherry: 'Kiraz',
    banana: 'Muz',
    strawberry: 'Çilek',
  };

  function renderIcon(name, cx = 50, cy = 50, scale = 1) {
    const st = '#1E293B';
    let inner = '';
    switch (name) {
      case 'rocket':
        inner = `
          <path d="M50 12 C64 26 66 50 64 68 H36 C34 50 36 26 50 12 Z" fill="#F8FAFC" stroke="${st}" stroke-width="3"/>
          <path d="M50 12 C56 18 60 25 62 32 H38 C40 25 44 18 50 12 Z" fill="#EF4444" stroke="${st}" stroke-width="3"/>
          <polygon points="36,52 20,72 36,68" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="64,52 80,72 64,68" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="50" cy="46" r="9" fill="#38BDF8" stroke="${st}" stroke-width="3"/>
          <polygon points="42,68 50,88 58,68" fill="#F59E0B" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
        `;
        break;
      case 'astronaut':
        inner = `
          <rect x="30" y="54" width="40" height="32" rx="12" fill="#F1F5F9" stroke="${st}" stroke-width="3"/>
          <rect x="42" y="63" width="16" height="12" rx="3" fill="#38BDF8" stroke="${st}" stroke-width="2.5"/>
          <circle cx="50" cy="34" r="22" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <rect x="35" y="23" width="30" height="20" rx="9" fill="#1E3A8A" stroke="${st}" stroke-width="2.5"/>
          <path d="M40 29 Q45 25 51 28" stroke="#93C5FD" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle cx="72" cy="34" r="4" fill="#EF4444" stroke="${st}" stroke-width="2"/>
          <line x1="72" y1="30" x2="72" y2="18" stroke="${st}" stroke-width="3"/>
        `;
        break;
      case 'sun':
        inner = `
          <g stroke="#F59E0B" stroke-width="5" stroke-linecap="round">
            <line x1="50" y1="10" x2="50" y2="22"/><line x1="50" y1="78" x2="50" y2="90"/>
            <line x1="10" y1="50" x2="22" y2="50"/><line x1="78" y1="50" x2="90" y2="50"/>
            <line x1="22" y1="22" x2="30" y2="30"/><line x1="70" y1="70" x2="78" y2="78"/>
            <line x1="78" y1="22" x2="70" y2="30"/><line x1="30" y1="70" x2="22" y2="78"/>
          </g>
          <circle cx="50" cy="50" r="22" fill="#FACC15" stroke="${st}" stroke-width="3"/>
          <circle cx="43" cy="46" r="2.8" fill="${st}"/><circle cx="57" cy="46" r="2.8" fill="${st}"/>
          <path d="M42 56 Q50 63 58 56" stroke="${st}" stroke-width="3" fill="none" stroke-linecap="round"/>
        `;
        break;
      case 'sunglasses':
        inner = `
          <path d="M14 42 H86" stroke="${st}" stroke-width="5" stroke-linecap="round"/>
          <rect x="14" y="38" width="30" height="24" rx="8" fill="#1E293B" stroke="#F59E0B" stroke-width="4"/>
          <rect x="56" y="38" width="30" height="24" rx="8" fill="#1E293B" stroke="#F59E0B" stroke-width="4"/>
          <path d="M44 46 Q50 40 56 46" stroke="#F59E0B" stroke-width="4" fill="none"/>
          <line x1="20" y1="45" x2="28" y2="55" stroke="#93C5FD" stroke-width="3" stroke-linecap="round"/>
          <line x1="62" y1="45" x2="70" y2="55" stroke="#93C5FD" stroke-width="3" stroke-linecap="round"/>
        `;
        break;
      case 'raincloud':
        inner = `
          <path d="M26 56 H74 A14 14 0 0 0 74 28 A18 18 0 0 0 40 24 A15 15 0 0 0 26 56 Z" fill="#94A3B8" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <path d="M32 66 L28 78 M50 66 L46 78 M68 66 L64 78" stroke="#2563EB" stroke-width="5" stroke-linecap="round"/>
        `;
        break;
      case 'umbrella':
        inner = `
          <path d="M14 52 A36 36 0 0 1 86 52 Z" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <path d="M34 52 A16 36 0 0 1 66 52 Z" fill="#FACC15" stroke="${st}" stroke-width="2.5"/>
          <line x1="50" y1="12" x2="50" y2="78" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <path d="M50 78 A8 8 0 0 1 34 78" stroke="${st}" stroke-width="4" fill="none" stroke-linecap="round"/>
        `;
        break;
      case 'key':
        inner = `
          <circle cx="30" cy="50" r="16" fill="#FACC15" stroke="${st}" stroke-width="3"/>
          <circle cx="28" cy="50" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2.5"/>
          <rect x="46" y="45" width="40" height="10" rx="3" fill="#FACC15" stroke="${st}" stroke-width="3"/>
          <rect x="64" y="55" width="7" height="13" rx="2" fill="#FACC15" stroke="${st}" stroke-width="2.5"/>
          <rect x="76" y="55" width="7" height="17" rx="2" fill="#FACC15" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'lock':
        inner = `
          <path d="M32 44 V32 A18 18 0 0 1 68 32 V44" stroke="#64748B" stroke-width="8" fill="none" stroke-linecap="round"/>
          <rect x="22" y="42" width="56" height="42" rx="8" fill="#F59E0B" stroke="${st}" stroke-width="3"/>
          <circle cx="50" cy="59" r="6" fill="${st}"/>
          <rect x="47" y="62" width="6" height="12" rx="2" fill="${st}"/>
        `;
        break;
      case 'bee':
        inner = `
          <ellipse cx="44" cy="30" rx="12" ry="16" transform="rotate(-20 44 30)" fill="#E0F2FE" stroke="${st}" stroke-width="2.5"/>
          <ellipse cx="60" cy="30" rx="12" ry="16" transform="rotate(20 60 30)" fill="#E0F2FE" stroke="${st}" stroke-width="2.5"/>
          <ellipse cx="52" cy="56" rx="26" ry="18" fill="#FACC15" stroke="${st}" stroke-width="3"/>
          <rect x="42" y="39" width="8" height="34" fill="${st}"/>
          <rect x="57" y="40" width="8" height="32" fill="${st}"/>
          <circle cx="33" cy="52" r="3" fill="${st}"/>
          <polygon points="78,56 88,52 78,60" fill="${st}"/>
        `;
        break;
      case 'flower':
        inner = `
          <line x1="50" y1="54" x2="50" y2="88" stroke="#10B981" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="38" cy="74" rx="11" ry="6" transform="rotate(-25 38 74)" fill="#10B981" stroke="${st}" stroke-width="2.5"/>
          <circle cx="50" cy="24" r="11" fill="#EC4899" stroke="${st}" stroke-width="2.5"/>
          <circle cx="67" cy="36" r="11" fill="#EC4899" stroke="${st}" stroke-width="2.5"/>
          <circle cx="61" cy="55" r="11" fill="#EC4899" stroke="${st}" stroke-width="2.5"/>
          <circle cx="39" cy="55" r="11" fill="#EC4899" stroke="${st}" stroke-width="2.5"/>
          <circle cx="33" cy="36" r="11" fill="#EC4899" stroke="${st}" stroke-width="2.5"/>
          <circle cx="50" cy="42" r="11" fill="#FACC15" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'fish':
        inner = `
          <polygon points="68,50 88,32 88,68" fill="#F97316" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <ellipse cx="44" cy="50" rx="28" ry="18" fill="#FB923C" stroke="${st}" stroke-width="3"/>
          <circle cx="29" cy="46" r="4" fill="#FFFFFF" stroke="${st}" stroke-width="2"/>
          <circle cx="28" cy="46" r="2" fill="${st}"/>
          <path d="M44 34 Q52 50 44 66" stroke="#EA580C" stroke-width="4" fill="none"/>
        `;
        break;
      case 'aquarium':
        inner = `
          <circle cx="50" cy="54" r="32" fill="#BAE6FD" stroke="${st}" stroke-width="3"/>
          <path d="M24 44 Q50 38 76 44" stroke="#38BDF8" stroke-width="3" fill="none"/>
          <rect x="30" y="18" width="40" height="8" rx="4" fill="#E2E8F0" stroke="${st}" stroke-width="3"/>
          <path d="M36 78 Q38 62 42 78 M58 78 Q62 60 66 78" stroke="#10B981" stroke-width="4" fill="none" stroke-linecap="round"/>
          <circle cx="48" cy="58" r="4" fill="#FFFFFF" opacity="0.8"/>
          <circle cx="56" cy="49" r="3" fill="#FFFFFF" opacity="0.8"/>
        `;
        break;
      case 'pencil':
        inner = `
          <g transform="rotate(-35 50 50)">
            <rect x="40" y="18" width="20" height="52" fill="#FACC15" stroke="${st}" stroke-width="3"/>
            <rect x="40" y="12" width="20" height="10" rx="3" fill="#F472B6" stroke="${st}" stroke-width="3"/>
            <polygon points="40,70 60,70 50,88" fill="#FDE68A" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
            <polygon points="46,81 54,81 50,88" fill="${st}"/>
          </g>
        `;
        break;
      case 'notebook':
        inner = `
          <rect x="24" y="14" width="54" height="72" rx="6" fill="#3B82F6" stroke="${st}" stroke-width="3"/>
          <rect x="34" y="26" width="34" height="16" rx="3" fill="#FFFFFF" stroke="${st}" stroke-width="2.5"/>
          <line x1="20" y1="26" x2="28" y2="26" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="20" y1="42" x2="28" y2="42" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="20" y1="58" x2="28" y2="58" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="20" y1="74" x2="28" y2="74" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
        `;
        break;
      case 'rabbit':
        inner = `
          <ellipse cx="38" cy="28" rx="8" ry="20" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <ellipse cx="62" cy="28" rx="8" ry="20" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <ellipse cx="38" cy="28" rx="4" ry="12" fill="#F9A8D4"/>
          <ellipse cx="62" cy="28" rx="4" ry="12" fill="#F9A8D4"/>
          <circle cx="50" cy="60" r="24" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <circle cx="42" cy="56" r="3.5" fill="${st}"/><circle cx="58" cy="56" r="3.5" fill="${st}"/>
          <polygon points="46,64 54,64 50,69" fill="#EC4899"/>
        `;
        break;
      case 'carrot':
        inner = `
          <path d="M44 26 L36 12 M50 26 L50 10 M56 26 L64 12" stroke="#10B981" stroke-width="5" stroke-linecap="round"/>
          <polygon points="34,28 66,28 50,88" fill="#F97316" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <line x1="41" y1="44" x2="54" y2="44" stroke="#C2410C" stroke-width="3" stroke-linecap="round"/>
          <line x1="45" y1="60" x2="55" y2="60" stroke="#C2410C" stroke-width="3" stroke-linecap="round"/>
        `;
        break;
      case 'hammer':
        inner = `
          <rect x="44" y="38" width="12" height="48" rx="4" fill="#D97706" stroke="${st}" stroke-width="3"/>
          <rect x="22" y="18" width="56" height="22" rx="5" fill="#64748B" stroke="${st}" stroke-width="3"/>
        `;
        break;
      case 'nail':
        inner = `
          <rect x="30" y="16" width="40" height="10" rx="4" fill="#94A3B8" stroke="${st}" stroke-width="3"/>
          <polygon points="44,26 56,26 54,74 50,88 46,74" fill="#CBD5E1" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
        break;
      case 'battery':
        inner = `
          <rect x="40" y="12" width="20" height="8" rx="2" fill="#94A3B8" stroke="${st}" stroke-width="3"/>
          <rect x="28" y="20" width="44" height="66" rx="7" fill="#10B981" stroke="${st}" stroke-width="3"/>
          <polygon points="52,32 39,54 50,54 46,74 62,48 50,48" fill="#FACC15" stroke="${st}" stroke-width="2" stroke-linejoin="round"/>
        `;
        break;
      case 'flashlight':
        inner = `
          <rect x="38" y="42" width="24" height="44" rx="5" fill="#2563EB" stroke="${st}" stroke-width="3"/>
          <polygon points="28,22 72,22 62,42 38,42" fill="#FACC15" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <line x1="36" y1="12" x2="32" y2="18" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
          <line x1="50" y1="8" x2="50" y2="16" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
          <line x1="64" y1="12" x2="68" y2="18" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
          <circle cx="50" cy="58" r="5" fill="#EF4444" stroke="${st}" stroke-width="2"/>
        `;
        break;
      case 'ship':
        inner = `
          <polygon points="16,58 84,58 72,80 28,80" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <line x1="50" y1="18" x2="50" y2="58" stroke="${st}" stroke-width="4"/>
          <polygon points="50,18 78,52 50,52" fill="#FFFFFF" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="46,24 24,52 46,52" fill="#FACC15" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
        break;
      case 'anchor':
        inner = `
          <circle cx="50" cy="22" r="9" fill="none" stroke="${st}" stroke-width="5"/>
          <line x1="50" y1="31" x2="50" y2="82" stroke="${st}" stroke-width="6" stroke-linecap="round"/>
          <line x1="32" y1="44" x2="68" y2="44" stroke="${st}" stroke-width="6" stroke-linecap="round"/>
          <path d="M22 62 A28 24 0 0 0 78 62" fill="none" stroke="${st}" stroke-width="6" stroke-linecap="round"/>
        `;
        break;
      case 'wateringcan':
        inner = `
          <rect x="26" y="42" width="40" height="38" rx="6" fill="#06B6D4" stroke="${st}" stroke-width="3"/>
          <path d="M26 48 A14 14 0 0 0 26 72" fill="none" stroke="${st}" stroke-width="5"/>
          <line x1="66" y1="62" x2="86" y2="38" stroke="#06B6D4" stroke-width="8" stroke-linecap="round"/>
          <line x1="66" y1="62" x2="86" y2="38" stroke="${st}" stroke-width="3" stroke-linecap="round"/>
          <circle cx="88" cy="36" r="6" fill="#FACC15" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'telescope':
        inner = `
          <line x1="48" y1="54" x2="28" y2="86" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="52" y1="54" x2="72" y2="86" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="50" y1="54" x2="50" y2="86" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <g transform="rotate(-24 50 42)">
            <rect x="18" y="34" width="60" height="16" rx="4" fill="#6366F1" stroke="${st}" stroke-width="3"/>
            <rect x="74" y="30" width="12" height="24" rx="3" fill="#F59E0B" stroke="${st}" stroke-width="3"/>
          </g>
        `;
        break;
      case 'star_obj':
        inner = renderShape({ shape: 'star', color: 'yellow', cx: 50, cy: 50, r: 34 });
        break;
      case 'planet':
        inner = `
          <circle cx="50" cy="50" r="24" fill="#8B5CF6" stroke="${st}" stroke-width="3"/>
          <ellipse cx="50" cy="52" rx="42" ry="11" transform="rotate(-20 50 52)" fill="none" stroke="#F59E0B" stroke-width="6"/>
        `;
        break;
      case 'moon':
        inner = renderShape({ shape: 'crescent', color: 'yellow', cx: 52, cy: 50, r: 32 });
        break;
      case 'bird':
        inner = `
          <ellipse cx="48" cy="56" rx="22" ry="16" fill="#38BDF8" stroke="${st}" stroke-width="3"/>
          <circle cx="64" cy="40" r="13" fill="#38BDF8" stroke="${st}" stroke-width="3"/>
          <polygon points="76,38 88,42 76,46" fill="#F59E0B" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="67" cy="38" r="2.8" fill="${st}"/>
          <polygon points="28,54 14,44 18,62" fill="#2563EB" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M40 54 Q52 44 58 58 Z" fill="#2563EB" stroke="${st}" stroke-width="2"/>
        `;
        break;
      case 'nest':
        inner = `
          <ellipse cx="42" cy="44" rx="8" ry="11" fill="#BAE6FD" stroke="${st}" stroke-width="2.5"/>
          <ellipse cx="58" cy="44" rx="8" ry="11" fill="#BAE6FD" stroke="${st}" stroke-width="2.5"/>
          <path d="M16 50 Q50 92 84 50 Z" fill="#B45309" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <path d="M24 58 Q50 70 76 58" stroke="#78350F" stroke-width="3" fill="none"/>
        `;
        break;
      case 'scissors':
        inner = `
          <line x1="36" y1="64" x2="76" y2="20" stroke="#94A3B8" stroke-width="7" stroke-linecap="round"/>
          <line x1="64" y1="64" x2="24" y2="20" stroke="#CBD5E1" stroke-width="7" stroke-linecap="round"/>
          <circle cx="32" cy="72" r="12" fill="none" stroke="#EF4444" stroke-width="5"/>
          <circle cx="68" cy="72" r="12" fill="none" stroke="#EF4444" stroke-width="5"/>
          <circle cx="50" cy="48" r="4" fill="${st}"/>
        `;
        break;
      case 'paper':
        inner = `
          <polygon points="24,14 62,14 78,30 78,86 24,86" fill="#FFFFFF" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="62,14 62,30 78,30" fill="#E2E8F0" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <line x1="34" y1="44" x2="66" y2="44" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
          <line x1="34" y1="58" x2="66" y2="58" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
          <line x1="34" y1="72" x2="54" y2="72" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
        `;
        break;
      case 'apple':
        inner = `
          <path d="M50 28 C34 22 20 36 22 56 C24 76 38 86 50 82 C62 86 76 76 78 56 C80 36 66 22 50 28 Z" fill="#EF4444" stroke="${st}" stroke-width="3"/>
          <line x1="50" y1="28" x2="54" y2="14" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
          <ellipse cx="62" cy="18" rx="9" ry="5" transform="rotate(-20 62 18)" fill="#10B981" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'tree':
        inner = `
          <rect x="42" y="58" width="16" height="30" rx="3" fill="#92400E" stroke="${st}" stroke-width="3"/>
          <circle cx="50" cy="36" r="24" fill="#10B981" stroke="${st}" stroke-width="3"/>
          <circle cx="34" cy="46" r="16" fill="#10B981" stroke="${st}" stroke-width="3"/>
          <circle cx="66" cy="46" r="16" fill="#10B981" stroke="${st}" stroke-width="3"/>
          <circle cx="50" cy="42" r="20" fill="#10B981"/>
        `;
        break;
      case 'car':
        inner = `
          <path d="M22 52 L32 32 H68 L78 52 Z" fill="#60A5FA" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <rect x="14" y="50" width="72" height="22" rx="7" fill="#2563EB" stroke="${st}" stroke-width="3"/>
          <circle cx="32" cy="72" r="10" fill="#334155" stroke="${st}" stroke-width="3"/>
          <circle cx="68" cy="72" r="10" fill="#334155" stroke="${st}" stroke-width="3"/>
          <circle cx="32" cy="72" r="4" fill="#E2E8F0"/><circle cx="68" cy="72" r="4" fill="#E2E8F0"/>
        `;
        break;
      case 'wheel':
        inner = `
          <circle cx="50" cy="50" r="34" fill="#334155" stroke="${st}" stroke-width="3"/>
          <circle cx="50" cy="50" r="18" fill="#E2E8F0" stroke="${st}" stroke-width="3"/>
          <circle cx="50" cy="50" r="6" fill="#64748B"/>
          <line x1="50" y1="32" x2="50" y2="68" stroke="#64748B" stroke-width="3"/>
          <line x1="32" y1="50" x2="68" y2="50" stroke="#64748B" stroke-width="3"/>
        `;
        break;
      case 'plane':
        inner = `
          <polygon points="50,14 58,40 86,54 86,62 58,56 56,76 68,84 68,88 50,84 32,88 32,84 44,76 42,56 14,62 14,54 42,40" fill="#38BDF8" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
        break;
      case 'balloon':
        inner = `
          <path d="M50 68 Q46 78 54 88" stroke="${st}" stroke-width="3" fill="none" stroke-linecap="round"/>
          <ellipse cx="50" cy="40" rx="22" ry="28" fill="#EC4899" stroke="${st}" stroke-width="3"/>
          <polygon points="45,67 55,67 50,73" fill="#EC4899" stroke="${st}" stroke-width="2"/>
          <ellipse cx="42" cy="30" rx="5" ry="9" fill="#FBCFE8" opacity="0.7"/>
        `;
        break;
      case 'butterfly':
        inner = `
          <ellipse cx="32" cy="40" rx="18" ry="15" fill="#A855F7" stroke="${st}" stroke-width="3"/>
          <ellipse cx="68" cy="40" rx="18" ry="15" fill="#A855F7" stroke="${st}" stroke-width="3"/>
          <ellipse cx="35" cy="62" rx="14" ry="12" fill="#EC4899" stroke="${st}" stroke-width="3"/>
          <ellipse cx="65" cy="62" rx="14" ry="12" fill="#EC4899" stroke="${st}" stroke-width="3"/>
          <rect x="46" y="28" width="8" height="48" rx="4" fill="${st}"/>
          <path d="M48 28 Q42 16 36 18 M52 28 Q58 16 64 18" stroke="${st}" stroke-width="3" fill="none" stroke-linecap="round"/>
        `;
        break;
      case 'book':
        inner = `
          <path d="M14 26 Q32 20 50 28 Q68 20 86 26 V76 Q68 70 50 78 Q32 70 14 76 Z" fill="#FFFFFF" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <line x1="50" y1="28" x2="50" y2="78" stroke="${st}" stroke-width="3"/>
          <line x1="22" y1="40" x2="42" y2="40" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
          <line x1="22" y1="54" x2="42" y2="54" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
          <line x1="58" y1="40" x2="78" y2="40" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
          <line x1="58" y1="54" x2="78" y2="54" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
        `;
        break;
      case 'clock':
        inner = `
          <circle cx="50" cy="50" r="34" fill="#FFFFFF" stroke="#2563EB" stroke-width="6"/>
          <circle cx="50" cy="50" r="34" fill="none" stroke="${st}" stroke-width="2"/>
          <line x1="50" y1="50" x2="50" y2="28" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="50" y1="50" x2="68" y2="50" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>
          <circle cx="50" cy="50" r="4" fill="${st}"/>
        `;
        break;
      case 'cup':
        inner = `
          <path d="M68 42 H78 A10 12 0 0 1 78 66 H68" fill="none" stroke="${st}" stroke-width="5"/>
          <path d="M22 36 H70 V68 A16 16 0 0 1 54 84 H38 A16 16 0 0 1 22 68 Z" fill="#F59E0B" stroke="${st}" stroke-width="3"/>
          <path d="M36 26 Q38 18 34 14 M50 26 Q52 18 48 14" stroke="#94A3B8" stroke-width="3" fill="none" stroke-linecap="round"/>
        `;
        break;
      case 'robot':
        inner = `
          <line x1="50" y1="14" x2="50" y2="28" stroke="${st}" stroke-width="4"/>
          <circle cx="50" cy="14" r="5" fill="#EF4444" stroke="${st}" stroke-width="2"/>
          <rect x="24" y="28" width="52" height="44" rx="10" fill="#60A5FA" stroke="${st}" stroke-width="3"/>
          <circle cx="38" cy="46" r="6" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <circle cx="62" cy="46" r="6" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <rect x="36" y="59" width="28" height="6" rx="3" fill="#FFFFFF" stroke="${st}" stroke-width="2"/>
          <rect x="34" y="72" width="32" height="14" rx="4" fill="#2563EB" stroke="${st}" stroke-width="3"/>
        `;
        break;
      case 'soup':
        inner = `
          <path d="M36 28 Q33 20 38 14 M50 26 Q47 18 52 12 M64 28 Q61 20 66 14" stroke="#94A3B8" stroke-width="3" fill="none" stroke-linecap="round"/>
          <ellipse cx="50" cy="46" rx="36" ry="12" fill="#38BDF8" stroke="${st}" stroke-width="3"/>
          <ellipse cx="50" cy="47" rx="30" ry="8.5" fill="#EA580C"/>
          <path d="M14 46 A36 30 0 0 0 86 46 Z" fill="#0284C7" stroke="${st}" stroke-width="3"/>
          <rect x="36" y="75" width="28" height="6" rx="3" fill="#0369A1" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'spoon':
        inner = `
          <g transform="rotate(-35 50 50)">
            <ellipse cx="50" cy="26" rx="14" ry="19" fill="#E2E8F0" stroke="${st}" stroke-width="3"/>
            <ellipse cx="47" cy="24" rx="6" ry="11" fill="#F8FAFC"/>
            <rect x="46" y="44" width="8" height="44" rx="4" fill="#CBD5E1" stroke="${st}" stroke-width="3"/>
          </g>
        `;
        break;
      case 'palette':
        inner = `
          <path d="M50 16 C26 16 12 34 16 56 C19 74 36 84 54 82 C64 81 68 73 63 66 C59 61 63 54 71 54 C82 54 88 44 84 32 C79 20 65 16 50 16 Z" fill="#FDE68A" stroke="${st}" stroke-width="3"/>
          <circle cx="48" cy="67" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2.5"/>
          <circle cx="30" cy="42" r="5.5" fill="#EF4444"/><circle cx="42" cy="29" r="5.5" fill="#2563EB"/>
          <circle cx="59" cy="29" r="5.5" fill="#10B981"/><circle cx="71" cy="39" r="5.5" fill="#8B5CF6"/>
          <line x1="22" y1="78" x2="78" y2="22" stroke="#92400E" stroke-width="4.5" stroke-linecap="round"/>
          <polygon points="78,22 86,16 81,26" fill="#EF4444" stroke="${st}" stroke-width="1.8"/>
        `;
        break;
      case 'easel':
        inner = `
          <line x1="34" y1="56" x2="24" y2="88" stroke="#92400E" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="66" y1="56" x2="76" y2="88" stroke="#92400E" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="50" y1="12" x2="50" y2="86" stroke="#92400E" stroke-width="4.5" stroke-linecap="round"/>
          <rect x="24" y="18" width="52" height="38" rx="3" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <rect x="18" y="54" width="64" height="6" rx="2" fill="#B45309" stroke="${st}" stroke-width="2.5"/>
        `;
        break;
      case 'wheat':
        inner = `
          <line x1="26" y1="84" x2="72" y2="20" stroke="#CA8A04" stroke-width="4" stroke-linecap="round"/>
          <ellipse cx="42" cy="62" rx="6" ry="11" transform="rotate(-15 42 62)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <ellipse cx="52" cy="66" rx="6" ry="11" transform="rotate(65 52 66)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <ellipse cx="51" cy="48" rx="6" ry="11" transform="rotate(-15 51 48)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <ellipse cx="61" cy="52" rx="6" ry="11" transform="rotate(65 61 52)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <ellipse cx="60" cy="34" rx="6" ry="11" transform="rotate(-15 60 34)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
          <ellipse cx="70" cy="38" rx="6" ry="11" transform="rotate(65 70 38)" fill="#FACC15" stroke="${st}" stroke-width="2"/>
        `;
        break;
      case 'bread':
        inner = `
          <ellipse cx="50" cy="54" rx="36" ry="20" fill="#D97706" stroke="${st}" stroke-width="3"/>
          <path d="M32 42 Q38 52 34 62 M48 40 Q54 50 50 62 M64 42 Q70 52 66 62" stroke="#FEF3C7" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        `;
        break;
      case 'mouse':
        inner = `
          <path d="M22 64 Q10 58 16 46" stroke="#F472B6" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <ellipse cx="48" cy="58" rx="24" ry="16" fill="#94A3B8" stroke="${st}" stroke-width="3"/>
          <circle cx="62" cy="44" r="9" fill="#CBD5E1" stroke="${st}" stroke-width="2.5"/>
          <circle cx="68" cy="54" r="3" fill="${st}"/>
          <circle cx="80" cy="58" r="3.5" fill="#F472B6"/>
        `;
        break;
      case 'cheese':
        inner = `
          <polygon points="16,66 84,66 84,36 34,24" fill="#FACC15" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="16,66 34,24 84,36 16,46" fill="#FEF08A" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="42" cy="55" r="5.5" fill="#CA8A04"/><circle cx="66" cy="52" r="7" fill="#CA8A04"/><circle cx="56" cy="60" r="3.5" fill="#CA8A04"/>
        `;
        break;
      case 'cat':
        inner = `
          <polygon points="26,38 22,16 40,28" fill="#F97316" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="74,38 78,16 60,28" fill="#F97316" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="50" cy="54" r="26" fill="#FB923C" stroke="${st}" stroke-width="3"/>
          <circle cx="40" cy="49" r="3.5" fill="${st}"/><circle cx="60" cy="49" r="3.5" fill="${st}"/>
          <polygon points="46,57 54,57 50,62" fill="#EC4899"/>
          <line x1="16" y1="54" x2="32" y2="57" stroke="${st}" stroke-width="2.2"/><line x1="16" y1="62" x2="32" y2="61" stroke="${st}" stroke-width="2.2"/>
          <line x1="84" y1="54" x2="68" y2="57" stroke="${st}" stroke-width="2.2"/><line x1="84" y1="62" x2="68" y2="61" stroke="${st}" stroke-width="2.2"/>
        `;
        break;
      case 'milkbowl':
        inner = `
          <ellipse cx="50" cy="48" rx="34" ry="11" fill="#E0F2FE" stroke="${st}" stroke-width="3"/>
          <ellipse cx="50" cy="49" rx="28" ry="7.5" fill="#FFFFFF"/>
          <path d="M16 48 L24 72 H76 L84 48 Z" fill="#38BDF8" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
        break;
      case 'backpack':
        inner = `
          <path d="M38 22 A12 10 0 0 1 62 22" fill="none" stroke="${st}" stroke-width="4.5"/>
          <rect x="24" y="24" width="52" height="60" rx="16" fill="#2563EB" stroke="${st}" stroke-width="3"/>
          <rect x="32" y="50" width="36" height="26" rx="8" fill="#EF4444" stroke="${st}" stroke-width="2.5"/>
          <line x1="36" y1="58" x2="64" y2="58" stroke="#FACC15" stroke-width="3"/>
        `;
        break;
      case 'ball':
        inner = `
          <circle cx="50" cy="50" r="32" fill="#FFFFFF" stroke="${st}" stroke-width="3"/>
          <polygon points="50,36 62,45 57,59 43,59 38,45" fill="${st}"/>
          <line x1="50" y1="36" x2="50" y2="18" stroke="${st}" stroke-width="3"/>
          <line x1="62" y1="45" x2="80" y2="39" stroke="${st}" stroke-width="3"/>
          <line x1="38" y1="45" x2="20" y2="39" stroke="${st}" stroke-width="3"/>
          <line x1="57" y1="59" x2="69" y2="75" stroke="${st}" stroke-width="3"/>
          <line x1="43" y1="59" x2="31" y2="75" stroke="${st}" stroke-width="3"/>
        `;
        break;
      case 'bicycle':
        inner = `
          <circle cx="26" cy="64" r="15" fill="none" stroke="${st}" stroke-width="4"/>
          <circle cx="74" cy="64" r="15" fill="none" stroke="${st}" stroke-width="4"/>
          <polyline points="26,64 44,40 68,40 50,64 26,64" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linejoin="round"/>
          <line x1="68" y1="40" x2="74" y2="64" stroke="#EF4444" stroke-width="3.5"/>
          <line x1="64" y1="30" x2="74" y2="30" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
          <line x1="38" y1="34" x2="48" y2="34" stroke="${st}" stroke-width="4" stroke-linecap="round"/>
        `;
        break;
      case 'cherry':
        inner = `
          <path d="M36 56 Q44 28 54 18 M64 58 Q58 32 54 18" fill="none" stroke="#15803D" stroke-width="3.5" stroke-linecap="round"/>
          <ellipse cx="62" cy="22" rx="10" ry="5" transform="rotate(20 62 22)" fill="#22C55E" stroke="${st}" stroke-width="2"/>
          <circle cx="34" cy="66" r="14" fill="#DC2626" stroke="${st}" stroke-width="2.8"/>
          <circle cx="64" cy="68" r="14" fill="#EF4444" stroke="${st}" stroke-width="2.8"/>
        `;
        break;
      case 'banana':
        inner = `
          <path d="M22 64 Q46 86 78 30 Q62 66 28 52 Z" fill="#FACC15" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        `;
        break;
      case 'strawberry':
        inner = `
          <path d="M50 82 C28 68 22 40 34 30 H66 C78 40 72 68 50 82 Z" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="34,30 44,20 50,28 56,20 66,30" fill="#16A34A" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="42" cy="46" r="2" fill="#FEF08A"/><circle cx="58" cy="46" r="2" fill="#FEF08A"/>
          <circle cx="50" cy="58" r="2" fill="#FEF08A"/><circle cx="44" cy="68" r="2" fill="#FEF08A"/><circle cx="56" cy="66" r="2" fill="#FEF08A"/>
        `;
        break;
      default:
        inner = renderShape({ shape: 'star', color: 'blue', cx: 50, cy: 50, r: 30 });
    }
    return `<g transform="translate(${cx - 50 * scale} ${cy - 50 * scale}) scale(${scale})">${inner}</g>`;
  }

  // --- MATHEMATICALLY EXACT ISOMETRIC 3D CUBE RENDERER ---
  // Coordinate system:
  //   +x goes down-right  (dx = +cos30 * s, dy = +sin30 * s)
  //   +y goes down-left   (dx = -cos30 * s, dy = +sin30 * s)
  //   +z goes straight UP (dx = 0, dy = -s)
  // Painter's order: sorted by (x + y + z) ascending!
  function renderIsoCubes(voxels, opts = {}) {
    const {
      width = 240,
      height = 200,
      cubeSize = 26,
      showViewArrow = null, // 'top' | 'front' | 'right' | null
      showBaseGrid = false,
      showUnitLegend = false,
      unitColor = null,
      gridW = 3,
      gridD = 3,
    } = opts;

    const dx = cubeSize * 0.866;
    const dy = cubeSize * 0.5;
    const dz = cubeSize;

    // Compute bounding box to auto-center structure cleanly
    const sorted = [...voxels].sort((a, b) => {
      const da = a.x + a.y + a.z;
      const db = b.x + b.y + b.z;
      if (da !== db) return da - db;
      if (a.z !== b.z) return a.z - b.z;
      return a.x - b.x;
    });

    function rawProj(x, y, z) {
      return {
        px: (x - y) * dx,
        py: (x + y) * dy - z * dz,
      };
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const samplePts = [];
    sorted.forEach((v) => {
      const p = rawProj(v.x, v.y, v.z);
      samplePts.push(
        { px: p.px - dx, py: p.py - dz },
        { px: p.px + dx, py: p.py + dy * 2 }
      );
    });
    if (showBaseGrid) {
      for (let gx = 0; gx <= gridW; gx++) {
        for (let gy = 0; gy <= gridD; gy++) {
          samplePts.push(rawProj(gx, gy, 0));
        }
      }
    }
    if (!samplePts.length) samplePts.push({ px: 0, py: 0 });
    samplePts.forEach((p) => {
      if (p.px < minX) minX = p.px;
      if (p.px > maxX) maxX = p.px;
      if (p.py < minY) minY = p.py;
      if (p.py > maxY) maxY = p.py;
    });

    const padTop = showViewArrow === 'top' ? 34 : 14;
    const padBottom = showViewArrow === 'front' || showViewArrow === 'right' ? 28 : 14;
    const legendReserve = showUnitLegend ? 96 : 0;
    const availH = height - padTop - padBottom;
    const cx = (width - legendReserve) / 2 - (minX + maxX) / 2;
    const cy = padTop + availH / 2 - (minY + maxY) / 2;

    const proj = (x, y, z) => {
      const p = rawProj(x, y, z);
      return { px: cx + p.px, py: cy + p.py };
    };

    let svg = '';

    // Optional base grid floor
    if (showBaseGrid) {
      for (let gx = 0; gx < gridW; gx++) {
        for (let gy = 0; gy < gridD; gy++) {
          const p0 = proj(gx, gy, 0);
          const p1 = proj(gx + 1, gy, 0);
          const p2 = proj(gx + 1, gy + 1, 0);
          const p3 = proj(gx, gy + 1, 0);
          // Shift down to bottom of z=0 cube (which is +dz/2? Wait: let's define cube bottom consistently!)
          // Actually let's check cube vertex positions below:
          // Cube at (x,y,z) top center is at proj(x,y,z) - wait let's define cube corners cleanly from (x,y,z) to (x+1,y+1,z+1)!
          svg += `<polygon points="${p0.px.toFixed(1)},${p0.py.toFixed(1)} ${p1.px.toFixed(1)},${p1.py.toFixed(1)} ${p2.px.toFixed(1)},${p2.py.toFixed(1)} ${p3.px.toFixed(1)},${p3.py.toFixed(1)}" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1.5"/>`;
        }
      }
    }

    // Draw each cube using exact 8-corner lattice [x..x+1, y..y+1, z..z+1]
    // Top face: z+1; Front-Left (+y) face: y+1; Front-Right (+x) face: x+1
    sorted.forEach((v) => {
      const col = getColor(v.color || 'cyan');
      // 7 visible vertices of cube [x..x+1, y..y+1, z..z+1]
      const t00 = proj(v.x,     v.y,     v.z + 1); // top-back
      const t10 = proj(v.x + 1, v.y,     v.z + 1); // top-right
      const t11 = proj(v.x + 1, v.y + 1, v.z + 1); // top-front
      const t01 = proj(v.x,     v.y + 1, v.z + 1); // top-left

      const b10 = proj(v.x + 1, v.y,     v.z);     // bottom-right
      const b11 = proj(v.x + 1, v.y + 1, v.z);     // bottom-front
      const b01 = proj(v.x,     v.y + 1, v.z);     // bottom-left

      const pt = (p) => `${p.px.toFixed(1)},${p.py.toFixed(1)}`;
      // Top face (brightest)
      svg += `<polygon points="${pt(t00)} ${pt(t10)} ${pt(t11)} ${pt(t01)}" fill="${col.light}" stroke="#1E293B" stroke-width="2" stroke-linejoin="round"/>`;
      // Front-left face (+y face, medium)
      svg += `<polygon points="${pt(t01)} ${pt(t11)} ${pt(b11)} ${pt(b01)}" fill="${col.fill}" stroke="#1E293B" stroke-width="2" stroke-linejoin="round"/>`;
      // Front-right face (+x face, darkest)
      svg += `<polygon points="${pt(t11)} ${pt(t10)} ${pt(b10)} ${pt(b11)}" fill="${col.dark}" stroke="#1E293B" stroke-width="2" stroke-linejoin="round"/>`;
    });

    // Clear Visual Perspective Viewing Arrow
    if (showViewArrow === 'top') {
      svg += `
        <g>
          <rect x="${width / 2 - 64}" y="4" width="128" height="24" rx="12" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>
          <text x="${width / 2}" y="20" text-anchor="middle" font-size="11.5" font-weight="800" fill="#B45309">ÜSTTEN BAKIŞ ↓</text>
        </g>
      `;
      // Also mark front edge gently so top-view orientation is 100% unambiguous
      const fStart = proj(0, gridD, 0);
      const fEnd = proj(gridW, gridD, 0);
      const fMidX = (fStart.px + fEnd.px) / 2 - 14;
      const fMidY = (fStart.py + fEnd.py) / 2 + 16;
      svg += `<text x="${fMidX.toFixed(1)}" y="${fMidY.toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">ÖN</text>`;
    } else if (showViewArrow === 'front') {
      // Arrow at bottom-left pointing up-right toward the +y face!
      svg += `
        <g>
          <path d="M 24 ${height - 20} L 56 ${height - 38}" stroke="#EF4444" stroke-width="5" stroke-linecap="round"/>
          <polygon points="64,${height - 43} 49,${height - 43} 56,${height - 29}" fill="#EF4444"/>
          <rect x="4" y="${height - 24}" width="84" height="22" rx="11" fill="#FEE2E2" stroke="#EF4444" stroke-width="1.8"/>
          <text x="46" y="${height - 9}" text-anchor="middle" font-size="11" font-weight="800" fill="#B91C1C">ÖNDEN 👁️</text>
        </g>
      `;
    } else if (showViewArrow === 'right') {
      // Arrow at bottom-right pointing up-left toward the +x face!
      svg += `
        <g>
          <path d="M ${width - 24} ${height - 20} L ${width - 56} ${height - 38}" stroke="#2563EB" stroke-width="5" stroke-linecap="round"/>
          <polygon points="${width - 64},${height - 43} ${width - 49},${height - 43} ${width - 56},${height - 29}" fill="#2563EB"/>
          <rect x="${width - 96}" y="${height - 24}" width="92" height="22" rx="11" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.8"/>
          <text x="${width - 50}" y="${height - 9}" text-anchor="middle" font-size="11" font-weight="800" fill="#1D4ED8">YANDAN 👁️</text>
        </g>
      `;
    }

    if (showUnitLegend) {
      const lCol = getColor(unitColor || (sorted[0] && sorted[0].color) || 'cyan');
      const lx = width - 92;
      const ly = 14;
      const s = 11;
      const udx = s * 0.866;
      const udy = s * 0.5;
      const ux = lx + 20;
      const uy = ly + 23;
      const pTop = `${ux},${(uy - s).toFixed(1)} ${(ux + udx).toFixed(1)},${(uy - udy).toFixed(1)} ${ux},${uy} ${(ux - udx).toFixed(1)},${(uy - udy).toFixed(1)}`;
      const pLeft = `${(ux - udx).toFixed(1)},${(uy - udy).toFixed(1)} ${ux},${uy} ${ux},${(uy + s).toFixed(1)} ${(ux - udx).toFixed(1)},${(uy + udy).toFixed(1)}`;
      const pRight = `${ux},${uy} ${(ux + udx).toFixed(1)},${(uy - udy).toFixed(1)} ${(ux + udx).toFixed(1)},${(uy + udy).toFixed(1)} ${ux},${(uy + s).toFixed(1)}`;
      svg += `
        <g>
          <rect x="${lx}" y="${ly}" width="86" height="46" rx="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.8"/>
          <polygon points="${pTop}" fill="${lCol.light}" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="${pLeft}" fill="${lCol.fill}" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="${pRight}" fill="${lCol.dark}" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/>
          <text x="${lx + 38}" y="${ly + 21}" font-size="10.5" font-weight="900" fill="#334155">→ 1 birim</text>
          <text x="${lx + 47}" y="${ly + 34}" font-size="10.5" font-weight="900" fill="#334155">küp</text>
        </g>
      `;
    }

    return svgWrap(svg, width, height);
  }

  // Render a 2D colored square grid (used for Perspektif options, Yansıma mosaics, Negatif tiles, Bellek grids)
  function renderColorGrid(grid, opts = {}) {
    const rows = grid.length;
    const cols = grid[0].length;
    const cell = opts.cellSize || 28;
    const pad = opts.pad || 8;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;
    const bg = opts.emptyColor || '#FFFFFF';
    const stroke = opts.stroke || '#334155';

    let inner = '';
    if (opts.frameBg) {
      inner += `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="10" fill="${opts.frameBg}" stroke="#CBD5E1" stroke-width="2"/>`;
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = grid[r][c];
        const x = pad + c * cell;
        const y = pad + r * cell;
        const fill = val ? getColor(val).fill : bg;
        if (val || !opts.hideEmpty) {
          inner += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${opts.cellRadius || 3}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
        } else {
          inner += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${opts.cellRadius || 3}" fill="none" stroke="#E2E8F0" stroke-width="1.5" stroke-dasharray="3 3"/>`;
        }
      }
    }
    if (opts.bottomLabel) {
      inner += `<text x="${w / 2}" y="${h + 12}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">${opts.bottomLabel}</text>`;
      return svgWrap(inner, w, h + 18);
    }
    return svgWrap(inner, w, h);
  }

  // Utility: random helpers
  const Rand = {
    int(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    },
    pick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    },
    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    sample(arr, n) {
      return Rand.shuffle(arr).slice(0, n);
    },
  };

  // Canonical Option Builder: Ensures 4 strictly unique options with shuffled A/B/C/D placement
  function buildOptions(correctItem, distractorItems) {
    const seen = new Set([correctItem.sig]);
    const finalItems = [{ ...correctItem, isCorrect: true }];
    for (const d of distractorItems) {
      if (finalItems.length >= 4) break;
      if (d && d.sig && !seen.has(d.sig)) {
        seen.add(d.sig);
        finalItems.push({ ...d, isCorrect: false });
      }
    }
    const shuffled = Rand.shuffle(finalItems);
    const correctIndex = shuffled.findIndex((x) => x.isCorrect);
    return {
      options: shuffled.map((x) => ({ svg: x.svg, label: x.label || '', sig: x.sig })),
      correctIndex,
      valid: shuffled.length === 4 && correctIndex >= 0,
    };
  }

  App.SVG = {
    PALETTE,
    MAIN_COLORS,
    SHAPE_NAMES,
    ICON_LABELS,
    getColor,
    svgWrap,
    shapePath,
    renderShape,
    renderCountShapes,
    renderAsymmetricFigure,
    transformGroup,
    renderIcon,
    renderIsoCubes,
    renderColorGrid,
    Rand,
    buildOptions,
  };
})(window);

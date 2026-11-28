// ภาพทั้งหมดวาดด้วย SVG ในโค้ด จึงคมทุกขนาดและไม่ต้องโหลดไฟล์ภาพ
import { $$, seeded, pick } from './util.js';

const n = (v) => Math.round(v * 10) / 10;
const BULBS = ['#ffd45c', '#ff6b7d', '#66d9ff', '#9dff9a', '#ffa0ee'];
let uid = 0;

export function tree({ seed = 7, bulbs = 34, decorate = true } = {}) {
  const r = seeded(seed);
  const id = `t${++uid}`;
  const tiers = [
    { top: 62, bottom: 176, half: 78 },
    { top: 118, bottom: 262, half: 114 },
    { top: 188, bottom: 354, half: 150 },
    { top: 270, bottom: 450, half: 184 },
  ];
  const tierPath = ({ top, bottom, half }) => {
    let d = `M200 ${top} C${200 + half * .3} ${top + 50} ${200 + half * .7} ${bottom - 34} ${200 + half} ${bottom - 8}`;
    const scallops = 6;
    for (let i = 1; i <= scallops; i++) {
      const x = 200 + half - (2 * half * i) / scallops;
      d += ` Q${n(x + half / scallops)} ${bottom + 22} ${n(x)} ${bottom - (i === scallops ? 8 : 0)}`;
    }
    return `${d} C${200 - half * .7} ${bottom - 34} ${200 - half * .3} ${top + 50} 200 ${top}Z`;
  };
  const foliage = [...tiers].reverse().map((t) => `<path d="${tierPath(t)}" fill="url(#${id}g)"/>
    <path d="M${200 - t.half * .5} ${t.bottom - 30}Q200 ${t.bottom - 2} ${200 + t.half * .55} ${t.bottom - 38}" fill="none" stroke="#e9f2ff" stroke-width="5" stroke-linecap="round" opacity=".28"/>`).join('');

  // สายไฟเป็นเส้นโค้งพาดบนต้น หลอดไฟวางตามเส้น เรียงจากล่างขึ้นบน
  const strands = [[48, 420, 356, 392], [76, 352, 322, 296], [112, 268, 298, 232], [128, 214, 272, 168], [158, 148, 244, 122]];
  const perStrand = Math.max(3, Math.round(bulbs / strands.length));
  let wires = '';
  const lights = [];
  strands.forEach(([x1, y1, x2, y2]) => {
    const cx = (x1 + x2) / 2, cy = Math.max(y1, y2) + 34;
    wires += `<path d="M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="#0f3a2c" stroke-width="2"/>`;
    for (let i = 0; i < perStrand; i++) {
      const t = (i + .5) / perStrand;
      const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2;
      const y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2;
      const color = BULBS[lights.length % BULBS.length];
      lights.push(`<g class="bulb" style="--delay:${n(-r() * 3)}s;--d:${n(2 + r() * 1.8)}s"><circle cx="${n(x)}" cy="${n(y + 4)}" r="13" fill="url(#${id}h${BULBS.indexOf(color)})"/><circle cx="${n(x)}" cy="${n(y + 4)}" r="4.6" fill="${color}"/><circle cx="${n(x - 1.4)}" cy="${n(y + 2.6)}" r="1.4" fill="#fff"/></g>`);
    }
  });

  const spots = [[172, 150], [232, 166], [150, 232], [214, 222], [262, 244], [112, 322], [190, 300], [252, 322], [296, 340], [88, 424], [156, 392], [236, 412], [318, 428], [180, 440]];
  const ornaments = !decorate ? '' : spots.map(([x, y], i) => {
    const c = ['#e0425c', '#f4b942', '#5aa9e6', '#f6f1ff'][i % 4];
    const size = 7 + r() * 4;
    if (i % 5 === 3) {
      const cane = `M${x + 5} ${y + 16}V${y - 6}a7 7 0 0 0-14 0v3`;
      return `<g transform="rotate(14 ${x} ${y})"><path d="${cane}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="${cane}" fill="none" stroke="#e0425c" stroke-width="6" stroke-dasharray="4 7"/></g>`;
    }
    return `<rect x="${x - 3}" y="${n(y - size - 4)}" width="6" height="5" fill="#d9a441"/><circle cx="${x}" cy="${y}" r="${n(size)}" fill="${c}"/><circle cx="${n(x - size * .35)}" cy="${n(y - size * .35)}" r="${n(size * .26)}" fill="#fff" opacity=".8"/>`;
  }).join('');

  const defs = BULBS.map((c, i) => `<radialGradient id="${id}h${i}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
  return `<svg viewBox="0 0 400 520" focusable="false"><defs>${defs}<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3aa579"/><stop offset=".5" stop-color="#1f7655"/><stop offset="1" stop-color="#0e4a39"/></linearGradient></defs>
    <rect x="178" y="436" width="44" height="66" rx="6" fill="#7a4c31"/>${foliage}${wires}${ornaments}${lights.join('')}
    <g class="tree-star"><circle cx="200" cy="60" r="44" fill="url(#${id}h0)"/><path d="M200 28l9.4 20.600 22.600 2.600-16.800 15.200 4.600 22.200L200 77.400l-19.800 11.200 4.600-22.200L168 51.200l22.600-2.600z" fill="#ffd45c" stroke="#fff3c4" stroke-width="3" stroke-linejoin="round"/></g></svg>`;
}

const giftBox = (x, y, w, h, body, ribbon) => `<g transform="translate(${x} ${y})">
  <ellipse cx="${w / 2}" cy="${h + 1}" rx="${w * .62}" ry="6" fill="#24366b" opacity=".4"/>
  <rect y="14" width="${w}" height="${h - 14}" rx="5" fill="${body}"/><rect x="-5" y="6" width="${w + 10}" height="16" rx="4" fill="${body}"/><rect x="-5" y="19" width="${w + 10}" height="4" fill="#000" opacity=".18"/>
  <rect x="${w / 2 - 6}" y="6" width="12" height="${h - 6}" fill="${ribbon}"/>
  <path d="M${w / 2} 7c-8-20-30-17-22-4 4 6 14 5 22 4zm0 0c8-20 30-17 22-4-4 6-14 5-22 4z" fill="${ribbon}"/><circle cx="${w / 2}" cy="7" r="5" fill="${ribbon}" stroke="#000" stroke-opacity=".15"/></g>`;

export const gifts = () => `<svg viewBox="0 0 620 130" focusable="false">
  ${giftBox(26, 44, 92, 74, '#c9364f', '#ffd27a')}${giftBox(122, 70, 60, 48, '#3f7fd1', '#fff')}
  ${giftBox(436, 66, 68, 52, '#8a5cc2', '#ffd27a')}${giftBox(508, 36, 86, 82, '#238563', '#ff8a9c')}</svg>`;

export function village() {
  const r = seeded(21);
  let houses = '';
  for (let x = -20, i = 0; x < 1200; i++) {
    const w = 82 + r() * 52, h = 54 + r() * 50, y = 210 - h;
    const wall = pick(['#3a55a0', '#47619f', '#524a92', '#33669a'], r);
    let windows = '';
    for (let col = 0; col < 2; col++) {
      const wx = x + w * (.2 + col * .4);
      windows += `<g class="window-light" style="--delay:${n(-r() * 6)}s;--d:${n(4 + r() * 4)}s"><rect x="${n(wx - 5)}" y="${n(y + 12)}" width="${n(w * .2 + 10)}" height="32" rx="12" fill="#ffc45c" opacity=".2"/><rect x="${n(wx)}" y="${n(y + 17)}" width="${n(w * .2)}" height="22" rx="3" fill="#ffd27a"/><path d="M${n(wx + w * .1)} ${n(y + 17)}v22M${n(wx)} ${n(y + 28)}h${n(w * .2)}" stroke="#8a5b2a" stroke-width="2"/></g>`;
    }
    houses += `<rect x="${n(x + w * .7)}" y="${n(y - 34)}" width="12" height="30" fill="${wall}"/><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h + 30)}" fill="${wall}"/>
      <path d="M${n(x - 9)} ${n(y + 4)}L${n(x + w / 2)} ${n(y - 36)}L${n(x + w + 9)} ${n(y + 4)}Z" fill="#14234f"/><path d="M${n(x - 9)} ${n(y + 2)}L${n(x + w / 2)} ${n(y - 38)}L${n(x + w + 9)} ${n(y + 2)}" fill="none" stroke="#dbe7ff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>${windows}`;
    x += w + 14 + r() * 26;
    if (i % 3 === 1) {
      houses += `<path d="M${n(x + 8)} 130l30 58h-14l22 38h-76l22-38h-14z" fill="#123c42"/>`;
      x += 52;
    }
  }
  return `<svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" focusable="false">${houses}</svg>`;
}

export function stars() {
  const r = seeded(99);
  const dots = Array.from({ length: 90 }, () => `<circle class="star" cx="${n(r() * 100)}%" cy="${n(r() * 68)}%" r="${n(.5 + r() * 1.5)}" fill="#fff6d8" style="--delay:${n(-r() * 6)}s;--d:${n(3 + r() * 5)}s"/>`);
  return `<svg width="100%" height="100%" focusable="false">${dots.join('')}</svg>`;
}

export const seal = () => `<svg viewBox="0 0 100 100" focusable="false">
  <g class="half half--l"><path d="M50 6C40 4 34 12 24 14S6 26 9 36 2 56 8 64s6 20 16 22 14 10 26 8l-5-18 8-12-9-14 10-14-8-12z" fill="#b92e48"/><path d="M50 22a28 28 0 0 0 0 56" fill="none" stroke="#8d1c33" stroke-width="4"/><path d="M50 34 38 52h6l-9 13h15z" fill="#ffd9a0"/></g>
  <g class="half half--r"><path d="M50 6c10-2 16 6 26 8s18 12 15 22 7 20 1 28-6 20-16 22-14 10-26 8l-5-18 8-12-9-14 10-14-8-12z" fill="#c4354f"/><path d="M50 22a28 28 0 0 1 0 56" fill="none" stroke="#8d1c33" stroke-width="4"/><path d="M50 34l12 18h-6l9 13H50z" fill="#ffd9a0"/></g></svg>`;

export const sprig = () => {
  const leaf = (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C8-16 22-6 34-14 34 2 46 6 56 0 46-6 34 18 22 12 14 20 6 6 0 0Z" fill="#247a5a" stroke="#17533e" stroke-width="2"/>`;
  return `<svg viewBox="0 0 140 100" focusable="false">${leaf(66, 46, 168)}${leaf(72, 46, 12)}${leaf(68, 50, 96)}<circle cx="66" cy="42" r="10" fill="#c9364f"/><circle cx="82" cy="50" r="9" fill="#b92e48"/><circle cx="66" cy="59" r="9" fill="#d8455e"/><g fill="#fff" opacity=".75"><circle cx="63" cy="39" r="2.600"/><circle cx="79" cy="47" r="2.400"/><circle cx="63" cy="56" r="2.400"/></g></svg>`;
};

// ---------- กล่องของขวัญในฉากสุดท้าย ----------
export const BOX_COLORS = [
  { body: '#c9364f', dark: '#9c2239', accent: '#fff1d6', ribbon: '#ffcf5c' },
  { body: '#23845f', dark: '#155c41', accent: '#d8ffe9', ribbon: '#ff6f83' },
  { body: '#3f6fd0', dark: '#2a4f9e', accent: '#e3edff', ribbon: '#ffe17a' },
  { body: '#7c4fbd', dark: '#58348a', accent: '#f1e5ff', ribbon: '#7fe3d0' },
  { body: '#f2ead8', dark: '#cdbf9e', accent: '#d9485f', ribbon: '#1f7a58' },
  { body: '#e8799b', dark: '#bd5276', accent: '#fff0f5', ribbon: '#fff3b0' },
];
export const BOX_PATTERNS = {
  dots: (c) => `<circle cx="12" cy="12" r="6" fill="${c}"/><circle cx="34" cy="34" r="6" fill="${c}"/>`,
  stripes: (c) => `<path d="M-4 12 12-4M-4 44 44-4M32 48 48 32" stroke="${c}" stroke-width="9"/>`,
  stars: (c) => `<path d="M22 8l3.600 8.400 9 .800-6.800 6 2 9L22 27.400 14.200 32l2-9-6.800-6 9-.8z" fill="${c}"/>`,
  snowflakes: (c) => `<path d="M22 8v28M10 15l24 14M10 29l24-14" stroke="${c}" stroke-width="3.500" stroke-linecap="round"/>`,
  checks: (c) => `<path d="M0 0h22v22H0zM22 22h22v22H22z" fill="${c}" opacity=".55"/>`,
};

export function giftbox({ color = pick(BOX_COLORS), pattern = pick(Object.keys(BOX_PATTERNS)) } = {}) {
  const id = `g${++uid}`;
  const rays = Array.from({ length: 14 }, (_, i) => `<path d="M250 250 232 20h36z" transform="rotate(${(360 / 14) * i} 250 250)" fill="url(#${id}ray)"/>`).join('');
  const bow = `<path d="M250 224c-24-66-106-60-80-16 14 24 52 20 80 16zm0 0c24-66 106-60 80-16-14 24-52 20-80 16z" fill="${color.ribbon}" stroke="${color.dark}" stroke-width="4"/><path d="M246 226l-34 38 20-4 6 18 16-48zm8 0l34 38-20-4-6 18-16-48z" fill="${color.ribbon}"/><ellipse cx="250" cy="224" rx="19" ry="15" fill="${color.ribbon}" stroke="${color.dark}" stroke-width="4"/>`;
  return `<svg viewBox="0 0 500 500" focusable="false" data-pattern="${pattern}" data-color="${color.body}">
    <defs><pattern id="${id}p" width="44" height="44" patternUnits="userSpaceOnUse">${BOX_PATTERNS[pattern](color.accent)}</pattern>
      <radialGradient id="${id}glow"><stop offset="0" stop-color="#fffbe6"/><stop offset=".35" stop-color="#ffdc85" stop-opacity=".85"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}ray" gradientUnits="userSpaceOnUse" cx="250" cy="250" r="236"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient></defs>
    <g class="gb-rays">${rays}</g>
    <g class="gb-box"><g class="gb-wobble">
      <ellipse cx="250" cy="456" rx="170" ry="18" fill="#02071c" opacity=".45"/>
      <ellipse cx="250" cy="266" rx="128" ry="26" fill="#3a1522"/>
      <rect x="122" y="266" width="256" height="188" rx="14" fill="${color.body}"/><rect x="122" y="266" width="256" height="188" rx="14" fill="url(#${id}p)" opacity=".6"/>
      <rect x="318" y="266" width="60" height="188" rx="12" fill="${color.dark}" opacity=".38"/>
      <rect x="228" y="266" width="44" height="188" fill="${color.ribbon}"/>
    </g></g>
    <ellipse class="gb-glow" cx="250" cy="258" rx="190" ry="150" fill="url(#${id}glow)"/>
    <g class="gb-prize"><circle cx="250" cy="208" r="70" fill="url(#${id}glow)"/><path d="M250 138l21 46 50 6-37 34 10 50-44-25-44 25 10-50-37-34 50-6z" fill="#ffd45c" stroke="#fff6cf" stroke-width="7" stroke-linejoin="round"/><g fill="#6b4300"><circle cx="233" cy="207" r="5"/><circle cx="267" cy="207" r="5"/></g><path d="M236 223q14 13 28 0" fill="none" stroke="#6b4300" stroke-width="5" stroke-linecap="round"/></g>
    <g class="gb-box"><g class="gb-wobble"><g class="gb-lid">
      <rect x="106" y="228" width="288" height="56" rx="12" fill="${color.body}"/><rect x="106" y="228" width="288" height="56" rx="12" fill="url(#${id}p)" opacity=".6"/><rect x="106" y="270" width="288" height="14" rx="6" fill="${color.dark}" opacity=".5"/>
      <rect x="226" y="228" width="48" height="56" fill="${color.ribbon}"/>${bow}
    </g></g></g></svg>`;
}

const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${paths}</svg>`;
export const ICONS = {
  pencil: icon('<path d="M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>'),
  brush: icon('<path d="M20 4c-5 2-9 6-11 9l3 3c3-2 7-7 8-12zM9 14c-3 0-3 4-6 5 3 2 8 1 8-3"/>'),
  eraser: icon('<path d="M4 15 14 5l6 6-8 8H8zM9 10l6 6M12 19h9"/>'),
  bucket: icon('<path d="M5 11l7-7 7 7-7 7zM5 11h14M12 4 9 2M20 15s2 2.500 2 4a2 2 0 0 1-4 0c0-1.500 2-4 2-4z"/>'),
  undo: icon('<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>'),
  redo: icon('<path d="m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3"/>'),
  note: icon('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
};

export function mountArt() {
  const makers = { stars, village, gifts, seal, sprig, 'home-tree': () => tree({ seed: 7, bulbs: 40 }), 'loading-tree': () => tree({ seed: 3, bulbs: 25 }) };
  $$('[data-art]').forEach((el) => { const make = makers[el.dataset.art]; if (make) el.innerHTML = make(); });
  $$('[data-icon]').forEach((el) => { el.innerHTML = ICONS[el.dataset.icon]; });
}

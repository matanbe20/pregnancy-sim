// Size-comparison illustrations, drawn as small flat SVGs with soft gradients (viewBox 120×120).

type Stop = [number, string];
const stops = (s: Stop[]) => s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
const rg = (id: string, s: Stop[], cx = 0.36, cy = 0.3, r = 0.8) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
const lg = (id: string, s: Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const shadow = (rx = 32, cy = 108) => `<ellipse cx="60" cy="${cy}" rx="${rx}" ry="5" fill="#5b2a4a" opacity=".1"/>`;
const shine = (cx: number, cy: number, rx: number, ry: number, rot = -30, o = 0.45) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity="${o}"/>`;
const leaf = (x: number, y: number, rot: number, s = 1, c = '#6fbf4a', vein = '#4f9a33') =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0C8-10 23-10 31 0C23 10 8 10 0 0Z" fill="${c}"/><path d="M3 0L27 0" stroke="${vein}" stroke-width="1.4" stroke-linecap="round"/></g>`;
const stem = (d: string, c = '#7a4a2a', w = 4) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

function magnifier(id: string, inner: string) {
  return `<defs>${rg(id + 'l', [[0, '#ffffff'], [1, '#f6eef6']], 0.4, 0.35, 0.8)}<clipPath id="${id}c"><circle cx="54" cy="52" r="34"/></clipPath></defs>
  ${shadow(28, 110)}
  <line x1="80" y1="78" x2="104" y2="102" stroke="#b892ad" stroke-width="11" stroke-linecap="round"/>
  <circle cx="54" cy="52" r="36" fill="url(#${id}l)" stroke="#d8c3d4" stroke-width="6"/>
  <g clip-path="url(#${id}c)">${inner}</g>
  ${shine(40, 36, 12, 6, -35, 0.7)}`;
}

function seeds(n: number, draw: (x: number, y: number, r: number) => string) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, d = 6 + 21 * Math.sqrt((i + 0.5) / n);
    s += draw(54 + Math.cos(a) * d, 52 + Math.sin(a) * d, (a * 57) % 360);
  }
  return s;
}

const F: Record<string, () => string> = {
  egg: () => {
    let corona = '';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, r = 41 + (i % 3) * 3;
      corona += `<circle cx="${60 + Math.cos(a) * r}" cy="${57 + Math.sin(a) * r}" r="${5 + (i % 2) * 1.5}" fill="#f9d9c2" opacity=".85"/>`;
    }
    return `<defs>${rg('egc', [[0, '#fff8ef'], [0.7, '#fbe2cf'], [1, '#f2c4ad']])}</defs>
    ${corona}
    <circle cx="60" cy="57" r="33" fill="#fff6ee" stroke="#f4cdb5" stroke-width="5"/>
    <circle cx="60" cy="57" r="27" fill="url(#egc)"/>
    <circle cx="67" cy="51" r="7" fill="#e9a3ad" opacity=".75"/>
    ${shine(48, 44, 8, 4, -35, 0.8)}`;
  },
  pin: () => `${shadow(26)}
    <line x1="34" y1="96" x2="78" y2="40" stroke="#b9bcc6" stroke-width="4" stroke-linecap="round"/>
    <line x1="35" y1="94" x2="76" y2="42" stroke="#fff" stroke-width="1.2" opacity=".7"/>
    <defs>${rg('pnh', [[0, '#ff9aa8'], [1, '#d63a5c']])}</defs>
    <circle cx="82" cy="35" r="13" fill="url(#pnh)"/>${shine(78, 30, 4, 2.5)}
    <circle cx="34" cy="96" r="1.6" fill="#e8738a"/>`,
  poppy: () => magnifier('pop', seeds(26, (x, y, r) =>
    `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.8" transform="rotate(${r} ${x} ${y})" fill="#4a4e69"/>`)),
  sesame: () => magnifier('ses', seeds(14, (x, y, r) =>
    `<path d="M0-6C4-3 4 3 0 6C-4 3-4-3 0-6Z" transform="translate(${x} ${y}) rotate(${r}) scale(1.15)" fill="#f3dfb5" stroke="#d6b77c" stroke-width=".8"/>`)),
  lentil: () => magnifier('len', seeds(9, (x, y) =>
    `<ellipse cx="${x}" cy="${y}" rx="8" ry="6.5" fill="#e98b4f"/><ellipse cx="${x - 2}" cy="${y - 2}" rx="3" ry="1.8" fill="#fff" opacity=".35"/>`)),
  blueberry: () => {
    const berry = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#bbg)"/>
      <path d="M${x} ${y - r * 0.55}l2 3.5h4l-3.2 2.4 1.2 3.8-4-2.4-4 2.4 1.2-3.8-3.2-2.4h4z" fill="#2a2556" opacity=".85"/>
      ${shine(x - r * 0.35, y - r * 0.15, r * 0.25, r * 0.14, -40, 0.35)}`;
    return `<defs>${rg('bbg', [[0, '#8fa2ef'], [0.6, '#4f5bb5'], [1, '#272a6b']])}</defs>${shadow(36)}
      ${berry(40, 80, 22)}${berry(80, 78, 24)}${berry(60, 46, 23)}`;
  },
  raspberry: () => {
    let d = '';
    const rows = [[3, 30], [4, 42], [5, 54], [5, 66], [4, 78], [3, 89]];
    rows.forEach(([n, y], ri) => {
      for (let i = 0; i < n; i++) {
        const x = 60 + (i - (n - 1) / 2) * 12.5 + (ri % 2) * 1.5;
        d += `<circle cx="${x}" cy="${y}" r="7.5" fill="url(#rsp)"/><circle cx="${x - 2.4}" cy="${y - 2.4}" r="1.8" fill="#fff" opacity=".55"/>`;
      }
    });
    return `<defs>${rg('rsp', [[0, '#ff8aa0'], [0.6, '#e2335a'], [1, '#a3133a']])}</defs>${shadow(28)}${d}
      ${leaf(60, 24, -150, 0.6, '#5fae45')}${leaf(60, 24, -30, 0.6, '#5fae45')}${leaf(60, 24, -90, 0.45, '#78c45a')}`;
  },
  cherry: () => `<defs>${rg('chg', [[0, '#ff7d8c'], [0.55, '#d9203f'], [1, '#86051f']])}</defs>${shadow(34)}
    ${stem('M44 70C46 46 58 30 70 18')}${stem('M78 74C78 50 74 32 70 18')}
    ${leaf(70, 18, -20, 0.9)}
    <circle cx="42" cy="80" r="19" fill="url(#chg)"/><circle cx="80" cy="82" r="19" fill="url(#chg)"/>
    ${shine(35, 73, 6, 3.5)}${shine(73, 75, 6, 3.5)}`,
  date: () => `<defs>${lg('dtg', [[0, '#c8742c'], [0.5, '#8d4316'], [1, '#4f2008']], 0, 0, 1, 1)}</defs>${shadow(22)}
    <ellipse cx="60" cy="60" rx="21" ry="38" fill="url(#dtg)" transform="rotate(18 60 60)"/>
    <path d="M52 40c4 8 3 18-2 26M66 48c3 10 1 20-4 28M58 76c4 4 8 6 12 5" stroke="#3d1806" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round"/>
    ${shine(50, 40, 6, 11, 18, 0.35)}
    <ellipse cx="72" cy="24" rx="5" ry="3" fill="#e6c79c" transform="rotate(18 72 24)"/>`,
  fig: () => `<defs>${rg('fgg', [[0, '#b57bb8'], [0.55, '#6d2f74'], [1, '#3c1440']])}</defs>${shadow(30)}
    <path d="M60 22C64 22 66 30 70 38C86 50 92 66 88 82C84 98 70 104 60 104C50 104 36 98 32 82C28 66 34 50 50 38C54 30 56 22 60 22Z" fill="url(#fgg)"/>
    ${stem('M60 24L62 12', '#5d7a3a', 5)}
    ${shine(46, 62, 6, 16, 15, 0.3)}
    <path d="M60 100c-1-2 1-3 0-5" stroke="#2a0c2d" stroke-width="2" fill="none"/>`,
  lime: () => `<defs>${rg('lmg', [[0, '#c6ef7a'], [0.6, '#6bbd3a'], [1, '#2f7a1e']])}</defs>${shadow(34)}
    <ellipse cx="60" cy="66" rx="38" ry="31" fill="url(#lmg)"/>
    <ellipse cx="23" cy="66" rx="4" ry="5" fill="#4a9a2c"/><ellipse cx="97" cy="66" rx="3" ry="4" fill="#4a9a2c"/>
    ${shine(46, 52, 12, 6)}${leaf(62, 36, -60, 0.9)}`,
  lemon: () => `<defs>${rg('lmn', [[0, '#fffbb0'], [0.6, '#ffe03a'], [1, '#e2a800']])}</defs>${shadow(36)}
    <path d="M16 66C16 58 22 54 28 50C40 38 80 38 92 50C98 54 104 58 104 66C104 74 98 78 92 82C80 94 40 94 28 82C22 78 16 74 16 66Z" fill="url(#lmn)"/>
    ${shine(46, 54, 14, 6)}${leaf(70, 42, -55, 0.8)}`,
  peach: () => `<defs>${rg('pcg', [[0, '#ffe2a8'], [0.45, '#ffaa72'], [1, '#e2515f']], 0.3, 0.32)}</defs>${shadow(36)}
    <path d="M60 32C82 26 100 44 98 68C96 92 78 104 60 104C42 104 24 92 22 68C20 44 38 26 60 32Z" fill="url(#pcg)"/>
    <path d="M60 34C54 52 54 80 60 102" stroke="#c94a4f" stroke-width="2.5" fill="none" opacity=".45"/>
    ${stem('M60 34L62 24', '#7a4a2a', 4)}${leaf(62, 26, -25, 0.95)}${shine(42, 56, 9, 5)}`,
  apple: () => `<defs>${rg('apg', [[0, '#ff9b8f'], [0.5, '#ec2f3f'], [1, '#9a0d22']], 0.32, 0.3)}</defs>${shadow(36)}
    <path d="M60 36C70 26 98 28 100 60C102 88 84 106 72 104C66 103 64 100 60 100C56 100 54 103 48 104C36 106 18 88 20 60C22 28 50 26 60 36Z" fill="url(#apg)"/>
    ${stem('M60 38C60 30 62 24 66 18', '#6b3e1f', 4)}${leaf(64, 26, -30, 0.95)}${shine(40, 54, 8, 13, 20, 0.4)}`,
  avocado: () => `<defs>${rg('avs', [[0, '#7aa63a'], [1, '#2c4a12']])}${rg('avf', [[0, '#f4f7c0'], [0.6, '#cfe48a'], [1, '#93c04e']], 0.5, 0.5, 0.6)}${rg('avp', [[0, '#c98a5a'], [1, '#6e3a18']])}</defs>${shadow(40)}
    <path d="M38 24C48 24 52 40 58 52C66 66 66 86 54 98C44 108 22 106 16 90C10 74 22 62 26 46C30 32 30 24 38 24Z" fill="url(#avs)"/>
    <path d="M78 26C88 26 92 42 98 54C106 68 106 88 94 100C84 110 62 108 56 92C50 76 62 64 66 48C70 34 70 26 78 26Z" fill="#2f5214"/>
    <path d="M78 31C86 31 89 44 94 55C100 67 100 85 91 95C83 103 66 102 61 90C56 78 66 66 69 52C72 40 72 31 78 31Z" fill="url(#avf)"/>
    <circle cx="80" cy="78" r="13" fill="url(#avp)"/>${shine(76, 73, 4, 2.5, -30, 0.5)}`,
  pomegranate: () => `<defs>${rg('pmg', [[0, '#ff8a8a'], [0.55, '#d8263c'], [1, '#7c0b1d']], 0.34, 0.32)}</defs>${shadow(38)}
    <circle cx="60" cy="66" r="38" fill="url(#pmg)"/>
    <path d="M48 32L50 20 54 28 60 16 66 28 70 20 72 32Z" fill="#a8172e"/><path d="M50 32h20" stroke="#7c0b1d" stroke-width="3"/>
    ${shine(44, 52, 10, 6)}`,
  sweetpotato: () => `<defs>${lg('spg', [[0, '#d97a5c'], [0.5, '#a54a54'], [1, '#6e2946']], 0, 0, 0.3, 1)}</defs>${shadow(44)}
    <path d="M12 70C14 56 30 44 56 42C82 40 104 50 108 62C112 76 96 86 70 88C40 90 10 86 12 70Z" fill="url(#spg)"/>
    <path d="M36 54c2 4 2 8 0 12M64 50c2 5 2 10 0 14M86 56c2 4 2 8 0 12" stroke="#5a1f37" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>
    ${shine(46, 52, 14, 4, -5, 0.3)}`,
  mango: () => `<defs>${rg('mgg', [[0, '#ffe36e'], [0.45, '#ffad3b'], [0.8, '#ef5a3c'], [1, '#c23a2a']], 0.3, 0.35, 0.9)}${lg('mgl', [[0, '#7cbf3f'], [1, '#7cbf3f00']], 1, 0, 0.5, 0.5)}</defs>${shadow(38)}
    <path d="M28 52C34 30 62 22 82 32C104 44 108 72 92 92C78 108 46 108 32 92C24 82 24 66 28 52Z" fill="url(#mgg)"/>
    <path d="M28 52C34 30 62 22 82 32C104 44 108 72 92 92C78 108 46 108 32 92C24 82 24 66 28 52Z" fill="url(#mgl)" opacity=".7"/>
    ${stem('M80 32L86 22', '#6b3e1f', 4)}${shine(44, 52, 12, 6)}`,
  banana: () => `<defs>${lg('bng', [[0, '#fff3a0'], [0.5, '#ffd93a'], [1, '#e5a91a']], 0, 0, 0, 1)}</defs>${shadow(44)}
    <path d="M16 46C24 76 54 96 86 88C98 85 106 76 108 66C100 74 84 80 66 76C44 72 30 58 24 42C22 36 14 38 16 46Z" fill="url(#bng)"/>
    <path d="M24 44C30 60 46 72 66 76" stroke="#d9a21c" stroke-width="2" fill="none" opacity=".6"/>
    <path d="M14 42l6-6 6 4-4 6z" fill="#6b4a1f"/><circle cx="107" cy="66" r="3" fill="#4a3216"/>
    ${shine(40, 68, 10, 3, 35, 0.4)}`,
  carrot: () => `<defs>${lg('crg', [[0, '#ffb35c'], [1, '#e8650c']], 0, 0, 1, 0)}</defs>${shadow(26, 110)}
    <path d="M42 30C54 26 68 26 78 30C80 52 70 84 62 104C60 108 58 108 57 104C50 82 40 52 42 30Z" fill="url(#crg)"/>
    <path d="M46 44h10M64 52h10M50 64h8M62 74h8M54 86h6" stroke="#c4560a" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    ${leaf(60, 30, -110, 0.8, '#5fae45')}${leaf(60, 30, -70, 0.8, '#78c45a')}${leaf(60, 30, -90, 0.95, '#4f9a33')}
    ${shine(52, 46, 3, 10, 0, 0.35)}`,
  papaya: () => {
    let s = '';
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, d = 3 + 7 * Math.sqrt(i / 18);
      s += `<circle cx="${60 + Math.cos(a) * d * 1.1}" cy="${66 + Math.sin(a) * d * 2.1}" r="3" fill="#2a1f1a"/>`;
    }
    return `<defs>${rg('ppf', [[0, '#ffc07a'], [1, '#ff7f3a']], 0.5, 0.5, 0.6)}</defs>${shadow(36)}
      <ellipse cx="60" cy="64" rx="34" ry="46" fill="#7fae3c"/><ellipse cx="60" cy="64" rx="30" ry="42" fill="#ffd56b"/>
      <ellipse cx="60" cy="64" rx="27" ry="39" fill="url(#ppf)"/><ellipse cx="60" cy="66" rx="12" ry="24" fill="#e8642a"/>${s}`;
  },
  grapefruit: () => {
    let seg = '';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2;
      seg += `<path d="M78 70L${78 + Math.cos(a + 0.06) * 24} ${70 + Math.sin(a + 0.06) * 24}A24 24 0 0 1 ${78 + Math.cos(b - 0.06) * 24} ${70 + Math.sin(b - 0.06) * 24}Z" fill="#ff7b72"/>`;
    }
    return `<defs>${rg('gfg', [[0, '#ffd7a0'], [0.6, '#ff9a6b'], [1, '#e2604a']])}</defs>${shadow(44)}
      <circle cx="40" cy="60" r="30" fill="url(#gfg)"/>${shine(30, 48, 8, 5)}
      <circle cx="78" cy="70" r="30" fill="#ffb07a"/><circle cx="78" cy="70" r="27" fill="#ffe8d6"/>${seg}`;
  },
  corn: () => {
    let k = '';
    for (let r = 0; r < 9; r++) for (let c = -2; c <= 2; c++) {
      const y = 30 + r * 8, w = 1 - Math.abs(r - 4) / 12;
      k += `<rect x="${60 + c * 7.6 * w - 3.2}" y="${y}" width="6.4" height="6.6" rx="2.6" fill="${(r + c) % 3 ? '#ffd33f' : '#ffe170'}"/>`;
    }
    return `${shadow(30)}<ellipse cx="60" cy="64" rx="22" ry="42" fill="#f2b51f"/>${k}
      <path d="M38 104C30 80 32 56 44 40C42 62 48 84 60 104Z" fill="#7cbf4f"/><path d="M82 104C90 80 88 56 76 40C78 62 72 84 60 104Z" fill="#5fa83c"/>`;
  },
  cauliflower: () => {
    let f = '';
    const pts = [[60, 40, 14], [42, 48, 13], [78, 48, 13], [32, 62, 12], [88, 62, 12], [50, 58, 14], [70, 58, 14], [60, 70, 13], [42, 72, 11], [78, 72, 11]];
    for (const [x, y, r] of pts) f += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#cfg)"/>`;
    return `<defs>${rg('cfg', [[0, '#fffdf2'], [0.7, '#f4ead0'], [1, '#d9c99e']])}</defs>${shadow(40)}
      <path d="M14 70C26 92 44 104 60 104C76 104 94 92 106 70C94 80 80 84 60 84C40 84 26 80 14 70Z" fill="#6fae4a"/>${f}
      <path d="M22 76C34 98 50 102 60 102C40 92 30 84 22 76Z" fill="#8cc865"/>`;
  },
  lettuce: () => `<defs>${rg('ltg', [[0, '#e9f9b8'], [0.6, '#a6dc6a'], [1, '#5fae45']])}</defs>${shadow(42)}
    <circle cx="60" cy="64" r="40" fill="#5fae45"/><circle cx="56" cy="62" r="33" fill="#86c95a"/><circle cx="62" cy="64" r="25" fill="url(#ltg)"/>
    <path d="M60 64C50 50 44 40 40 30M60 64C72 52 80 44 86 36M60 64C56 80 50 90 42 98M60 64C72 76 80 84 90 90" stroke="#e8f6d2" stroke-width="2.4" fill="none" opacity=".8"/>`,
  broccoli: () => {
    let f = '';
    const pts = [[60, 34, 15], [40, 42, 14], [80, 42, 14], [30, 58, 12], [90, 58, 12], [50, 52, 14], [70, 52, 14], [60, 62, 12]];
    for (const [x, y, r] of pts) f += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#brg)"/>`;
    return `<defs>${rg('brg', [[0, '#7cc05a'], [0.7, '#3f8a34'], [1, '#2a6024']])}</defs>${shadow(26)}
      <path d="M50 64L46 100C52 106 68 106 74 100L70 64Z" fill="#a8d77a"/><path d="M56 66L54 100M64 66L66 100" stroke="#8cc865" stroke-width="2"/>${f}`;
  },
  eggplant: () => `<defs>${lg('egp', [[0, '#a77cd6'], [0.5, '#6a3a9c'], [1, '#341650']], 0, 0, 1, 1)}</defs>${shadow(40)}
    <path d="M30 40C40 32 54 36 62 46C74 60 96 70 102 86C108 104 86 110 66 100C46 90 30 74 24 58C22 50 24 44 30 40Z" fill="url(#egp)"/>
    <path d="M18 36C24 30 34 28 40 32C38 38 34 44 26 46C22 42 20 40 18 36Z" fill="#4f8f34"/>${stem('M24 36L12 28', '#4f8f34', 5)}
    ${shine(50, 54, 12, 4, 35, 0.35)}`,
  butternut: () => `<defs>${rg('bng2', [[0, '#ffe2b0'], [0.6, '#f2b56a'], [1, '#c98238']])}</defs>${shadow(34)}
    <path d="M50 22C60 20 70 22 70 34C70 46 66 52 72 60C88 72 92 88 82 100C72 110 48 110 38 100C28 88 32 72 48 60C54 52 50 46 50 34Z" fill="url(#bng2)"/>
    ${stem('M60 22L60 12', '#7a5a2a', 6)}${shine(48, 74, 6, 12, 15, 0.35)}`,
  cabbage: () => `<defs>${rg('cbg', [[0, '#e6f7c9'], [0.6, '#a8d98a'], [1, '#5e9f4d']])}</defs>${shadow(42)}
    <circle cx="60" cy="64" r="42" fill="url(#cbg)"/>
    <path d="M60 104C52 84 52 54 60 22M60 104C40 90 26 72 22 52M60 104C80 90 94 72 98 52M60 70C48 64 38 56 30 44M60 70C72 64 82 56 90 44" stroke="#f3fbe8" stroke-width="2.6" fill="none" opacity=".75"/>
    <path d="M18 70C20 98 42 108 60 106C38 100 26 88 18 70Z" fill="#5e9f4d"/>`,
  coconut: () => {
    let hair = '';
    for (let i = 0; i < 40; i++) {
      const a = i * 0.9, r = 10 + (i * 7) % 24;
      hair += `<path d="M${42 + Math.cos(a) * r} ${60 + Math.sin(a) * r}l${Math.cos(a + 1) * 6} ${Math.sin(a + 1) * 6}" stroke="#4e2a12" stroke-width="1.4" opacity=".5"/>`;
    }
    return `<defs>${rg('ccg', [[0, '#a9703e'], [1, '#5a3013']])}</defs>${shadow(44)}
      <circle cx="42" cy="60" r="34" fill="url(#ccg)"/>${hair}
      <circle cx="84" cy="74" r="28" fill="#6a3a18"/><circle cx="84" cy="74" r="24" fill="#fffaf0"/><circle cx="84" cy="74" r="17" fill="#f4efe4"/>`;
  },
  pomelo: () => `<defs>${rg('plg', [[0, '#fbffd0'], [0.6, '#dbe98a'], [1, '#9fbd45']])}</defs>${shadow(44)}
    <path d="M60 22C78 22 84 36 92 48C104 64 104 90 86 102C74 110 46 110 34 102C16 90 16 64 28 48C36 36 42 22 60 22Z" fill="url(#plg)"/>
    ${leaf(60, 24, -40, 1)}${shine(42, 54, 10, 6)}`,
  pineapple: () => {
    let net = '';
    for (let i = -4; i <= 4; i++) net += `<path d="M${40 + i * 9} 46L${80 + i * 9} 104M${80 - i * 9} 46L${40 - i * 9} 104" stroke="#b5741a" stroke-width="1.6" opacity=".55"/>`;
    return `<defs>${rg('pag', [[0, '#ffe07a'], [0.6, '#f0a62a'], [1, '#b56a10']])}<clipPath id="pac"><ellipse cx="60" cy="76" rx="27" ry="32"/></clipPath></defs>${shadow(32, 110)}
      <path d="M60 46L48 10 58 30 60 4 62 30 72 10Z" fill="#4f9a33"/><path d="M60 46L38 18 54 38ZM60 46L82 18 66 38Z" fill="#6fbf4a"/>
      <ellipse cx="60" cy="76" rx="27" ry="32" fill="url(#pag)"/><g clip-path="url(#pac)">${net}</g>`;
  },
  cantaloupe: () => {
    let net = '';
    for (let i = 0; i < 7; i++) net += `<path d="M${20 + i * 12} 30C${30 + i * 10} 60 ${18 + i * 12} 80 ${26 + i * 12} 104" stroke="#f5e6c4" stroke-width="2" fill="none" opacity=".7"/>`;
    for (let i = 0; i < 6; i++) net += `<path d="M18 ${36 + i * 12}C40 ${44 + i * 10} 80 ${30 + i * 12} 104 ${40 + i * 12}" stroke="#f5e6c4" stroke-width="2" fill="none" opacity=".6"/>`;
    return `<defs>${rg('ctg', [[0, '#f9d79a'], [0.6, '#d9a85c'], [1, '#9d7232']])}<clipPath id="ctc"><circle cx="60" cy="66" r="42"/></clipPath></defs>${shadow(44)}
      <circle cx="60" cy="66" r="42" fill="url(#ctg)"/><g clip-path="url(#ctc)">${net}</g>`;
  },
  honeydew: () => `<defs>${rg('hdg', [[0, '#fbfff0'], [0.55, '#d9efb0'], [1, '#9cc46a']])}</defs>${shadow(44)}
    <ellipse cx="60" cy="66" rx="44" ry="40" fill="url(#hdg)"/>${shine(42, 50, 14, 7)}<circle cx="104" cy="66" r="2.5" fill="#8aa45a"/>`,
  romaine: () => `${shadow(26, 110)}
    <path d="M60 106C40 90 30 50 40 14C52 30 58 70 60 106Z" fill="#5fae45"/>
    <path d="M60 106C80 90 90 50 80 14C68 30 62 70 60 106Z" fill="#4f9a33"/>
    <path d="M60 106C48 80 46 40 60 8C74 40 72 80 60 106Z" fill="#86c95a"/>
    <path d="M60 104L60 16" stroke="#f0f9dc" stroke-width="4" stroke-linecap="round"/>
    <path d="M60 60L48 46M60 74L46 62M60 48L72 34M60 64L74 52" stroke="#e1f2c4" stroke-width="2" stroke-linecap="round"/>`,
  galia: () => {
    let net = '';
    for (let i = 0; i < 8; i++) net += `<path d="M${16 + i * 12} 26C${28 + i * 9} 60 ${14 + i * 12} 82 ${22 + i * 12} 108" stroke="#f4f2c8" stroke-width="1.6" fill="none" opacity=".75"/>`;
    for (let i = 0; i < 7; i++) net += `<path d="M14 ${30 + i * 12}C40 ${40 + i * 10} 80 ${26 + i * 12} 108 ${36 + i * 12}" stroke="#f4f2c8" stroke-width="1.6" fill="none" opacity=".65"/>`;
    return `<defs>${rg('glg', [[0, '#f7ef9a'], [0.6, '#cfcf5a'], [1, '#8a9a30']])}<clipPath id="glc"><circle cx="60" cy="66" r="43"/></clipPath></defs>${shadow(44)}
      <circle cx="60" cy="66" r="43" fill="url(#glg)"/><g clip-path="url(#glc)">${net}</g>`;
  },
  pumpkin: () => `<defs>${rg('pkg', [[0, '#ffd08a'], [0.6, '#ff9a2e'], [1, '#d9640a']])}</defs>${shadow(46)}
    <ellipse cx="34" cy="70" rx="22" ry="32" fill="url(#pkg)"/><ellipse cx="86" cy="70" rx="22" ry="32" fill="url(#pkg)"/>
    <ellipse cx="48" cy="70" rx="20" ry="35" fill="url(#pkg)"/><ellipse cx="72" cy="70" rx="20" ry="35" fill="url(#pkg)"/>
    <ellipse cx="60" cy="70" rx="17" ry="36" fill="url(#pkg)"/>
    <path d="M58 36C58 28 60 22 66 16" stroke="#5d7a3a" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  watermelon: () => `<defs>${rg('wmg', [[0, '#9fe08a'], [0.6, '#3e9a3a'], [1, '#1f5e22']])}<clipPath id="wmc"><ellipse cx="60" cy="64" rx="48" ry="40"/></clipPath></defs>${shadow(48)}
    <ellipse cx="60" cy="64" rx="48" ry="40" fill="url(#wmg)"/>
    <g clip-path="url(#wmc)" stroke="#1d5420" stroke-width="5" fill="none" opacity=".8">
      <path d="M8 40C30 30 34 50 56 42S86 30 112 40"/><path d="M6 64C28 54 34 74 56 66S86 54 114 64"/><path d="M8 88C30 78 34 98 56 90S86 78 112 88"/>
    </g>${shine(40, 44, 14, 6)}`,
};

export function fruitSvg(key: string) {
  const f = F[key] ?? F.apple;
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${f()}</svg>`;
}

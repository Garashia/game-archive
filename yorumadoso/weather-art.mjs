// Weather signs share an 18-pixel grid. The same colors mark the rooms on the board.
const signs = {
  bolt: [
    ['#818add', 'M2 10V6h2V4h1V2h2V1h5v1h2v3h2v1h1v4h-2v1H3v-1Z'],
    ['#d3e2ff', 'M2 8V6h2V4h1V2h2V1h5v1h2v2h-3V3H8v1H6v2H4v2Z'],
    ['#ff983e', 'M8 7h5l-3 4h3l-7 7 2-5H5Z'],
    ['#ffed80', 'M8 6h4v1h-1v2h-1v1h3v1h-1v1h-1v1h-1v1H9v1H8v1H7v-2h1v-2H5v-2h1V8h1V7h1Z'],
  ],
  wind: [
    ['#379fc0', 'M1 3h16v4h-2v3h-2v2h-2v2H9v2H7v-3h1v-2H6V9H4V7H2Z'],
    ['#66efc6', 'M2 2h14v1h1v2H2V4H1V3h1ZM4 7h11v1h-1v1H5V8H4ZM7 11h6v1h-1v1H8v-1H7ZM6 15h4v1H8v1H5v-1h1Z'],
    ['#d1fffc', 'M3 2h12v1H3ZM1 6h8v1H1ZM10 10h7v1h-7ZM3 13h4v1H3Z'],
  ],
  quake: [
    ['#f57171', 'M1 8h5V7h3l-2 4h2l-4 5H1ZM11 8h3V7h3v9h-9l4-6H9Z'],
    ['#a34868', 'M1 13h4v1h1v1H5v1H1ZM10 14h7v2H8ZM14 11h2v1h-2Z'],
    ['#ffbe85', 'M1 8h5V7h3v1H8v1H1ZM11 8h3V7h3v1h-2v1h-5ZM3 3h2v1h1v2H5V5H3ZM13 3h2v2h-2v1h-1V4h1Z'],
    ['#fff1bc', 'M8 1h2v4H8ZM1 10h2v1H1ZM13 9h3v1h-3Z'],
  ],
  calm: [
    ['#ffbc69', 'M7 1h4v1H9v2H8v3h1v2h2v1h3v-1h2v2h-1v1h-2v2H6v-1H4v-2H3V5h1V3h1V2h2Z'],
    ['#ffea9b', 'M7 1h4v1H9v1H7v2H6v4h1v2H5V9H4V5h1V3h1V2h1ZM14 2h1v1h1v1h-1v1h-1V4h-1V3h1Z'],
    ['#90a8ed', 'M2 12h2v-2h4v1h2v2h2v1h1v2H2v-1H1v-2h1Z'],
    ['#dfecff', 'M2 12h2v-2h4v1h2v1H6v-1H5v2H2Z'],
  ],
};

export function weatherIcon(kind) {
  const paths = (signs[kind] ?? signs.calm).map(([color, d]) => `<path fill="${color}" d="${d}"/>`);
  return `<svg aria-hidden="true" viewBox="0 0 18 18" shape-rendering="crispEdges">${paths.join('')}</svg>`;
}

const ink = '#171335',
  gold = '#ffdf6a',
  mint = '#7cffe0',
  coral = '#ff8267';
const snap = (x) => Math.round(x * 32) / 32;
function line(ctx, points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(snap(x), snap(y));
  ctx.stroke();
}

function forecast(ctx, plan, targets, roof, bob) {
  if (plan.kind === 'bolt') {
    // Leave window centers unobstructed, including when the top floor is full.
    for (const { x, y } of targets) {
      for (const [dx, dy] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const a = x + 0.5 - dx * 0.445,
          b = y + 0.5 - dy * 0.445;
        const corner = [
          [a + 0.15 * dx, b],
          [a, b],
          [a, b + 0.15 * dy],
        ];
        line(ctx, corner, ink, 0.09);
        line(ctx, corner, gold, 0.05);
      }
    }
    const x = plan.col + 0.5,
      y = Math.max(0.56, roof(plan.col) - 0.15 + bob);
    const bolt = [
      [x + 0.06, y - 0.38],
      [x - 0.1, y - 0.2],
      [x + 0.09, y - 0.2],
      [x - 0.05, y],
    ];
    line(ctx, bolt, ink, 0.16);
    line(ctx, bolt, gold, 0.084);
  } else if (plan.kind === 'wind') {
    for (let col = 0; col < 7; col++) {
      const y = Math.max(0.23, roof(col) - 0.26),
        a = col + 0.48 + plan.dir * bob;
      const arrow = [
        [a - 0.1 * plan.dir, y - 0.125],
        [a + 0.03 * plan.dir, y],
        [a - 0.1 * plan.dir, y + 0.125],
      ];
      line(ctx, arrow, ink, 0.14);
      line(ctx, arrow, mint, 0.075);
    }
  } else if (plan.kind === 'quake') {
    for (let x = plan.col; x < plan.col + 3; x++) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, 10.84, 1, 0.16);
      ctx.fillStyle = coral;
      ctx.fillRect(x + 0.045, 10.895, 0.91, 0.08);
      const y = 10.81 - bob,
        chevron = [
          [x + 0.37, y],
          [x + 0.5, y - 0.13],
          [x + 0.63, y],
        ];
      line(ctx, chevron, ink, 0.14);
      line(ctx, chevron, '#ffbd90', 0.07);
    }
  }
}

// A fixed silhouette grows down the shaft, then fades. No random flicker.
function lightning(ctx, x, y, t) {
  const reach = Math.min(1, t * 5),
    length = y * reach;
  const trunk = [[x, 0]],
    branches = [];
  for (let i = 0; i < Math.ceil(y); i++) {
    const sign = i % 2 ? 1 : -1;
    for (const [dx, dy] of [
      [0.13, 0.28],
      [-0.18, 0.74],
      [0.22, 0.62],
      [0.06, 0.95],
    ]) {
      if (i + dy < length) trunk.push([x + sign * dx, i + dy]);
    }
    if (i + 0.74 < length && i % 3 === 1)
      branches.push([
        [x - 0.18 * sign, i + 0.74],
        [x - 0.54 * sign, i + 0.83],
        [x - 0.65 * sign, i + 1.2],
      ]);
  }
  trunk.push([x, length]);
  for (const b of branches) line(ctx, b, '#ffd97b', 0.033);
  line(ctx, trunk, '#ff922d55', 0.24);
  line(ctx, trunk, gold, 0.113);
  line(ctx, trunk, '#ffffee', 0.048);
  if (reach === 1) {
    const r = 0.14 + 0.56 * t;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        dx = r * Math.cos(a),
        dy = r * Math.sin(a);
      line(
        ctx,
        [
          [x + dx * 0.7, y + dy * 0.7],
          [x + dx, y + dy],
        ],
        gold,
        0.055,
      );
    }
  }
}

function gust(ctx, dir, roof, t) {
  const advance = 1 - (1 - t) ** 2;
  for (let i = 0; i < 7; i++) {
    const y = Math.max(0.4, roof(i) - 0.39),
      tip = i + 0.5 + dir * (1.65 * advance - 0.65);
    for (let k = 0; k < 2; k++) {
      const wave = [];
      for (let j = 0; j < 18; j++) {
        const u = j / 17;
        wave.push([tip + dir * (u - 1) * 1.7, y + k * 0.18 + Math.sin(4 * u + 6 * t + i) * 0.12]);
      }
      line(ctx, wave, k ? '#5cdcff8c' : '#baffebcf', k ? 0.028 : 0.052);
    }
    const x = snap(tip),
      h = snap(y + Math.cos(8 * t + i) * 0.17);
    ctx.fillStyle = '#29aca3';
    ctx.fillRect(x - 0.095, h + 0.03, 0.19, 0.09);
    ctx.fillStyle = mint;
    ctx.fillRect(x - 0.075, h - 0.025, 0.15, 0.09);
    ctx.fillStyle = '#dfffd0';
    ctx.fillRect(x + dir * 0.06 - 0.04, h - 0.04, 0.08, 0.06);
  }
}

function fault(ctx, col, t) {
  const split = Math.min(1, t * 4);
  for (let j = 0; j < 3; j++) {
    const x = col + j + 0.5,
      dy = split * (j === 1 ? 0.47 : 0.32);
    const path = [
      [x - 0.5, 10.92],
      [x - 0.21, 10.92 - dy * 0.53],
      [x - 0.1, 10.92 - dy * 0.31],
      [x + 0.22, 10.92 - dy],
      [x + 0.5, 10.92],
    ];
    line(ctx, path, '#381831', 0.19);
    line(ctx, path, coral, 0.115);
    line(ctx, path, '#381831', 0.055);
    line(ctx, [path[1], [x - 0.16, 10.92 - dy * 1.2], [x - 0.31, 10.92 - dy * 1.66]], coral, 0.055);
    for (let k = 0; k < 8; k++) {
      const u = Math.max(0, t - 0.018 * k),
        w = k % 3 === 0 ? 0.119 : 0.067;
      ctx.fillStyle = ['#ffbb79', '#f17a62', '#fff0c7'][k % 3];
      ctx.fillRect(
        snap(x + (k - 3.5) * (0.11 + u * 0.15)),
        snap(10.9 - u * (2.8 + Math.sin(k + j) * 1.4 - u * 2.2)),
        w,
        w,
      );
    }
  }
}

export function paintWeather(ctx, plan, phase, progress, time, reduce) {
  if (!plan || plan.kind === 'calm' || !(phase === 'warn' || phase === 'hit')) return;
  const targets = plan.targets ?? [];
  const roof = (x) => targets.reduce((top, p) => (p.x === x ? Math.min(top, p.y) : top), 11);
  ctx.save();
  ctx.lineCap = 'square';
  ctx.lineJoin = 'bevel';
  if (phase === 'warn') {
    const bob = reduce ? 0 : Math.sin(time / (plan.turns === 1 ? 145 : 295)) * 0.052;
    forecast(ctx, plan, targets, roof, bob);
  } else {
    const t = reduce ? 0.36 : Math.max(0, Math.min(1, progress));
    ctx.globalAlpha *= reduce ? 0.76 : Math.min(1, (1 - t) * 2.5);
    if (plan.kind === 'bolt') lightning(ctx, plan.col + 0.5, Math.min(10.93, roof(plan.col) + 0.35), t);
    if (plan.kind === 'wind') gust(ctx, plan.dir, roof, t);
    if (plan.kind === 'quake') fault(ctx, plan.col, t);
  }
  ctx.restore();
}

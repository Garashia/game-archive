// The signs and facade share a square pixel grid.
const colors = ['#ffd369', '#67dffe', '#ff87a9', '#61ebbc'];
const icons = {
  sound:
    'M2 6h3V5h1V4h1V3h2v10H7v-1H6v-1H5v-1H2ZM11 5h1v1h1v4h-1v1h-1ZM13 3h1v1h1v2h1v4h-1v2h-1v1h-1v-2h1V5h-1Z',
  mute: 'M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1ZM10 5h2v1h1v1h1V6h1V5h1v2h-1v2h1v2h-2v-1h-1V9h-1v1h-1v1h-1V9h1V7h-1Z',
  help: 'M5 1h6v1h2v2h1v3h-1v1h-2v1h-1v2H7V8h1V7h2V6h1V4h-1V3H6v1H5v2H2V4h1V2h2ZM7 13h3v3H7Z',
  pause: 'M3 2h4v12H3ZM10 2h4v12h-4Z',
  play: 'M3 1h2v1h2v1h1v1h2v1h1v1h2v1h1v2h-1v1h-2v1h-1v1H8v1H7v1H5v1H3Z',
  left: 'M7 1h2v5h6v4H9v5H7v-1H6v-1H5v-1H4v-1H3v-1H2V9H1V7h1V6h1V5h1V4h1V3h1V2h1Z',
  right: 'M9 1H7v5H1v4h6v5h2v-1h1v-1h1v-1h1v-1h1v-1h1V9h1V7h-1V6h-1V5h-1V4h-1V3h-1V2H9Z',
  rotate:
    'M5 2h6v1h2V1h2v7H8V6h3V5h-1V4H6v1H4v2H3v3h1v2h2v1h4v-1h2v-2h3v2h-1v1h-1v1h-2v1H5v-1H3v-1H2v-2H1V6h1V4h1V3h2Z',
  drop: 'M6 1h4v5h4v2h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V8H2V6h4ZM2 14h12v2H2Z',
  search:
    'M4 1h6v1h2v2h1v6h-1v1h1v1h1v1h1v3h-2v-1h-1v-1h-1v-1h-1v-1H4v-1H2V9H1V4h1V3h1V2h1ZM5 3v1H4v1H3v4h1v1h1v1h4v-1h1V9h1V5h-1V4H9V3Z',
  cross:
    'M2 1h2v1h1v1h1v1h1v1h2V4h1V3h1V2h1V1h2v1h1v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-1v1h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-1H1v-2h1v-1h1v-1h1V9h1V7H4V6H3V5H2V4H1V2h1Z',
  star: 'M7 0h2v2h1v2h1v1h5v2h-1v1h-1v1h-1v1h-1v2h1v3h-2v-1H9v-1H7v1H5v1H3v-3h1v-2H3V9H2V8H1V7H0V5h5V4h1V2h1Z',
  crown: 'M1 4h2v1h1v1h1v1h1V5h1V3h2v2h1v2h1V6h1V5h1V4h2v4h-1v4H2V8H1ZM2 13h12v2H2Z',
  moon: 'M7 1h3v2H8v2H7v4h1v1h1v1h4v-1h2v2h-1v1h-1v1h-2v1H6v-1H4v-1H3v-2H2V6h1V4h1V3h1V2h2Z',
  tiles: 'M1 1h6v6H1ZM9 1h6v6H9ZM1 9h6v6H1Z',
};
const iconColor = { star: colors[0], moon: '#c4a5ff', crown: colors[2], tiles: colors[3] };
function svg(body, w = 16, h = 16) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" shape-rendering="crispEdges">' +
    body +
    '</svg>'
  );
}
export function icon(name) {
  let body =
    '<path fill-rule="evenodd" fill="' +
    (iconColor[name] || 'currentColor') +
    '" d="' +
    (icons[name] || '') +
    '"/>';
  if (name === 'moon') body += '<path fill="#fff6bd" d="M12 2h1v2h2v1h-2v2h-1V5h-2V4h2Z"/>';
  if (name === 'crown') body += '<path fill="#fff2bb" d="M7 8h2v2H7Z"/>';
  if (name === 'star') body += '<path fill="#fffac2" d="M2 6h4V5h1v2H2Z"/>';
  if (name === 'cycle')
    body =
      '<path fill="#74e9ff" d="M10 0h2v1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v1h-2V6H2V5H1V3h9Z"/><path fill="#ff91b8" transform="rotate(180 8 8)" d="M10 0h2v1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v1h-2V6H2V5H1V3h9Z"/>';
  if (name === 'four')
    body = colors
      .map(
        (c, i) =>
          '<g transform="translate(' +
          (i % 2) * 9 +
          ' ' +
          (i >> 1) * 9 +
          ')"><path fill="' +
          c +
          '" d="M0 0h7v7H0Z"/><path fill="white" opacity=".48" d="M0 0h7v1H1v5H0Z"/><path fill="#301747" opacity=".3" d="M0 6h7v1H0Z"/></g>',
      )
      .join('');
  return svg(body);
}

function sign() {
  // Original lettering on a 14-unit grid.
  const chars = [
    'M0 2h12v12H0v-3h9V9H1V6h8V5H0Z',
    'M2 2h3v8H4v2H3v1H2v1H0v-4h1V8h1ZM6 1h3v9h1V9h1V7h2v5h-2v1H9v1H6Z',
    'M0 2h13v5h-1v2h-2v2H9v1h1v2H6v-2H5v-2H3V8H2V7h4v1h1V7h2V5H0Z',
    'M1 1h4v4h3v1h3v1h2v4h-2v-1H8V9H5v5H1ZM7 1h2v3H7ZM11 1h2v3h-2Z',
    'M0 1h3V0h2v1h4V0h2v1h3v2h-3v1H9V3H5v1H3V3H0ZM3 5h2v10H3v-3H2v1H0v-3h2V9h1ZM0 5h2v3H0ZM9 5h2v2h3v2h-3v3h3v2H6v-2h3V9H6V7h3Z',
  ];
  let body = '';
  for (const [dy, col] of [
    [1.7, '#d85574'],
    [0.8, '#ffa377'],
    [0, '#fff4d8'],
  ]) {
    chars.forEach((d, i) => {
      const fill = i === 4 && !dy ? '#ffb593' : col;
      body +=
        '<path fill="' +
        fill +
        '" d="' +
        d +
        '" transform="translate(' +
        [1, 14.5, 29, 43, 58][i] +
        ' ' +
        (dy + 1) +
        ')"/>';
    });
  }
  body += '<path fill="#ffde87" d="M-1 0h1v2h2v1H0v2h-1V3h-2V2h2ZM74 12h1v2h2v1h-2v2h-1v-2h-2v-1h2Z"/>';
  return svg(body, 73, 18);
}
export function decorate() {
  document.getElementById('logo').innerHTML = sign();
  document.querySelectorAll('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
  const stars = document.getElementById('stars');
  for (let i = 0; i < 50; i++) {
    const s = document.createElement('i');
    s.style.cssText =
      'top:' +
      Math.random() * 46 +
      '%;left:' +
      Math.random() * 100 +
      '%;animation-delay:' +
      -Math.random() * 5 +
      's;scale:' +
      (Math.random() * 0.7 + 0.4);
    stars.append(s);
  }
  building();
}

// The aperture at (20,56) is exactly 336 × 528. Each bay is 48 pixels.
function building() {
  const can = document.getElementById('architecture'),
    ctx = can.getContext('2d');
  const ink = '#0b0e2d',
    deep = '#151937',
    lilac = '#7b82b5',
    mid = '#414c7c',
    rim = '#b2b2dc',
    faint = '#2c3359';
  function r(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  // rooftop railings and two rows of steel piping
  for (let x = 20; x < 363; x += 24) {
    r(x, 26, 3, 19, ink);
    r(x, 26, 1, 16, lilac);
  }
  for (let y of [25, 31]) {
    r(20, y, 339, 3, ink);
    r(20, y, 337, 1, lilac);
  }
  r(46, 16, 59, 28, ink);
  r(48, 17, 55, 25, faint);
  r(45, 15, 61, 2, lilac);
  r(43, 17, 64, 3, ink);
  r(47, 21, 3, 21, mid);
  r(96, 20, 5, 22, deep);
  for (let y = 24; y < 39; y += 3) {
    r(55, y, 30, 2, deep);
    r(55, y, 30, 1, mid);
  }
  r(90, 25, 3, 2, '#ffc172');
  for (let x of [110, 130]) {
    r(x, 32, 15, 11, ink);
    r(x + 1, 32, 12, 2, lilac);
    r(x + 2, 35, 10, 7, faint);
    r(x + 4, 36, 6, 5, deep);
  }
  for (let [x, y] of [
    [296, 5],
    [310, 18],
    [32, 30],
    [344, 29],
  ]) {
    r(x, y, 3, 44 - y, ink);
    r(x, y, 1, 43 - y, lilac);
    r(x - 1, y - 1, 5, 5, '#75265a');
    r(x, y - 1, 3, 3, '#ff526d');
    r(x + 1, y - 2, 2, 2, '#ffcdc3');
  }
  for (let i = 0; i < 3; i++) {
    r(286 + i * 3, 10 + i * 4, 23 - i * 6, 2, deep);
    r(286 + i * 3, 10 + i * 4, 22 - i * 6, 1, lilac);
  }
  r(270, 32, 50, 12, ink);
  r(270, 30, 50, 2, lilac);
  r(272, 33, 46, 8, faint);
  for (let x = 276; x < 316; x += 4) r(x, 34, 2, 6, deep);
  // A small resident on the parapet
  const cat = [
    '.a.....a.........',
    'aba...aba........',
    'abbbaabba........',
    'abbbbbbbba.......',
    'ababcabbba.......',
    'abbbbbbbba.......',
    '.aabbcbba........',
    '..abbbbbba.......',
    '..abbbbcbba....aa',
    '..abbbbcbba...aba',
    '..abbbbcbbba..aba',
    '..abbbbcbbba.aba.',
    '..acbaccbbbabba..',
    '..aaaaaaaaaaaa...',
  ];
  cat.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== '.')
        r((220 + x * 1.5) | 0, (22 + y * 1.5) | 0, 2, 2, { a: ink, b: '#ffe5be', c: '#ffa879' }[c]);
    }),
  );
  for (let x of [5, 355]) {
    r(x, 48, 16, 542, ink);
    r(x + 2, 49, 12, 539, mid);
    r(x + 3, 48, 5, 540, faint);
    r(x + 11, 50, 2, 536, lilac);
    r(x + 5, 52, 2, 534, deep);
    for (let j = 0; j <= 11; j++) {
      const y = 54 + j * 48;
      r(x + 1, y, 14, 6, ink);
      r(x + 1, y, 14, 2, mid);
      r(x + 2, y, 6, 1, lilac);
      r(x + 9, y + 2, 3, 2, rim);
      if (j < 11) {
        r(x + 2, y + 8, 11, 2, deep);
        r(x + 2, y + 43, 11, 2, deep);
      }
    }
  }
  function beam(y) {
    r(1, y, 374, 13, ink);
    r(3, y + 2, 370, 8, mid);
    r(3, y + 2, 370, 2, lilac);
    r(4, y + 2, 368, 1, rim);
    r(6, y + 5, 364, 5, faint);
    r(8, y + 6, 360, 3, deep);
    for (let x = 15; x < 370; x += 48) {
      r(x, y + 4, 10, 7, ink);
      r(x, y + 4, 9, 6, mid);
      r(x + 3, y + 5, 3, 2, lilac);
      r(x + 12, y + 7, 29, 1, mid);
    }
    for (let x of [5, 350]) {
      r(x, y + 5, 21, 5, ink);
      r(x + 2, y + 6, 17, 3, '#f08459');
      r(x + 2, y + 6, 17, 2, '#ffebae');
    }
  }
  beam(43);
  beam(584);
  r(7, 597, 362, 4, deep);
  r(14, 601, 348, 2, ink);
  r(34, 598, 308, 2, mid);
}

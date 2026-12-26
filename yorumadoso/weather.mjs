// Hazards work on the settled skyline. The forecast is fixed until the
// player changes its course. It never re-rolls during a fall or a chain.
export const WARNING_TURNS = 3;
export const CALM_TURNS = 2;
export const IMPACT_MS = 760;

export function forecast(kind, board, rng) {
  const h = board[0].map((_, x) => board.reduce((n, row) => n + (row[x] !== null), 0));
  const heights = kind === 'quake' ? h.slice(0, -2).map((v, i) => v + h[i + 1] + h[i + 2]) : h;
  const col = heights.indexOf(Math.max(...heights));
  return { kind, col, turns: WARNING_TURNS, dir: kind === 'wind' && rng() < 0.5 ? -1 : 1 };
}

export function reroute(warning, width) {
  const next = { ...warning };
  if (next.kind === 'wind') next.dir *= -1;
  else next.col = (next.col + 1) % (next.kind === 'bolt' ? width : width - 2);
  return next;
}

function roof(board, x) {
  const y = board.findIndex((row) => row[x] !== null);
  return y < 0 ? null : { x, y, c: board[y][x] };
}

export function planWeather(board, warning) {
  if (!warning) return null;
  const { kind, col } = warning;
  const targets = [];
  if (kind === 'bolt') {
    const first = roof(board, col);
    if (first) {
      targets.push(first);
      const seen = new Set([first.y * board[0].length + col]);
      for (let i = 0; i < targets.length; i++) {
        const p = targets[i];
        for (const [x, y] of [
          [p.x - 1, p.y],
          [p.x + 1, p.y],
          [p.x, p.y - 1],
          [p.x, p.y + 1],
        ]) {
          const id = y * board[0].length + x;
          if (board[y]?.[x] === first.c && !seen.has(id)) {
            seen.add(id);
            targets.push({ x, y, c: first.c });
          }
        }
      }
    }
  } else if (kind === 'quake') {
    const y = board.length - 1;
    for (let x = col; x < col + 3; x++) if (board[y][x] !== null) targets.push({ x, y, c: board[y][x] });
  } else if (kind === 'wind') {
    for (let x = 0; x < board[0].length; x++) {
      const top = roof(board, x);
      if (top) targets.push(top);
    }
  }
  // Move the entire skyline simultaneously, with wraparound. Occupied
  // columns can never grow taller; empty columns can only gain one room.
  const width = board[0].length;
  const moves =
    kind === 'wind'
      ? targets.map((p) => {
          const x = (p.x + warning.dir + width) % width;
          return {
            fromX: p.x,
            fromY: p.y,
            x,
            y: targets.find((t) => t.x === x)?.y ?? board.length - 1,
            c: p.c,
          };
        })
      : [];
  const removed = kind === 'wind' ? 0 : targets.length;
  return { ...warning, targets, moves, removed, points: removed * 100 };
}

export function applyWeather(board, plan) {
  for (const { x, y } of plan.targets) board[y][x] = null;
  for (const { x, y, c } of plan.moves) board[y][x] = c;
}

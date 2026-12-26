import { forecast, planWeather, applyWeather, reroute, CALM_TURNS, IMPACT_MS } from './weather.mjs';
// ヨルマド荘 — Rooms are numbered 0 amber, 1 cyan, 2 pink, 3 mint.
// Rows count down from the roof. All units of time are milliseconds.
export const W = 7,
  H = 11;
const LOCK = 500,
  SETTLE = 200,
  CLEAR = 400;
const L = [
  [0, 0],
  [0, 1],
  [1, 1],
];
const PAIR = [
  [0, 0],
  [1, 0],
];
const BAR = [
  [0, 0],
  [1, 0],
  [2, 0],
];

function piece(shape, colors) {
  return shape.map(([x, y], i) => ({ x, y, c: colors[i] }));
}

function shift(cells, dx, dy) {
  return cells.map(({ x, y, c }) => ({ x: x + dx, y: y + dy, c }));
}

function initialBoard() {
  // The first drop makes a four-color square plus one adjoining pink room.
  const rows = ['1......', '3.....2', '02...33', '1103.21', '2031200'];
  return Array.from({ length: H }, (_, y) =>
    Array.from(rows[y + rows.length - H] ?? '.'.repeat(W), (c) => (c === '.' ? null : Number(c))),
  );
}

// Take the union of all complete squares before spreading along equal colors.
// This way an overlapping room scores only once, no matter the scan order.
function findMatches(board) {
  const found = [],
    seen = new Set();
  function add(x, y) {
    const id = y * W + x;
    if (seen.has(id)) return;
    seen.add(id);
    found.push({ x, y, c: board[y][x] });
  }
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const square = [board[y][x], board[y][x + 1], board[y + 1][x], board[y + 1][x + 1]];
      if (square.includes(null) || new Set(square).size !== 4) continue;
      add(x, y);
      add(x + 1, y);
      add(x, y + 1);
      add(x + 1, y + 1);
    }
  }
  for (let i = 0; i < found.length; i++) {
    const { x, y, c } = found[i];
    if (board[y][x - 1] === c) add(x - 1, y);
    if (board[y][x + 1] === c) add(x + 1, y);
    if (board[y - 1]?.[x] === c) add(x, y - 1);
    if (board[y + 1]?.[x] === c) add(x, y + 1);
  }
  return found;
}

function compact(board) {
  const moves = [];
  for (let x = 0; x < W; x++) {
    let to = H - 1;
    for (let from = H - 1; from >= 0; from--) {
      const c = board[from][x];
      if (c === null) continue;
      if (to !== from) {
        board[to][x] = c;
        board[from][x] = null;
        moves.push({ x, from, to, c });
      }
      to--;
    }
  }
  return moves;
}

// Calculate the exact future board without mutating play, RNG, or timers.
function resolve(board, chain = 0) {
  let points = 0;
  while (true) {
    compact(board);
    const matches = findMatches(board);
    if (!matches.length) return { chain, points };
    chain++;
    points += matches.length * 100 * chain;
    for (const { x, y } of matches) board[y][x] = null;
  }
}

export class Game {
  constructor(random = Math.random, { weather = true } = {}) {
    this.random = random;
    this.weather = weather;
    this.weatherCount = 0;
    this.weatherRescued = 0;
    this.wait = 0;
    this.deck = [];
    this.lastKind = '';
    this.impact = null;
    this.postImpact = false;
    this.board = initialBoard();
    this.warning = weather ? forecast('bolt', this.board, this.random) : null;
    this.active = shift(piece(L, [0, 2, 1]), 2, 1);
    this.next = piece(PAIR, [3, 0]);
    this.score = this.chain = this.cleared = 0;
    this.level = 1;
    this.target = 24;
    this.phase = 'fall';
    this.over = false;
    this.matches = [];
    this.events = [];
    this.remaining = 0;
    this.fallTime = this.contactTime = this.resets = 0;
  }

  get interval() {
    return Math.max(300, Math.round(1500 * 0.86 ** (this.level - 1)));
  }

  _draw() {
    const roll = this.random();
    const shape = roll < 0.55 ? L : roll < 0.8 ? PAIR : BAR;
    const colors = [0, 1, 2, 3];
    for (let i = colors.length - 1; i > 0; --i) {
      const j = Math.floor(this.random() * (i + 1));
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    return piece(shape, colors);
  }

  _spawn() {
    const width = Math.max(...this.next.map((p) => p.x)) + 1;
    const cells = shift(this.next, Math.floor((W - width) / 2), 0);
    if (!this._fits(cells)) {
      this.phase = 'over';
      this.over = true;
      this.events.push({ type: 'over' });
      return;
    }
    this.phase = 'fall';
    this.chain = this.fallTime = this.contactTime = this.resets = 0;
    this.active = cells;
    this.next = this._draw();
  }

  _fits(cells, dx = 0, dy = 0) {
    // Out-of-bounds accesses are undefined, only a vacant room is null.
    return cells.every(({ x, y }) => this.board[y + dy]?.[x + dx] === null);
  }

  ghost() {
    if (!this.active.length) return [];
    let dy = 0;
    while (this._fits(this.active, 0, dy + 1)) dy++;
    return shift(this.active, 0, dy);
  }

  _rotate() {
    const xs = this.active.map((p) => p.x),
      ys = this.active.map((p) => p.y);
    const left = Math.min(...xs),
      top = Math.min(...ys);
    const w = Math.max(...xs) - left + 1,
      h = Math.max(...ys) - top + 1;
    // The bar turns about its middle, the other two shapes in a 2×2 area.
    const d = Math.trunc((w - h) / 2);
    const ox = Math.min(W - h, Math.max(0, left + d));
    const oy = Math.min(H - w, Math.max(0, top - d));
    const turned = this.active.map(({ x, y, c }) => ({ x: ox + h - 1 - (y - top), y: oy + x - left, c }));
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
    ]) {
      if (this._fits(turned, dx, dy)) return shift(turned, dx, dy);
    }
    return null;
  }

  action(name) {
    if (this.phase !== 'fall') return false;
    if (name === 'route') {
      if (!this.warning) return false;
      this.warning = reroute(this.warning, W);
      this.events.push({ type: 'route' });
      return true;
    }
    const old = this.active;
    if (name === 'drop') {
      this.active = this.ghost();
      this.events.push({ type: 'drop', distance: this.active[0].y - old[0].y });
      this._lock();
      return true;
    }

    let moved;
    switch (name) {
      case 'left':
        moved = shift(old, -1, 0);
        break;
      case 'right':
        moved = shift(old, 1, 0);
        break;
      case 'down':
        moved = shift(old, 0, 1);
        break;
      case 'rotate':
        moved = this._rotate();
        break;
      case 'cycle':
        moved = old.map(({ x, y }, i) => ({ x, y, c: old[(i + 1) % old.length].c }));
        break;
      default:
        return false;
    }
    if (!moved || !this._fits(moved)) return false;
    if (name === 'down') this.fallTime = 0;
    if (!this._fits(old, 0, 1) && this.resets < 8) {
      this.resets++;
      this.contactTime = 0;
    }
    this.active = moved;
    this.events.push({ type: name });
    return true;
  }

  _lock() {
    for (const { x, y, c } of this.active) this.board[y][x] = c;
    this.active = [];
    this.events.push({ type: 'lock' });
    this._settle();
  }

  _settle() {
    const moves = compact(this.board);
    if (!moves.length) return this._check();
    // The UI animates these rooms to their current board positions.
    this.phase = 'settle';
    this.remaining = SETTLE;
    this.events.push({ type: 'settle', moves, duration: SETTLE });
  }

  _check() {
    this.matches = findMatches(this.board);
    if (!this.matches.length) return this._endTurn();
    this.phase = 'clear';
    this.remaining = CLEAR;
    this.chain++;
    this.cleared += this.matches.length;
    const points = 100 * this.matches.length * this.chain;
    this.score += points;
    this.events.push({ type: 'clear', cells: this.matches, chain: this.chain, points, duration: CLEAR });
    this._level();
  }

  _level() {
    const level = 1 + Math.floor(this.cleared / this.target);
    if (this.level !== level) {
      this.level = level;
      this.events.push({ type: 'level', level });
    }
  }

  // Only a single landing consumes a warning turn. Chained matches don't.
  _endTurn() {
    if (this.weather && !this.postImpact) {
      if (this.warning) {
        if (this.warning.turns === 1) {
          this.impact = planWeather(this.board, this.warning);
          this.warning = null;
          this.phase = 'weather';
          this.remaining = IMPACT_MS;
          this.events.push({ type: 'weather', plan: this.impact, points: this.impact.points });
          return;
        }
        this.warning = { ...this.warning, turns: this.warning.turns - 1 };
      } else if (--this.wait === 0) {
        this.warning = forecast(this._nextKind(), this.board, this.random);
        this.events.push({ type: 'forecast', kind: this.warning.kind });
      }
    }
    this.postImpact = false;
    this._spawn();
  }

  _nextKind() {
    // Each block of three contains all three events. Avoid boundary repeats.
    if (!this.deck.length) {
      this.deck = this.weatherCount === 1 ? ['wind', 'quake'] : ['bolt', 'quake', 'wind'];
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
      if (this.deck.at(-1) === this.lastKind) {
        [this.deck[0], this.deck[2]] = [this.deck[2], this.deck[0]];
      }
    }
    return this.deck.pop();
  }

  _strike() {
    const plan = this.impact;
    applyWeather(this.board, plan);
    this.weatherCount++;
    this.lastKind = plan.kind;
    this.wait = CALM_TURNS;
    this.impact = null;
    this.weatherRescued += plan.removed;
    this.cleared += plan.removed;
    this.score += plan.points;
    this.chain = Math.max(1, this.chain);
    this.postImpact = true;
    this.events.push({ type: 'aftermath', plan });
    this._level();
    this._settle();
  }

  forecastPreview() {
    if (!this.warning || this.phase !== 'fall') return null;
    const board = this.board.map((row) => row.slice());
    const exact = this.warning.turns === 1;
    let manual = { points: 0, chain: 0 };
    if (exact) {
      for (const p of this.ghost()) board[p.y][p.x] = p.c;
      manual = resolve(board);
    }
    const plan = planWeather(board, this.warning);
    const before = board.map((row) => row.slice());
    applyWeather(board, plan);
    const extra = resolve(board, Math.max(1, manual.chain));
    return {
      before,
      after: board,
      plan,
      exact,
      points: manual.points + plan.points + extra.points,
      manualPoints: manual.points,
      cascadePoints: extra.points,
    };
  }

  tick(dt) {
    if (!Number.isFinite(dt)) return;
    // Preserve fractional frame time even across cascades and spawns.
    while (dt > 0 && !this.over) {
      if (this.phase === 'fall') {
        const grounded = !this._fits(this.active, 0, 1);
        const timer = grounded ? 'contactTime' : 'fallTime';
        const duration = grounded ? LOCK : this.interval;
        const step = Math.min(dt, duration - this[timer]);
        dt -= step;
        this[timer] += step;
        if (this[timer] < duration) break;
        if (grounded) {
          this._lock();
        } else {
          this.fallTime = 0;
          this.active = shift(this.active, 0, 1);
        }
      } else {
        const step = Math.min(dt, this.remaining);
        this.remaining -= step;
        dt -= step;
        if (this.remaining > 0) break;
        if (this.phase === 'weather') {
          this._strike();
        } else if (this.phase === 'clear') {
          for (const { x, y } of this.matches) this.board[y][x] = null;
          this.matches = [];
          this._settle();
        } else {
          this._check();
        }
      }
    }
  }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, W, H } from '../engine.mjs';
import { planWeather, applyWeather, reroute, IMPACT_MS } from '../weather.mjs';

const empty = () => Array.from({ length: H }, () => Array(W).fill(null));
const count = (board) => board.flat().filter((c) => c !== null).length;
const warning = (kind, col = 0, dir = 1) => ({ kind, col, dir, turns: 1 });
function finish(g) {
  for (let i = 0; i < 100; i++) {
    if (g.phase === 'fall' || g.over) return;
    assert.ok(g.remaining > 0);
    g.tick(g.remaining);
  }
  assert.fail('animation did not settle');
}
function drop(g) {
  assert.ok(g.action('drop'));
  finish(g);
}
test('forecast advances once per landing and pauses for reactions', () => {
  const g = new Game(() => 0.22);
  for (const a of ['left', 'right', 'rotate', 'cycle', 'route', 'down']) g.action(a);
  assert.equal(g.warning.turns, 3);
  drop(g);
  assert.equal(g.warning.turns, 2);
  drop(g);
  assert.equal(g.warning.turns, 1);
  g.action('drop');
  while (g.phase === 'settle' || g.phase === 'clear') g.tick(g.remaining);
  assert.equal(g.phase, 'weather');
  assert.ok(!g.action('route'));
  const pre = JSON.stringify(g.board);
  g.tick(IMPACT_MS - 1);
  assert.equal(JSON.stringify(g.board), pre);
  g.tick(1);
  finish(g);
  assert.equal(g.weatherCount, 1);
  assert.equal(g.wait, 2);
  assert.ok(!g.action('route'));
  drop(g);
  assert.equal(g.wait, 1);
  drop(g);
  assert.equal(g.warning.turns, 3);
});
test('lightning follows connected roof color, never diagonals or lower disconnected rooms', () => {
  const b = empty();
  b[8][1] = 1;
  b[9][1] = 1;
  b[9][2] = 1;
  b[10][1] = 0;
  b[10][2] = 0;
  b[10][3] = 1;
  const p = planWeather(b, warning('bolt', 1));
  assert.equal(p.removed, 3);
  assert.equal(p.points, 300);
  applyWeather(b, p);
  assert.equal(count(b), 3);
  assert.equal(b[10][3], 1);
  assert.equal(planWeather(b, warning('bolt', 0)).removed, 0);
});
test('typhoon wraps only the top room, simultaneous movement respects holes and both directions', () => {
  const b = empty();
  b[10] = [0, 1, null, 2, 3, 1, 0];
  b[9][0] = 3;
  b[9][6] = 2;
  const l = b.map((r) => r.slice());
  const p = planWeather(b, warning('wind'));
  assert.equal(p.points, 0);
  assert.equal(p.moves.length, 6);
  applyWeather(b, p);
  assert.deepEqual(b[10], [0, 3, 1, null, 2, 3, 0]);
  assert.equal(b[9][0], 2);
  assert.equal(b[9][6], 1);
  applyWeather(l, planWeather(l, warning('wind', 0, -1)));
  assert.deepEqual(l[10], [0, null, 2, 3, 1, 2, 0]);
  assert.equal(l[9][6], 3);
});
test('a fault can open a new four-color room set with the double-score bonus', () => {
  const g = new Game();
  g.board = empty();
  // x=0 stays. x=1 falls one floor, putting 2 and 3 beside 0 and 1.
  g.board[9][0] = 0;
  g.board[10][0] = 1;
  g.board[8][1] = 2;
  g.board[9][1] = 3;
  g.board[10][1] = 0;
  g.warning = warning('quake', 1);
  g.active = [
    { x: 5, y: 0, c: 1 },
    { x: 6, y: 0, c: 0 },
  ];
  const f = g.forecastPreview();
  assert.equal(f.manualPoints, 0);
  assert.equal(f.cascadePoints, 800);
  drop(g);
  assert.equal(g.score, 900);
  assert.equal(g.cleared, 5);
  assert.deepEqual(g.board, f.after);
});
test('chosen path wraps, never spends a turn, and prediction does not reroll future pieces', () => {
  for (const [kind, num] of [
    ['bolt', W],
    ['quake', W - 2],
    ['wind', 2],
  ]) {
    const g = new Game(() => {
      throw Error('RNG must not be consumed');
    });
    g.warning = warning(kind);
    const old = JSON.stringify([g.active, g.board, g.warning, g.next]);
    for (let i = 0; i < num; i++) {
      g.forecastPreview();
      g.action('route');
    }
    assert.equal(JSON.stringify([g.active, g.board, g.warning, g.next]), old);
    assert.deepEqual(reroute(g.warning, W), kind === 'wind' ? warning('wind', 0, -1) : warning(kind, 1));
  }
});
test('in every three events all kinds appear, no consecutive repeats', () => {
  for (const n of [0.05, 0.51, 0.95]) {
    const g = new Game(() => n);
    const kinds = [];
    for (let i = 0; i < 100; i++) {
      g.board = empty();
      drop(g);
      for (const ev of g.events.splice(0)) if (ev.type === 'weather') kinds.push(ev.plan.kind);
    }
    assert.equal(kinds.length, 20);
    for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
    for (let i = 0; i + 2 < kinds.length; i += 3) assert.equal(new Set(kinds.slice(i, i + 3)).size, 3);
  }
});
test('disasters off leaves the ordinary falling puzzle, including the opening 500 points', () => {
  const g = new Game(() => 0.3, { weather: false });
  drop(g);
  assert.equal(g.score, 500);
  for (let i = 0; i < 30; i++) {
    g.board = empty();
    drop(g);
  }
  assert.equal(g.weatherCount, 0);
  assert.equal(g.warning, null);
  assert.equal(g.forecastPreview(), null);
  assert.ok(!g.action('route'));
});
test('last-turn previews agree with the game across layouts, routes and chains', () => {
  for (let seed = 1; seed <= 130; seed++) {
    let s = seed;
    const rng = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
    const g = new Game(rng);
    for (let i = 0; i < 60 && !g.over; i++) {
      for (let j = 0; j < 8; j++)
        g.action(['left', 'right', 'rotate', 'cycle', 'route'][Math.floor(rng() * 5)]);
      const expected = g.forecastPreview(),
        score = g.score;
      drop(g);
      if (expected?.exact) {
        assert.equal(g.score - score, expected.points);
        assert.deepEqual(g.board, expected.after);
      }
      if (expected?.exact && g.over) {
        const left = Math.floor((W - 1 - Math.max(...g.next.map((p) => p.x))) / 2);
        assert.ok(g.next.some((p) => expected.before[p.y][p.x + left] !== null));
      }
    }
  }
});

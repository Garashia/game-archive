// Run from workspace: node test/playtest.mjs [number-of-seeds] [turn-cap] [comma-separated policies]
import assert from 'node:assert/strict';
import { Game, W, H } from '../engine.mjs';
const SEEDS = +(process.argv[2] || 100),
  CAP = +(process.argv[3] || 75);
const policies = (process.argv[4] || 'random,random-best,level,level-best,greedy,greedy-best').split(',');
const kinds = ['bolt', 'wind', 'quake'];
function seeded(x) {
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
function heights(board) {
  const h = Array(W).fill(0);
  for (let x = 0; x < W; x++) {
    for (let y = H - 1; y >= 0 && board[y][x] !== null; y--) h[x]++;
  }
  return h;
}
function validate(g, expected) {
  let n = 0;
  assert.ok(g.over || g.phase === 'fall');
  for (let x = 0; x < W; x++) {
    let occupied = false;
    for (let y = 0; y < H; y++) {
      const c = g.board[y][x];
      if (c !== null) {
        assert.ok(Number.isInteger(c) && c >= 0 && c <= 3);
        occupied = true;
        n++;
      } else assert.ok(!occupied, 'floating room');
    }
  }
  assert.equal(n + g.cleared, expected, 'room conservation');
  if (!g.over) {
    for (const p of [...g.active, ...g.ghost()]) assert.equal(g.board[p.y]?.[p.x], null);
  }
  assert.equal(g.level, 1 + Math.floor(g.cleared / g.target));
  for (let y = 1; y < H; y++)
    for (let x = 1; x < W; x++) {
      const c = [g.board[y][x], g.board[y - 1][x], g.board[y][x - 1], g.board[y - 1][x - 1]];
      if (!c.includes(null)) assert.ok(new Set(c).size < 4);
    }
}
function finish(g) {
  let max = 0;
  while (g.phase !== 'fall' && !g.over) {
    assert.ok(++max < 80, 'nonterminating phase loop');
    assert.ok(g.remaining > 0 && Number.isFinite(g.remaining));
    g.tick(g.remaining);
  }
}
function choose(g, mode, rng) {
  // Every candidate is probed with the engine's own public actions. No messing with live state or RNG.
  const rand = () => Math.floor(rng() * W);
  if (mode === 'random') {
    const intents = Array(Math.floor(rng() * 4)).fill('rotate');
    if (rng() < 0.5) intents.push('cycle');
    const dx = rand() - Math.floor(W / 2);
    intents.push(...Array(Math.abs(dx)).fill(dx > 0 ? 'right' : 'left'));
    return intents;
  }
  if (mode === 'center') return [];
  const x = new Game(seeded(15), { weather: false });
  const greedy = mode !== 'level',
    maxRot = mode === 'rotate' || mode === 'all' ? 4 : 1,
    maxCycle = mode === 'all' ? g.active.length : 1;
  let top = -Infinity,
    choices = [];
  for (let rot = 0; rot < maxRot; rot++)
    for (let cycle = 0; cycle < maxCycle; cycle++) {
      x.board = g.board;
      x.active = g.active;
      const initial = [...Array(rot).fill('rotate'), ...Array(cycle).fill('cycle')];
      if (initial.some((a) => !x.action(a))) continue;
      const rotated = x.active;
      for (const sgn of [-1, 1]) {
        x.active = rotated;
        const side = sgn > 0 ? 'right' : 'left';
        for (let steps = 0; steps <= W; steps++) {
          if (steps === 0 && sgn > 0) continue;
          if (steps > 0 && !x.action(side)) break;
          const board = g.board.map((a) => a.slice());
          const h = heights(board);
          const rooms = x.ghost().sort((a, b) => b.y - a.y);
          for (const p of rooms) board[H - 1 - h[p.x]++][p.x] = p.c;
          let n = 0;
          if (greedy) {
            // Count immediate full squares after gravity. No lookahead to cascades, weather, or future pieces.
            for (let i = 0; i < W - 1; i++)
              for (let j = 1; j < Math.min(h[i], h[i + 1]); j++) {
                const row = H - j;
                if (
                  ((1 << board[row][i]) |
                    (1 << board[row][i + 1]) |
                    (1 << board[row - 1][i]) |
                    (1 << board[row - 1][i + 1])) ===
                  15
                )
                  n++;
              }
          }
          const value = n * 500 - h.reduce((a, v) => a + v * v, 0) - Math.max(...h) * 2;
          if (value > top) {
            top = value;
            choices = [];
          }
          if (value === top) choices.push([...initial, ...Array(steps).fill(side)]);
        }
      }
    }
  assert.ok(choices.length);
  return choices[Math.floor(rng() * choices.length)];
}
function bestRoute(g) {
  const n = { bolt: W, quake: W - 2, wind: 2 }[g.warning.kind];
  let j = 0,
    m = -Infinity;
  for (let i = 0; i < n; i++) {
    const { points, after } = g.forecastPreview();
    const hs = heights(after),
      value = points * 100 - hs.reduce((a, x) => a + x * x, 0) - Math.max(...hs) ** 2;
    if (value > m) {
      m = value;
      j = i;
    }
    assert.ok(g.action('route'));
  }
  for (let i = 0; i < j; i++) assert.ok(g.action('route'));
  return j > 0;
}
function test(policy, weather) {
  let turns = 0,
    alive = 0,
    score = 0,
    total = 0,
    drops = [],
    onWeatherDeath = 0,
    allThree = 0,
    routeActions = 0,
    bonus = 0,
    previewCount = 0;
  const events = Object.fromEntries(
    kinds.map((k) => [k, { count: 0, hitRooms: 0, empty: 0, followUp: 0, points: 0 }]),
  );
  for (let s = 1; s <= SEEDS; s++) {
    const g = new Game(seeded(Math.imul(0x94a70c25, s)), { weather }),
      rng = seeded(Math.imul(0x9e3779b1, s));
    let expected = g.board.flat().filter((c) => c !== null).length,
      i = 0;
    const experiences = new Set();
    for (; i < CAP && !g.over; i++) {
      const actions = choose(g, policy.replace(/-(route|best)$/, ''), rng);
      if (policy.endsWith('-route') && rng() < 0.5 && g.action('route')) routeActions++;
      for (const action of actions) {
        const ok = g.action(action);
        if (!policy.startsWith('random')) assert.ok(ok);
      }
      if (g.warning?.turns === 1 && policy.endsWith('-best')) routeActions += +bestRoute(g);
      const preview = g.forecastPreview(),
        prev = g.score;
      if (preview?.exact) previewCount++;
      expected += g.active.length;
      assert.ok(g.action('drop'));
      finish(g);
      validate(g, expected);
      if (preview?.exact) {
        assert.deepEqual(g.board, preview.after);
        assert.equal(g.score - prev, preview.points);
        // Verify that the weather itself didn't cause a top-out.
        const upcoming = g.next;
        if (g.over) {
          const left = Math.floor((W - 1 - Math.max(...upcoming.map((p) => p.x))) / 2);
          assert.ok(upcoming.some((p) => preview.before[p.y][p.x + left] !== null));
        }
      }
      let kind = null,
        follow = false;
      for (const e of g.events.splice(0)) {
        if (e.type === 'weather') {
          assert.equal(kind, null, 'More than one weather event triggered on a single drop');
          assert.ok(weather);
          kind = e.plan.kind;
          experiences.add(kind);
          const v = events[kind];
          v.count++;
          v.hitRooms += e.plan.targets.length;
          v.empty += +!e.plan.targets.length;
          v.points += e.points || 0;
          bonus += e.points || 0;
        }
        if (e.type === 'clear' && kind && !follow) {
          events[kind].followUp++;
          follow = true;
        }
      }
      if (kind && g.over) onWeatherDeath++;

      assert.equal(!!kind, !!preview?.exact);
      if (weather) assert.equal(!!kind, i % 5 === 2);
    }
    turns += i;
    drops.push(i);
    alive += +!g.over;
    score += g.score;
    total += g.cleared;
    allThree += +(experiences.size === 3);
  }
  drops.sort((a, b) => a - b);
  return {
    policy,
    weather,
    SEEDS,
    CAP,
    turns,
    median: drops[Math.floor(SEEDS / 2)],
    p10: drops[Math.floor(0.1 * SEEDS)],
    p90: drops[Math.floor(0.9 * SEEDS)],
    survived: alive,
    meanDrops: +(turns / SEEDS).toFixed(2),
    meanScore: Math.round(score / SEEDS),
    perDrop: +(score / turns).toFixed(2),
    evacuations: total,
    ...(weather ? { allThree, onWeatherDeath, routeActions, previewCount, bonus, events } : {}),
  };
}
for (const policy of policies)
  for (const weather of [false, true]) console.log(JSON.stringify(test(policy, weather)));

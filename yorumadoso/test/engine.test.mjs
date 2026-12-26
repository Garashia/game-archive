// From a checkout, run: node --test test/engine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, W, H } from '../engine.mjs';

function seeded(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function puzzle(rows, cells) {
  const g = new Game(seeded(1));
  g.board.forEach((row) => row.fill(null));
  rows.forEach((row, i) => {
    for (const [x, c] of Array.from(row).entries()) {
      if (c !== '.') g.board[H - rows.length + i][x] = Number(c);
    }
  });
  g.active = cells.map(([x, y, c]) => ({ x, y, c }));
  return g;
}

const count = (g) => g.board.flat().filter((c) => c !== null).length;
const log = (g) => g.events.splice(0).map((event) => event.type);

test('opening is balanced, stable and resolves the first drop without moving', () => {
  const g = new Game();
  assert.equal(count(g), 20);
  assert.equal(g.score, 0);
  for (let c = 0; c < 4; c++) assert.equal(g.board.flat().filter((v) => v === c).length, 5);
  for (let y = 1; y < H; y++) {
    for (let x = 1; x < W; x++) {
      const square = g.board.slice(y - 1, y + 1).flatMap((row) => row.slice(x - 1, x + 1));
      assert.ok(square.includes(null) || new Set(square).size < 4);
    }
  }
  assert.deepEqual(g.ghost(), [
    { x: 2, y: 7, c: 0 },
    { x: 2, y: 8, c: 2 },
    { x: 3, y: 8, c: 1 },
  ]);
  assert.equal(g.action('drop'), true);
  assert.equal(g.phase, 'clear');
  assert.equal(g.chain, 1);
  assert.deepEqual(g.active, []);
  assert.deepEqual(g.ghost(), []);
  assert.equal(g.score, 500);
  assert.equal(g.cleared, 5);
  assert.equal(g.events[0].distance, 6);
  assert.deepEqual(g.events[2].cells, g.matches);
  assert.deepEqual(log(g), ['drop', 'lock', 'clear']);
  assert.equal(g.action('drop'), false);
  g.tick(399);
  assert.equal(g.remaining, 1);
  assert.equal(count(g), 23);
  g.tick(1);
  assert.equal(count(g), 18);
  assert.equal(g.phase, 'settle');
  assert.deepEqual(g.events[0].moves, [{ x: 2, from: 7, to: 9, c: 0 }]);
  assert.equal(g.board[9][2], 0);
  assert.equal(g.action('rotate'), false);
  g.tick(200);
  assert.equal(g.phase, 'fall');
  assert.equal(g.chain, 0);
  assert.deepEqual(g.active, [
    { x: 2, y: 0, c: 3 },
    { x: 3, y: 0, c: 0 },
  ]);
});

test('rotation and color cycling are independent; invalid moves leave no events', () => {
  const g = new Game(),
    before = g.active;
  assert.equal(g.action('rotate'), true);
  assert.deepEqual(g.active, [
    { x: 3, y: 1, c: 0 },
    { x: 2, y: 1, c: 2 },
    { x: 2, y: 2, c: 1 },
  ]);
  for (let i = 0; i < 3; i++) g.action('rotate');
  assert.deepEqual(g.active, before);
  g.action('cycle');
  assert.deepEqual(
    g.active.map((p) => p.c),
    [2, 1, 0],
  );
  g.action('cycle');
  g.action('cycle');
  assert.deepEqual(g.active, before);
  g.action('left');
  g.action('left');
  log(g);
  assert.equal(g.action('left'), false);
  assert.equal(g.action('unknown'), false);
  assert.equal(g.action('right'), true);
  assert.equal(g.action('down'), true);
  assert.deepEqual(log(g), ['right', 'down']);
});

test('bar rotates at the ceiling and both walls without leaving the board', () => {
  for (const x of [0, W - 1]) {
    const g = puzzle(
      [],
      [
        [x, 0, 1],
        [x, 1, 2],
        [x, 2, 0],
      ],
    );
    assert.ok(g.action('rotate'));
    assert.equal(
      g.active.every((cell) => cell.y === 1 && cell.x >= 0 && cell.x < W),
      true,
    );
  }
  const g = puzzle(
    [],
    [
      [0, 0, 0],
      [1, 0, 1],
      [2, 0, 2],
    ],
  );
  g.action('rotate');
  assert.deepEqual(
    g.active.map((p) => p.y),
    [0, 1, 2],
  );
});

test('a landing separates unsupported rooms before checking for matches', () => {
  const g = puzzle(
    ['.1', '20'],
    [
      [0, 0, 3],
      [1, 0, 2],
    ],
  );
  assert.deepEqual(
    g.ghost().map((p) => p.y),
    [8, 8],
  );
  g.action('drop');
  assert.equal(g.phase, 'settle');
  assert.equal(g.score, 0);
  assert.equal(g.board[9][0], 3);
  assert.equal(g.board[8][1], 2);
  g.tick(200);
  assert.equal(g.phase, 'clear');
  assert.equal(g.score, 400);
});

test('overlapping squares and connected neighbors score once; diagonals stay', () => {
  const g = puzzle(
    ['0010..0', '3323..1'],
    [
      [4, 0, 0],
      [5, 0, 1],
    ],
  );
  // This separate pair lands on the ground to trigger evaluation.
  g.action('drop');
  assert.equal(g.cleared, 8);
  assert.equal(new Set(g.matches.map((p) => p.y * W + p.x)).size, 8);
  g.tick(400);
  assert.equal(count(g), 4);
  assert.deepEqual(g.board[10], [null, null, null, null, 0, 1, 1]);
});

test('a connected same-color path can turn; a full row alone never clears', () => {
  const g = puzzle(
    ['0......', '0001...', '102333.'],
    [
      [5, 0, 0],
      [6, 0, 1],
    ],
  );
  g.action('drop');
  g.tick(200);
  assert.equal(g.cleared, 10);
  assert.ok(g.matches.some((p) => p.x === 0 && p.y === H - 3));
  g.tick(600);
  assert.equal(count(g), 3);
  const row = puzzle(
    ['01230'],
    [
      [5, 0, 2],
      [6, 0, 1],
    ],
  );
  row.action('drop');
  assert.equal(row.score, 0);
  assert.equal(count(row), W);
});

test('two waves chain across gravity; score, clear count and level advance once per wave', () => {
  const g = puzzle(
    ['.2', '.3', '01', '10'],
    [
      [2, 0, 2],
      [2, 1, 3],
    ],
  );
  g.cleared = 18;
  g.action('drop');
  assert.equal(g.chain, 1);
  assert.equal(g.score, 400);
  g.tick(600);
  assert.equal(g.chain, 2);
  assert.equal(g.score, 1200);
  assert.equal(g.cleared, 26);
  assert.equal(g.level, 2);
  assert.ok(g.interval < 1500);
  assert.deepEqual(log(g), ['drop', 'lock', 'clear', 'settle', 'clear', 'level']);
  g.tick(400);
  assert.equal(count(g), 0);
  assert.equal(g.chain, 0);
});

test('gravity, delayed lock and bounded lock resets', () => {
  const g = new Game();
  g.tick(1499);
  assert.equal(g.active[0].y, 1);
  g.tick(1);
  assert.equal(g.active[0].y, 2);
  g.tick(5 * 1500);
  assert.deepEqual(g.active, g.ghost());
  assert.equal(g.action('down'), false);
  for (let i = 0; i < 9; i++) {
    g.tick(499);
    assert.ok(g.action('cycle'));
  }
  assert.equal(g.phase, 'fall');
  g.tick(1);
  assert.equal(g.phase, 'clear');
});

test('spawn obstruction ends the run, further ticks and input are ignored', () => {
  const g = puzzle(Array(H - 1).fill('..3'), [
    [2, 0, 1],
    [3, 0, 2],
  ]);
  g.action('drop');
  g.tick(200);
  assert.equal(g.phase, 'over');
  assert.equal(g.over, true);
  assert.deepEqual(log(g), ['drop', 'lock', 'settle', 'over']);
  assert.equal(g.action('left'), false);
  g.tick(30000);
  assert.deepEqual(log(g), []);
  assert.equal(count(g), H + 1);
});

test('seeded play never loses rooms or creates an invalid spawn', () => {
  for (let seed = 0; seed < 100; ++seed) {
    const random = seeded(seed),
      g = new Game(random);
    let total = count(g);
    for (let turn = 0; !g.over && turn < 100; ++turn) {
      assert.equal(g.phase, 'fall');
      assert.equal(new Set(g.active.map((p) => p.c)).size, g.active.length);
      assert.ok([2, 3].includes(g.active.length));
      for (let i = 0; i < 12; ++i) {
        const name = ['left', 'right', 'cycle', 'rotate', 'down'][Math.floor(random() * 5)];
        g.action(name);
        for (const { x, y } of [...g.active, ...g.ghost()]) assert.equal(g.board[y]?.[x], null);
      }
      total += g.active.length;
      g.action('drop');
      while (['settle','clear','weather'].includes(g.phase)) g.tick(g.remaining);
      assert.equal(count(g) + g.cleared, total);
      for (let x = 0; x < W; x++) {
        for (let y = 1; y < H; y++) {
          if (g.board[y - 1][x] !== null) assert.notEqual(g.board[y][x], null);
        }
      }
    }
  }
});

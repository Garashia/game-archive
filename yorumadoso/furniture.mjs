// Three planes per apartment, drawn once at native pixel resolution.
// Top left is (0,0). The shader provides the corners and the floor.
export function drawRoom(ctx, color, layer) {
  const r = (x, y, w, h, c) => {
    ctx.fillStyle = '#' + c;
    ctx.fillRect(x, y, w, h);
  };
  const sprite = (x, y, p, rows) =>
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') r(x + i, y + j, 1, 1, p[row[i]]);
    });
  const wall = (colors, cx, cy, sx, sy) => {
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const d = Math.hypot((x - cx) / sx, (y - cy) / sy);
        r(x, y, 1, 1, colors[Math.min(colors.length - 1, Math.floor(d))]);
      }
    }
  };
  const rect = (x, y, w, h, c) => {
    r(x + 1, y, w - 2, h, c);
    r(x, y + 1, w, h - 2, c);
  };
  const star = (x, y, c) => {
    r(x, y - 1, 1, 3, c);
    r(x - 1, y, 3, 1, c);
  };
  if (color === 0) {
    const ink = '3f1020',
      dark = '6e1820',
      wine = 'a92b1d',
      red = 'd8421a',
      tangerine = 'fe7820',
      gold = 'ffb838',
      light = 'ffe477',
      white = 'ffffcf';
    if (layer === 0) {
      wall(
        ['ffff97', 'ffec69', 'ffda51', 'ffbc3f', 'ffa42c', 'ff8d25', 'f7761d', 'e95415', 'd03c1c'],
        37,
        17,
        6,
        5,
      );
      // A framed sunset over mountains.
      r(5, 6, 21, 16, 'db5716');
      r(5, 5, 21, 15, dark);
      r(6, 6, 19, 13, gold);
      r(7, 7, 17, 11, wine);
      r(8, 8, 15, 9, 'ff943a');
      r(8, 12, 15, 5, 'ffd45a');
      rect(16, 9, 5, 5, light);
      rect(17, 9, 3, 4, white);
      for (let i = 0; i < 5; i++) r(12 - i, 11 + i, 2 * i + 1, 6 - i, red);
      r(17, 15, 6, 2, tangerine);
      r(20, 14, 3, 1, tangerine);
      r(8, 15, 3, 2, wine);
      r(8, 14, 2, 1, wine);
      r(11, 16, 3, 1, wine);
      r(19, 16, 4, 1, dark);
      r(21, 15, 2, 1, dark);
      r(0, 41, 48, 7, wine);
      r(0, 41, 48, 1, 'fe8227');
    } else if (layer === 1) {
      // The overhanging lampshade is brightest beneath the bulb.
      r(37, 15, 2, 28, dark);
      r(37, 16, 1, 22, wine);
      r(35, 41, 6, 2, dark);
      r(33, 42, 10, 2, ink);
      r(41, 16, 1, 6, red);
      r(41, 22, 1, 2, dark);
      sprite(
        31,
        8,
        [dark, tangerine, gold, light, white],
        [
          '......00......',
          '...11111111...',
          '...23333332...',
          '..1333443331..',
          '..2334444332..',
          '.133444444331.',
          '.234444444432.',
          '13344444444331',
          '23344444444332',
          '11111111111111',
          '.....4444.....',
          '......44......',
        ],
      );
      // Low, overstuffed orange sofa.
      r(4, 38, 3, 6, ink);
      r(28, 38, 3, 6, ink);
      rect(3, 23, 29, 17, dark);
      for (const x of [4, 18]) {
        rect(x, 24, 13, 11, tangerine);
        r(x + 1, 24, 11, 1, gold);
        r(x, 27, 13, 6, red);
        r(x, 31, 13, 2, wine);
        r(x, 34, 13, 2, 'ff9a24');
        r(x, 34, 13, 1, 'ffc03e');
      }
      rect(2, 36, 31, 6, ink);
      r(3, 36, 29, 4, wine);
      r(5, 36, 25, 2, red);
      sprite(
        7,
        26,
        [dark, red, gold, light, white],
        ['....333.', '.3333343', '33333223', '32233223', '.3222223', '.2222222', '.1222211', '..1111..'],
      );
      for (const x of [1, 28]) {
        rect(x, 31, 6, 10, dark);
        rect(x + 1, 31, 4, 9, red);
        r(x + 1, 31, 4, 1, light);
        r(x + 1, 32, 4, 2, tangerine);
        r(x + 1, 36, 4, 4, wine);
      }
    } else {
      // Side table and a steaming cup.
      r(24, 39, 2, 7, ink);
      r(40, 39, 2, 7, ink);
      rect(21, 37, 24, 4, ink);
      r(22, 37, 22, 1, light);
      r(22, 38, 22, 1, 'eb6a17');
      sprite(
        29,
        29,
        [ink, dark, tangerine, light, white],
        ['..4....', '...4...', '..4....', '44444..', '3222344', '33223.3', '.32233.', '.1111..'],
      );
      sprite(
        0,
        29,
        [ink, dark, wine, red, tangerine],
        [
          '..........',
          '....22....',
          '....122..4',
          '....11..23',
          '12..11.13.',
          '112..1.1..',
          '.011.11.22',
          '...011.11.',
          '....111...',
          '..4444444.',
          '..1111111.',
          '...00111..',
          '...00111..',
          '...00111..',
          '...00000..',
          '..........',
        ],
      );
    }
  } else if (color === 1) {
    const ink = '091138',
      dark = '111f64',
      blue = '1a4bb7',
      royal = '256af2',
      azure = '189bff',
      sky = '32d7ff',
      light = '79faff',
      white = 'e7ffff';
    if (layer === 0) {
      wall(
        ['cdffff', '9affff', '74faff', '49eaff', '20cdff', '1fabff', '268cf6', '2166df', '2146b5'],
        18,
        22,
        5,
        4,
      );
      r(0, 42, 48, 6, dark);
      r(0, 41, 48, 1, royal);
      // Bracket shelf and books.
      r(26, 10, 20, 2, dark);
      r(26, 9, 20, 1, light);
      r(29, 12, 2, 2, blue);
      r(41, 12, 2, 2, blue);
      for (const [x, h, c] of [
        [28, 5, blue],
        [30, 7, dark],
        [32, 6, light],
        [35, 4, blue],
      ]) {
        r(x, 9 - h, 2, h, c);
        r(x, 10 - h, 1, 1, sky);
      }
      r(39, 6, 5, 3, dark);
      r(38, 6, 7, 1, sky);
      r(41, 3, 1, 3, dark);
      r(39, 3, 2, 2, blue);
      r(42, 2, 2, 2, sky);
      r(3, 5, 6, 5, royal);
      r(3, 4, 6, 5, light);
      r(4, 5, 4, 3, azure);
      r(5, 5, 1, 1, white);
      r(10, 3, 4, 4, blue);
      r(10, 3, 4, 3, white);
      r(3, 11, 2, 2, white);
    } else if (layer === 1) {
      // Computer and a little mountain scene on the screen.
      r(16, 24, 4, 6, dark);
      r(13, 29, 10, 2, dark);
      rect(5, 11, 26, 16, ink);
      r(6, 12, 24, 13, light);
      r(7, 13, 22, 11, sky);
      r(7, 17, 22, 7, '8affff');
      r(7, 20, 22, 4, 'd3ffff');
      rect(20, 14, 6, 6, white);
      for (let i = 0; i < 5; i++) r(Math.max(7, 14 - i * 2), 17 + i, 1 + i * 4, 1, '3dc4ff');
      r(9, 22, 20, 2, azure);
      r(22, 21, 7, 2, azure);
      r(24, 20, 5, 1, azure);
      r(26, 19, 3, 1, azure);
      r(7, 20, 3, 4, royal);
      r(10, 21, 2, 3, royal);
      r(12, 22, 3, 2, royal);
      r(15, 23, 3, 1, royal);
      r(7, 17, 1, 1, white);
      r(10, 15, 3, 1, light);
      r(11, 14, 1, 3, white);
      r(26, 26, 2, 1, sky);
      // RGB tower.
      rect(34, 15, 10, 17, dark);
      r(35, 16, 8, 15, blue);
      r(37, 16, 6, 15, ink);
      for (const y of [18, 24]) {
        rect(38, y, 5, 5, sky);
        rect(39, y + 1, 3, 3, blue);
        r(40, y + 2, 1, 1, white);
      }
      r(4, 32, 3, 12, ink);
      r(37, 32, 6, 12, ink);
      r(2, 30, 44, 4, ink);
      r(2, 30, 44, 1, light);
      r(2, 31, 44, 1, azure);
      r(9, 29, 13, 1, white);
      r(25, 29, 3, 1, light);
      r(38, 35, 5, 4, dark);
      r(38, 40, 5, 4, dark);
      r(39, 35, 2, 1, royal);
      r(39, 40, 2, 1, royal);
    } else {
      // Rim-lit swivel chair.
      r(25, 39, 2, 6, ink);
      r(21, 44, 10, 1, ink);
      r(21, 45, 2, 1, ink);
      r(29, 45, 2, 1, ink);
      rect(17, 37, 16, 4, ink);
      r(18, 37, 6, 1, azure);
      rect(22, 25, 13, 14, ink);
      rect(23, 26, 11, 11, dark);
      r(24, 25, 9, 1, light);
      r(22, 26, 2, 7, azure);
      r(24, 26, 8, 1, blue);
      r(25, 28, 8, 6, '122977');
      r(26, 35, 6, 2, ink);
      r(17, 33, 4, 2, ink);
      r(18, 34, 2, 4, ink);
      r(17, 33, 4, 1, azure);
      r(33, 33, 4, 2, ink);
      r(34, 34, 2, 4, ink);
    }
  } else if (color === 2) {
    const ink = '4a103f',
      dark = '801749',
      plum = 'b3235c',
      rose = 'ed3277',
      pink = 'ff6fa0',
      blush = 'ffadbf',
      light = 'ffdae2',
      white = 'fff7df';
    if (layer === 0) {
      wall(
        ['fff4be', 'ffdcc4', 'ffb4be', 'ff99b5', 'ff7aaa', 'fc5d94', 'fa3884', 'e0236c', 'bf215f'],
        35,
        14,
        6,
        5,
      );
      r(0, 40, 48, 8, plum);
      r(0, 40, 48, 1, rose);
      // A garland of star lights.
      for (let i = 0; i < 32; i++) {
        const h = Math.round(8 - (i - 13) ** 2 / 40);
        if (h >= 0) r(i, h, 1, 1, plum);
        if (i % 6 === 2 && h >= 0) {
          r(i, h, 1, 2, dark);
          star(i, h + 2, light);
          r(i, h + 2, 1, 1, white);
        }
      }
      // Suspended lamp.
      r(34, 0, 2, 10, dark);
      r(32, 8, 6, 2, plum);
      rect(30, 10, 10, 8, light);
      rect(31, 11, 8, 6, white);
      r(32, 17, 6, 1, blush);
      r(34, 18, 2, 1, rose);
      star(23, 18, white);
      star(28, 22, light);
    } else if (layer === 1) {
      // Dark bed frame and a tiny nightstand.
      rect(1, 19, 5, 24, dark);
      r(2, 21, 1, 17, rose);
      rect(3, 33, 37, 9, ink);
      r(5, 39, 33, 2, plum);
      r(4, 40, 3, 4, ink);
      r(35, 40, 3, 4, ink);
      r(39, 32, 8, 12, dark);
      r(39, 33, 7, 5, plum);
      r(42, 34, 2, 1, pink);
      r(39, 31, 8, 1, white);
      rect(40, 26, 6, 5, plum);
      r(41, 27, 4, 3, light);
      r(43, 27, 1, 2, dark);
      rect(5, 29, 35, 9, blush);
      r(6, 30, 32, 3, light);
      r(6, 34, 32, 2, pink);
      rect(4, 24, 11, 7, white);
      r(5, 29, 10, 2, blush);
      r(6, 28, 8, 1, light);
      // Plush bear tucked behind the quilt.
      sprite(
        8,
        15,
        [ink, dark, plum, rose, pink, blush, light, white],
        [
          '..111.......111..',
          '.15541.....14551.',
          '15334411111443351',
          '15335555555553351',
          '.144566666655441.',
          '..1555555555551..',
          '.155555555555551.',
          '.155005555500551.',
          '.145005666500541.',
          '.144456000654441.',
          '..1445660665441..',
          '...14456665441...',
          '..1254444444521..',
          '.145224555422541.',
          '.154445666544451.',
          '.144445666544441.',
          '..1124444444211..',
        ],
      );
      // Puffy quilt.
      rect(17, 29, 23, 10, rose);
      r(19, 29, 19, 1, blush);
      r(18, 30, 21, 2, pink);
      r(24, 36, 15, 2, plum);
      r(20, 33, 2, 6, plum);
      rect(15, 28, 8, 11, blush);
      r(16, 28, 6, 2, white);
      r(15, 32, 8, 6, pink);
      r(17, 34, 1, 5, rose);
      r(21, 34, 1, 4, rose);
      sprite(28, 31, [blush, light], ['.11.11.', '1111111', '0111110', '.01110.', '..010..', '...0...']);
    } else {
      // Bedside slippers and rug.
      rect(9, 43, 26, 3, plum);
      r(11, 43, 22, 1, rose);
      for (const x of [13, 19]) {
        rect(x, 40, 5, 6, dark);
        rect(x, 40, 5, 4, pink);
        r(x + 1, 40, 3, 1, blush);
      }
    }
  } else {
    const ink = '052c3d',
      dark = '0a4948',
      pine = '0b6656',
      leaf = '0ba46c',
      green = '2bd58a',
      mint = '5bffc3',
      light = 'b6ffcc',
      white = 'ecffda';
    const p = [ink, dark, pine, leaf, green, mint, light, white];
    if (layer === 0) {
      wall(['deffda', 'b5ffce', '83ffbe', '50fcae', '3ee7a6', '21c78c', '0aac7e', '0e876f'], 22, 18, 5, 5);
      r(0, 40, 48, 8, pine);
      r(0, 40, 48, 1, green);
      // Hanging planter and trailing vine.
      r(9, 0, 1, 4, pine);
      for (let i = 0; i < 5; i++) {
        r(9 - i, 3 + i * 2, 1, 2, pine);
        r(9 + i, 3 + i * 2, 1, 2, pine);
      }
      sprite(2, 7, p, [
        '...........43..',
        '.34...33..432..',
        '.234.343.232...',
        '..233.2233..45.',
        '...1322333332..',
        '.111111111111..',
        '..2555555552...',
        '..2344444442...',
        '..2333434432...',
        '...12222221....',
      ]);
      r(4, 13, 1, 7, dark);
      r(16, 12, 1, 6, pine);
      for (const y of [14, 18]) {
        r(2, y, 2, 2, pine);
        r(5, y + 1, 2, 2, dark);
        r(16, y - 2, 2, 2, leaf);
      }
      star(22, 6, white);
      star(19, 14, white);
    } else if (layer === 1) {
      // Broad-leaf tropical plant in a glazed ceramic pot.
      r(33, 14, 2, 22, pine);
      r(34, 22, 1, 13, dark);
      for (let i = 0; i < 6; i++) {
        r(27 + i, 18 + i, 2, 2, pine);
        r(39 - i, 21 + i, 2, 2, dark);
        r(28 + i, 27 + i, 1, 2, pine);
      }
      const broad = [
        '....5554.....',
        '..54444433...',
        '.5334433332..',
        '543333.33322.',
        '433.333332222',
        '33..332233.21',
        '3..3322.222.1',
        '...22...122..',
        '........12...',
      ];
      const paintLeaf = (x, y, flip, palette) =>
        sprite(x, y, palette, flip ? broad.map((row) => [...row].reverse().join('')) : broad);
      paintLeaf(23, 10, false, p);
      paintLeaf(32, 5, true, p);
      paintLeaf(34, 14, true, [ink, ink, dark, pine, leaf, mint]);
      paintLeaf(21, 19, false, [ink, ink, dark, pine, green, light]);
      paintLeaf(33, 23, true, p);
      sprite(25, 31, p, [
        '.1111111111111111.',
        '.1666666666666661.',
        '.1444555555555541.',
        '.1111111111111111.',
        '..13344444444431..',
        '..12334444444431..',
        '..12334444444431..',
        '...123344444431...',
        '...123344444331...',
        '...123333333221...',
        '...122222222221...',
        '....1111111111....',
      ]);
      // Small succulent on a stool.
      r(3, 34, 17, 3, ink);
      r(4, 34, 15, 1, light);
      r(4, 35, 15, 1, pine);
      r(5, 37, 2, 7, dark);
      r(16, 37, 2, 7, dark);
      r(6, 40, 11, 1, dark);
      sprite(5, 21, p, [
        '.....43......',
        '.....433..54.',
        '.53..333.442.',
        '.443..32432..',
        '..333.3232...',
        '....32222.43.',
        '..334222332..',
        '.12222222221.',
        '.16666666661.',
        '..255555552..',
        '..234444432..',
        '..223333332..',
        '...1111111...',
      ]);
    } else {
      sprite(14, 34, p, [
        '..........11......',
        '.........1661.....',
        '........16..31....',
        '........14..21.111',
        '.43...144444441..1',
        '.123..133333321..1',
        '..123.122233321..1',
        '...12212223332111.',
        '....12122233321...',
        '......112222211...',
        '.......1111111....',
      ]);
      sprite(0, 34, p, [
        '...3........',
        '...32.....3.',
        '2..22...332.',
        '02.12..322..',
        '002.1.221...',
        '00021211....',
        '000110..332.',
        '1000011112..',
        '11000011....',
        '111001......',
        '10000.......',
      ]);
    }
  }
}

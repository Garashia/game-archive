import { W, H } from './engine.mjs';
import { IMPACT_MS, planWeather } from './weather.mjs';
import { weatherIcon, paintWeather } from './weather-art.mjs';
import { lamps } from './rooms.mjs';

const $ = (id) => document.getElementById(id);
const details = {
  bolt: {
    name: '落雷',
    label: '避雷針を移動',
    rule: '避雷針の列のいちばん上に落雷。上下左右に同じ色でつながる部屋が一緒に引っ越します。',
  },
  wind: {
    name: '台風',
    label: '風向を反転',
    rule: '各列のいちばん上の部屋が、風に乗って隣の列へ。端を越えた部屋は反対側から戻ります。',
  },
  quake: {
    name: '地震',
    label: '震源を移動',
    rule: '指定した3列の1階が地中に沈みます。上の部屋が1階ずつ下がるので、段差を使って満室を狙えます。',
  },
  calm: { name: '小休止', label: '予報待ち' },
};
function location(p) {
  if (p.kind === 'wind') return p.dir === 1 ? '屋上が右へ移動' : '屋上が左へ移動';
  if (p.kind === 'bolt') return p.col + 1 + '列目から同色へ';
  return p.col + 1 + '〜' + (p.col + 3) + '列目の1階';
}

export function initGuide() {
  for (const kind of ['bolt', 'wind', 'quake']) {
    const d = details[kind],
      el = document.createElement('div');
    el.className = 'weatherRule';
    el.innerHTML =
      '<span class="guideIcon">' +
      weatherIcon(kind) +
      '</span><span><b>' +
      d.name +
      '</b>　' +
      d.rule +
      '</span>';
    $('disasterRules').append(el);
  }
}

let last = '';
export function updateBulletin(game, started) {
  const p = game.impact || game.warning,
    kind = p?.kind || 'calm',
    d = details[kind];
  const key = [game.weather, started, game.phase, kind, p?.turns, p?.dir, p?.col, game.wait].join('|');
  if (last === key) return;
  last = key;
  $('introRule').hidden = started;
  $('mode').hidden = started;
  $('modeIcon').innerHTML = weatherIcon(game.weather ? 'bolt' : 'calm');
  $('mode').setAttribute('aria-pressed', String(game.weather));
  $('modeLabel').textContent = game.weather ? '災害あり' : '災害なし';
  $('weatherPanel').hidden = !game.weather;
  if (!game.weather) return;
  const ready = game.phase === 'fall' && !!game.warning;
  $('weatherPanel').dataset.kind = kind;
  $('weatherPanel').dataset.final = String(p?.turns === 1);
  $('weatherIcon').innerHTML = weatherIcon(kind);
  $('eventName').textContent = d.name;
  $('countdown').textContent = !p
    ? 'あと' + game.wait + '手'
    : game.impact
      ? '発生中'
      : 'あと' + p.turns + '手';
  $('prediction').textContent = p ? location(p) : '次の予報まで';
  $('routeLabel').textContent = ready ? d.label : game.impact ? '発生中' : p ? '判定中' : '予報待ち';
  $('route').disabled = !ready;
  $('forecast').disabled = !ready;
  $('forecast').setAttribute(
    'aria-label',
    d.name +
      '、' +
      $('countdown').textContent +
      '、' +
      $('prediction').textContent +
      (ready ? '。発生後の盤面を見る' : ''),
  );
}

function diagram(canvas, board, plan) {
  const ctx = canvas.getContext('2d'),
    cell = canvas.width / W;
  ctx.setTransform(cell, 0, 0, cell, 0, 0);
  ctx.fillStyle = '#101631';
  ctx.fillRect(0, 0, W, H);
  board.forEach((row, y) =>
    row.forEach((c, x) => {
      ctx.fillStyle = c === null ? '#202748' : lamps[c];
      ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.92);
      if (c === null) return;
      ctx.fillStyle = '#190e3444';
      ctx.fillRect(x + 0.08, y + 0.74, 0.84, 0.18);
      ctx.fillStyle = '#f7f4ff66';
      ctx.fillRect(x + 0.1, y + 0.09, 0.8, 0.1);
    }),
  );
  if (plan) paintWeather(ctx, plan, 'warn', 0, 0, true);
}

export function updateReport(game) {
  const f = game.forecastPreview();
  if (!f) return;
  const p = f.plan,
    d = details[p.kind];
  $('reportIcon').innerHTML = weatherIcon(p.kind);
  $('reportName').textContent = d.name + '　あと' + p.turns + '手';
  $('reportWhen').textContent = location(p);
  $('reportRule').textContent = d.rule;
  diagram($('before'), f.before, p);
  diagram($('after'), f.after);
  $('beforeText').textContent = f.exact ? '着地・消去後' : '今の盤面';
  $('reportScore').textContent = (f.exact ? 'このまま落下で ' : '今ここで発生なら ') + '+' + f.points + '点';
  $('reportAction').textContent = d.label;
  $('reportNote').textContent =
    (f.exact
      ? '落下中の部屋と通常の消去を含む予測です。'
      : '落下中の部屋は含みません。残り1手で着地後の結果も計算します。') + ' 進路は何度でも変えられます。';
}

export function drawAdvisory(ctx, game, now, reduce) {
  if (game.phase === 'weather') {
    paintWeather(ctx, game.impact, 'hit', 1 - game.remaining / IMPACT_MS, now, reduce);
  } else if (game.warning && game.phase === 'fall') {
    paintWeather(ctx, planWeather(game.board, game.warning), 'warn', 0, now, reduce);
  }
}

// The storm state owns the board until its animation is complete.
// Keep the underlying cells untouched, even across a pause and resume.
export function animateImpact(rooms, game, reduce) {
  const p = game.impact;
  if (!p || reduce) return;
  const t = 1 - game.remaining / IMPACT_MS;
  if (p.kind === 'wind') {
    const u = Math.max(0, Math.min(1, (t - 0.07) / 0.86));
    const travel = u * u * (3 - 2 * u);
    for (const m of p.moves) {
      const tile = rooms.find((a) => a.x === m.fromX && a.y === m.fromY && !a.inFlight);
      if (!tile) continue;
      tile.inFlight = true;
      const apex = Math.min(m.y, m.fromY) - 0.7;
      const dy = Math.max(0, (u - 0.5) * 2);
      tile.y = apex + (m.fromY - apex) * Math.max(0, 1 - u * 2) ** 2 + (m.y - apex) * dy ** 2;
      tile.x = m.fromX + p.dir * travel;
      tile.scale = 1 - 0.12 * Math.sin(Math.PI * u);
      if (Math.abs(m.x - m.fromX) > 1) rooms.push({ ...tile, x: tile.x - W * p.dir });
    }
    return;
  }
  for (const target of p.targets) {
    const tile = rooms.find((r) => r.x === target.x && r.y === target.y);
    if (!tile) continue;
    if (p.kind === 'bolt') {
      tile.flash = 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.38));
      tile.scale = 1 - 0.98 * Math.max(0, (t - 0.46) / 0.54) ** 2;
    } else {
      tile.y += t ** 2;
      tile.x += 0.035 * Math.sin(t * 41);
    }
  }
}

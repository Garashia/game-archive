import { initGuide, updateBulletin, updateReport, drawAdvisory, animateImpact } from './bulletin.mjs';
import { Game, W, H } from './engine.mjs';
import { RoomView, lamps } from './rooms.mjs';
import { icon, decorate } from './art.mjs';
import { Chimes } from './sounds.mjs';

const $ = (id) => document.getElementById(id);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const number = (n) => String(n).padStart(6, '0');
const storage = {
  get(key) {
    try {
      return localStorage.getItem('yorumado.' + key);
    } catch {
      return null;
    }
  },
  set(key, val) {
    try {
      localStorage.setItem('yorumado.' + key, String(val));
    } catch {}
  },
};
decorate();
initGuide();
const view = new RoomView(),
  audio = new Chimes();
const board = $('board'),
  fx = $('particles'),
  under = $('overlay'),
  field = $('field'),
  modal = $('modal');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = Object.fromEntries(
  [...document.querySelectorAll('[data-action]')].map((b) => [b.dataset.action, b]),
);
const roomNames = ['夕灯りの居間', '夜ふかし書斎', 'クマの寝室', '月夜の温室'];
let game = new Game(),
  started = false,
  dialog = '',
  selected = 0;
const bestKey = () => (game.weather ? 'best.storm' : 'best');
let best = Number(storage.get(bestKey())) || 0,
  sound = storage.get('sound') === '1';
let now = 0,
  last = 0,
  lastPaint = -1e4,
  dirty = true,
  falling = [],
  sparks = [],
  preview = null,
  trail = [];
let motion = null;
let mouseX = 0,
  mouseY = 0,
  lookX = 0,
  lookY = 0,
  lastLook = -5000,
  gesture,
  repeat,
  trigger,
  delayed;
const ctx = under.getContext('2d'),
  effect = fx.getContext('2d');
function resize() {
  const cell = clamp(
    Math.round((field.getBoundingClientRect().width / W) * Math.min(2, window.devicePixelRatio || 1)),
    32,
    128,
  );
  for (const el of [under, board, fx]) {
    el.width = W * cell;
    el.height = H * cell;
  }
  ctx.setTransform(cell, 0, 0, cell, 0, 0);
  effect.setTransform(cell, 0, 0, cell, 0, 0);
  dirty = true;
  preview = null;
}
new ResizeObserver(resize).observe(field);
resize();
function stats() {
  if (game.score > best) {
    best = game.score;
    storage.set(bestKey(), best);
  }
  $('score').textContent = number(game.score);
  $('best').textContent = number(best);
  $('level').textContent = String(game.level).padStart(2, '0');
  $('meter').style.width = (100 * (game.cleared % game.target)) / game.target + '%';
  $('count').textContent = game.cleared % game.target;
}
function soundIcon() {
  $('sound').innerHTML = '<span data-icon="volume">' + icon(sound ? 'sound' : 'mute') + '</span>';
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').title = sound ? '音をオフにする' : '音をオンにする';
  $('sound').setAttribute('aria-label', $('sound').title);
}
$('sound').onclick = () => {
  sound = !sound;
  storage.set('sound', +sound);
  audio.enable(sound);
  audio.play('cycle');
  soundIcon();
};
function start() {
  if (started || dialog) return;
  started = true;
  $('start').hidden = true;
  audio.enable(sound);
  audio.play('start');
  dirty = true;
}
$('start').onclick = start;
function reset(weather = game.weather) {
  closeDialog(true);
  game = new Game(Math.random, { weather });
  best = Number(storage.get(bestKey())) || 0;
  started = false;
  $('start').hidden = false;
  preview = null;
  sparks = [];
  falling = [];
  trail = [];
  dirty = true;
  motion = null;
  $('points').textContent = '';
  stats();
}
function route() {
  if ((dialog && dialog !== 'report') || !game.action('route')) return;
  audio.enable(sound);
  events();
  dirty = true;
  if (dialog === 'report') updateReport(game);
}
$('mode').onclick = () => {
  if (!started && !dialog) {
    reset(!game.weather);
    audio.enable(sound);
    audio.play('cycle');
  }
};
$('route').onclick = $('reportRoute').onclick = route;
$('forecast').onclick = () => {
  if (game.warning && game.phase === 'fall') openDialog('report');
};
function action(name) {
  if (dialog || game.over) return;
  start();
  if (name === 'drop' && game.phase === 'fall') {
    trail = game.active.map((p, i) => ({ ...p, end: game.ghost()[i].y, t: now }));
  }
  const prev = game.active;
  if (game.action(name)) {
    if (name !== 'cycle' && name !== 'drop') tween(prev);
    else motion = null;
    dirty = true;
    events();
    const b = buttons[name];
    if (b) {
      b.classList.add('pressed');
      clearTimeout(b.animTimer);
      b.animTimer = setTimeout(() => b.classList.remove('pressed'), 105);
    }
  }
}
function tween(prev) {
  if (!reduce && game.active.length === prev.length) motion = { from: prev, to: game.active, t: now };
}
function burst(cells) {
  if (reduce) return;
  for (const p of cells)
    for (let j = 0; j < 10; j++) {
      sparks.push({
        x: p.x + Math.random(),
        y: p.y + Math.random(),
        color: j % 3 ? lamps[p.c] : '#fff6d4',
        born: now + 140 + Math.random() * 120,
        vx: (Math.random() - 0.5) * 2,
        vy: -1.5 - Math.random() * 2.3,
        life: 400 + Math.random() * 530,
      });
    }
}
function showPoints(label, points) {
  const popup = $('points');
  popup.innerHTML = '<small>' + label + '</small>+' + points;
  popup.getAnimations().forEach((a) => a.cancel());
  popup.style.opacity = '0';
  popup.animate(
    [
      { opacity: 0, transform: 'translateY(15px)' },
      { opacity: 1, offset: 0.13 },
      { opacity: 1, offset: 0.73 },
      { opacity: 0, transform: 'translateY(-25px)' },
    ],
    { duration: 1080 },
  );
}
function events() {
  let direct = 0;
  for (const e of game.events.splice(0)) {
    audio.play(e.type === 'weather' ? e.plan.kind : e.type, e.chain);
    if (e.type === 'weather') {
      cancelHold();
      cancelGesture();
      if (e.plan.removed) burst(e.plan.targets);
    }
    if (e.type === 'aftermath') {
      stats();
      if (e.plan.removed && game.matches.length) direct = e.plan.points;
      if (e.plan.removed && !game.matches.length) {
        showPoints(e.plan.removed + '室 避難！', e.plan.points);
      }
    }
    if (e.type === 'lock') {
      cancelHold();
      cancelGesture();
    }
    if (e.type === 'settle') falling = e.moves;
    if (e.type === 'clear') {
      burst(e.cells);
      stats();
      showPoints(
        e.chain > 1 ? e.chain + ' 連鎖！' : e.cells.length + '室 お引っ越し！',
        e.points + (direct || 0),
      );
    }
    if (e.type === 'level') stats();
    if (e.type === 'over') openDialog('result');
  }
}
function drawGrid() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(115,141,202,.17)';
  for (let x = 1; x < W; x++) ctx.fillRect(x - 0.011, 0, 0.022, H);
  for (let y = 1; y < H; y++) ctx.fillRect(0, y - 0.011, W, 0.022);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#a6b5ff04' : '#9abfff08';
      ctx.fillRect(x + 0.03, y + 0.03, 0.94, 0.94);
      if (x && y) {
        ctx.fillStyle = '#6d7caa9e';
        ctx.fillRect(x - 0.022, y - 0.022, 0.044, 0.044);
      }
    }
  const ghost = game.ghost();
  ctx.save();
  const unit = board.width / W;
  for (let i = 0; i < ghost.length; i++) {
    const { x, y, c } = ghost[i];
    if (y === game.active[i].y) continue;
    ctx.fillStyle = lamps[c] + '28';
    ctx.fillRect(x + 0.045, y + 0.045, 0.91, 0.91);
    ctx.strokeStyle = lamps[c] + 'da';
    ctx.lineWidth = 0.034;
    ctx.setLineDash([0.113, 0.064]);
    ctx.strokeRect(x + 0.053, y + 0.053, 0.894, 0.894);
  }
  for (const p of game.active) {
    ctx.fillStyle = ctx.shadowColor = lamps[p.c];
    ctx.globalAlpha = motion ? 0.22 : 1;
    ctx.shadowBlur = 0.28 * unit;
    ctx.fillRect(p.x + 0.01, p.y + 0.01, 0.98, 0.98);
  }
  ctx.restore();
}
function drawFx() {
  effect.clearRect(0, 0, W, H);
  if (!reduce) {
    trail = trail.filter((p) => now - p.t < 150);
    for (const p of trail) {
      const g = effect.createLinearGradient(p.x, p.y, p.x, p.end + 1);
      g.addColorStop(0, lamps[p.c] + '00');
      g.addColorStop(1, lamps[p.c]);
      effect.globalAlpha = 0.5 * (1 - (now - p.t) / 150);
      effect.fillStyle = g;
      effect.fillRect(p.x + 0.08, p.y, 0.84, p.end - p.y + 1);
    }
    sparks = sparks.filter((p) => now - p.born < p.life);
    for (const p of sparks) {
      const age = (now - p.born) / p.life;
      if (age < 0) continue;
      effect.globalAlpha = 1 - age;
      effect.fillStyle = p.color;
      const x = p.x + p.vx * age,
        y = p.y + age * p.vy + age * age;
      effect.fillRect(x - 0.035, y - 0.035, 0.07, 0.07);
      if (age < 0.55) {
        effect.fillRect(x - 0.09, y - 0.01, 0.18, 0.02);
        effect.fillRect(x - 0.01, y - 0.09, 0.02, 0.18);
      }
    }
    effect.globalAlpha = 1;
  }
}
function render() {
  updateBulletin(game, started);
  if (dialog === 'tour') {
    view.render($('room'), [{ x: 0, y: 0, c: selected }], 1, 1, lookX, lookY, true);
    return;
  }
  if (preview !== game.next) {
    preview = game.next;
    const dx = (2 - Math.max(...preview.map((p) => p.x))) * 0.5;
    const dy = (1 - Math.max(...preview.map((p) => p.y))) * 0.5;
    view.render(
      $('next'),
      preview.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
      3,
      2,
      -0.3,
      0.38,
    );
  }
  const rooms = [];
  game.board.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === null) return;
      const p = { x, y, c };
      if (game.phase === 'settle' && !reduce) {
        const fall = falling.find((f) => f.x === x && f.to === y);
        if (fall) p.y = fall.from + (y - fall.from) * (1 - game.remaining / 200) ** 2;
      }
      if (game.phase === 'clear' && game.matches.some((m) => m.x === x && m.y === y)) {
        const t = 1 - game.remaining / 400;
        p.flash = reduce ? 0.45 : 0.22 + 0.75 * Math.sin(t * Math.PI);
        p.scale = reduce ? 1 : 1 - 0.98 * (Math.max(0, t - 0.5) * 2) ** 2;
      }
      rooms.push(p);
    }),
  );
  if (motion && (motion.to !== game.active || now - motion.t > 96)) motion = null;
  game.active.forEach((p, i) => {
    const tile = { ...p, active: true };
    if (motion) {
      const f = (1 - (now - motion.t) / 96) ** 3;
      tile.x += (motion.from[i].x - p.x) * f;
      tile.y += (motion.from[i].y - p.y) * f;
    }
    rooms.push(tile);
  });
  animateImpact(rooms, game, reduce);
  drawGrid();
  view.render(board, rooms, W, H, lookX, lookY);
  drawFx();
  drawAdvisory(effect, game, now, reduce);
}

function loop(stamp) {
  const dt = last ? Math.min(stamp - last, 180) : 0;
  last = stamp;
  if (!dialog) {
    now += dt;
    if (started) {
      const prev = game.active;
      game.tick(dt);
      if (prev !== game.active && !game.events.length) tween(prev);
      if (prev !== game.active || game.events.length) {
        events();
        dirty = true;
      }
    }
  }
  const touring = dialog === 'tour';
  if (
    dirty ||
    ((!dialog || touring) &&
      stamp - lastPaint >=
        (motion ? 12 : touring ? 23 : game.phase !== 'fall' || trail.length || sparks.length ? 26 : 42))
  ) {
    const drifting = !reduce && stamp - lastLook > 4500;
    const tx = drifting ? Math.sin(stamp * 0.00063) * (touring ? 0.68 : 0.25) : mouseX;
    const ty = drifting ? Math.cos(stamp * 0.00042) * (touring ? 0.43 : 0.23) : mouseY;
    const factor = reduce ? 1 : clamp((stamp - lastPaint) * 0.012, 0, 1);
    lookX += (tx - lookX) * factor;
    lookY += (ty - lookY) * factor;
    if (
      !reduce ||
      dirty ||
      Math.abs(ty - lookY) + Math.abs(tx - lookX) > 0.003 ||
      game.phase !== 'fall' ||
      touring ||
      game.events.length
    )
      render();
    lastPaint = stamp;
    dirty = false;
  }
  requestAnimationFrame(loop);
}

function look(e) {
  if (dialog === 'tour' && e.target !== $('room')) return;
  const box = (dialog === 'tour' ? $('room') : board).getBoundingClientRect();
  mouseX = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
  mouseY = clamp(1 - ((e.clientY - box.top) / box.height) * 2, -1, 1);
  lastLook = performance.now();
  dirty = true;
}
window.addEventListener('pointermove', (ev) => {
  if (!dialog || dialog === 'tour') look(ev);
});
function cancelHold() {
  clearTimeout(delayed);
  clearInterval(repeat);
  if (trigger) trigger.classList.remove('pressed');
  trigger = null;
}
for (const [name, b] of Object.entries(buttons)) {
  b.onpointerdown = (e) => {
    if (e.button !== 0 || dialog) return;
    cancelHold();
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    trigger = b;
    action(name);
    if (name === 'left' || name === 'right') {
      delayed = setTimeout(() => {
        repeat = setInterval(() => action(name), 94);
      }, 200);
    }
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = cancelHold;
  b.onclick = (e) => {
    if (!e.detail) action(name);
  };
  b.oncontextmenu = (e) => e.preventDefault();
}
field.onpointerdown = (e) => {
  if (dialog || e.button !== 0 || e.target.closest('button') || gesture) return;
  field.setPointerCapture(e.pointerId);
  look(e);
  gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, offset: 0, moved: false, done: false };
  const hit = field.getBoundingClientRect(),
    i = Math.floor(((e.clientX - hit.left) / hit.width) * W),
    j = Math.floor(((e.clientY - hit.top) / hit.height) * H);
  const c = game.active.find((p) => p.x === i && p.y === j)?.c ?? game.board[j]?.[i];
  if (c != null)
    gesture.timer = setTimeout(() => {
      if (gesture && !gesture.moved) {
        selected = c;
        openDialog('tour');
      }
    }, 500);
};
field.onpointermove = (e) => {
  if (gesture?.id !== e.pointerId || gesture.done) return;
  const dx = e.clientX - gesture.x,
    dy = e.clientY - gesture.y,
    step = (field.clientWidth / W) * 0.8;
  if (Math.hypot(dx, dy) > 9) gesture.moved = true;
  if (dy > Math.max(36, step * 1.42) && dy > Math.abs(dx) * 1.25) {
    gesture.done = true;
    action('drop');
    return;
  }
  const n = clamp(Math.round(dx / step), -W, W);
  if (n !== gesture.offset) {
    const diff = n - gesture.offset;
    gesture.offset = n;
    for (let i = 0; i < Math.abs(diff); i++) action(diff < 0 ? 'left' : 'right');
  }
};
function cancelGesture() {
  clearTimeout(gesture?.timer);
  gesture = null;
}
field.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  if (!gesture.moved && !gesture.done) {
    if (started) action('rotate');
    else start();
  }
  cancelGesture();
};
field.onpointercancel = field.onlostpointercapture = cancelGesture;
field.oncontextmenu = (e) => e.preventDefault();
const keys = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'rotate',
  ArrowDown: 'down',
  KeyX: 'rotate',
  KeyC: 'cycle',
  Space: 'drop',
  KeyA: 'left',
  KeyD: 'right',
};
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) {
      if (dialog) closeDialog();
      else openDialog('pauseInfo');
    }
    return;
  }
  if (e.code === 'KeyF' && !e.repeat) {
    if (dialog === 'report') closeDialog();
    else if (!dialog && game.phase === 'fall' && game.warning) openDialog('report');
    return;
  }
  if (e.code === 'KeyV' && !e.repeat) {
    route();
    return;
  }
  if (dialog) return;
  if (e.code === 'Enter' && !started && e.target === document.body) {
    e.preventDefault();
    start();
    return;
  }
  const cmd = keys[e.code];
  if (!cmd) return;
  if (e.code === 'Space' && document.activeElement?.matches('button:focus-visible')) return;
  e.preventDefault();
  if (!e.repeat || ['left', 'right', 'down'].includes(cmd)) action(cmd);
});
window.addEventListener('blur', () => {
  cancelHold();
  cancelGesture();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started && !dialog) openDialog('pauseInfo');
});

const titles = {
  report: '災害予報',
  pauseInfo: '一時停止',
  guide: '遊び方',
  tour: '部屋をのぞく',
  result: '本日は満室です',
  confirm: 'やり直す',
};
function openDialog(id) {
  cancelHold();
  cancelGesture();
  dialog = id;
  if (id === 'pauseInfo') audio.play('pause');
  for (const name of Object.keys(titles)) $(name).hidden = name !== id;
  $('modalTitle').textContent = id === 'tour' ? roomNames[selected] : titles[id];
  $('continue').textContent =
    id === 'result'
      ? 'もう一度'
      : id === 'confirm'
        ? '最初から'
        : id === 'pauseInfo' && started
          ? '再開する'
          : '閉じる';
  $('restart').hidden = id !== 'confirm' && (id !== 'pauseInfo' || !started);
  $('restart').textContent = id === 'confirm' ? 'キャンセル' : 'やり直す';
  $('close').hidden = id === 'result';
  if (id === 'report') updateReport(game);
  if (id === 'result') {
    $('stormTotal').textContent = game.weather
      ? '災害 ' + game.weatherCount + '回　避難 ' + game.weatherRescued + '室'
      : '災害なし';
    document.querySelector('.finalScore').textContent = number(game.score);
    $('total').textContent = '引っ越し ' + game.cleared + '室　レベル ' + game.level;
  }
  if (id === 'tour') {
    lastLook = -5000;
    dirty = true;
    mouseX = mouseY = 0;
    [...$('pickRooms').children].forEach((b, i) => b.setAttribute('aria-pressed', String(selected === i)));
  }
  if (!modal.open) {
    modal.showModal();
    $('continue').focus({ preventScroll: true });
  }
  modal.scrollTop = 0;
}
function closeDialog(force = false) {
  if (!force && dialog === 'result') return;
  if (!force && dialog === 'confirm') {
    openDialog('pauseInfo');
    return;
  }
  dialog = '';
  modal.close();
  last = performance.now();
  lastLook = -5000;
  dirty = true;
  document.activeElement?.blur();
}
for (let i = 0; i < 4; i++) {
  const b = document.createElement('button');
  b.style.setProperty('--color', lamps[i]);
  b.title = roomNames[i];
  b.setAttribute('aria-label', roomNames[i]);
  b.onclick = () => {
    selected = i;
    openDialog('tour');
  };
  $('pickRooms').append(b);
}
$('help').onclick = () => openDialog('guide');
$('inspect').onclick = () => openDialog('tour');
$('pause').onclick = () => openDialog('pauseInfo');
$('close').onclick = () => closeDialog();
$('restart').onclick = () => openDialog(dialog === 'confirm' ? 'pauseInfo' : 'confirm');
$('continue').onclick = () => {
  if (dialog === 'result' || dialog === 'confirm') reset();
  else closeDialog();
};
modal.oncancel = (e) => {
  e.preventDefault();
  closeDialog();
};
modal.onclick = (e) => {
  if (e.target === modal) closeDialog();
};
$('room').onpointerdown = (e) => {
  $('room').setPointerCapture(e.pointerId);
  look(e);
};
stats();
soundIcon();
requestAnimationFrame(loop);
